import type { Buffer } from "node:buffer";

import { BinaryReader } from "../binary/binary-reader.js";
import { KenshiRecordParser } from "./kenshi-record-parser.js";

import type { KenshiRecord } from "./kenshi-record.types.js";

import type {
  KenshiQuickSave,
  KenshiQuickSaveHeader,
  KenshiQuickSaveTail,
} from "./kenshi-quick-save.types.js";

/**
 * Analyse le contenu binaire d'un fichier quick.save Kenshi.
 *
 * Prend en charge la version 15 du format de sauvegarde.
 */
export class KenshiQuickSaveParser {
  /** Version du format actuellement prise en charge. */
  private static readonly SUPPORTED_VERSION = 15;

  /**
   * Analyse un fichier quick.save complet.
   *
   * @param buffer - Le contenu binaire du fichier.
   * @returns La sauvegarde analysée.
   * @throws Error Si la version du format n'est pas prise en charge
   * ou si des données résiduelles sont présentes.
   * @throws {@link RangeError} Si les données sont tronquées.
   */
  public parse(buffer: Buffer): KenshiQuickSave {
    const reader = new BinaryReader(buffer);
    const header = this.readHeader(reader);

    if (header.version !== KenshiQuickSaveParser.SUPPORTED_VERSION) {
      throw new Error(`Unsupported quick save version: ${header.version}`);
    }

    const records = this.readRecords(reader, header.recordCount);

    const tail = this.readTail(reader);

    if (!reader.isEOF()) {
      throw new Error(
        `Unexpected trailing data: ${reader.getRemaining()} bytes`,
      );
    }

    return {
      header,
      records,
      tail,
    };
  }

  /**
   * Lit l'en-tête binaire du fichier quick.save.
   *
   * @param reader - Le lecteur positionné au début du fichier.
   * @returns L'en-tête analysé.
   */
  private readHeader(reader: BinaryReader): KenshiQuickSaveHeader {
    return {
      version: reader.readUInt32(),
      idCounter: reader.readUInt32(),
      recordCount: reader.readUInt32(),
    };
  }

  /**
   * Lit les records contenus dans la sauvegarde.
   *
   * @param reader - Le lecteur positionné après l'en-tête.
   * @param count - Le nombre de records à analyser.
   * @returns Les records dans leur ordre d'origine.
   */
  private readRecords(reader: BinaryReader, count: number): KenshiRecord[] {
    const parser = new KenshiRecordParser(reader);
    const records: KenshiRecord[] = [];

    for (let index = 0; index < count; index++) {
      records.push(parser.parseRecord());
    }

    return records;
  }

  /**
   * Lit les quatre sections supplémentaires présentes
   * après les records.
   *
   * @param reader - Le lecteur positionné après le dernier record.
   * @returns Les sections supplémentaires analysées.
   */
  private readTail(reader: BinaryReader): KenshiQuickSaveTail {
    return {
      section1: this.readTailSection(reader),
      section2: this.readTailSection(reader),
      section3: this.readTailSection(reader),
      section4: this.readTailSection(reader),
    };
  }

  /**
   * Lit une section composée d'entiers non signés sur 32 bits.
   *
   * Chaque section commence par un compteur indiquant
   * le nombre de valeurs à lire.
   *
   * @param reader - Le lecteur positionné au début de la section.
   * @returns Les valeurs dans leur ordre d'origine.
   * @throws {@link RangeError} Si la section est tronquée.
   */
  private readTailSection(reader: BinaryReader): number[] {
    const count = reader.readUInt32();

    if (count > Math.floor(reader.getRemaining() / 4)) {
      throw new RangeError(
        `Truncated tail section: count=${count}, ` +
          `remaining=${reader.getRemaining()}`,
      );
    }

    const values: number[] = [];

    for (let index = 0; index < count; index++) {
      values.push(reader.readUInt32());
    }

    return values;
  }
}
