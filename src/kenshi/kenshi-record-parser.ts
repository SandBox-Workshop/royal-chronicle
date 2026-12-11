import type { BinaryReader } from "../binary/binary-reader.js";

import type {
  KenshiVector3,
  KenshiQuaternion,
  KenshiDataReference,
  KenshiReference,
  KenshiRecord,
} from "./kenshi-record.types.js";

/**
 * Analyse les records binaires issus des sauvegardes Kenshi.
 *
 * Convertit les données binaires en structures TypeScript exploitables
 * tout en respectant l'ordre des champs du format de sauvegarde.
 */
export class KenshiRecordParser {
  /** Lecteur binaire utilisé pour analyser les données. */
  private readonly reader: BinaryReader;

  /**
   * Initialise le parser de records Kenshi.
   *
   * @param reader - Le lecteur binaire contenant les données à analyser.
   */
  constructor(reader: BinaryReader) {
    this.reader = reader;
  }

  /**
   * Analyse un record complet à partir de la position actuelle du lecteur.
   *
   * @remarks
   * Les champs sont lus dans leur ordre d'apparition dans le format
   * binaire des sauvegardes Kenshi.
   *
   * @returns Le record Kenshi analysé.
   * @throws {@link RangeError} Si les données binaires sont tronquées.
   */
  public parseRecord(): KenshiRecord {
    return {
      prefix: this.reader.readUInt32(),
      type: this.reader.readUInt32(),
      id: this.reader.readUInt32(),
      name: this.reader.readString(),
      sid: this.reader.readString(),
      unknown: this.reader.readUInt32(),

      boolProperties: this.readProperties(() => this.reader.readUInt8() !== 0),

      floatProperties: this.readProperties(() => this.reader.readFloat32()),

      intProperties: this.readProperties(() => this.reader.readUInt32()),

      vectorProperties: this.readProperties(() => this.readVector3()),

      quaternionProperties: this.readProperties(() => this.readQuaternion()),

      stringProperties: this.readProperties(() => this.reader.readString()),

      fileReferences: this.readProperties(() => this.reader.readString()),

      dataReferences: this.readDataReferences(),
      references: this.readReferences(),
    };
  }

  /**
   * Lit un vecteur composé de trois nombres flottants sur 32 bits.
   *
   * @returns Le vecteur contenant les composantes X, Y et Z.
   */
  private readVector3(): KenshiVector3 {
    return {
      x: this.reader.readFloat32(),
      y: this.reader.readFloat32(),
      z: this.reader.readFloat32(),
    };
  }

  /**
   * Lit un quaternion composé de quatre nombres flottants sur 32 bits.
   *
   * @returns Le quaternion contenant les composantes X, Y, Z et W.
   */
  private readQuaternion(): KenshiQuaternion {
    return {
      x: this.reader.readFloat32(),
      y: this.reader.readFloat32(),
      z: this.reader.readFloat32(),
      w: this.reader.readFloat32(),
    };
  }

  /**
   * Lit une collection de propriétés nommées.
   *
   * La collection commence par un entier non signé sur 32 bits
   * indiquant le nombre de propriétés à lire.
   *
   * Chaque propriété contient une clé textuelle suivie de sa valeur.
   *
   * @typeParam T - Le type des valeurs de la collection.
   * @param readValue - La fonction utilisée pour lire chaque valeur.
   * @returns La collection des propriétés analysées.
   */
  private readProperties<T>(readValue: () => T): Map<string, T> {
    const count = this.reader.readUInt32();
    const properties = new Map<string, T>();

    for (let index = 0; index < count; index++) {
      const key = this.reader.readString();
      const value = readValue();

      properties.set(key, value);
    }

    return properties;
  }

  /**
   * Lit les références vers d'autres données Kenshi.
   *
   * Chaque groupe contient une clé et une liste de références.
   * Chaque référence contient un SID et trois métadonnées numériques
   * dont la signification reste inconnue.
   *
   * @returns Les références regroupées par clé.
   */
  private readDataReferences(): Map<string, KenshiDataReference[]> {
    const count = this.reader.readUInt32();
    const dataReferences = new Map<string, KenshiDataReference[]>();

    for (let index = 0; index < count; index++) {
      const key = this.reader.readString();
      const referenceCount = this.reader.readUInt32();

      const references: KenshiDataReference[] = [];

      for (
        let referenceIndex = 0;
        referenceIndex < referenceCount;
        referenceIndex++
      ) {
        references.push({
          sid: this.reader.readString(),
          metadata1: this.reader.readUInt32(),
          metadata2: this.reader.readUInt32(),
          metadata3: this.reader.readUInt32(),
        });
      }

      dataReferences.set(key, references);
    }

    return dataReferences;
  }

  /**
   * Lit les références finales associées à un record.
   *
   * Chaque référence contient une clé, un SID, une position,
   * une rotation et une liste de références enfants.
   *
   * @returns La liste des références analysées dans leur ordre d'origine.
   */
  private readReferences(): KenshiReference[] {
    const count = this.reader.readUInt32();
    const references: KenshiReference[] = [];

    for (let index = 0; index < count; index++) {
      const key = this.reader.readString();
      const sid = this.reader.readString();
      const position = this.readVector3();
      const rotation = this.readQuaternion();

      const childCount = this.reader.readUInt32();
      const children: string[] = [];

      for (let childIndex = 0; childIndex < childCount; childIndex++) {
        children.push(this.reader.readString());
      }

      references.push({
        key,
        sid,
        position,
        rotation,
        children,
      });
    }

    return references;
  }
}
