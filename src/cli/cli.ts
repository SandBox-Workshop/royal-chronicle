import { parseArgs } from "node:util";

import { ChronicleCommand } from "./commands/chronicle.command.js";
import { JournalCommand } from "./commands/journal.command.js";
import { DetectCommand } from "./commands/detect.command.js";
import { ExtractCommand } from "./commands/extract.command.js";

import type { ExtractCommandOptions } from "./commands/extract.command.js";

/**
 * Représente les flux de sortie utilisés par la CLI.
 */
export interface CliStreams {
  readonly stdout: (message: string) => void;
  readonly stderr: (message: string) => void;
}

/**
 * Gère les commandes et les arguments de Royal Chronicle.
 */
export class Cli {
  private readonly chronicleCommand = new ChronicleCommand();
  private readonly journalCommand = new JournalCommand();
  private readonly detectCommand = new DetectCommand();
  private readonly extractCommand = new ExtractCommand();

  /**
   * Initialise le gestionnaire de commandes.
   *
   * @param streams - Les fonctions d'écriture des flux.
   */
  public constructor(private readonly streams: CliStreams) {}

  /**
   * Exécute une commande de Royal Chronicle.
   *
   * @param args - Les arguments transmis à la CLI.
   * @returns Le code de sortie du processus.
   */
  public async run(args: readonly string[]): Promise<number> {
    try {
      const command = args[0];

      if (command === undefined || command === "--help" || command === "-h") {
        this.printHelp();

        return 0;
      }

      switch (command) {
        case "extract":
          return await this.runExtract(args.slice(1));

        case "detect":
          return await this.runDetect(args.slice(1));

        case "journal":
          return await this.runJournal(args.slice(1));

        case "chronicle":
          return await this.runChronicle(args.slice(1));

        default:
          throw new Error(`Unknown command: ${command}`);
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);

      this.streams.stderr(`Error: ${message}\n`);

      return 1;
    }
  }

  /**
   * Analyse et exécute la commande d'extraction.
   *
   * @param args - Les arguments de la commande.
   * @returns Le code de sortie.
   */
  private async runExtract(args: readonly string[]): Promise<number> {
    const { values, positionals } = parseArgs({
      args: [...args],
      strict: true,
      allowPositionals: true,
      options: {
        output: {
          type: "string",
          short: "o",
        },
        pretty: {
          type: "boolean",
          default: false,
        },
        help: {
          type: "boolean",
          short: "h",
          default: false,
        },
      },
    });

    if (values.help) {
      this.printExtractHelp();

      return 0;
    }

    const saveDirectory = positionals[0];

    if (positionals.length !== 1 || saveDirectory === undefined) {
      throw new Error("Expected exactly one save directory");
    }

    const options: ExtractCommandOptions = {
      saveDirectory,
      pretty: values.pretty ?? false,
      ...(values.output === undefined ? {} : { output: values.output }),
    };

    const result = await this.extractCommand.execute(options);

    if (result.length > 0) {
      this.streams.stdout(result);
    }

    return 0;
  }

  /** Analyse et exécute la commande de détection. */
  private async runDetect(args: readonly string[]): Promise<number> {
    const { values, positionals } = parseArgs({
      args: [...args], strict: true, allowPositionals: true,
      options: { output: { type: "string", short: "o" }, pretty: { type: "boolean", default: false }, help: { type: "boolean", short: "h" } },
    });
    if (values.help) {
      this.streams.stdout("Detect events between two campaign snapshots\n\nUsage:\n  royal-chronicle detect <before> <after> [options]\n\nOptions:\n  -o, --output <file>\n  --pretty\n  -h, --help\n");
      return 0;
    }
    const [before, after] = positionals;
    if (positionals.length !== 2 || before === undefined || after === undefined) {throw new Error("Expected exactly two snapshot files");}
    const result = await this.detectCommand.execute({ before, after, pretty: values.pretty ?? false, ...(values.output === undefined ? {} : { output: values.output }) });
    if (result.length > 0) {this.streams.stdout(result);}
    return 0;
  }

  /** Analyse et exécute la commande de génération du journal. */
  private async runJournal(args: readonly string[]): Promise<number> {
    const { values, positionals } = parseArgs({
      args: [...args], strict: true, allowPositionals: true,
      options: { output: { type: "string", short: "o" }, help: { type: "boolean", short: "h" } },
    });
    if (values.help) {
      this.streams.stdout([
        "Generate a Markdown campaign journal", "", "Usage:",
        "  royal-chronicle journal <events-file> [events-file...] [options]", "", "Options:",
        "  -o, --output <file>    Write the journal to a new file", "  -h, --help             Display help", "",
        "Without --output, the journal is written to stdout.", "Existing output files are never overwritten.", "",
      ].join("\n"));
      return 0;
    }
    const result = await this.journalCommand.execute({ inputs: positionals, ...(values.output === undefined ? {} : { output: values.output }) });
    if (result.length > 0) {this.streams.stdout(result);}
    return 0;
  }

  /** Analyse et exécute la génération directe depuis les snapshots. */
  private async runChronicle(args: readonly string[]): Promise<number> {
    const { values, positionals } = parseArgs({
      args: [...args], strict: true, allowPositionals: true,
      options: { output: { type: "string", short: "o" }, help: { type: "boolean", short: "h" } },
    });
    if (values.help) {
      this.streams.stdout([
        "Generate a Markdown campaign journal directly from snapshots", "", "Usage:",
        "  royal-chronicle chronicle <snapshot-directory> [options]", "", "Options:",
        "  -o, --output <file>    Write the journal to a new file", "  -h, --help             Display help", "",
        "Snapshots are sorted by campaign time. At least two distinct times are required.",
        "Without --output, the journal is written to stdout.", "Existing output files are never overwritten.", "",
      ].join("\n"));
      return 0;
    }
    const directory = positionals[0];
    if (positionals.length !== 1 || directory === undefined) {throw new Error("Expected exactly one snapshot directory");}
    const result = await this.chronicleCommand.execute({ directory, ...(values.output === undefined ? {} : { output: values.output }) });
    if (result.length > 0) {this.streams.stdout(result);}
    return 0;
  }

  /**
   * Affiche l'aide générale de Royal Chronicle.
   */
  private printHelp(): void {
    this.streams.stdout(
      [
        "Royal Chronicle",
        "",
        "Usage:",
        "  royal-chronicle <command> [options]",
        "",
        "Commands:",
        "  extract    Extract a Kenshi campaign snapshot",
        "  detect     Detect events between two campaign snapshots",
        "  journal    Generate a Markdown campaign journal",
        "  chronicle  Generate a journal directly from snapshots",
        "",
        "Options:",
        "  -h, --help    Display help",
        "",
        "Run royal-chronicle <command> --help for more information.",
        "",
      ].join("\n"),
    );
  }

  /**
   * Affiche l'aide de la commande d'extraction.
   */
  private printExtractHelp(): void {
    this.streams.stdout(
      [
        "Extract a Kenshi campaign snapshot",
        "",
        "Usage:",
        "  royal-chronicle extract <save-directory> [options]",
        "",
        "Options:",
        "  -o, --output <file>    Write the snapshot to a new file",
        "      --pretty           Format the JSON output",
        "  -h, --help             Display help",
        "",
        "Without --output, the snapshot is written to stdout.",
        "Existing output files are never overwritten.",
        "",
      ].join("\n"),
    );
  }
}
