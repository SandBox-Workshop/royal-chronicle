import { writeFile, realpath } from "node:fs/promises";
import {
  dirname,
  basename,
  isAbsolute,
  relative,
  resolve,
  sep,
} from "node:path";

import { CampaignExtractor } from "../../extraction/campaign-extractor.js";

/**
 * Représente les options de la commande d'extraction.
 */
export interface ExtractCommandOptions {
  readonly saveDirectory: string;
  readonly output?: string;
  readonly pretty: boolean;
}

/**
 * Exécute la commande d'extraction d'une campagne.
 */
export class ExtractCommand {
  private readonly extractor = new CampaignExtractor();

  /**
   * Extrait et sérialise un snapshot de campagne.
   *
   * @param options - Les options de la commande.
   * @returns Le JSON généré si aucun fichier de sortie
   * n'est spécifié, sinon une chaîne vide.
   */
  public async execute(options: ExtractCommandOptions): Promise<string> {
    const outputPath =
      options.output === undefined
        ? undefined
        : await this.resolveOutputPath(options.saveDirectory, options.output);

    const snapshot = await this.extractor.extract(options.saveDirectory);

    const json =
      JSON.stringify(snapshot, null, options.pretty ? 2 : undefined) + "\n";

    if (outputPath === undefined) {
      return json;
    }

    await writeFile(outputPath, json, {
      encoding: "utf8",
      flag: "wx",
    });

    return "";
  }

  /**
   * Résout et valide le chemin du fichier de sortie.
   *
   * @remarks
   * La création de fichiers dans le répertoire de sauvegarde
   * est interdite afin de préserver son intégrité.
   *
   * @param saveDirectory - Le répertoire de sauvegarde.
   * @param output - Le chemin de sortie demandé.
   * @returns Le chemin de sortie validé.
   */
  private async resolveOutputPath(
    saveDirectory: string,
    output: string,
  ): Promise<string> {
    if (output.trim().length === 0) {
      throw new Error("Output path cannot be empty");
    }

    const root = await realpath(resolve(saveDirectory));
    const requestedPath = resolve(output);

    const parent = await realpath(dirname(requestedPath));

    const outputPath = resolve(parent, basename(requestedPath));

    const relativePath = relative(root, outputPath);

    const outsideSaveDirectory =
      relativePath === ".." ||
      relativePath.startsWith(`..${sep}`) ||
      isAbsolute(relativePath);

    if (!outsideSaveDirectory) {
      throw new Error("Output file cannot be inside the save directory");
    }

    return outputPath;
  }
}
