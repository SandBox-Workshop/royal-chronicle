import type { Buffer } from "node:buffer";

/**
 * Lecteur séquentiel de données binaires avec contrôle des limites.
 *
 * Prend en charge les valeurs numériques au format Little Endian
 * ainsi que les chaînes UTF-8 préfixées par leur longueur.
 *
 * Le lecteur maintient un curseur interne qui avance après chaque lecture.
 * Il ne modifie pas le contenu du buffer.
 */
export class BinaryReader {
  /** Buffer contenant les données binaires à lire. */
  private readonly buffer: Buffer;

  /** Position actuelle du curseur de lecture, exprimée en octets. */
  private offset: number;

  /**
   * Initialise un lecteur binaire au début du buffer.
   *
   * @param buffer - Les données binaires à lire.
   */
  constructor(buffer: Buffer) {
    this.buffer = buffer;
    this.offset = 0;
  }

  /**
   * Lit un entier non signé sur 8 bits.
   *
   * Avance le curseur d'un octet.
   *
   * @returns Un entier compris entre 0 et 255.
   * @throws {@link RangeError} Si le nombre d'octets restants est insuffisant.
   */
  public readUInt8(): number {
    this.ensureAvailable(1);

    const value = this.buffer.readUInt8(this.offset);
    this.offset += 1;

    return value;
  }

  /**
   * Lit un entier non signé sur 32 bits au format Little Endian.
   *
   * Avance le curseur de quatre octets.
   *
   * @returns La valeur entière non signée.
   * @throws {@link RangeError} Si le nombre d'octets restants est insuffisant.
   */
  public readUInt32(): number {
    this.ensureAvailable(4);

    const value = this.buffer.readUInt32LE(this.offset);
    this.offset += 4;

    return value;
  }

  /**
   * Lit un nombre à virgule flottante sur 32 bits au format Little Endian.
   *
   * Avance le curseur de quatre octets.
   *
   * @returns La valeur flottante en simple précision selon la norme IEEE 754.
   * @throws {@link RangeError} Si le nombre d'octets restants est insuffisant.
   */
  public readFloat32(): number {
    this.ensureAvailable(4);

    const value = this.buffer.readFloatLE(this.offset);
    this.offset += 4;

    return value;
  }

  /**
   * Lit une chaîne de caractères UTF-8 préfixée par sa longueur.
   *
   * La représentation binaire contient un entier non signé sur 32 bits
   * au format Little Endian, suivi du contenu encodé en UTF-8.
   *
   * @remarks
   * La longueur représente un nombre d'octets et non de caractères.
   * Si le contenu de la chaîne est tronqué, le curseur reste positionné
   * après les quatre octets du préfixe de longueur.
   *
   * @returns La chaîne décodée, ou une chaîne vide si sa longueur est nulle.
   * @throws {@link RangeError} Si le préfixe ou le contenu est tronqué.
   */
  public readString(): string {
    const length = this.readUInt32();

    this.ensureAvailable(length);

    const value = this.buffer.toString(
      "utf8",
      this.offset,
      this.offset + length,
    );

    this.offset += length;

    return value;
  }

  /**
   * Avance le curseur sans lire les données correspondantes.
   *
   * @param length - Le nombre d'octets à ignorer.
   * @throws {@link RangeError} Si la longueur est invalide
   * ou dépasse le nombre d'octets restants.
   */
  public skip(length: number): void {
    this.ensureAvailable(length);
    this.offset += length;
  }

  /**
   * Récupère la position actuelle du curseur de lecture.
   *
   * @returns La position en octets, à partir de zéro.
   */
  public getOffset(): number {
    return this.offset;
  }

  /**
   * Calcule le nombre d'octets restant à lire dans le buffer.
   *
   * @returns Le nombre d'octets non lus.
   */
  public getRemaining(): number {
    return this.buffer.length - this.offset;
  }

  /**
   * Vérifie si la fin du buffer a été atteinte.
   *
   * @returns `true` si aucun octet ne reste à lire, sinon `false`.
   */
  public isEOF(): boolean {
    return this.getRemaining() === 0;
  }

  /**
   * Vérifie qu'une quantité d'octets peut être lue sans dépasser
   * les limites du buffer.
   *
   * Cette méthode ne modifie pas la position du curseur.
   *
   * @param length - Le nombre d'octets nécessaires à la lecture.
   * @throws {@link RangeError} Si la longueur n'est pas un entier sûr
   * positif ou nul, ou si elle dépasse le nombre d'octets restants.
   */
  private ensureAvailable(length: number): void {
    if (!Number.isSafeInteger(length) || length < 0) {
      throw new RangeError(`Invalid read length: ${length}`);
    }

    if (length > this.getRemaining()) {
      throw new RangeError(
        `Buffer overflow: offset=${this.offset}, ` +
          `requested=${length}, remaining=${this.getRemaining()}`,
      );
    }
  }
}
