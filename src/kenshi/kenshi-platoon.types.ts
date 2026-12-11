import type { KenshiRecord } from "./kenshi-record.types.js";

/**
 * Représente l'en-tête d'un fichier platoon Kenshi.
 */
export interface KenshiPlatoonHeader {
  /** Version du format binaire. */
  version: number;

  /** Compteur dont la signification exacte reste à confirmer. */
  idCounter: number;

  /** Nombre de records contenus dans le fichier. */
  recordCount: number;
}

/**
 * Représente le contenu analysé d'un fichier platoon Kenshi.
 */
export interface KenshiPlatoon {
  /** En-tête du fichier. */
  header: KenshiPlatoonHeader;

  /** Liste des records dans leur ordre d'origine. */
  records: KenshiRecord[];
}
