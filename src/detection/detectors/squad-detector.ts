import type { CampaignEvent } from "../campaign-event.types.js";

import type { SnapshotComparison } from "../snapshot-comparison.types.js";

/**
 * Détecte les changements concernant les escouades.
 */
export class SquadDetector {
  /**
   * Détecte les apparitions, disparitions et modifications
   * des noms enregistrés des escouades.
   *
   * @param comparison - Snapshots indexés.
   * @returns Événements concernant les escouades.
   */
  public detect(comparison: SnapshotComparison): CampaignEvent[] {
    const events: CampaignEvent[] = [];

    const before = comparison.before.squads;
    const after = comparison.after.squads;

    const keys = [...new Set([...before.keys(), ...after.keys()])].sort();

    for (const key of keys) {
      const previous = before.get(key);
      const current = after.get(key);

      if (previous === undefined && current !== undefined) {
        events.push({
          type: "SQUAD_CREATED",
          data: {
            squadId: current.id,
            squadName: current.name,
          },
        });

        continue;
      }

      if (previous !== undefined && current === undefined) {
        events.push({
          type: "SQUAD_REMOVED",
          data: {
            squadId: previous.id,
            squadName: previous.name,
          },
        });

        continue;
      }

      if (previous === undefined || current === undefined) {
        continue;
      }

      if (previous.name !== current.name) {
        events.push({
          type: "SQUAD_RENAMED",
          data: {
            squadId: key,
            name: {
              before: previous.name,
              after: current.name,
            },
          },
        });
      }
    }

    return events;
  }
}
