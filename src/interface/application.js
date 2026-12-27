// Affiche les écrans et réagit aux clics. Les décisions de tri sont prises ailleurs (src/tri).
import { aUnDessin, dossierDessine, el, icone } from './elements.js';
import {
  BASES, dateLisible, echecLisible, enListe, EXEMPLES, fichiers, nomDestination, nomDuDossier, pluriel, pourquoi,
  pourquoiSupprimer, raisonLisible, REFUS, tailleLisible,
} from './textes.js';

const TYPES = {
  Images: 'images',
  Documents: 'documents',
  'Vidéos': 'videos',
  Musique: 'musique',
  Installateurs: 'installateurs',
  Archives: 'archives',
};
const visuel = (type) => TYPES[type] ?? 'autre';

const etat = {
  ecran: 'accueil',
  dossierOuvert: null, // le dossier dont on voit les fichiers à droite
  apercu: null, // réponse de Tribio à la dernière analyse
  occupe: true,
  message: null,
  choix: {}, // familles renommées ou coupées
  decoches: new Set(), // chemins des fichiers à laisser en place
  aJeter: new Set(), // chemins des fichiers à mettre à la Corbeille
  historiqueOuverts: new Set(), // dossiers dépliés dans l'historique
  bilan: null, // résultat du dernier rangement ou de la dernière annulation
  historique: [],
  brouillon: { mot: '', base: 'documents', sousDossier: '', exception: '' }, // ce qui est en train d'être écrit
  trouves: [], // fichiers concernés par la règle en train d'être écrite
  reglagesOuverts: false,
  restentOuverts: false,
  ouverts: null, // dossiers dépliés dans l'aperçu ; null : seulement le premier
  regarde: null, // le fichier montré en grand dans l'aperçu
  grande: { cle: null, adresse: null }, // sa grande image
  images: { enCours: false, faites: 0, total: 0, panne: false }, // où en est le regard sur les images
  imagesPretes: false, // les images ont été regardées, mais ce qui est affiché date d'avant
  etape: 0, // du guide de départ
};

const ecran = document.getElementById('ecran');
const menu = document.getElementById('menu');

// ---------- Actions ----------

// Une seule demande à la fois : la page est grisée en attendant la réponse.
async function demander(action) {
  etat.occupe = true;
  etat.message = null;
  afficher();
  try {
    await action();
  } catch {
    etat.message = "Tribio n'a pas réussi à terminer. Regarde l'Historique pour voir ce qui a bougé, puis relance l'analyse.";
  }
  etat.occupe = false;
  afficher();
  prendreImages();
}

async function analyser() {
  etat.imagesPretes = false;
  etat.apercu = await window.tribio.analyser(etat.choix);
  etat.historique = await window.tribio.historique();
  const encoreProposes = new Set(etat.apercu.suppressions.map((s) => s.source));
  etat.aJeter = new Set([...etat.aJeter].filter((source) => encoreProposes.has(source)));
}

// Range un seul dossier de l'aperçu, ou tout (avec la Corbeille) si aucun n'est précisé.
const ranger = (groupe) => demander(async () => {
  const liste = groupe?.liste ?? aRanger();
  const resultat = await window.tribio.ranger(
    liste.filter(estCoche).map((d) => d.source),
    groupe ? [] : [...etat.aJeter],
  );
  const faits = [
    resultat.ranges > 0 ? pluriel(resultat.ranges, 'fichier rangé', 'fichiers rangés') : null,
    resultat.jetes > 0 ? `${resultat.jetes} à la Corbeille` : null,
  ].filter(Boolean);
  etat.bilan = {
    titre: faits.length > 0 ? enListe(faits) : "Aucun fichier n'a bougé",
    refus: resultat.refus,
    lot: resultat.ranges > 0 ? resultat.lot : null,
  };
  if (!groupe) etat.ouverts = null;
  await analyser();
  etat.bilan.faits = etat.historique.find((lot) => lot.id === resultat.lot)?.elements.filter((e) => e.etat === 'fait') ?? [];
}).then(() => window.scrollTo(0, 0));

// Change ce que Tribio propose, sans relire les dossiers.
const changerPropositions = (action, message = null) => demander(async () => {
  await action();
  etat.apercu = await window.tribio.apercu(etat.choix);
  etat.message = message;
});
const reproposer = (source) => changerPropositions(() => window.tribio.reproposer(source));
const proposerDossier = (id, oui) => changerPropositions(() => window.tribio.proposerDossier(id, oui));
const nePlusProposer = (liste) => changerPropositions(
  () => window.tribio.nePlusProposer(liste.map((d) => d.source)),
  `Tribio ne proposera plus ${liste.length > 1 ? `ces ${liste.length} fichiers` : `« ${liste[0].nom} »`}. Tu peux changer d'avis dans Options.`,
);

// Annule tout un rangement, ou seulement certains fichiers (« ids »).
const annuler = (idLot, ids) => demander(async () => {
  const { remis, refus } = await window.tribio.annuler(idLot, ids);
  etat.bilan = {
    titre: remis > 0 ? `${pluriel(remis, 'fichier remis', 'fichiers remis')} en place` : "Aucun fichier n'a bougé",
    refus,
    lot: null,
  };
  await analyser();
});

function allerA(nom) {
  etat.ecran = nom;
  etat.message = null;
  etat.bilan = null;
  afficher();
  window.scrollTo(0, 0);
  ecran.focus();
  prendreImages();
}

const lancerAnalyse = () => demander(async () => {
  etat.bilan = null;
  await analyser();
  etat.ecran = 'apercu';
}).then(() => window.scrollTo(0, 0));

const changerDossier = (action) => demander(async () => {
  const refus = await action();
  await analyser();
  if (refus) etat.message = REFUS[refus];
});

const changerPreference = (nom, valeur) => demander(async () => {
  await window.tribio.changerPreference(nom, valeur);
  etat.apercu[nom] = valeur;
});

// « facture, reçu » : plusieurs mots pour le même dossier.
const motsDuBrouillon = () => {
  const mots = etat.brouillon.mot.split(',').map((mot) => mot.trim()).filter(Boolean);
  return mots.length > 0 ? mots : [''];
};

// Pendant que la règle s'écrit, montre les fichiers qu'elle concerne, sans refaire la page.
async function essayerBrouillon() {
  const { mot } = etat.brouillon;
  const trouves = await window.tribio.essayerMots(motsDuBrouillon());
  if (etat.brouillon.mot !== mot) return; // une lettre a été tapée entre-temps
  etat.trouves = trouves;
  montrerTrouves();
}

const ajouterMots = (mots, destination, siAccepte) => changerRegles({
  mots: [...etat.apercu.regles.mots, ...mots.map((mot) => ({ mot, destination }))],
}, siAccepte);

// Depuis l'aperçu : prépare une règle d'après un fichier. Elle n'est créée qu'après un clic.
function preparerRegle(deplacement) {
  const { motPropose: mot, dossierPropose: sousDossier, cible: { base } } = deplacement;
  Object.assign(etat.brouillon, { mot, base, sousDossier });
  allerA('regles');
  essayerBrouillon();
  document.getElementById('mot').focus();
}

// Envoie les règles modifiées. En cas de refus, rien ne change et le brouillon est gardé.
const changerRegles = (changement, siAccepte = () => {}) => demander(async () => {
  const refus = await window.tribio.changerRegles({ ...etat.apercu.regles, ...changement });
  if (!refus) siAccepte();
  await analyser();
  if (refus) etat.message = REFUS[refus];
});

function changerFamille(famille, changement) {
  etat.choix[famille.id] = { nom: famille.nom, ...changement };
  demander(async () => {
    etat.apercu = await window.tribio.apercu(etat.choix);
    const refusee = etat.apercu.familles.find((f) => f.nomRefuse !== null);
    if (refusee) {
      etat.message = `Windows n'accepte pas « ${refusee.nomRefuse} » comme nom de dossier. J'ai remis « ${refusee.nom} ».`;
      etat.choix[refusee.id].nom = refusee.nom;
    }
  });
}

// ---------- Morceaux communs ----------

