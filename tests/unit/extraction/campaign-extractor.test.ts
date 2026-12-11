import { Buffer } from "node:buffer";
import { readFile, rm, writeFile, symlink } from "node:fs/promises";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { CampaignExtractor } from "../../../src/extraction/campaign-extractor.js";

import {
  createSaveFixture,
  createPlatoonBuffer,
  FIXTURE_FACTION_NAME,
} from "../../fixtures/kenshi-save.fixture.js";

import type {
  SaveFixture,
  SaveFixtureOptions,
} from "../../fixtures/kenshi-save.fixture.js";

describe("CampaignExtractor", () => {
  const extractor = new CampaignExtractor();
  const roots: string[] = [];

  /**
   * Crée une sauvegarde temporaire enregistrée pour le nettoyage.
   */
  async function fixture(
    options: SaveFixtureOptions = {},
  ): Promise<SaveFixture> {
    const result = await createSaveFixture(options);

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

  describe("Extraction", () => {
    it("extrait une sauvegarde valide", async (): Promise<void> => {
      const save = await fixture();

      const snapshot = await extractor.extract(save.saveDirectory);

      expect(snapshot.schemaVersion).toBe(1);
      expect(snapshot.faction.name).toBe(FIXTURE_FACTION_NAME);
    });

    it("extrait les informations temporelles", async (): Promise<void> => {
      const save = await fixture();

      const snapshot = await extractor.extract(save.saveDirectory);

      expect(snapshot.time).toEqual({
        day: 12,
        hour: 8,
        minute: 58,
      });
    });

    it("extrait les informations économiques", async (): Promise<void> => {
      const save = await fixture();

      const snapshot = await extractor.extract(save.saveDirectory);

      expect(snapshot.faction.money).toBe(2855);
    });

    it("extrait les personnages du joueur", async (): Promise<void> => {
      const save = await fixture();

      const snapshot = await extractor.extract(save.saveDirectory);

      expect(snapshot.squads[0]?.characters[0]?.name).toBe("Ysolde Varn");
    });

    it("extrait les identités persistantes", async (): Promise<void> => {
      const save = await fixture();

      const snapshot = await extractor.extract(save.saveDirectory);

      expect(snapshot.squads[0]?.characters[0]?.identity.key).toBe(
        "228515632:1348632832:1:1:1",
      );
    });

    it("produit un résultat déterministe", async (): Promise<void> => {
      const save = await fixture();

      const first = await extractor.extract(save.saveDirectory);

      const second = await extractor.extract(save.saveDirectory);

      expect(first).toEqual(second);
    });
  });

  describe("Validation des fichiers", () => {
    it.each(["", " ", "\t"])(
      "rejette un répertoire vide : %j",
      async (directory): Promise<void> => {
        await expect(extractor.extract(directory)).rejects.toThrow(
          "Save directory cannot be empty",
        );
      },
    );

    it("rejette un répertoire inexistant", async (): Promise<void> => {
      const save = await fixture();

      await expect(
        extractor.extract(join(save.root, "missing")),
      ).rejects.toThrow();
    });

    it("rejette un quick.save manquant", async (): Promise<void> => {
      const save = await fixture();

      await rm(save.quickSavePath);

      await expect(extractor.extract(save.saveDirectory)).rejects.toThrow();
    });

    it("rejette un platoon manquant", async (): Promise<void> => {
      const save = await fixture({
        writePlatoon: false,
      });

      await expect(extractor.extract(save.saveDirectory)).rejects.toThrow();
    });

    it("rejette un quick.save vide", async (): Promise<void> => {
      const save = await fixture({
        quickSaveBuffer: Buffer.alloc(0),
      });

      await expect(extractor.extract(save.saveDirectory)).rejects.toThrow();
    });

    it("rejette un quick.save corrompu", async (): Promise<void> => {
      const save = await fixture({
        quickSaveBuffer: Buffer.alloc(12),
      });

      await expect(extractor.extract(save.saveDirectory)).rejects.toThrow(
        "Unsupported quick save version",
      );
    });

    it("rejette un platoon vide", async (): Promise<void> => {
      const save = await fixture({
        platoonBuffer: Buffer.alloc(0),
      });

      await expect(extractor.extract(save.saveDirectory)).rejects.toThrow();
    });

    it("rejette un platoon corrompu", async (): Promise<void> => {
      const save = await fixture({
        platoonBuffer: Buffer.alloc(12),
      });

      await expect(extractor.extract(save.saveDirectory)).rejects.toThrow(
        "Unsupported platoon version",
      );
    });
  });

  describe("Sécurité des chemins", () => {
    it("rejette une référence de fichier absolue", async (): Promise<void> => {
      const save = await fixture();

      const invalid = await fixture({
        sourceFile: save.platoonPath,
      });

      await expect(extractor.extract(invalid.saveDirectory)).rejects.toThrow(
        "Invalid save file path",
      );
    });

    it("rejette une traversée de répertoire", async (): Promise<void> => {
      const save = await fixture({
        sourceFile: "../outside.platoon",
      });

      await writeFile(
        join(save.root, "outside.platoon"),
        createPlatoonBuffer(),
      );

      await expect(extractor.extract(save.saveDirectory)).rejects.toThrow(
        "Save file outside save directory",
      );
    });

    it.skipIf(process.platform === "win32")(
      "rejette un lien symbolique pointant hors de la sauvegarde",
      async (): Promise<void> => {
        const save = await fixture({
          writePlatoon: false,
        });

        const outside = join(save.root, "outside.platoon");

        await writeFile(outside, createPlatoonBuffer());

        await symlink(outside, save.platoonPath, "file");

        await expect(extractor.extract(save.saveDirectory)).rejects.toThrow(
          "Save file outside save directory",
        );
      },
    );
  });

  describe("Intégrité de la sauvegarde", () => {
    it("ne modifie pas le quick.save", async (): Promise<void> => {
      const save = await fixture();

      const before = await readFile(save.quickSavePath);

      await extractor.extract(save.saveDirectory);

      expect(await readFile(save.quickSavePath)).toEqual(before);
    });

    it("ne modifie pas le platoon", async (): Promise<void> => {
      const save = await fixture();

      const before = await readFile(save.platoonPath);

      await extractor.extract(save.saveDirectory);

      expect(await readFile(save.platoonPath)).toEqual(before);
    });
  });
});
