import { Buffer } from "node:buffer";
import { describe, expect, it } from "vitest";

import { KenshiQuickSaveParser } from "../../../src/kenshi/kenshi-quick-save-parser.js";

/**
 * Encode un entier non signé sur 32 bits en Little Endian.
 */
function uint32(value: number): Buffer {
  const buffer = Buffer.alloc(4);
  buffer.writeUInt32LE(value);

  return buffer;
}

/**
 * Encode une chaîne UTF-8 préfixée par sa longueur en octets.
 */
function string(value: string): Buffer {
  const content = Buffer.from(value, "utf8");

  return Buffer.concat([uint32(content.length), content]);
}

/**
 * Construit un record minimal contenant neuf collections vides.
 */
function createRecord(name: string, id = 1, type = 56): Buffer {
  return Buffer.concat([
    uint32(0),
    uint32(type),
    uint32(id),
    string(name),
    string(`sid-${id}`),
    uint32(0),
    Buffer.alloc(36),
  ]);
}

/**
 * Construit une section supplémentaire du fichier quick.save.
 */
function createTailSection(values: number[] = []): Buffer {
  return Buffer.concat([uint32(values.length), ...values.map(uint32)]);
}

/**
 * Options de construction d'une sauvegarde synthétique.
 */
interface QuickSaveOptions {
  version?: number;
  idCounter?: number;
  recordCount?: number;
  records?: Buffer[];
  section1?: number[];
  section2?: number[];
  section3?: number[];
  section4?: number[];
}

/**
 * Construit un fichier quick.save synthétique.
 *
 * @param options - Les options de construction du fichier.
 * @returns Le contenu binaire de la sauvegarde.
 */
function createQuickSave(options: QuickSaveOptions = {}): Buffer {
  const records = options.records ?? [];

  return Buffer.concat([
    uint32(options.version ?? 15),
    uint32(options.idCounter ?? 100),
    uint32(options.recordCount ?? records.length),

    ...records,

    createTailSection(options.section1),
    createTailSection(options.section2),
    createTailSection(options.section3),
    createTailSection(options.section4),
  ]);
}

