import { Buffer } from "node:buffer";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const FIXTURE_FACTION_ID = "204-gamedata.base";
export const FIXTURE_FACTION_NAME = "Les Charognards";
export const FIXTURE_PLATOON_FILE = "platoon/Sans-Nom_0.platoon";

interface FixtureReference {
  readonly key: string;
  readonly sid: string;
  readonly children: readonly string[];
}

interface FixtureRecord {
  readonly type: number;
  readonly id: number;
  readonly name: string;
  readonly sid: string;
  readonly integers?: Readonly<Record<string, number>>;
  readonly strings?: Readonly<Record<string, string>>;
  readonly files?: Readonly<Record<string, string>>;
  readonly references?: readonly FixtureReference[];
}

/**
 * Représente les options de génération d'une sauvegarde.
 */
export interface SaveFixtureOptions {
  readonly sourceFile?: string;
  readonly writePlatoon?: boolean;
  readonly quickSaveBuffer?: Buffer;
  readonly platoonBuffer?: Buffer;
}

/**
 * Représente les chemins d'une sauvegarde temporaire.
 */
export interface SaveFixture {
  readonly root: string;
  readonly saveDirectory: string;
  readonly quickSavePath: string;
  readonly platoonPath: string;
}

/**
 * Encode un entier non signé sur quatre octets.
 */
function uint32(value: number): Buffer {
  const buffer = Buffer.alloc(4);

  buffer.writeUInt32LE(value);

  return buffer;
}

/**
 * Encode une chaîne UTF-8 préfixée par sa longueur.
 */
function string(value: string): Buffer {
  const buffer = Buffer.from(value, "utf8");

  return Buffer.concat([uint32(buffer.length), buffer]);
}

/**
 * Encode une collection de propriétés entières.
 */
function integers(values: Readonly<Record<string, number>>): Buffer {
  const entries = Object.entries(values);

  return Buffer.concat([
    uint32(entries.length),
    ...entries.flatMap(([key, value]) => [string(key), uint32(value)]),
  ]);
}

/**
 * Encode une collection de propriétés textuelles.
 */
function strings(values: Readonly<Record<string, string>>): Buffer {
  const entries = Object.entries(values);

  return Buffer.concat([
    uint32(entries.length),
    ...entries.flatMap(([key, value]) => [string(key), string(value)]),
  ]);
}

/**
 * Encode les références d'un record.
 */
function references(values: readonly FixtureReference[]): Buffer {
  return Buffer.concat([
    uint32(values.length),
    ...values.flatMap((reference) => [
      string(reference.key),
      string(reference.sid),
      Buffer.alloc(12),
      Buffer.alloc(16),
      uint32(reference.children.length),
      ...reference.children.map(string),
    ]),
  ]);
}

/**
 * Encode un record selon le format binaire Kenshi.
 */
function record(value: FixtureRecord): Buffer {
  return Buffer.concat([
    uint32(0),
    uint32(value.type),
    uint32(value.id),
    string(value.name),
    string(value.sid),
    uint32(0),

    // Propriétés booléennes.
    uint32(0),

    // Propriétés flottantes.
    uint32(0),

    // Propriétés entières.
    integers(value.integers ?? {}),

    // Propriétés vectorielles.
    uint32(0),

    // Propriétés quaternioniques.
    uint32(0),

    // Propriétés textuelles.
    strings(value.strings ?? {}),

    // Références de fichiers.
    strings(value.files ?? {}),

    // Références de données.
    uint32(0),

    // Références finales.
    references(value.references ?? []),
  ]);
}

/**
 * Encode l'en-tête et les records d'un fichier Kenshi.
 */
function container(records: readonly FixtureRecord[]): Buffer {
  return Buffer.concat([
    uint32(15),
    uint32(100),
    uint32(records.length),
    ...records.map(record),
  ]);
}

/**
 * Génère un fichier quick.save synthétique.
 *
 * @param sourceFile - Le chemin du platoon référencé.
 * @returns Le contenu binaire de la sauvegarde.
 */
export function createQuickSaveBuffer(
  sourceFile = FIXTURE_PLATOON_FILE,
): Buffer {
  return Buffer.concat([
    container([
      {
        type: 56,
        id: 1,
        name: "Player",
        sid: "player",
        integers: {
          "player money": 2855,
          members: 1,
          squads: 1,
          "time day": 12,
          "time hour": 8,
          "time minute": 58,
        },
        strings: {
          "pfaction name": FIXTURE_FACTION_NAME,
          area: "Zone Frontalière",
        },
      },
      {
        type: 37,
        id: 2,
        name: FIXTURE_FACTION_NAME,
        sid: "faction",
        strings: {
          "gamedata stringID": FIXTURE_FACTION_ID,
        },
      },
      {
        type: 34,
        id: 3,
        name: "Sans-Nom_0",
        sid: "Sans-Nom_0",
        strings: {
          "platoon stringID": "Sans-Nom_0",
          "faction stringID": FIXTURE_FACTION_ID,
          "faction name": FIXTURE_FACTION_NAME,
        },
        files: {
          "content file": sourceFile,
        },
      },
    ]),

    // Les quatre sections finales du quick.save.
    uint32(0),
    uint32(0),
    uint32(0),
    uint32(0),
  ]);
}

/**
 * Génère un fichier platoon contenant un personnage.
 *
 * @returns Le contenu binaire du platoon.
 */
export function createPlatoonBuffer(): Buffer {
  return container([
    {
      type: 36,
      id: 10,
      name: "0",
      sid: "character-state",
      strings: {
        name: "Ysolde Varn",
        "owner faction ID": FIXTURE_FACTION_ID,
      },
      integers: {
        handleCS: 228515632,
        handleS: 1348632832,
        handleC: 1,
        handleI: 1,
        handleTYPE: 1,
      },
    },
    {
      type: 30,
      id: 11,
      name: "0",
      sid: "squad",
      references: [
        {
          key: "member-1",
          sid: "character-template",
          children: ["character-state"],
        },
      ],
    },
  ]);
}

/**
 * Crée une sauvegarde synthétique dans un répertoire temporaire.
 *
 * @param options - Les options de génération.
 * @returns Les chemins des fichiers générés.
 */
export async function createSaveFixture(
  options: SaveFixtureOptions = {},
): Promise<SaveFixture> {
  const root = await mkdtemp(join(tmpdir(), "royal-chronicle-"));

  const saveDirectory = join(root, "save");

  const quickSavePath = join(saveDirectory, "quick.save");

  const platoonPath = join(saveDirectory, FIXTURE_PLATOON_FILE);

  await mkdir(join(saveDirectory, "platoon"), {
    recursive: true,
  });

  await writeFile(
    quickSavePath,
    options.quickSaveBuffer ?? createQuickSaveBuffer(options.sourceFile),
  );

  if (options.writePlatoon !== false) {
    await writeFile(
      platoonPath,
      options.platoonBuffer ?? createPlatoonBuffer(),
    );
  }

  return {
    root,
    saveDirectory,
    quickSavePath,
    platoonPath,
  };
}
