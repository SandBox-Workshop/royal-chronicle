import { Buffer } from "node:buffer";
import { describe, expect, it } from "vitest";

import { BinaryReader } from "../../../src/binary/binary-reader.js";

describe("BinaryReader", () => {
  describe("readUInt8", () => {
    it("lit un entier non signé sur 8 bits", () => {
      const reader = new BinaryReader(Buffer.from([255]));

      expect(reader.readUInt8()).toBe(255);
      expect(reader.getOffset()).toBe(1);
    });

    it("refuse une lecture lorsque le buffer est vide", () => {
      const reader = new BinaryReader(Buffer.alloc(0));

      expect(() => reader.readUInt8()).toThrow(RangeError);
      expect(reader.getOffset()).toBe(0);
    });
  });

  describe("readUInt32", () => {
    it("lit un entier non signé sur 32 bits en Little Endian", () => {
      const reader = new BinaryReader(Buffer.from([0x78, 0x56, 0x34, 0x12]));

      expect(reader.readUInt32()).toBe(0x12345678);
      expect(reader.getOffset()).toBe(4);
    });

    it("lit la valeur maximale d'un UInt32", () => {
      const reader = new BinaryReader(Buffer.from([0xff, 0xff, 0xff, 0xff]));

      expect(reader.readUInt32()).toBe(4294967295);
    });

    it("refuse une lecture avec moins de quatre octets", () => {
      const reader = new BinaryReader(Buffer.alloc(3));

      expect(() => reader.readUInt32()).toThrow(RangeError);
      expect(reader.getOffset()).toBe(0);
    });
  });

  describe("readFloat32", () => {
    it("lit un nombre flottant en Little Endian", () => {
      const buffer = Buffer.alloc(4);
      buffer.writeFloatLE(12.5);

      const reader = new BinaryReader(buffer);

      expect(reader.readFloat32()).toBe(12.5);
      expect(reader.getOffset()).toBe(4);
    });

    it("lit un nombre flottant négatif", () => {
      const buffer = Buffer.alloc(4);
      buffer.writeFloatLE(-42.75);

      const reader = new BinaryReader(buffer);

      expect(reader.readFloat32()).toBe(-42.75);
    });

    it("refuse une lecture avec moins de quatre octets", () => {
      const reader = new BinaryReader(Buffer.alloc(3));

      expect(() => reader.readFloat32()).toThrow(RangeError);
      expect(reader.getOffset()).toBe(0);
    });
  });

  describe("readString", () => {
    /**
     * Construit une chaîne UTF-8 préfixée par sa longueur,
     * conformément au format binaire des sauvegardes Kenshi.
     */
    function createStringBuffer(value: string): Buffer {
      const content = Buffer.from(value, "utf8");
      const prefix = Buffer.alloc(4);

      prefix.writeUInt32LE(content.length);

      return Buffer.concat([prefix, content]);
    }

    it("lit une chaîne UTF-8 préfixée par sa longueur", () => {
      const reader = new BinaryReader(createStringBuffer("Ysolde Varn"));

      expect(reader.readString()).toBe("Ysolde Varn");
      expect(reader.getOffset()).toBe(15);
    });

    it("lit une chaîne vide", () => {
      const reader = new BinaryReader(createStringBuffer(""));

      expect(reader.readString()).toBe("");
      expect(reader.getOffset()).toBe(4);
      expect(reader.isEOF()).toBe(true);
    });

    it("lit une chaîne contenant des caractères accentués", () => {
      const value = "Sœur-Morte";
      const buffer = createStringBuffer(value);
      const reader = new BinaryReader(buffer);

      expect(reader.readString()).toBe(value);
      expect(reader.getOffset()).toBe(buffer.length);
    });

    it("lit correctement plusieurs chaînes consécutives", () => {
      const buffer = Buffer.concat([
        createStringBuffer("Ysolde Varn"),
        createStringBuffer("Les Charognards"),
      ]);

      const reader = new BinaryReader(buffer);

      expect(reader.readString()).toBe("Ysolde Varn");
      expect(reader.readString()).toBe("Les Charognards");
      expect(reader.isEOF()).toBe(true);
    });

    it("refuse un préfixe de longueur tronqué", () => {
      const reader = new BinaryReader(Buffer.alloc(3));

      expect(() => reader.readString()).toThrow(RangeError);
      expect(reader.getOffset()).toBe(0);
    });

    it("refuse une chaîne dont le contenu est tronqué", () => {
      const reader = new BinaryReader(Buffer.from([5, 0, 0, 0, 65, 66]));

      expect(() => reader.readString()).toThrow(RangeError);

      // Le préfixe de longueur a déjà été lu.
      expect(reader.getOffset()).toBe(4);
    });
  });

  describe("skip", () => {
    it("avance le curseur du nombre d'octets demandé", () => {
      const reader = new BinaryReader(Buffer.from([1, 2, 3, 4]));

      reader.skip(2);

      expect(reader.getOffset()).toBe(2);
      expect(reader.readUInt8()).toBe(3);
    });

    it("accepte un déplacement nul", () => {
      const reader = new BinaryReader(Buffer.alloc(4));

      reader.skip(0);

      expect(reader.getOffset()).toBe(0);
    });

    it("autorise un déplacement jusqu'à la fin du buffer", () => {
      const reader = new BinaryReader(Buffer.alloc(4));

      reader.skip(4);

      expect(reader.isEOF()).toBe(true);
    });

    it("refuse un déplacement au-delà du buffer", () => {
      const reader = new BinaryReader(Buffer.alloc(4));

      expect(() => reader.skip(5)).toThrow(RangeError);
      expect(reader.getOffset()).toBe(0);
    });

    it.each([-1, 1.5, NaN, Infinity, -Infinity, Number.MAX_SAFE_INTEGER + 1])(
      "refuse une longueur invalide : %s",
      (length) => {
        const reader = new BinaryReader(Buffer.alloc(4));

        expect(() => reader.skip(length)).toThrow(RangeError);
        expect(reader.getOffset()).toBe(0);
      },
    );
  });

  describe("getOffset", () => {
    it("initialise le curseur à zéro", () => {
      const reader = new BinaryReader(Buffer.alloc(8));

      expect(reader.getOffset()).toBe(0);
    });

    it("met à jour le curseur après plusieurs lectures", () => {
      const reader = new BinaryReader(Buffer.alloc(9));

      reader.readUInt8();
      expect(reader.getOffset()).toBe(1);

      reader.readUInt32();
      expect(reader.getOffset()).toBe(5);

      reader.readFloat32();
      expect(reader.getOffset()).toBe(9);
    });
  });

  describe("getRemaining", () => {
    it("retourne la taille initiale du buffer", () => {
      const reader = new BinaryReader(Buffer.alloc(8));

      expect(reader.getRemaining()).toBe(8);
    });

    it("diminue après chaque lecture", () => {
      const reader = new BinaryReader(Buffer.alloc(8));

      reader.readUInt32();

      expect(reader.getRemaining()).toBe(4);

      reader.skip(4);

      expect(reader.getRemaining()).toBe(0);
    });
  });

  describe("isEOF", () => {
    it("détecte immédiatement un buffer vide", () => {
      const reader = new BinaryReader(Buffer.alloc(0));

      expect(reader.isEOF()).toBe(true);
    });

    it("retourne false tant que des octets restent à lire", () => {
      const reader = new BinaryReader(Buffer.alloc(2));

      expect(reader.isEOF()).toBe(false);

      reader.readUInt8();

      expect(reader.isEOF()).toBe(false);
    });

    it("détecte la fin du buffer après la dernière lecture", () => {
      const reader = new BinaryReader(Buffer.alloc(1));

      reader.readUInt8();

      expect(reader.isEOF()).toBe(true);
    });
  });

  describe("Intégrité des données", () => {
    it("ne modifie pas le contenu du buffer original", () => {
      const buffer = Buffer.from([1, 2, 3, 4, 5]);
      const original = Buffer.from(buffer);
      const reader = new BinaryReader(buffer);

      reader.readUInt8();
      reader.readUInt32();

      expect(buffer).toEqual(original);
    });
  });
});
