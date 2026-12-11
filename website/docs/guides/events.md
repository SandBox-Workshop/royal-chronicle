---
sidebar_position: 4
title: Événements de campagne
---

# Événements de campagne

La commande `detect` compare deux snapshots de campagne validés et produit
un résultat JSON versionné. Elle ne génère pas encore de récit roleplay.

## Structure du résultat

```json
{
  "schemaVersion": 1,
  "interval": {
    "from": { "day": 12, "hour": 0, "minute": 46 },
    "to": { "day": 12, "hour": 3, "minute": 43 }
  },
  "events": [
    {
      "type": "CHARACTER_ADDED",
      "data": {
        "characterId": "228515632:3714477568:1:4:1",
        "characterName": "Vone",
        "squadId": "example-squad",
        "squadName": "Escouade principale"
      }
    }
  ]
}
```

Cet exemple est illustratif : les valeurs d'escouade sont fictives.

| Champ | Description |
| --- | --- |
| `schemaVersion` | Version du format de détection, actuellement 1 |
| `interval.from` | Date du snapshot initial |
| `interval.to` | Date du snapshot final |
| `events` | Liste des événements observés |
| `type` | Type de l'événement |
| `data` | Données propres au type |

Une comparaison sans changement produit `events: []`.

## Types d'événements

### Personnages

| Type | Signification |
| --- | --- |
| `CHARACTER_ADDED` | Identité présente uniquement dans le snapshot final |
| `CHARACTER_REMOVED` | Identité présente uniquement dans le snapshot initial |
| `CHARACTER_RENAMED` | Nom modifié pour une même identité |
| `CHARACTER_TRANSFERRED` | Identifiant d'escouade modifié pour une même identité |

Les apparitions et disparitions contiennent `characterId`, `characterName`,
`squadId` et `squadName`. Le renommage contient `characterId` et `name`
avec les valeurs `before` et `after`. Le transfert contient `characterId`,
`characterName` (nom final) et `squad`, dont les valeurs `before` et `after`
contiennent chacune `squadId` et `squadName`.

### Escouades

| Type | Signification |
| --- | --- |
| `SQUAD_CREATED` | Identifiant présent uniquement dans le snapshot final |
| `SQUAD_REMOVED` | Identifiant présent uniquement dans le snapshot initial |
| `SQUAD_RENAMED` | Nom enregistré modifié pour un même identifiant |

Les créations et disparitions contiennent `squadId` et `squadName`.
Le renommage contient `squadId` et `name` avec `before` et `after`.

### Faction

| Type | Signification |
| --- | --- |
| `FACTION_RENAMED` | Modification du nom de la faction |
| `AREA_CHANGED` | Modification de la zone enregistrée |
| `MONEY_INCREASED` | Augmentation nette du solde |
| `MONEY_DECREASED` | Diminution nette du solde |

Le renommage contient `factionId` et `name` avec `before` et `after`.
Le changement de zone contient directement `before` et `after`.
Les changements de solde contiennent `before`, `after` et `difference`.
La différence est calculée par `after - before` et conserve son signe.

## Ordre et compatibilité

Le moteur produit les événements de faction, puis d'escouade, puis de
personnage. Les escouades et personnages sont parcourus par identifiant
trié. Cet ordre déterministe ne représente pas une chronologie réelle.

Les snapshots doivent être de version 1, appartenir à la même campagne
et être fournis dans l'ordre chronologique. Le moteur rejette les
identifiants de faction différents et les dates inversées.

## Limites d'interprétation

- Une apparition ne prouve pas un recrutement.
- Une disparition ne prouve pas un décès.
- Un changement de solde ne révèle pas les transactions individuelles.
- Les changements intermédiaires annulés entre deux snapshots sont invisibles.
- La stabilité des identifiants d'escouade reste à confirmer sur des cas réels.
- Le nom enregistré d'une escouade peut différer de son nom affiché en jeu.
- Un identifiant de faction identique ne garantit pas une campagne commune.
- La stabilité des identités après import de campagne reste à confirmer.

L'intervalle indique les bornes d'observation, pas la date exacte des événements.
