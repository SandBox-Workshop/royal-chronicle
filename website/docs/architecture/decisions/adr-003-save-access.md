---
title: ADR-003 - Accès aux sauvegardes
sidebar_position: 3
---

# ADR-003 — Accès aux sauvegardes

## Statut

Accepté.

## Contexte

Les sauvegardes Kenshi constituent la source principale
des données de Royal Chronicle.

## Décision

Accéder aux sauvegardes originales uniquement en lecture seule.

## Justification

- Préserver les données du joueur.
- Éviter la corruption des sauvegardes.
- Garantir une séparation entre le jeu et le logiciel.

## Conséquences

Les données extraites et les journaux seront conservés
indépendamment des sauvegardes originales.

Le format des sauvegardes reste à étudier.
