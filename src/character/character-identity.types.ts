/**
 * Représente les composants de l'identité persistante
 * d'un personnage Kenshi.
 *
 * @remarks
 * Ces composants sont stockés dans les records
 * d'état de type 36.
 *
 * Leur signification individuelle reste partiellement
 * inconnue.
 */
export interface CharacterHandle {
  /** Valeur de la propriété handleCS. */
  cs: number;

  /** Valeur de la propriété handleS. */
  s: number;

  /** Valeur de la propriété handleC. */
  c: number;

  /** Valeur de la propriété handleI. */
  i: number;

  /** Valeur de la propriété handleTYPE. */
  type: number;
}

/**
 * Représente l'identité persistante d'un personnage.
 *
 * Cette identité permet de comparer un personnage entre
 * plusieurs sauvegardes d'une même campagne.
 */
export interface PersistentCharacterIdentity {
  /** Identifiant composite du personnage. */
  readonly key: string;

  /** Composants d'origine de l'identifiant. */
  readonly handle: Readonly<CharacterHandle>;
}
