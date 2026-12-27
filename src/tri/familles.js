// Propose des dossiers pour les fichiers d'une même famille, d'après les mots de leurs noms :
// d'abord les sujets connus (themes.js), puis les mots que plusieurs fichiers partagent.
// Un sujet peut avoir des sous-dossiers : « Cours > Anglais ». Ce ne sont que des propositions.
const { win32: chemin } = require('node:path');
const { memeDossier, decouper, simplifier, contientMotEntier } = require('./noms');
const { raisonDeProteger } = require('./protections');
const { dossierDeDestination } = require('./destinations');
const { choisirRegle } = require('./moteur');
const { THEMES } = require('./themes');
const { SORTES, sorteDeLImage } = require('./images');
const { reconnaitrePersonnes } = require('./prenoms');
const { daterFichiers, anneeScolaire, moisLisible, proches } = require('./dates');

const FICHIERS_MINIMUM = 3;
const FICHIERS_MINIMUM_THEME = 2; // le sujet est connu : deux fichiers suffisent
const FICHIERS_MINIMUM_SOUS_DOSSIER = 2;
const DOCUMENTS_POUR_ETRE_SUR = 3; // à partir de là, le sujet fait partie de la vie de l'utilisateur
const JOURS_PROCHES = 3; // deux documents du même moment parlent plus souvent du même sujet
const FICHIERS_POUR_UNE_ANNEE = 4; // dans un sujet connu
const FICHIERS_POUR_DATER = 8; // dans un dossier trouvé par un mot commun
const JOURS_D_UN_EVENEMENT = 31;
const PHOTOS_POUR_DATER = 10;
const PHOTOS_POUR_LES_MOIS = 20;
const FICHIERS_MINIMUM_PAR_DATE = 2;
const IMAGES_MINIMUM_PAR_SORTE = 2;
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
  'client', 'duplicata', 'paiement', 'reference', 'ref', 'total', 'mensuel', 'mensuelle', 'annuel', 'annuelle', 'service',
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
const SIGLES = new Set(['edf', 'gdf', 'sfr', 'sncf', 'ratp', 'caf', 'cpam', 'gmf', 'maif', 'macif', 'maaf', 'lcl', 'bnp', 'usa']);
function joliMot(mot) {
  if (SIGLES.has(simplifier(mot))) return mot.toUpperCase();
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

// Trois façons de nommer un dossier d'après la date. Elles renvoient null sans date.
const PERIODES = {
  annee: { nommer: (c) => (c.annee === null ? null : String(c.annee)), estSure: (c) => c.anneeSure },
  scolaire: { nommer: (c) => (c.date === null ? null : anneeScolaire(c.date)), estSure: (c) => c.dateSure },
  mois: { nommer: (c) => (c.date === null ? null : moisLisible(c.date)), estSure: (c) => c.dateSure },
};

// Sépare les membres d'une famille en sous-dossiers de date. Ceux qui sont seuls à leur date restent dans la famille.
function decouperParDate(famille, { nommer, estSure }, minimum = FICHIERS_MINIMUM_PAR_DATE) {
  const { base, prefixe } = famille;
  const groupes = Map.groupBy(famille.membres, (m) => nommer(m.candidat));
  const annees = [...groupes].filter(([nom, membres]) => nom !== null && membres.length >= minimum).sort(([a], [b]) => a.localeCompare(b));
  const places = new Set(annees.flatMap(([, membres]) => membres));
  return [
    { ...famille, membres: famille.membres.filter((m) => !places.has(m)) },
    ...annees.map(([nom, membres]) => ({
      nom, parent: identifiant(famille), base, prefixe, parDate: true, membres: membres.map((m) => ({ ...m, dateSure: estSure(m.candidat) })),
    })),
  ];
}

// Applique à une famille le plan de son sujet : l'année puis la sorte, ou l'inverse (voir themes.js).
function suivreLePlan(famille, theme) {
  const plan = theme.plan ?? [];
  const parAnnee = (f) => {
    if (!plan.includes('annee') || f.membres.length < (theme.anneeToujours ? 1 : FICHIERS_POUR_UNE_ANNEE)) return [f];
    return decouperParDate(f, theme.anneeScolaire ? PERIODES.scolaire : PERIODES.annee, theme.anneeToujours ? 1 : FICHIERS_MINIMUM_PAR_DATE);
  };
  // Une sorte a son dossier si au moins une fois elle regroupe plusieurs fichiers.
  const parSorte = (familles) => {
    const nombres = familles.flatMap((f) => [...Map.groupBy(f.membres, (m) => m.sousDossier)]);
    const assez = new Set(nombres.filter(([nom, membres]) => nom !== null && membres.length >= FICHIERS_MINIMUM_SOUS_DOSSIER).map(([nom]) => nom));
    const ordre = (theme.sousDossiers ?? []).map((s) => s.nom);
    const sortes = [...assez].sort((x, y) => ordre.indexOf(x) - ordre.indexOf(y));
    return familles.flatMap((f) => decouperParSujet(f, sortes));
  };
  return plan[0] === 'sorte' ? parSorte([famille]).flatMap(parAnnee) : parSorte(parAnnee(famille));
}

// Chaque fichier va au sujet dont son nom parle le plus.
function proposerParTheme(candidats, personnes) {
  const surs = new Map(THEMES.map((theme) => [
    theme, candidats.filter((c) => c.base === 'documents' && lireSujet(c, theme, false)?.sur),
  ]));
  // Le sujet revient souvent, ou un document sûr date du même moment.
  const estProbable = (candidat, theme) => surs.get(theme).length >= DOCUMENTS_POUR_ETRE_SUR
    || surs.get(theme).some((autre) => proches(autre.date, candidat.date, JOURS_PROCHES));
  const parTheme = new Map(THEMES.map((theme) => [theme, []]));
  for (const candidat of candidats) {
    const { impose } = candidat;
    const lus = (impose ? [impose.theme] : THEMES).map((theme) => lireSujet(candidat, theme, estProbable(candidat, theme))).filter((lu) => lu !== null);
    if (impose && lus.length === 0) lus.push({ theme: impose.theme, mot: impose.mot, sousDossier: null });
    if (lus.length === 0) continue;
    const lu = lus.reduce((a, b) => (b.poids > a.poids ? b : a));
    parTheme.get(lu.theme).push({ candidat, mot: lu.mot, sousDossier: lu.sousDossier });
  }

  return [...parTheme].filter(([, membres]) => membres.length >= FICHIERS_MINIMUM_THEME).flatMap(([theme, membres]) => {
    if (theme.motsCommuns) nommerParMotCommun(membres, theme, personnes);
    const candidatsDuTheme = membres.map((m) => m.candidat);
    const parRegle = candidatsDuTheme.some((c) => c.impose);
    const base = parRegle ? 'documents' : choisirBase(candidatsDuTheme);
    return suivreLePlan({ nom: theme.nom, parent: null, base, parRegle, membres }, theme);
  });
}

// « facture edf 1 » et « facture edf 2 » vont dans « Factures > EDF » : le mot commun donne la sorte.
function nommerParMotCommun(membres, theme, personnes) {
  const ignores = new Set([...personnes, ...theme.mots.flatMap((mot) => [mot, `${mot}s`]).flatMap((mot) => mot.split(' '))]);
  const parCandidat = new Map(membres.map((m) => [m.candidat, m]));
  for (const groupe of regrouperParMotCommun([...parCandidat.keys()], ignores, FICHIERS_MINIMUM_SOUS_DOSSIER)) {
    for (const candidat of groupe.candidats) Object.assign(parCandidat.get(candidat), { sousDossier: groupe.titre, mot: groupe.cle });
  }
}

// Renvoie [{ titre, cle, candidats }], la plus grande famille d'abord. Un fichier n'est que dans une seule.
function regrouperParMotCommun(candidats, ignores, minimum) {
  let expressions = [...releverExpressions(candidats, ignores).values()].filter((e) => e.fichiers.size >= minimum);
  const groupes = [];
  while (expressions.length > 0) {
    // À égalité, le nom le plus précis.
    const { titre, cle, fichiers } = expressions.reduce((a, b) => {
      const ecart = b.fichiers.size - a.fichiers.size || b.cle.length - a.cle.length;
      return ecart > 0 ? b : a;
    });
    const pris = [...fichiers];
    groupes.push({ titre, cle, candidats: pris });
    for (const expression of expressions) pris.forEach((c) => expression.fichiers.delete(c));
    expressions = expressions.filter((e) => e.fichiers.size >= minimum);
  }
  return groupes;
}

// Les projets, loisirs et événements : Tribio ne les connaît pas, mais leurs fichiers partagent un mot.
function proposerParMotCommun(candidats, personnes) {
  return regrouperParMotCommun(candidats, personnes, FICHIERS_MINIMUM).map(({ titre, cle, candidats: pris }) => ({
    nom: titre, parent: null, base: choisirBase(pris), membres: pris.map((candidat) => ({ candidat, mot: cle })),
  }));
}

// S'il y a beaucoup de fichiers sur plusieurs années : « Chorale > 2025 ».
function decouperSiLongue(famille) {
  if (famille.membres.length < FICHIERS_POUR_DATER) return [famille];
  const decoupee = decouperParDate(famille, PERIODES.annee);
  return decoupee.length > 2 ? decoupee : [famille];
}

// Regroupe les images qui montrent la même chose. Renvoie { familles, restent }.
function regrouperParSorte(candidats) {
  const groupes = [...Map.groupBy(candidats, (c) => c.sorte)].filter(([sorte, liste]) => sorte !== null && liste.length >= IMAGES_MINIMUM_PAR_SORTE);
  const places = new Set(groupes.flatMap(([, liste]) => liste));
  return {
    familles: groupes.map(([sorte, liste]) => ({
      nom: SORTES[sorte].nom, parent: null, base: liste[0].base, prefixe: liste[0].prefixe,
      membres: liste.map((candidat) => ({ candidat, mot: null, vu: SORTES[sorte].raison, dateSure: candidat.dateSure })),
    })),
    restent: candidats.filter((c) => !places.has(c)),
  };
}

// Les images sans sujet dans leur nom : captures et dessins ont leur dossier, les photos vont dans leur année.
function rangerImages(evenements, seules) {
  const { photos = [], autres = [] } = Object.groupBy(seules, (c) => (c.sorte === null || SORTES[c.sorte].photo ? 'photos' : 'autres'));
  const { familles, restent } = regrouperParSorte(autres);
  return [...familles.flatMap(decouperSiLongue), ...rangerPhotos(evenements, [...photos, ...restent])];
}

/**
 * Les photos : l'année, puis l'événement ou ce qu'on y voit (« 2025 > Mariage », « 2025 > Plage et mer »),
 * et les mois pour les autres si l'année est bien remplie.
 * evenements : familles faites seulement de photos ; seules : photos sans sujet dans leur nom
 */
function rangerPhotos(evenements, seules) {
  const datees = seules.filter((c) => c.date !== null);
  const nombre = evenements.reduce((total, e) => total + e.membres.length, datees.length);
  if (nombre < PHOTOS_POUR_DATER) return [...evenements, ...regrouperParSorte(seules).familles].flatMap(decouperSiLongue);

  const annees = new Map(); // « Photos|2025 » → { base, prefixe, annee, seules, evenements }
  const ouvrir = ({ base, prefixe }, annee) => {
    const cle = `${base}|${prefixe}|${annee}`;
    if (!annees.has(cle)) annees.set(cle, { base, prefixe, annee, seules: [], evenements: [] });
    return annees.get(cle);
  };
  datees.forEach((c) => ouvrir(c, c.date.getFullYear()).seules.push(c));
  const restent = [];
  for (const evenement of evenements) {
    // Un événement dure peu : il garde l'année de son début, même s'il passe le 1er janvier.
    const dates = evenement.membres.map((m) => m.candidat.date).filter((date) => date !== null).sort((a, b) => a - b);
    if (dates.length > 0 && proches(dates[0], dates.at(-1), JOURS_D_UN_EVENEMENT)) {
      ouvrir(evenement.membres[0].candidat, dates[0].getFullYear()).evenements.push(evenement);
    } else restent.push(evenement);
  }

  return [
    ...restent.flatMap(decouperSiLongue),
    ...regrouperParSorte(seules.filter((c) => c.date === null)).familles,
    ...[...annees.values()].sort((a, b) => a.annee - b.annee).flatMap(({ base, prefixe, annee, seules: deLAnnee, evenements: nommes }) => {
      const { familles: vues, restent: libres } = regrouperParSorte(deLAnnee);
      const dedans = [...nommes, ...vues];
      if (libres.length < FICHIERS_MINIMUM_PAR_DATE && dedans.length === 0) return [];
      const famille = {
        nom: String(annee), parent: null, base, prefixe, parDate: true, membres: libres.map((candidat) => ({ candidat, mot: null, dateSure: candidat.dateSure })),
      };
      const parMois = libres.length >= PHOTOS_POUR_LES_MOIS ? decouperParDate(famille, PERIODES.mois) : [];
      return [
        ...(parMois.length > 2 ? parMois : [famille]),
        ...dedans.map((e) => ({ ...e, parent: identifiant(famille), base, prefixe })),
      ];
    }),
  ];
}

// Une règle de l'utilisateur mène au dossier d'un sujet connu (« facture » → Factures) : on suit la règle,
// en ajoutant les sous-dossiers du sujet.
function sujetDeLaRegle({ destination, regle }) {
  const theme = THEMES.find((t) => destination.base === 'documents' && destination.sousDossier === t.nom);
  return theme ? { theme, mot: regle.valeur } : null;
}

/**
 * Renvoie une liste de propositions : [{ id, nom, parent, base, prefixe, parDate, parRegle,
 *   membres: [{ fichier, mot, vu, dateSure, impose }] }]
 * « parent » : l'identifiant du dossier qui contient ce sous-dossier, ou null. Ce dossier est aussi dans la liste,
 *   même quand tous ses fichiers vont dans des sous-dossiers.
 * « mot » : ce qui a fait reconnaître le fichier, ou null s'il n'y a que sa date ou ce que montre l'image.
 * « vu » : ce que montre l'image, si c'est ce qui l'a fait reconnaître.
 * « dateSure » : la date est écrite dans le nom ou dans la photo. Sinon c'est celle du fichier, peut-être celle d'un téléchargement.
 * « parRegle » et « impose » : une règle par mot envoie déjà ces fichiers dans ce dossier. Tribio ajoute seulement
 *   des sous-dossiers : « Factures > 2025 ».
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
    if (choix.laisser === 'exception' || choix.laisser === 'type-bloque') continue;
    const impose = choix.regle?.par === 'mot' ? sujetDeLaRegle(choix) : null;
    if (choix.regle?.par === 'mot' && impose === null) continue;
    if (choix.regle?.valeur === 'Installateurs') continue; // « python-3.exe » n'est pas un cours
    // Une adresse email ne dit rien du contenu.
    const mots = decouper(chemin.parse(fichier.nom).name.replace(/\S+@\S+/g, ' '));
    const simples = mots.map(simplifier);
    candidats.push({
      impose, fichier, mots, simples, texte: simples.join(' '), base: choix.destination?.base ?? null,
      prefixe: choix.destination?.sousDossier ?? '', type: choix.regle?.valeur ?? null,
      sorte: choix.regle?.valeur === 'Images' ? sorteDeLImage(fichier.nom, fichier.vue) : null,
    });
  }
  const dates = daterFichiers(candidats.map((c) => c.fichier), maintenant);
  for (const candidat of candidats) {
    const { date, sure, annee, anneeSure } = dates.get(candidat.fichier);
    Object.assign(candidat, { date, dateSure: sure, annee, anneeSure });
  }

  const personnes = reconnaitrePersonnes(candidats.map((c) => c.simples), nomsDuCompte);
  const sansFamille = (liste, familles) => {
    const places = new Set(familles.flatMap((f) => f.membres.map((m) => m.candidat)));
    return liste.filter((c) => !places.has(c) && !c.impose);
  };
  const parTheme = proposerParTheme(candidats, personnes);
  const sansTheme = sansFamille(candidats, parTheme);
  const parMot = proposerParMotCommun(sansTheme, personnes);
  const estImage = (c) => c.type === 'Images';
  const { evenements = [], projets = [] } = Object.groupBy(parMot, (f) => (f.membres.every((m) => estImage(m.candidat)) ? 'evenements' : 'projets'));
  const familles = [
    ...parTheme,
    ...projets.flatMap(decouperSiLongue),
    ...rangerImages(evenements, sansFamille(sansTheme, parMot).filter(estImage)),
  ];

  const propositions = familles.flatMap(({ nom, parent, base, prefixe = '', parDate = false, parRegle = false, membres }) => {
    const id = identifiant({ nom, parent });
    const dossierFinal = base && dossierDeDestination({ base, sousDossier: chemin.join(prefixe, id) }, dossiers);
    if (!dossierFinal) return [];
    return [{
      id, nom, parent, base, prefixe, parDate, parRegle,
      membres: membres.map(({ candidat, mot, vu = null, dateSure = false }) => ({
        fichier: candidat.fichier, mot, vu, dateSure, impose: candidat.impose !== null,
      })),
      utile: membres.some((m) => !memeDossier(m.candidat.fichier.dossier, dossierFinal)),
    }];
  });
  // Un dossier déjà rangé n'est plus proposé, mais on le garde s'il contient des sous-dossiers à proposer.
  const aProposer = (p) => p.utile || propositions.some((autre) => autre.parent === p.id && aProposer(autre));
  return propositions.filter(aProposer).map(({ utile: _, ...proposition }) => proposition);
}

module.exports = { proposerFamilles, aDuSens, estNombre };
