---
sidebar_position: 2
title: Interface en ligne de commande
---

# Interface en ligne de commande

Royal Chronicle fournit une interface en ligne de commande
permettant d'extraire les données d'une campagne Kenshi et de détecter
les changements entre deux snapshots, puis de générer une chronique Markdown.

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

## Commande detect

La commande `detect` charge deux snapshots JSON, les valide et détecte
les différences observées entre leurs états.

### Syntaxe

```text
royal-chronicle detect <before> <after> [options]
```

| Argument | Description |
| --- | --- |
| `before` | Snapshot initial |
| `after` | Snapshot final |

### Options

| Option | Description |
| --- | --- |
| `-o, --output <file>` | Écrit les événements dans un nouveau fichier |
| `--pretty` | Indente le contenu JSON |
| `-h, --help` | Affiche l'aide de la commande |

### Détection simple

```bash
pnpm cli detect before.json after.json
```

### Export vers un fichier

```bash
pnpm cli detect before.json after.json --output events.json --pretty
```

Les snapshots doivent provenir de la même campagne et être fournis
dans l'ordre chronologique. Les dates identiques sont acceptées.
Un identifiant de faction différent provoque une erreur.

Sans export, le résultat est écrit sur stdout. Avec export, stdout reste vide.
Consulter le [guide des événements](./events.md) pour le format du résultat.

## Commande journal

La commande `journal` charge un ou plusieurs résultats JSON de `detect`
et génère une chronique de campagne en français.

### Syntaxe

```text
royal-chronicle journal <events-file> [events-file...] [options]
```

### Options

| Option | Description |
| --- | --- |
| `-o, --output <file>` | Écrit la chronique dans un nouveau fichier |
| `-h, --help` | Affiche l'aide de la commande |

### Génération simple

```bash
pnpm cli journal events.json
```

### Export de plusieurs intervalles

```bash
pnpm cli journal events-01.json events-02.json -o journal.md
```

Les intervalles sont triés automatiquement. Les doublons et chevauchements
sont refusés. L'option `--pretty` n'est pas disponible pour cette commande.
Sans export, le Markdown est écrit sur stdout. Avec export, stdout reste vide.
Consulter le [guide du journal](./journal.md) pour le processus complet.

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
- Refus des écritures dans la sauvegarde analysée par `extract`.
- Refus d'écraser un fichier existant.

Le répertoire de destination doit exister avant l'export.

La commande `detect` ne modifie pas les snapshots sources. Elle ne connaît
pas le répertoire de sauvegarde d’origine : choisir une destination hors
de ce répertoire.

La commande `journal` ne modifie pas les fichiers de détection sources.
Comme pour `detect`, choisir une destination hors des sauvegardes Kenshi.
