---
sidebar_position: 3
title: Snapshot de campagne
---

# Snapshot de campagne

Un snapshot représente l'état d'une campagne Kenshi
au moment de sa sauvegarde.

Il constitue la base des futures fonctionnalités de détection
des événements et de génération du journal roleplay.

## Format

Les snapshots sont sérialisés au format JSON.

La version actuelle du schéma est `1`.

## Structure

| Propriété | Description |
| --- | --- |
| `schemaVersion` | Version du schéma |
| `time` | Date et heure en jeu |
| `faction` | Informations de la faction du joueur |
| `squads` | Escouades et personnages |

## Exemple

```json
{
  "schemaVersion": 1,
  "time": {
    "day": 12,
    "hour": 8,
    "minute": 58
  },
  "faction": {
    "id": "204-gamedata.base",
    "name": "Example Faction",
    "area": "Zone Frontalière",
    "money": 2855,
    "memberCount": 1,
    "squadCount": 1
  },
  "squads": [
    {
      "id": "Sans-Nom_0",
      "name": "Sans-Nom_0",
      "sourceFile": "platoon/Sans-Nom_0.platoon",
      "characters": [
        {
          "identity": {
            "key": "228515632:1348632832:1:1:1",
            "handle": {
              "cs": 228515632,
              "s": 1348632832,
              "c": 1,
              "i": 1,
              "type": 1
            }
          },
          "name": "Example Character"
        }
      ]
    }
  ]
}
```

## Identité persistante

Les identifiants internes des records Kenshi peuvent changer
entre deux sauvegardes.

Royal Chronicle utilise une identité composite constituée
de cinq composants :

- `handleCS`
- `handleS`
- `handleC`
- `handleI`
- `handleTYPE`

Ces composants permettent de retrouver un même personnage
entre plusieurs snapshots d'une campagne.

La stabilité de cette identité a été vérifiée sur quatre
sauvegardes réelles d'une même campagne.

## Limitations

Un snapshot ne représente pas encore l'intégralité
des informations disponibles dans une sauvegarde Kenshi.

Les compétences, équipements, blessures, relations
et événements ne sont pas encore extraits.

La stabilité des identités après un import de campagne
reste également à confirmer.
