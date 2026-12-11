import type { CampaignSnapshot } from "../campaign/campaign-snapshot.types.js";

import { DETECTION_SCHEMA_VERSION } from "./detection-result.types.js";

import type { DetectionResult } from "./detection-result.types.js";

import { SnapshotComparator } from "./snapshot-comparator.js";

import { CharacterDetector } from "./detectors/character-detector.js";

import { SquadDetector } from "./detectors/squad-detector.js";

import { FactionDetector } from "./detectors/faction-detector.js";

/**
 * Orchestre la détection des événements de campagne.
 */
export class EventDetector {
  private readonly comparator = new SnapshotComparator();

  private readonly characterDetector = new CharacterDetector();

  private readonly squadDetector = new SquadDetector();

  private readonly factionDetector = new FactionDetector();

  /**
   * Détecte les changements entre deux snapshots validés.
   *
   * L'ordre des événements est déterministe mais ne représente
   * pas nécessairement leur ordre chronologique réel.
   *
   * @param before - Snapshot initial.
   * @param after - Snapshot final.
   * @returns Résultat versionné de la détection.
   */
  public detect(
    before: CampaignSnapshot,
    after: CampaignSnapshot,
  ): DetectionResult {
    const comparison = this.comparator.compare(before, after);

    return {
      schemaVersion: DETECTION_SCHEMA_VERSION,
      interval: {
        from: { ...before.time },
        to: { ...after.time },
      },
      events: [
        ...this.factionDetector.detect(comparison),
        ...this.squadDetector.detect(comparison),
        ...this.characterDetector.detect(comparison),
      ],
    };
  }
}
