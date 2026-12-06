---
title: Format des sauvegardes Kenshi
description: Structure binaire observée de quick.save et des fichiers .platoon, et résultats de validation de Royal Chronicle.
---

# Format des sauvegardes Kenshi

Cette note de recherche accompagne l’issue nº 6 de Royal Chronicle. Elle décrit le format binaire observé sur quatre instantanés d’une même campagne modifiée, lus avec un prototype PowerShell. Le fichier manuel indique Kenshi 1.0.65 et une version binaire 15. Les tailles, l’ordre des champs et les résultats de lecture ci-dessous proviennent des relevés de cette campagne.

## Organisation d’une sauvegarde

Le corpus se trouve sous `%LOCALAPPDATA%/kenshi/save/`, avec un dossier par instantané. Le fichier `quick.save` contient les données globales et des enregistrements du monde. Les fichiers `platoon/*.platoon` contiennent les données des groupes et de leurs personnages. Les quatre instantanés étudiés utilisent `platoon/Sans-Nom_0.platoon` pour le groupe du joueur, y compris après le changement de nom de sa faction.

Les deux formats commencent par le même en-tête et une suite d’enregistrements. Sur les fichiers étudiés, `.platoon` se termine après le dernier enregistrement et `quick.save` contient ensuite quatre listes.

## Types primitifs et en-tête

Les valeurs multioctets sont en petit-boutiste. `u8` désigne un octet non signé, `u32` un entier non signé de 4 octets et `f32` un flottant IEEE 754 de 4 octets. Une chaîne se lit comme une longueur `u32` suivie d’exactement ce nombre d’octets UTF-8, sans terminateur consommé séparément. La longueur compte les octets, ce qui importe pour des noms comme « Sœur-Morte ».

| Offset | Type | Champ | Observé dans `Ysolde_Varn` |
|---|---|---|---|
| `0x00` | `u32` | Version du format | 15 dans les deux fichiers |
| `0x04` | `u32` | Compteur d’identifiants | 67 149 dans `quick.save`, 1 646 dans `.platoon` |
| `0x08` | `u32` | Nombre d’enregistrements | 2 298 dans `quick.save`, 57 dans `.platoon` |

Le premier enregistrement commence à `0x0C`. Le premier mot qui suit l’en-tête appartient à son préfixe. Le compteur d’identifiants est lu comme une valeur brute et son mode d’allocation reste à déterminer.

## Enregistrements et propriétés

Chaque enregistrement commence, dans l’ordre, par `préfixe:u32`, `type:u32`, `id:u32`, `nom:chaîne`, `sid:chaîne`, puis un `u32` de sens inconnu. Le préfixe peut être non nul. Le SID est l’identifiant textuel utilisé pour les jointures. Le curseur avance en lisant les champs et compteurs successifs. Les tailles affichées dans les relevés correspondent à la différence entre les positions de début et de fin.

Les sept groupes de propriétés suivants commencent chacun par un nombre d’entrées `u32`. Chaque entrée contient une clé sous forme de chaîne, puis la valeur indiquée.

| Ordre | Groupe | Valeur |
|---:|---|---|
| 1 | Booléens | `u8` brut |
| 2 | Flottants | `f32` |
| 3 | Entiers | `u32` dans le lecteur de validation |
| 4 | Vecteurs | Trois `f32`, dans l’ordre X, Y, Z |
| 5 | Quaternions | Quatre `f32`, lus dans l’ordre A, B, C, D |
| 6 | Chaînes | Chaîne UTF-8 préfixée par sa longueur |
| 7 | Références de fichiers | Chaîne de même encodage, par exemple la valeur de `content file` |

Un groupe vide occupe les quatre octets de son compteur. La section quaternion contient notamment la clé `rot`. Une référence de fichier observée est `content file = platoon/Herdsmen_9.platoon` sur un type 34. Cette propriété donne un chemin relatif dans la sauvegarde. La sélection automatique du bon groupe du joueur à partir de ces liens reste à établir pour les cas plus complexes.

### Références de données

Après les propriétés viennent les références de données. Lire le nombre de groupes (`u32`), puis pour chaque groupe la clé (chaîne) et le nombre de valeurs (`u32`). Chaque valeur contient un SID (chaîne) suivi de trois mots `u32` de métadonnées. Des groupes comme `mods` et `zones` utilisent ce bloc. Le sens des trois mots reste inconnu.

### Références d’enregistrements

Pour un type autre que 30, le dernier bloc commence par un nombre de références `u32`. Chaque référence contient, dans l’ordre, une clé (chaîne), un SID (chaîne), trois `f32` de position, quatre `f32` de rotation, un nombre de SID enfants (`u32`), puis autant de chaînes SID. Les 32 octets fixes après les deux chaînes incluent le compteur d’enfants. Chaque enfant ajoute sa propre longueur et ses octets UTF-8.

