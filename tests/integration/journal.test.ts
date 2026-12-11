import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { SpawnSyncReturns } from "node:child_process";
import type { CampaignTime } from "../../src/campaign/campaign-snapshot.types.js";

describe("Intégration - Journal", () => {
  let root: string;
  let first: string;
  let second: string;
  let output: string;
  function run(args: string[]): SpawnSyncReturns<string> {
    return spawnSync(process.execPath, [resolve("dist/cli/index.js"), ...args], { encoding: "utf8", timeout: 10000 });
  }
  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), "royal-journal-"));
    first = join(root, "first.json");
    second = join(root, "second.json");
    output = join(root, "journal.md");
    const time = (day: number): CampaignTime => ({ day, hour: 0, minute: 0 });
    await writeFile(first, JSON.stringify({ schemaVersion: 1, interval: { from: time(1), to: time(2) }, events: [{ type: "MONEY_INCREASED", data: { before: 10, after: 20, difference: 10 } }] }));
    await writeFile(second, JSON.stringify({ schemaVersion: 1, interval: { from: time(2), to: time(3) }, events: [] }));
  });
  afterEach(async () => { await rm(root, { recursive: true, force: true }); });
  it("affiche l'aide", () => { expect(run(["journal", "--help"]).stdout).toContain("Generate a Markdown campaign journal"); });
  it("génère la chronique", () => {
    const result = run(["journal", first, second]);
    expect(result.status).toBe(0);
    expect(result.stderr).toBe("");
    expect(result.stdout).toContain("# Chronique de campagne");
    expect(result.stdout).toContain("augmentent de 10 cats");
    expect(result.stdout).toContain("Aucun changement détecté");
  });
  it("trie les intervalles", () => { expect(run(["journal", second, first]).stdout).toBe(run(["journal", first, second]).stdout); });
  it.each(["-o", "--output"])("exporte avec %s", async (option) => {
    const result = run(["journal", first, second, option, output]);
    expect(result.status).toBe(0);
    expect(result.stdout).toBe("");
    expect(await readFile(output, "utf8")).toContain("Chronique de campagne");
  });
  it("protège les sources", async () => {
    const original = await readFile(first);
    expect(run(["journal", first, "-o", first]).status).toBe(1);
    expect(await readFile(first)).toEqual(original);
  });
  it("refuse les doublons", () => { expect(run(["journal", first, first]).status).toBe(1); });
  it("refuse une liste vide", () => { expect(run(["journal"]).status).toBe(1); });
  it("refuse une option inconnue", () => { expect(run(["journal", first, "--pretty"]).status).toBe(1); });
  it("refuse un fichier absent", () => { expect(run(["journal", output]).status).toBe(1); });
  it("ne crée pas de sortie après une erreur", async () => {
    await writeFile(second, "invalid");
    expect(run(["journal", first, second, "-o", output]).status).toBe(1);
    await expect(readFile(output)).rejects.toThrow();
  });
});
