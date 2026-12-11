import { parseArgs } from "node:util";

import { ExtractCommand } from "./commands/extract.command.js";
import { DetectCommand } from "./commands/detect.command.js";

import type { ExtractCommandOptions } from "./commands/extract.command.js";
import type { DetectCommandOptions } from "./commands/detect.command.js";

/**
 * Représente les flux de sortie utilisés par la CLI.
 */
export interface CliStreams {
  readonly stdout: (message: string) => void;
  readonly stderr: (message: string) => void;
}

/**
 * Représente les arguments communs aux commandes.
 */
interface ParsedCommandArguments {
  readonly positionals: string[];
  readonly pretty: boolean;
  readonly help: boolean;
  readonly output?: string;
}

/**
 * Gère les commandes et les arguments de Royal Chronicle.
 */
export class Cli {
  private readonly extractCommand = new ExtractCommand();

  private readonly detectCommand = new DetectCommand();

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
   * Analyse les arguments communs aux commandes.
   *
   * @param args - Les arguments à analyser.
   * @returns Les arguments et options normalisés.
   */
  private parseCommandArguments(
    args: readonly string[],
  ): ParsedCommandArguments {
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

    return {
      positionals,
      pretty: values.pretty ?? false,
      help: values.help ?? false,
      ...(values.output === undefined ? {} : { output: values.output }),
    };
  }

  /**
   * Analyse et exécute la commande d'extraction.
   *
   * @param args - Les arguments de la commande.
   * @returns Le code de sortie.
   */
  private async runExtract(args: readonly string[]): Promise<number> {
    const parsed = this.parseCommandArguments(args);

    if (parsed.help) {
      this.printExtractHelp();

      return 0;
    }

    const saveDirectory = parsed.positionals[0];

    if (parsed.positionals.length !== 1 || saveDirectory === undefined) {
      throw new Error("Expected exactly one save directory");
    }

    const options: ExtractCommandOptions = {
      saveDirectory,
      pretty: parsed.pretty,
      ...(parsed.output === undefined ? {} : { output: parsed.output }),
    };

    const result = await this.extractCommand.execute(options);

    if (result.length > 0) {
      this.streams.stdout(result);
    }

    return 0;
  }

  /**
   * Analyse et exécute la commande de détection.
   *
   * @param args - Les arguments de la commande.
   * @returns Le code de sortie.
   */
  private async runDetect(args: readonly string[]): Promise<number> {
    const parsed = this.parseCommandArguments(args);

    if (parsed.help) {
      this.printDetectHelp();

      return 0;
    }

    const before = parsed.positionals[0];
    const after = parsed.positionals[1];

    if (
      parsed.positionals.length !== 2 ||
      before === undefined ||
      after === undefined
    ) {
      throw new Error("Expected exactly two snapshot files");
    }

    const options: DetectCommandOptions = {
      before,
      after,
      pretty: parsed.pretty,
      ...(parsed.output === undefined ? {} : { output: parsed.output }),
    };

    const result = await this.detectCommand.execute(options);

    if (result.length > 0) {
      this.streams.stdout(result);
    }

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

  /**
   * Affiche l'aide de la commande de détection.
   */
  private printDetectHelp(): void {
    this.streams.stdout(
      [
        "Detect events between two campaign snapshots",
        "",
        "Usage:",
        "  royal-chronicle detect <before> <after> [options]",
        "",
        "Arguments:",
        "  before    Initial campaign snapshot",
        "  after     Final campaign snapshot",
        "",
        "Options:",
        "  -o, --output <file>    Write the events to a new file",
        "      --pretty           Format the JSON output",
        "  -h, --help             Display help",
        "",
        "Snapshots must be provided in chronological order.",
        "Without --output, the events are written to stdout.",
        "Existing output files are never overwritten.",
        "",
      ].join("\n"),
    );
  }
}
