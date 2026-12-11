import type {
  CampaignSnapshot,
  CampaignTime,
  CampaignSquad,
} from "../campaign/campaign-snapshot.types.js";

import type {
  IndexedCharacter,
  IndexedSnapshot,
  SnapshotComparison,
} from "./snapshot-comparison.types.js";

/**
 * Prépare deux snapshots validés pour la détection des événements.
 */
export class SnapshotComparator {
  /**
   * Compare deux snapshots dans leur ordre chronologique.
   *
   * @param before - Snapshot initial.
   * @param after - Snapshot final.
   * @returns Snapshots indexés.
   * @throws Error Si les snapshots sont incompatibles.
   */
  public compare(
    before: CampaignSnapshot,
    after: CampaignSnapshot,
  ): SnapshotComparison {
    if (before.schemaVersion !== after.schemaVersion) {
      throw new Error("Snapshot schema version mismatch");
    }

    if (before.faction.id !== after.faction.id) {
      throw new Error("Snapshot faction ID mismatch");
    }

    if (this.compareTime(before.time, after.time) > 0) {
      throw new Error("Snapshots are not in chronological order");
    }

    return {
      before: this.indexSnapshot(before),
      after: this.indexSnapshot(after),
    };
  }

  /**
   * Compare deux dates de campagne.
   *
   * @param before - Première date.
   * @param after - Seconde date.
   * @returns Valeur négative, nulle ou positive selon leur ordre.
   */
  private compareTime(before: CampaignTime, after: CampaignTime): number {
    return (
      before.day - after.day ||
      before.hour - after.hour ||
      before.minute - after.minute
    );
  }

  /**
   * Indexe les escouades et les personnages d'un snapshot.
   *
   * @param snapshot - Snapshot à indexer.
   * @returns Snapshot accompagné de ses index.
   */
  private indexSnapshot(snapshot: CampaignSnapshot): IndexedSnapshot {
    const squads = new Map<string, CampaignSquad>();
    const characters = new Map<string, IndexedCharacter>();

    for (const squad of snapshot.squads) {
      if (squads.has(squad.id)) {
        throw new Error(`Duplicate squad ID: ${squad.id}`);
      }

      squads.set(squad.id, squad);

      for (const character of squad.characters) {
        const key = character.identity.key;

        if (characters.has(key)) {
          throw new Error(`Duplicate character identity: ${key}`);
        }

        characters.set(key, {
          character,
          squad,
        });
      }
    }

    return {
      snapshot,
      characters,
      squads,
    };
  }
}
