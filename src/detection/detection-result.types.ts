import type { CampaignTime } from "../campaign/campaign-snapshot.types.js";
import type { CampaignEvent } from "./campaign-event.types.js";

/**
 * Version actuelle du schéma des résultats de détection.
 */
export const DETECTION_SCHEMA_VERSION = 1;

/**
 * Représente l'intervalle temporel séparant deux snapshots.
 *
 * Les événements détectés se sont produits au cours de cet
 * intervalle, sans que leur instant exact soit nécessairement connu.
 */
export interface DetectionInterval {
  readonly from: CampaignTime;
  readonly to: CampaignTime;
}

/**
 * Représente le résultat de la comparaison de deux
 * snapshots d'une campagne Kenshi.
 *
 * Une collection vide signifie qu'aucun changement pris
 * en charge par le moteur n'a été détecté.
 */
export interface DetectionResult {
  readonly schemaVersion: typeof DETECTION_SCHEMA_VERSION;
  readonly interval: DetectionInterval;
  readonly events: readonly CampaignEvent[];
}
