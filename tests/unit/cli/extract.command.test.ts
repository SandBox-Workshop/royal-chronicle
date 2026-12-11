import { readFile, readdir, rm, writeFile } from "node:fs/promises";

import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { ExtractCommand } from "../../../src/cli/commands/extract.command.js";

import {
  createSaveFixture,
  FIXTURE_FACTION_NAME,
} from "../../fixtures/kenshi-save.fixture.js";

import type { SaveFixture } from "../../fixtures/kenshi-save.fixture.js";

describe("ExtractCommand", () => {
  const command = new ExtractCommand();
  const roots: string[] = [];

  /**
   * Crée une sauvegarde temporaire pour un test.
   */
  async function fixture(): Promise<SaveFixture> {
    const result = await createSaveFixture();

    roots.push(result.root);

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

  describe("Sérialisation JSON", () => {
    it("retourne le JSON sans fichier de sortie", async (): Promise<void> => {
      const save = await fixture();

      const result = await command.execute({
        saveDirectory: save.saveDirectory,
        pretty: false,
      });

      expect(result).toContain(FIXTURE_FACTION_NAME);
    });

    it("produit un JSON valide", async (): Promise<void> => {
      const save = await fixture();

      const result = await command.execute({
        saveDirectory: save.saveDirectory,
        pretty: false,
      });

      expect(() => JSON.parse(result)).not.toThrow();
    });

    it("produit un JSON compact par défaut", async (): Promise<void> => {
      const save = await fixture();

      const result = await command.execute({
        saveDirectory: save.saveDirectory,
        pretty: false,
      });

      expect(result.trimEnd().split("\n")).toHaveLength(1);
    });

    it("indente le JSON avec l'option pretty", async (): Promise<void> => {
      const save = await fixture();

      const result = await command.execute({
        saveDirectory: save.saveDirectory,
        pretty: true,
      });

      expect(result).toContain('\n  "schemaVersion": 1');
    });

    it("termine le JSON par un saut de ligne", async (): Promise<void> => {
      const save = await fixture();

      const result = await command.execute({
        saveDirectory: save.saveDirectory,
        pretty: false,
      });

      expect(result.endsWith("\n")).toBe(true);
    });

    it("préserve les données quel que soit le formatage", async (): Promise<void> => {
      const save = await fixture();

      const compact = await command.execute({
        saveDirectory: save.saveDirectory,
        pretty: false,
      });

      const pretty = await command.execute({
        saveDirectory: save.saveDirectory,
        pretty: true,
      });

      expect(JSON.parse(compact)).toEqual(JSON.parse(pretty));
    });
  });

  describe("Écriture du snapshot", () => {
    it("écrit le snapshot dans un fichier", async (): Promise<void> => {
      const save = await fixture();

      const output = join(save.root, "snapshot.json");

      await command.execute({
        saveDirectory: save.saveDirectory,
        output,
        pretty: false,
      });

      const content = await readFile(output, "utf8");

      expect(content).toContain(FIXTURE_FACTION_NAME);
    });

    it("retourne une chaîne vide après écriture", async (): Promise<void> => {
      const save = await fixture();

      const result = await command.execute({
        saveDirectory: save.saveDirectory,
        output: join(save.root, "snapshot.json"),
        pretty: false,
      });

      expect(result).toBe("");
    });

    it("écrit un JSON indenté sur demande", async (): Promise<void> => {
      const save = await fixture();

      const output = join(save.root, "snapshot.json");

      await command.execute({
        saveDirectory: save.saveDirectory,
        output,
        pretty: true,
      });

      expect(await readFile(output, "utf8")).toContain(
        '\n  "schemaVersion": 1',
      );
    });

    it("préserve les caractères Unicode", async (): Promise<void> => {
      const save = await fixture();

      const output = join(save.root, "snapshot.json");

      await command.execute({
        saveDirectory: save.saveDirectory,
        output,
        pretty: false,
      });

      expect(await readFile(output, "utf8")).toContain("Zone Frontalière");
    });
  });

  describe("Protection des fichiers", () => {
    it("refuse d'écraser un fichier existant", async (): Promise<void> => {
      const save = await fixture();

      const output = join(save.root, "snapshot.json");

      await writeFile(output, "original");

      await expect(
        command.execute({
          saveDirectory: save.saveDirectory,
          output,
          pretty: false,
        }),
      ).rejects.toThrow();

      expect(await readFile(output, "utf8")).toBe("original");
    });

    it("refuse une sortie dans la sauvegarde", async (): Promise<void> => {
      const save = await fixture();

      await expect(
        command.execute({
          saveDirectory: save.saveDirectory,
          output: join(save.saveDirectory, "snapshot.json"),
          pretty: false,
        }),
      ).rejects.toThrow("Output file cannot be inside the save directory");
    });

    it("refuse une sortie dans un sous-répertoire de la sauvegarde", async (): Promise<void> => {
      const save = await fixture();

      await expect(
        command.execute({
          saveDirectory: save.saveDirectory,
          output: join(save.saveDirectory, "platoon", "snapshot.json"),
          pretty: false,
        }),
      ).rejects.toThrow("Output file cannot be inside the save directory");
    });

    it("refuse d'utiliser quick.save comme destination", async (): Promise<void> => {
      const save = await fixture();

      const original = await readFile(save.quickSavePath);

      await expect(
        command.execute({
          saveDirectory: save.saveDirectory,
          output: save.quickSavePath,
          pretty: false,
        }),
      ).rejects.toThrow();

      expect(await readFile(save.quickSavePath)).toEqual(original);
    });

    it.each(["", " ", "\t"])(
      "rejette un chemin de sortie vide : %j",
      async (output): Promise<void> => {
        const save = await fixture();

        await expect(
          command.execute({
            saveDirectory: save.saveDirectory,
            output,
            pretty: false,
          }),
        ).rejects.toThrow("Output path cannot be empty");
      },
    );

    it("rejette un répertoire de destination inexistant", async (): Promise<void> => {
      const save = await fixture();

      await expect(
        command.execute({
          saveDirectory: save.saveDirectory,
          output: join(save.root, "missing", "snapshot.json"),
          pretty: false,
        }),
      ).rejects.toThrow();
    });

    it("ne crée aucun fichier dans la sauvegarde", async (): Promise<void> => {
      const save = await fixture();

      const before = await readdir(save.saveDirectory);

      await command.execute({
        saveDirectory: save.saveDirectory,
        output: join(save.root, "snapshot.json"),
        pretty: false,
      });

      expect(await readdir(save.saveDirectory)).toEqual(before);
    });
  });
});
