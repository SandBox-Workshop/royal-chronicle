import { Buffer } from "node:buffer";
import { spawnSync } from "node:child_process";
import type { SpawnSyncReturns } from "node:child_process";
import { readFile, readdir, rm, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  createSaveFixture,
  FIXTURE_FACTION_ID,
  FIXTURE_FACTION_NAME,
  FIXTURE_PLATOON_FILE,
} from "../fixtures/kenshi-save.fixture.js";

import type {
  SaveFixture,
  SaveFixtureOptions,
} from "../fixtures/kenshi-save.fixture.js";

describe("Intégration de la CLI Royal Chronicle", () => {
  const entrypoint = resolve("dist/cli/index.js");
  const roots: string[] = [];

  /**
   * Crée une sauvegarde synthétique temporaire.
   *
   * @param options - Les options de génération.
   * @returns Les chemins de la sauvegarde.
   */
  async function fixture(
    options: SaveFixtureOptions = {},
  ): Promise<SaveFixture> {
    const result = await createSaveFixture(options);

    roots.push(result.root);

    return result;
  }

  /**
   * Exécute la CLI compilée dans un processus indépendant.
   *
   * @param args - Les arguments transmis à la CLI.
   * @returns Le résultat du processus Node.js.
   */
  function runCli(args: readonly string[]): SpawnSyncReturns<string> {
    const result = spawnSync(process.execPath, [entrypoint, ...args], {
      encoding: "utf8",
      timeout: 10_000,
      windowsHide: true,
    });

    if (result.error !== undefined) {
      throw result.error;
    }

    return result;
  }

  afterEach(async (): Promise<void> => {
    await Promise.all(
      roots.splice(0).map((root) =>
        rm(root, {
          recursive: true,
          force: true,
        }),
      ),
    );
  });

  describe("Point d'entrée", () => {
    it("démarre la CLI sans argument", () => {
      const result = runCli([]);

      expect(result.status).toBe(0);
      expect(result.stdout).toContain("Royal Chronicle");
      expect(result.stderr).toBe("");
    });

    it("affiche l'aide générale", () => {
      const result = runCli(["--help"]);

      expect(result.status).toBe(0);
      expect(result.stdout).toContain("Usage:");
      expect(result.stdout).toContain("extract");
      expect(result.stderr).toBe("");
    });

    it("affiche l'aide de la commande extract", () => {
      const result = runCli(["extract", "--help"]);

      expect(result.status).toBe(0);
      expect(result.stdout).toContain("--output");
      expect(result.stdout).toContain("--pretty");
      expect(result.stderr).toBe("");
    });
  });

  describe("Extraction complète", () => {
    it("génère un snapshot complet depuis les fichiers binaires", async (): Promise<void> => {
      const save = await fixture();

      const result = runCli(["extract", save.saveDirectory]);

      expect(result.status).toBe(0);
      expect(result.stderr).toBe("");

      expect(JSON.parse(result.stdout)).toEqual({
        schemaVersion: 1,
        time: {
          day: 12,
          hour: 8,
          minute: 58,
        },
        faction: {
          id: FIXTURE_FACTION_ID,
          name: FIXTURE_FACTION_NAME,
          area: "Zone Frontalière",
          money: 2855,
          memberCount: 1,
          squadCount: 1,
        },
        squads: [
          {
            id: "Sans-Nom_0",
            name: "Sans-Nom_0",
            sourceFile: FIXTURE_PLATOON_FILE,
            characters: [
              {
                identity: {
                  key: "228515632:1348632832:1:1:1",
                  handle: {
                    cs: 228515632,
                    s: 1348632832,
                    c: 1,
                    i: 1,
                    type: 1,
                  },
                },
                name: "Ysolde Varn",
              },
            ],
          },
        ],
      });
    });

    it("produit un JSON compact par défaut", async (): Promise<void> => {
      const save = await fixture();

      const result = runCli(["extract", save.saveDirectory]);

      expect(result.status).toBe(0);
      expect(result.stdout.trimEnd().split("\n")).toHaveLength(1);
      expect(result.stderr).toBe("");
    });

    it("produit un JSON indenté sur demande", async (): Promise<void> => {
      const save = await fixture();

      const result = runCli(["extract", save.saveDirectory, "--pretty"]);

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('\n  "schemaVersion": 1');
      expect(result.stderr).toBe("");
    });

    it("produit un résultat déterministe entre deux processus", async (): Promise<void> => {
      const save = await fixture();

      const first = runCli(["extract", save.saveDirectory]);

      const second = runCli(["extract", save.saveDirectory]);

      expect(first.status).toBe(0);
      expect(second.status).toBe(0);
      expect(first.stdout).toBe(second.stdout);
    });

    it("accepte un chemin contenant des espaces et des accents", async (): Promise<void> => {
      const save = await fixture();

      const destination = join(save.root, "Campagne de Ysolde — été.json");

      const result = runCli([
        "extract",
        save.saveDirectory,
        "--output",
        destination,
      ]);

      expect(result.status).toBe(0);
      expect(result.stderr).toBe("");

      expect(await readFile(destination, "utf8")).toContain(
        FIXTURE_FACTION_NAME,
      );
    });
  });

  describe("Export JSON", () => {
    it("écrit un snapshot dans un fichier", async (): Promise<void> => {
      const save = await fixture();
      const output = join(save.root, "snapshot.json");

      const result = runCli([
        "extract",
        save.saveDirectory,
        "--output",
        output,
        "--pretty",
      ]);

      expect(result.status).toBe(0);
      expect(result.stdout).toBe("");
      expect(result.stderr).toBe("");

      const content = await readFile(output, "utf8");

      expect(() => JSON.parse(content)).not.toThrow();
      expect(content).toContain(FIXTURE_FACTION_NAME);
    });

    it("produit les mêmes données sur stdout et dans un fichier", async (): Promise<void> => {
      const save = await fixture();
      const output = join(save.root, "snapshot.json");

      const stdoutResult = runCli(["extract", save.saveDirectory]);

      const fileResult = runCli([
        "extract",
        save.saveDirectory,
        "--output",
        output,
      ]);

      expect(stdoutResult.status).toBe(0);
      expect(fileResult.status).toBe(0);

      expect(await readFile(output, "utf8")).toBe(stdoutResult.stdout);
    });

    it("refuse d'écraser un snapshot existant", async (): Promise<void> => {
      const save = await fixture();
      const output = join(save.root, "snapshot.json");

      await writeFile(output, "original");

      const result = runCli([
        "extract",
        save.saveDirectory,
        "--output",
        output,
      ]);

      expect(result.status).toBe(1);
      expect(result.stdout).toBe("");
      expect(result.stderr).toContain("Error:");

      expect(await readFile(output, "utf8")).toBe("original");
    });
  });

  describe("Gestion des erreurs", () => {
    it("retourne un code de sortie non nul pour une commande inconnue", () => {
      const result = runCli(["unknown"]);

      expect(result.status).toBe(1);
      expect(result.stdout).toBe("");
      expect(result.stderr).toContain("Unknown command: unknown");
    });

    it("rejette une extraction sans argument", () => {
      const result = runCli(["extract"]);

      expect(result.status).toBe(1);
      expect(result.stdout).toBe("");
      expect(result.stderr).toContain("Expected exactly one save directory");
    });

    it("rejette une sauvegarde inexistante", async (): Promise<void> => {
      const save = await fixture();

      const result = runCli(["extract", join(save.root, "missing")]);

      expect(result.status).toBe(1);
      expect(result.stdout).toBe("");
      expect(result.stderr).toContain("Error:");
    });

    it("rejette un quick.save corrompu", async (): Promise<void> => {
      const save = await fixture({
        quickSaveBuffer: Buffer.alloc(12),
      });

      const result = runCli(["extract", save.saveDirectory]);

      expect(result.status).toBe(1);
      expect(result.stdout).toBe("");
      expect(result.stderr).toContain("Unsupported quick save version");
    });

    it("rejette un platoon manquant", async (): Promise<void> => {
      const save = await fixture({
        writePlatoon: false,
      });

      const result = runCli(["extract", save.saveDirectory]);

      expect(result.status).toBe(1);
      expect(result.stdout).toBe("");
      expect(result.stderr).toContain("Error:");
    });

    it("rejette un platoon corrompu", async (): Promise<void> => {
      const save = await fixture({
        platoonBuffer: Buffer.alloc(12),
      });

      const result = runCli(["extract", save.saveDirectory]);

      expect(result.status).toBe(1);
      expect(result.stdout).toBe("");
      expect(result.stderr).toContain("Unsupported platoon version");
    });

    it("ne crée pas de snapshot après une extraction échouée", async (): Promise<void> => {
      const save = await fixture({
        writePlatoon: false,
      });

      const output = join(save.root, "snapshot.json");

      const result = runCli([
        "extract",
        save.saveDirectory,
        "--output",
        output,
      ]);

      expect(result.status).toBe(1);

      await expect(readFile(output)).rejects.toMatchObject({
        code: "ENOENT",
      });
    });
  });

  describe("Protection des sauvegardes", () => {
    it("préserve intégralement les fichiers binaires", async (): Promise<void> => {
      const save = await fixture();

      const quickSaveBefore = await readFile(save.quickSavePath);

      const platoonBefore = await readFile(save.platoonPath);

      const result = runCli([
        "extract",
        save.saveDirectory,
        "--output",
        join(save.root, "snapshot.json"),
      ]);

      expect(result.status).toBe(0);

      expect(await readFile(save.quickSavePath)).toEqual(quickSaveBefore);

      expect(await readFile(save.platoonPath)).toEqual(platoonBefore);
    });

    it("ne crée aucun fichier dans la sauvegarde", async (): Promise<void> => {
      const save = await fixture();

      const before = await readdir(save.saveDirectory, { recursive: true });

      const result = runCli(["extract", save.saveDirectory]);

      expect(result.status).toBe(0);

      const after = await readdir(save.saveDirectory, { recursive: true });

      expect(after.sort()).toEqual(before.sort());
    });

    it("interdit un export à l'intérieur de la sauvegarde", async (): Promise<void> => {
      const save = await fixture();

      const output = join(save.saveDirectory, "snapshot.json");

      const result = runCli([
        "extract",
        save.saveDirectory,
        "--output",
        output,
      ]);

      expect(result.status).toBe(1);
      expect(result.stdout).toBe("");
      expect(result.stderr).toContain(
        "Output file cannot be inside the save directory",
      );

      await expect(readFile(output)).rejects.toMatchObject({
        code: "ENOENT",
      });
    });

    it("interdit l'écrasement du quick.save", async (): Promise<void> => {
      const save = await fixture();

      const original = await readFile(save.quickSavePath);

      const result = runCli([
        "extract",
        save.saveDirectory,
        "--output",
        save.quickSavePath,
      ]);

      expect(result.status).toBe(1);

      expect(await readFile(save.quickSavePath)).toEqual(original);
    });
  });
});
