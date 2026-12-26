// Propose des dossiers pour les fichiers d'une même famille, d'après les mots de leurs noms :
// d'abord les sujets connus (themes.js), puis les mots que plusieurs fichiers partagent.
// Ce ne sont que des propositions : une famille acceptée devient des règles par mot.
const { win32: chemin } = require('node:path');
const { memeDossier, decouper, simplifier } = require('./noms');
const { raisonDeProteger } = require('./protections');
const { dossierDeDestination } = require('./destinations');
const { choisirRegle } = require('./moteur');
const { THEMES } = require('./themes');

const FICHIERS_MINIMUM = 3;
const FICHIERS_MINIMUM_THEME = 2; // le sujet est connu : deux fichiers suffisent
const MOTS_MAXIMUM = 4;

// Mots trop courants pour donner un sens à un dossier.
const MOTS_VAGUES = new Set([
  // Noms donnés par les appareils et les applications
  'img', 'image', 'images', 'dsc', 'dcim', 'pxl', 'photo', 'photos', 'picture', 'pic', 'vid', 'video', 'videos',
  'mov', 'film', 'audio', 'son', 'capture', 'ecran', 'screenshot', 'screen', 'shot', 'enregistrement', 'recording',
  'whatsapp', 'snapchat', 'instagram', 'facebook', 'messenger', 'signal', 'telegram',
  'scan', 'scanner', 'numerisation', 'document', 'documents', 'doc', 'docs', 'fichier', 'fichiers', 'file', 'files',
  'pdf', 'jpg', 'jpeg', 'png', 'mp3', 'mp4', 'zip', 'classeur', 'presentation', 'untitled', 'sans', 'titre',
  // Versions et téléchargements
  'copie', 'copy', 'final', 'finale', 'version', 'nouveau', 'nouvelle', 'new', 'old', 'ancien', 'ancienne',
  'brouillon', 'draft', 'download', 'telechargement', 'setup', 'install', 'installer', 'installeur', 'win', 'windows',
  // Petits mots
  'les', 'des', 'une', 'aux', 'par', 'pour', 'avec', 'dans', 'sur', 'mon', 'mes', 'ton', 'tes', 'ses', 'nos', 'vos',
  'notre', 'votre', 'the', 'and', 'for', 'from', 'with',
  // Dates
  'janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre',
  'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche',
]);

const aDuSens = (mot) => mot.length >= 3 && !MOTS_VAGUES.has(mot);
const estNombre = (mot) => /^\p{N}+$/u.test(mot);

// « VACANCES » → « Vacances », mais « EDF » reste « EDF ».
function joliMot(mot) {
  if (mot.length <= 4 && mot === mot.toUpperCase()) return mot;
  return mot[0].toUpperCase() + mot.slice(1).toLowerCase();
}

// Relève toutes les suites de mots qui pourraient nommer une famille.
function releverExpressions(candidats) {
  const expressions = new Map(); // « vacances espagne » → { fichiers, titre, exact }

  function noter(cle, candidat, titre, exact) {
    if (!expressions.has(cle)) expressions.set(cle, { cle, fichiers: new Set(), titre, exact });
    const expression = expressions.get(cle);
    expression.fichiers.add(candidat);
    if (exact && !expression.exact) Object.assign(expression, { titre, exact });
  }

  for (const candidat of candidats) {
    const { mots, simples } = candidat;
    for (let debut = 0; debut < mots.length; debut += 1) {
      if (!aDuSens(simples[debut]) || estNombre(simples[debut])) continue;
      for (let fin = debut + 1; fin <= Math.min(mots.length, debut + MOTS_MAXIMUM); fin += 1) {
        const dernier = simples[fin - 1];
        if (estNombre(dernier)) break;
        if (!aDuSens(dernier)) continue;
        const cle = simples.slice(debut, fin).join(' ');
        const titre = mots.slice(debut, fin).map(joliMot).join(' ');
        noter(cle, candidat, titre, true);
        // « recettes » compte aussi pour « recette ».
        if (dernier.length > 3 && /[sx]$/.test(dernier)) noter(cle.slice(0, -1), candidat, titre, false);
      }
    }
  }
  return expressions;
}

