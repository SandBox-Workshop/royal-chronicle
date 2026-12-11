import type { Buffer } from "node:buffer";

import { BinaryReader } from "../binary/binary-reader.js";
import { KenshiRecordParser } from "./kenshi-record-parser.js";

import type {
  KenshiPlatoon,
  KenshiPlatoonHeader,
} from "./kenshi-platoon.types.js";

import type { KenshiRecord } from "./kenshi-record.types.js";

/**
 * Analyse le contenu binaire d'un fichier platoon Kenshi.
 *
 * Prend en charge la version 15 du format de sauvegarde.
 */
export class KenshiPlatoonParser {
  /** Version du format actuellement prise en charge. */
  private static readonly SUPPORTED_VERSION = 15;

  /**
   * Analyse un fichier platoon complet.
   *
   * @param buffer - Le contenu binaire du fichier.
   * @returns Le platoon analysé.
   * @throws Error Si la version du format n'est pas prise en charge
   * ou si des données résiduelles sont présentes.
   * @throws {@link RangeError} Si les données sont tronquées.
   */
  public parse(buffer: Buffer): KenshiPlatoon {
    const reader = new BinaryReader(buffer);
    const header = this.readHeader(reader);

    if (header.version !== KenshiPlatoonParser.SUPPORTED_VERSION) {
      throw new Error(`Unsupported platoon version: ${header.version}`);
    }

    const recordParser = new KenshiRecordParser(reader);
    const records: KenshiRecord[] = [];

    for (let index = 0; index < header.recordCount; index++) {
      records.push(recordParser.parseRecord());
    }

    if (!reader.isEOF()) {
      throw new Error(
        `Unexpected trailing data: ${reader.getRemaining()} bytes`,
      );
    }

    return {
      header,
      records,
    };
  }

  /**
   * Lit l'en-tête binaire du fichier platoon.
   *
   * L'en-tête est composé de trois entiers non signés
   * sur 32 bits au format Little Endian.
   *
   * @param reader - Le lecteur binaire positionné au début du fichier.
   * @returns L'en-tête analysé.
   */
  private readHeader(reader: BinaryReader): KenshiPlatoonHeader {
    return {
      version: reader.readUInt32(),
      idCounter: reader.readUInt32(),
      recordCount: reader.readUInt32(),
    };
  }
}
