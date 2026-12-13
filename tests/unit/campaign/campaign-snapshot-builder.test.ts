import { describe, expect, it } from "vitest";

import { CampaignSnapshotBuilder } from "../../../src/campaign/campaign-snapshot-builder.js";

import type {
  KenshiRecord,
  KenshiReference,
} from "../../../src/kenshi/kenshi-record.types.js";

import type { KenshiQuickSave } from "../../../src/kenshi/kenshi-quick-save.types.js";

import type { KenshiPlatoon } from "../../../src/kenshi/kenshi-platoon.types.js";

const FACTION_ID = "204-gamedata.base";
const FACTION_NAME = "Les Charognards";
const SOURCE_FILE = "platoon/Sans-Nom_0.platoon";

/**
 * Construit un record Kenshi synthétique.
 */
function createRecord(overrides: Partial<KenshiRecord> = {}): KenshiRecord {
  return {
    prefix: 0,
    type: 0,
    id: 1,
    name: "",
    sid: "record-1",
    unknown: 0,
    boolProperties: new Map(),
    floatProperties: new Map(),
    intProperties: new Map(),
    vectorProperties: new Map(),
    quaternionProperties: new Map(),
    stringProperties: new Map(),
    fileReferences: new Map(),
    dataReferences: new Map(),
    references: [],
    ...overrides,
  };
}

/**
 * Construit le record contenant les informations du joueur.
 */
function createPlayerRecord(memberCount = 1, squadCount = 1): KenshiRecord {
  return createRecord({
    type: 56,
    sid: "player",
    stringProperties: new Map([
      ["pfaction name", FACTION_NAME],
      ["area", "Zone Frontalière"],
    ]),
    intProperties: new Map([
      ["player money", 2855],
      ["members", memberCount],
      ["squads", squadCount],
      ["time day", 12],
      ["time hour", 8],
      ["time minute", 58],
    ]),
  });
}

/**
 * Construit le record de la faction du joueur.
 */
function createFactionRecord(): KenshiRecord {
  return createRecord({
    type: 37,
    name: FACTION_NAME,
    sid: "faction",
    stringProperties: new Map([["gamedata stringID", FACTION_ID]]),
  });
}

/**
 * Construit un descripteur de fichier platoon.
 */
function createPlatoonRecord(
  id = "Sans-Nom_0",
  sourceFile = SOURCE_FILE,
  factionId = FACTION_ID,
): KenshiRecord {
  return createRecord({
    type: 34,
    name: id,
    sid: id,
    stringProperties: new Map([
      ["platoon stringID", id],
      ["faction stringID", factionId],
      ["faction name", FACTION_NAME],
    ]),
    fileReferences: new Map([["content file", sourceFile]]),
  });
}

/**
 * Construit un record d'état de personnage.
 */
function createCharacterState(
  index = 1,
  name = "Ysolde Varn",
  factionId = FACTION_ID,
): KenshiRecord {
  return createRecord({
    type: 36,
    id: index,
    name: "0",
    sid: `state-${index}`,
    stringProperties: new Map([
      ["name", name],
      ["owner faction ID", factionId],
    ]),
    intProperties: new Map([
      ["handleCS", 228515632],
      ["handleS", 1348632832 + index - 1],
      ["handleC", 1],
      ["handleI", index],
      ["handleTYPE", 1],
    ]),
  });
}

/**
 * Construit une référence vers les composants d'un membre.
 */
function createMemberReference(
  index = 1,
  children = [`state-${index}`],
): KenshiReference {
  return {
    key: `member-${index}`,
    sid: "character-template",
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
    children,
  };
}

/**
 * Construit un record de composition d'escouade.
 */
function createSquadRecord(references: KenshiReference[]): KenshiRecord {
  return createRecord({
    type: 30,
    sid: "squad",
    references,
  });
}

/**
 * Construit une sauvegarde générale synthétique.
 */
