import type { CampaignEvent } from "../campaign-event.types.js";

import type { SnapshotComparison } from "../snapshot-comparison.types.js";

/**
 * Détecte les changements concernant les personnages.
 */
export class CharacterDetector {
  /**
   * Détecte les apparitions, disparitions, renommages
   * et changements d'escouade.
   *
   * @param comparison - Snapshots indexés.
   * @returns Événements concernant les personnages.
   */
  public detect(comparison: SnapshotComparison): CampaignEvent[] {
    const events: CampaignEvent[] = [];

    const before = comparison.before.characters;
    const after = comparison.after.characters;

    const keys = [...new Set([...before.keys(), ...after.keys()])].sort();

    for (const key of keys) {
      const previous = before.get(key);
      const current = after.get(key);

      if (previous === undefined && current !== undefined) {
        events.push({
          type: "CHARACTER_ADDED",
          data: {
            characterId: key,
            characterName: current.character.name,
            squadId: current.squad.id,
            squadName: current.squad.name,
          },
        });

        continue;
      }

      if (previous !== undefined && current === undefined) {
        events.push({
          type: "CHARACTER_REMOVED",
          data: {
            characterId: key,
            characterName: previous.character.name,
            squadId: previous.squad.id,
            squadName: previous.squad.name,
          },
        });

        continue;
      }

      if (previous === undefined || current === undefined) {
        continue;
      }

      if (previous.character.name !== current.character.name) {
        events.push({
          type: "CHARACTER_RENAMED",
          data: {
            characterId: key,
            name: {
              before: previous.character.name,
              after: current.character.name,
            },
          },
        });
      }

      if (previous.squad.id !== current.squad.id) {
        events.push({
          type: "CHARACTER_TRANSFERRED",
          data: {
            characterId: key,
            characterName: current.character.name,
            squad: {
              before: {
                squadId: previous.squad.id,
                squadName: previous.squad.name,
              },
              after: {
                squadId: current.squad.id,
                squadName: current.squad.name,
              },
            },
          },
        });
      }
    }

    return events;
  }
}
