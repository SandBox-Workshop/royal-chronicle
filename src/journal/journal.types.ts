import type { DetectionInterval } from "../detection/detection-result.types.js";

/** Entrée narrative associée à un intervalle, sans heure exacte inventée. */
export interface JournalEntry {
  readonly interval: DetectionInterval;
  readonly paragraphs: readonly string[];
}

/** Chronique de campagne versionnée. */
export interface CampaignJournal {
  readonly schemaVersion: 1;
  readonly entries: readonly JournalEntry[];
}
