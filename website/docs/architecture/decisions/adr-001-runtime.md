---
title: ADR-001 - Environnement technique
sidebar_position: 1
---

# ADR-001 — Environnement technique

## Statut

Accepté.

## Contexte

Royal Chronicle nécessite un environnement maintenable,
adapté à la manipulation de fichiers et au développement CLI.

## Décision

Utiliser Node.js, TypeScript et pnpm.

## Justification

- Typage statique strict.
- Écosystème JavaScript.
- Compatibilité Windows et Linux.
- Expérience existante avec ces technologies.

## Conséquences

La compatibilité des dépendances doit être vérifiée avant
chaque mise à niveau majeure de TypeScript.