describe("KenshiQuickSaveParser", () => {
  describe("En-tête", () => {
    it("lit la version du format", () => {
      const parser = new KenshiQuickSaveParser();
      const save = parser.parse(createQuickSave());

      expect(save.header.version).toBe(15);
    });

    it("lit le compteur d'identifiants", () => {
      const parser = new KenshiQuickSaveParser();

      const save = parser.parse(createQuickSave({ idCounter: 250 }));

      expect(save.header.idCounter).toBe(250);
    });

    it("lit le nombre de records", () => {
      const parser = new KenshiQuickSaveParser();

      const save = parser.parse(
        createQuickSave({
          records: [createRecord("Player", 1), createRecord("Faction", 2, 37)],
        }),
      );

      expect(save.header.recordCount).toBe(2);
    });

    it.each([0, 1, 14, 16, 4294967295])(
      "refuse la version non prise en charge : %s",
      (version) => {
        const parser = new KenshiQuickSaveParser();

        expect(() => parser.parse(createQuickSave({ version }))).toThrow(
          `Unsupported quick save version: ${version}`,
        );
      },
    );
  });

  describe("Lecture des records", () => {
    it("accepte une sauvegarde sans record", () => {
      const parser = new KenshiQuickSaveParser();
      const save = parser.parse(createQuickSave());

      expect(save.header.recordCount).toBe(0);
      expect(save.records).toEqual([]);
    });

    it("lit un record de type joueur", () => {
      const parser = new KenshiQuickSaveParser();

      const save = parser.parse(
        createQuickSave({
          records: [createRecord("Player", 42, 56)],
        }),
      );

      expect(save.records).toHaveLength(1);
      expect(save.records[0]?.type).toBe(56);
      expect(save.records[0]?.id).toBe(42);
      expect(save.records[0]?.name).toBe("Player");
    });

    it("lit plusieurs types de records dans leur ordre d'origine", () => {
      const parser = new KenshiQuickSaveParser();

      const save = parser.parse(
        createQuickSave({
          records: [
            createRecord("Player", 1, 56),
            createRecord("Les Charognards", 2, 37),
            createRecord("Platoon", 3, 34),
            createRecord("Town", 4, 94),
          ],
        }),
      );

      expect(save.records.map((record) => record.type)).toEqual([
        56, 37, 34, 94,
      ]);

      expect(save.records.map((record) => record.name)).toEqual([
        "Player",
        "Les Charognards",
        "Platoon",
        "Town",
      ]);
    });

    it("conserve les records possédant le même nom", () => {
      const parser = new KenshiQuickSaveParser();

      const save = parser.parse(
        createQuickSave({
          records: [
            createRecord("Faction", 1, 37),
            createRecord("Faction", 2, 37),
          ],
        }),
      );

      expect(save.records).toHaveLength(2);
      expect(save.records[0]?.id).toBe(1);
      expect(save.records[1]?.id).toBe(2);
    });
  });

  describe("Sections supplémentaires", () => {
    it("initialise les quatre sections vides", () => {
      const parser = new KenshiQuickSaveParser();
      const save = parser.parse(createQuickSave());

      expect(save.tail).toEqual({
        section1: [],
        section2: [],
        section3: [],
        section4: [],
      });
    });

    it("lit la première section", () => {
      const parser = new KenshiQuickSaveParser();

      const save = parser.parse(
        createQuickSave({
          section1: [1, 2, 3],
        }),
      );

      expect(save.tail.section1).toEqual([1, 2, 3]);
    });

    it("lit la deuxième section", () => {
      const parser = new KenshiQuickSaveParser();

      const save = parser.parse(
        createQuickSave({
          section2: [10, 20, 30],
        }),
      );

      expect(save.tail.section2).toEqual([10, 20, 30]);
    });

    it("lit la troisième section", () => {
      const parser = new KenshiQuickSaveParser();

      const save = parser.parse(
        createQuickSave({
          section3: [100, 200, 300],
        }),
      );

      expect(save.tail.section3).toEqual([100, 200, 300]);
    });

    it("lit la quatrième section", () => {
      const parser = new KenshiQuickSaveParser();

      const save = parser.parse(
        createQuickSave({
          section4: [1000, 2000, 3000],
        }),
      );

      expect(save.tail.section4).toEqual([1000, 2000, 3000]);
    });

    it("distingue correctement les quatre sections", () => {
      const parser = new KenshiQuickSaveParser();

      const save = parser.parse(
        createQuickSave({
          section1: [1, 2],
          section2: [10, 20, 30],
          section3: [],
          section4: [100, 200],
        }),
      );

      expect(save.tail).toEqual({
        section1: [1, 2],
        section2: [10, 20, 30],
        section3: [],
        section4: [100, 200],
      });
    });

    it("conserve les valeurs dans leur ordre d'origine", () => {
      const parser = new KenshiQuickSaveParser();

      const save = parser.parse(
        createQuickSave({
          section1: [30, 10, 20, 10],
        }),
      );

      expect(save.tail.section1).toEqual([30, 10, 20, 10]);
    });

    it("conserve les valeurs limites d'un UInt32", () => {
      const parser = new KenshiQuickSaveParser();

      const save = parser.parse(
        createQuickSave({
          section1: [0, 4294967295],
        }),
      );

      expect(save.tail.section1).toEqual([0, 4294967295]);
    });

    it("lit une section contenant un grand nombre de valeurs", () => {
      const parser = new KenshiQuickSaveParser();

      const values = Array.from({ length: 106148 }, (_, index) => index);

      const save = parser.parse(createQuickSave({ section3: values }));

      expect(save.tail.section3).toHaveLength(106148);
      expect(save.tail.section3).toEqual(values);
    });
  });

  describe("Lecture complète", () => {
    it("lit les records suivis des quatre sections", () => {
      const parser = new KenshiQuickSaveParser();

      const save = parser.parse(
        createQuickSave({
          records: [
            createRecord("Player", 1, 56),
            createRecord("Les Charognards", 2, 37),
          ],
          section1: [1, 2],
          section2: [3, 4],
          section3: [5, 6],
          section4: [7, 8],
        }),
      );

      expect(save.header.recordCount).toBe(2);
      expect(save.records).toHaveLength(2);
      expect(save.records[0]?.name).toBe("Player");
      expect(save.records[1]?.name).toBe("Les Charognards");

      expect(save.tail).toEqual({
        section1: [1, 2],
        section2: [3, 4],
        section3: [5, 6],
        section4: [7, 8],
      });
    });
  });

  describe("Gestion des erreurs", () => {
    it("refuse un fichier vide", () => {
      const parser = new KenshiQuickSaveParser();

      expect(() => parser.parse(Buffer.alloc(0))).toThrow(RangeError);
    });

    it.each([1, 4, 8, 11])(
      "refuse un en-tête tronqué de %s octets",
      (length) => {
        const parser = new KenshiQuickSaveParser();

        expect(() => parser.parse(Buffer.alloc(length))).toThrow(RangeError);
      },
    );

    it("refuse un record tronqué", () => {
      const parser = new KenshiQuickSaveParser();

      const record = createRecord("Player");

      const buffer = Buffer.concat([
        uint32(15),
        uint32(100),
        uint32(1),
        record.subarray(0, record.length - 1),
      ]);

      expect(() => parser.parse(buffer)).toThrow(RangeError);
    });

    it("refuse un nombre déclaré de records trop élevé", () => {
      const parser = new KenshiQuickSaveParser();

      const buffer = createQuickSave({
        records: [createRecord("Player")],
        recordCount: 2,
      });

      expect(() => parser.parse(buffer)).toThrow(RangeError);
    });

    it("refuse une sauvegarde sans sections supplémentaires", () => {
      const parser = new KenshiQuickSaveParser();

      const buffer = Buffer.concat([uint32(15), uint32(100), uint32(0)]);

      expect(() => parser.parse(buffer)).toThrow(RangeError);
    });

    it("refuse une section dont le compteur est tronqué", () => {
      const parser = new KenshiQuickSaveParser();

      const buffer = createQuickSave();
      const truncated = buffer.subarray(0, buffer.length - 1);

      expect(() => parser.parse(truncated)).toThrow(RangeError);
    });

    it("refuse une section dont les valeurs sont tronquées", () => {
      const parser = new KenshiQuickSaveParser();

      const buffer = createQuickSave({
        section4: [1, 2, 3],
      });

      const truncated = buffer.subarray(0, buffer.length - 4);

      expect(() => parser.parse(truncated)).toThrow("Truncated tail section");
    });

    it("refuse un compteur de section excessif", () => {
      const parser = new KenshiQuickSaveParser();

      const buffer = Buffer.concat([
        uint32(15),
        uint32(100),
        uint32(0),
        uint32(4294967295),
      ]);

      expect(() => parser.parse(buffer)).toThrow("Truncated tail section");
    });

    it("refuse les octets résiduels", () => {
      const parser = new KenshiQuickSaveParser();

      const buffer = Buffer.concat([createQuickSave(), Buffer.from([1, 2, 3])]);

      expect(() => parser.parse(buffer)).toThrow(
        "Unexpected trailing data: 3 bytes",
      );
    });
  });

  describe("Réutilisation du parser", () => {
    it("analyse plusieurs sauvegardes indépendamment", () => {
      const parser = new KenshiQuickSaveParser();

      const first = parser.parse(createQuickSave({ section1: [1, 2] }));

      const second = parser.parse(createQuickSave({ section1: [3, 4] }));

      expect(first.tail.section1).toEqual([1, 2]);
      expect(second.tail.section1).toEqual([3, 4]);
    });

    it("reste utilisable après une erreur de parsing", () => {
      const parser = new KenshiQuickSaveParser();

      expect(() => parser.parse(Buffer.alloc(0))).toThrow(RangeError);

      const save = parser.parse(createQuickSave());

      expect(save.records).toEqual([]);
      expect(save.tail.section1).toEqual([]);
    });
  });

  describe("Intégrité des données", () => {
    it("ne modifie pas le contenu du buffer original", () => {
      const parser = new KenshiQuickSaveParser();

      const buffer = createQuickSave({
        records: [createRecord("Player")],
        section1: [1, 2, 3],
      });

      const original = Buffer.from(buffer);

      parser.parse(buffer);

      expect(buffer).toEqual(original);
    });
  });
});
