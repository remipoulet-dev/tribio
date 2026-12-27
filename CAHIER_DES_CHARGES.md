# Cahier des charges de Tribio

> **Changement du 26 décembre 2026 :** le travail se fait sur GitHub, dans le dépôt `remipoulet-dev/tribio` (public depuis le 27 décembre 2026), et non plus dans `Documents/tribio`.
>
> **Ajout du 26 décembre 2026 :** Tribio se met à jour tout seul depuis les versions publiées sur GitHub. C'est son seul usage d'Internet, et rien n'est envoyé sur les fichiers de l'utilisateur.
>
> **Ajout du 26 décembre 2026 :** après l'analyse des dossiers à ranger, Tribio propose des dossiers qui regroupent les fichiers d'une même famille. Rien n'est créé sans l'accord de l'utilisateur. Deux modes : automatique (tout est préparé, il n'y a plus qu'à accepter) et personnalisé (plus de liberté).
>
> **Corbeille, décision du 26 décembre 2026 :** Tribio peut suggérer des fichiers à supprimer. Ceux que l'utilisateur coche lui-même vont à la Corbeille de Windows, jamais effacés pour de bon.
>
> Le reste du texte d'origine, ci-dessous, est inchangé.

On crée ensemble Tribio, une application Windows qui range les fichiers du Bureau, des Téléchargements et d'autres dossiers selon des règles choisies par l'utilisateur. Elle est pour moi et mes amies, chacune sur son PC. Réponds en français, simplement : je débute avec Git et le code.

## SÉCURITÉ (obligatoire)

- Ne jamais supprimer ni écraser un fichier. Si le nom existe déjà : "photo (1).jpg".
- Rien ne bouge avant que l'utilisateur ait validé l'aperçu.
- Chaque déplacement est noté et peut être annulé.
- Ne pas toucher aux raccourcis, dossiers, fichiers cachés ou système, ni aux téléchargements en cours.
- Laisser en place les fichiers ouverts ou bloqués, et le signaler.
- Ne pas fouiller dans les sous-dossiers.
- Tout reste sur le PC, rien n'est envoyé sur Internet.

## ÉCRANS DE LA VERSION 1

- Accueil : dossiers surveillés, nombre de fichiers à ranger, bouton Analyser
- Aperçu : liste "fichier → destination" avec cases à cocher, bouton Ranger
- Règles : destination par type, règles par mot dans le nom
- Historique : déplacements, bouton Annuler
- Options : dossiers, exceptions, thème clair ou sombre
- Guide au premier lancement

## TRI PAR DÉFAUT (modifiable)

- Images → Images
- PDF, Word, Excel, PowerPoint, texte → Documents
- Vidéos → Vidéos
- Musique → Musique
- exe, msi → Téléchargements/Installateurs
- zip, rar, 7z → Téléchargements/Archives
- Type inconnu → ne bouge pas

Priorité : exceptions, puis mot dans le nom (ex. "facture" → Documents/Factures), puis type.

## VERSION 2, PLUS TARD

Rangement automatique, icône près de l'horloge, lancement avec Windows, tri par date, taille ou ancienneté, partage des règles.

## TECHNIQUE

- Electron (HTML, CSS, JavaScript), installateur avec electron-builder.
- Logique de tri séparée de l'interface et testée.
- contextIsolation activé, nodeIntegration désactivé.
- Demander à Windows l'emplacement des dossiers, aucun chemin en dur.
- Tester sur un faux dossier, jamais sur mes vrais fichiers.

## GITHUB

- Dépôt "tribio" (public depuis le 27 décembre 2026) sur mon compte remipoulet-dev.
- Email Git : 374028725+remipoulet-dev@users.noreply.github.com, jamais mon adresse d'école.
- Après chaque étape : mettre à jour SUIVI.md, commit et push.
- Jamais de push --force, ni de mot de passe, clé ou fichier .env dans Git.
- Me demander avant de rendre le dépôt public, d'inviter quelqu'un ou de supprimer quelque chose.
- Recopier ces règles dans CLAUDE.md.

## ÉTAPES

1. Projet, dépôt et fenêtre vide qui s'ouvre
2. Moteur de tri avec tests, sans rien déplacer
3. Choix des dossiers et aperçu
4. Rangement réel, historique et annulation
5. Écrans Règles et Options
6. Guide, thèmes et icône
7. Installateur, essayé sur un autre PC

## POUR COMMENCER

Travaille dans un dossier de mon ordinateur : Documents/tribio (crée-le s'il n'existe pas). Écris ce texte dans CAHIER_DES_CHARGES.md, puis fais l'étape 1 seulement. Montre-moi le résultat, explique-le simplement et attends mon accord avant l'étape 2.