function createQuickSave(
  records: KenshiRecord[] = [
    createPlayerRecord(),
    createFactionRecord(),
    createPlatoonRecord(),
  ],
): KenshiQuickSave {
  return {
    header: {
      version: 15,
      idCounter: 100,
      recordCount: records.length,
    },
    records,
    tail: {
      section1: [],
      section2: [],
      section3: [],
      section4: [],
    },
  };
}

/**
 * Construit un fichier platoon synthétique.
 */
function createPlatoon(
  records: KenshiRecord[] = [
    createCharacterState(),
    createSquadRecord([createMemberReference()]),
  ],
): KenshiPlatoon {
  return {
    header: {
      version: 15,
      idCounter: 100,
      recordCount: records.length,
    },
    records,
  };
}

/**
 * Construit une collection de platoons indexés par chemin.
 */
function createPlatoons(platoon = createPlatoon()): Map<string, KenshiPlatoon> {
  return new Map([[SOURCE_FILE, platoon]]);
}

describe("CampaignSnapshotBuilder", () => {
  const builder = new CampaignSnapshotBuilder();

  describe("Résolution des escouades", () => {
    it("identifie une escouade du joueur", () => {
      expect(builder.resolvePlayerSquads(createQuickSave())).toEqual([
        {
          id: "Sans-Nom_0",
          name: "Sans-Nom_0",
          sourceFile: SOURCE_FILE,
        },
      ]);
    });

    it("identifie plusieurs escouades du joueur", () => {
      const quickSave = createQuickSave([
        createPlayerRecord(2, 2),
        createFactionRecord(),
        createPlatoonRecord(),
        createPlatoonRecord("Sans-Nom_1", "platoon/Sans-Nom_1.platoon"),
      ]);

      expect(builder.resolvePlayerSquads(quickSave)).toHaveLength(2);
    });

    it("ignore les escouades des autres factions", () => {
      const quickSave = createQuickSave([
        createPlayerRecord(),
        createFactionRecord(),
        createPlatoonRecord(),
        createPlatoonRecord(
          "Enemy_0",
          "platoon/Enemy_0.platoon",
          "enemy-faction",
        ),
      ]);

      expect(builder.resolvePlayerSquads(quickSave)).toHaveLength(1);
    });

    it("identifie une escouade malgré le renommage de la faction", () => {
      const record = createPlatoonRecord();

      record.stringProperties.set("faction name", "Sans-Nom");

      const quickSave = createQuickSave([
        createPlayerRecord(),
        createFactionRecord(),
        record,
      ]);

      expect(builder.resolvePlayerSquads(quickSave)).toHaveLength(1);
    });

    it("retourne une liste vide sans escouade", () => {
      const quickSave = createQuickSave([
        createPlayerRecord(0, 0),
        createFactionRecord(),
      ]);

      expect(builder.resolvePlayerSquads(quickSave)).toEqual([]);
    });

    it("rejette un identifiant d'escouade dupliqué", () => {
      const quickSave = createQuickSave([
        createPlayerRecord(2, 2),
        createFactionRecord(),
        createPlatoonRecord(),
        createPlatoonRecord("Sans-Nom_0", "platoon/other.platoon"),
      ]);

      expect(() => builder.resolvePlayerSquads(quickSave)).toThrow(
        "Duplicate platoon ID",
      );
    });

    it("rejette un chemin de platoon dupliqué", () => {
      const quickSave = createQuickSave([
        createPlayerRecord(2, 2),
        createFactionRecord(),
        createPlatoonRecord(),
        createPlatoonRecord("Sans-Nom_1", SOURCE_FILE),
      ]);

      expect(() => builder.resolvePlayerSquads(quickSave)).toThrow(
        "Duplicate platoon content file",
      );
    });

    it("rejette un descripteur sans fichier associé", () => {
      const record = createPlatoonRecord();

      record.fileReferences.clear();

      const quickSave = createQuickSave([
        createPlayerRecord(),
        createFactionRecord(),
        record,
      ]);

      expect(() => builder.resolvePlayerSquads(quickSave)).toThrow(
        "Missing platoon content file",
      );
    });

    it("rejette un chemin de fichier vide", () => {
      const quickSave = createQuickSave([
        createPlayerRecord(),
        createFactionRecord(),
        createPlatoonRecord("Sans-Nom_0", ""),
      ]);

      expect(() => builder.resolvePlayerSquads(quickSave)).toThrow(
        "Missing platoon content file",
      );
    });
  });

  describe("Construction du snapshot", () => {
    it("construit un snapshot complet", () => {
      const snapshot = builder.build(createQuickSave(), createPlatoons());

      expect(snapshot).toEqual({
        schemaVersion: 1,
        time: {
          day: 12,
          hour: 8,
          minute: 58,
        },
        faction: {
          id: FACTION_ID,
          name: FACTION_NAME,
          area: "Zone Frontalière",
          money: 2855,
          memberCount: 1,
          squadCount: 1,
        },
        squads: [
          {
            id: "Sans-Nom_0",
            name: "Sans-Nom_0",
            sourceFile: SOURCE_FILE,
            characters: [
              {
                name: "Ysolde Varn",
                identity: {
                  key: "228515632:1348632832:1:1:1",
                  handle: {
                    cs: 228515632,
                    s: 1348632832,
                    c: 1,
                    i: 1,
                    type: 1,
                  },
                },
              },
            ],
          },
        ],
      });
    });

    it("utilise la version 1 du schéma", () => {
      const snapshot = builder.build(createQuickSave(), createPlatoons());

      expect(snapshot.schemaVersion).toBe(1);
    });

    it("extrait les informations de la faction", () => {
      const snapshot = builder.build(createQuickSave(), createPlatoons());

      expect(snapshot.faction.name).toBe(FACTION_NAME);
      expect(snapshot.faction.money).toBe(2855);
      expect(snapshot.faction.area).toBe("Zone Frontalière");
    });

    it("extrait la date et l'heure de la campagne", () => {
      const snapshot = builder.build(createQuickSave(), createPlatoons());

      expect(snapshot.time).toEqual({
        day: 12,
        hour: 8,
        minute: 58,
      });
    });

    it("accepte une faction sans argent", () => {
      const player = createPlayerRecord();

      player.intProperties.set("player money", 0);

      const snapshot = builder.build(
        createQuickSave([player, createFactionRecord(), createPlatoonRecord()]),
        createPlatoons(),
      );

      expect(snapshot.faction.money).toBe(0);
    });

    it("accepte une heure à minuit", () => {
      const player = createPlayerRecord();

      player.intProperties.set("time hour", 0);
      player.intProperties.set("time minute", 0);

      const snapshot = builder.build(
        createQuickSave([player, createFactionRecord(), createPlatoonRecord()]),
        createPlatoons(),
      );

      expect(snapshot.time.hour).toBe(0);
      expect(snapshot.time.minute).toBe(0);
    });

    it("construit un snapshot sans membre ni escouade", () => {
      const snapshot = builder.build(
        createQuickSave([createPlayerRecord(0, 0), createFactionRecord()]),
        new Map(),
      );

      expect(snapshot.squads).toEqual([]);
      expect(snapshot.faction.memberCount).toBe(0);
    });

    it("construit un snapshot avec plusieurs escouades", () => {
      const secondFile = "platoon/Sans-Nom_1.platoon";

      const quickSave = createQuickSave([
        createPlayerRecord(2, 2),
        createFactionRecord(),
        createPlatoonRecord(),
        createPlatoonRecord("Sans-Nom_1", secondFile),
      ]);

      const platoons = createPlatoons();

      platoons.set(
        secondFile,
        createPlatoon([
          createCharacterState(2, "Sœur-Morte"),
          createSquadRecord([createMemberReference(2)]),
        ]),
      );

      const snapshot = builder.build(quickSave, platoons);

      expect(snapshot.squads).toHaveLength(2);
      expect(snapshot.faction.memberCount).toBe(2);

      expect(
        snapshot.squads.flatMap((squad) =>
          squad.characters.map((character) => character.name),
        ),
      ).toEqual(["Ysolde Varn", "Sœur-Morte"]);
    });

    it("produit une structure sérialisable en JSON", () => {
      const snapshot = builder.build(createQuickSave(), createPlatoons());

      expect(JSON.parse(JSON.stringify(snapshot))).toEqual(snapshot);
    });

    it("produit un résultat déterministe", () => {
      const quickSave = createQuickSave();
      const platoons = createPlatoons();

      expect(builder.build(quickSave, platoons)).toEqual(
        builder.build(quickSave, platoons),
      );
    });
  });

  describe("Extraction des personnages", () => {
    it("extrait plusieurs personnages d'une escouade", () => {
      const quickSave = createQuickSave([
        createPlayerRecord(2, 1),
        createFactionRecord(),
        createPlatoonRecord(),
      ]);

      const platoon = createPlatoon([
        createCharacterState(1, "Ysolde Varn"),
        createCharacterState(2, "Sœur-Morte"),
        createSquadRecord([createMemberReference(1), createMemberReference(2)]),
      ]);

      const snapshot = builder.build(quickSave, createPlatoons(platoon));

      expect(snapshot.squads[0]?.characters).toHaveLength(2);
    });

    it("préserve les caractères Unicode des noms", () => {
      const platoon = createPlatoon([
        createCharacterState(1, "Sœur-Morte"),
        createSquadRecord([createMemberReference()]),
      ]);

      const snapshot = builder.build(
        createQuickSave(),
        createPlatoons(platoon),
      );

      expect(snapshot.squads[0]?.characters[0]?.name).toBe("Sœur-Morte");
    });

    it("utilise le nom stocké dans le record d'état", () => {
      const snapshot = builder.build(createQuickSave(), createPlatoons());

      expect(snapshot.squads[0]?.characters[0]?.name).toBe("Ysolde Varn");
    });

    it("ignore les records de statistiques", () => {
      const platoon = createPlatoon([
        createRecord({
          type: 25,
          sid: "stats-1",
          name: "Incorrect name",
        }),
        createCharacterState(),
        createSquadRecord([createMemberReference(1, ["stats-1", "state-1"])]),
      ]);

      const snapshot = builder.build(
        createQuickSave(),
        createPlatoons(platoon),
      );

      expect(snapshot.squads[0]?.characters[0]?.name).toBe("Ysolde Varn");
    });

    it("ignore les états non référencés par l'escouade", () => {
      const platoon = createPlatoon([
        createCharacterState(),
        createCharacterState(2, "Unreferenced"),
        createSquadRecord([createMemberReference()]),
      ]);

      const snapshot = builder.build(
        createQuickSave(),
        createPlatoons(platoon),
      );

      expect(snapshot.squads[0]?.characters).toHaveLength(1);
    });

    it("résout les personnages indépendamment de l'ordre des records", () => {
      const platoon = createPlatoon([
        createSquadRecord([createMemberReference()]),
        createCharacterState(),
      ]);

      const snapshot = builder.build(
        createQuickSave(),
        createPlatoons(platoon),
      );

      expect(snapshot.squads[0]?.characters[0]?.name).toBe("Ysolde Varn");
    });

    it("préserve l'identité après un changement de nom", () => {
      const first = builder.build(createQuickSave(), createPlatoons());

      const second = builder.build(
        createQuickSave(),
        createPlatoons(
          createPlatoon([
            createCharacterState(1, "Renamed"),
            createSquadRecord([createMemberReference()]),
          ]),
        ),
      );

      expect(first.squads[0]?.characters[0]?.identity.key).toBe(
        second.squads[0]?.characters[0]?.identity.key,
      );

      expect(second.squads[0]?.characters[0]?.name).toBe("Renamed");
    });

    it("préserve l'identité après un changement d'ID et de SID", () => {
      const state = {
        ...createCharacterState(),
        id: 9999,
        sid: "new-state-sid",
      };

      const snapshot = builder.build(
        createQuickSave(),
        createPlatoons(
          createPlatoon([
            state,
            createSquadRecord([createMemberReference(1, ["new-state-sid"])]),
          ]),
        ),
      );

      expect(snapshot.squads[0]?.characters[0]?.identity.key).toBe(
        "228515632:1348632832:1:1:1",
      );
    });
  });

  describe("Validation des données générales", () => {
    it("rejette une sauvegarde sans record joueur", () => {
      expect(() =>
        builder.build(createQuickSave([]), createPlatoons()),
      ).toThrow("Expected one player record, found 0");
    });

    it("rejette plusieurs records joueur", () => {
      expect(() =>
        builder.build(
          createQuickSave([createPlayerRecord(), createPlayerRecord()]),
          createPlatoons(),
        ),
      ).toThrow("Expected one player record, found 2");
    });

    it("rejette une faction introuvable", () => {
      expect(() =>
        builder.build(
          createQuickSave([createPlayerRecord()]),
          createPlatoons(),
        ),
      ).toThrow("Expected one player faction");
    });

    it("rejette une faction ambiguë", () => {
      expect(() =>
        builder.build(
          createQuickSave([
            createPlayerRecord(),
            createFactionRecord(),
            createFactionRecord(),
          ]),
          createPlatoons(),
        ),
      ).toThrow("found 2");
    });

    it.each(["pfaction name", "area"])(
      "rejette une propriété textuelle absente : %s",
      (key) => {
        const player = createPlayerRecord();

        player.stringProperties.delete(key);

        expect(() =>
          builder.build(
            createQuickSave([
              player,
              createFactionRecord(),
              createPlatoonRecord(),
            ]),
            createPlatoons(),
          ),
        ).toThrow(`Missing string property: ${key}`);
      },
    );

    it.each([
      "player money",
      "members",
      "squads",
      "time day",
      "time hour",
      "time minute",
    ])("rejette une propriété entière absente : %s", (key) => {
      const player = createPlayerRecord();

      player.intProperties.delete(key);

      expect(() =>
        builder.build(
          createQuickSave([
            player,
            createFactionRecord(),
            createPlatoonRecord(),
          ]),
          createPlatoons(),
        ),
      ).toThrow(`Missing integer property: ${key}`);
    });

    it("rejette une faction sans identifiant", () => {
      const faction = createFactionRecord();

      faction.stringProperties.clear();

      expect(() =>
        builder.build(
          createQuickSave([
            createPlayerRecord(),
            faction,
            createPlatoonRecord(),
          ]),
          createPlatoons(),
        ),
      ).toThrow("Missing string property: gamedata stringID");
    });

    it("rejette un fichier platoon manquant", () => {
      expect(() => builder.build(createQuickSave(), new Map())).toThrow(
        `Missing platoon: ${SOURCE_FILE}`,
      );
    });

    it("rejette un nombre incohérent d'escouades", () => {
      expect(() =>
        builder.build(
          createQuickSave([
            createPlayerRecord(1, 2),
            createFactionRecord(),
            createPlatoonRecord(),
          ]),
          createPlatoons(),
        ),
      ).toThrow("Squad count mismatch");
    });

    it("rejette un nombre incohérent de membres", () => {
      expect(() =>
        builder.build(
          createQuickSave([
            createPlayerRecord(2, 1),
            createFactionRecord(),
            createPlatoonRecord(),
          ]),
          createPlatoons(),
        ),
      ).toThrow("Member count mismatch");
    });
  });

  describe("Validation des personnages", () => {
    it("rejette un platoon sans record d'escouade", () => {
      expect(() =>
        builder.build(
          createQuickSave(),
          createPlatoons(createPlatoon([createCharacterState()])),
        ),
      ).toThrow("Expected one squad record, found 0");
    });

    it("rejette plusieurs records d'escouade", () => {
      expect(() =>
        builder.build(
          createQuickSave(),
          createPlatoons(
            createPlatoon([
              createCharacterState(),
              createSquadRecord([]),
              createSquadRecord([]),
            ]),
          ),
        ),
      ).toThrow("Expected one squad record, found 2");
    });

    it("rejette un membre sans record d'état", () => {
      expect(() =>
        builder.build(
          createQuickSave(),
          createPlatoons(
            createPlatoon([createSquadRecord([createMemberReference()])]),
          ),
        ),
      ).toThrow("Expected one character state");
    });

    it("rejette un membre associé à plusieurs états", () => {
      const platoon = createPlatoon([
        createCharacterState(),
        createCharacterState(2),
        createSquadRecord([createMemberReference(1, ["state-1", "state-2"])]),
      ]);

      expect(() =>
        builder.build(createQuickSave(), createPlatoons(platoon)),
      ).toThrow("found 2");
    });

    it("rejette les SID dupliqués", () => {
      const platoon = createPlatoon([
        createCharacterState(),
        createCharacterState(),
        createSquadRecord([createMemberReference()]),
      ]);

      expect(() =>
        builder.build(createQuickSave(), createPlatoons(platoon)),
      ).toThrow("Duplicate record SID");
    });

    it("rejette un personnage appartenant à une autre faction", () => {
      const platoon = createPlatoon([
        createCharacterState(1, "Enemy", "enemy-faction"),
        createSquadRecord([createMemberReference()]),
      ]);

      expect(() =>
        builder.build(createQuickSave(), createPlatoons(platoon)),
      ).toThrow("Character faction mismatch");
    });

    it("rejette un personnage sans nom", () => {
      const state = createCharacterState();

      state.stringProperties.delete("name");

      expect(() =>
        builder.build(
          createQuickSave(),
          createPlatoons(
            createPlatoon([
              state,
              createSquadRecord([createMemberReference()]),
            ]),
          ),
        ),
      ).toThrow("Missing string property: name");
    });

    it("rejette un personnage sans faction propriétaire", () => {
      const state = createCharacterState();

      state.stringProperties.delete("owner faction ID");

      expect(() =>
        builder.build(
          createQuickSave(),
          createPlatoons(
            createPlatoon([
              state,
              createSquadRecord([createMemberReference()]),
            ]),
          ),
        ),
      ).toThrow("Missing string property: owner faction ID");
    });

    it("rejette un personnage sans identité persistante", () => {
      const state = createCharacterState();

      state.intProperties.delete("handleCS");

      expect(() =>
        builder.build(
          createQuickSave(),
          createPlatoons(
            createPlatoon([
              state,
              createSquadRecord([createMemberReference()]),
            ]),
          ),
        ),
      ).toThrow("Missing character handle property: handleCS");
    });

    it("rejette une identité dupliquée dans une escouade", () => {
      const platoon = createPlatoon([
        createCharacterState(),
        createSquadRecord([
          createMemberReference(1),
          createMemberReference(2, ["state-1"]),
        ]),
      ]);

      expect(() =>
        builder.build(createQuickSave(), createPlatoons(platoon)),
      ).toThrow("Duplicate character identity");
    });

    it("rejette une identité dupliquée entre deux escouades", () => {
      const secondFile = "platoon/Sans-Nom_1.platoon";

      const quickSave = createQuickSave([
        createPlayerRecord(2, 2),
        createFactionRecord(),
        createPlatoonRecord(),
        createPlatoonRecord("Sans-Nom_1", secondFile),
      ]);

      const platoons = createPlatoons();

      platoons.set(secondFile, createPlatoon());

      expect(() => builder.build(quickSave, platoons)).toThrow(
        "Duplicate character identity",
      );
    });
  });

  describe("Intégrité des données", () => {
    it("ne modifie pas les données générales de la sauvegarde", () => {
      const quickSave = createQuickSave();
      const original = structuredClone(quickSave);

      builder.build(quickSave, createPlatoons());

      expect(quickSave).toEqual(original);
    });

    it("ne modifie pas les données des platoons", () => {
      const platoons = createPlatoons();
      const original = structuredClone(platoons);

      builder.build(createQuickSave(), platoons);

      expect(platoons).toEqual(original);
    });

    it("ne conserve pas les personnages des constructions précédentes", () => {
      builder.build(createQuickSave(), createPlatoons());

      const snapshot = builder.build(
        createQuickSave([createPlayerRecord(0, 0), createFactionRecord()]),
        new Map(),
      );

      expect(snapshot.squads).toEqual([]);
    });
  });

  describe("Escouades internes de personnages morts", () => {
    const deadFile = "platoon/Sans-Nom_1.platoon";

    function createDeadSquadRecord(): KenshiRecord {
      return {
        ...createPlatoonRecord("Sans-Nom_1", deadFile),
        name: "__DEAD_SQUAD__",
      };
    }

    function createSaveWithDeadSquad(): KenshiQuickSave {
      return createQuickSave([
        createPlayerRecord(1, 2),
        createFactionRecord(),
        createPlatoonRecord(),
        createDeadSquadRecord(),
      ]);
    }

    it("exclut le descripteur interne des escouades à charger", () => {
      expect(builder.resolvePlayerSquads(createSaveWithDeadSquad())).toEqual([
        { id: "Sans-Nom_0", name: "Sans-Nom_0", sourceFile: SOURCE_FILE },
      ]);
    });

    it("normalise les effectifs sans charger le platoon mort", () => {
      const snapshot = builder.build(
        createSaveWithDeadSquad(),
        createPlatoons(),
      );

      expect(snapshot).toEqual(
        builder.build(createQuickSave(), createPlatoons()),
      );
      expect(snapshot.faction.squadCount).toBe(1);
      expect(snapshot.faction.memberCount).toBe(1);
    });

    it("ignore les personnages du platoon mort même lorsqu'il est fourni", () => {
      const platoons = createPlatoons();
      platoons.set(
        deadFile,
        createPlatoon([
          createCharacterState(2, "Vica"),
          createSquadRecord([createMemberReference(2)]),
        ]),
      );

      expect(builder.build(createSaveWithDeadSquad(), platoons)).toEqual(
        builder.build(createQuickSave(), createPlatoons()),
      );
    });

    it("accepte une faction ne contenant que l'escouade morte", () => {
      const quickSave = createQuickSave([
        createPlayerRecord(0, 1),
        createFactionRecord(),
        createDeadSquadRecord(),
      ]);

      expect(builder.resolvePlayerSquads(quickSave)).toEqual([]);
      const snapshot = builder.build(quickSave, new Map());
      expect(snapshot.squads).toEqual([]);
      expect(snapshot.faction.squadCount).toBe(0);
      expect(snapshot.faction.memberCount).toBe(0);
    });

    it("conserve les escouades dont le nom ressemble au marqueur interne", () => {
      const record = { ...createPlatoonRecord(), name: "__DEAD_SQUAD__ bis" };
      const quickSave = createQuickSave([
        createPlayerRecord(),
        createFactionRecord(),
        record,
      ]);

      expect(builder.resolvePlayerSquads(quickSave)).toHaveLength(1);
      expect(builder.build(quickSave, createPlatoons()).squads[0]?.name).toBe(
        record.name,
      );
    });

    it("rejette un compteur brut d'escouades incohérent malgré le filtrage", () => {
      const quickSave = createQuickSave([
        createPlayerRecord(1, 1),
        createFactionRecord(),
        createPlatoonRecord(),
        createDeadSquadRecord(),
      ]);

      expect(() => builder.build(quickSave, createPlatoons())).toThrow(
        "Squad count mismatch: expected=1, actual=2",
      );
    });

    it("rejette un compteur de membres incohérent malgré le filtrage", () => {
      const quickSave = createQuickSave([
        createPlayerRecord(2, 2),
        createFactionRecord(),
        createPlatoonRecord(),
        createDeadSquadRecord(),
      ]);

      expect(() => builder.build(quickSave, createPlatoons())).toThrow(
        "Member count mismatch: expected=2, actual=1",
      );
    });

    it("exige toujours le fichier de l'escouade active", () => {
      expect(() => builder.build(createSaveWithDeadSquad(), new Map())).toThrow(
        `Missing platoon: ${SOURCE_FILE}`,
      );
    });

    it("ne modifie pas le compteur brut de la sauvegarde", () => {
      const quickSave = createSaveWithDeadSquad();
      const original = structuredClone(quickSave);

      builder.resolvePlayerSquads(quickSave);
      builder.build(quickSave, createPlatoons());

      expect(quickSave).toEqual(original);
    });
  });
});
