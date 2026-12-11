import { spawnSync } from "node:child_process";
import { readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createDetectionFixture } from "../fixtures/detection.fixture.js";

import type { SpawnSyncReturns } from "node:child_process";
import type { DetectionFixture } from "../fixtures/detection.fixture.js";

describe("Intégration - Détection des événements", () => {
  const executable = resolve("dist/cli/index.js");

  let fixture: DetectionFixture;

  /**
   * Exécute la CLI compilée dans un processus indépendant.
   *
   * @param args - Les arguments transmis à la CLI.
   * @returns Le résultat du processus.
   */
  function run(args: readonly string[]): SpawnSyncReturns<string> {
    return spawnSync(process.execPath, [executable, ...args], {
      encoding: "utf8",
      timeout: 10000,
    });
  }

  /**
   * Construit les arguments de détection par défaut.
   *
   * @returns Les arguments associés à la fixture.
   */
  function args(): string[] {
    return ["detect", fixture.beforePath, fixture.afterPath];
  }

  beforeEach(async (): Promise<void> => {
    fixture = await createDetectionFixture();
  });

  afterEach(async (): Promise<void> => {
    await rm(fixture.root, {
      recursive: true,
      force: true,
    });
  });

  it("expose la commande detect dans l'aide", (): void => {
    const result = run(["--help"]);

    expect(result.status).toBe(0);
    expect(result.stdout).toContain("detect");
    expect(result.stderr).toBe("");
  });

  it("affiche l'aide spécifique de detect", (): void => {
    const result = run(["detect", "--help"]);

    expect(result.status).toBe(0);
    expect(result.stdout).toContain("<before> <after>");
    expect(result.stderr).toBe("");
  });

  it("exécute une détection complète", (): void => {
    const result = run(args());

    expect(result.status).toBe(0);
    expect(result.stderr).toBe("");
    expect(() => JSON.parse(result.stdout)).not.toThrow();
  });

  it("retourne le résultat versionné attendu", (): void => {
    const result = run(args());

    expect(JSON.parse(result.stdout)).toEqual({
      schemaVersion: 1,
      interval: {
        from: fixture.before.time,
        to: fixture.after.time,
      },
      events: [
        {
          type: "FACTION_RENAMED",
          data: {
            factionId: fixture.before.faction.id,
            name: {
              before: "Les Charognards",
              after: "Les Sentinelles",
            },
          },
        },
        {
          type: "AREA_CHANGED",
          data: {
            before: "Zone Frontalière",
            after: "Venge",
          },
        },
        {
          type: "MONEY_INCREASED",
          data: {
            before: 2855,
            after: 3355,
            difference: 500,
          },
        },
      ],
    });
  });

  it("formate la sortie JSON", (): void => {
    const result = run([...args(), "--pretty"]);

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('\n  "schemaVersion": 1');
  });

  it("exporte les événements dans un fichier", async (): Promise<void> => {
    const result = run([...args(), "--output", fixture.outputPath]);

    expect(result.status).toBe(0);
    expect(result.stdout).toBe("");
    expect(result.stderr).toBe("");

    const content = await readFile(fixture.outputPath, "utf8");

    expect(JSON.parse(content)).toMatchObject({
      schemaVersion: 1,
    });
  });

  it("accepte l'option courte de sortie", async (): Promise<void> => {
    const result = run([...args(), "-o", fixture.outputPath]);

    expect(result.status).toBe(0);

    expect(await readFile(fixture.outputPath, "utf8")).toContain(
      "FACTION_RENAMED",
    );
  });

  it("produit un fichier JSON formaté", async (): Promise<void> => {
    const result = run([...args(), "--output", fixture.outputPath, "--pretty"]);

    expect(result.status).toBe(0);

    expect(await readFile(fixture.outputPath, "utf8")).toContain(
      '\n  "schemaVersion": 1',
    );
  });

  it("produit une liste vide pour deux états identiques", (): void => {
    const result = run(["detect", fixture.beforePath, fixture.beforePath]);

    expect(result.status).toBe(0);

    expect(JSON.parse(result.stdout)).toMatchObject({
      events: [],
    });
  });

  it("produit un résultat déterministe entre deux processus", (): void => {
    const first = run(args());
    const second = run(args());

    expect(first.status).toBe(0);
    expect(second.status).toBe(0);
    expect(first.stdout).toBe(second.stdout);
  });

  it("préserve les fichiers sources", async (): Promise<void> => {
    const before = await readFile(fixture.beforePath);
    const after = await readFile(fixture.afterPath);

    const result = run(args());

    expect(result.status).toBe(0);

    expect(await readFile(fixture.beforePath)).toEqual(before);
    expect(await readFile(fixture.afterPath)).toEqual(after);
  });

  it("refuse d'écraser un fichier existant", async (): Promise<void> => {
    await writeFile(fixture.outputPath, "original");

    const result = run([...args(), "--output", fixture.outputPath]);

    expect(result.status).toBe(1);
    expect(result.stdout).toBe("");
    expect(result.stderr).toContain("Error:");

    expect(await readFile(fixture.outputPath, "utf8")).toBe("original");
  });

  it("refuse d'écraser un snapshot source", async (): Promise<void> => {
    const original = await readFile(fixture.beforePath);

    const result = run([...args(), "--output", fixture.beforePath]);

    expect(result.status).toBe(1);

    expect(await readFile(fixture.beforePath)).toEqual(original);
  });

  it("rejette les snapshots inversés", (): void => {
    const result = run(["detect", fixture.afterPath, fixture.beforePath]);

    expect(result.status).toBe(1);
    expect(result.stdout).toBe("");

    expect(result.stderr).toContain("Snapshots are not in chronological order");
  });

  it("rejette les factions incompatibles", async (): Promise<void> => {
    fixture.after.faction.id = "different-faction";

    await writeFile(fixture.afterPath, JSON.stringify(fixture.after));

    const result = run(args());

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Snapshot faction ID mismatch");
  });

  it("rejette un snapshot inexistant", (): void => {
    const result = run([
      "detect",
      fixture.beforePath,
      join(fixture.root, "missing.json"),
    ]);

    expect(result.status).toBe(1);
    expect(result.stdout).toBe("");
    expect(result.stderr).toContain("Error:");
  });

  it("rejette un JSON invalide", async (): Promise<void> => {
    await writeFile(fixture.afterPath, "{invalid");

    const result = run(args());

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Invalid snapshot JSON");
  });

  it("rejette un schéma incompatible", async (): Promise<void> => {
    await writeFile(
      fixture.afterPath,
      JSON.stringify({
        ...fixture.after,
        schemaVersion: 999,
      }),
    );

    const result = run(args());

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Unsupported snapshot schema version");
  });

  it("rejette les arguments manquants", (): void => {
    const result = run(["detect"]);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Expected exactly two snapshot files");
  });

  it("rejette une option inconnue", (): void => {
    const result = run([...args(), "--unknown"]);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Unknown option");
  });

  it("ne crée aucun fichier lorsque la détection échoue", async (): Promise<void> => {
    const result = run([
      "detect",
      fixture.afterPath,
      fixture.beforePath,
      "--output",
      fixture.outputPath,
    ]);

    expect(result.status).toBe(1);

    await expect(readFile(fixture.outputPath)).rejects.toThrow();
  });
});
