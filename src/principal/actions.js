// Ce que la fenêtre a le droit de demander. Rien ici ne déplace ni ne modifie les fichiers rangés.
const { app, dialog, ipcMain, BrowserWindow } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { creerReglesParDefaut } = require('../tri/regles-par-defaut');
const { lireEmplacements, listerDossiers, raisonDeRefuser } = require('./dossiers');
const { lireReglages, ecrireReglages } = require('./reglages');
const { lireDossiers } = require('./lecture');
const { construireApercu } = require('./apercu');

function brancherActions(page) {
  const adresse = pathToFileURL(page).href;
  const fichierReglages = path.join(app.getPath('userData'), 'reglages.json');
  const emplacements = lireEmplacements(app);
  const regles = creerReglesParDefaut();
  let reglages = lireReglages(fichierReglages);
  let lecture = { fichiers: [], erreurs: [], attributsManquants: false };

  function repondre(nom, action) {
    ipcMain.handle(nom, (evenement, ...valeurs) => {
      if (evenement.senderFrame?.url !== adresse) throw new Error('Demande refusée');
      return action(evenement, ...valeurs);
    });
  }

  function enregistrer(nouveaux) {
    ecrireReglages(fichierReglages, nouveaux);
    reglages = nouveaux;
  }

  function apercu(choix) {
    const dossiers = listerDossiers(reglages, emplacements);
    return {
      mode: reglages.mode,
      dossiers: dossiers.map((d) => ({ ...d, erreur: d.actif && lecture.erreurs.includes(d.chemin) })),
      attributsManquants: lecture.attributsManquants,
      ...construireApercu({ fichiers: lecture.fichiers, regles, emplacements, choix: choix ?? {} }),
    };
  }

  repondre('tribio:analyser', async (_evenement, choix) => {
    const actifs = listerDossiers(reglages, emplacements).filter((d) => d.actif);
    lecture = await lireDossiers(actifs.map((d) => d.chemin));
    return apercu(choix);
  });

  repondre('tribio:apercu', (_evenement, choix) => apercu(choix));

  repondre('tribio:changer-mode', (_evenement, mode) => {
    enregistrer({ ...reglages, mode: mode === 'perso' ? 'perso' : 'auto' });
  });

  repondre('tribio:activer-dossier', (_evenement, id, actif) => {
    if (Object.hasOwn(reglages.dossiers, id)) {
      enregistrer({ ...reglages, dossiers: { ...reglages.dossiers, [id]: actif === true } });
    } else {
      enregistrer({
        ...reglages,
        ajoutes: reglages.ajoutes.map((d) => (d.chemin === id ? { ...d, actif: actif === true } : d)),
      });
    }
  });

  // Renvoie null si tout va bien ou si l'utilisateur annule, sinon la raison du refus.
  repondre('tribio:ajouter-dossier', async (evenement) => {
    const { canceled, filePaths } = await dialog.showOpenDialog(BrowserWindow.fromWebContents(evenement.sender), {
      title: 'Choisir un dossier à ranger',
      buttonLabel: 'Ajouter',
      properties: ['openDirectory'],
    });
    if (canceled || filePaths.length === 0) return null;
    const [chemin] = filePaths;
    const refus = raisonDeRefuser(chemin, listerDossiers(reglages, emplacements));
    if (refus) return refus;
    enregistrer({ ...reglages, ajoutes: [...reglages.ajoutes, { chemin, actif: true }] });
    return null;
  });

  // Le dossier quitte seulement la liste de Tribio, il reste intact sur le PC.
  repondre('tribio:retirer-dossier', (_evenement, id) => {
    enregistrer({ ...reglages, ajoutes: reglages.ajoutes.filter((d) => d.chemin !== id) });
  });
}

module.exports = { brancherActions };
