# Tribio

Application Windows qui range les fichiers du Bureau et des Téléchargements selon vos règles, avec aperçu et annulation.

Pour l'instant, Tribio analyse les dossiers choisis, montre un aperçu, range ce que tu coches et peut tout annuler. Les règles, les exceptions, le thème et la couleur se changent dans l'application. L'avancement est dans [SUIVI.md](SUIVI.md) et le projet complet dans [CAHIER_DES_CHARGES.md](CAHIER_DES_CHARGES.md).

## Ce que montrent les photos

Tribio regarde aussi les images pour les ranger : plage, animaux, nourriture, captures d'écran, papiers… Tout se passe sur le PC, aucune image n'est envoyée, et il ne cherche pas à savoir qui est sur la photo. Quand il hésite, il range par date. Cela se coupe dans Options.

Le modèle utilisé est CLIP ViT-B/32 d'OpenAI ([licence MIT](modele/LICENCE.txt)), exécuté par ONNX Runtime.

## En images

Ces images montrent de faux fichiers.

**L'accueil** : les dossiers que Tribio propose.

![Accueil de Tribio](docs/images/accueil-automatique.png)

**L'aperçu** : la photo en grand, et où ira chaque fichier. Rien ne bouge avant l'accord de l'utilisateur.

![Aperçu du rangement](docs/images/apercu.png)

**Les règles** : chacune montre un exemple de ce qu'elle fait.

![Écran Règles](docs/images/regles.png)

**Le thème clair**

![Accueil en thème clair](docs/images/accueil-clair.png)

## Installer Tribio

1. Ouvrir [la dernière version](https://github.com/remipoulet-dev/tribio/releases/latest) et télécharger `Tribio-Setup-….exe`.
2. L'ouvrir. Si Windows affiche « Windows a protégé votre ordinateur », cliquer sur **Informations complémentaires**, puis **Exécuter quand même**.
3. Au premier lancement, choisir **Essayer avec de faux fichiers** pour découvrir sans risque.

Ensuite, Tribio se met à jour tout seul : quand une nouvelle version est publiée dans Releases, il la télécharge et l'installe à la fermeture. C'est son seul usage d'Internet.

Pour désinstaller : Paramètres de Windows, **Applications**, **Applications installées**, Tribio, **Désinstaller**.

## Ouvrir Tribio depuis le code

1. Installer [Node.js](https://nodejs.org) (version LTS), le programme qui fait tourner Tribio pendant sa création.
2. Sur la page GitHub du projet, cliquer sur **Code**, puis **Download ZIP**, et extraire le ZIP.
3. Ouvrir le dossier extrait qui contient `package.json`. Cliquer dans la barre d'adresse de l'Explorateur, écrire `cmd` et appuyer sur Entrée.
4. Dans la fenêtre noire, écrire `npm install`, puis `npm start`. Le premier lancement télécharge Electron et peut prendre quelques minutes.

Pour essayer sans que Tribio lise tes vrais fichiers, écrire `npm run essai` au lieu de `npm start` : il ouvre un faux PC rempli de fichiers inventés.