const nomDossier = (chemin) => etat.apercu.dossiers.find((d) => d.chemin === chemin)?.nom ?? chemin;

const entete = (titre, sousTitre, ...actions) => el('div', { className: 'entete' },
  el('div', {}, el('h1', {}, titre), el('p', { className: 'discret' }, sousTitre)), ...actions);

// L'icône d'un type de fichier, à sa couleur. Les documents courants ont la leur, avec leur lettre.
const OFFICE = [
  { sorte: 'pdf', extensions: ['pdf'] },
  { sorte: 'word', lettre: 'W', extensions: ['doc', 'docx', 'docm'] },
  { sorte: 'excel', lettre: 'X', extensions: ['xls', 'xlsx', 'xlsm'] },
  { sorte: 'powerpoint', lettre: 'P', extensions: ['ppt', 'pptx', 'pptm', 'pps', 'ppsx'] },
];
const extensionDe = (nom) => (nom.includes('.') ? nom.split('.').pop().toLowerCase() : '');
const iconeType = (type) => el('span', { className: `page ton-${visuel(type)}`, 'aria-hidden': 'true' }, icone(visuel(type), 10));

function iconeFichier(nom) {
  const extension = extensionDe(nom);
  const office = OFFICE.find((o) => o.extensions.includes(extension));
  if (office) return el('span', { className: `page ton-${office.sorte}`, 'aria-hidden': 'true' }, office.lettre ?? icone('documents', 10));
  return iconeType(etat.apercu.regles.types.find((t) => t.extensions.includes(extension))?.nom);
}

// Les photos déjà chargées, puis celles qui arrivent à l'écran : une seule demande par photo.
const miniatures = new Map();
const surveillant = new IntersectionObserver((entrees) => {
  for (const { isIntersecting, target } of entrees) {
    if (!isIntersecting) continue;
    surveillant.unobserve(target);
    chargerMiniature(target);
  }
}, { rootMargin: '200px' });

const cleImage = (f) => `${f.source}|${f.modifieLe}`;
const image = (adresse) => el('img', { src: adresse, alt: '', draggable: false });

async function chargerMiniature(cadre) {
  const { cle, source } = cadre.dataset;
  if (!miniatures.has(cle)) miniatures.set(cle, window.tribio.miniature(source).catch(() => null));
  const adresse = await miniatures.get(cle);
  miniatures.set(cle, adresse);
  if (adresse) cadre.replaceChildren(image(adresse));
}

// Une photo se reconnaît à son image, les autres fichiers à leur icône.
function visuelFichier(f) {
  if (f.type !== 'Images') return iconeFichier(f.nom);
  const cle = cleImage(f);
  const adresse = miniatures.get(cle);
  const cadre = el('span', { className: 'miniature', 'aria-hidden': 'true' }, typeof adresse === 'string' ? image(adresse) : iconeFichier(f.nom));
  Object.assign(cadre.dataset, { cle, source: f.source });
  if (adresse === undefined || adresse instanceof Promise) surveillant.observe(cadre);
  return cadre;
}

// Le dossier d'un groupe : un dessin pour les sujets connus, une couleur pour les types.
const DESSINS_BASES = { telechargements: 'installateurs' };
const dossierDuGroupe = ({ par, famille, liste }, taille) => {
  if (par === 'type') return dossierDessine({ dessin: visuel(liste[0].regle.valeur), couleur: visuel(liste[0].regle.valeur), taille });
  const { base } = liste[0].cible;
  const sujet = famille?.split('\\')[0]; // « Cours\Anglais » a le dessin de Cours
  return dossierDessine({ dessin: aUnDessin(sujet) ? sujet : DESSINS_BASES[base] ?? base, taille });
};

const coche = (proprietes) => el('input', {
  type: 'checkbox', className: 'coche', disabled: etat.occupe, ...proprietes,
});

const interrupteur = (proprietes) => el('input', {
  type: 'checkbox', role: 'switch', className: 'interrupteur', disabled: etat.occupe, ...proprietes,
});

const boutonSimple = (texte, action, proprietes = {}) => el('button', {
  type: 'button', className: 'secondaire', disabled: etat.occupe, onclick: action, ...proprietes,
}, texte);

function avertissements() {
  const lignes = [];
  if (etat.message) lignes.push(etat.message);
  if (etat.apercu?.attributsManquants) {
    lignes.push("Windows n'a pas tout dit sur certains fichiers. Dans le doute, Tribio les laisse en place.");
  }
  return el('div', { role: 'status' }, lignes.map((ligne) => el('p', { className: 'carte alerte' }, ligne)));
}

function carteBilan() {
  if (!etat.bilan) return null;
  const { titre, refus, lot, faits = [] } = etat.bilan;
  const ranges = Map.groupBy(faits.filter((e) => e.type === 'deplacement'), (e) => nomDuDossier(e.destination));
  const jetes = faits.filter((e) => e.type === 'corbeille');
  return el('section', { id: 'bilan', className: 'carte alerte', role: 'status' },
    el('div', { className: 'entete' },
      el('div', {}, el('h2', {}, titre)),
      lot ? boutonSimple('Tout annuler', () => annuler(lot)) : null),
    ranges.size > 0 ? el('ul', { className: 'ranges' }, [...ranges].map(([dossier, liste]) => el('li', {},
      dossierDessine({ dessin: aUnDessin(dossier) ? dossier : null }), el('span', {}, dossier), el('small', {}, fichiers(liste.length))))) : null,
    // Déplacer ne libère rien, et la Corbeille seulement une fois vidée : on ne promet pas plus.
    jetes.length > 0 ? el('p', {}, `${poids(jetes)} seront libérés quand tu videras la Corbeille de Windows.`) : null,
    refus.length > 0 ? el('p', {}, `${pluriel(refus.length, 'fichier est resté', 'fichiers sont restés')} en place :`) : null,
    refus.length > 0 ? el('ul', {}, refus.map((r) => el('li', {}, el('b', {}, r.nom), ` : ${echecLisible(r.raison)}`))) : null);
}

// Un fichier promis à la Corbeille n'est plus à ranger.
const aRanger = () => etat.apercu.deplacements.filter((d) => !etat.aJeter.has(d.source));
const estCoche = (d) => !etat.decoches.has(d.source);
const nombreCoches = () => aRanger().filter(estCoche).length;
const poids = (liste) => tailleLisible(liste.reduce((total, f) => total + f.taille, 0));

function cocher(liste, oui) {
  liste.forEach((d) => (oui ? etat.decoches.delete(d.source) : etat.decoches.add(d.source)));
}

// Le même sur l'accueil et dans l'aperçu. « À supprimer ? » n'est jamais concerné.
const compteCoches = () => el('small', { id: 'compte', role: 'status' }, `${pluriel(nombreCoches(), 'fichier coché', 'fichiers cochés')} sur ${aRanger().length}`);
const boutonToutCocher = () => {
  const rien = nombreCoches() === 0;
  return boutonSimple(rien ? 'Tout cocher' : 'Tout décocher', () => { cocher(aRanger(), rien); afficher(); }, { id: 'tout' });
};

const cocheDossier = ({ nom, liste }, proprietes = {}) => {
  const gardes = liste.filter(estCoche).length;
  return coche({
    'aria-label': `Ranger dans ${nom}`,
    checked: gardes > 0,
    indeterminate: gardes > 0 && gardes < liste.length,
    onchange: (e) => { cocher(liste, e.target.checked); afficher(); },
    ...proprietes,
  });
};

