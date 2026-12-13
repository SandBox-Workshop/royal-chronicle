# Changelog

Toutes les modifications importantes de Royal Chronicle
sont documentées dans ce fichier.

Le projet suit les principes du versionnage sémantique.

## [0.4.1] - 2026-12-13

### Fixed

- Exclusion des escouades internes `__DEAD_SQUAD__` lors de l'extraction.
- Normalisation du nombre d'escouades actives.
- Correction de l'échec d'extraction après la mort d'un personnage.

### Tests

- Ajout de 9 tests de non-régression.
- Validation sur une sauvegarde Kenshi réelle.
- Validation de la compatibilité avec le moteur de détection existant.

## [0.4.0] - 2026-12-11

### Ajouts

- Modèle versionné du journal de campagne.
- Chargement et validation des résultats de détection.
- Tri chronologique des intervalles et contrôle des chevauchements.
- Signalement des périodes non couvertes.
- Narration française déterministe des 11 types d'événements.
- Génération Markdown et commande CLI `journal`.
- Prise en charge de plusieurs fichiers de détection.
- Tests unitaires du moteur et tests d'intégration de la CLI.
- Guide du journal et exemple de campagne réel.

### Validation

- Génération d'une chronique à partir de trois intervalles issus de
  quatre sauvegardes de la campagne d'Ysolde Varn.
- Observation du changement de nom de faction, du changement de zone
  et de l'apparition de Vone dans une escouade.
- Conservation de l'intervalle sans changement détecté.

### Limitations connues

- Les résultats ne garantissent pas une origine de campagne commune.
- Les noms d'escouade peuvent être des identifiants techniques.
- La narration ne détermine ni les causes ni les heures exactes.
- Seuls les changements pris en charge par la détection sont racontés.

## [0.3.0] - 2026-12-11

### Ajouts

- Chargement et validation des snapshots JSON version 1.
- Contrôle des identités, des doublons et de la cohérence des effectifs.
- Comparaison chronologique et indexation des snapshots.
- Détection des changements de personnages, d'escouades et de faction.
- Modèle de 11 types d'événements et résultat JSON versionné.
- Commande CLI `detect` avec export JSON compact ou indenté.
- Tests unitaires et tests d'intégration de la détection.
- Guide du format des événements.

### Modifications

- Mutualisation de l'analyse des options CLI.
- Mise à jour de l'aide et des guides d'utilisation.

### Limitations connues

- Les événements représentent les différences entre deux états, sans
  connaître leur cause, leur instant exact ou leur ordre réel.
- Un identifiant de faction identique ne garantit pas une campagne commune.
- La stabilité des identifiants d'escouade reste à confirmer.
- La génération du journal roleplay n'est pas encore disponible.

## [0.2.0] - 2026-12-11

### Ajouts

- Lecteur binaire avec contrôle des limites de lecture.
- Analyseur générique des records Kenshi.
- Analyseur des fichiers `.platoon`.
- Analyseur des fichiers `quick.save`.
- Identification persistante des personnages.
- Résolution automatique de la faction du joueur.
- Extraction des escouades et de leurs membres.
- Extraction des informations temporelles et économiques.
- Génération de snapshots de campagne versionnés.
- Commande CLI `extract`.
- Export JSON compact ou indenté.
- Protection contre l'écrasement des fichiers existants.
- Protection contre les écritures dans la sauvegarde analysée.
- Fixtures binaires synthétiques pour les tests.
- Tests unitaires et tests d'intégration de la CLI.

### Modifications

- Séparation des tests unitaires et des tests d'intégration.
- Adaptation de l'intégration continue.
- Compilation préalable aux tests d'intégration.
- Enrichissement de la documentation technique.

### Validation

- Analyse de quatre sauvegardes réelles de Kenshi.
- Vérification de la stabilité des identités persistantes.
- Validation de l'intégrité des sauvegardes après extraction.
- Validation du processus CLI dans un environnement indépendant.

### Limitations connues

- Seul le format binaire version 15 est pris en charge.
- La stabilité des identités après un import de campagne
  n'est pas encore confirmée.
- Les événements de campagne ne sont pas encore détectés.
- La génération du journal roleplay n'est pas encore disponible.

## [0.1.0]

### Ajouts

- Initialisation du projet TypeScript.
- Configuration de pnpm.
- Configuration ESLint et Vitest.
- Intégration continue avec GitHub Actions.
- Synchronisation automatique du fichier TODO.md.
- Documentation Docusaurus.
- Déploiement automatique de la documentation.
- Décisions architecturales initiales.
