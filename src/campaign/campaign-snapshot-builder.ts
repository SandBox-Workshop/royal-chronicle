import { CharacterIdentity } from "../character/character-identity.js";

import type { KenshiRecord } from "../kenshi/kenshi-record.types.js";

import type { KenshiQuickSave } from "../kenshi/kenshi-quick-save.types.js";

import type { KenshiPlatoon } from "../kenshi/kenshi-platoon.types.js";

import type {
  CampaignCharacter,
  CampaignFaction,
  CampaignSnapshot,
  CampaignSquad,
  CampaignSquadDescriptor,
  CampaignTime,
} from "./campaign-snapshot.types.js";

/**
 * Construit une représentation métier de la campagne
 * à partir des données extraites d'une sauvegarde Kenshi.
 *
 * @remarks
 * Ce composant ne réalise aucun accès au système de fichiers.
 * Les données binaires doivent être analysées préalablement.
 */
export class CampaignSnapshotBuilder {
  private static readonly PLAYER_RECORD_TYPE = 56;
  private static readonly FACTION_RECORD_TYPE = 37;
  private static readonly PLATOON_RECORD_TYPE = 34;
  private static readonly SQUAD_RECORD_TYPE = 30;
  private static readonly CHARACTER_STATE_RECORD_TYPE = 36;

  private static readonly DEAD_SQUAD_NAME = "__DEAD_SQUAD__";

  private readonly characterIdentity = new CharacterIdentity();

  /**
   * Identifie les escouades actives appartenant à la faction du joueur.
   * Les escouades internes de personnages morts sont exclues.
   *
   * @param quickSave - Les données générales de la sauvegarde.
   * @returns Les descripteurs des escouades du joueur.
   */
  public resolvePlayerSquads(
    quickSave: KenshiQuickSave,
  ): CampaignSquadDescriptor[] {
    const player = this.resolvePlayerRecord(quickSave);
    const faction = this.resolveFactionRecord(quickSave, player);

    const factionId = this.readString(faction, "gamedata stringID");

    return this.resolveSquads(quickSave, factionId).filter(
      (squad) => squad.name !== CampaignSnapshotBuilder.DEAD_SQUAD_NAME,
    );
  }

  /**
   * Construit un snapshot complet de la campagne.
   *
   * @param quickSave - Les données générales de la sauvegarde.
   * @param platoons - Les platoons indexés par leur chemin source.
   * @returns Le snapshot de la campagne.
   * @throws Error Si les données nécessaires sont absentes,
   * ambiguës ou incohérentes.
   */
  public build(
    quickSave: KenshiQuickSave,
    platoons: ReadonlyMap<string, KenshiPlatoon>,
  ): CampaignSnapshot {
    const player = this.resolvePlayerRecord(quickSave);

    const factionRecord = this.resolveFactionRecord(quickSave, player);

    const faction = this.buildFaction(player, factionRecord);

    const time = this.buildTime(player);

    const allDescriptors = this.resolveSquads(quickSave, faction.id);

    // Le compteur brut inclut les escouades internes de personnages morts.
    if (allDescriptors.length !== faction.squadCount) {
      throw new Error(
        `Squad count mismatch: expected=${faction.squadCount}, ` +
          `actual=${allDescriptors.length}`,
      );
    }

    const descriptors = allDescriptors.filter(
      (squad) => squad.name !== CampaignSnapshotBuilder.DEAD_SQUAD_NAME,
    );

    const squads: CampaignSquad[] = [];
    const identities = new Set<string>();

    for (const descriptor of descriptors) {
      const platoon = platoons.get(descriptor.sourceFile);

      if (platoon === undefined) {
        throw new Error(`Missing platoon: ${descriptor.sourceFile}`);
      }

      const characters = this.extractCharacters(platoon, faction.id);

      for (const character of characters) {
        const key = character.identity.key;

        if (identities.has(key)) {
          throw new Error(`Duplicate character identity: ${key}`);
        }

        identities.add(key);
      }

      squads.push({
        ...descriptor,
        characters,
      });
    }

    if (identities.size !== faction.memberCount) {
      throw new Error(
        `Member count mismatch: expected=${faction.memberCount}, ` +
          `actual=${identities.size}`,
      );
    }

    return {
      schemaVersion: 1,
      time,
      faction: { ...faction, squadCount: squads.length },
      squads,
    };
  }

  /**
   * Résout le record contenant les informations du joueur.
   *
   * @param quickSave - Les données générales de la sauvegarde.
   * @returns Le record du joueur.
   */
  private resolvePlayerRecord(quickSave: KenshiQuickSave): KenshiRecord {
    const records = quickSave.records.filter(
      (record) => record.type === CampaignSnapshotBuilder.PLAYER_RECORD_TYPE,
    );

    return this.requireSingleRecord(records, "player");
  }

  /**
   * Résout le record de la faction contrôlée par le joueur.
   *
   * @param quickSave - Les données générales de la sauvegarde.
   * @param player - Le record du joueur.
   * @returns Le record de la faction.
   */
  private resolveFactionRecord(
    quickSave: KenshiQuickSave,
    player: KenshiRecord,
  ): KenshiRecord {
    const factionName = this.readString(player, "pfaction name");

    const records = quickSave.records.filter(
      (record) =>
        record.type === CampaignSnapshotBuilder.FACTION_RECORD_TYPE &&
        record.name === factionName,
    );

    return this.requireSingleRecord(records, `player faction: ${factionName}`);
  }

