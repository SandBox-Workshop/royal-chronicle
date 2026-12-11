import type {
  CampaignSnapshot,
  CampaignCharacter,
  CampaignSquad,
} from "../campaign/campaign-snapshot.types.js";

/**
 * Représente un personnage associé à son escouade.
 */
export interface IndexedCharacter {
  readonly character: CampaignCharacter;
  readonly squad: CampaignSquad;
}

/**
 * Représente un snapshot indexé pour faciliter sa comparaison.
 */
export interface IndexedSnapshot {
  readonly snapshot: CampaignSnapshot;
  readonly characters: ReadonlyMap<string, IndexedCharacter>;
  readonly squads: ReadonlyMap<string, CampaignSquad>;
}

/**
 * Représente deux états de campagne préparés pour la détection.
 */
export interface SnapshotComparison {
  readonly before: IndexedSnapshot;
  readonly after: IndexedSnapshot;
}