// Tous les fichiers du même genre : on garde leur dossier habituel. Mélange : Documents.
function choisirBase(candidats) {
  const bases = new Set(candidats.map((c) => c.base).filter((base) => base !== null));
  if (bases.size === 0) return null; // uniquement des types inconnus : on n'y touche pas
  return bases.size === 1 ? [...bases][0] : 'documents';
}

// La règle « port » attraperait aussi « portugal » : un tel mot est ambigu.
// « trouves » : les fichiers où le mot est vraiment présent.
function estAmbigu(cle, trouves, candidats) {
  return candidats.some((c) => !trouves.has(c) && c.texte.includes(` ${cle}`));
}

function proposerParTheme(candidats) {
  const familles = [];
  const dejaPris = new Set();
  for (const theme of THEMES) {
    const membres = new Set();
    const mots = [];
    for (const mot of theme.mots) {
      const trouves = new Set(candidats.filter((c) => (
        [' ', 's ', 'x '].some((fin) => `${c.texte} `.includes(` ${mot}${fin}`))
      )));
      if (estAmbigu(mot, trouves, candidats)) continue;
      const libres = [...trouves].filter((c) => !dejaPris.has(c));
      if (libres.length === 0) continue;
      mots.push(mot);
      libres.forEach((c) => membres.add(c));
    }
    if (membres.size < FICHIERS_MINIMUM_THEME) continue;
    membres.forEach((c) => dejaPris.add(c));
    familles.push({ nom: theme.nom, mots, membres: [...membres] });
  }
  return familles;
}

function proposerParMotCommun(candidats, dejaPris) {
  const assezGrande = (e) => e.fichiers.size >= FICHIERS_MINIMUM;
  let expressions = [...releverExpressions(candidats).values()]
    .filter((e) => assezGrande(e) && !estAmbigu(e.cle, e.fichiers, candidats));
  const retirer = (membres) => {
    for (const expression of expressions) membres.forEach((c) => expression.fichiers.delete(c));
    expressions = expressions.filter(assezGrande);
  };
  retirer(dejaPris);

  const familles = [];
  while (expressions.length > 0) {
    // La plus grande famille d'abord ; à égalité, le nom le plus précis.
    const choisie = expressions.reduce((a, b) => {
      const ecart = b.fichiers.size - a.fichiers.size || b.cle.length - a.cle.length;
      return ecart > 0 ? b : a;
    });
    const membres = [...choisie.fichiers];
    familles.push({ nom: choisie.titre, mots: [choisie.cle], membres });
    retirer(membres);
  }
  return familles;
}

/**
 * Renvoie une liste de propositions : [{ nom, fichiers, regles: [{ mot, destination }] }]
 *
 * Pour accepter des propositions, ajouter leurs « regles » à la fin de regles.mots, dans l'ordre,
 * puis préparer un nouvel aperçu avec preparerRangement.
 */
function proposerFamilles({ fichiers, regles, dossiers }) {
  const contenuParDossier = Map.groupBy(fichiers, (f) => chemin.resolve(f.dossier).toLowerCase());

  const candidats = [];
  for (const fichier of fichiers) {
    if (raisonDeProteger(fichier, contenuParDossier.get(chemin.resolve(fichier.dossier).toLowerCase()))) continue;
    const choix = choisirRegle(fichier.nom, regles);
    // Les exceptions et les règles déjà choisies par l'utilisateur passent avant.
    if (choix.laisser === 'exception' || choix.laisser === 'type-bloque' || choix.regle?.par === 'mot') continue;
    const mots = decouper(chemin.parse(fichier.nom).name);
    const simples = mots.map(simplifier);
    candidats.push({
      fichier, mots, simples, texte: ` ${simples.join(' ')}`, base: choix.destination?.base ?? null,
    });
  }

  const parTheme = proposerParTheme(candidats);
  const familles = [...parTheme, ...proposerParMotCommun(candidats, parTheme.flatMap((f) => f.membres))];

  return familles.flatMap(({ nom, mots, membres }) => {
    const destination = { base: choisirBase(membres), sousDossier: nom };
    const dossierFinal = destination.base && dossierDeDestination(destination, dossiers);
    if (!dossierFinal || membres.every((c) => memeDossier(c.fichier.dossier, dossierFinal))) return [];
    return [{
      nom,
      fichiers: membres.map((c) => c.fichier),
      regles: mots.map((mot) => ({ mot, destination: { ...destination } })),
    }];
  });
}

module.exports = { proposerFamilles };
