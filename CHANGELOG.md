# Changelog

Toutes les modifications importantes de Royal Chronicle
sont documentées dans ce fichier.

Le projet suit les principes du versionnage sémantique.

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
