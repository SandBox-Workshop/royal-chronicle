import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";

import { CampaignSnapshotLoader } from "../../campaign/campaign-snapshot-loader.js";
import { EventDetector } from "../../detection/event-detector.js";

/**
 * Représente les options de la commande de détection.
 */
export interface DetectCommandOptions {
  readonly before: string;
  readonly after: string;
  readonly output?: string;
  readonly pretty: boolean;
}

/**
 * Exécute la détection des événements entre deux snapshots.
 */
export class DetectCommand {
  private readonly loader = new CampaignSnapshotLoader();

  private readonly detector = new EventDetector();

  /**
   * Charge deux snapshots, détecte leurs différences
   * et sérialise les événements obtenus.
   *
   * @param options - Les options de la commande.
   * @returns Le JSON généré si aucun fichier de sortie
   * n'est spécifié, sinon une chaîne vide.
   */
  public async execute(options: DetectCommandOptions): Promise<string> {
    if (options.output !== undefined && options.output.trim().length === 0) {
      throw new Error("Output path cannot be empty");
    }

    const before = await this.loader.load(options.before);
    const after = await this.loader.load(options.after);

    const result = this.detector.detect(before, after);

    const json =
      JSON.stringify(result, null, options.pretty ? 2 : undefined) + "\n";

    if (options.output === undefined) {
      return json;
    }

    await writeFile(resolve(options.output), json, {
      encoding: "utf8",
      flag: "wx",
    });

    return "";
  }
}
