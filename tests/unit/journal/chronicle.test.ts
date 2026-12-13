import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { CampaignSnapshot } from "../../../src/campaign/campaign-snapshot.types.js";
import { ChronicleBuilder } from "../../../src/journal/chronicle-builder.js";
import { ChronicleCommand } from "../../../src/cli/commands/chronicle.command.js";
import { Cli } from "../../../src/cli/cli.js";

/** Produit un relevé minimal valide pour les tests. */
function snapshot(day: number, money = 0, id = "faction"): CampaignSnapshot {
  return { schemaVersion: 1, time: { day, hour: 10, minute: 0 }, faction: { id, name: "Faction", area: "Zone", money, memberCount: 0, squadCount: 0 }, squads: [] };
}

describe("ChronicleBuilder", () => {
  const builder = new ChronicleBuilder();
  it("trie les relevés sans modifier leur ordre initial", () => {
    const inputs = [snapshot(3), snapshot(1), snapshot(2)];
    const journal = builder.build(inputs);
    expect(journal.entries.map((entry) => entry.interval.from.day)).toEqual([1, 2]);
    expect(inputs.map((entry) => entry.time.day)).toEqual([3, 1, 2]);
  });
  it("détecte les changements et conserve les intervalles vides", () => {
    const journal = builder.build([snapshot(1), snapshot(2, 100), snapshot(3, 100)]);
    expect(journal.entries[0]?.paragraphs).toHaveLength(1);
    expect(journal.entries[1]?.paragraphs).toEqual([]);
  });
  it("ignore les copies identiques", () => {
    expect(builder.build([snapshot(1), snapshot(1), snapshot(2)]).entries).toHaveLength(1);
  });
  it("refuse les relevés contradictoires à la même date", () => {
    expect(() => builder.build([snapshot(1), snapshot(1, 100)])).toThrow("Conflicting snapshots");
  });
  it("refuse les factions incompatibles", () => {
    expect(() => builder.build([snapshot(1), snapshot(2, 0, "other")])).toThrow();
  });
  it.each([[], [snapshot(1)], [snapshot(1), snapshot(1)]].map((inputs) => ({ inputs })))("exige deux dates distinctes", ({ inputs }) => {
    expect(() => builder.build(inputs)).toThrow("Expected at least two snapshots");
  });
});

describe("ChronicleCommand", () => {
  let directory: string;
  const command = new ChronicleCommand();
  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), "royal-chronicle-"));
    await writeFile(join(directory, "z.json"), JSON.stringify(snapshot(1)));
    await writeFile(join(directory, "a.JSON"), JSON.stringify(snapshot(2, 100)));
  });
  afterEach(async () => {await rm(directory, { recursive: true, force: true });});
  it("génère le Markdown et ignore les fichiers non JSON et les sous-dossiers", async () => {
    await writeFile(join(directory, "notes.txt"), "notes");
    await mkdir(join(directory, "nested.json"));
    const result = await command.execute({ directory });
    expect(result).toContain("# Chronique de campagne");
    expect(result).toContain("Jour 1, 10h00 — Jour 2, 10h00");
  });
  it("exporte le Markdown sans écraser un fichier existant", async () => {
    const output = join(directory, "journal.md");
    expect(await command.execute({ directory, output })).toBe("");
    const original = await readFile(output, "utf8");
    await expect(command.execute({ directory, output })).rejects.toMatchObject({ code: "EEXIST" });
    expect(await readFile(output, "utf8")).toBe(original);
  });
  it("identifie un fichier JSON invalide", async () => {
    await writeFile(join(directory, "broken.json"), "{");
    await expect(command.execute({ directory })).rejects.toThrow("Invalid snapshot broken.json");
  });
  it("refuse un chemin de sortie vide", async () => {
    await expect(command.execute({ directory, output: " " })).rejects.toThrow("Output path cannot be empty");
  });
  it("refuse un dossier vide", async () => {
    const empty = join(directory, "empty");
    await mkdir(empty);
    await expect(command.execute({ directory: empty })).rejects.toThrow("Expected at least two snapshots");
  });
  it("expose la commande dans la CLI", async () => {
    const stdout: string[] = [];
    const stderr: string[] = [];
    const cli = new Cli({ stdout: (message): void => {stdout.push(message);}, stderr: (message): void => {stderr.push(message);} });
    expect(await cli.run(["chronicle", directory])).toBe(0);
    expect(stdout.join("")).toContain("# Chronique de campagne");
    expect(stderr).toEqual([]);
    expect(await cli.run(["chronicle"])).toBe(1);
    expect(stderr.join("")).toContain("Expected exactly one snapshot directory");
  });
});
