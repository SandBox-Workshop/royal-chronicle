import type { KenshiRecord } from "./kenshi-record.types.js";

/**
 * Représente l'en-tête d'un fichier quick.save Kenshi.
 */
export interface KenshiQuickSaveHeader {
  /** Version du format binaire. */
  version: number;

  /** Compteur dont la signification exacte reste à confirmer. */
  idCounter: number;

  /** Nombre de records contenus dans le fichier. */
  recordCount: number;
}

/**
 * Représente les quatre sections supplémentaires présentes
 * après les records d'un fichier quick.save.
 *
 * @remarks
 * La signification de ces sections reste inconnue.
 * Les valeurs sont conservées dans leur ordre d'origine.
 */
export interface KenshiQuickSaveTail {
  /** Première section supplémentaire. */
  section1: number[];

  /** Deuxième section supplémentaire. */
  section2: number[];

  /** Troisième section supplémentaire. */
  section3: number[];

  /** Quatrième section supplémentaire. */
  section4: number[];
}

/**
 * Représente le contenu analysé d'un fichier quick.save Kenshi.
 */
export interface KenshiQuickSave {
  /** En-tête du fichier. */
  header: KenshiQuickSaveHeader;

  /** Liste des records dans leur ordre d'origine. */
  records: KenshiRecord[];

  /** Sections supplémentaires présentes en fin de fichier. */
  tail: KenshiQuickSaveTail;
}