// Regroupe les déplacements selon leur destination, du plus grand groupe au plus petit.
// Les sous-dossiers d'un même dossier restent ensemble.
// Une famille garde la même clé quand on change son nom.
function parDestination(deplacements) {
  const groupes = Map.groupBy(deplacements, (d) => nomDestination(d.cible));
  const ensemble = ({ cible: { base, sousDossier = '' } }) => `${base}|${sousDossier.split('\\')[0]}`;
  const tailles = new Map([...Map.groupBy(deplacements, ensemble)].map(([cle, liste]) => [cle, liste.length]));
  return [...groupes].map(([nom, liste]) => {
    const { regle } = liste[0];
    // « Documents > Cours > Anglais » s'affiche « Anglais, dans Cours ».
    const parties = nom.split(' > ');
    const dans = parties.slice(regle.parDate ? 0 : 1, -1).join(' > ');
    const differents = (valeurs) => [...new Set(valeurs.filter((valeur) => valeur !== null))].slice(0, 3).join(', ');
    const mots = differents(liste.map((d) => d.regle.valeur));
    const vus = differents(liste.map((d) => d.regle.vu ?? null));
    const indices = [vus, regle.parDate ? "D'après la date" : '', regle.parDate ? mots : mots && `Mots repérés : ${mots}`].filter(Boolean).join(', ');
    const raisons = { mot: `Ta règle : ${mots}`, famille: indices + (liste.some((d) => d.regle.anneeProbable) ? ', année à vérifier' : ''), type: `Type : ${regle.valeur}` };
    return {
      nom, liste, cle: regle.famille ?? nom, famille: regle.famille, court: parties.at(-1), dans: regle.famille ? dans : '', raison: raisons[regle.par], par: regle.par,
    };
  }).sort((a, b) => {
    const [ensembleA, ensembleB] = [ensemble(a.liste[0]), ensemble(b.liste[0])];
    return tailles.get(ensembleB) - tailles.get(ensembleA) || ensembleA.localeCompare(ensembleB) || a.nom.localeCompare(b.nom, 'fr');
  });
}

const cocheJeter = (s) => coche({
  id: `jeter-${s.source}`,
  checked: etat.aJeter.has(s.source),
  onchange: (e) => {
    if (e.target.checked) etat.aJeter.add(s.source);
    else etat.aJeter.delete(s.source);
    afficher();
  },
});

// ---------- Accueil ----------

function choixDuMode() {
  const bouton = (mode, nom) => el('button', {
    id: `mode-${mode}`,
    type: 'button',
    disabled: etat.occupe,
    'aria-pressed': String(etat.apercu.mode === mode),
    onclick: () => changerPreference('mode', mode),
  }, nom);
  return el('div', { className: 'modes', role: 'group', 'aria-label': 'Mode de rangement' },
    bouton('auto', 'Automatique'), bouton('perso', 'Personnalisé'));
}

function dossierSurveille(dossier) {
  const nombre = aRanger().filter((d) => d.dossier === dossier.chemin).length;
  let info = 'Pas surveillé';
  if (dossier.erreur) info = 'Introuvable ou interdit';
  else if (dossier.actif) info = pluriel(nombre, 'fichier à ranger', 'fichiers à ranger');

  return el('li', { className: 'surveille' },
    el('label', { title: dossier.chemin },
      dossierDessine(),
      el('span', { className: 'nom' }, el('b', {}, dossier.nom), el('small', {}, info)),
      interrupteur({
        id: `dossier-${dossier.id}`,
        checked: dossier.actif,
        onchange: (e) => changerDossier(() => window.tribio.activerDossier(dossier.id, e.target.checked)),
      })),
    dossier.ajoute ? el('button', {
      type: 'button',
      className: 'lien',
      disabled: etat.occupe,
      'aria-label': `Retirer ${dossier.nom} de la liste`,
      onclick: () => changerDossier(() => window.tribio.retirerDossier(dossier.id)),
    }, 'Retirer') : null);
}

const choixDesDossiers = () => el('section', { 'aria-label': 'Dossiers à ranger' },
  el('ul', { className: 'surveilles' }, etat.apercu.dossiers.map(dossierSurveille)),
  el('div', { className: 'sous' },
    boutonSimple('Ajouter un dossier', () => changerDossier(window.tribio.ajouterDossier), { id: 'ajouter' }),
    el('small', {}, 'Les sous-dossiers ne sont jamais fouillés.')));

function ligneDossier(groupe, ouvert) {
  return el('div', { className: `rangee ${groupe === ouvert ? 'ouverte' : ''}` },
    cocheDossier(groupe, { id: `carte-${groupe.nom}` }),
    el('button', {
      id: `voir-${groupe.cle}`,
      type: 'button',
      className: 'colonnes',
      'aria-pressed': String(groupe === ouvert),
      onclick: () => { etat.dossierOuvert = groupe.cle; afficher(); },
    },
    el('span', { className: 'libelle' }, dossierDuGroupe(groupe),
      el('span', { className: 'nom-dossier', title: groupe.nom }, el('span', {}, groupe.court), groupe.dans ? el('small', {}, `dans ${groupe.dans}`) : null)),
    el('span', { className: 'facultatif' }, groupe.raison),
    el('span', { className: 'nombre' }, groupe.liste.length),
    el('span', { className: 'nombre' }, poids(groupe.liste))));
}

const groupeDeLignes = (titre, aide, lignes) => (lignes.length === 0 ? null : el('section', {},
  el('div', { className: 'titre-groupe' }, el('h2', {}, titre), el('small', {}, aide)), lignes));

const lignesAJeter = () => groupeDeLignes('À supprimer ?', "Rien n'est coché d'avance. Ce que tu coches va à la Corbeille.",
  etat.apercu.suppressions.map((s) => el('label', { className: 'rangee' },
    cocheJeter(s),
    el('span', { className: 'colonnes a-jeter', title: s.nom },
      el('span', { className: 'libelle' }, visuelFichier(s), el('span', {}, s.nom)),
      el('span', { className: 'facultatif' }, pourquoiSupprimer(s)),
      el('span', { className: 'nombre' }, tailleLisible(s.taille))))));

// Le volet de droite, comme dans l'Explorateur : ce que contiendra le dossier choisi.
function volet(groupe) {
  const famille = etat.apercu.familles.find((f) => f.id === groupe.famille && !f.parRegle);
  return el('aside', { className: 'volet', 'aria-label': `Détails du dossier ${groupe.court}` },
    dossierDuGroupe(groupe, 'grand'),
    el('h2', {}, groupe.court),
    etat.apercu.mode === 'perso' && famille ? el('label', { className: 'renommer' },
      el('small', {}, 'Nom du dossier'),
      el('input', {
        id: 'volet-nom',
        type: 'text',
        className: 'champ',
        value: famille.nom,
        maxLength: 80,
        disabled: etat.occupe,
        onchange: (e) => changerFamille(famille, { nom: e.target.value }),
      })) : null,
    el('dl', {},
      el('dt', {}, 'Emplacement'), el('dd', {}, groupe.nom),
      el('dt', {}, 'Pourquoi'), el('dd', {}, groupe.raison),
      el('dt', {}, 'Taille'), el('dd', {}, poids(groupe.liste))),
    el('h3', {}, 'Fichiers'),
    el('ul', {}, groupe.liste.map((d) => el('li', {}, el('label', {},
      coche({
        id: `volet-${d.source}`,
        checked: estCoche(d),
        onchange: (e) => { cocher([d], e.target.checked); afficher(); },
      }),
      visuelFichier(d),
      el('span', {}, d.nom))))));
}

// Ce qui prend le plus de place parmi les fichiers choisis, comme la page Stockage de Windows.
function barreDePlace() {
  const choisis = aRanger().filter(estCoche);
  if (choisis.length === 0) return null;
  const parts = [...Map.groupBy(choisis, (d) => visuel(d.type))]
    .map(([ton, liste]) => ({ ton, nom: liste[0].type ?? 'Autres', liste, octets: liste.reduce((total, d) => total + d.taille, 0) }))
    .sort((a, b) => b.octets - a.octets);
  return el('section', { id: 'place' },
    el('p', {}, el('span', {}, 'Place prise par les fichiers choisis'), el('b', {}, poids(choisis))),
    el('div', { className: 'barre', 'aria-hidden': 'true' }, parts.map(({ ton, octets }) => {
      const part = el('span', { className: `ton-${ton}` });
      part.style.flexGrow = Math.max(octets, 1);
      return part;
    })),
    el('ul', {}, parts.map(({ ton, nom, liste }) => el('li', { className: `ton-${ton}` }, el('small', {}, `${nom} : ${poids(liste)}`)))));
}

