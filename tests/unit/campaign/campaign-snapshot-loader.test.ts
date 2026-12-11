import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";

import { tmpdir } from "node:os";
import { join, relative } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { CampaignSnapshotLoader } from "../../../src/campaign/campaign-snapshot-loader.js";

import { createCampaignSnapshotFixture } from "../../fixtures/campaign-snapshot.fixture.js";

describe("CampaignSnapshotLoader", () => {
  const loader = new CampaignSnapshotLoader();

  let directory: string;

  beforeEach(async (): Promise<void> => {
    directory = await mkdtemp(join(tmpdir(), "royal-chronicle-snapshot-"));
  });

  afterEach(async (): Promise<void> => {
    await rm(directory, {
      recursive: true,
      force: true,
    });
  });

  /**
   * Crée un fichier temporaire destiné aux tests.
   *
   * @param content - Contenu du fichier.
   * @param filename - Nom du fichier.
   * @returns Chemin absolu du fichier créé.
   */
  async function createFile(
    content: string,
    filename = "snapshot.json",
  ): Promise<string> {
    const filePath = join(directory, filename);

    await writeFile(filePath, content, "utf8");

    return filePath;
  }

  describe("Chargement des fichiers", () => {
    it("charge un snapshot JSON valide", async (): Promise<void> => {
      const snapshot = createCampaignSnapshotFixture();

      const filePath = await createFile(JSON.stringify(snapshot));

      await expect(loader.load(filePath)).resolves.toEqual(snapshot);
    });

    it("charge un snapshot JSON indenté", async (): Promise<void> => {
      const snapshot = createCampaignSnapshotFixture();

      const filePath = await createFile(JSON.stringify(snapshot, null, 2));

      await expect(loader.load(filePath)).resolves.toEqual(snapshot);
    });

    it("charge un snapshot depuis un chemin relatif", async (): Promise<void> => {
      const snapshot = createCampaignSnapshotFixture();

      const filePath = await createFile(JSON.stringify(snapshot));

      const relativePath = relative(process.cwd(), filePath);

      await expect(loader.load(relativePath)).resolves.toEqual(snapshot);
    });

    it("accepte les espaces autour du contenu JSON", async (): Promise<void> => {
      const snapshot = createCampaignSnapshotFixture();

      const filePath = await createFile(` \n\t${JSON.stringify(snapshot)}\n `);

      await expect(loader.load(filePath)).resolves.toEqual(snapshot);
    });

    it("accepte un fichier sans extension JSON", async (): Promise<void> => {
      const snapshot = createCampaignSnapshotFixture();

      const filePath = await createFile(
        JSON.stringify(snapshot),
        "snapshot.data",
      );

      await expect(loader.load(filePath)).resolves.toEqual(snapshot);
    });

    it("charge plusieurs snapshots indépendamment", async (): Promise<void> => {
      const first = createCampaignSnapshotFixture();
      const second = createCampaignSnapshotFixture();

      second.faction.money = 5000;

      const firstPath = await createFile(JSON.stringify(first), "first.json");

      const secondPath = await createFile(
        JSON.stringify(second),
        "second.json",
      );

      const firstResult = await loader.load(firstPath);
      const secondResult = await loader.load(secondPath);

      expect(firstResult).toEqual(first);
      expect(secondResult).toEqual(second);
    });
  });

  describe("Encodage", () => {
    it("préserve les caractères Unicode", async (): Promise<void> => {
      const snapshot = createCampaignSnapshotFixture();

      const filePath = await createFile(JSON.stringify(snapshot));

      const result = await loader.load(filePath);

      expect(result.squads[0]?.characters[1]?.name).toBe("Sœur-Morte");

      expect(result.squads[1]?.name).toBe("Éclaireurs");
    });

    it("accepte un fichier UTF-8 avec BOM", async (): Promise<void> => {
      const snapshot = createCampaignSnapshotFixture();

      const filePath = await createFile(`\uFEFF${JSON.stringify(snapshot)}`);

      await expect(loader.load(filePath)).resolves.toEqual(snapshot);
    });

    it("accepte un nom de fichier contenant des espaces et des accents", async (): Promise<void> => {
      const snapshot = createCampaignSnapshotFixture();

      const filePath = await createFile(
        JSON.stringify(snapshot),
        "Campagne des Éclaireurs.json",
      );

      await expect(loader.load(filePath)).resolves.toEqual(snapshot);
    });
  });

  describe("Gestion des erreurs", () => {
    it.each(["", " ", "\t"])(
      "rejette un chemin vide : %j",
      async (filePath): Promise<void> => {
        await expect(loader.load(filePath)).rejects.toThrow(
          "Snapshot file path cannot be empty",
        );
      },
    );

    it("rejette un fichier inexistant", async (): Promise<void> => {
      const filePath = join(directory, "missing.json");

      await expect(loader.load(filePath)).rejects.toMatchObject({
        code: "ENOENT",
      });
    });

    it("rejette un répertoire utilisé comme fichier", async (): Promise<void> => {
      await expect(loader.load(directory)).rejects.toThrow();
    });

    it.each([
      "",
      " ",
      "{",
      "[",
      '{"schemaVersion":',
      '{"schemaVersion": 1,}',
      "invalid JSON",
    ])(
      "rejette un contenu JSON invalide : %j",
      async (content): Promise<void> => {
        const filePath = await createFile(content);

        await expect(loader.load(filePath)).rejects.toThrow(
          "Invalid snapshot JSON",
        );
      },
    );

    it("inclut le chemin du fichier dans les erreurs JSON", async (): Promise<void> => {
      const filePath = await createFile("{");

      await expect(loader.load(filePath)).rejects.toThrow(filePath);
    });

    it.each(["null", "true", "42", "[]", '"snapshot"'])(
      "rejette une structure JSON incompatible : %s",
      async (content): Promise<void> => {
        const filePath = await createFile(content);

        await expect(loader.load(filePath)).rejects.toThrow(
          "Expected object: snapshot",
        );
      },
    );

    it("rejette une version de schéma incompatible", async (): Promise<void> => {
      const snapshot = {
        ...createCampaignSnapshotFixture(),
        schemaVersion: 2,
      };

      const filePath = await createFile(JSON.stringify(snapshot));

      await expect(loader.load(filePath)).rejects.toThrow(
        "Unsupported snapshot schema version",
      );
    });

    it("rejette un snapshot incohérent", async (): Promise<void> => {
      const snapshot = createCampaignSnapshotFixture();

      snapshot.faction.memberCount = 100;

      const filePath = await createFile(JSON.stringify(snapshot));

      await expect(loader.load(filePath)).rejects.toThrow(
        "Member count mismatch",
      );
    });
  });

  describe("Intégrité des fichiers", () => {
    it("ne modifie pas un fichier valide", async (): Promise<void> => {
      const snapshot = createCampaignSnapshotFixture();

      const filePath = await createFile(JSON.stringify(snapshot, null, 2));

      const before = await readFile(filePath);

      await loader.load(filePath);

      const after = await readFile(filePath);

      expect(after).toEqual(before);
    });

    it("ne modifie pas un fichier JSON invalide", async (): Promise<void> => {
      const filePath = await createFile("{");

      const before = await readFile(filePath);

      await expect(loader.load(filePath)).rejects.toThrow();

      const after = await readFile(filePath);

      expect(after).toEqual(before);
    });

    it("ne modifie pas un snapshot incompatible", async (): Promise<void> => {
      const filePath = await createFile(
        JSON.stringify({
          ...createCampaignSnapshotFixture(),
          schemaVersion: 99,
        }),
      );

      const before = await readFile(filePath);

      await expect(loader.load(filePath)).rejects.toThrow();

      const after = await readFile(filePath);

      expect(after).toEqual(before);
    });
  });
});
