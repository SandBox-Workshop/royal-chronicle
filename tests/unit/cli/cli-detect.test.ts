import { readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { Cli } from "../../../src/cli/cli.js";

import { createDetectionFixture } from "../../fixtures/detection.fixture.js";

import type { DetectionFixture } from "../../fixtures/detection.fixture.js";

describe("Cli - detect", () => {
  const stdout: string[] = [];
  const stderr: string[] = [];

  const cli = new Cli({
    stdout: (message: string): void => {
      stdout.push(message);
    },
    stderr: (message: string): void => {
      stderr.push(message);
    },
  });

  let fixture: DetectionFixture;

  /**
   * Retourne les arguments nécessaires à une détection valide.
   *
   * @returns Les arguments de la commande.
   */
  function args(): string[] {
    return ["detect", fixture.beforePath, fixture.afterPath];
  }

  beforeEach(async (): Promise<void> => {
    stdout.length = 0;
    stderr.length = 0;

    fixture = await createDetectionFixture();
  });

  afterEach(async (): Promise<void> => {
    await rm(fixture.root, {
      recursive: true,
      force: true,
    });
  });

  it("présente detect dans l'aide générale", async (): Promise<void> => {
    expect(await cli.run(["--help"])).toBe(0);

    expect(stdout.join("")).toContain("detect");
    expect(stderr).toEqual([]);
  });

  it.each(["--help", "-h"])(
    "affiche l'aide de detect avec %s",
    async (option): Promise<void> => {
      expect(await cli.run(["detect", option])).toBe(0);

      expect(stdout.join("")).toContain(
        "Detect events between two campaign snapshots",
      );

      expect(stderr).toEqual([]);
    },
  );

  it("présente les options disponibles", async (): Promise<void> => {
    await cli.run(["detect", "--help"]);

    const output = stdout.join("");

    expect(output).toContain("--output");
    expect(output).toContain("--pretty");
    expect(output).toContain("--help");
    expect(output).toContain("<before> <after>");
  });

  it("détecte les événements entre deux snapshots", async (): Promise<void> => {
    expect(await cli.run(args())).toBe(0);

    expect(stderr).toEqual([]);
    expect(stdout.join("")).toContain("FACTION_RENAMED");
    expect(stdout.join("")).toContain("AREA_CHANGED");
    expect(stdout.join("")).toContain("MONEY_INCREASED");
  });

  it("écrit uniquement du JSON sur stdout", async (): Promise<void> => {
    await cli.run(args());

    expect(() => JSON.parse(stdout.join(""))).not.toThrow();
  });

  it("prend en charge pretty", async (): Promise<void> => {
    expect(await cli.run([...args(), "--pretty"])).toBe(0);

    expect(stdout.join("")).toContain('\n  "schemaVersion": 1');
  });

  it("accepte les options avant les chemins", async (): Promise<void> => {
    expect(
      await cli.run([
        "detect",
        "--pretty",
        fixture.beforePath,
        fixture.afterPath,
      ]),
    ).toBe(0);
  });

  it.each(["--output", "-o"])(
    "exporte les événements avec %s",
    async (option): Promise<void> => {
      expect(await cli.run([...args(), option, fixture.outputPath])).toBe(0);

      expect(stdout).toEqual([]);
      expect(stderr).toEqual([]);

      expect(await readFile(fixture.outputPath, "utf8")).toContain(
        "MONEY_INCREASED",
      );
    },
  );

  it("combine output et pretty", async (): Promise<void> => {
    expect(
      await cli.run([...args(), "--output", fixture.outputPath, "--pretty"]),
    ).toBe(0);

    expect(await readFile(fixture.outputPath, "utf8")).toContain(
      '\n  "schemaVersion": 1',
    );
  });

  it.each([
    { positionals: [] },
    { positionals: ["before.json"] },
    { positionals: ["before.json", "after.json", "extra.json"] },
  ])(
    "rejette un nombre incorrect de snapshots : $positionals",
    async ({ positionals }): Promise<void> => {
      expect(await cli.run(["detect", ...positionals])).toBe(1);

      expect(stderr.join("")).toContain("Expected exactly two snapshot files");

      expect(stdout).toEqual([]);
    },
  );

  it("rejette une option inconnue", async (): Promise<void> => {
    expect(await cli.run([...args(), "--unknown"])).toBe(1);

    expect(stderr.join("")).toContain("Unknown option");
  });

  it.each(["--output", "-o"])(
    "rejette une valeur manquante pour %s",
    async (option): Promise<void> => {
      expect(await cli.run([...args(), option])).toBe(1);

      expect(stderr.join("")).toContain("Error:");
    },
  );

  it("rejette un fichier inexistant", async (): Promise<void> => {
    expect(
      await cli.run([
        "detect",
        fixture.beforePath,
        join(fixture.root, "missing.json"),
      ]),
    ).toBe(1);

    expect(stdout).toEqual([]);
    expect(stderr.join("")).toContain("Error:");
  });

  it("rejette les snapshots inversés", async (): Promise<void> => {
    expect(
      await cli.run(["detect", fixture.afterPath, fixture.beforePath]),
    ).toBe(1);

    expect(stderr.join("")).toContain(
      "Snapshots are not in chronological order",
    );
  });

  it("rejette un snapshot invalide", async (): Promise<void> => {
    await writeFile(fixture.afterPath, "{invalid");

    expect(await cli.run(args())).toBe(1);

    expect(stdout).toEqual([]);
    expect(stderr.join("")).toContain("Invalid snapshot JSON");
  });

  it("refuse d'écraser un fichier existant", async (): Promise<void> => {
    await writeFile(fixture.outputPath, "original");

    expect(await cli.run([...args(), "--output", fixture.outputPath])).toBe(1);

    expect(await readFile(fixture.outputPath, "utf8")).toBe("original");
  });

  it("termine les messages d'erreur par un saut de ligne", async (): Promise<void> => {
    await cli.run(["detect"]);

    expect(stderr.join("").endsWith("\n")).toBe(true);
  });

  it("reste utilisable après une erreur", async (): Promise<void> => {
    expect(await cli.run(["detect"])).toBe(1);

    expect(await cli.run(args())).toBe(0);

    expect(stdout.join("")).toContain("MONEY_INCREASED");
  });
});
