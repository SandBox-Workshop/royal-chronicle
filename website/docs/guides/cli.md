---
sidebar_position: 2
title: Interface en ligne de commande
---

# Interface en ligne de commande

Royal Chronicle fournit une interface en ligne de commande
permettant d'extraire les données d'une campagne Kenshi.

## Aide générale

```bash
pnpm cli --help
```

## Commande extract

La commande `extract` analyse une sauvegarde et génère
un snapshot de campagne au format JSON.

### Syntaxe

```text
royal-chronicle extract <save-directory> [options]
```

### Options

| Option | Description |
| --- | --- |
| `-o, --output <file>` | Écrit le snapshot dans un nouveau fichier |
| `--pretty` | Indente le contenu JSON |
| `-h, --help` | Affiche l'aide de la commande |

### Extraction simple

```bash
pnpm cli extract "<save-directory>"
```

Le résultat est affiché dans la sortie standard.

### Extraction avec indentation

```bash
pnpm cli extract "<save-directory>" --pretty
```

### Export vers un fichier

```bash
pnpm cli extract "<save-directory>" --output snapshot.json --pretty
```

### Exemple sous Windows

```powershell
pnpm cli extract "$env:LOCALAPPDATA\kenshi\save\autosave0" --output snapshot.json --pretty
```

## Codes de sortie

| Code | Signification |
| --- | --- |
| `0` | Exécution réussie |
| `1` | Une erreur est survenue |

Les messages d'erreur sont envoyés vers la sortie d'erreur standard.

## Protection des sauvegardes

Royal Chronicle applique plusieurs protections :

- Lecture seule des fichiers de sauvegarde.
- Refus des chemins de lecture situés hors de la sauvegarde.
- Refus des écritures dans la sauvegarde analysée.
- Refus d'écraser un fichier existant.

Le répertoire de destination doit exister avant l'export.
