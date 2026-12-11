---
title: ADR-006 - Modèle des événements
---

# ADR-006 - Modèle des événements

## Statut

Acceptée.

## Date

2026-12-11.

## Contexte

Royal Chronicle dispose depuis la version 0.2.0 d'un moteur
d'extraction des sauvegardes Kenshi.

Les données extraites sont représentées sous la forme de
snapshots de campagne sérialisables en JSON.

La version 0.3.0 introduit la comparaison de ces snapshots
afin de détecter les changements survenus entre deux sauvegardes.

Un modèle commun est nécessaire pour représenter les événements
détectés indépendamment de leur future représentation narrative.

## Décision

Les événements de campagne sont représentés par une union
discriminée TypeScript.

Chaque événement possède :

- Un identifiant de type.
- Des données spécifiques à son type.

Les modifications de valeurs utilisent une structure commune
contenant les valeurs avant et après le changement.

Les résultats de détection contiennent :

- Une version de schéma.
- Un intervalle temporel.
- Une collection d'événements.

L'intervalle temporel est défini au niveau du résultat global
afin d'éviter sa duplication dans chaque événement.

## Principes

### Déterminisme

La comparaison des mêmes snapshots doit produire le même résultat.

Aucun identifiant aléatoire ni horodatage système ne doit être
introduit dans les résultats.

### Immutabilité

Les snapshots utilisés pour la comparaison ne doivent pas être
modifiés.

Les contrats TypeScript utilisent des propriétés en lecture seule.

### Objectivité

Les événements représentent uniquement les changements observables
entre les snapshots.

La disparition d'un personnage ne permet pas de conclure à sa mort.

Une variation du solde de la faction ne permet pas de déterminer
l'origine exacte de cette variation.

### Temporalité

Les événements sont associés à un intervalle temporel.

L'heure exacte à laquelle un événement s'est produit ne peut pas
être déterminée uniquement à partir de deux snapshots.

L'ordre réel des événements au sein d'un même intervalle
ne peut pas non plus être garanti.

### Versionnage

Le schéma des résultats de détection possède une version
indépendante du schéma des snapshots.

La version initiale est définie à 1.

### Séparation des responsabilités

Le moteur de détection produit des données structurées.

La génération de textes narratifs relève d'un composant distinct
prévu pour la version 0.4.0.

## Alternatives considérées

### Événements génériques non discriminés

Cette approche permettrait de représenter les événements avec
une structure de données unique.

Elle est écartée en raison de la perte de précision du typage
et des garanties offertes par TypeScript.

### Intervalle temporel individuel

Chaque événement pourrait contenir son propre intervalle.

Cette approche est écartée pour éviter la duplication des
informations dans un résultat issu de deux snapshots.

## Conséquences positives

- Typage strict des événements.
- Sérialisation JSON directe.
- Extensibilité du modèle.
- Séparation entre détection et narration.
- Absence de dépendance d'exécution supplémentaire.
- Facilitation des tests automatisés.

## Limitations

- L'identité persistante des escouades reste à confirmer.
- Le renommage des escouades nécessite une validation supplémentaire.
- Les snapshots ne possèdent pas encore d'identifiant unique de campagne.
- Les propriétés en lecture seule de TypeScript ne garantissent pas
  l'immutabilité à l'exécution.
- Les changements intermédiaires annulés avant le second snapshot
  ne peuvent pas être détectés.
- Les événements ne permettent pas de reconstituer avec certitude
  leur cause ni leur ordre chronologique exact.