Dans le type 94 de Mauvaises Dents (ID 65 116), la clé `nest0` cible `44425-rebirth.mod` et la référence comporte un enfant `65117-quick.save-INGAME`, résolu vers un type 39. Le compteur d’enfants se trouve à `0x0116F404`, la chaîne enfant commence par sa longueur à `0x0116F408` et l’enregistrement suivant commence à `0x0116F423`.

### Type 30 et membres d’un groupe

Pour le type 30, le dernier bloc contient un nombre de membres `u32`, puis une entrée par membre. La propriété entière `char count` observée sur l’escouade manuelle vaut aussi 4. Le lecteur utilise le compteur du bloc pour parcourir les entrées.

| Ordre | Champ | Encodage |
|---:|---|---|
| 1 | SID du membre | Chaîne |
| 2 | SID de la définition d’origine (`BaseSID`) | Chaîne |
| 3 | Position | Trois `f32` X, Y, Z |
| 4 | Rotation | Quatre `f32` A, B, C, D |
| 5 | Nombre de références | `u32` |
| 6 | Références | Autant de chaînes SID |

Les références d’un membre se résolvent par SID dans l’index des enregistrements du fichier. Dans le `.platoon` manuel, les 24 références directes des quatre membres ont été résolues. Chaque membre pointe vers le type 25 (nom, statistiques et compétences), 36 (état et handle), 41 (inventaire), 57 (santé), 66 (apparence) et 67 (IA et tâches). Le type 42 apparaît dans les données d’objets et d’équipements. Ces rôles décrivent les exemples inspectés. Ils ne constituent pas une cartographie de toutes les propriétés.

Pour Ysolde Varn, le membre `1587-Sans-Nom_0.platoon-INGAME` a pour définition `5030162-Universal Wasteland Expansion.mod`. Il pointe entre autres vers `1589-Sans-Nom_0.platoon-INGAME` (type 25) et `1607-Sans-Nom_0.platoon-INGAME` (type 36). La norme proche de 1 des quatre composantes relevées pour chaque membre appuie l’interprétation en quaternion.

## Quatre listes finales de quick.save

Immédiatement après les enregistrements, lire quatre blocs successifs. Chacun commence par un compteur `u32` suivi d’autant de valeurs `u32`. Il occupe `4 + 4 × compteur` octets. Dans le relevé détaillé de `Ysolde_Varn`, chaque liste commence à 1 et ses valeurs sont strictement croissantes, avec des trous possibles. Les positions de fin sont exclusives.

| Liste | Début | Valeurs | Min. | Max. | Octets avec compteur | Fin |
|---:|---|---:|---:|---:|---:|---|
| 1 | `0x01594FD7` | 1 075 | 1 | 1 103 | 4 304 | `0x015960A7` |
| 2 | `0x015960A7` | 572 | 1 | 727 | 2 292 | `0x0159699B` |
| 3 | `0x0159699B` | 106 148 | 1 | 110 357 | 424 596 | `0x015FE42F` |
| 4 | `0x015FE42F` | 39 514 | 1 | 42 182 | 158 060 | `0x01624D9B` |

Ces blocs représentent 589 252 octets, soit 147 309 mots de 32 bits dont quatre compteurs. La troisième liste dépasse 100 000 valeurs. Cette valeur était une limite du prototype et la borne pertinente pour parcourir les listes est le nombre d’octets disponibles. Le rôle des quatre listes et le domaine de leurs valeurs restent inconnus.

## Identité des personnages entre sauvegardes

Dans les enregistrements d’état de type 36, le handle est formé des propriétés entières `handleCS`, `handleS`, `handleC`, `handleI` et `handleTYPE`, dans cet ordre. Les cinq valeurs concordent sur les 14 observations des quatre personnages. Certaines dépassent la plage d’un entier signé 32 bits et doivent conserver leur valeur non signée.

| Personnage | Tuple `CS:S:C:I:TYPE` | Instantanés |
|---|---|---:|
| Ysolde Varn | `228515632:1348632832:1:1:1` | 4 |
| Sœur-Morte | `228515632:3698242304:1:2:1` | 4 |
| Stma | `228515632:3428222720:1:3:1` | 4 |
| Vone | `228515632:3714477568:1:4:1` | 2 |

Pour Ysolde Varn, les ID de statistiques sont 1322, 1428, 1528 et 1589 dans l’ordre chronologique. Les ID d’état sont 1347, 1447, 1548 et 1607 et les préfixes numériques du SID de membre sont 1320, 1426, 1526 et 1587. Le `BaseSID` désigne une définition d’origine potentiellement partagée. Pour rapprocher les personnages entre instantanés dans Royal Chronicle, la clé proposée associe l’identité de la campagne au tuple complet du handle.

## Données globales du joueur

Le type 56 de `quick.save` regroupe les données globales utilisées pour la chronologie. Dans le fichier manuel, son ID est 65 430.

