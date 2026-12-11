import { Buffer } from "node:buffer";
import { describe, expect, it } from "vitest";

import { KenshiPlatoonParser } from "../../../src/kenshi/kenshi-platoon-parser.js";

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
function createRecord(name: string, id = 1): Buffer {
  return Buffer.concat([
    uint32(0),
    uint32(25),
    uint32(id),
    string(name),
    string(`sid-${id}`),
    uint32(0),
    Buffer.alloc(36),
  ]);
}

/**
 * Construit un fichier platoon synthétique.
 *
 * @param records - Les records binaires à intégrer.
 * @param version - La version du format binaire.
 * @param idCounter - Le compteur d'identifiants.
 * @param recordCount - Le nombre de records déclaré dans l'en-tête.
 * @returns Le contenu binaire du fichier platoon.
 */
function createPlatoon(
  records: Buffer[] = [],
  version = 15,
  idCounter = 100,
  recordCount = records.length,
): Buffer {
  return Buffer.concat([
    uint32(version),
    uint32(idCounter),
    uint32(recordCount),
    ...records,
  ]);
}

describe("KenshiPlatoonParser", () => {
  describe("En-tête", () => {
    it("lit la version du format", () => {
      const parser = new KenshiPlatoonParser();
      const platoon = parser.parse(createPlatoon());

      expect(platoon.header.version).toBe(15);
    });

    it("lit le compteur d'identifiants", () => {
      const parser = new KenshiPlatoonParser();
      const platoon = parser.parse(createPlatoon([], 15, 250));

      expect(platoon.header.idCounter).toBe(250);
    });

    it("lit le nombre de records", () => {
      const parser = new KenshiPlatoonParser();

      const platoon = parser.parse(
        createPlatoon([createRecord("Ysolde Varn"), createRecord("Stma", 2)]),
      );

      expect(platoon.header.recordCount).toBe(2);
    });

    it.each([0, 1, 14, 16, 4294967295])(
      "refuse la version non prise en charge : %s",
      (version) => {
        const parser = new KenshiPlatoonParser();

        expect(() => parser.parse(createPlatoon([], version))).toThrow(
          `Unsupported platoon version: ${version}`,
        );
      },
    );
  });

  describe("Lecture des records", () => {
    it("accepte un platoon sans record", () => {
      const parser = new KenshiPlatoonParser();
      const platoon = parser.parse(createPlatoon());

      expect(platoon.header.recordCount).toBe(0);
      expect(platoon.records).toEqual([]);
    });

    it("lit un platoon contenant un seul record", () => {
      const parser = new KenshiPlatoonParser();

      const platoon = parser.parse(
        createPlatoon([createRecord("Ysolde Varn")]),
      );

      expect(platoon.records).toHaveLength(1);
      expect(platoon.records[0]?.name).toBe("Ysolde Varn");
      expect(platoon.records[0]?.id).toBe(1);
    });

    it("lit plusieurs records dans leur ordre d'origine", () => {
      const parser = new KenshiPlatoonParser();

      const platoon = parser.parse(
        createPlatoon([
          createRecord("Ysolde Varn", 1),
          createRecord("Sœur-Morte", 2),
          createRecord("Stma", 3),
          createRecord("Vone", 4),
        ]),
      );

      expect(platoon.records).toHaveLength(4);

      expect(platoon.records.map((record) => record.name)).toEqual([
        "Ysolde Varn",
        "Sœur-Morte",
        "Stma",
        "Vone",
      ]);

      expect(platoon.records.map((record) => record.id)).toEqual([1, 2, 3, 4]);
    });

    it("conserve les records possédant le même nom", () => {
      const parser = new KenshiPlatoonParser();

      const platoon = parser.parse(
        createPlatoon([
          createRecord("Character", 1),
          createRecord("Character", 2),
        ]),
      );

      expect(platoon.records).toHaveLength(2);
      expect(platoon.records[0]?.id).toBe(1);
      expect(platoon.records[1]?.id).toBe(2);
    });

    it("conserve les collections du record analysé", () => {
      const parser = new KenshiPlatoonParser();

      const platoon = parser.parse(
        createPlatoon([createRecord("Ysolde Varn")]),
      );

      const record = platoon.records[0];

      expect(record?.boolProperties).toEqual(new Map());
      expect(record?.floatProperties).toEqual(new Map());
      expect(record?.intProperties).toEqual(new Map());
      expect(record?.vectorProperties).toEqual(new Map());
      expect(record?.quaternionProperties).toEqual(new Map());
      expect(record?.stringProperties).toEqual(new Map());
      expect(record?.fileReferences).toEqual(new Map());
      expect(record?.dataReferences).toEqual(new Map());
      expect(record?.references).toEqual([]);
    });
  });

  describe("Gestion des erreurs", () => {
    it("refuse un fichier vide", () => {
      const parser = new KenshiPlatoonParser();

      expect(() => parser.parse(Buffer.alloc(0))).toThrow(RangeError);
    });

    it.each([1, 4, 8, 11])(
      "refuse un en-tête tronqué de %s octets",
      (length) => {
        const parser = new KenshiPlatoonParser();

        expect(() => parser.parse(Buffer.alloc(length))).toThrow(RangeError);
      },
    );

    it("refuse un record tronqué", () => {
      const parser = new KenshiPlatoonParser();
      const buffer = createPlatoon([createRecord("Ysolde Varn")]);

      const truncated = buffer.subarray(0, buffer.length - 1);

      expect(() => parser.parse(truncated)).toThrow(RangeError);
    });

    it("refuse un nombre déclaré de records trop élevé", () => {
      const parser = new KenshiPlatoonParser();

      const buffer = createPlatoon([createRecord("Ysolde Varn")], 15, 100, 2);

      expect(() => parser.parse(buffer)).toThrow(RangeError);
    });

    it("refuse un nombre déclaré de records trop faible", () => {
      const parser = new KenshiPlatoonParser();

      const buffer = createPlatoon(
        [createRecord("Ysolde Varn", 1), createRecord("Stma", 2)],
        15,
        100,
        1,
      );

      expect(() => parser.parse(buffer)).toThrow("Unexpected trailing data");
    });

    it("refuse les octets résiduels", () => {
      const parser = new KenshiPlatoonParser();

      const buffer = Buffer.concat([createPlatoon(), Buffer.from([1, 2, 3])]);

      expect(() => parser.parse(buffer)).toThrow(
        "Unexpected trailing data: 3 bytes",
      );
    });
  });

  describe("Réutilisation du parser", () => {
    it("analyse plusieurs fichiers indépendamment", () => {
      const parser = new KenshiPlatoonParser();

      const first = parser.parse(createPlatoon([createRecord("Ysolde Varn")]));

      const second = parser.parse(createPlatoon([createRecord("Stma")]));

      expect(first.records[0]?.name).toBe("Ysolde Varn");
      expect(second.records[0]?.name).toBe("Stma");
    });

    it("reste utilisable après une erreur de parsing", () => {
      const parser = new KenshiPlatoonParser();

      expect(() => parser.parse(Buffer.alloc(0))).toThrow(RangeError);

      const platoon = parser.parse(createPlatoon());

      expect(platoon.records).toEqual([]);
    });
  });

  describe("Intégrité des données", () => {
    it("ne modifie pas le contenu du buffer original", () => {
      const parser = new KenshiPlatoonParser();

      const buffer = createPlatoon([createRecord("Ysolde Varn")]);

      const original = Buffer.from(buffer);

      parser.parse(buffer);

      expect(buffer).toEqual(original);
    });
  });
});
