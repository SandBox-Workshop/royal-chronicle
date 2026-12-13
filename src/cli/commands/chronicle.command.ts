import { readdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { CampaignSnapshotLoader } from "../../campaign/campaign-snapshot-loader.js";
import type { CampaignSnapshot } from "../../campaign/campaign-snapshot.types.js";
import { ChronicleBuilder } from "../../journal/chronicle-builder.js";
import { MarkdownRenderer } from "../../journal/markdown-renderer.js";

/** Options de génération directe depuis un dossier de snapshots. */
export interface ChronicleCommandOptions {
  readonly directory: string;
  readonly output?: string;
}

/** Charge les snapshots JSON et génère une chronique Markdown. */
export class ChronicleCommand {
  private readonly loader = new CampaignSnapshotLoader();
  private readonly builder = new ChronicleBuilder();
  private readonly renderer = new MarkdownRenderer();

  /** Exporte vers un nouveau fichier ou retourne le Markdown pour stdout. */
  public async execute(options: ChronicleCommandOptions): Promise<string> {
    if (!options.directory.trim()) {throw new Error("Snapshot directory cannot be empty");}
    if (options.output !== undefined && !options.output.trim()) {throw new Error("Output path cannot be empty");}
    const directory = resolve(options.directory);
    const entries = await readdir(directory, { withFileTypes: true });
    const files = entries.filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".json")).map((entry) => entry.name).sort();
    const snapshots: CampaignSnapshot[] = [];
    for (const file of files) {
      try {
        snapshots.push(await this.loader.load(resolve(directory, file)));
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(`Invalid snapshot ${file}: ${message}`, { cause: error });
      }
    }
    const markdown = this.renderer.render(this.builder.build(snapshots));
    if (options.output === undefined) {return markdown;}
    await writeFile(resolve(options.output), markdown, { encoding: "utf8", flag: "wx" });
    return "";
  }
}