| Groupe | Clés | Valeurs dans `Ysolde_Varn` |
|---|---|---|
| Entiers | `time day`, `time hour`, `time minute` | 12, 8, 58 |
| Entiers | `members`, `squads`, `player money` | 4, 1, 2 855 cats |
| Chaînes | `pfaction name`, `area`, `version` | Les Charognards, Zone Frontalière, 1.0.65 |
| Vecteurs | `pos` | X −61744,76, Y 424,392, Z 16373,53 |
| Références de données | `mods`, `zones` | Listes de valeurs associées aux mods et aux zones |
| Entiers | `selected_characterCS`, `selected_characterS`, `selected_characterC`, `selected_characterI`, `selected_characterTYPE` | Tuple correspondant à Ysolde Varn |

La trésorerie de 2 855 cats correspond à l’affichage observé en jeu. Dans ce même fichier, la faction Les Charognards apparaît en type 37 (ID 64 743) et l’escouade `Sans-Nom_0` en type 34 (ID 64 745).

## Huit validations structurelles

Une lecture complète atteint le nombre d’enregistrements déclaré, consomme les blocs finaux attendus selon le fichier et termine exactement à la fin du fichier. Les résultats ci-dessous reprennent les sorties historiques du lecteur final.

| Instantané | Fichier | Enregistrements lus / déclarés | Octets lus / taille |
|---|---|---:|---:|
| `autosave1` | `platoon/Sans-Nom_0.platoon` | 52 / 52 | 38 637 / 38 637 |
| `autosave2` | `platoon/Sans-Nom_0.platoon` | 47 / 47 | 35 343 / 35 343 |
| `autosave0` | `platoon/Sans-Nom_0.platoon` | 57 / 57 | 41 453 / 41 453 |
| `Ysolde_Varn` | `platoon/Sans-Nom_0.platoon` | 57 / 57 | 41 257 / 41 257 |
| `autosave1` | `quick.save` | 1 953 / 1 953 | 22 345 480 / 22 345 480 |
| `autosave2` | `quick.save` | 2 139 / 2 139 | 22 813 120 / 22 813 120 |
| `autosave0` | `quick.save` | 2 133 / 2 133 | 22 839 605 / 22 839 605 |
| `Ysolde_Varn` | `quick.save` | 2 298 / 2 298 | 23 219 611 / 23 219 611 |
| **Total** | **8 fichiers** | **8 736 / 8 736** | **91 374 506 / 91 374 506** |

Bilan des huit lectures finales — zéro erreur signalée et zéro octet restant.

| Instantané | Liste 1 | Liste 2 | Liste 3 | Liste 4 |
|---|---:|---:|---:|---:|
| `autosave1` | 752 | 553 | 85 981 | 31 901 |
| `autosave2` | 935 | 554 | 93 163 | 34 451 |
| `autosave0` | 930 | 554 | 97 158 | 36 629 |
| `Ysolde_Varn` | 1 075 | 572 | 106 148 | 39 514 |

### Cohérence de la chronologie

| Instantané | Jour et heure extraits | Faction | Région | Cats | Membres | Escouades |
|---|---|---|---|---:|---:|---:|
| `autosave1` | J11, 14 h 28 | Sans-Nom | Fierté d’Okran | 2 855 | 3 | 1 |
| `autosave2` | J12, 00 h 46 | Les Charognards | Zone Frontalière | 2 855 | 3 | 1 |
| `autosave0` | J12, 03 h 43 | Les Charognards | Zone Frontalière | 2 855 | 4 | 1 |
| `Ysolde_Varn` | J12, 08 h 58 | Les Charognards | Zone Frontalière | 2 855 | 4 | 1 |

Le changement de nom et de région est observé entre les deux premiers instantanés. Vone apparaît pour la première fois dans `autosave0`. La comparaison situe ces événements entre deux sauvegardes successives. Leur heure exacte reste inconnue.

## Limites

- La validation porte sur huit fichiers issus d’une seule campagne modifiée. La compatibilité avec d’autres versions du jeu, d’autres configurations de mods et d’autres variantes de sauvegarde reste à établir.
- La lecture intégrale valide le découpage binaire sur le corpus. Le sens du préfixe et du mot après le SID, des trois métadonnées de référence et des listes finales reste ouvert. Plusieurs types de `quick.save` restent sans rôle établi, dont les types 9, 21, 28, 38, 40 et 108.
- Le signe métier des propriétés lues comme `u32`, la convention d’axes, les unités de position et l’ordre sémantique des composantes du quaternion restent à établir.
- Les trois champs temporels produisent une chronologie cohérente. Leur correspondance exacte avec l’horloge de l’interface reste à confirmer.
- La stabilité des handles est observée dans cette campagne. Leur comportement après renommage d’un personnage, transfert entre escouades ou import de partie reste inconnu.

Source des relevés et résultats historiques — [Extraire les données Kenshi](chatgpt-conversation://6b1532db-a350-83eb-ae76-a15c1d7e3a02).
