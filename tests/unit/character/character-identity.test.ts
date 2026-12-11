import { describe, expect, it } from "vitest";

import { CharacterIdentity } from "../../../src/character/character-identity.js";

import type { CharacterHandle } from "../../../src/character/character-identity.types.js";

import type { KenshiRecord } from "../../../src/kenshi/kenshi-record.types.js";

/**
 * Handle de référence issu de la campagne Ysolde Varn.
 */
const DEFAULT_HANDLE: Readonly<CharacterHandle> = Object.freeze({
  cs: 228515632,
  s: 1348632832,
  c: 1,
  i: 1,
  type: 1,
});

/**
 * Construit un record de personnage synthétique.
 *
 * @param overrides - Les propriétés du record à remplacer.
 * @returns Le record de personnage.
 */
function createRecord(overrides: Partial<KenshiRecord> = {}): KenshiRecord {
  return {
    prefix: 0,
    type: 36,
    id: 1589,
    name: "Ysolde Varn",
    sid: "1589-Sans-Nom_0.platoon-INGAME",
    unknown: 0,

    boolProperties: new Map(),
    floatProperties: new Map(),

    intProperties: new Map([
      ["handleCS", DEFAULT_HANDLE.cs],
      ["handleS", DEFAULT_HANDLE.s],
      ["handleC", DEFAULT_HANDLE.c],
      ["handleI", DEFAULT_HANDLE.i],
      ["handleTYPE", DEFAULT_HANDLE.type],
    ]),

    vectorProperties: new Map(),
    quaternionProperties: new Map(),
    stringProperties: new Map(),
    fileReferences: new Map(),
    dataReferences: new Map(),
    references: [],

    ...overrides,
  };
}

