import type { CampaignTime } from "../campaign/campaign-snapshot.types.js";
import type { CampaignJournal } from "./journal.types.js";
import { compareCampaignTime } from "./detection-result-validator.js";

/** Produit un document Markdown déterministe. */
export class MarkdownRenderer {
  /** Rend la chronique et signale les périodes non couvertes. */
  public render(journal: CampaignJournal): string {
    const lines = ["# Chronique de campagne", "", "Les changements sont observés entre deux relevés ; leur heure exacte et leur ordre réel restent inconnus.", ""];
    let previous: CampaignTime | undefined;
    for (const entry of journal.entries) {
      if (previous !== undefined && compareCampaignTime(previous, entry.interval.from) < 0) {lines.push("*Période intermédiaire non couverte par les relevés.*", "");}
      lines.push(`## ${this.time(entry.interval.from)} — ${this.time(entry.interval.to)}`, "");
      if (entry.paragraphs.length === 0) {lines.push("Aucun changement détecté entre ces deux relevés.", "");}
      for (const paragraph of entry.paragraphs) {lines.push(this.escape(paragraph), "");}
      previous = entry.interval.to;
    }
    return lines.join("\n");
  }

  private time(time: CampaignTime): string {
    return `Jour ${time.day}, ${String(time.hour).padStart(2, "0")}h${String(time.minute).padStart(2, "0")}`;
  }

  private escape(text: string): string {
    return [...text.replace(/\s+/gu, " ")].map((character) => "\\`*_{}[]<>#!|&~".includes(character) ? `\\${character}` : character).join("");
  }
}
