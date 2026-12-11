---
title: ADR-007 — Génération du journal
---

# ADR-007 — Génération du journal

- Statut : Acceptée
- Date : 2026-12-11

## Contexte

La détection produit des résultats JSON versionnés contenant des événements
et leurs intervalles d'observation. Le projet doit transformer ces données
techniques en une chronique lisible sans inventer de faits.

## Décision

Le journal est une chronique de faction en français, générée localement
et de manière déterministe, sans dépendance supplémentaire.

Le chargement et la validation des résultats, la construction de la
chronologie, la narration et le rendu Markdown sont séparés.
Les intervalles sont triés par leurs bornes temporelles. Les doublons et
chevauchements sont refusés, les lacunes signalées et les intervalles
sans changement conservés.

La narration repose sur les onze types d'événements existants. Elle ne
prétend pas connaître les causes, l'ordre réel ou l'heure exacte des actions.
La CLI accepte plusieurs résultats et exporte un nouveau fichier Markdown
sans écraser de fichier existant.

## Conséquences

- Le rendu est reproductible et utilisable hors ligne.
- Le moteur peut être testé indépendamment de la CLI.
- La richesse narrative dépend des données effectivement extraites.
- L'utilisateur doit garantir que les résultats proviennent de la même campagne.
- Les identifiants techniques peuvent apparaître dans la chronique.
