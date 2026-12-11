import { describe, expect, it } from "vitest";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { CampaignEvent } from "../../../src/detection/campaign-event.types.js";
import type { DetectionResult } from "../../../src/detection/detection-result.types.js";
import { DetectionResultValidator } from "../../../src/journal/detection-result-validator.js";
import { DetectionResultLoader } from "../../../src/journal/detection-result-loader.js";
import { TimelineBuilder } from "../../../src/journal/timeline-builder.js";
import { EventNarrator } from "../../../src/journal/event-narrator.js";
import { JournalBuilder } from "../../../src/journal/journal-builder.js";
import { MarkdownRenderer } from "../../../src/journal/markdown-renderer.js";

const character = { characterId: "1:2:3:4:5", characterName: "Vone" };
const squad = { squadId: "a", squadName: "Éclaireurs" };
const name = { before: "Ancien", after: "Nouveau" };
const cases: { event: CampaignEvent; expected: string }[] = [
  { event: { type: "CHARACTER_ADDED", data: { ...character, ...squad } }, expected: "Vone apparaît" },
  { event: { type: "CHARACTER_REMOVED", data: { ...character, ...squad } }, expected: "Vone ne figure plus" },
  { event: { type: "CHARACTER_RENAMED", data: { characterId: character.characterId, name } }, expected: "Ancien porte désormais" },
  { event: { type: "CHARACTER_TRANSFERRED", data: { ...character, squad: { before: squad, after: { squadId: "b", squadName: "Garde" } } } }, expected: "à l’escouade Garde" },
  { event: { type: "SQUAD_CREATED", data: squad }, expected: "nouvelle escouade" },
  { event: { type: "SQUAD_REMOVED", data: squad }, expected: "ne figure plus" },
  { event: { type: "SQUAD_RENAMED", data: { squadId: "a", name } }, expected: "L’escouade Ancien" },
  { event: { type: "FACTION_RENAMED", data: { factionId: "f", name } }, expected: "La faction Ancien" },
  { event: { type: "AREA_CHANGED", data: name }, expected: "de Ancien à Nouveau" },
  { event: { type: "MONEY_INCREASED", data: { before: 10, after: 20, difference: 10 } }, expected: "augmentent de 10 cats" },
  { event: { type: "MONEY_DECREASED", data: { before: 20, after: 10, difference: -10 } }, expected: "diminuent de 10 cats" },
];

function result(from = 1, to = 2, events: readonly CampaignEvent[] = []): DetectionResult {
  return { schemaVersion: 1, interval: { from: { day: from, hour: 0, minute: 0 }, to: { day: to, hour: 0, minute: 0 } }, events };
}

const validator = new DetectionResultValidator();
const narrator = new EventNarrator();
const timeline = new TimelineBuilder();
const builder = new JournalBuilder();
const renderer = new MarkdownRenderer();

describe("Validation et narration", () => {
  it.each(cases)("valide $event.type", ({ event }) => {
    expect(validator.validate(result(1, 2, [event]))).toEqual(result(1, 2, [event]));
  });
  it.each(cases)("décrit $event.type", ({ event, expected }) => {
    expect(narrator.narrate(event)).toContain(expected);
  });
  it.each([{ input: null }, { input: {} }, { input: { ...result(), schemaVersion: 2 } }, { input: result(2, 1) }, { input: { ...result(), events: null } }, { input: { ...result(), events: [{ type: "UNKNOWN", data: {} }] } }, { input: { ...result(), events: [{ type: "CHARACTER_ADDED", data: {} }] } }, { input: { ...result(), events: [{ type: "MONEY_INCREASED", data: { before: 1, after: 2, difference: 3 } }] } }])("rejette une entrée invalide", ({ input }) => {
    expect(() => validator.validate(input)).toThrow();
  });
  it.each(cases)("rejette les données manquantes de $event.type", ({ event }) => {
    expect(() => validator.validate({ ...result(), events: [{ type: event.type, data: {} }] })).toThrow();
  });
});

describe("Chronologie et rendu", () => {
  it("ordonne sans modifier les entrées", () => {
    const input = [result(2, 3), result(1, 2)];
    expect(timeline.build(input)).toEqual([input[1], input[0]]);
    expect(input[0]).toEqual(result(2, 3));
  });
  it("rejette une chronologie vide", () => expect(() => timeline.build([])).toThrow());
  it("rejette les chevauchements", () => expect(() => timeline.build([result(1, 3), result(2, 4)])).toThrow());
  it("rejette les doublons", () => expect(() => timeline.build([result(), result()])).toThrow());
  it("accepte un intervalle instantané", () => expect(timeline.build([result(1, 1)])).toHaveLength(1));
  it("signale les lacunes", () => expect(renderer.render(builder.build([result(1, 2), result(3, 4)]))).toContain("non couverte"));
  it("conserve les intervalles sans changement", () => expect(renderer.render(builder.build([result()]))).toContain("Aucun changement détecté"));
  it("affiche les bornes temporelles", () => expect(renderer.render(builder.build([result()]))).toContain("Jour 1, 00h00 — Jour 2, 00h00"));
  it("produit une chronique déterministe", () => {
    const input = [result(1, 2, cases.map(({ event }) => event))];
    expect(renderer.render(builder.build(input))).toBe(renderer.render(builder.build(input)));
    expect(builder.build(input).entries[0]?.paragraphs).toHaveLength(11);
  });
  it("neutralise le balisage provenant des noms", () => {
    const output = renderer.render(builder.build([result(1, 2, [{ type: "SQUAD_CREATED", data: { squadId: "a", squadName: "<script>\n# titre" } }])]));
    expect(output).not.toContain("<script>");
    expect(output).not.toContain("\n# titre");
  });
});

describe("Chargement", () => {
  it("charge un fichier avec BOM sans le modifier", async () => {
    const root = await mkdtemp(join(tmpdir(), "royal-journal-"));
    try {
      const path = join(root, "events.json");
      const content = `\uFEFF${JSON.stringify(result())}`;
      await writeFile(path, content);
      expect(await new DetectionResultLoader().load(path)).toEqual(result());
      expect(await readFile(path, "utf8")).toBe(content);
      await writeFile(path, "{invalid");
      await expect(new DetectionResultLoader().load(path)).rejects.toThrow("Invalid detection result");
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
  it("rejette un chemin vide", async () => {
    await expect(new DetectionResultLoader().load(" ")).rejects.toThrow();
  });
});
