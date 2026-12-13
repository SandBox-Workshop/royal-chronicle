import { isDeepStrictEqual } from "node:util";
import type { CampaignSnapshot } from "../campaign/campaign-snapshot.types.js";
import type { DetectionResult } from "../detection/detection-result.types.js";
import type { CampaignJournal } from "./journal.types.js";
import { EventDetector } from "../detection/event-detector.js";
import { compareCampaignTime } from "./detection-result-validator.js";
import { JournalBuilder } from "./journal-builder.js";

/** Construit une chronique directement depuis des relevés validés. */
export class ChronicleBuilder {
  private readonly detector = new EventDetector();
  private readonly journal = new JournalBuilder();

  /** Trie les relevés, ignore les copies identiques et compare les relevés consécutifs. */
  public build(snapshots: readonly CampaignSnapshot[]): CampaignJournal {
    const ordered = [...snapshots].sort((a, b) => compareCampaignTime(a.time, b.time));
    const results: DetectionResult[] = [];
    let previous: CampaignSnapshot | undefined;
    for (const current of ordered) {
      if (previous !== undefined) {
        if (compareCampaignTime(previous.time, current.time) === 0) {
          if (!isDeepStrictEqual(previous, current)) {
            throw new Error("Conflicting snapshots at the same campaign time");
          }
          continue;
        }
        results.push(this.detector.detect(previous, current));
      }
      previous = current;
    }
    if (results.length === 0) {
      throw new Error("Expected at least two snapshots with distinct campaign times");
    }
    return this.journal.build(results);
  }
}
