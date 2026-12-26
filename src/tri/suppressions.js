// Repère des fichiers peut-être inutiles. Ce sont des suggestions : rien n'est coché d'avance,
// et l'utilisateur seul décide de les mettre à la Corbeille.
const { win32: chemin } = require('node:path');
const { extensionDe } = require('./noms');
const { raisonDeProteger } = require('./protections');
const { choisirRegle } = require('./moteur');

const JOUR = 24 * 60 * 60 * 1000;
const INSTALLATEURS = new Set(['exe', 'msi']);
const AGE_INSTALLATEUR = 90 * JOUR;
const AGE_GROS_FICHIER = 365 * JOUR;
const GROS_FICHIER = 500 * 1024 * 1024;

// « photo - Copie.jpg », « photo (1).jpg », « copy of photo.jpg »
const NOM_DE_COPIE = /\(\d+\)$|\bcop(ie|y)\b/i;

// La date la plus récente que l'on connaît : on préfère croire un fichier trop jeune que trop vieux.
const derniereActivite = (f) => Math.max(f.modifieLe, f.creeLe);

function garderOriginal(groupe) {
  const estCopie = (f) => Number(NOM_DE_COPIE.test(chemin.parse(f.nom).name));
  const [original, ...copies] = [...groupe].sort((a, b) => (
    estCopie(a) - estCopie(b) || a.creeLe - b.creeLe || a.nom.length - b.nom.length
  ));
  return { original, copies };
}

// Les fichiers que Tribio a le droit de proposer : ni protégés, ni dans les exceptions.
function fichiersProposables(fichiers, regles) {
  const parDossier = Map.groupBy(fichiers, (f) => f.dossier);
  return fichiers.filter((f) => (
    raisonDeProteger(f, parDossier.get(f.dossier)) === null
    && choisirRegle(f.nom, regles).laisser !== 'exception'
  ));
}

/**
 * proposables : voir fichiersProposables
 * groupesDeCopies : groupes de fichiers au contenu identique
 * Renvoie [{ fichier, raison, original?, jours? }].
 */
function proposerSuppressions({ proposables, groupesDeCopies, maintenant }) {
  const suggestions = new Map();
  for (const groupe of groupesDeCopies) {
    const { original, copies } = garderOriginal(groupe);
    for (const copie of copies) suggestions.set(copie, { fichier: copie, raison: 'copie', original: original.nom });
  }
  for (const fichier of proposables) {
    if (suggestions.has(fichier)) continue;
    const age = maintenant - derniereActivite(fichier);
    const jours = Math.floor(age / JOUR);
    if (INSTALLATEURS.has(extensionDe(fichier.nom)) && age >= AGE_INSTALLATEUR) {
      suggestions.set(fichier, { fichier, raison: 'installateur', jours });
    } else if (fichier.taille >= GROS_FICHIER && age >= AGE_GROS_FICHIER) {
      suggestions.set(fichier, { fichier, raison: 'gros', jours });
    }
  }
  return [...suggestions.values()];
}

module.exports = { fichiersProposables, proposerSuppressions };
