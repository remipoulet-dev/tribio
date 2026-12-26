# Tribio

Application Windows qui range les fichiers du Bureau et des Téléchargements selon vos règles, avec aperçu et annulation.

Pour l'instant, Tribio analyse les dossiers choisis, montre un aperçu, range ce que tu coches et peut tout annuler. Les règles, les exceptions et la couleur se changent dans l'application. L'avancement est dans [SUIVI.md](SUIVI.md) et le projet complet dans [CAHIER_DES_CHARGES.md](CAHIER_DES_CHARGES.md).

## Ouvrir Tribio sur un PC Windows

À la fin du projet, un installateur évitera ces étapes. En attendant :

1. Installer [Node.js](https://nodejs.org) (version LTS), le programme qui fait tourner Tribio pendant sa création.
2. Sur la page GitHub du projet, cliquer sur **Code**, puis **Download ZIP**, et extraire le ZIP.
3. Ouvrir le dossier extrait qui contient `package.json`. Cliquer dans la barre d'adresse de l'Explorateur, écrire `cmd` et appuyer sur Entrée.
4. Dans la fenêtre noire, écrire `npm install`, puis `npm start`. Le premier lancement télécharge Electron et peut prendre quelques minutes.

Pour essayer sans que Tribio lise tes vrais fichiers, écrire `npm run essai` au lieu de `npm start` : il ouvre un faux PC rempli de fichiers inventés.
