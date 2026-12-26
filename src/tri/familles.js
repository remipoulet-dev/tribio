// Propose des dossiers pour les fichiers d'une même famille, d'après les mots de leurs noms :
// d'abord les sujets connus (themes.js), puis les mots que plusieurs fichiers partagent.
// Un sujet peut avoir des sous-dossiers : « Cours > Anglais ». Ce ne sont que des propositions.
const { win32: chemin } = require('node:path');
const { memeDossier, decouper, simplifier, contientMotEntier } = require('./noms');
const { raisonDeProteger } = require('./protections');
const { dossierDeDestination } = require('./destinations');
const { choisirRegle } = require('./moteur');
const { THEMES } = require('./themes');
const { reconnaitrePersonnes } = require('./prenoms');
const { daterFichiers, anneeScolaire, moisLisible, proches } = require('./dates');

const FICHIERS_MINIMUM = 3;
const FICHIERS_MINIMUM_THEME = 2; // le sujet est connu : deux fichiers suffisent
const FICHIERS_MINIMUM_SOUS_DOSSIER = 2;
const DOCUMENTS_POUR_ETRE_SUR = 3; // à partir de là, le sujet fait partie de la vie de l'utilisateur
const JOURS_PROCHES = 3; // deux documents du même moment parlent plus souvent du même sujet
// Un dossier est découpé par date seulement quand il y a beaucoup de fichiers.
const FICHIERS_POUR_DATER = 8;
const PHOTOS_POUR_DATER = 10;
const PHOTOS_POUR_LES_MOIS = 20;
const FICHIERS_MINIMUM_PAR_DATE = 2;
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
  'scanned', 'export', 'test', 'exemple', 'modele', 'dossier', 'page', 'partie', 'numero', 'type', 'liste', 'info', 'infos', 'note', 'notes',
  'microsoft', 'google', 'chrome', 'word', 'excel', 'powerpoint', 'gmail', 'hotmail', 'outlook', 'com', 'www', 'http', 'https',
  // Petits mots
  'avant', 'apres', 'entre', 'sous', 'chez', 'tout', 'tous', 'toute', 'toutes', 'autre', 'autres', 'bon', 'bonne', 'rendre', 'faire', 'fait',
  'demande', 'compte', 'jour', 'mois', 'annee', 'date', 'petit', 'petite', 'grand', 'grande', 'blanc', 'blanche', 'noir', 'noire',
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
function releverExpressions(candidats, personnes) {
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
      if (!aDuSens(simples[debut]) || estNombre(simples[debut]) || personnes.has(simples[debut])) continue;
      for (let fin = debut + 1; fin <= Math.min(mots.length, debut + MOTS_MAXIMUM); fin += 1) {
        const dernier = simples[fin - 1];
        if (estNombre(dernier) || personnes.has(dernier)) break;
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

const nombreDeMots = (expressions) => expressions.reduce((total, e) => total + e.split(' ').length, 0);

// Ce que le nom d'un fichier dit d'un sujet, ou null s'il n'en parle pas assez clairement.
// « sujetConnu » : ce qui entoure le fichier rend ce sujet probable.
function lireSujet(candidat, theme, sujetConnu) {
  if (theme.seulement && candidat.base !== theme.seulement) return null;
  const trouver = (mots = []) => mots.filter((mot) => contientMotEntier(candidat.texte, mot));
  const generaux = trouver(theme.mots);
  const indices = trouver(theme.indices);
  const sousDossiers = (theme.sousDossiers ?? []).map((s) => ({
    nom: s.nom, enDernier: s.enDernier === true, surs: trouver(s.mots), fragiles: trouver(s.fragiles),
  })).filter((s) => s.surs.length + s.fragiles.length > 0);

  const surs = [...generaux, ...sousDossiers.flatMap((s) => s.surs)];
  const fragiles = sousDossiers.flatMap((s) => s.fragiles);
  const aConfirmer = [...new Set([...fragiles, ...indices])];
  const confirme = aConfirmer.length >= 2 && indices.length > 0;
  const probable = sujetConnu && candidat.base === 'documents' && aConfirmer.length > 0;
  if (surs.length === 0 && !confirme && !probable) return null;

  const poids = (s) => nombreDeMots([...s.surs, ...s.fragiles]);
  const [meilleur] = sousDossiers.toSorted((a, b) => a.enDernier - b.enDernier || poids(b) - poids(a));
  // Le mot le plus parlant, montré à l'écran : la matière d'abord.
  const mots = meilleur ? [...meilleur.surs, ...meilleur.fragiles] : [...generaux, ...indices];
  return {
    theme,
    sousDossier: meilleur?.nom ?? null,
    sur: surs.length > 0,
    mot: mots.reduce((a, b) => (nombreDeMots([b]) > nombreDeMots([a]) ? b : a)),
    poids: nombreDeMots([...new Set([...surs, ...aConfirmer])]),
  };
}

const identifiant = ({ nom, parent }) => (parent === null ? nom : `${parent}\\${nom}`);

// Sépare les membres d'une famille en sous-dossiers de sujet : « Cours > Anglais ».
function decouperParSujet(famille, sujets) {
  const { base, prefixe } = famille;
  const groupes = Map.groupBy(famille.membres, (m) => (sujets.includes(m.sousDossier) ? m.sousDossier : null));
  return [
    { ...famille, membres: groupes.get(null) ?? [] },
    ...sujets.filter((nom) => groupes.has(nom)).map((nom) => ({ nom, parent: identifiant(famille), base, prefixe, membres: groupes.get(nom) })),
  ];
}

// Sépare les membres d'une famille en sous-dossiers de date. Ceux qui sont seuls à leur date restent dans la famille.
function decouperParDate(famille, nommer, minimum = FICHIERS_MINIMUM_PAR_DATE) {
  const groupes = [...Map.groupBy(famille.membres.filter((m) => m.candidat.date !== null), (m) => nommer(m.candidat.date))]
    .filter(([, membres]) => membres.length >= minimum)
    .sort(([a], [b]) => a.localeCompare(b));
  const places = new Set(groupes.flatMap(([, membres]) => membres));
  const { base, prefixe } = famille;
  return [
    { ...famille, membres: famille.membres.filter((m) => !places.has(m)) },
    ...groupes.map(([nom, membres]) => ({ nom, parent: identifiant(famille), base, prefixe, parDate: true, membres })),
  ];
}

// « Banque > 2025 », seulement s'il y a beaucoup de fichiers et plusieurs années.
function decouperParAnnee(famille) {
  if (famille.membres.length < FICHIERS_POUR_DATER) return [famille];
  const decoupee = decouperParDate(famille, (date) => String(date.getFullYear()));
  return decoupee.length > 2 ? decoupee : [famille];
}

// Les photos sans sujet : une année par dossier, et des mois si l'année est bien remplie.
function proposerParDate(candidats) {
  const familles = [];
  for (const photos of Map.groupBy(candidats.filter((c) => c.type === 'Images' && c.date !== null), (c) => c.prefixe).values()) {
    if (photos.length < PHOTOS_POUR_DATER) continue;
    const { base, prefixe } = photos[0];
    for (const [annee, membres] of [...Map.groupBy(photos, (c) => c.date.getFullYear())].sort(([a], [b]) => a - b)) {
      if (membres.length < FICHIERS_MINIMUM_PAR_DATE) continue;
      const famille = {
        nom: String(annee), parent: null, base, prefixe, parDate: true, membres: membres.map((candidat) => ({ candidat, mot: null })),
      };
      const parMois = membres.length >= PHOTOS_POUR_LES_MOIS ? decouperParDate(famille, moisLisible) : [];
      familles.push(...(parMois.length > 2 ? parMois : [famille]));
    }
  }
  return familles;
}

// Chaque fichier va au sujet dont son nom parle le plus.
function proposerParTheme(candidats) {
  const surs = new Map(THEMES.map((theme) => [
    theme, candidats.filter((c) => c.base === 'documents' && lireSujet(c, theme, false)?.sur),
  ]));
  // Le sujet revient souvent, ou un document sûr date du même moment.
  const estProbable = (candidat, theme) => surs.get(theme).length >= DOCUMENTS_POUR_ETRE_SUR
    || surs.get(theme).some((autre) => proches(autre.date, candidat.date, JOURS_PROCHES));
  const parTheme = new Map(THEMES.map((theme) => [theme, []]));
  for (const candidat of candidats) {
    const lus = THEMES.map((theme) => lireSujet(candidat, theme, estProbable(candidat, theme))).filter((lu) => lu !== null);
    if (lus.length === 0) continue;
    const lu = lus.reduce((a, b) => (b.poids > a.poids ? b : a));
    parTheme.get(lu.theme).push({ candidat, mot: lu.mot, sousDossier: lu.sousDossier });
  }

  return [...parTheme].filter(([, membres]) => membres.length >= FICHIERS_MINIMUM_THEME).flatMap(([theme, membres]) => {
    const base = choisirBase(membres.map((m) => m.candidat));
    const groupes = Map.groupBy(membres, (m) => m.sousDossier);
    const matieres = (theme.sousDossiers ?? []).filter((s) => (groupes.get(s.nom)?.length ?? 0) >= FICHIERS_MINIMUM_SOUS_DOSSIER).map((s) => s.nom);
    const famille = { nom: theme.nom, parent: null, base, membres };
    // Les cours : l'année scolaire d'abord, puis la matière. Sans date, directement la matière.
    if (theme.anneeScolaireDAbord) return decouperParDate(famille, anneeScolaire, 1).flatMap((f) => decouperParSujet(f, matieres));
    return decouperParSujet(famille, matieres).flatMap((f) => (theme.parAnnee ? decouperParAnnee(f) : [f]));
  });
}

function proposerParMotCommun(candidats, dejaPris, personnes) {
  const assezGrande = (e) => e.fichiers.size >= FICHIERS_MINIMUM;
  let expressions = [...releverExpressions(candidats, personnes).values()]
    .filter((e) => assezGrande(e));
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
    familles.push({
      nom: choisie.titre, parent: null, base: choisirBase(membres), membres: membres.map((candidat) => ({ candidat, mot: choisie.cle })),
    });
    retirer(membres);
  }
  return familles;
}

/**
 * Renvoie une liste de propositions : [{ id, nom, parent, base, prefixe, parDate, membres: [{ fichier, mot, dateSure }] }]
 * « parent » : l'identifiant du dossier qui contient ce sous-dossier, ou null. Ce dossier est aussi dans la liste,
 *   même quand tous ses fichiers vont dans des sous-dossiers.
 * « mot » : ce qui a fait reconnaître le fichier, ou null s'il n'y a que sa date.
 * « dateSure » : la date est écrite dans le nom. Sinon c'est celle du fichier, peut-être celle d'un téléchargement.
 * « prefixe » : le sous-dossier choisi par l'utilisateur pour ce type, où ranger les photos par année.
 * « parDate » : ce dossier est une année ou un mois.
 */
function proposerFamilles({ fichiers, regles, dossiers, nomsDuCompte = [], maintenant = Date.now() }) {
  const contenuParDossier = Map.groupBy(fichiers, (f) => chemin.resolve(f.dossier).toLowerCase());

  const candidats = [];
  for (const fichier of fichiers) {
    if (raisonDeProteger(fichier, contenuParDossier.get(chemin.resolve(fichier.dossier).toLowerCase()))) continue;
    const choix = choisirRegle(fichier.nom, regles);
    // Les exceptions et les règles déjà choisies par l'utilisateur passent avant.
    if (choix.laisser === 'exception' || choix.laisser === 'type-bloque' || choix.regle?.par === 'mot') continue;
    if (choix.regle?.valeur === 'Installateurs') continue; // « python-3.exe » n'est pas un cours
    // Une adresse email ne dit rien du contenu.
    const mots = decouper(chemin.parse(fichier.nom).name.replace(/\S+@\S+/g, ' '));
    const simples = mots.map(simplifier);
    candidats.push({
      fichier, mots, simples, texte: simples.join(' '), base: choix.destination?.base ?? null,
      prefixe: choix.destination?.sousDossier ?? '', type: choix.regle?.valeur ?? null,
    });
  }
  const dates = daterFichiers(candidats.map((c) => c.fichier), maintenant);
  for (const candidat of candidats) {
    const { date, sure } = dates.get(candidat.fichier);
    Object.assign(candidat, { date, dateSure: sure });
  }

  const parTheme = proposerParTheme(candidats);
  const dejaPris = parTheme.flatMap((f) => f.membres.map((m) => m.candidat));
  const personnes = reconnaitrePersonnes(candidats.map((c) => c.simples), nomsDuCompte);
  const parMot = proposerParMotCommun(candidats, dejaPris, personnes);
  const avecSujet = new Set([...parTheme, ...parMot].flatMap((f) => f.membres.map((m) => m.candidat)));
  const familles = [...parTheme, ...parMot, ...proposerParDate(candidats.filter((c) => !avecSujet.has(c)))];

  const propositions = familles.flatMap(({ nom, parent, base, prefixe = '', parDate = false, membres }) => {
    const id = identifiant({ nom, parent });
    const dossierFinal = base && dossierDeDestination({ base, sousDossier: chemin.join(prefixe, id) }, dossiers);
    if (!dossierFinal) return [];
    return [{
      id, nom, parent, base, prefixe, parDate,
      membres: membres.map(({ candidat, mot }) => ({ fichier: candidat.fichier, mot, dateSure: candidat.dateSure })),
      utile: membres.some((m) => !memeDossier(m.candidat.fichier.dossier, dossierFinal)),
    }];
  });
  // Un dossier déjà rangé n'est plus proposé, mais on le garde s'il contient des sous-dossiers à proposer.
  const aProposer = (p) => p.utile || propositions.some((autre) => autre.parent === p.id && aProposer(autre));
  return propositions.filter(aProposer).map(({ utile: _, ...proposition }) => proposition);
}

module.exports = { proposerFamilles, aDuSens, estNombre };
