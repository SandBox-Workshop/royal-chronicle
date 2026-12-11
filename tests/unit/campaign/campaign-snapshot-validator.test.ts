import { describe, expect, it } from "vitest";

import { CampaignSnapshotValidator } from "../../../src/campaign/campaign-snapshot-validator.js";

import { createCampaignSnapshotFixture } from "../../fixtures/campaign-snapshot.fixture.js";

describe("CampaignSnapshotValidator", () => {
  const validator = new CampaignSnapshotValidator();

  describe("Validation générale", () => {
    it("accepte un snapshot valide", (): void => {
      const snapshot = createCampaignSnapshotFixture();

      expect(validator.validate(snapshot)).toEqual(snapshot);
    });

    it("reconstruit un nouvel objet indépendant", (): void => {
      const snapshot = createCampaignSnapshotFixture();
      const result = validator.validate(snapshot);

      expect(result).not.toBe(snapshot);
      expect(result.time).not.toBe(snapshot.time);
      expect(result.faction).not.toBe(snapshot.faction);
      expect(result.squads).not.toBe(snapshot.squads);

      expect(result.squads[0]).not.toBe(snapshot.squads[0]);

      expect(result.squads[0]?.characters).not.toBe(
        snapshot.squads[0]?.characters,
      );
    });

    it("ne modifie pas les données originales", (): void => {
      const snapshot = createCampaignSnapshotFixture();
      const original = structuredClone(snapshot);

      validator.validate(snapshot);

      expect(snapshot).toEqual(original);
    });

    it("ignore les propriétés inconnues", (): void => {
      const snapshot = createCampaignSnapshotFixture();

      const input = {
        ...snapshot,
        unknownProperty: true,
        faction: {
          ...snapshot.faction,
          unknownProperty: "ignored",
        },
      };

      expect(validator.validate(input)).toEqual(snapshot);
    });

    it.each([null, undefined, true, false, 42, "snapshot", []])(
      "rejette une racine invalide : %j",
      (input): void => {
        expect(() => validator.validate(input)).toThrow(
          "Expected object: snapshot",
        );
      },
    );

    it.each([undefined, null, 0, 2, -1, "1", true])(
      "rejette une version incompatible : %j",
      (version): void => {
        const snapshot = {
          ...createCampaignSnapshotFixture(),
          schemaVersion: version,
        };

        expect(() => validator.validate(snapshot)).toThrow(
          "Unsupported snapshot schema version",
        );
      },
    );

  it.each(["time", "faction", "squads"])(
    "rejette une propriété principale manquante : %s",
    (property): void => {
      const snapshot = Object.fromEntries(
        Object.entries(createCampaignSnapshotFixture()).filter(
          ([key]) => key !== property,
        ),
      );

      expect(() => validator.validate(snapshot)).toThrow(property);
    },
  );
  });

  describe("Informations temporelles", () => {
    it.each([0, 1, 12, 1000])("accepte le jour %i", (day): void => {
      const snapshot = createCampaignSnapshotFixture();

      snapshot.time.day = day;

      expect(validator.validate(snapshot).time.day).toBe(day);
    });

    it.each([
      -1,
      1.5,
      NaN,
      Infinity,
      Number.MAX_SAFE_INTEGER + 1,
      "12",
      null,
      undefined,
    ])("rejette un jour invalide : %j", (day): void => {
      const snapshot = createCampaignSnapshotFixture();

      const input = {
        ...snapshot,
        time: {
          ...snapshot.time,
          day,
        },
      };

      expect(() => validator.validate(input)).toThrow(
        "Invalid integer: time.day",
      );
    });

    it.each([0, 23])("accepte une heure limite : %i", (hour): void => {
      const snapshot = createCampaignSnapshotFixture();

      snapshot.time.hour = hour;

      expect(validator.validate(snapshot).time.hour).toBe(hour);
    });

    it.each([-1, 24, 1.5, "8", null, undefined])(
      "rejette une heure invalide : %j",
      (hour): void => {
        const snapshot = createCampaignSnapshotFixture();

        expect(() =>
          validator.validate({
            ...snapshot,
            time: {
              ...snapshot.time,
              hour,
            },
          }),
        ).toThrow("Invalid integer: time.hour");
      },
    );

    it.each([0, 59])("accepte une minute limite : %i", (minute): void => {
      const snapshot = createCampaignSnapshotFixture();

      snapshot.time.minute = minute;

      expect(validator.validate(snapshot).time.minute).toBe(minute);
    });

    it.each([-1, 60, 2.5, "58", null, undefined])(
      "rejette une minute invalide : %j",
      (minute): void => {
        const snapshot = createCampaignSnapshotFixture();

        expect(() =>
          validator.validate({
            ...snapshot,
            time: {
              ...snapshot.time,
              minute,
            },
          }),
        ).toThrow("Invalid integer: time.minute");
      },
    );
  });

  describe("Faction", () => {
    it("accepte une faction sans argent", (): void => {
      const snapshot = createCampaignSnapshotFixture();

      snapshot.faction.money = 0;

      expect(validator.validate(snapshot).faction.money).toBe(0);
    });

    it.each([
      -1,
      1.5,
      NaN,
      Infinity,
      Number.MAX_SAFE_INTEGER + 1,
      "2855",
      null,
      undefined,
    ])("rejette un solde invalide : %j", (money): void => {
      const snapshot = createCampaignSnapshotFixture();

      expect(() =>
        validator.validate({
          ...snapshot,
          faction: {
            ...snapshot.faction,
            money,
          },
        }),
      ).toThrow("Invalid integer: faction.money");
    });

    it.each(["", " ", "\t"])(
      "rejette un identifiant de faction vide : %j",
      (id): void => {
        const snapshot = createCampaignSnapshotFixture();

        snapshot.faction.id = id;

        expect(() => validator.validate(snapshot)).toThrow(
          "Empty string: faction.id",
        );
      },
    );

    it.each(["id", "name", "area"])(
      "rejette une propriété textuelle invalide : %s",
      (property): void => {
        const snapshot = createCampaignSnapshotFixture();

        expect(() =>
          validator.validate({
            ...snapshot,
            faction: {
              ...snapshot.faction,
              [property]: 42,
            },
          }),
        ).toThrow(`Expected string: faction.${property}`);
      },
    );

    it.each(["memberCount", "squadCount"])(
      "rejette un compteur négatif : %s",
      (property): void => {
        const snapshot = createCampaignSnapshotFixture();

        expect(() =>
          validator.validate({
            ...snapshot,
            faction: {
              ...snapshot.faction,
              [property]: -1,
            },
          }),
        ).toThrow(`Invalid integer: faction.${property}`);
      },
    );

    it("accepte un nom et une zone vides", (): void => {
      const snapshot = createCampaignSnapshotFixture();

      snapshot.faction.name = "";
      snapshot.faction.area = "";

      const result = validator.validate(snapshot);

      expect(result.faction.name).toBe("");
      expect(result.faction.area).toBe("");
    });
  });

  describe("Escouades", () => {
    it("accepte plusieurs escouades", (): void => {
      const result = validator.validate(createCampaignSnapshotFixture());

      expect(result.squads).toHaveLength(2);
    });

    it("accepte une campagne sans escouade ni personnage", (): void => {
      const snapshot = createCampaignSnapshotFixture();

      snapshot.squads = [];
      snapshot.faction.memberCount = 0;
      snapshot.faction.squadCount = 0;

      expect(validator.validate(snapshot).squads).toEqual([]);
    });

    it("accepte une escouade vide", (): void => {
      const snapshot = createCampaignSnapshotFixture();

      snapshot.squads.push({
        id: "Sans-Nom_2",
        name: "Réserve",
        sourceFile: "platoon/Sans-Nom_2.platoon",
        characters: [],
      });

      snapshot.faction.squadCount = 3;

      expect(validator.validate(snapshot).squads).toHaveLength(3);
    });

    it.each([null, {}, "squads", 42, undefined])(
      "rejette une collection invalide : %j",
      (squads): void => {
        expect(() =>
          validator.validate({
            ...createCampaignSnapshotFixture(),
            squads,
          }),
        ).toThrow("Expected array: squads");
      },
    );

    it("rejette une escouade invalide", (): void => {
      expect(() =>
        validator.validate({
          ...createCampaignSnapshotFixture(),
          squads: [null],
        }),
      ).toThrow("Expected object: squads[0]");
    });

    it.each(["id", "name", "sourceFile"])(
      "rejette une propriété d'escouade invalide : %s",
      (property): void => {
        const snapshot = createCampaignSnapshotFixture();

        expect(() =>
          validator.validate({
            ...snapshot,
            squads: [
              {
                ...snapshot.squads[0],
                [property]: null,
              },
            ],
          }),
        ).toThrow(`Expected string: squads[0].${property}`);
      },
    );

    it.each(["id", "sourceFile"])(
      "rejette une propriété obligatoire vide : %s",
      (property): void => {
        const snapshot = createCampaignSnapshotFixture();

        expect(() =>
          validator.validate({
            ...snapshot,
            squads: [
              {
                ...snapshot.squads[0],
                [property]: "",
              },
            ],
          }),
        ).toThrow(`Empty string: squads[0].${property}`);
      },
    );

    it("rejette une collection de personnages invalide", (): void => {
      const snapshot = createCampaignSnapshotFixture();

      expect(() =>
        validator.validate({
          ...snapshot,
          squads: [
            {
              ...snapshot.squads[0],
              characters: null,
            },
          ],
        }),
      ).toThrow("Expected array: squads[0].characters");
    });

    it("rejette les identifiants d'escouade dupliqués", (): void => {
      const snapshot = createCampaignSnapshotFixture();

      expect(() =>
        validator.validate({
          ...snapshot,
          squads: snapshot.squads.map((squad) => ({
            ...squad,
            id: "duplicate",
          })),
        }),
      ).toThrow("Duplicate squad ID: duplicate");
    });

    it("rejette les fichiers sources dupliqués", (): void => {
      const snapshot = createCampaignSnapshotFixture();

      expect(() =>
        validator.validate({
          ...snapshot,
          squads: snapshot.squads.map((squad) => ({
            ...squad,
            sourceFile: "platoon/duplicate.platoon",
          })),
        }),
      ).toThrow("Duplicate squad source file: platoon/duplicate.platoon");
    });
  });

  describe("Personnages", () => {
    it("préserve les noms contenant des caractères Unicode", (): void => {
      const result = validator.validate(createCampaignSnapshotFixture());

      expect(result.squads[0]?.characters[1]?.name).toBe("Sœur-Morte");
    });

    it("rejette un personnage invalide", (): void => {
      const snapshot = createCampaignSnapshotFixture();

      expect(() =>
        validator.validate({
          ...snapshot,
          squads: [
            {
              ...snapshot.squads[0],
              characters: [null],
            },
          ],
        }),
      ).toThrow("Expected object: squads[0].characters[0]");
    });

    it("rejette un nom de personnage invalide", (): void => {
      const snapshot = createCampaignSnapshotFixture();

      expect(() =>
        validator.validate({
          ...snapshot,
          squads: snapshot.squads.map((squad) => ({
            ...squad,
            characters: squad.characters.map((character) => ({
              ...character,
              name: 42,
            })),
          })),
        }),
      ).toThrow("Expected string: squads[0].characters[0].name");
    });

    it("rejette une identité absente", (): void => {
      const snapshot = createCampaignSnapshotFixture();

      expect(() =>
        validator.validate({
          ...snapshot,
          squads: snapshot.squads.map((squad) => ({
            ...squad,
            characters: squad.characters.map((character) => ({
              ...character,
              identity: undefined,
            })),
          })),
        }),
      ).toThrow("Expected object: squads[0].characters[0].identity");
    });

    it("rejette les identités dupliquées dans une escouade", (): void => {
      const snapshot = createCampaignSnapshotFixture();
      const squad = snapshot.squads[0];
      const character = squad?.characters[0];

      if (squad === undefined || character === undefined) {
        throw new Error("Invalid test fixture");
      }

      squad.characters.push(structuredClone(character));
      snapshot.faction.memberCount += 1;

      expect(() => validator.validate(snapshot)).toThrow(
        `Duplicate character identity: ${character.identity.key}`,
      );
    });

    it("rejette les identités dupliquées entre deux escouades", (): void => {
      const snapshot = createCampaignSnapshotFixture();
      const character = snapshot.squads[0]?.characters[0];
      const targetSquad = snapshot.squads[1];

      if (character === undefined || targetSquad === undefined) {
        throw new Error("Invalid test fixture");
      }

      targetSquad.characters.push(structuredClone(character));
      snapshot.faction.memberCount += 1;

      expect(() => validator.validate(snapshot)).toThrow(
        `Duplicate character identity: ${character.identity.key}`,
      );
    });
  });

  describe("Identités persistantes", () => {
    it("préserve une identité valide", (): void => {
      const snapshot = createCampaignSnapshotFixture();
      const result = validator.validate(snapshot);

      expect(result.squads[0]?.characters[0]?.identity).toEqual(
        snapshot.squads[0]?.characters[0]?.identity,
      );
    });

    it("reconstruit une identité indépendante", (): void => {
      const snapshot = createCampaignSnapshotFixture();
      const result = validator.validate(snapshot);

      expect(result.squads[0]?.characters[0]?.identity).not.toBe(
        snapshot.squads[0]?.characters[0]?.identity,
      );
    });

    it("rejette une clé incompatible avec le handle", (): void => {
      const snapshot = createCampaignSnapshotFixture();
      const character = snapshot.squads[0]?.characters[0];

      if (character === undefined) {
        throw new Error("Invalid test fixture");
      }

      character.identity.key = "0:0:0:0:0";

      expect(() => validator.validate(snapshot)).toThrow(
        "Character identity key mismatch",
      );
    });

    it("rejette une clé vide", (): void => {
      const snapshot = createCampaignSnapshotFixture();
      const character = snapshot.squads[0]?.characters[0];

      if (character === undefined) {
        throw new Error("Invalid test fixture");
      }

      character.identity.key = "";

      expect(() => validator.validate(snapshot)).toThrow(
        "Empty string: squads[0].characters[0].identity.key",
      );
    });

    it("rejette un handle invalide", (): void => {
      const snapshot = createCampaignSnapshotFixture();

      expect(() =>
        validator.validate({
          ...snapshot,
          squads: snapshot.squads.map((squad) => ({
            ...squad,
            characters: squad.characters.map((character) => ({
              ...character,
              identity: {
                ...character.identity,
                handle: null,
              },
            })),
          })),
        }),
      ).toThrow("Expected object: squads[0].characters[0].identity.handle");
    });

    const handleProperties = ["cs", "s", "c", "i", "type"] as const;

    describe.each(handleProperties)("Composant du handle : %s", (property) => {
      it.each([-1, 0x100000000, 1.5, NaN, Infinity, "1", null, undefined])(
        "rejette une valeur invalide : %j",
        (value): void => {
          const snapshot = createCampaignSnapshotFixture();

          expect(() =>
            validator.validate({
              ...snapshot,
              squads: snapshot.squads.map((squad) => ({
                ...squad,
                characters: squad.characters.map((character) => ({
                  ...character,
                  identity: {
                    ...character.identity,
                    handle: {
                      ...character.identity.handle,
                      [property]: value,
                    },
                  },
                })),
              })),
            }),
          ).toThrow(
            `Invalid integer: squads[0].characters[0].identity.handle.${property}`,
          );
        },
      );
    });

    it.each([0, 0xffffffff])(
      "accepte les limites UInt32 : %i",
      (value): void => {
        const snapshot = createCampaignSnapshotFixture();
        const character = snapshot.squads[0]?.characters[0];

        if (character === undefined) {
          throw new Error("Invalid test fixture");
        }

        character.identity.handle = {
          cs: value,
          s: value,
          c: value,
          i: value,
          type: value,
        };

        character.identity.key = Array<string>(5).fill(String(value)).join(":");

        const result = validator.validate(snapshot);

        expect(result.squads[0]?.characters[0]?.identity).toEqual(
          character.identity,
        );
      },
    );
  });

  describe("Cohérence globale", () => {
    it.each([0, 1, 3, 100])(
      "rejette un nombre d'escouades incohérent : %i",
      (squadCount): void => {
        const snapshot = createCampaignSnapshotFixture();

        snapshot.faction.squadCount = squadCount;

        expect(() => validator.validate(snapshot)).toThrow(
          `Squad count mismatch: expected=${squadCount}, actual=2`,
        );
      },
    );

    it.each([0, 1, 2, 4, 100])(
      "rejette un nombre de membres incohérent : %i",
      (memberCount): void => {
        const snapshot = createCampaignSnapshotFixture();

        snapshot.faction.memberCount = memberCount;

        expect(() => validator.validate(snapshot)).toThrow(
          `Member count mismatch: expected=${memberCount}, actual=3`,
        );
      },
    );
  });
});
