/**
 * Représente un personnage concerné par un événement.
 */
export interface EventCharacter {
  readonly characterId: string;
  readonly characterName: string;
}

/**
 * Représente une escouade concernée par un événement.
 */
export interface EventSquad {
  readonly squadId: string;
  readonly squadName: string;
}

/**
 * Représente une modification entre deux états.
 *
 * @typeParam T - Type de la valeur modifiée.
 */
export interface ValueChange<T> {
  readonly before: T;
  readonly after: T;
}

/**
 * Structure générique d'un événement de campagne.
 *
 * @typeParam TType - Identifiant du type d'événement.
 * @typeParam TData - Données associées à l'événement.
 */
export interface BaseCampaignEvent<TType extends string, TData> {
  readonly type: TType;
  readonly data: Readonly<TData>;
}

/**
 * Apparition d'un personnage dans la faction du joueur.
 *
 * Cet événement ne permet pas de déterminer les circonstances
 * exactes de son arrivée.
 */
export type CharacterAddedEvent = BaseCampaignEvent<
  "CHARACTER_ADDED",
  EventCharacter & EventSquad
>;

/**
 * Disparition d'un personnage de la faction du joueur.
 *
 * Cet événement ne signifie pas nécessairement que le
 * personnage est mort.
 */
export type CharacterRemovedEvent = BaseCampaignEvent<
  "CHARACTER_REMOVED",
  EventCharacter & EventSquad
>;

/**
 * Modification du nom d'un personnage.
 */
export type CharacterRenamedEvent = BaseCampaignEvent<
  "CHARACTER_RENAMED",
  {
    readonly characterId: string;
    readonly name: ValueChange<string>;
  }
>;

/**
 * Transfert d'un personnage entre deux escouades.
 */
export type CharacterTransferredEvent = BaseCampaignEvent<
  "CHARACTER_TRANSFERRED",
  EventCharacter & {
    readonly squad: ValueChange<EventSquad>;
  }
>;

/**
 * Apparition d'une nouvelle escouade.
 */
export type SquadCreatedEvent = BaseCampaignEvent<"SQUAD_CREATED", EventSquad>;

/**
 * Disparition d'une escouade.
 */
export type SquadRemovedEvent = BaseCampaignEvent<"SQUAD_REMOVED", EventSquad>;

/**
 * Modification du nom d'une escouade.
 *
 * La détection de cet événement nécessite un identifiant
 * d'escouade stable entre les sauvegardes.
 */
export type SquadRenamedEvent = BaseCampaignEvent<
  "SQUAD_RENAMED",
  {
    readonly squadId: string;
    readonly name: ValueChange<string>;
  }
>;

/**
 * Représente une variation du solde de la faction.
 *
 * La différence correspond au solde final moins le solde initial.
 */
export interface MoneyChange extends ValueChange<number> {
  readonly difference: number;
}

/**
 * Augmentation du solde de la faction.
 */
export type MoneyIncreasedEvent = BaseCampaignEvent<
  "MONEY_INCREASED",
  MoneyChange
>;

/**
 * Diminution du solde de la faction.
 */
export type MoneyDecreasedEvent = BaseCampaignEvent<
  "MONEY_DECREASED",
  MoneyChange
>;

/**
 * Modification de la zone enregistrée dans la sauvegarde.
 */
export type AreaChangedEvent = BaseCampaignEvent<
  "AREA_CHANGED",
  ValueChange<string>
>;

/**
 * Modification du nom de la faction du joueur.
 */
export type FactionRenamedEvent = BaseCampaignEvent<
  "FACTION_RENAMED",
  {
    readonly factionId: string;
    readonly name: ValueChange<string>;
  }
>;

/**
 * Ensemble des événements de campagne pris en charge
 * par le modèle de détection.
 */
export type CampaignEvent =
  | CharacterAddedEvent
  | CharacterRemovedEvent
  | CharacterRenamedEvent
  | CharacterTransferredEvent
  | SquadCreatedEvent
  | SquadRemovedEvent
  | SquadRenamedEvent
  | MoneyIncreasedEvent
  | MoneyDecreasedEvent
  | AreaChangedEvent
  | FactionRenamedEvent;

/**
 * Ensemble des identifiants de types d'événements.
 *
 * Les identifiants sont automatiquement dérivés de
 * l'union des événements afin d'éviter leur duplication.
 */
export type CampaignEventType = CampaignEvent["type"];
