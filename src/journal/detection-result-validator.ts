import type { CampaignTime } from "../campaign/campaign-snapshot.types.js";
import type { CampaignEvent } from "../detection/campaign-event.types.js";
import type { DetectionResult } from "../detection/detection-result.types.js";

/** Compare deux dates de campagne sans conversion susceptible de déborder. */
export function compareCampaignTime(a: CampaignTime, b: CampaignTime): number {
  return a.day - b.day || a.hour - b.hour || a.minute - b.minute;
}

/** Valide et reconstruit un résultat de détection issu du JSON. */
export class DetectionResultValidator {
  /** Vérifie le schéma, les dates et chaque événement. */
  public validate(input: unknown): DetectionResult {
    const root = this.object(input);
    if (root.schemaVersion !== 1) {throw new Error("Unsupported detection schema version");}
    const interval = this.object(root.interval);
    const from = this.time(interval.from);
    const to = this.time(interval.to);
    if (compareCampaignTime(from, to) > 0) {throw new Error("Invalid detection interval");}
    if (!Array.isArray(root.events)) {throw new Error("Expected events array");}
    return { schemaVersion: 1, interval: { from, to }, events: root.events.map((event: unknown) => this.event(event)) };
  }

  private object(value: unknown): Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {throw new Error("Expected object");}
    return value as Record<string, unknown>;
  }

  private string(value: unknown): string {
    if (typeof value !== "string") {throw new Error("Expected string");}
    return value;
  }

  private id(value: unknown): string {
    const id = this.string(value);
    if (!id.trim()) {throw new Error("Expected non-empty identifier");}
    return id;
  }

  private integer(value: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): number {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < min || value > max) {throw new Error("Invalid integer");}
    return value;
  }

  private time(value: unknown): CampaignTime {
    const data = this.object(value);
    return { day: this.integer(data.day), hour: this.integer(data.hour, 0, 23), minute: this.integer(data.minute, 0, 59) };
  }

  private change(value: unknown): { before: string; after: string } {
    const data = this.object(value);
    const before = this.string(data.before);
    const after = this.string(data.after);
    if (before === after) {throw new Error("Expected changed value");}
    return { before, after };
  }

  private squad(value: unknown): { squadId: string; squadName: string } {
    const data = this.object(value);
    return { squadId: this.id(data.squadId), squadName: this.string(data.squadName) };
  }

  private character(data: Record<string, unknown>): { characterId: string; characterName: string } {
    return { characterId: this.id(data.characterId), characterName: this.string(data.characterName) };
  }

  private event(value: unknown): CampaignEvent {
    const event = this.object(value);
    const data = this.object(event.data);
    switch (event.type) {
      case "CHARACTER_ADDED":
      case "CHARACTER_REMOVED":
        return { type: event.type, data: { ...this.character(data), ...this.squad(data) } };
      case "CHARACTER_RENAMED":
        return { type: event.type, data: { characterId: this.id(data.characterId), name: this.change(data.name) } };
      case "CHARACTER_TRANSFERRED": {
        const squad = this.object(data.squad);
        const before = this.squad(squad.before);
        const after = this.squad(squad.after);
        if (before.squadId === after.squadId) {throw new Error("Expected different squads");}
        return { type: event.type, data: { ...this.character(data), squad: { before, after } } };
      }
      case "SQUAD_CREATED":
      case "SQUAD_REMOVED":
        return { type: event.type, data: this.squad(data) };
      case "SQUAD_RENAMED":
        return { type: event.type, data: { squadId: this.id(data.squadId), name: this.change(data.name) } };
      case "FACTION_RENAMED":
        return { type: event.type, data: { factionId: this.id(data.factionId), name: this.change(data.name) } };
      case "AREA_CHANGED":
        return { type: event.type, data: this.change(data) };
      case "MONEY_INCREASED":
      case "MONEY_DECREASED": {
        const before = this.integer(data.before);
        const after = this.integer(data.after);
        const difference = this.integer(data.difference, -Number.MAX_SAFE_INTEGER);
        if (difference !== after - before || (event.type === "MONEY_INCREASED" ? difference <= 0 : difference >= 0)) {throw new Error("Invalid money change");}
        return { type: event.type, data: { before, after, difference } };
      }
      default: throw new Error("Unknown campaign event type");
    }
  }
}