  /**
   * Résout les descripteurs des escouades d'une faction.
   *
   * @param quickSave - Les données générales de la sauvegarde.
   * @param factionId - L'identifiant de la faction.
   * @returns Les descripteurs des escouades.
   */
  private resolveSquads(
    quickSave: KenshiQuickSave,
    factionId: string,
  ): CampaignSquadDescriptor[] {
    const squads: CampaignSquadDescriptor[] = [];
    const ids = new Set<string>();
    const sourceFiles = new Set<string>();

    for (const record of quickSave.records) {
      if (
        record.type !== CampaignSnapshotBuilder.PLATOON_RECORD_TYPE ||
        record.stringProperties.get("faction stringID") !== factionId
      ) {
        continue;
      }

      const id = this.readString(record, "platoon stringID");

      const sourceFile = record.fileReferences.get("content file");

      if (sourceFile === undefined || sourceFile.length === 0) {
        throw new Error(`Missing platoon content file: ${id}`);
      }

      if (ids.has(id)) {
        throw new Error(`Duplicate platoon ID: ${id}`);
      }

      if (sourceFiles.has(sourceFile)) {
        throw new Error(`Duplicate platoon content file: ${sourceFile}`);
      }

      ids.add(id);
      sourceFiles.add(sourceFile);

      squads.push({
        id,
        name: record.name,
        sourceFile,
      });
    }

    return squads;
  }

  /**
   * Construit les informations générales de la faction.
   *
   * @param player - Le record du joueur.
   * @param faction - Le record de sa faction.
   * @returns Les informations de la faction.
   */
  private buildFaction(
    player: KenshiRecord,
    faction: KenshiRecord,
  ): CampaignFaction {
    return {
      id: this.readString(faction, "gamedata stringID"),
      name: this.readString(player, "pfaction name"),
      area: this.readString(player, "area"),
      money: this.readInteger(player, "player money"),
      memberCount: this.readInteger(player, "members"),
      squadCount: this.readInteger(player, "squads"),
    };
  }

  /**
   * Construit la date et l'heure internes de la campagne.
   *
   * @param player - Le record du joueur.
   * @returns La date et l'heure de la campagne.
   */
  private buildTime(player: KenshiRecord): CampaignTime {
    return {
      day: this.readInteger(player, "time day"),
      hour: this.readInteger(player, "time hour"),
      minute: this.readInteger(player, "time minute"),
    };
  }

  /**
   * Extrait les personnages appartenant à une escouade.
   *
   * @remarks
   * Les références du record de type 30 permettent de retrouver
   * le record d'état de chaque membre.
   *
   * @param platoon - Les données du fichier platoon.
   * @param factionId - L'identifiant de la faction du joueur.
   * @returns Les personnages de l'escouade.
   */
  private extractCharacters(
    platoon: KenshiPlatoon,
    factionId: string,
  ): CampaignCharacter[] {
    const squadRecords = platoon.records.filter(
      (record) => record.type === CampaignSnapshotBuilder.SQUAD_RECORD_TYPE,
    );

    const squad = this.requireSingleRecord(squadRecords, "squad");

    const recordsBySid = new Map<string, KenshiRecord>();

    for (const record of platoon.records) {
      if (recordsBySid.has(record.sid)) {
        throw new Error(`Duplicate record SID: ${record.sid}`);
      }

      recordsBySid.set(record.sid, record);
    }

    const characters: CampaignCharacter[] = [];

    for (const member of squad.references) {
      const states: KenshiRecord[] = [];

      for (const childSid of member.children) {
        const record = recordsBySid.get(childSid);

        if (
          record?.type === CampaignSnapshotBuilder.CHARACTER_STATE_RECORD_TYPE
        ) {
          states.push(record);
        }
      }

      const state = this.requireSingleRecord(
        states,
        `character state: ${member.key}`,
      );

      const ownerFaction = this.readString(state, "owner faction ID");

      if (ownerFaction !== factionId) {
        throw new Error(`Character faction mismatch: ${state.sid}`);
      }

      characters.push({
        identity: this.characterIdentity.extract(state),
        name: this.readString(state, "name"),
      });
    }

    return characters;
  }

  /**
   * Vérifie qu'une recherche retourne exactement un record.
   *
   * @param records - Les records trouvés.
   * @param context - Le contexte de la recherche.
   * @returns Le record unique.
   */
  private requireSingleRecord(
    records: readonly KenshiRecord[],
    context: string,
  ): KenshiRecord {
    const record = records[0];

    if (records.length !== 1 || record === undefined) {
      throw new Error(
        `Expected one ${context} record, found ${records.length}`,
      );
    }

    return record;
  }

  /**
   * Lit une propriété textuelle obligatoire.
   *
   * @param record - Le record contenant la propriété.
   * @param key - Le nom exact de la propriété.
   * @returns La valeur textuelle.
   */
  private readString(record: KenshiRecord, key: string): string {
    const value = record.stringProperties.get(key);

    if (value === undefined) {
      throw new Error(`Missing string property: ${key} (${record.sid})`);
    }

    return value;
  }

  /**
   * Lit une propriété entière obligatoire.
   *
   * @param record - Le record contenant la propriété.
   * @param key - Le nom exact de la propriété.
   * @returns La valeur entière.
   */
  private readInteger(record: KenshiRecord, key: string): number {
    const value = record.intProperties.get(key);

    if (value === undefined) {
      throw new Error(`Missing integer property: ${key} (${record.sid})`);
    }

    return value;
  }
}
