import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { DetectionResultLoader } from "../../journal/detection-result-loader.js";
import { JournalBuilder } from "../../journal/journal-builder.js";
import { MarkdownRenderer } from "../../journal/markdown-renderer.js";

/** Options de génération de la chronique. */
export interface JournalCommandOptions {
  readonly inputs: readonly string[];
  readonly output?: string;
}

/** Génère une chronique Markdown à partir des résultats de détection. */
export class JournalCommand {
  private readonly loader = new DetectionResultLoader();
  private readonly builder = new JournalBuilder();
  private readonly renderer = new MarkdownRenderer();

  /**
   * Charge les résultats, construit la chronologie et exporte le document.
   * @param options - Fichiers sources et destination facultative.
   * @returns Le Markdown, ou une chaîne vide après export.
   */
  public async execute(options: JournalCommandOptions): Promise<string> {
    if (options.inputs.length === 0) {throw new Error("Expected at least one detection file");}
    if (options.output !== undefined && !options.output.trim()) {throw new Error("Output path cannot be empty");}
    const results = await Promise.all(options.inputs.map((input) => this.loader.load(input)));
    const markdown = this.renderer.render(this.builder.build(results));
    if (options.output === undefined) {return markdown;}
    await writeFile(resolve(options.output), markdown, { encoding: "utf8", flag: "wx" });
    return "";
  }
}
