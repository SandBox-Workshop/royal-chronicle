import { describe, expect, it } from "vitest";

import { EventDetector } from "../../../src/detection/event-detector.js";

import { SnapshotComparator } from "../../../src/detection/snapshot-comparator.js";

import { createCampaignSnapshotFixture } from "../../fixtures/campaign-snapshot.fixture.js";

import type { CampaignSnapshotFixture } from "../../fixtures/campaign-snapshot.fixture.js";

type FixtureSquad = CampaignSnapshotFixture["squads"][number];

type FixtureCharacter = FixtureSquad["characters"][number];

/**
 * Retourne une escouade de la fixture.
 *
 * @param snapshot - Snapshot de test.
 * @param index - Index de l'escouade.
 * @returns Escouade modifiable.
 */
function getSquad(
  snapshot: CampaignSnapshotFixture,
  index: number,
): FixtureSquad {
  const squad = snapshot.squads[index];

  if (squad === undefined) {
    throw new Error("Invalid test squad");
  }

  return squad;
}

/**
 * Retourne un personnage de la fixture.
 *
 * @param snapshot - Snapshot de test.
 * @param squadIndex - Index de l'escouade.
 * @param characterIndex - Index du personnage.
 * @returns Personnage modifiable.
 */
function getCharacter(
  snapshot: CampaignSnapshotFixture,
  squadIndex: number,
  characterIndex: number,
): FixtureCharacter {
  const character = getSquad(snapshot, squadIndex).characters[characterIndex];

  if (character === undefined) {
    throw new Error("Invalid test character");
  }

  return character;
}

/**
 * Crée deux snapshots indépendants et chronologiquement ordonnés.
 *
 * @returns Paire de snapshots de test.
 */
function createPair(): {
  before: CampaignSnapshotFixture;
  after: CampaignSnapshotFixture;
} {
  const before = createCampaignSnapshotFixture();
  const after = structuredClone(before);

  after.time.hour += 1;

  return { before, after };
}

describe("SnapshotComparator", () => {
  const comparator = new SnapshotComparator();

  it("indexe toutes les escouades", (): void => {
    const { before, after } = createPair();

    const result = comparator.compare(before, after);

    expect(result.before.squads.size).toBe(2);
    expect(result.after.squads.size).toBe(2);
  });

  it("indexe tous les personnages", (): void => {
    const { before, after } = createPair();

    const result = comparator.compare(before, after);

    expect(result.before.characters.size).toBe(3);
    expect(result.after.characters.size).toBe(3);
  });

  it("associe chaque personnage à son escouade", (): void => {
    const { before, after } = createPair();

    const character = getCharacter(before, 0, 0);
    const result = comparator.compare(before, after);

    expect(result.before.characters.get(character.identity.key)?.squad.id).toBe(
      "Sans-Nom_0",
    );
  });

  it("rejette deux identifiants de faction différents", (): void => {
    const { before, after } = createPair();

    after.faction.id = "different-faction";

    expect(() => comparator.compare(before, after)).toThrow(
      "Snapshot faction ID mismatch",
    );
  });

  it("accepte une faction renommée", (): void => {
    const { before, after } = createPair();

    after.faction.name = "Nouvelle faction";

    expect(() => comparator.compare(before, after)).not.toThrow();
  });

  it("rejette un jour antérieur", (): void => {
    const { before, after } = createPair();

    after.time.day -= 1;

    expect(() => comparator.compare(before, after)).toThrow(
      "Snapshots are not in chronological order",
    );
  });

  it("rejette une heure antérieure", (): void => {
    const { before, after } = createPair();

    after.time.hour = before.time.hour - 1;

    expect(() => comparator.compare(before, after)).toThrow(
      "Snapshots are not in chronological order",
    );
  });

  it("rejette une minute antérieure", (): void => {
    const { before, after } = createPair();

    after.time.hour = before.time.hour;
    after.time.minute = before.time.minute - 1;

    expect(() => comparator.compare(before, after)).toThrow(
      "Snapshots are not in chronological order",
    );
  });

  it("accepte deux dates identiques", (): void => {
    const { before, after } = createPair();

    after.time = { ...before.time };

    expect(() => comparator.compare(before, after)).not.toThrow();
  });

  it("accepte un changement de jour", (): void => {
    const { before, after } = createPair();

    after.time.day += 1;
    after.time.hour = 0;
    after.time.minute = 0;

    expect(() => comparator.compare(before, after)).not.toThrow();
  });

  it("rejette les identifiants d'escouade dupliqués", (): void => {
    const { before, after } = createPair();

    getSquad(after, 1).id = getSquad(after, 0).id;

    expect(() => comparator.compare(before, after)).toThrow(
      "Duplicate squad ID",
    );
  });

  it("rejette les identités de personnage dupliquées", (): void => {
    const { before, after } = createPair();

    getSquad(after, 1).characters.push(
      structuredClone(getCharacter(after, 0, 0)),
    );

    expect(() => comparator.compare(before, after)).toThrow(
      "Duplicate character identity",
    );
  });
});

