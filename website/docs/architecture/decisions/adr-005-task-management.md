---
title: ADR-005 - Gestion des tâches
sidebar_position: 5
---

# ADR-005 — Gestion des tâches

## Statut

Accepté.

## Contexte

Le suivi manuel des tâches dans plusieurs outils entraîne
des risques de désynchronisation.

## Décision

Adopter une gestion hybride basée sur GitHub Issues
et un fichier TODO.md généré automatiquement.

## Justification

- Source de vérité unique.
- Suivi des priorités.
- Organisation par milestones.
- Réduction des tâches manuelles.

## Conséquences

Le fichier TODO.md ne doit pas être modifié manuellement.

Les changements de statut sont effectués sur GitHub.

La génération locale est disponible avec pnpm todo:sync.

La synchronisation distante repose sur GitHub Actions
et doit encore être validée.