function barreEtat() {
  const choisis = aRanger().filter(estCoche);
  const jetes = etat.apercu.suppressions.filter((s) => etat.aJeter.has(s.source));
  return el('footer', { className: 'etat' },
    el('span', {}, pluriel(choisis.length, 'fichier choisi', 'fichiers choisis') + (choisis.length > 0 ? `, ${poids(choisis)}` : '')),
    el('span', {}, `À la Corbeille : ${jetes.length > 0 ? `${fichiers(jetes.length)}, ${poids(jetes)}` : 'rien'}`),
    el('span', {}, `Dernier rangement : ${etat.historique.length > 0 ? dateLisible(etat.historique[0].date).toLowerCase() : 'aucun'}`));
}

function ecranAccueil() {
  const { mode, dossiers } = etat.apercu;
  const auto = mode === 'auto';
  const deplacements = aRanger();
  const actifs = dossiers.filter((d) => d.actif);
  const groupes = parDestination(deplacements);
  const ouvert = groupes.find((g) => g.cle === etat.dossierOuvert) ?? groupes[0];

  let sousTitre = `Dans ${enListe(actifs.map((d) => d.nom))}. Rien ne bouge avant ton accord.`;
  if (actifs.length === 0) {
    sousTitre = auto ? 'Aucun dossier choisi. Tu peux en choisir un dans Options.' : 'Choisis au moins un dossier à surveiller.';
  }

  return [
    entete(deplacements.length > 0 ? pluriel(deplacements.length, 'fichier à ranger', 'fichiers à ranger') : 'Rien à ranger', sousTitre,
      el('button', {
        id: 'analyser', type: 'button', className: 'principal', disabled: etat.occupe || actifs.length === 0, onclick: lancerAnalyse,
      }, etat.occupe ? 'Analyse en cours' : auto ? 'Vérifier et ranger' : "Voir l'aperçu")),
    avertissements(),
    choixDuMode(),
    el('div', { className: ouvert ? 'accueil' : '' },
      el('div', { className: 'liste' },
        auto ? null : choixDesDossiers(),
        barreDePlace(),
        groupes.length > 0 ? el('div', { className: 'entete tout-cocher' }, compteCoches(), boutonToutCocher()) : null,
        groupes.length > 0 ? el('div', { className: 'colonnes titres', 'aria-hidden': 'true' },
          el('span', {}, 'Dossier'), el('span', { className: 'facultatif' }, 'Pourquoi'),
          el('span', { className: 'nombre' }, 'Fichiers'), el('span', { className: 'nombre' }, 'Taille')) : null,
        groupeDeLignes('Par sujet', "Dossiers proposés d'après les noms, les dates et ce que montrent les photos. Décoche ce que tu ne veux pas.",
          groupes.filter((g) => g.par !== 'type').map((g) => ligneDossier(g, ouvert))),
        groupeDeLignes('Par type', 'Le reste, selon la sorte de fichier.',
          groupes.filter((g) => g.par === 'type').map((g) => ligneDossier(g, ouvert))),
        lignesAJeter()),
      ouvert ? volet(ouvert) : null),
    barreEtat(),
  ];
}

// ---------- Aperçu ----------

// « Bureau → Documents > Vacances »
const trajet = (depart, arrivee) => el('span', { className: 'trajet' }, el('span', {}, depart), icone('fleche', 12), el('b', {}, arrivee));

const DISCRETS = new Set(['dossier', 'cache-ou-systeme', 'deja-range']);

function restent(laisses) {
  if (laisses.length === 0) return null;
  const visibles = laisses.filter((f) => !DISCRETS.has(f.raison));
  const compte = (raison, un, plusieurs) => {
    const nombre = laisses.filter((f) => f.raison === raison).length;
    return nombre > 0 ? pluriel(nombre, un, plusieurs) : null;
  };
  const autres = [
    compte('dossier', 'dossier', 'dossiers'),
    compte('cache-ou-systeme', 'fichier caché ou système', 'fichiers cachés ou système'),
    compte('deja-range', 'fichier déjà au bon endroit', 'fichiers déjà au bon endroit'),
  ].filter(Boolean);
  return el('details', { id: 'restent', className: 'carte repli', open: etat.restentOuverts, ontoggle: (e) => { etat.restentOuverts = e.target.open; } },
    el('summary', { id: 'restent-titre' }, el('b', {}, `Restent en place (${laisses.length})`)),
    el('ul', {}, visibles.map((f) => el('li', { className: 'reste' },
      icone('cadenas', 14), el('span', {}, f.nom), el('small', {}, `${nomDossier(f.dossier)}. ${raisonLisible(f.raison)}`),
      f.raison === 'refuse' ? el('button', { type: 'button', className: 'lien', disabled: etat.occupe, 'aria-label': `Proposer à nouveau ${f.nom}`, onclick: () => reproposer(f.source) }, 'Proposer à nouveau') : null))),
    autres.length > 0 ? el('small', {}, `Tribio ne touche pas non plus à : ${autres.join(', ')}.`) : null);
}

function texteRanger(coches, jetes) {
  if (etat.occupe) return 'Un instant';
  const ranger = coches < aRanger().length ? 'Ranger' : 'Tout ranger';
  if (jetes === 0) return coches > 0 ? `${ranger} (${fichiers(coches)})` : ranger;
  return coches > 0 ? `${ranger} (${coches}) et jeter (${jetes})` : `Mettre ${fichiers(jetes)} à la Corbeille`;
}

// ----- Le fichier montré en grand, à gauche

function regarder(source) {
  etat.regarde = source;
  afficher();
}

async function chargerGrande(f) {
  const cle = cleImage(f);
  if (etat.grande.cle === cle) return;
  etat.grande = { cle, adresse: null };
  const adresse = await window.tribio.miniature(f.source, true).catch(() => null);
  if (etat.grande.cle !== cle || !adresse) return; // un autre fichier a été choisi entre-temps
  etat.grande.adresse = adresse;
  document.getElementById('grande')?.replaceChildren(image(adresse));
}

function grandeImage(f) {
  if (f.type !== 'Images') return iconeFichier(f.nom);
  chargerGrande(f);
  const petite = miniatures.get(cleImage(f));
  const adresse = etat.grande.adresse ?? (typeof petite === 'string' ? petite : null);
  return adresse ? image(adresse) : iconeFichier(f.nom);
}

function visionneuse(liste) {
  const f = liste.find((autre) => autre.source === etat.regarde) ?? liste.find((autre) => autre.type === 'Images') ?? liste[0];
  if (!f) return null;
  etat.regarde = f.source;
  const position = liste.indexOf(f);
  const voisin = (pas, dessin, texte) => el('button', {
    id: `voisin${pas}`, type: 'button', className: 'secondaire', disabled: !liste[position + pas], 'aria-label': texte, title: texte, onclick: () => regarder(liste[position + pas].source),
  }, icone(dessin, 14));
  const aRangerIci = f.cible !== undefined;
  return el('aside', { className: 'visionneuse', 'aria-label': 'Fichier choisi' },
    el('div', { id: 'grande', className: f.type === 'Images' ? 'photo' : '' }, grandeImage(f)),
    el('div', { className: 'defiler' }, voisin(-1, 'gauche', 'Fichier précédent'),
      el('small', {}, `${position + 1} sur ${liste.length}`), voisin(1, 'droite', 'Fichier suivant')),
    el('h2', {}, f.nom),
    aRangerIci ? trajet(nomDossier(f.dossier), nomDestination(f.cible)) : trajet(nomDossier(f.dossier), 'Corbeille, si tu le coches'),
    el('small', {}, `${aRangerIci ? pourquoi(f) : pourquoiSupprimer(f)}. ${tailleLisible(f.taille)}.`),
    aRangerIci && etat.apercu.mode === 'perso' && f.regle.par !== 'mot' && !f.regle.impose
      ? boutonSimple('Toujours ranger comme ça', () => preparerRegle(f), { id: 'faire-regle' }) : null,
    aRangerIci ? boutonSimple('Ne plus proposer ce fichier', () => nePlusProposer([f]), { id: 'refuser-fichier' }) : null);
}

// ----- La liste, dossier par dossier

