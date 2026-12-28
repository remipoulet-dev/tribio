# Règles pour travailler sur Tribio

Tribio est une application Windows (Electron) qui range les fichiers selon des règles choisies par l'utilisateur. Lire `CAHIER_DES_CHARGES.md` pour le détail et `SUIVI.md` pour savoir où on en est.

## Façon de travailler

- Répondre en français, simplement : la personne débute avec Git et le code.
- Faire une seule étape à la fois, montrer le résultat, l'expliquer et attendre l'accord avant la suivante.
- Tout le travail se fait sur GitHub : la personne change de PC, rien ne doit exister seulement en local.

## Sécurité (obligatoire)

- Ne jamais supprimer ni écraser un fichier. Si le nom existe déjà : "photo (1).jpg".
- Seule exception, décidée le 26 décembre 2026 : un fichier que l'utilisateur coche lui-même dans « À supprimer ? » va à la Corbeille de Windows. Rien n'est coché d'avance, jamais d'effacement définitif, et si la Corbeille refuse, le fichier reste en place et c'est signalé.
- Dossiers, demandé le 27 décembre 2026 : une annulation retire les dossiers que Tribio a créés lui-même (notés dans l'historique), seulement s'ils sont vides et sans suppression récursive. Jamais un autre dossier.
- Rien ne bouge avant que l'utilisateur ait validé l'aperçu.
- Chaque déplacement est noté et peut être annulé.
- Ne pas toucher aux raccourcis, dossiers, fichiers cachés ou système, ni aux téléchargements en cours.
- Laisser en place les fichiers ouverts ou bloqués, et le signaler.
- Ne pas fouiller dans les sous-dossiers.
- Les fichiers et ce que Tribio en sait restent sur le PC, rien n'est envoyé sur Internet.
- Seule exception au réseau coupé, demandée le 26 décembre 2026 : Tribio se met à jour depuis les versions publiées sur GitHub (`src/principal/mises-a-jour.js`). Jamais de clé GitHub dans l'application, jamais de redémarrage pendant un rangement.

## Technique

- Electron (HTML, CSS, JavaScript), installateur avec electron-builder.
- Logique de tri séparée de l'interface et testée.
- `contextIsolation` activé, `nodeIntegration` désactivé.
- Demander à Windows l'emplacement des dossiers, aucun chemin en dur.
- Déplacer un fichier seulement avec `src/principal/deplacer.js` : `fs.rename` de Node.js écrase la destination.
- Tester sur un faux dossier, jamais sur les vrais fichiers de la personne.

## GitHub

- Dépôt "tribio" sur le compte remipoulet-dev, rendu public par Rémi le 27 décembre 2026. Tout y est donc visible : jamais de vrai nom de fichier, de capture ou d'adresse d'une personne.
- Email Git : 374028725+remipoulet-dev@users.noreply.github.com, jamais l'adresse d'école. À régler avant le premier commit.
- Après chaque étape : mettre à jour `SUIVI.md`, commit et push.
- Les enregistrements sont au nom de Rémi seulement : ni co-auteur, ni mention de l'outil utilisé, dans les commits, les branches, les demandes de modification et les fichiers (demandé le 28 décembre 2026).
- Jamais de `push --force`, ni de mot de passe, clé ou fichier `.env` dans Git.
- Demander avant d'inviter quelqu'un ou de supprimer quelque chose.
