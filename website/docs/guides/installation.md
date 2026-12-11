---
sidebar_position: 1
title: Installation
---

# Installation

Royal Chronicle est une application en ligne de commande
développée en TypeScript.

## Prérequis

- Node.js 24.
- pnpm.
- Git.
- Une sauvegarde Kenshi compatible.

## Récupération du projet

```bash
git clone https://github.com/SandBox-Workshop/royal-chronicle.git
cd royal-chronicle
```

## Installation des dépendances

```bash
pnpm install --frozen-lockfile
```

## Compilation

```bash
pnpm build
```

Les fichiers compilés sont disponibles dans le répertoire `dist/`.

## Vérification

```bash
pnpm cli --help
```

Cette commande affiche les fonctionnalités disponibles.

## Emplacement des sauvegardes

Sous Windows, les sauvegardes Kenshi peuvent être situées dans :

```text
%LOCALAPPDATA%\kenshi\save
```

Chaque sauvegarde possède son propre répertoire contenant
notamment le fichier `quick.save` et le dossier `platoon`.

Royal Chronicle nécessite le chemin du répertoire de la sauvegarde,
et non celui du fichier `quick.save`.
