---
sidebar_position: 5
title: Journal de campagne
---

# Journal de campagne

Royal Chronicle génère une chronique Markdown en français à partir des
changements observés entre les sauvegardes d'une campagne Kenshi.
La génération est locale et déterministe.

## Préparer les snapshots

Extraire trois sauvegardes successives de la même campagne :

```bash
pnpm cli extract "<save-1>" -o snapshot-01.json
pnpm cli extract "<save-2>" -o snapshot-02.json
pnpm cli extract "<save-3>" -o snapshot-03.json
```

## Détecter les changements

```bash
pnpm cli detect snapshot-01.json snapshot-02.json -o events-01.json
pnpm cli detect snapshot-02.json snapshot-03.json -o events-02.json
```

## Générer la chronique

```bash
pnpm cli journal events-01.json events-02.json -o journal.md
```

Omettre `-o journal.md` pour afficher le résultat sur stdout.
Le répertoire de destination doit exister et le fichier ne doit pas exister.

## Organisation du journal

Chaque section correspond à un intervalle entre deux relevés.
Les onze types d'événements sont traduits en phrases françaises.
Les intervalles sans changement sont conservés et les périodes non couvertes
sont signalées. Les intervalles en double ou qui se chevauchent sont refusés.

## Exemple réel

La campagne d'Ysolde Varn a produit les observations suivantes :

### Jour 11, 14h28 — Jour 12, 00h46

La faction Sans-Nom porte désormais le nom de Les Charognards.

La zone indiquée dans les registres passe de Fierté d'Okran à Zone Frontalière.

### Jour 12, 00h46 — Jour 12, 03h43

Vone apparaît parmi les membres de l’escouade Sans-Nom\_0.

### Jour 12, 03h43 — Jour 12, 08h58

Aucun changement détecté entre ces deux relevés.

## Limites

- Utiliser exclusivement des résultats de la même campagne : leur origine
  commune ne peut pas être garantie par le moteur.
- Les heures indiquent les bornes des observations, pas l'instant des actions.
- L'ordre réel des événements à l'intérieur d'un intervalle reste inconnu.
- Une absence de changement détecté ne signifie pas une absence d'activité.
- Certains noms d'escouade sont des identifiants techniques.
- Aucun dialogue, motif ou événement non observé n'est inventé.

Voir aussi le [guide des événements](./events.md) et le
[guide de la CLI](./cli.md).