// La coche décide, le reste de la ligne montre le fichier en grand.
const ligneFichier = (f, laCoche, note) => el('div', { className: `fichier ${f.source === etat.regarde ? 'ouverte' : ''}` },
  laCoche,
  el('button', { id: `regarder-${f.source}`, type: 'button', 'aria-pressed': String(f.source === etat.regarde), onclick: () => regarder(f.source) },
    visuelFichier(f),
    el('span', { className: 'nom' }, el('span', {}, f.nom), note ? el('small', {}, note) : null),
    el('small', { className: 'facultatif' }, nomDossier(f.dossier)),
    el('small', { className: 'nombre' }, tailleLisible(f.taille))));

function groupeApercu(groupe, ouverts) {
  const ouvert = ouverts.has(groupe.cle);
  const famille = etat.apercu.mode === 'perso' ? etat.apercu.familles.find((f) => f.id === groupe.famille && !f.parRegle) : undefined;
  const departs = [...new Set(groupe.liste.map((d) => nomDossier(d.dossier)))];
  const noms = groupe.liste.slice(0, 3).map((d) => d.nom).join(', ') + (groupe.liste.length > 3 ? '…' : '');
  const basculer = () => {
    etat.ouverts = new Set(ouverts);
    if (ouvert) etat.ouverts.delete(groupe.cle);
    else etat.ouverts.add(groupe.cle);
    afficher();
  };
  return el('div', { className: 'carte groupe' },
    el('div', { className: 'tete' },
      cocheDossier(groupe, { id: `groupe-${groupe.nom}` }),
      el('button', { id: `ouvrir-${groupe.cle}`, type: 'button', 'aria-expanded': String(ouvert), onclick: basculer },
        dossierDuGroupe(groupe),
        el('span', { className: 'nom' }, trajet(enListe(departs), groupe.nom), el('small', {}, ouvert ? groupe.raison : noms)),
        el('small', { className: 'nombre' }, `${fichiers(groupe.liste.length)}, ${poids(groupe.liste)}`),
        icone(ouvert ? 'haut' : 'bas', 14))),
    ouvert ? el('div', { className: 'renommer' },
      famille ? el('label', {}, el('small', {}, 'Nom du dossier'), el('input', {
        type: 'text',
        id: `nom-${famille.id}`,
        className: 'champ',
        value: famille.nom,
        maxLength: 80,
        disabled: etat.occupe,
        onchange: (e) => changerFamille(famille, { nom: e.target.value }),
      })) : null,
      famille ? boutonSimple('Ne pas créer ce dossier', () => proposerDossier(famille.id, false), { id: `couper-${famille.id}` }) : null,
      boutonSimple('Ne plus proposer', () => nePlusProposer(groupe.liste), { id: `refuser-${groupe.nom}`, title: 'Ces fichiers resteront où ils sont, et Tribio ne les proposera plus.' }),
      el('button', {
        id: `ranger-${groupe.nom}`,
        type: 'button',
        className: 'secondaire',
        disabled: etat.occupe || !groupe.liste.some(estCoche),
        onclick: () => ranger(groupe),
      }, 'Ranger ce dossier')) : null,
    ouvert ? groupe.liste.map((d) => ligneFichier(d, coche({
      id: `fichier-${d.source}`,
      checked: estCoche(d),
      'aria-label': `Ranger ${d.nom}`,
      onchange: (e) => { cocher([d], e.target.checked); afficher(); },
    }), d.nom === d.nomFinal ? null : pourquoi(d))) : null);
}

const dossiersCoupes = () => etat.apercu.familles.filter((f) => !f.active).map((famille) => el('p', { className: 'sous' },
  el('small', {}, `Tu ne veux pas du dossier ${famille.id.replaceAll('\\', ' > ')} : ses fichiers vont avec les autres.`),
  el('button', { id: `remettre-${famille.id}`, type: 'button', className: 'lien', disabled: etat.occupe, onclick: () => proposerDossier(famille.id, true) }, 'Remettre ce dossier')));

function ecranApercu() {
  const { mode, laisses, suppressions } = etat.apercu;
  const deplacements = aRanger();
  const coches = nombreCoches();
  const groupes = parDestination(deplacements);
  const ouverts = etat.ouverts ?? new Set(groupes.slice(0, 1).map((g) => g.cle));
  const toutOuvert = groupes.every((g) => ouverts.has(g.cle));
  const montre = visionneuse([...groupes.flatMap((g) => g.liste), ...suppressions.filter((s) => !groupes.some((g) => g.liste.some((d) => d.source === s.source)))]);
  return [
    carteBilan(),
    el('div', { className: 'collant' },
      entete('Aperçu du rangement', etat.bilan ? 'Voici ce qui reste dans tes dossiers.' : "Rien n'a bougé. Décoche ce que tu veux laisser pour plus tard.",
        el('button', {
          id: 'ranger',
          type: 'button',
          className: 'principal',
          disabled: etat.occupe || (coches === 0 && etat.aJeter.size === 0),
          onclick: () => ranger(),
        }, texteRanger(coches, etat.aJeter.size)))),
    avertissements(),
    el('div', { className: montre ? 'apercu' : '' },
      montre,
      el('div', { className: 'liste' },
        deplacements.length > 0 ? el('section', { className: 'groupes' },
          el('div', { className: 'entete' },
            compteCoches(),
            boutonSimple(toutOuvert ? 'Tout replier' : 'Tout ouvrir', () => { etat.ouverts = new Set(toutOuvert ? [] : groupes.map((g) => g.cle)); afficher(); }, { id: 'tout-ouvrir' }),
            boutonToutCocher()),
          groupes.map((g) => groupeApercu(g, ouverts)))
          : el('p', { className: 'carte' }, 'Aucun fichier à ranger dans les dossiers choisis.'),
        mode === 'perso' ? dossiersCoupes() : null,
        suppressions.length > 0 ? el('section', { className: 'carte groupe' },
          el('h2', {}, 'À supprimer ?'),
          el('small', {}, "Rien n'est coché d'avance. Ce que tu coches ira à la Corbeille de Windows, où tu peux le récupérer."),
          suppressions.map((s) => ligneFichier(s, cocheJeter(s), pourquoiSupprimer(s)))) : null,
        restent(laisses))),
  ];
}

// ---------- Historique ----------

function ligneHistorique(lot, element) {
  const annulable = element.type === 'deplacement' && element.etat === 'fait';
  let trajet = `${nomDuDossier(element.source)} → ${element.type === 'corbeille' ? 'Corbeille' : nomDuDossier(element.destination)}`;
  if (element.etat === 'annule') trajet = `De retour dans ${nomDuDossier(element.retour)}`;
  return el('li', { className: 'ligne' },
    iconeFichier(element.nom),
    el('span', { className: 'nom', title: element.destination ?? element.source }, el('span', {}, element.nom), el('small', {}, trajet)),
    annulable
      ? boutonSimple('Annuler', () => annuler(lot.id, [element.id]), { 'aria-label': `Annuler le déplacement de ${element.nom}` })
      : el('small', {}, element.type === 'corbeille' ? 'À récupérer dans la Corbeille' : 'Annulé'));
}

// Un dossier rangé, avec son bouton pour annuler ce dossier seulement. Ses fichiers se déplient.
function dossierHistorique(lot, dossier, elements) {
  const cle = `${lot.id}|${dossier}`;
  const morceaux = dossier.split(/[\\/]/);
  const [parent, nom] = morceaux.slice(-2);
  const estDedans = morceaux.length > 4; // « C:\Users\Nom\Images » : le nom du compte ne dit rien
  const annulables = elements.filter((e) => e.etat === 'fait');
  const ouvert = etat.historiqueOuverts.has(cle);
  const basculer = () => {
    if (!etat.historiqueOuverts.delete(cle)) etat.historiqueOuverts.add(cle);
    afficher();
  };
  return el('div', { className: 'groupe range' },
    el('div', { className: 'tete' },
      el('button', { id: `deplier-${cle}`, type: 'button', 'aria-expanded': String(ouvert), title: dossier, onclick: basculer },
        dossierDessine({ dessin: aUnDessin(nom) ? nom : null }),
        el('span', { className: 'nom' }, el('b', {}, nom), estDedans ? el('small', {}, `dans ${parent}`) : null),
        el('small', { className: 'nombre' }, fichiers(elements.length)),
        icone(ouvert ? 'haut' : 'bas', 14)),
      annulables.length > 0
        ? boutonSimple('Annuler ce dossier', () => annuler(lot.id, annulables.map((e) => e.id)), { id: `annuler-dossier-${cle}`, 'aria-label': `Annuler le rangement dans ${nom}` })
        : el('small', {}, 'Annulé')),
    ouvert ? el('ul', {}, elements.map((element) => ligneHistorique(lot, element))) : null);
}

