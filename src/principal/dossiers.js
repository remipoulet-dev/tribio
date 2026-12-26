// Les dossiers à ranger : ceux de Windows (Bureau, Téléchargements) et ceux ajoutés à la main.
const path = require('node:path');
const { memeDossier } = require('../tri/noms');

const CLES_ELECTRON = {
  bureau: 'desktop',
  telechargements: 'downloads',
  images: 'pictures',
  documents: 'documents',
  videos: 'videos',
  musique: 'music',
};

// Demande à Windows où se trouvent les dossiers. Un dossier introuvable est simplement absent.
function lireEmplacements(app) {
  const emplacements = {};
  for (const [nom, cle] of Object.entries(CLES_ELECTRON)) {
    try {
      emplacements[nom] = app.getPath(cle);
    } catch { /* Windows ne connaît pas ce dossier */ }
  }
  return emplacements;
}

function listerDossiers(reglages, emplacements) {
  const deWindows = [['bureau', 'Bureau'], ['telechargements', 'Téléchargements']]
    .filter(([id]) => emplacements[id])
    .map(([id, nom]) => ({ id, nom, chemin: emplacements[id], actif: reglages.dossiers[id], ajoute: false }));
  const ajoutes = reglages.ajoutes.map(({ chemin, actif }) => ({
    id: chemin, nom: path.basename(chemin), chemin, actif, ajoute: true,
  }));
  return [...deWindows, ...ajoutes];
}

function estDans(dossier, parent) {
  const relatif = path.relative(parent.toLowerCase(), dossier.toLowerCase());
  return relatif === '' || (!relatif.startsWith('..') && !path.isAbsolute(relatif));
}

// Renvoie la raison de refuser un dossier choisi à la main, ou null.
// Ranger Windows ou des programmes pourrait les empêcher de fonctionner.
function raisonDeRefuser(chemin, dejaListes, env = process.env) {
  if (dejaListes.some((dossier) => memeDossier(dossier.chemin, chemin))) return 'deja-present';
  if (path.parse(chemin).root === chemin) return 'disque-entier';
  const reserves = [env.SystemRoot, env.ProgramFiles, env['ProgramFiles(x86)'], env.ProgramData, env.APPDATA, env.LOCALAPPDATA];
  if (reserves.some((reserve) => reserve && estDans(chemin, reserve))) return 'dossier-systeme';
  return null;
}

module.exports = { lireEmplacements, listerDossiers, raisonDeRefuser };
