import { readFile, realpath } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";

import { KenshiQuickSaveParser } from "../kenshi/kenshi-quick-save-parser.js";
import { KenshiPlatoonParser } from "../kenshi/kenshi-platoon-parser.js";
import { CampaignSnapshotBuilder } from "../campaign/campaign-snapshot-builder.js";

import type { KenshiPlatoon } from "../kenshi/kenshi-platoon.types.js";

import type { CampaignSnapshot } from "../campaign/campaign-snapshot.types.js";

/**
 * Orchestre l'extraction complète d'une sauvegarde Kenshi.
 *
 * @remarks
 * Les fichiers de sauvegarde sont exclusivement ouverts
 * en lecture. Aucun fichier du jeu n'est modifié.
 */
export class CampaignExtractor {
  private readonly quickSaveParser = new KenshiQuickSaveParser();
  private readonly platoonParser = new KenshiPlatoonParser();
  private readonly snapshotBuilder = new CampaignSnapshotBuilder();

  /**
   * Extrait un snapshot à partir d'un répertoire de sauvegarde.
   *
   * @param saveDirectory - Le chemin du répertoire de sauvegarde.
   * @returns Le snapshot complet de la campagne.
   * @throws Error Si la sauvegarde est inaccessible,
   * invalide ou incomplète.
   */
  public async extract(saveDirectory: string): Promise<CampaignSnapshot> {
    if (saveDirectory.trim().length === 0) {
      throw new Error("Save directory cannot be empty");
    }

    const root = await realpath(resolve(saveDirectory));

    const quickSavePath = await this.resolveSaveFile(root, "quick.save");

    const quickSaveBuffer = await readFile(quickSavePath);

    const quickSave = this.quickSaveParser.parse(quickSaveBuffer);

    const descriptors = this.snapshotBuilder.resolvePlayerSquads(quickSave);

    const platoons = new Map<string, KenshiPlatoon>();

    for (const descriptor of descriptors) {
      const filePath = await this.resolveSaveFile(root, descriptor.sourceFile);

      const buffer = await readFile(filePath);

      platoons.set(descriptor.sourceFile, this.platoonParser.parse(buffer));
    }

    return this.snapshotBuilder.build(quickSave, platoons);
  }

  /**
   * Résout un fichier appartenant au répertoire de sauvegarde.
   *
   * @remarks
   * Les chemins absolus, les traversées de répertoires
   * et les liens pointant en dehors de la sauvegarde
   * sont rejetés.
   *
   * @param root - Le chemin canonique de la sauvegarde.
   * @param sourceFile - Le chemin relatif du fichier.
   * @returns Le chemin canonique du fichier.
   */
  private async resolveSaveFile(
    root: string,
    sourceFile: string,
  ): Promise<string> {
    if (sourceFile.trim().length === 0 || isAbsolute(sourceFile)) {
      throw new Error(`Invalid save file path: ${sourceFile}`);
    }

    const candidate = resolve(root, sourceFile);

    this.ensureInsideDirectory(root, candidate);

    const canonicalPath = await realpath(candidate);

    this.ensureInsideDirectory(root, canonicalPath);

    return canonicalPath;
  }

  /**
   * Vérifie qu'un chemin reste dans le répertoire autorisé.
   *
   * @param root - Le répertoire autorisé.
   * @param target - Le chemin à vérifier.
   * @throws Error Si le chemin sort du répertoire.
   */
  private ensureInsideDirectory(root: string, target: string): void {
    const relativePath = relative(root, target);

    if (
      relativePath.length === 0 ||
      relativePath === ".." ||
      relativePath.startsWith(`..${sep}`) ||
      isAbsolute(relativePath)
    ) {
      throw new Error(`Save file outside save directory: ${target}`);
    }
  }
}