function contenuDuLot(lot) {
  const { deplacement = [], corbeille = [] } = Object.groupBy(lot.elements, (e) => e.type);
  const parDossier = Map.groupBy(deplacement, (e) => e.destination.replace(/[\\/][^\\/]*$/, ''));
  return [
    ...[...parDossier].sort(([a], [b]) => a.localeCompare(b, 'fr')).map(([dossier, elements]) => dossierHistorique(lot, dossier, elements)),
    corbeille.length > 0 ? el('ul', {}, corbeille.map((element) => ligneHistorique(lot, element))) : null,
  ];
}

function ecranHistorique() {
  return [
    carteBilan(),
    entete('Historique', 'Chaque dossier rangé est ici. Annuler remet ses fichiers là où ils étaient, et retire les dossiers créés par Tribio s’ils sont vides.'),
    avertissements(),
    ...etat.historique.map((lot) => el('section', { className: 'carte' },
      el('div', { className: 'entete' },
        el('div', {}, el('h2', {}, dateLisible(lot.date))),
        lot.elements.some((e) => e.type === 'deplacement' && e.etat === 'fait')
          ? boutonSimple('Tout annuler', () => annuler(lot.id), { id: `annuler-${lot.id}` }) : null),
      contenuDuLot(lot))),
    etat.historique.length === 0 ? el('p', { className: 'carte' }, "Tribio n'a encore rien déplacé.") : null,
  ];
}

// ---------- Règles ----------

// Choix d'un dossier : un dossier de Windows, et un sous-dossier facultatif.
function choixDestination({ id, destination, nePasBouger = false, surChangement }) {
  const base = el('select', {
    id: `${id}-base`,
    className: 'champ',
    disabled: etat.occupe,
    'aria-label': 'Dossier',
    onchange: () => surChangement(lire()),
  }, Object.entries(BASES).map(([cle, nom]) => el('option', { value: cle }, nom)),
  nePasBouger ? el('option', { value: '' }, 'Ne pas bouger') : null);
  base.value = destination?.base ?? '';
  const sousDossier = el('input', {
    id: `${id}-sous`,
    type: 'text',
    className: 'champ',
    value: destination?.sousDossier ?? '',
    maxLength: 80,
    placeholder: 'Dossier dedans (facultatif)',
    'aria-label': 'Dossier dedans, facultatif',
    disabled: etat.occupe || destination === null,
    onchange: () => surChangement(lire()),
  });
  const lire = () => (base.value === '' ? null : { base: base.value, sousDossier: sousDossier.value });
  return el('span', { className: 'vers' }, base, sousDossier);
}

const formulaire = (surEnvoi, ...contenu) => el('form', {
  className: 'formulaire',
  onsubmit: (e) => { e.preventDefault(); surEnvoi(); },
}, contenu);

const boutonAjouter = (id, texte) => el('button', { id, type: 'submit', className: 'secondaire', disabled: etat.occupe }, texte);

// « chorale.pdf → Documents > Chorale » : ce que fait une règle, en vrai.
const exempleDeRegle = (nom, destination) => el('span', { className: 'exemple' }, iconeFichier(nom), trajet(nom, nomDestination(destination)));

function texteTrouves() {
  const { trouves, brouillon } = etat;
  if (brouillon.mot.trim() === '') return ['Écris un mot : Tribio te montre ici ce que ferait la règle. Pour plusieurs mots, mets des virgules.'];
  if (trouves.length === 0) return ['Aucun fichier pour le moment. La règle servira pour les prochains.'];
  return [
    `${pluriel(trouves.length, 'fichier sera rangé', 'fichiers seront rangés')} comme ça :`,
    ...trouves.slice(0, 3).map((nom) => exempleDeRegle(nom, brouillon)),
    trouves.length > 3 ? `et ${trouves.length - 3} de plus` : '',
  ];
}

const montrerTrouves = () => document.getElementById('trouves')?.replaceChildren(...texteTrouves());

function carteNouvelleRegle() {
  const { brouillon } = etat;
  const creer = () => ajouterMots(
    motsDuBrouillon(),
    { base: brouillon.base, sousDossier: brouillon.sousDossier },
    () => { Object.assign(brouillon, { mot: '', sousDossier: '' }); etat.trouves = []; },
  );
  return el('section', { className: 'carte' },
    el('h2', {}, 'Crée ta règle'),
    formulaire(creer,
      el('label', {}, el('span', {}, 'Si le nom contient'), el('input', {
        id: 'mot',
        type: 'text',
        className: 'champ',
        maxLength: 200,
        placeholder: 'par exemple : vacances',
        value: brouillon.mot,
        disabled: etat.occupe,
        'aria-describedby': 'trouves',
        oninput: (e) => { brouillon.mot = e.target.value; essayerBrouillon(); },
      })),
      el('div', { className: 'large' }, el('span', {}, 'alors ranger dans'), choixDestination({
        id: 'mot', destination: brouillon, surChangement: (destination) => { Object.assign(brouillon, destination); montrerTrouves(); },
      })),
      el('button', { id: 'ajouter-mot', type: 'submit', className: 'principal', disabled: etat.occupe }, 'Créer la règle')),
    el('div', { id: 'trouves', role: 'status' }, texteTrouves()));
}

function ligneRegle(regle) {
  const { nom, mots, destination, prete, active, exemple, nombre } = regle;
  const memes = new Set(mots);
  const retirer = () => changerRegles({ mots: etat.apercu.regles.mots.filter((r) => !memes.has(r.mot)) });
  const titre = nom ?? destination.sousDossier ?? nomDestination(destination);
  return el('li', { className: `ligne regle ${active ? '' : 'eteinte'}` },
    dossierDessine({ dessin: destination.base }),
    el('span', { className: 'nom' },
      el('b', {}, titre),
      el('small', {}, `Si le nom contient ${mots.slice(0, 3).map((mot) => `« ${mot} »`).join(' ou ')}${mots.length > 3 ? '…' : ''}`),
      exemple ? exempleDeRegle(exemple, destination) : null),
    el('small', { className: 'nombre' }, nombre > 0 ? pluriel(nombre, 'fichier trouvé', 'fichiers trouvés') : 'Aucun fichier pour le moment'),
    prete ? el('label', { className: 'marche' }, el('small', {}, active ? 'Activée' : 'Désactivée'), interrupteur({
      id: `prete-${nom}`,
      checked: active,
      'aria-label': `Règle ${nom}`,
      onchange: () => (active ? retirer() : ajouterMots(mots, destination)),
    })) : boutonSimple('Retirer', retirer, { 'aria-label': `Retirer la règle ${titre}` }));
}

function carteRegles(titre, regles) {
  if (regles.length === 0) return null;
  return el('section', { className: 'carte' }, el('h2', {}, titre), el('ul', {}, regles.map(ligneRegle)));
}

function autresReglages() {
  const { types, familles } = etat.apercu.regles;
  return el('details', { id: 'types', className: 'carte repli', open: etat.reglagesOuverts, ontoggle: (e) => { etat.reglagesOuverts = e.target.open; } },
    el('summary', { id: 'types-titre' }, el('b', {}, 'Et les fichiers sans règle ?')),
    el('label', { className: 'reglage' },
      el('span', { className: 'nom' }, el('b', {}, 'Regrouper ce qui va ensemble'),
        el('small', {}, 'Par exemple, plage.jpg et hôtel.pdf ensemble dans un dossier Vacances.')),
      interrupteur({ id: 'familles', checked: familles, onchange: (e) => changerRegles({ familles: e.target.checked }) })),
    el('p', { className: 'discret' }, 'Le reste est rangé selon la sorte de fichier :'),
    el('ul', {}, types.map((type) => el('li', { className: 'ligne' },
      iconeType(type.nom),
      el('span', { className: 'nom', title: type.extensions.join(', ') }, el('span', {}, type.nom), el('small', {}, EXEMPLES[type.nom])),
      choixDestination({
        id: `type-${type.nom}`,
        destination: type.destination,
        nePasBouger: true,
        surChangement: (destination) => changerRegles({
          types: types.map((t) => (t === type ? { ...t, destination } : t)),
        }),
      })))),
    el('small', {}, 'Tribio laisse en place ce qu’il ne reconnaît pas.'));
}

