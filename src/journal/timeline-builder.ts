import type { DetectionResult } from "../detection/detection-result.types.js";
import { compareCampaignTime } from "./detection-result-validator.js";

/** Ordonne les intervalles sans modifier les données sources. */
export class TimelineBuilder {
  /** Refuse les chevauchements et doublons temporels ; accepte les lacunes. */
  public build(results: readonly DetectionResult[]): DetectionResult[] {
    if (results.length === 0) {throw new Error("Expected at least one detection result");}
    const ordered = [...results].sort((a, b) => compareCampaignTime(a.interval.from, b.interval.from) || compareCampaignTime(a.interval.to, b.interval.to));
    let previous: DetectionResult | undefined;
    for (const current of ordered) {
      if (compareCampaignTime(current.interval.from, current.interval.to) > 0) {throw new Error("Invalid detection interval");}
      if (previous !== undefined && (compareCampaignTime(previous.interval.to, current.interval.from) > 0 || (compareCampaignTime(previous.interval.from, current.interval.from) === 0 && compareCampaignTime(previous.interval.to, current.interval.to) === 0))) {throw new Error("Overlapping or duplicate detection intervals");}
      previous = current;
    }
    return ordered;
  }
}
