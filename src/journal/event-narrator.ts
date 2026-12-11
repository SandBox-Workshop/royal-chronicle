import type { CampaignEvent } from "../detection/campaign-event.types.js";

/** Transforme les événements observés en descriptions françaises. */
export class EventNarrator {
  /** Décrit uniquement les changements attestés par les snapshots. */
  public narrate(event: CampaignEvent): string {
    switch (event.type) {
      case "CHARACTER_ADDED": return `${event.data.characterName} apparaît parmi les membres de l’escouade ${event.data.squadName}.`;
      case "CHARACTER_REMOVED": return `${event.data.characterName} ne figure plus parmi les membres de l’escouade ${event.data.squadName}.`;
      case "CHARACTER_RENAMED": return `${event.data.name.before} porte désormais le nom de ${event.data.name.after}.`;
      case "CHARACTER_TRANSFERRED": return `${event.data.characterName} passe de l’escouade ${event.data.squad.before.squadName} à l’escouade ${event.data.squad.after.squadName}.`;
      case "SQUAD_CREATED": return `Une nouvelle escouade apparaît dans les registres : ${event.data.squadName}.`;
      case "SQUAD_REMOVED": return `L’escouade ${event.data.squadName} ne figure plus dans les registres.`;
      case "SQUAD_RENAMED": return `L’escouade ${event.data.name.before} porte désormais le nom de ${event.data.name.after}.`;
      case "FACTION_RENAMED": return `La faction ${event.data.name.before} porte désormais le nom de ${event.data.name.after}.`;
      case "AREA_CHANGED": return `La zone indiquée dans les registres passe de ${event.data.before} à ${event.data.after}.`;
      case "MONEY_INCREASED": return `Les fonds de la faction augmentent de ${event.data.difference} cats, passant de ${event.data.before} à ${event.data.after}.`;
      case "MONEY_DECREASED": return `Les fonds de la faction diminuent de ${-event.data.difference} cats, passant de ${event.data.before} à ${event.data.after}.`;
    }
  }
}