const ecranRegles = () => [
  entete('Règles', 'Une règle dit à Tribio : « quand le nom d’un fichier contient ce mot, range-le toujours dans ce dossier ». Rien ne bouge avant ton accord dans l’aperçu.'),
  avertissements(),
  carteNouvelleRegle(),
  carteRegles('Tes règles', etat.apercu.listeRegles.filter((regle) => !regle.prete)),
  carteRegles('Règles toutes prêtes', etat.apercu.listeRegles.filter((regle) => regle.prete)),
  autresReglages(),
];

// ---------- Options ----------

function grandsChoixDuMode() {
  const choix = (mode, nom, explication) => el('button', {
    id: `mode-${mode}`,
    type: 'button',
    disabled: etat.occupe,
    'aria-pressed': String(etat.apercu.mode === mode),
    onclick: () => changerPreference('mode', mode),
  }, el('b', {}, nom), el('small', {}, explication));
  return el('div', { className: 'grands-choix', role: 'group', 'aria-label': 'Mode' },
    choix('auto', 'Automatique', 'Tribio prépare tout. Tu choisis parmi ses suggestions.'),
    choix('perso', 'Personnalisé', 'Tu règles toi-même les dossiers, les noms et les règles.'));
}

// Une rangée de boutons pour une préférence, chacun avec sa pastille de couleur.
const cartePreference = (nom, titre, valeurs) => el('section', { className: 'carte' },
  el('h2', {}, titre),
  el('div', { className: 'pastilles', role: 'group', 'aria-label': titre },
    Object.entries(valeurs).map(([valeur, texte]) => el('button', {
      id: `${nom}-${valeur}`,
      type: 'button',
      disabled: etat.occupe,
      'aria-pressed': String(etat.apercu[nom] === valeur),
      onclick: () => changerPreference(nom, valeur),
    }, texte))));

function carteExceptions() {
  const { exceptions } = etat.apercu.regles;
  const { brouillon } = etat;
  const ligne = (texte, cle, valeur) => el('li', { className: 'ligne' },
    el('span', { className: 'nom' }, texte),
    boutonSimple('Retirer', () => changerRegles({
      exceptions: { ...exceptions, [cle]: exceptions[cle].filter((v) => v !== valeur) },
    }), { 'aria-label': `Retirer l'exception ${valeur}` }));

  // « .psd » ou « *.psd » : tous les fichiers de ce type. Sinon, un nom de fichier précis.
  const ajouter = () => {
    const texte = brouillon.exception.trim();
    const cle = /^\*?\.[^.]+$/.test(texte) ? 'extensions' : 'noms';
    changerRegles({ exceptions: { ...exceptions, [cle]: [...exceptions[cle], texte] } }, () => { brouillon.exception = ''; });
  };

  return el('section', { className: 'carte' },
    el('h2', {}, 'Exceptions'),
    el('p', { className: 'discret' }, 'Tribio ne déplace jamais ces fichiers et ne propose pas de les supprimer.'),
    el('ul', {},
      exceptions.noms.map((nom) => ligne(nom, 'noms', nom)),
      exceptions.extensions.map((extension) => ligne(`Tous les fichiers .${extension}`, 'extensions', extension))),
    formulaire(ajouter,
      el('label', {}, el('small', {}, 'Nom du fichier, ou extension'), el('input', {
        id: 'exception',
        type: 'text',
        className: 'champ',
        maxLength: 255,
        placeholder: 'par exemple : notes.txt ou .psd',
        value: brouillon.exception,
        disabled: etat.occupe,
        oninput: (e) => { brouillon.exception = e.target.value; },
      })),
      boutonAjouter('ajouter-exception', "Ajouter l'exception")));
}

const carteImages = () => el('section', { className: 'carte' },
  el('label', { className: 'reglage' },
    el('span', { className: 'nom' }, el('b', {}, 'Regarder ce que montrent les photos'),
      el('small', {}, "Plage, animaux, nourriture… Tout se passe sur ton PC : aucune image n'est envoyée, et Tribio ne cherche pas à savoir qui est sur la photo.")),
    interrupteur({
      id: 'regarder-images',
      checked: etat.apercu.images === 'regarder',
      onchange: (e) => demander(async () => {
        etat.imagesPretes = false;
        await window.tribio.changerPreference('images', e.target.checked ? 'regarder' : 'ignorer');
        etat.apercu = await window.tribio.apercu(etat.choix);
      }),
    })));

function carteRefus() {
  const { fichiers: refuses, familles } = etat.apercu.refus;
  if (refuses.length === 0 && familles.length === 0) return null;
  const ligne = (visuel, nom, detail, action) => el('li', { className: 'ligne' }, visuel,
    el('span', { className: 'nom' }, el('span', {}, nom), el('small', {}, detail)),
    boutonSimple('Proposer à nouveau', action, { 'aria-label': `Proposer à nouveau ${nom}` }));
  return el('section', { id: 'refus', className: 'carte' },
    el('div', { className: 'entete' },
      el('div', {}, el('h2', {}, 'Ce que Tribio ne propose plus'), el('p', { className: 'discret' }, 'Parce que tu as cliqué sur « Ne plus proposer » ou « Ne pas créer ce dossier ».')),
      boutonSimple('Tout proposer à nouveau', () => reproposer(), { id: 'tout-reproposer' })),
    el('ul', {},
      familles.map((id) => ligne(dossierDessine(), id.replaceAll('\\', ' > '), 'Dossier', () => proposerDossier(id, true))),
      refuses.map(({ source, nom }) => ligne(iconeFichier(nom), nom, nomDuDossier(source), () => reproposer(source)))));
}

const ecranOptions = () => [
  el('h1', {}, 'Options'),
  avertissements(),
  el('section', { className: 'carte' }, el('h2', {}, 'Mode'), grandsChoixDuMode()),
  el('section', { className: 'carte' }, el('h2', {}, 'Dossiers à ranger'), choixDesDossiers()),
  carteExceptions(),
  carteImages(),
  carteRefus(),
  cartePreference('theme', 'Thème', { sombre: 'Sombre', clair: 'Clair' }),
  cartePreference('couleur', 'Couleur', { vert: 'Vert', bleu: 'Bleu', orange: 'Orange' }),
  el('section', { className: 'carte a-propos' },
    el('img', { src: 'logo.svg', width: 48, height: 48, alt: '' }),
    el('p', {}, el('b', {}, 'Tribio'), ` ${etat.apercu.version}`, el('br'), 'Développé par Rémi Poulet-Denecque', el('br'),
      el('small', {}, "Tes fichiers restent sur ton PC, rien n'est envoyé. Tribio va sur Internet seulement pour se mettre à jour, depuis GitHub.")),
    boutonSimple('Revoir le guide', () => { etat.etape = 0; allerA('guide'); }, { id: 'revoir-guide' })),
];

// ---------- Guide de départ ----------

const ligneGuide = (dessin, titre, explication) => el('li', { className: 'ligne' },
  el('span', { className: 'icone' }, icone(dessin, 20)),
  el('span', { className: 'nom' }, el('b', {}, titre), el('small', {}, explication)));

