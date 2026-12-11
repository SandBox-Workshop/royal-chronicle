# Royal Chronicle

![Version](https://img.shields.io/badge/version-0.4.0-blue)
![Node.js](https://img.shields.io/badge/Node.js-24-339933)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6)
![License](https://img.shields.io/badge/license-ISC-green)
![CI](https://github.com/SandBox-Workshop/royal-chronicle/actions/workflows/ci.yml/badge.svg)

Royal Chronicle est un outil en ligne de commande permettant
d'analyser les sauvegardes du jeu Kenshi et de générer
un journal de campagne roleplay automatisé.

Le projet est développé par SandBox Workshop.

## Fonctionnalités

### Disponibles

- Lecture des sauvegardes binaires Kenshi.
- Analyse des fichiers `quick.save` et `.platoon`.
- Identification automatique de la faction du joueur.
- Extraction des informations de campagne.
- Identification persistante des personnages.
- Génération de snapshots au format JSON.
- Protection des sauvegardes originales.
- Chargement et validation des snapshots JSON.
- Comparaison de snapshots et détection de 11 types d’événements.
- Export des événements au format JSON.
- Chargement et validation des résultats de détection.
- Construction d'une chronologie de campagne.
- Génération d'un journal roleplay au format Markdown.
- Narration déterministe en français, sans service externe.

## Prérequis

- Node.js 24.
- pnpm.
- Une sauvegarde Kenshi compatible avec le format binaire version 15.

## Installation

```bash
git clone https://github.com/SandBox-Workshop/royal-chronicle.git
cd royal-chronicle
pnpm install --frozen-lockfile
pnpm build
```

## Utilisation

### Afficher l'aide

```bash
pnpm cli --help
```

### Extraire une sauvegarde

```bash
pnpm cli extract "<save-directory>" --pretty
```

### Exporter un snapshot

```bash
pnpm cli extract "<save-directory>" --output snapshot.json --pretty
```

Les sauvegardes originales sont uniquement consultées en lecture seule.
Les fichiers de sortie existants ne sont jamais écrasés.

### Détecter les événements

```bash
pnpm cli detect before.json after.json --pretty
```

### Exporter les événements

```bash
pnpm cli detect before.json after.json --output events.json --pretty
```

Les snapshots doivent appartenir à la même campagne et être fournis
dans l'ordre chronologique. Les événements décrivent les différences
observées, sans déterminer leur cause ni leur instant exact.

### Générer une chronique

```bash
pnpm cli journal events.json --output journal.md
```

Plusieurs fichiers peuvent être combinés :

```bash
pnpm cli journal events-01.json events-02.json --output journal.md
```

Les intervalles sont triés automatiquement. Les doublons et chevauchements
sont refusés. Les fichiers doivent provenir de la même campagne.
La narration ne reconstitue pas les événements non observés.

Voir l'[exemple réel des Charognards](examples/chronique-des-charognards.md).

## Développement

```bash
pnpm lint
pnpm typecheck
pnpm test:unit
pnpm test:integration
```

## Documentation

La documentation complète est disponible sur le
[site officiel du projet](https://sandbox-workshop.github.io/royal-chronicle/).

Elle présente notamment :

- L'architecture du projet.
- Les décisions techniques.
- Les recherches sur le format des sauvegardes Kenshi.
- Les guides d'utilisation.

## Roadmap

| Version | Objectif | Statut |
| --- | --- | --- |
| v0.1.0 | Fondations | Terminée |
| v0.2.0 | Extraction | Terminée |
| v0.3.0 | Détection | Terminée |
| v0.4.0 | Journal RP | Terminée |

## Licence

ISC.

## Avertissement

Royal Chronicle est un projet indépendant et non officiel.
Il n'est pas affilié aux développeurs de Kenshi.
