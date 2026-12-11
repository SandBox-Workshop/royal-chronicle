import { CharacterIdentity } from "../character/character-identity.js";

import type {
  CampaignSnapshot,
  CampaignTime,
  CampaignFaction,
  CampaignSquad,
  CampaignCharacter,
} from "./campaign-snapshot.types.js";

import type { PersistentCharacterIdentity } from "../character/character-identity.types.js";

/**
 * Valide la structure et la cohérence des snapshots de campagne.
 *
 * Les données reçues sont considérées comme non fiables jusqu'à
 * leur validation complète.
 */
export class CampaignSnapshotValidator {
  private static readonly SCHEMA_VERSION = 1;

  private static readonly MAX_UINT32 = 0xffffffff;

  private readonly characterIdentity = new CharacterIdentity();

  /**
   * Valide et reconstruit un snapshot de campagne.
   *
   * @param input - Données non validées.
   * @returns Snapshot de campagne validé.
   * @throws Error Si la structure ou les données sont invalides.
   */
  public validate(input: unknown): CampaignSnapshot {
    const snapshot = this.readObject(input, "snapshot");

    if (snapshot.schemaVersion !== CampaignSnapshotValidator.SCHEMA_VERSION) {
      throw new Error("Unsupported snapshot schema version");
    }

    const time = this.validateTime(snapshot.time);
    const faction = this.validateFaction(snapshot.faction);

    const squads = this.readArray(snapshot.squads, "squads").map(
      (squad, index) => this.validateSquad(squad, index),
    );

    this.validateConsistency(faction, squads);

    return {
      schemaVersion: CampaignSnapshotValidator.SCHEMA_VERSION,
      time,
      faction,
      squads,
    };
  }

  /**
   * Valide les informations temporelles du snapshot.
   *
   * @param input - Informations temporelles non validées.
   * @returns Informations temporelles validées.
   */
  private validateTime(input: unknown): CampaignTime {
    const time = this.readObject(input, "time");

    return {
      day: this.readInteger(time.day, "time.day"),
      hour: this.readInteger(time.hour, "time.hour", 0, 23),
      minute: this.readInteger(time.minute, "time.minute", 0, 59),
    };
  }

  /**
   * Valide les informations de la faction du joueur.
   *
   * @param input - Informations de faction non validées.
   * @returns Informations de faction validées.
   */
  private validateFaction(input: unknown): CampaignFaction {
    const faction = this.readObject(input, "faction");

    return {
      id: this.readString(faction.id, "faction.id", false),
      name: this.readString(faction.name, "faction.name"),
      area: this.readString(faction.area, "faction.area"),
      money: this.readInteger(faction.money, "faction.money"),
      memberCount: this.readInteger(faction.memberCount, "faction.memberCount"),
      squadCount: this.readInteger(faction.squadCount, "faction.squadCount"),
    };
  }

  /**
   * Valide une escouade et les personnages qui la composent.
   *
   * @param input - Escouade non validée.
   * @param index - Position de l'escouade dans le snapshot.
   * @returns Escouade validée.
   */
  private validateSquad(input: unknown, index: number): CampaignSquad {
    const path = `squads[${index}]`;
    const squad = this.readObject(input, path);

    const characters = this.readArray(
      squad.characters,
      `${path}.characters`,
    ).map((character, characterIndex) =>
      this.validateCharacter(
        character,
        `${path}.characters[${characterIndex}]`,
      ),
    );

    return {
      id: this.readString(squad.id, `${path}.id`, false),
      name: this.readString(squad.name, `${path}.name`),
      sourceFile: this.readString(
        squad.sourceFile,
        `${path}.sourceFile`,
        false,
      ),
      characters,
    };
  }

  /**
   * Valide les informations d'un personnage.
   *
   * @param input - Personnage non validé.
   * @param path - Chemin du personnage dans le snapshot.
   * @returns Personnage validé.
   */
  private validateCharacter(input: unknown, path: string): CampaignCharacter {
    const character = this.readObject(input, path);

    return {
      identity: this.validateIdentity(character.identity, `${path}.identity`),
      name: this.readString(character.name, `${path}.name`),
    };
  }

