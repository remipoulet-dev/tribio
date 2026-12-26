// Lit la liste des fichiers des dossiers à ranger. Lecture seule : rien n'est ouvert ni modifié,
// et les sous-dossiers ne sont pas fouillés.
const fs = require('node:fs/promises');
const path = require('node:path');
const { lireAttributsWindows } = require('./attributs-windows');

// Ailleurs que sous Windows (essais), seuls les noms commençant par un point sont cachés,
// et le moteur les reconnaît déjà.
const NORMAL = { estCache: false, estSysteme: false, estEnLigne: false };

async function decrire(dossier, element, attributs) {
  const fichier = {
    dossier,
    nom: element.name,
    estDossier: element.isDirectory(),
    estLien: element.isSymbolicLink(),
    ...attributs,
  };
  if (!element.isFile()) return fichier;
  try {
    const { size, mtimeMs, birthtimeMs } = await fs.stat(path.join(dossier, element.name));
    return { ...fichier, taille: size, modifieLe: mtimeMs, creeLe: birthtimeMs };
  } catch {
    return null; // le fichier a disparu entre-temps
  }
}

/**
 * Renvoie { fichiers, erreurs, attributsManquants }.
 * erreurs : les dossiers introuvables ou interdits.
 * attributsManquants : vrai si Windows n'a pas répondu pour au moins un fichier.
 */
async function lireDossiers(dossiers) {
  const contenus = [];
  const erreurs = [];
  for (const dossier of dossiers) {
    try {
      contenus.push([dossier, await fs.readdir(dossier, { withFileTypes: true })]);
    } catch {
      erreurs.push(dossier);
    }
  }

  const sousWindows = process.platform === 'win32';
  const attributs = sousWindows && contenus.length > 0
    ? await lireAttributsWindows(contenus.map(([dossier]) => dossier))
    : new Map();

  const lus = await Promise.all(contenus.flatMap(([dossier, elements]) => elements.map((element) => (
    decrire(dossier, element, sousWindows ? attributs.get(dossier)?.get(element.name) : NORMAL)
  ))));
  const fichiers = lus.filter((fichier) => fichier !== null);
  return { fichiers, erreurs, attributsManquants: fichiers.some((f) => f.estCache === undefined) };
}

module.exports = { lireDossiers };
