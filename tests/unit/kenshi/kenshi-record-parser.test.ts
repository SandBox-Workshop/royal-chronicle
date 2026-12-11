import { Buffer } from "node:buffer";
import { describe, expect, it } from "vitest";

import { BinaryReader } from "../../../src/binary/binary-reader.js";
import { KenshiRecordParser } from "../../../src/kenshi/kenshi-record-parser.js";

/**
 * Encode un entier non signé sur 8 bits.
 */
function uint8(value: number): Buffer {
  const buffer = Buffer.alloc(1);
  buffer.writeUInt8(value);
  return buffer;
}

/**
 * Encode un entier non signé sur 32 bits en Little Endian.
 */
function uint32(value: number): Buffer {
  const buffer = Buffer.alloc(4);
  buffer.writeUInt32LE(value);
  return buffer;
}

/**
 * Encode un nombre flottant sur 32 bits en Little Endian.
 */
function float32(value: number): Buffer {
  const buffer = Buffer.alloc(4);
  buffer.writeFloatLE(value);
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
 * Construit une collection binaire préfixée par son nombre d'éléments.
 */
function collection(entries: Buffer[] = []): Buffer {
  return Buffer.concat([uint32(entries.length), ...entries]);
}

/**
 * Construit une propriété nommée.
 */
function property(key: string, value: Buffer): Buffer {
  return Buffer.concat([string(key), value]);
}

/**
 * Sections binaires facultatives d'un record de test.
 */
interface RecordSections {
  boolProperties?: Buffer[];
  floatProperties?: Buffer[];
  intProperties?: Buffer[];
  vectorProperties?: Buffer[];
  quaternionProperties?: Buffer[];
  stringProperties?: Buffer[];
  fileReferences?: Buffer[];
  dataReferences?: Buffer[];
  references?: Buffer[];
}

/**
 * Construit un record binaire conforme à la structure étudiée.
 *
 * Les collections non renseignées sont encodées comme des
 * collections vides.
 */
function createRecord(
  sections: RecordSections = {},
  name = "Ysolde Varn",
): Buffer {
  return Buffer.concat([
    uint32(1),
    uint32(25),
    uint32(42),
    string(name),
    string("test-sid"),
    uint32(0),

    collection(sections.boolProperties),
    collection(sections.floatProperties),
    collection(sections.intProperties),
    collection(sections.vectorProperties),
    collection(sections.quaternionProperties),
    collection(sections.stringProperties),
    collection(sections.fileReferences),
    collection(sections.dataReferences),
    collection(sections.references),
  ]);
}

/**
 * Initialise un parser à partir d'un buffer de test.
 */
function createParser(buffer: Buffer): KenshiRecordParser {
  return new KenshiRecordParser(new BinaryReader(buffer));
}

describe("KenshiRecordParser", () => {
  describe("Identification du record", () => {
    it("lit les champs d'identification", () => {
      const record = createParser(createRecord()).parseRecord();

      expect(record.prefix).toBe(1);
      expect(record.type).toBe(25);
      expect(record.id).toBe(42);
      expect(record.name).toBe("Ysolde Varn");
      expect(record.sid).toBe("test-sid");
      expect(record.unknown).toBe(0);
    });

    it("lit un nom contenant des caractères accentués", () => {
      const buffer = createRecord({}, "Sœur-Morte");
      const record = createParser(buffer).parseRecord();

      expect(record.name).toBe("Sœur-Morte");
    });

    it("accepte un nom vide", () => {
      const record = createParser(createRecord({}, "")).parseRecord();

      expect(record.name).toBe("");
    });
  });

  describe("Collections vides", () => {
    it("initialise toutes les collections", () => {
      const record = createParser(createRecord()).parseRecord();

      expect(record.boolProperties.size).toBe(0);
      expect(record.floatProperties.size).toBe(0);
      expect(record.intProperties.size).toBe(0);
      expect(record.vectorProperties.size).toBe(0);
      expect(record.quaternionProperties.size).toBe(0);
      expect(record.stringProperties.size).toBe(0);
      expect(record.fileReferences.size).toBe(0);
      expect(record.dataReferences.size).toBe(0);
      expect(record.references).toEqual([]);
    });
  });

  describe("Propriétés booléennes", () => {
    it("lit les valeurs vraies et fausses", () => {
      const buffer = createRecord({
        boolProperties: [
          property("passive", uint8(1)),
          property("stealth", uint8(0)),
        ],
      });

      const record = createParser(buffer).parseRecord();

      expect(record.boolProperties.get("passive")).toBe(true);
      expect(record.boolProperties.get("stealth")).toBe(false);
    });

    it("interprète une valeur non nulle comme vraie", () => {
      const buffer = createRecord({
        boolProperties: [property("active", uint8(2))],
      });

      const record = createParser(buffer).parseRecord();

      expect(record.boolProperties.get("active")).toBe(true);
    });
  });

  describe("Propriétés flottantes", () => {
    it("lit plusieurs nombres flottants", () => {
      const buffer = createRecord({
        floatProperties: [
          property("strength", float32(12.5)),
          property("modifier", float32(-2.75)),
        ],
      });

      const record = createParser(buffer).parseRecord();

      expect(record.floatProperties.get("strength")).toBe(12.5);
      expect(record.floatProperties.get("modifier")).toBe(-2.75);
    });
  });

  describe("Propriétés entières", () => {
    it("lit plusieurs entiers non signés", () => {
      const buffer = createRecord({
        intProperties: [
          property("player money", uint32(2855)),
          property("time day", uint32(12)),
          property("members", uint32(4)),
        ],
      });

      const record = createParser(buffer).parseRecord();

      expect(record.intProperties.get("player money")).toBe(2855);
      expect(record.intProperties.get("time day")).toBe(12);
      expect(record.intProperties.get("members")).toBe(4);
    });

    it("conserve la valeur maximale d'un UInt32", () => {
      const buffer = createRecord({
        intProperties: [property("unknown", uint32(4294967295))],
      });

      const record = createParser(buffer).parseRecord();

      expect(record.intProperties.get("unknown")).toBe(4294967295);
    });
  });

  describe("Propriétés vectorielles", () => {
    it("lit les trois composantes d'un vecteur", () => {
      const buffer = createRecord({
        vectorProperties: [
          property(
            "position",
            Buffer.concat([float32(100.5), float32(20), float32(-300.25)]),
          ),
        ],
      });

      const record = createParser(buffer).parseRecord();

      expect(record.vectorProperties.get("position")).toEqual({
        x: 100.5,
        y: 20,
        z: -300.25,
      });
    });
  });

  describe("Propriétés quaternion", () => {
    it("lit les quatre composantes d'un quaternion", () => {
      const buffer = createRecord({
        quaternionProperties: [
          property(
            "rotation",
            Buffer.concat([
              float32(0.5),
              float32(0.25),
              float32(-0.5),
              float32(1),
            ]),
          ),
        ],
      });

      const record = createParser(buffer).parseRecord();

      expect(record.quaternionProperties.get("rotation")).toEqual({
        x: 0.5,
        y: 0.25,
        z: -0.5,
        w: 1,
      });
    });
  });

  describe("Propriétés textuelles", () => {
    it("lit plusieurs propriétés textuelles", () => {
      const buffer = createRecord({
        stringProperties: [
          property("pfaction name", string("Les Charognards")),
          property("area", string("Zone Frontalière")),
        ],
      });

      const record = createParser(buffer).parseRecord();

      expect(record.stringProperties.get("pfaction name")).toBe(
        "Les Charognards",
      );

      expect(record.stringProperties.get("area")).toBe("Zone Frontalière");
    });

    it("accepte une propriété textuelle vide", () => {
      const buffer = createRecord({
        stringProperties: [property("description", string(""))],
      });

      const record = createParser(buffer).parseRecord();

      expect(record.stringProperties.get("description")).toBe("");
    });
  });

  describe("Références de fichiers", () => {
    it("lit une référence vers un fichier platoon", () => {
      const buffer = createRecord({
        fileReferences: [
          property("content file", string("Sans-Nom_0.platoon")),
        ],
      });

      const record = createParser(buffer).parseRecord();

      expect(record.fileReferences.get("content file")).toBe(
        "Sans-Nom_0.platoon",
      );
    });
  });

  describe("Références de données", () => {
    it("lit plusieurs références appartenant au même groupe", () => {
      const buffer = createRecord({
        dataReferences: [
          property(
            "members",
            collection([
              Buffer.concat([
                string("member-1"),
                uint32(1),
                uint32(2),
                uint32(3),
              ]),
              Buffer.concat([
                string("member-2"),
                uint32(4),
                uint32(5),
                uint32(6),
              ]),
            ]),
          ),
        ],
      });

      const record = createParser(buffer).parseRecord();

      expect(record.dataReferences.get("members")).toEqual([
        {
          sid: "member-1",
          metadata1: 1,
          metadata2: 2,
          metadata3: 3,
        },
        {
          sid: "member-2",
          metadata1: 4,
          metadata2: 5,
          metadata3: 6,
        },
      ]);
    });

    it("accepte un groupe sans référence", () => {
      const buffer = createRecord({
        dataReferences: [property("members", collection())],
      });

      const record = createParser(buffer).parseRecord();

      expect(record.dataReferences.get("members")).toEqual([]);
    });
  });

  describe("Références finales", () => {
    it("lit une référence avec sa position et ses enfants", () => {
      const buffer = createRecord({
        references: [
          Buffer.concat([
            string("member"),
            string("character-sid"),

            float32(10),
            float32(20),
            float32(30),

            float32(0),
            float32(0),
            float32(0),
            float32(1),

            collection([string("child-1"), string("child-2")]),
          ]),
        ],
      });

      const record = createParser(buffer).parseRecord();

      expect(record.references).toEqual([
        {
          key: "member",
          sid: "character-sid",
          position: {
            x: 10,
            y: 20,
            z: 30,
          },
          rotation: {
            x: 0,
            y: 0,
            z: 0,
            w: 1,
          },
          children: ["child-1", "child-2"],
        },
      ]);
    });

    it("lit une référence sans enfant", () => {
      const buffer = createRecord({
        references: [
          Buffer.concat([
            string("member"),
            string("character-sid"),
            Buffer.alloc(28),
            collection(),
          ]),
        ],
      });

      const record = createParser(buffer).parseRecord();

      expect(record.references).toHaveLength(1);
      expect(record.references[0]?.children).toEqual([]);
    });
  });

  describe("Lecture séquentielle", () => {
    it("consomme exactement les octets du record", () => {
      const buffer = createRecord();
      const reader = new BinaryReader(buffer);
      const parser = new KenshiRecordParser(reader);

      parser.parseRecord();

      expect(reader.getOffset()).toBe(buffer.length);
      expect(reader.isEOF()).toBe(true);
    });

    it("lit plusieurs records consécutifs", () => {
      const buffer = Buffer.concat([
        createRecord({}, "Ysolde Varn"),
        createRecord({}, "Sœur-Morte"),
        createRecord({}, "Stma"),
        createRecord({}, "Vone"),
      ]);

      const reader = new BinaryReader(buffer);
      const parser = new KenshiRecordParser(reader);

      expect(parser.parseRecord().name).toBe("Ysolde Varn");
      expect(parser.parseRecord().name).toBe("Sœur-Morte");
      expect(parser.parseRecord().name).toBe("Stma");
      expect(parser.parseRecord().name).toBe("Vone");

      expect(reader.isEOF()).toBe(true);
    });
  });

  describe("Gestion des erreurs", () => {
    it("refuse un buffer vide", () => {
      const parser = createParser(Buffer.alloc(0));

      expect(() => parser.parseRecord()).toThrow(RangeError);
    });

    it("refuse un en-tête de record tronqué", () => {
      const parser = createParser(Buffer.alloc(8));

      expect(() => parser.parseRecord()).toThrow(RangeError);
    });

    it("refuse une chaîne tronquée", () => {
      const buffer = Buffer.concat([
        uint32(1),
        uint32(25),
        uint32(42),
        uint32(10),
        Buffer.from("abc"),
      ]);

      const parser = createParser(buffer);

      expect(() => parser.parseRecord()).toThrow(RangeError);
    });

    it("refuse un record dont la dernière collection est tronquée", () => {
      const buffer = createRecord();
      const truncated = buffer.subarray(0, buffer.length - 1);

      const parser = createParser(truncated);

      expect(() => parser.parseRecord()).toThrow(RangeError);
    });
  });

  describe("Intégrité des données", () => {
    it("ne modifie pas le buffer original", () => {
      const buffer = createRecord();
      const original = Buffer.from(buffer);

      createParser(buffer).parseRecord();

      expect(buffer).toEqual(original);
    });
  });
});