describe("EventDetector", () => {
  const detector = new EventDetector();

  describe("Résultat de détection", () => {
    it("retourne la version du schéma", (): void => {
      const { before, after } = createPair();

      expect(detector.detect(before, after).schemaVersion).toBe(1);
    });

    it("préserve l'intervalle temporel", (): void => {
      const { before, after } = createPair();

      expect(detector.detect(before, after).interval).toEqual({
        from: before.time,
        to: after.time,
      });
    });

    it("ne détecte aucun changement sur deux états identiques", (): void => {
      const { before, after } = createPair();

      expect(detector.detect(before, after).events).toEqual([]);
    });

    it("ne modifie pas les snapshots", (): void => {
      const { before, after } = createPair();

      after.faction.money += 100;

      const originalBefore = structuredClone(before);
      const originalAfter = structuredClone(after);

      detector.detect(before, after);

      expect(before).toEqual(originalBefore);
      expect(after).toEqual(originalAfter);
    });

    it("produit un résultat déterministe", (): void => {
      const { before, after } = createPair();

      after.faction.money += 100;

      expect(detector.detect(before, after)).toEqual(
        detector.detect(before, after),
      );
    });

    it("produit un résultat sérialisable en JSON", (): void => {
      const { before, after } = createPair();

      after.faction.money += 100;

      const result = detector.detect(before, after);

      expect(JSON.parse(JSON.stringify(result))).toEqual(result);
    });

    it("ignore l'ordre des escouades et des personnages", (): void => {
      const { before, after } = createPair();

      getSquad(after, 0).characters.reverse();
      after.squads.reverse();

      expect(detector.detect(before, after).events).toEqual([]);
    });
  });

  describe("Personnages", () => {
    it("détecte l'apparition d'un personnage", (): void => {
      const { before, after } = createPair();

      const character: FixtureCharacter = {
        identity: {
          key: "1:2:3:4:5",
          handle: {
            cs: 1,
            s: 2,
            c: 3,
            i: 4,
            type: 5,
          },
        },
        name: "Vone",
      };

      getSquad(after, 0).characters.push(character);
      after.faction.memberCount += 1;

      expect(detector.detect(before, after).events).toEqual([
        {
          type: "CHARACTER_ADDED",
          data: {
            characterId: character.identity.key,
            characterName: "Vone",
            squadId: "Sans-Nom_0",
            squadName: "Escouade principale",
          },
        },
      ]);
    });

    it("détecte la disparition d'un personnage", (): void => {
      const { before, after } = createPair();

      const character = getCharacter(before, 0, 0);

      getSquad(after, 0).characters.splice(0, 1);
      after.faction.memberCount -= 1;

      expect(detector.detect(before, after).events).toEqual([
        {
          type: "CHARACTER_REMOVED",
          data: {
            characterId: character.identity.key,
            characterName: character.name,
            squadId: "Sans-Nom_0",
            squadName: "Escouade principale",
          },
        },
      ]);
    });

    it("détecte le renommage d'un personnage", (): void => {
      const { before, after } = createPair();

      const character = getCharacter(after, 0, 0);

      character.name = "Ysolde";

      expect(detector.detect(before, after).events).toEqual([
        {
          type: "CHARACTER_RENAMED",
          data: {
            characterId: character.identity.key,
            name: {
              before: "Ysolde Varn",
              after: "Ysolde",
            },
          },
        },
      ]);
    });

    it("détecte un changement d'escouade", (): void => {
      const { before, after } = createPair();

      const character = getCharacter(after, 0, 0);

      getSquad(after, 0).characters.splice(0, 1);
      getSquad(after, 1).characters.push(character);

      expect(detector.detect(before, after).events).toEqual([
        {
          type: "CHARACTER_TRANSFERRED",
          data: {
            characterId: character.identity.key,
            characterName: character.name,
            squad: {
              before: {
                squadId: "Sans-Nom_0",
                squadName: "Escouade principale",
              },
              after: {
                squadId: "Sans-Nom_1",
                squadName: "Éclaireurs",
              },
            },
          },
        },
      ]);
    });

    it("détecte un renommage et un transfert simultanés", (): void => {
      const { before, after } = createPair();

      const character = getCharacter(after, 0, 0);

      character.name = "Ysolde";

      getSquad(after, 0).characters.splice(0, 1);
      getSquad(after, 1).characters.push(character);

      expect(
        detector.detect(before, after).events.map((event) => event.type),
      ).toEqual(["CHARACTER_RENAMED", "CHARACTER_TRANSFERRED"]);
    });

    it("distingue deux personnages portant le même nom", (): void => {
      const { before, after } = createPair();

      getCharacter(after, 0, 1).name = "Ysolde Varn";

      expect(
        detector.detect(before, after).events.map((event) => event.type),
      ).toEqual(["CHARACTER_RENAMED"]);
    });
  });

  describe("Escouades", () => {
    it("détecte une nouvelle escouade", (): void => {
      const { before, after } = createPair();

      after.squads.push({
        id: "Sans-Nom_2",
        name: "Réserve",
        sourceFile: "platoon/Sans-Nom_2.platoon",
        characters: [],
      });

      after.faction.squadCount += 1;

      expect(detector.detect(before, after).events).toEqual([
        {
          type: "SQUAD_CREATED",
          data: {
            squadId: "Sans-Nom_2",
            squadName: "Réserve",
          },
        },
      ]);
    });

    it("détecte la disparition d'une escouade", (): void => {
      const { before, after } = createPair();

      getSquad(after, 0).characters.push(...getSquad(after, 1).characters);

      after.squads.splice(1, 1);
      after.faction.squadCount -= 1;

      expect(
        detector.detect(before, after).events.map((event) => event.type),
      ).toEqual(["SQUAD_REMOVED", "CHARACTER_TRANSFERRED"]);
    });

    it("détecte la modification du nom enregistré d'une escouade", (): void => {
      const { before, after } = createPair();

      getSquad(after, 0).name = "Les Sentinelles";

      expect(detector.detect(before, after).events).toEqual([
        {
          type: "SQUAD_RENAMED",
          data: {
            squadId: "Sans-Nom_0",
            name: {
              before: "Escouade principale",
              after: "Les Sentinelles",
            },
          },
        },
      ]);
    });

    it("ignore un changement de fichier source", (): void => {
      const { before, after } = createPair();

      getSquad(after, 0).sourceFile = "platoon/other.platoon";

      expect(detector.detect(before, after).events).toEqual([]);
    });
  });

  describe("Faction", () => {
    it("détecte un renommage de faction", (): void => {
      const { before, after } = createPair();

      after.faction.name = "Les Sentinelles";

      expect(detector.detect(before, after).events).toEqual([
        {
          type: "FACTION_RENAMED",
          data: {
            factionId: before.faction.id,
            name: {
              before: "Les Charognards",
              after: "Les Sentinelles",
            },
          },
        },
      ]);
    });

    it("détecte un changement de zone", (): void => {
      const { before, after } = createPair();

      after.faction.area = "Venge";

      expect(detector.detect(before, after).events).toEqual([
        {
          type: "AREA_CHANGED",
          data: {
            before: "Zone Frontalière",
            after: "Venge",
          },
        },
      ]);
    });

    it.each([1, 100, 10000])(
      "détecte une augmentation de %i cats",
      (difference): void => {
        const { before, after } = createPair();

        after.faction.money += difference;

        expect(detector.detect(before, after).events).toEqual([
          {
            type: "MONEY_INCREASED",
            data: {
              before: before.faction.money,
              after: after.faction.money,
              difference,
            },
          },
        ]);
      },
    );

    it.each([1, 100, 2855])(
      "détecte une diminution de %i cats",
      (amount): void => {
        const { before, after } = createPair();

        after.faction.money -= amount;

        expect(detector.detect(before, after).events).toEqual([
          {
            type: "MONEY_DECREASED",
            data: {
              before: before.faction.money,
              after: after.faction.money,
              difference: -amount,
            },
          },
        ]);
      },
    );

    it("détecte plusieurs changements simultanés", (): void => {
      const { before, after } = createPair();

      after.faction.name = "Les Sentinelles";
      after.faction.area = "Venge";
      after.faction.money += 500;

      getSquad(after, 0).name = "Explorateurs";
      getCharacter(after, 0, 0).name = "Ysolde";

      expect(
        detector.detect(before, after).events.map((event) => event.type),
      ).toEqual([
        "FACTION_RENAMED",
        "AREA_CHANGED",
        "MONEY_INCREASED",
        "SQUAD_RENAMED",
        "CHARACTER_RENAMED",
      ]);
    });
  });
});
