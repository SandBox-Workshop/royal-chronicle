import { readFile, rm, writeFile } from "node:fs/promises";

import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { Cli } from "../../../src/cli/cli.js";

import {
  createSaveFixture,
  FIXTURE_FACTION_NAME,
} from "../../fixtures/kenshi-save.fixture.js";

import type { SaveFixture } from "../../fixtures/kenshi-save.fixture.js";

describe("Cli", () => {
  const stdout: string[] = [];
  const stderr: string[] = [];
  const roots: string[] = [];

  const cli = new Cli({
    stdout: (message: string): void => {
      stdout.push(message);
    },
    stderr: (message: string): void => {
      stderr.push(message);
    },
  });

  /**
   * Crée une sauvegarde temporaire pour un test.
   */
  async function fixture(): Promise<SaveFixture> {
    const result = await createSaveFixture();

    roots.push(result.root);

    return result;
  }

  beforeEach((): void => {
    stdout.length = 0;
    stderr.length = 0;
  });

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

describe("Aide générale", () => {
  it.each([{ args: [] }, { args: ["--help"] }, { args: ["-h"] }])(
    "affiche l'aide générale avec les arguments $args",
    async ({ args }): Promise<void> => {
      const code = await cli.run(args);

      expect(code).toBe(0);
      expect(stdout.join("")).toContain("Royal Chronicle");
      expect(stderr).toEqual([]);
    },
  );

  it("présente la commande extract", async (): Promise<void> => {
    await cli.run(["--help"]);

    expect(stdout.join("")).toContain("extract");
  });
});

  describe("Aide de la commande extract", () => {
    it.each(["--help", "-h"])(
      "affiche l'aide avec %s",
      async (option): Promise<void> => {
        const code = await cli.run(["extract", option]);

        expect(code).toBe(0);
        expect(stdout.join("")).toContain("Extract a Kenshi campaign snapshot");
        expect(stderr).toEqual([]);
      },
    );

    it("présente les options disponibles", async (): Promise<void> => {
      await cli.run(["extract", "--help"]);

      const output = stdout.join("");

      expect(output).toContain("--output");
      expect(output).toContain("--pretty");
      expect(output).toContain("--help");
    });
  });

  describe("Extraction", () => {
    it("extrait une sauvegarde valide", async (): Promise<void> => {
      const save = await fixture();

      const code = await cli.run(["extract", save.saveDirectory]);

      expect(code).toBe(0);
      expect(stderr).toEqual([]);
    });

    it("écrit le snapshot sur stdout", async (): Promise<void> => {
      const save = await fixture();

      await cli.run(["extract", save.saveDirectory]);

      expect(stdout.join("")).toContain(FIXTURE_FACTION_NAME);
    });

    it("produit uniquement du JSON sur stdout", async (): Promise<void> => {
      const save = await fixture();

      await cli.run(["extract", save.saveDirectory]);

      expect(() => JSON.parse(stdout.join(""))).not.toThrow();
    });

    it("prend en charge l'option pretty", async (): Promise<void> => {
      const save = await fixture();

      const code = await cli.run(["extract", save.saveDirectory, "--pretty"]);

      expect(code).toBe(0);

      expect(stdout.join("")).toContain('\n  "schemaVersion": 1');
    });

    it.each(["--output", "-o"])(
      "écrit un fichier avec l'option %s",
      async (option): Promise<void> => {
        const save = await fixture();

        const output = join(save.root, "snapshot.json");

        const code = await cli.run([
          "extract",
          save.saveDirectory,
          option,
          output,
        ]);

        expect(code).toBe(0);
        expect(stdout).toEqual([]);
        expect(stderr).toEqual([]);

        expect(await readFile(output, "utf8")).toContain(FIXTURE_FACTION_NAME);
      },
    );

    it("combine les options output et pretty", async (): Promise<void> => {
      const save = await fixture();

      const output = join(save.root, "snapshot.json");

      const code = await cli.run([
        "extract",
        save.saveDirectory,
        "--output",
        output,
        "--pretty",
      ]);

      expect(code).toBe(0);

      expect(await readFile(output, "utf8")).toContain(
        '\n  "schemaVersion": 1',
      );
    });

    it("accepte les options avant le chemin", async (): Promise<void> => {
      const save = await fixture();

      const code = await cli.run(["extract", "--pretty", save.saveDirectory]);

      expect(code).toBe(0);

      expect(stdout.join("")).toContain('\n  "schemaVersion": 1');
    });
  });

  describe("Validation des arguments", () => {
    it("rejette une commande inconnue", async (): Promise<void> => {
      const code = await cli.run(["unknown"]);

      expect(code).toBe(1);
      expect(stdout).toEqual([]);

      expect(stderr.join("")).toContain("Unknown command: unknown");
    });

    it("rejette une extraction sans répertoire", async (): Promise<void> => {
      const code = await cli.run(["extract"]);

      expect(code).toBe(1);

      expect(stderr.join("")).toContain("Expected exactly one save directory");
    });

    it("rejette plusieurs répertoires", async (): Promise<void> => {
      const code = await cli.run(["extract", "save-one", "save-two"]);

      expect(code).toBe(1);

      expect(stderr.join("")).toContain("Expected exactly one save directory");
    });

    it("rejette une option inconnue", async (): Promise<void> => {
      const code = await cli.run(["extract", "save", "--unknown"]);

      expect(code).toBe(1);
      expect(stderr.join("")).toContain("Unknown option");
    });

    it.each(["--output", "-o"])(
      "rejette une valeur manquante pour %s",
      async (option): Promise<void> => {
        const code = await cli.run(["extract", "save", option]);

        expect(code).toBe(1);
        expect(stderr.join("")).toContain("Error:");
      },
    );
  });

  describe("Gestion des erreurs", () => {
    it("retourne une erreur pour une sauvegarde inexistante", async (): Promise<void> => {
      const save = await fixture();

      const code = await cli.run(["extract", join(save.root, "missing")]);

      expect(code).toBe(1);
      expect(stdout).toEqual([]);
      expect(stderr.join("")).toContain("Error:");
    });

    it("retourne une erreur pour un fichier existant", async (): Promise<void> => {
      const save = await fixture();

      const output = join(save.root, "snapshot.json");

      await writeFile(output, "original");

      const code = await cli.run([
        "extract",
        save.saveDirectory,
        "--output",
        output,
      ]);

      expect(code).toBe(1);
      expect(stdout).toEqual([]);
      expect(stderr.join("")).toContain("Error:");

      expect(await readFile(output, "utf8")).toBe("original");
    });

    it("retourne une erreur pour une sortie dans la sauvegarde", async (): Promise<void> => {
      const save = await fixture();

      const code = await cli.run([
        "extract",
        save.saveDirectory,
        "--output",
        join(save.saveDirectory, "snapshot.json"),
      ]);

      expect(code).toBe(1);

      expect(stderr.join("")).toContain(
        "Output file cannot be inside the save directory",
      );
    });

    it("termine les messages d'erreur par un saut de ligne", async (): Promise<void> => {
      await cli.run(["unknown"]);

      expect(stderr.join("").endsWith("\n")).toBe(true);
    });

    it("reste utilisable après une erreur", async (): Promise<void> => {
      expect(await cli.run(["unknown"])).toBe(1);

      const save = await fixture();

      expect(await cli.run(["extract", save.saveDirectory])).toBe(0);

      expect(stdout.join("")).toContain(FIXTURE_FACTION_NAME);
    });
  });
});
