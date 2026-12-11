import type { KenshiRecord } from "../kenshi/kenshi-record.types.js";

import type {
  CharacterHandle,
  PersistentCharacterIdentity,
} from "./character-identity.types.js";

/**
 * Construit et compare les identités persistantes
 * des personnages Kenshi.
 *
 * @remarks
 * Les composants de l'identité sont stockés dans les
 * records d'état de type 36.
 *
 * Leur stabilité a été observée entre plusieurs
 * sauvegardes d'une même campagne.
 */
export class CharacterIdentity {
  /** Type de record représentant l'état du personnage. */
  private static readonly CHARACTER_STATE_RECORD_TYPE = 36;

  /** Valeur maximale d'un entier non signé sur 32 bits. */
  private static readonly MAX_UINT32 = 0xffffffff;

  /**
   * Extrait l'identité persistante d'un personnage
   * depuis son record d'état.
   *
   * @param record - Le record d'état Kenshi à analyser.
   * @returns L'identité persistante du personnage.
   * @throws Error Si le type du record est incompatible
   * ou si un composant du handle est absent ou invalide.
   */
  public extract(record: KenshiRecord): PersistentCharacterIdentity {
    if (record.type !== CharacterIdentity.CHARACTER_STATE_RECORD_TYPE) {
      throw new Error(`Invalid character state record type: ${record.type}`);
    }

    const handle: CharacterHandle = {
      cs: this.readHandleProperty(record, "handleCS"),
      s: this.readHandleProperty(record, "handleS"),
      c: this.readHandleProperty(record, "handleC"),
      i: this.readHandleProperty(record, "handleI"),
      type: this.readHandleProperty(record, "handleTYPE"),
    };

    return this.create(handle);
  }

  /**
   * Construit une identité persistante à partir
   * des composants d'un handle.
   *
   * @param handle - Les composants de l'identité.
   * @returns L'identité persistante construite.
   * @throws Error Si un composant est invalide.
   */
  public create(handle: CharacterHandle): PersistentCharacterIdentity {
    this.validateComponent("handleCS", handle.cs);
    this.validateComponent("handleS", handle.s);
    this.validateComponent("handleC", handle.c);
    this.validateComponent("handleI", handle.i);
    this.validateComponent("handleTYPE", handle.type);

    const normalizedHandle = Object.freeze({
      cs: handle.cs,
      s: handle.s,
      c: handle.c,
      i: handle.i,
      type: handle.type,
    });

    const key = [
      normalizedHandle.cs,
      normalizedHandle.s,
      normalizedHandle.c,
      normalizedHandle.i,
      normalizedHandle.type,
    ].join(":");

    return Object.freeze({
      key,
      handle: normalizedHandle,
    });
  }

  /**
   * Compare deux identités persistantes.
   *
   * @param first - La première identité.
   * @param second - La seconde identité.
   * @returns Vrai si les deux identités correspondent.
   */
  public equals(
    first: PersistentCharacterIdentity,
    second: PersistentCharacterIdentity,
  ): boolean {
    return first.key === second.key;
  }

  /**
   * Lit une propriété nécessaire à l'identification
   * persistante d'un personnage.
   *
   * @param record - Le record d'état contenant la propriété.
   * @param key - Le nom exact de la propriété.
   * @returns La valeur numérique de la propriété.
   * @throws Error Si la propriété est absente.
   */
  private readHandleProperty(record: KenshiRecord, key: string): number {
    const value = record.intProperties.get(key);

    if (value === undefined) {
      throw new Error(`Missing character handle property: ${key}`);
    }

    return value;
  }

  /**
   * Vérifie qu'un composant du handle correspond
   * à un entier non signé sur 32 bits.
   *
   * @param key - Le nom du composant.
   * @param value - La valeur à vérifier.
   * @throws Error Si la valeur est invalide.
   */
  private validateComponent(key: string, value: number): void {
    if (
      !Number.isInteger(value) ||
      value < 0 ||
      value > CharacterIdentity.MAX_UINT32
    ) {
      throw new Error(`Invalid character handle property: ${key}=${value}`);
    }
  }
}
