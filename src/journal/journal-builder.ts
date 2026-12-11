import type { DetectionResult } from "../detection/detection-result.types.js";
import type { CampaignJournal } from "./journal.types.js";
import { TimelineBuilder } from "./timeline-builder.js";
import { EventNarrator } from "./event-narrator.js";

/** Assemble une chronique à partir des résultats validés. */
export class JournalBuilder {
  private readonly timeline = new TimelineBuilder();
  private readonly narrator = new EventNarrator();

  /** Conserve les intervalles, y compris ceux sans changement détecté. */
  public build(results: readonly DetectionResult[]): CampaignJournal {
    return { schemaVersion: 1, entries: this.timeline.build(results).map((result) => ({ interval: { from: { ...result.interval.from }, to: { ...result.interval.to } }, paragraphs: result.events.map((event) => this.narrator.narrate(event)) })) };
  }
}