const ETAPES = [
  () => [
    el('img', { src: 'logo.svg', width: 60, height: 60, alt: '' }),
    el('h1', {}, 'Bienvenue dans Tribio'),
    el('p', {}, 'Tribio range les fichiers qui traînent sur ton PC dans les bons dossiers : les photos dans Images, les PDF dans Documents, et ainsi de suite.'),
    el('p', { className: 'discret' }, "Tes fichiers restent sur ton PC. Tribio va sur Internet seulement pour se mettre à jour.", el('br'), 'Développé par Rémi Poulet-Denecque.'),
  ],
  () => [
    el('h1', {}, 'Comment veux-tu ranger ?'),
    grandsChoixDuMode(),
    el('p', { className: 'discret' }, 'Tu pourras changer à tout moment.'),
  ],
  () => [el('h1', {}, 'Quels dossiers veux-tu ranger ?'), choixDesDossiers()],
  () => [
    el('h1', {}, "C'est toi qui décides"),
    el('ul', {},
      ligneGuide('loupe', 'Tribio regarde', 'Il lit les noms et les dates, regarde les photos, et regroupe ce qui va ensemble.'),
      ligneGuide('valide', 'Tu vérifies', 'Décoche ce que tu veux laisser. Rien ne bouge avant ton clic sur Ranger.'),
      ligneGuide('historique', 'Tu peux annuler', "Chaque déplacement est noté dans l'Historique.")),
  ],
];

// La toute première fois, rien n'est lu avant ce choix.
const premierChoix = () => el('div', { className: 'grands-choix' },
  el('button', { id: 'choix-essai', type: 'button', disabled: etat.occupe, onclick: () => demander(() => window.tribio.changerEssai(true)) },
    el('b', {}, 'Essayer avec de faux fichiers'), el('small', {}, 'Pour découvrir Tribio sans risque. Tes fichiers ne sont ni lus ni touchés.')),
  el('button', { id: 'choix-vrai', type: 'button', disabled: etat.occupe, onclick: () => demander(async () => { await analyser(); etat.etape = 1; }) },
    el('b', {}, 'Commencer avec mes fichiers'), el('small', {}, 'Tribio regarde les noms et les photos, et rien ne bouge avant ton accord.')));

function ecranGuide() {
  const { etape } = etat;
  const derniere = etape === ETAPES.length - 1;
  const changer = (nouvelle) => { etat.etape = nouvelle; afficher(); window.scrollTo(0, 0); };
  const aChoisir = etape === 0 && etat.apercu.guide === 'a-voir' && !etat.apercu.essai;
  const finir = () => changerPreference('guide', 'vu').then(() => allerA('accueil'));
  return [
    avertissements(),
    el('section', { className: 'carte guide' },
      ETAPES[etape](),
      aChoisir ? premierChoix() : null,
      el('div', { className: 'entete' },
        el('small', {}, `Étape ${etape + 1} sur ${ETAPES.length}`),
        derniere || aChoisir ? null : boutonSimple('Passer', finir, { id: 'guide-passer' }),
        etape > 0 ? boutonSimple('Retour', () => changer(etape - 1), { id: 'guide-retour' }) : null,
        aChoisir ? null : el('button', {
          id: 'guide-suite', type: 'button', className: 'principal', disabled: etat.occupe, onclick: () => (derniere ? finir() : changer(etape + 1)),
        }, derniere ? 'Commencer' : 'Suivant'))),
  ];
}

// ---------- Affichage ----------

const ECRANS = {
  accueil: { nom: 'Accueil', construire: ecranAccueil },
  apercu: { nom: 'Aperçu', construire: ecranApercu },
  regles: { nom: 'Règles', construire: ecranRegles, visible: () => etat.apercu?.mode === 'perso' },
  historique: { nom: 'Historique', construire: ecranHistorique },
  options: { nom: 'Options', construire: ecranOptions },
  guide: { nom: 'Guide', construire: ecranGuide, visible: () => false },
};

const bandeauEssai = () => (etat.apercu.essai ? el('div', { id: 'essai', className: 'carte sous' },
  el('span', { className: 'nom' }, el('b', {}, 'Essai avec de faux fichiers'), el('small', {}, 'Amuse-toi, tes vrais fichiers ne sont pas touchés.')),
  boutonSimple('Voir les faux dossiers', () => window.tribio.ouvrirEssai()),
  boutonSimple("Quitter l'essai", () => demander(() => window.tribio.changerEssai(false)), { id: 'quitter-essai' })) : null);

function afficher() {
  const actif = document.activeElement?.id;
  const position = window.scrollY;
  surveillant.disconnect();

  menu.replaceChildren(...Object.entries(ECRANS).filter(([, { visible }]) => visible?.() ?? true).map(([cle, { nom }]) => el('button', {
    type: 'button',
    id: `menu-${cle}`,
    disabled: !etat.apercu,
    'aria-current': etat.ecran === cle ? 'page' : null,
    onclick: () => allerA(cle),
  }, icone(cle, 16), nom)));

  document.body.classList.toggle('sans-menu', etat.ecran === 'guide');
  document.body.dataset.couleur = etat.apercu?.couleur ?? 'vert';
  ecran.setAttribute('aria-busy', etat.occupe);
  if (etat.apercu) {
    ecran.replaceChildren(...[bandeauEssai(), ...ECRANS[etat.ecran].construire()].filter(Boolean));
  } else {
    ecran.replaceChildren(
      etat.occupe ? el('h1', {}, 'Tribio regarde tes dossiers') : entete('Analyse impossible', 'Aucun fichier n’a bougé.',
        el('button', { type: 'button', className: 'principal', onclick: () => demander(analyser) }, 'Réessayer')),
    );
  }

  // La page vient d'être refaite : on remet le curseur et la position où ils étaient.
  if (actif) document.getElementById(actif)?.focus({ preventScroll: true });
  window.scrollTo(0, position);
}

demander(async () => {
  const depart = await window.tribio.apercu({}); // les réglages seulement, aucun dossier n'est encore lu
  if (depart.guide === 'a-voir') {
    etat.ecran = 'guide';
    etat.apercu = depart;
    if (!depart.essai) return;
    etat.etape = 1; // le premier choix est déjà fait
  }
  await analyser();
});

// ---------- Images ----------

// À part des écrans : l'avancée change souvent, et la page ne doit pas bouger.
function montrerImages() {
  const { enCours, faites, total, panne } = etat.images;
  const contenu = [];
  if (enCours) contenu.push(el('b', {}, 'Tribio regarde tes photos'), el('small', {}, `${faites} sur ${total}. Tu peux continuer.`));
  else if (etat.imagesPretes) {
    contenu.push(el('b', {}, 'Photos regardées'), el('button', {
      id: 'prendre-images', type: 'button', className: 'secondaire', onclick: () => prendreImages(true),
    }, "Mettre à jour l'aperçu"));
  } else if (panne) contenu.push(el('small', {}, "Tribio n'a pas réussi à regarder tes photos. Elles sont rangées d'après leur nom et leur date."));
  document.getElementById('images').replaceChildren(...contenu);
}

// Refait les propositions avec ce que montrent les images. Dans l'aperçu, seulement après un clic :
// rien ne doit changer au moment où l'utilisateur valide.
function prendreImages(demande = false) {
  if (etat.imagesPretes && !etat.occupe && (demande || etat.ecran !== 'apercu')) {
    etat.imagesPretes = false;
    demander(async () => { etat.apercu = await window.tribio.apercu(etat.choix); });
  }
  montrerImages();
}

window.tribio.quandImages((images) => {
  if (etat.images.enCours && !images.enCours && images.faites > 0) etat.imagesPretes = true;
  etat.images = images;
  prendreImages();
});

// ---------- Mise à jour ----------

// À part des écrans, pour ne pas déranger ce qui est en train d'être fait.
function annoncerVersion(version) {
  if (version === null) return;
  const aide = el('small', {}, "Sinon, il s'installera à la fermeture.");
  document.getElementById('mise-a-jour').replaceChildren(
    el('b', {}, `Tribio ${version} est prêt`),
    el('button', {
      id: 'redemarrer',
      type: 'button',
      className: 'secondaire',
      onclick: async () => {
        if (!(await window.tribio.installerMiseAJour())) aide.textContent = 'Un rangement est en cours. Réessaie juste après.';
      },
    }, 'Redémarrer Tribio'),
    aide);
}
window.tribio.quandVersionPrete(annoncerVersion);
window.tribio.versionPrete().then(annoncerVersion);
