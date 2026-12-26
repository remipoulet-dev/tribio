// Cherche les copies exactes. Pour en être sûr, il faut comparer le contenu : Tribio lit donc,
// sur le PC et sans rien garder, les fichiers qui ont exactement la même taille.
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const TAILLE_MAXIMUM = 500 * 1024 * 1024; // au-delà, la lecture serait trop longue
const DEBUT = 64 * 1024;

const cache = new Map(); // empreintes déjà calculées, pour les analyses suivantes

async function empreinte(fichier, fin) {
  const chemin = path.join(fichier.dossier, fichier.nom);
  const cle = `${chemin}|${fichier.taille}|${fichier.modifieLe}|${fin}`;
  if (!cache.has(cle)) {
    const calcul = createHash('sha256');
    try {
      for await (const morceau of fs.createReadStream(chemin, { end: fin - 1 })) calcul.update(morceau);
    } catch {
      return null; // illisible : on ne peut rien affirmer
    }
    cache.set(cle, calcul.digest('hex'));
  }
  return cache.get(cle);
}

async function regrouper(fichiers, fin) {
  const groupes = new Map();
  for (const fichier of fichiers) {
    const valeur = await empreinte(fichier, fin);
    if (valeur === null) continue;
    if (!groupes.has(valeur)) groupes.set(valeur, []);
    groupes.get(valeur).push(fichier);
  }
  return [...groupes.values()].filter((groupe) => groupe.length > 1);
}

// Renvoie des groupes de fichiers au contenu identique.
async function chercherCopies(fichiers) {
  const parTaille = Map.groupBy(
    fichiers.filter((f) => f.taille > 0 && f.taille <= TAILLE_MAXIMUM && !f.estEnLigne),
    (f) => f.taille,
  );
  const copies = [];
  for (const [taille, groupe] of parTaille) {
    if (groupe.length < 2) continue;
    for (const memeDebut of await regrouper(groupe, Math.min(DEBUT, taille))) {
      copies.push(...(taille <= DEBUT ? [memeDebut] : await regrouper(memeDebut, taille)));
    }
  }
  return copies;
}

module.exports = { chercherCopies };
