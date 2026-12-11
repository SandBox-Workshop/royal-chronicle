import type { PersistentCharacterIdentity } from "../character/character-identity.types.js";

/**
 * Représente la date et l'heure internes de la campagne.
 */
export interface CampaignTime {
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
}

/**
 * Représente les informations générales de la faction
 * contrôlée par le joueur.
 */
export interface CampaignFaction {
  readonly id: string;
  readonly name: string;
  readonly area: string;
  readonly money: number;
  readonly memberCount: number;
  readonly squadCount: number;
}

/**
 * Représente un personnage appartenant à la faction du joueur.
 */
export interface CampaignCharacter {
  readonly identity: PersistentCharacterIdentity;
  readonly name: string;
}

/**
 * Représente une escouade identifiée dans la sauvegarde.
 */
export interface CampaignSquadDescriptor {
  readonly id: string;
  readonly name: string;
  readonly sourceFile: string;
}

/**
 * Représente une escouade et les personnages qui la composent.
 */
export interface CampaignSquad extends CampaignSquadDescriptor {
  readonly characters: readonly CampaignCharacter[];
}

/**
 * Représente l'état de la campagne à un instant donné.
 *
 * @remarks
 * Cette structure est indépendante du format binaire
 * des sauvegardes Kenshi et peut être sérialisée en JSON.
 */
export interface CampaignSnapshot {
  readonly schemaVersion: 1;
  readonly time: CampaignTime;
  readonly faction: CampaignFaction;
  readonly squads: readonly CampaignSquad[];
}
