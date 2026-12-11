/**
 * Représente un vecteur à trois composantes dans un espace 3D.
 */
export interface KenshiVector3 {
  x: number;
  y: number;
  z: number;
}

/**
 * Représente un quaternion, utilisé pour les rotations dans un espace 3D.
 */
export interface KenshiQuaternion{
  x: number;
  y: number;
  z: number;
  w: number;
}

/**
 * Représente une référence vers une autre donnée Kenshi.
 *
 * La signification des trois métadonnées reste inconnue.
 */
export interface KenshiDataReference {
  sid: string;
  metadata1: number;
  metadata2: number;
  metadata3: number;
}

/**
 * Représente une référence vers une donnée Kenshi,
 * accompagnée de sa position, de sa rotation et de ses références enfants.
 */
export interface KenshiReference {
  /** Clé de la référence. */
  key: string;

  /** Identifiant textuel de la donnée référencée. */
  sid: string;

  /** Position dans l'espace 3D. */
  position: KenshiVector3;

  /** Rotation dans l'espace 3D. */
  rotation: KenshiQuaternion;

  /** Identifiants textuels des références enfants. */
  children: string[];
}


/**
 * Représente un record issu d'une sauvegarde Kenshi.
 *
 * Contient les informations d'identification, les propriétés
 * typées et les différentes références associées au record.
 */
export interface KenshiRecord {
  /** Préfixe du record dont la signification reste inconnue. */
  prefix: number;

  /** Identifiant numérique du type de record. */
  type: number;

  /** Identifiant numérique du record, non garanti entre deux sauvegardes. */
  id: number;

  /** Nom du record. */
  name: string;

  /** Identifiant textuel du record. */
  sid: string;

  /** Valeur dont la signification reste inconnue. */
  unknown: number;

  /** Collection des propriétés booléennes. */
  boolProperties: Map<string, boolean>;

  /** Collection des propriétés numériques à virgule flottante. */
  floatProperties: Map<string, number>;

  /** Collection des propriétés numériques entières. */
  intProperties: Map<string, number>;

  /** Collection des propriétés vectorielles à trois composantes. */
  vectorProperties: Map<string, KenshiVector3>;

  /** Collection des propriétés représentant des quaternions. */
  quaternionProperties: Map<string, KenshiQuaternion>;

  /** Collection des propriétés textuelles. */
  stringProperties: Map<string, string>;

  /** Collection des références vers des fichiers. */
  fileReferences: Map<string, string>;

  /** Collection des références vers d'autres données Kenshi. */
  dataReferences: Map<string, KenshiDataReference[]>;

  /** Liste des références finales associées au record. */
  references: KenshiReference[];
}
