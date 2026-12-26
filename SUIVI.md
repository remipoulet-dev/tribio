# Suivi de Tribio

**Où on en est :** étape 1 faite, à essayer sur un PC Windows. L'étape 2 commencera après accord.

| Étape | Contenu | État |
| --- | --- | --- |
| 1 | Projet, dépôt et fenêtre vide qui s'ouvre | Faite, en attente d'accord |
| 2 | Moteur de tri avec tests, sans rien déplacer | À faire |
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
