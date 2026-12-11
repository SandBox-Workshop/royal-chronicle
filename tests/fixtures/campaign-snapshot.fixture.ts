/**
 * Représente une structure de snapshot modifiable
 * destinée aux tests automatisés.
 */
export interface CampaignSnapshotFixture {
  schemaVersion: 1;

  time: {
    day: number;
    hour: number;
    minute: number;
  };

  faction: {
    id: string;
    name: string;
    area: string;
    money: number;
    memberCount: number;
    squadCount: number;
  };

  squads: {
    id: string;
    name: string;
    sourceFile: string;

    characters: {
      identity: {
        key: string;

        handle: {
          cs: number;
          s: number;
          c: number;
          i: number;
          type: number;
        };
      };

      name: string;
    }[];
  }[];
}

/**
 * Crée un snapshot de campagne valide et modifiable
 * destiné aux tests automatisés.
 *
 * @returns Nouveau snapshot de test indépendant.
 */
export function createCampaignSnapshotFixture(): CampaignSnapshotFixture {
  return {
    schemaVersion: 1,
    time: {
      day: 12,
      hour: 8,
      minute: 58,
    },
    faction: {
      id: "204-gamedata.base",
      name: "Les Charognards",
      area: "Zone Frontalière",
      money: 2855,
      memberCount: 3,
      squadCount: 2,
    },
    squads: [
      {
        id: "Sans-Nom_0",
        name: "Escouade principale",
        sourceFile: "platoon/Sans-Nom_0.platoon",
        characters: [
          {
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
            name: "Ysolde Varn",
          },
          {
            identity: {
              key: "228515632:3698242304:1:2:1",
              handle: {
                cs: 228515632,
                s: 3698242304,
                c: 1,
                i: 2,
                type: 1,
              },
            },
            name: "Sœur-Morte",
          },
        ],
      },
      {
        id: "Sans-Nom_1",
        name: "Éclaireurs",
        sourceFile: "platoon/Sans-Nom_1.platoon",
        characters: [
          {
            identity: {
              key: "228515632:3428222720:1:3:1",
              handle: {
                cs: 228515632,
                s: 3428222720,
                c: 1,
                i: 3,
                type: 1,
              },
            },
            name: "Stma",
          },
        ],
      },
    ],
  };
}
