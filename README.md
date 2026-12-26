# Tribio

Application Windows qui range les fichiers du Bureau et des Téléchargements selon vos règles, avec aperçu et annulation.

Pour l'instant, Tribio analyse les dossiers choisis, montre un aperçu, range ce que tu coches et peut tout annuler. Les règles, les exceptions, le thème et la couleur se changent dans l'application. L'avancement est dans [SUIVI.md](SUIVI.md) et le projet complet dans [CAHIER_DES_CHARGES.md](CAHIER_DES_CHARGES.md).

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

1. Se connecter à GitHub, ouvrir le dernier essai réussi dans [Actions](https://github.com/remipoulet-dev/tribio/actions/workflows/essai-windows.yml) et télécharger `Tribio-Setup-….exe`, tout en bas de la page. Plus tard, il sera dans [Releases](https://github.com/remipoulet-dev/tribio/releases).
2. L'ouvrir. Si Windows affiche « Windows a protégé votre ordinateur », cliquer sur **Informations complémentaires**, puis **Exécuter quand même**.
3. Au premier lancement, choisir **Essayer avec de faux fichiers** pour découvrir sans risque.

Ensuite, Tribio se met à jour tout seul : quand une nouvelle version est publiée dans Releases, il la télécharge et l'installe à la fermeture. Cela ne marche que si le dépôt est public. C'est son seul usage d'Internet.

Pour désinstaller : Paramètres de Windows, **Applications**, **Applications installées**, Tribio, **Désinstaller**.

## Ouvrir Tribio depuis le code

1. Installer [Node.js](https://nodejs.org) (version LTS), le programme qui fait tourner Tribio pendant sa création.
2. Sur la page GitHub du projet, cliquer sur **Code**, puis **Download ZIP**, et extraire le ZIP.
3. Ouvrir le dossier extrait qui contient `package.json`. Cliquer dans la barre d'adresse de l'Explorateur, écrire `cmd` et appuyer sur Entrée.
4. Dans la fenêtre noire, écrire `npm install`, puis `npm start`. Le premier lancement télécharge Electron et peut prendre quelques minutes.

Pour essayer sans que Tribio lise tes vrais fichiers, écrire `npm run essai` au lieu de `npm start` : il ouvre un faux PC rempli de fichiers inventés.