  /**
   * Valide une identité persistante et vérifie que sa clé
   * correspond aux composants du handle.
   *
   * @param input - Identité non validée.
   * @param path - Chemin de l'identité dans le snapshot.
   * @returns Identité persistante reconstruite.
   */
  private validateIdentity(
    input: unknown,
    path: string,
  ): PersistentCharacterIdentity {
    const identity = this.readObject(input, path);

    const key = this.readString(identity.key, `${path}.key`, false);

    const handle = this.readObject(identity.handle, `${path}.handle`);

    const normalizedIdentity = this.characterIdentity.create({
      cs: this.readUInt32(handle.cs, `${path}.handle.cs`),
      s: this.readUInt32(handle.s, `${path}.handle.s`),
      c: this.readUInt32(handle.c, `${path}.handle.c`),
      i: this.readUInt32(handle.i, `${path}.handle.i`),
      type: this.readUInt32(handle.type, `${path}.handle.type`),
    });

    if (key !== normalizedIdentity.key) {
      throw new Error(`Character identity key mismatch: ${path}`);
    }

    return normalizedIdentity;
  }

  /**
   * Vérifie la cohérence globale des informations de campagne.
   *
   * @param faction - Informations de la faction.
   * @param squads - Escouades validées.
   */
  private validateConsistency(
    faction: CampaignFaction,
    squads: readonly CampaignSquad[],
  ): void {
    const squadIds = new Set<string>();
    const sourceFiles = new Set<string>();
    const characterIds = new Set<string>();

    for (const squad of squads) {
      if (squadIds.has(squad.id)) {
        throw new Error(`Duplicate squad ID: ${squad.id}`);
      }

      squadIds.add(squad.id);

      if (sourceFiles.has(squad.sourceFile)) {
        throw new Error(`Duplicate squad source file: ${squad.sourceFile}`);
      }

      sourceFiles.add(squad.sourceFile);

      for (const character of squad.characters) {
        const key = character.identity.key;

        if (characterIds.has(key)) {
          throw new Error(`Duplicate character identity: ${key}`);
        }

        characterIds.add(key);
      }
    }

    if (faction.squadCount !== squads.length) {
      throw new Error(
        `Squad count mismatch: expected=${faction.squadCount}, ` +
          `actual=${squads.length}`,
      );
    }

    if (faction.memberCount !== characterIds.size) {
      throw new Error(
        `Member count mismatch: expected=${faction.memberCount}, ` +
          `actual=${characterIds.size}`,
      );
    }
  }

  /**
   * Vérifie qu'une valeur est un objet non nul.
   *
   * @param input - Valeur à vérifier.
   * @param path - Chemin de la valeur.
   * @returns Objet validé.
   */
  private readObject(input: unknown, path: string): Record<string, unknown> {
    if (typeof input !== "object" || input === null || Array.isArray(input)) {
      throw new Error(`Expected object: ${path}`);
    }

    return input as Record<string, unknown>;
  }

  /**
   * Vérifie qu'une valeur est un tableau.
   *
   * @param input - Valeur à vérifier.
   * @param path - Chemin de la valeur.
   * @returns Tableau validé.
   */
  private readArray(input: unknown, path: string): unknown[] {
    if (!Array.isArray(input)) {
      throw new Error(`Expected array: ${path}`);
    }

    return input;
  }

  /**
   * Vérifie qu'une valeur est une chaîne de caractères.
   *
   * @param input - Valeur à vérifier.
   * @param path - Chemin de la valeur.
   * @param allowEmpty - Autorise les chaînes vides.
   * @returns Chaîne validée.
   */
  private readString(input: unknown, path: string, allowEmpty = true): string {
    if (typeof input !== "string") {
      throw new Error(`Expected string: ${path}`);
    }

    if (!allowEmpty && input.trim().length === 0) {
      throw new Error(`Empty string: ${path}`);
    }

    return input;
  }

  /**
   * Vérifie qu'une valeur est un entier compris dans
   * les limites spécifiées.
   *
   * @param input - Valeur à vérifier.
   * @param path - Chemin de la valeur.
   * @param minimum - Valeur minimale autorisée.
   * @param maximum - Valeur maximale autorisée.
   * @returns Entier validé.
   */
  private readInteger(
    input: unknown,
    path: string,
    minimum = 0,
    maximum = Number.MAX_SAFE_INTEGER,
  ): number {
    if (
      typeof input !== "number" ||
      !Number.isSafeInteger(input) ||
      input < minimum ||
      input > maximum
    ) {
      throw new Error(`Invalid integer: ${path}`);
    }

    return input;
  }

  /**
   * Vérifie qu'une valeur est un entier non signé sur 32 bits.
   *
   * @param input - Valeur à vérifier.
   * @param path - Chemin de la valeur.
   * @returns Entier UInt32 validé.
   */
  private readUInt32(input: unknown, path: string): number {
    return this.readInteger(
      input,
      path,
      0,
      CampaignSnapshotValidator.MAX_UINT32,
    );
  }
}
