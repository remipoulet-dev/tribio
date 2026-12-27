// Ce que la fenêtre a le droit de demander.
const { app, dialog, ipcMain, nativeTheme, shell, BrowserWindow } = require('electron');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { verifierRegles } = require('../tri/regles-choisies');
const { version } = require('../../package.json');
const { lireEmplacements, listerDossiers, raisonDeRefuser } = require('./dossiers');
const { PREFERENCES, lireReglages, ecrireReglages } = require('./reglages');
const { lireDossiers } = require('./lecture');
const { construireApercu } = require('./apercu');
const { chercherCopies } = require('./copies');
const { fichiersProposables, proposerSuppressions } = require('../tri/suppressions');
const { trouverType } = require('../tri/moteur');
const { nomsTrouves, listerRegles } = require('../tri/regles-pretes');
const { marquerRefuses, noterRefus } = require('./refus');
const { miniature } = require('./miniatures');
const { Regard } = require('./regard');
const { Historique } = require('./historique');
const { ranger, annuler } = require('./rangement');
const { suivreMisesAJour } = require('./mises-a-jour');

let occupe = false; // vrai pendant que des fichiers bougent

// dossierEssai : l'emplacement du faux PC en mode essai, sinon null.
function brancherActions(page, dossierEssai = null) {
  const adresse = pathToFileURL(page).href;
  const fichierReglages = path.join(app.getPath('userData'), 'reglages.json');
  const emplacements = lireEmplacements(app);
  const nomsDuCompte = [os.userInfo().username, path.basename(app.getPath('home'))]; // reste sur le PC
  let reglages = lireReglages(fichierReglages);
  let lecture = { fichiers: [], erreurs: [], attributsManquants: false };
  let suppressions = [];
  let dernierApercu = null;
  const historique = new Historique(path.join(app.getPath('userData'), 'historique.json'));

  const prevenir = (nom, valeur) => BrowserWindow.getAllWindows().forEach((fenetre) => fenetre.webContents.send(nom, valeur));
  const regard = new Regard(path.join(app.getPath('userData'), 'images-vues.json'), (etat) => prevenir('tribio:images', etat));

  // Continue après la réponse à la fenêtre, qui est prévenue de l'avancée.
  // Une photo gardée seulement en ligne (OneDrive) serait téléchargée : on n'y touche pas.
  const regarderImages = () => regard.regarder(reglages.images !== 'regarder' ? [] : fichiersProposables(lecture.fichiers, reglages.regles)
    .filter((f) => f.estEnLigne === false && trouverType(f.nom, reglages.regles.types)?.nom === 'Images'));
  const avecVues = (fichiers) => (reglages.images === 'regarder' ? fichiers.map((f) => ({ ...f, vue: regard.vue(f) })) : fichiers);

  function repondre(nom, action) {
    ipcMain.handle(nom, (evenement, ...valeurs) => {
      if (evenement.senderFrame?.url !== adresse) throw new Error('Demande refusée');
      return action(evenement, ...valeurs);
    });
  }

  // La page suit ce choix, comme si c'était celui de Windows (voir « light-dark » dans style.css).
  const appliquerTheme = () => { nativeTheme.themeSource = reglages.theme === 'clair' ? 'light' : 'dark'; };
  appliquerTheme();

  function enregistrer(nouveaux) {
    ecrireReglages(fichierReglages, nouveaux);
    reglages = nouveaux;
  }

  function apercu(choix) {
    const dossiers = listerDossiers(reglages, emplacements);
    dernierApercu = {
      version,
      essai: dossierEssai !== null,
      ...Object.fromEntries(Object.keys(PREFERENCES).map((nom) => [nom, reglages[nom]])),
      regles: reglages.regles,
      listeRegles: listerRegles(fichiersProposables(lecture.fichiers, reglages.regles), reglages.regles),
      dossiers: dossiers.map((d) => ({ ...d, erreur: d.actif && lecture.erreurs.includes(d.chemin) })),
      attributsManquants: lecture.attributsManquants,
      refus: { fichiers: reglages.refus.fichiers.length, familles: reglages.refus.familles },
      ...construireApercu({
        fichiers: avecVues(marquerRefuses(lecture.fichiers, reglages.refus)),
        regles: reglages.regles,
        emplacements,
        choix: choix ?? {},
        suppressions,
        famillesRefusees: reglages.refus.familles,
        nomsDuCompte,
      }),
    };
    return dernierApercu;
  }

  repondre('tribio:analyser', async (_evenement, choix) => {
    const actifs = listerDossiers(reglages, emplacements).filter((d) => d.actif);
    lecture = await lireDossiers(actifs.map((d) => d.chemin));
    const proposables = fichiersProposables(lecture.fichiers, reglages.regles);
    suppressions = proposerSuppressions({
      proposables, groupesDeCopies: await chercherCopies(proposables), maintenant: Date.now(),
    });
    regarderImages();
    return apercu(choix);
  });

  repondre('tribio:apercu', (_evenement, choix) => apercu(choix));

  // Un seul rangement à la fois, pour que l'historique reste juste.
  async function seul(action) {
    if (occupe) throw new Error('Un rangement est déjà en cours');
    occupe = true;
    try {
      await regard.arreter(); // une image ouverte ne pourrait pas être déplacée
      return await action();
    } finally {
      occupe = false;
    }
  }

  // « enJeu » : les fichiers du seul dossier à ranger, ou rien pour tout ranger.
  // La fenêtre envoie seulement ce qui est coché. Les destinations viennent du dernier aperçu :
  // ce qui est rangé est donc exactement ce qui a été montré.
  repondre('tribio:ranger', (_evenement, coches, aJeter, enJeu) => seul(async () => {
    const jeter = new Set(aJeter);
    const garder = new Set(coches);
    const concernes = enJeu === undefined ? null : new Set(enJeu);
    const possibles = dernierApercu.deplacements.filter((d) => !jeter.has(d.source) && (concernes?.has(d.source) ?? true));
    // Ce qui reste décoché est un refus. Sans rien de coché, on jette seulement : ce n'est pas un choix.
    const laisses = garder.size > 0 ? possibles.filter((d) => !garder.has(d.source)) : [];
    if (garder.size > 0) {
      // Les dossiers pas encore rangés ne sont pas des refus.
      const montre = concernes === null ? dernierApercu : {
        deplacements: possibles,
        familles: dernierApercu.familles.filter((f) => possibles.some((d) => d.regle.famille === f.id)),
      };
      enregistrer({ ...reglages, refus: noterRefus({ refus: reglages.refus, laisses, apercu: montre, fichiers: lecture.fichiers }) });
    }
    const resultat = await ranger({
      deplacements: possibles.filter((d) => garder.has(d.source)),
      suppressions: dernierApercu.suppressions.filter((s) => jeter.has(s.source)),
      historique,
      mettreALaCorbeille: (chemin) => shell.trashItem(chemin),
    });
    return { ...resultat, laisses: laisses.length };
  }));

  // Seulement pour le vrai Tribio installé, ni en mode essai ni pendant le développement.
  let versionPrete = null;
  const suivi = app.isPackaged && dossierEssai === null ? suivreMisesAJour((prete) => {
    versionPrete = prete;
    prevenir('tribio:version-prete', prete);
  }) : null;
  repondre('tribio:version-prete', () => versionPrete);

  // Renvoie false si ce n'est pas le moment : on ne redémarre jamais pendant un rangement.
  repondre('tribio:installer-mise-a-jour', () => {
    if (occupe || versionPrete === null) return false;
    suivi.installer();
    return true;
  });

  // Ferme Tribio et le rouvre, avec de faux fichiers ou avec les vrais.
  repondre('tribio:changer-essai', (_evenement, essai) => {
    if (occupe) throw new Error('Un rangement est en cours');
    const options = process.argv.slice(1).filter((option) => option !== '--essai');
    suivi?.remettreAPlusTard(); // sinon l'installation et la réouverture se gêneraient
    app.relaunch({ args: essai === true ? [...options, '--essai'] : options });
    app.quit();
  });

  repondre('tribio:ouvrir-essai', async () => { if (dossierEssai) await shell.openPath(dossierEssai); });

  // Propose à nouveau un fichier refusé, ou tout si aucun n'est précisé.
  repondre('tribio:reproposer', (_evenement, source) => {
    const refus = source === undefined
      ? { fichiers: [], familles: [] }
      : { ...reglages.refus, fichiers: reglages.refus.fichiers.filter((f) => f.source !== source) };
    enregistrer({ ...reglages, refus });
  });

  // Seulement pour les images du dernier aperçu.
  repondre('tribio:miniature', (_evenement, source, grande) => (
    miniature([...dernierApercu.deplacements, ...dernierApercu.suppressions].find((f) => f.source === source), grande === true)
  ));

  repondre('tribio:historique', () => historique.lister());

  repondre('tribio:annuler', (_evenement, idLot, idElement) => (
    seul(() => annuler({ historique, idLot, idElement }))
  ));

  repondre('tribio:changer-preference', (_evenement, nom, valeur) => {
    if (!Object.hasOwn(PREFERENCES, nom) || !PREFERENCES[nom].includes(valeur)) throw new Error('Préférence inconnue');
    enregistrer({ ...reglages, [nom]: valeur });
    appliquerTheme();
    if (nom === 'images') regarderImages();
  });

  // Pendant qu'une règle s'écrit : les fichiers déjà analysés qu'elle concernerait.
  repondre('tribio:essayer-mots', (_evenement, mots) => (
    nomsTrouves(fichiersProposables(lecture.fichiers, reglages.regles), mots.map(String))
  ));

  // Renvoie null si les règles sont enregistrées, sinon la raison du refus (et rien ne change).
  repondre('tribio:changer-regles', (_evenement, voulues) => {
    const { regles, probleme } = verifierRegles(voulues);
    if (probleme) return probleme;
    enregistrer({ ...reglages, regles });
    return null;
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

module.exports = { brancherActions, estOccupe: () => occupe };
