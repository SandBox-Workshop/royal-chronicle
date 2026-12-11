import type { CampaignEvent } from "../campaign-event.types.js";

import type { SnapshotComparison } from "../snapshot-comparison.types.js";

/**
 * Détecte les changements concernant la faction du joueur.
 */
export class FactionDetector {
  /**
   * Détecte les modifications du nom, de la zone
   * et du solde de la faction.
   *
   * @param comparison - Snapshots indexés.
   * @returns Événements concernant la faction.
   */
  public detect(comparison: SnapshotComparison): CampaignEvent[] {
    const events: CampaignEvent[] = [];

    const before = comparison.before.snapshot.faction;
    const after = comparison.after.snapshot.faction;

    if (before.name !== after.name) {
      events.push({
        type: "FACTION_RENAMED",
        data: {
          factionId: after.id,
          name: {
            before: before.name,
            after: after.name,
          },
        },
      });
    }

    if (before.area !== after.area) {
      events.push({
        type: "AREA_CHANGED",
        data: {
          before: before.area,
          after: after.area,
        },
      });
    }

    const difference = after.money - before.money;

    if (difference !== 0) {
      events.push({
        type: difference > 0 ? "MONEY_INCREASED" : "MONEY_DECREASED",
        data: {
          before: before.money,
          after: after.money,
          difference,
        },
      });
    }

    return events;
  }
}
