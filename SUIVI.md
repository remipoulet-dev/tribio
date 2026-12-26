# Suivi de Tribio

**Où on en est :** étape 2 faite, en attente d'accord. L'ouverture de la fenêtre reste à essayer sur un PC Windows.

| Étape | Contenu | État |
| --- | --- | --- |
| 1 | Projet, dépôt et fenêtre vide qui s'ouvre | Faite |
| 2 | Moteur de tri avec tests, sans rien déplacer | Faite, en attente d'accord |
| 3 | Choix des dossiers et aperçu | À faire |
| 4 | Rangement réel, historique et annulation | À faire |
| 5 | Écrans Règles et Options | À faire |
| 6 | Guide, thèmes et icône | À faire |
| 7 | Installateur, essayé sur un autre PC | À faire |

## Étape 1 (26 décembre 2026)

**Fait**

- Cahier des charges, règles de travail et suivi écrits dans le dépôt.
- Application Electron minimale : une fenêtre « Tribio », sans aucun accès aux fichiers.
- Accès au réseau coupé pour toute l'application : Electron essayait de télécharger un dictionnaire d'orthographe sur Internet.

**Vérifié sous Linux**

- La fenêtre s'ouvre, affiche son texte et se ferme correctement.
- Aucune connexion ne part vers Internet, même au premier lancement.
- `contextIsolation` est activé et `nodeIntegration` désactivé.

**Pas encore vérifié**

- L'ouverture sur un vrai PC Windows.

## Étape 2 (26 décembre 2026)

**Fait**

- Moteur de tri dans `src/tri/` : il reçoit une liste de fichiers et répond où irait chacun, ou pourquoi il reste en place. Il ne lit pas le disque et ne déplace rien.
- Règles par défaut du cahier des charges, dans `src/tri/regles-par-defaut.js`.
- Propositions de dossiers par famille (`src/tri/familles.js`) : 2 fichiers sur un même sujet connu (plage, hôtel, voyage : « Vacances »), ou 3 fichiers qui partagent un mot. Les sujets connus sont dans `src/tri/themes.js`.
- Tests dans `test/`, avec des fichiers inventés. Pour les lancer : `npm test`.

**Choix faits, modifiables**

- Un mot est cherché au début des mots du nom, sans tenir compte des majuscules ni des accents : « facture » trouve « Factures_2026.pdf », mais pas « manufacture.pdf ».
- Une règle par mot s'applique à tous les types, même inconnus.
- Si plusieurs mots conviennent, le premier de la liste gagne.
- Si Tribio n'est pas sûr qu'un fichier est normal (caché, système...), il le laisse en place.
- Les familles sont repérées par les noms seulement : Tribio n'ouvre pas les fichiers et ne regarde que les dossiers choisis, sans les sous-dossiers.
- Une proposition acceptée devient une ou plusieurs règles par mot, modifiables comme les autres.

**À prévoir**

- Étape 3 : montrer les propositions de familles, à accepter ou refuser, avant l'aperçu.
- Étape 3 : lire les vrais dossiers et demander à Windows quels fichiers sont cachés ou système.
- Étape 3 : reprendre le style de la maquette, le logo choisi et la mention « Développé par Rémi Poulet-Denecque ».
- Étape 4 : repérer les fichiers ouverts ou bloqués au moment du rangement.