describe("CharacterIdentity", () => {
  describe("Extraction de l'identité", () => {
    it("extrait les cinq composants du handle", () => {
      const service = new CharacterIdentity();
      const identity = service.extract(createRecord());

      expect(identity.handle).toEqual(DEFAULT_HANDLE);
    });

    it("construit la clé composite dans le bon ordre", () => {
      const service = new CharacterIdentity();
      const identity = service.extract(createRecord());

      expect(identity.key).toBe("228515632:1348632832:1:1:1");
    });

    it("ignore les propriétés supplémentaires du record", () => {
      const service = new CharacterIdentity();
      const record = createRecord();

      record.intProperties.set("strength", 25);
      record.intProperties.set("dexterity", 15);

      const identity = service.extract(record);

      expect(identity.handle).toEqual(DEFAULT_HANDLE);
    });

    it.each([
      {
        name: "Ysolde Varn",
        s: 1348632832,
        i: 1,
        key: "228515632:1348632832:1:1:1",
      },
      {
        name: "Sœur-Morte",
        s: 3698242304,
        i: 2,
        key: "228515632:3698242304:1:2:1",
      },
      {
        name: "Stma",
        s: 3428222720,
        i: 3,
        key: "228515632:3428222720:1:3:1",
      },
      {
        name: "Vone",
        s: 3714477568,
        i: 4,
        key: "228515632:3714477568:1:4:1",
      },
    ])("reconstruit l'identité observée de $name", ({ name, s, i, key }) => {
      const service = new CharacterIdentity();
      const record = createRecord({ name });

      record.intProperties.set("handleS", s);
      record.intProperties.set("handleI", i);

      expect(service.extract(record).key).toBe(key);
    });
  });

  describe("Construction de l'identité", () => {
    it("construit une identité directement depuis un handle", () => {
      const service = new CharacterIdentity();

      const identity = service.create({
        cs: 10,
        s: 20,
        c: 30,
        i: 40,
        type: 50,
      });

      expect(identity.key).toBe("10:20:30:40:50");

      expect(identity.handle).toEqual({
        cs: 10,
        s: 20,
        c: 30,
        i: 40,
        type: 50,
      });
    });

    it("accepte les composants égaux à zéro", () => {
      const service = new CharacterIdentity();

      const identity = service.create({
        cs: 0,
        s: 0,
        c: 0,
        i: 0,
        type: 0,
      });

      expect(identity.key).toBe("0:0:0:0:0");
    });

    it("accepte la valeur maximale d'un UInt32", () => {
      const service = new CharacterIdentity();

      const identity = service.create({
        cs: 4294967295,
        s: 4294967295,
        c: 4294967295,
        i: 4294967295,
        type: 4294967295,
      });

      expect(identity.key).toBe(
        "4294967295:4294967295:4294967295:4294967295:4294967295",
      );
    });

    it("produit une identité déterministe", () => {
      const service = new CharacterIdentity();

      const first = service.create(DEFAULT_HANDLE);
      const second = service.create(DEFAULT_HANDLE);

      expect(first).toEqual(second);
    });
  });

  describe("Stabilité de l'identité", () => {
    it("conserve l'identité lorsque l'ID du record change", () => {
      const service = new CharacterIdentity();

      const first = service.extract(createRecord({ id: 1589 }));

      const second = service.extract(createRecord({ id: 2500 }));

      expect(service.equals(first, second)).toBe(true);
    });

    it("conserve l'identité lorsque le SID change", () => {
      const service = new CharacterIdentity();

      const first = service.extract(
        createRecord({
          sid: "1589-Sans-Nom_0.platoon-INGAME",
        }),
      );

      const second = service.extract(
        createRecord({
          sid: "2500-Sans-Nom_0.platoon-INGAME",
        }),
      );

      expect(service.equals(first, second)).toBe(true);
    });

    it("conserve l'identité calculée lorsque le nom change", () => {
      const service = new CharacterIdentity();

      const first = service.extract(createRecord({ name: "Ysolde Varn" }));

      const second = service.extract(createRecord({ name: "Ysolde" }));

      expect(service.equals(first, second)).toBe(true);
    });

    it("conserve l'identité calculée lorsque le SID change de platoon", () => {
      const service = new CharacterIdentity();

      const first = service.extract(
        createRecord({
          sid: "1589-Sans-Nom_0.platoon-INGAME",
        }),
      );

      const second = service.extract(
        createRecord({
          sid: "2500-Sans-Nom_1.platoon-INGAME",
        }),
      );

      expect(service.equals(first, second)).toBe(true);
    });

    it("conserve l'identité malgré plusieurs changements simultanés", () => {
      const service = new CharacterIdentity();

      const first = service.extract(createRecord());

      const second = service.extract(
        createRecord({
          id: 9999,
          name: "Renamed Character",
          sid: "9999-Sans-Nom_2.platoon-INGAME",
        }),
      );

      expect(service.equals(first, second)).toBe(true);
    });
  });

  describe("Comparaison des identités", () => {
    it("reconnaît deux identités identiques", () => {
      const service = new CharacterIdentity();

      const first = service.create(DEFAULT_HANDLE);
      const second = service.create(DEFAULT_HANDLE);

      expect(service.equals(first, second)).toBe(true);
    });

    it.each(["cs", "s", "c", "i", "type"] as const)(
      "distingue deux identités lorsque le composant %s change",
      (component) => {
        const service = new CharacterIdentity();

        const first = service.create(DEFAULT_HANDLE);

        const second = service.create({
          ...DEFAULT_HANDLE,
          [component]: DEFAULT_HANDLE[component] + 1,
        });

        expect(service.equals(first, second)).toBe(false);
      },
    );

    it("distingue deux personnages portant le même nom", () => {
      const service = new CharacterIdentity();

      const firstRecord = createRecord({
        name: "Character",
      });

      const secondRecord = createRecord({
        name: "Character",
      });

      secondRecord.intProperties.set("handleI", 2);

      const first = service.extract(firstRecord);
      const second = service.extract(secondRecord);

      expect(service.equals(first, second)).toBe(false);
    });

    it("compare les identités de manière symétrique", () => {
      const service = new CharacterIdentity();

      const first = service.create(DEFAULT_HANDLE);

      const second = service.create({
        ...DEFAULT_HANDLE,
        i: 2,
      });

      expect(service.equals(first, second)).toBe(service.equals(second, first));
    });

    it("évite les ambiguïtés entre composants numériques", () => {
      const service = new CharacterIdentity();

      const first = service.create({
        cs: 1,
        s: 23,
        c: 4,
        i: 5,
        type: 6,
      });

      const second = service.create({
        cs: 12,
        s: 3,
        c: 4,
        i: 5,
        type: 6,
      });

      expect(service.equals(first, second)).toBe(false);
    });
  });

  describe("Validation du type de record", () => {
    it.each([0, 25, 30, 41, 42, 56, 57, 66, 67, 94])(
      "refuse un record de type %s",
      (type) => {
        const service = new CharacterIdentity();
        const record = createRecord({ type });

        expect(() => service.extract(record)).toThrow(
          `Invalid character state record type: ${type}`,
        );
      },
    );
  });

  describe("Propriétés manquantes", () => {
    it.each(["handleCS", "handleS", "handleC", "handleI", "handleTYPE"])(
      "refuse un record sans la propriété %s",
      (property) => {
        const service = new CharacterIdentity();
        const record = createRecord();

        record.intProperties.delete(property);

        expect(() => service.extract(record)).toThrow(
          `Missing character handle property: ${property}`,
        );
      },
    );

    it("refuse un record ne contenant aucun handle", () => {
      const service = new CharacterIdentity();

      const record = createRecord({
        intProperties: new Map(),
      });

      expect(() => service.extract(record)).toThrow(
        "Missing character handle property: handleCS",
      );
    });
  });

  describe("Validation des composants", () => {
    it.each([
      -1,
      -100,
      4294967296,
      Number.MAX_SAFE_INTEGER,
      1.5,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
    ])("refuse la valeur invalide %s", (value) => {
      const service = new CharacterIdentity();

      expect(() =>
        service.create({
          ...DEFAULT_HANDLE,
          cs: value,
        }),
      ).toThrow("Invalid character handle property: handleCS");
    });

    it.each([
      { component: "cs", property: "handleCS" },
      { component: "s", property: "handleS" },
      { component: "c", property: "handleC" },
      { component: "i", property: "handleI" },
      { component: "type", property: "handleTYPE" },
    ] as const)("valide le composant $property", ({ component, property }) => {
      const service = new CharacterIdentity();

      expect(() =>
        service.create({
          ...DEFAULT_HANDLE,
          [component]: -1,
        }),
      ).toThrow(`Invalid character handle property: ${property}=-1`);
    });

    it("refuse une propriété invalide extraite d'un record", () => {
      const service = new CharacterIdentity();
      const record = createRecord();

      record.intProperties.set("handleS", -1);

      expect(() => service.extract(record)).toThrow(
        "Invalid character handle property: handleS=-1",
      );
    });
  });

  describe("Immuabilité", () => {
    it("fige l'objet représentant l'identité", () => {
      const service = new CharacterIdentity();
      const identity = service.create(DEFAULT_HANDLE);

      expect(Object.isFrozen(identity)).toBe(true);
    });

    it("fige les composants du handle", () => {
      const service = new CharacterIdentity();
      const identity = service.create(DEFAULT_HANDLE);

      expect(Object.isFrozen(identity.handle)).toBe(true);
    });

    it("ne fige pas le handle fourni en entrée", () => {
      const service = new CharacterIdentity();

      const handle: CharacterHandle = {
        ...DEFAULT_HANDLE,
      };

      service.create(handle);

      expect(Object.isFrozen(handle)).toBe(false);
    });

    it("protège l'identité contre une modification du handle original", () => {
      const service = new CharacterIdentity();

      const handle: CharacterHandle = {
        ...DEFAULT_HANDLE,
      };

      const identity = service.create(handle);

      handle.i = 999;

      expect(identity.handle.i).toBe(1);

      expect(identity.key).toBe("228515632:1348632832:1:1:1");
    });

    it("protège l'identité contre une modification du record original", () => {
      const service = new CharacterIdentity();
      const record = createRecord();

      const identity = service.extract(record);

      record.intProperties.set("handleI", 999);

      expect(identity.handle.i).toBe(1);

      expect(identity.key).toBe("228515632:1348632832:1:1:1");
    });
  });

  describe("Intégrité des données", () => {
    it("ne modifie pas les propriétés du record original", () => {
      const service = new CharacterIdentity();
      const record = createRecord();

      const original = new Map(record.intProperties);

      service.extract(record);

      expect(record.intProperties).toEqual(original);
    });

    it("reste utilisable après une erreur d'extraction", () => {
      const service = new CharacterIdentity();

      expect(() => service.extract(createRecord({ type: 30 }))).toThrow();

      const identity = service.extract(createRecord());

      expect(identity.key).toBe("228515632:1348632832:1:1:1");
    });
  });
});
