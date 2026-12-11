import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import { CampaignSnapshotValidator } from "./campaign-snapshot-validator.js";

import type { CampaignSnapshot } from "./campaign-snapshot.types.js";

/**
 * Charge les snapshots de campagne depuis des fichiers JSON.
 *
 * Les fichiers sont uniquement consultés en lecture seule.
 * Chaque snapshot est validé avant d'être retourné.
 */
export class CampaignSnapshotLoader {
  private readonly validator = new CampaignSnapshotValidator();

  /**
   * Charge et valide un fichier de snapshot.
   *
   * @param filePath - Chemin du fichier JSON.
   * @returns Snapshot de campagne validé.
   * @throws Error Si le fichier est inaccessible, invalide
   * ou incompatible avec le schéma pris en charge.
   */
  public async load(filePath: string): Promise<CampaignSnapshot> {
    if (filePath.trim().length === 0) {
      throw new Error("Snapshot file path cannot be empty");
    }

    const absolutePath = resolve(filePath);
    const content = await readFile(absolutePath, "utf8");

    const input = this.parseJson(content, absolutePath);

    return this.validator.validate(input);
  }

  /**
   * Interprète le contenu JSON d'un fichier.
   *
   * Le marqueur BOM UTF-8 est retiré lorsqu'il est présent
   * afin de prendre en charge les fichiers générés par
   * certains éditeurs de texte.
   *
   * @param content - Contenu du fichier.
   * @param filePath - Chemin du fichier analysé.
   * @returns Données JSON non validées.
   */
  private parseJson(content: string, filePath: string): unknown {
    const normalizedContent = content.startsWith("\uFEFF")
      ? content.slice(1)
      : content;

    try {
      const input: unknown = JSON.parse(normalizedContent);

      return input;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);

      throw new Error(`Invalid snapshot JSON: ${filePath}: ${message}`, {
        cause: error,
      });
    }
  }
}
