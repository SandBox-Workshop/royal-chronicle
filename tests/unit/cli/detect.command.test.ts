import { readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { DetectCommand } from "../../../src/cli/commands/detect.command.js";

import { createDetectionFixture } from "../../fixtures/detection.fixture.js";

import type { DetectionFixture } from "../../fixtures/detection.fixture.js";
import type { DetectCommandOptions } from "../../../src/cli/commands/detect.command.js";

describe("DetectCommand", () => {
  const command = new DetectCommand();

  let fixture: DetectionFixture;

  /**
   * Construit les options de détection par défaut.
   *
   * @returns Les options associées à la fixture.
   */
  function options(): DetectCommandOptions {
    return {
      before: fixture.beforePath,
      after: fixture.afterPath,
      pretty: false,
    };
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

  it("retourne un résultat JSON valide", async (): Promise<void> => {
    const result = await command.execute(options());

    expect(() => JSON.parse(result)).not.toThrow();
  });

  it("retourne la version du schéma", async (): Promise<void> => {
    const result = await command.execute(options());

    expect(JSON.parse(result)).toMatchObject({
      schemaVersion: 1,
    });
  });

  it("retourne l'intervalle de détection", async (): Promise<void> => {
    const result = await command.execute(options());

    expect(JSON.parse(result)).toMatchObject({
      interval: {
        from: fixture.before.time,
        to: fixture.after.time,
      },
    });
  });

  it("retourne les événements attendus", async (): Promise<void> => {
    const result = await command.execute(options());

    expect(JSON.parse(result)).toMatchObject({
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

  it("produit du JSON compact par défaut", async (): Promise<void> => {
    const result = await command.execute(options());

    expect(result.trim().split("\n")).toHaveLength(1);
  });

  it("formate le JSON avec pretty", async (): Promise<void> => {
    const result = await command.execute({
      ...options(),
      pretty: true,
    });

    expect(result).toContain('\n  "schemaVersion": 1');
  });

  it("termine le JSON par un saut de ligne", async (): Promise<void> => {
    const result = await command.execute(options());

    expect(result.endsWith("\n")).toBe(true);
  });

  it("écrit le résultat dans un nouveau fichier", async (): Promise<void> => {
    await command.execute({
      ...options(),
      output: fixture.outputPath,
    });

    const content = await readFile(fixture.outputPath, "utf8");

    expect(JSON.parse(content)).toMatchObject({
      schemaVersion: 1,
    });
  });

  it("retourne une chaîne vide après export", async (): Promise<void> => {
    const result = await command.execute({
      ...options(),
      output: fixture.outputPath,
    });

    expect(result).toBe("");
  });

  it("combine les options output et pretty", async (): Promise<void> => {
    await command.execute({
      ...options(),
      output: fixture.outputPath,
      pretty: true,
    });

    expect(await readFile(fixture.outputPath, "utf8")).toContain(
      '\n  "schemaVersion": 1',
    );
  });

  it("refuse d'écraser un fichier existant", async (): Promise<void> => {
    await writeFile(fixture.outputPath, "original");

    await expect(
      command.execute({
        ...options(),
        output: fixture.outputPath,
      }),
    ).rejects.toThrow();

    expect(await readFile(fixture.outputPath, "utf8")).toBe("original");
  });

  it.each(["", " ", "   "])(
    "rejette un chemin de sortie vide : %j",
    async (output): Promise<void> => {
      await expect(
        command.execute({
          ...options(),
          output,
        }),
      ).rejects.toThrow("Output path cannot be empty");
    },
  );

  it("rejette un répertoire de sortie inexistant", async (): Promise<void> => {
    await expect(
      command.execute({
        ...options(),
        output: join(fixture.root, "missing", "events.json"),
      }),
    ).rejects.toThrow();
  });

  it("rejette un snapshot initial inexistant", async (): Promise<void> => {
    await expect(
      command.execute({
        ...options(),
        before: join(fixture.root, "missing.json"),
      }),
    ).rejects.toThrow();
  });

  it("rejette un snapshot final inexistant", async (): Promise<void> => {
    await expect(
      command.execute({
        ...options(),
        after: join(fixture.root, "missing.json"),
      }),
    ).rejects.toThrow();
  });

  it("rejette un snapshot contenant du JSON invalide", async (): Promise<void> => {
    await writeFile(fixture.afterPath, "{invalid");

    await expect(command.execute(options())).rejects.toThrow(
      "Invalid snapshot JSON",
    );
  });

  it("rejette un snapshot structurellement invalide", async (): Promise<void> => {
    await writeFile(fixture.afterPath, JSON.stringify({ schemaVersion: 1 }));

    await expect(command.execute(options())).rejects.toThrow();
  });

  it("rejette deux snapshots inversés", async (): Promise<void> => {
    await expect(
      command.execute({
        before: fixture.afterPath,
        after: fixture.beforePath,
        pretty: false,
      }),
    ).rejects.toThrow("Snapshots are not in chronological order");
  });

  it("rejette deux factions incompatibles", async (): Promise<void> => {
    fixture.after.faction.id = "different-faction";

    await writeFile(fixture.afterPath, JSON.stringify(fixture.after));

    await expect(command.execute(options())).rejects.toThrow(
      "Snapshot faction ID mismatch",
    );
  });

  it("accepte deux snapshots identiques", async (): Promise<void> => {
    const result = await command.execute({
      before: fixture.beforePath,
      after: fixture.beforePath,
      pretty: false,
    });

    expect(JSON.parse(result)).toMatchObject({
      events: [],
    });
  });

  it("ne modifie pas les fichiers sources", async (): Promise<void> => {
    const before = await readFile(fixture.beforePath);
    const after = await readFile(fixture.afterPath);

    await command.execute(options());

    expect(await readFile(fixture.beforePath)).toEqual(before);
    expect(await readFile(fixture.afterPath)).toEqual(after);
  });

  it.each(["before", "after"] as const)(
    "refuse d'écraser le snapshot %s",
    async (target): Promise<void> => {
      const output =
        target === "before" ? fixture.beforePath : fixture.afterPath;

      const original = await readFile(output);

      await expect(
        command.execute({
          ...options(),
          output,
        }),
      ).rejects.toThrow();

      expect(await readFile(output)).toEqual(original);
    },
  );

  it("ne crée aucun fichier après une erreur de détection", async (): Promise<void> => {
    await expect(
      command.execute({
        before: fixture.afterPath,
        after: fixture.beforePath,
        output: fixture.outputPath,
        pretty: false,
      }),
    ).rejects.toThrow();

    await expect(readFile(fixture.outputPath)).rejects.toThrow();
  });

  it("produit un résultat déterministe", async (): Promise<void> => {
    const first = await command.execute(options());
    const second = await command.execute(options());

    expect(first).toBe(second);
  });
});
