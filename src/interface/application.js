// Affiche les écrans et réagit aux clics. Les décisions de tri sont prises ailleurs (src/tri).
import { aUnDessin, dossierDessine, el, icone } from './elements.js';
import {
  BASES, dateLisible, echecLisible, enListe, fichiers, nomDestination, nomDuDossier, pluriel, pourquoi,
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
  bilan: null, // résultat du dernier rangement ou de la dernière annulation
  historique: [],
  brouillon: { mot: '', base: 'documents', sousDossier: '', exception: '' }, // ce qui est en train d'être écrit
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
}

async function analyser() {
  etat.apercu = await window.tribio.analyser(etat.choix);
  etat.historique = await window.tribio.historique();
  const encoreProposes = new Set(etat.apercu.suppressions.map((s) => s.source));
  etat.aJeter = new Set([...etat.aJeter].filter((source) => encoreProposes.has(source)));
}

const ranger = () => demander(async () => {
  const resultat = await window.tribio.ranger(aRanger().filter(estCoche).map((d) => d.source), [...etat.aJeter]);
  const faits = [
    resultat.ranges > 0 ? pluriel(resultat.ranges, 'fichier rangé', 'fichiers rangés') : null,
    resultat.jetes > 0 ? `${resultat.jetes} à la Corbeille` : null,
  ].filter(Boolean);
  etat.bilan = {
    titre: faits.length > 0 ? enListe(faits) : "Aucun fichier n'a bougé",
    refus: resultat.refus,
    lot: resultat.ranges > 0 ? resultat.lot : null,
  };
  await analyser();
}).then(() => window.scrollTo(0, 0));

const annuler = (idLot, idElement) => demander(async () => {
  const { remis, refus } = await window.tribio.annuler(idLot, idElement);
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

const changerMode = (mode) => demander(async () => {
  await window.tribio.changerMode(mode);
  etat.apercu.mode = mode;
});

const changerCouleur = (couleur) => demander(async () => {
  await window.tribio.changerCouleur(couleur);
  etat.apercu.couleur = couleur;
});

// Envoie les règles modifiées. En cas de refus, rien ne change et le brouillon est gardé.
const changerRegles = (changement, siAccepte = () => {}) => demander(async () => {
  const refus = await window.tribio.changerRegles({ ...etat.apercu.regles, ...changement });
  if (!refus) siAccepte();
  await analyser();
  if (refus) etat.message = REFUS[refus];
});

function changerFamille(famille, changement) {
  etat.choix[famille.id] = { active: famille.active, nom: famille.nom, ...changement };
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

// Le dossier d'un groupe : un dessin pour les sujets connus, une couleur pour les types.
const DESSINS_BASES = { telechargements: 'installateurs' };
const dossierDuGroupe = ({ par, famille, liste }, taille) => {
  if (par === 'type') return dossierDessine({ dessin: visuel(liste[0].regle.valeur), couleur: visuel(liste[0].regle.valeur), taille });
  const { base } = liste[0].cible;
  return dossierDessine({ dessin: aUnDessin(famille) ? famille : DESSINS_BASES[base] ?? base, taille });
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
  const { titre, refus, lot } = etat.bilan;
  return el('section', { id: 'bilan', className: 'carte alerte', role: 'status' },
    el('div', { className: 'entete' },
      el('div', {}, el('h2', {}, titre)),
      lot ? boutonSimple('Annuler', () => annuler(lot)) : null),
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
// Une famille garde la même clé quand on change son nom.
function parDestination(deplacements) {
  const groupes = Map.groupBy(deplacements, (d) => nomDestination(d.cible));
  return [...groupes].map(([nom, liste]) => {
    const { regle, cible } = liste[0];
    const mots = [...new Set(liste.map((d) => d.regle.valeur))].slice(0, 3).join(', ');
    const raisons = { mot: `Ta règle : ${mots}`, famille: `Mots repérés : ${mots}`, type: `Type : ${regle.valeur}` };
    return {
      nom, liste, cle: regle.famille ?? nom, famille: regle.famille, court: cible.sousDossier ?? nom, raison: raisons[regle.par], par: regle.par,
    };
  }).sort((a, b) => b.liste.length - a.liste.length);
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
    onclick: () => changerMode(mode),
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
    el('span', { className: 'libelle' }, dossierDuGroupe(groupe), el('span', {}, groupe.court)),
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
      el('span', { className: 'libelle' }, iconeFichier(s.nom), el('span', {}, s.nom)),
      el('span', { className: 'facultatif' }, pourquoiSupprimer(s)),
      el('span', { className: 'nombre' }, tailleLisible(s.taille))))));

// Le volet de droite, comme dans l'Explorateur : ce que contiendra le dossier choisi.
function volet(groupe) {
  const famille = etat.apercu.familles.find((f) => f.id === groupe.famille);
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
      iconeFichier(d.nom),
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
        groupes.length > 0 ? el('div', { className: 'colonnes titres', 'aria-hidden': 'true' },
          el('span', {}, 'Dossier'), el('span', { className: 'facultatif' }, 'Pourquoi'),
          el('span', { className: 'nombre' }, 'Fichiers'), el('span', { className: 'nombre' }, 'Taille')) : null,
        groupeDeLignes('Par sujet', "Dossiers proposés d'après les noms. Décoche ce que tu ne veux pas.",
          groupes.filter((g) => g.par !== 'type').map((g) => ligneDossier(g, ouvert))),
        groupeDeLignes('Par type', 'Le reste, selon la sorte de fichier.',
          groupes.filter((g) => g.par === 'type').map((g) => ligneDossier(g, ouvert))),
        lignesAJeter()),
      ouvert ? volet(ouvert) : null),
    barreEtat(),
  ];
}

// ---------- Aperçu ----------

const ligneFamille = (famille) => el('li', { className: 'ligne' },
  dossierDessine({ dessin: aUnDessin(famille.id) ? famille.id : 'documents' }),
  el('input', {
    type: 'text',
    id: `nom-${famille.id}`,
    className: 'champ',
    value: famille.nom,
    maxLength: 80,
    disabled: etat.occupe || !famille.active,
    'aria-label': `Nom du dossier ${famille.id}`,
    onchange: (e) => changerFamille(famille, { nom: e.target.value }),
  }),
  el('span', { className: 'discret large' }, `${fichiers(famille.nombre)}. Mots repérés : ${famille.mots.join(', ')}`),
  interrupteur({
    id: `famille-${famille.id}`,
    checked: famille.active,
    'aria-label': `Créer le dossier ${famille.nom}`,
    onchange: (e) => changerFamille(famille, { active: e.target.checked }),
  }));

// Une ligne de tableau : coche, icône, nom, dossier de départ, explication, taille.
const ligneFichier = (balise, premiere, symbole, f, explication, infobulle) => el(balise, { className: 'fichier', title: infobulle },
  premiere, symbole, el('b', {}, f.nom),
  el('span', { className: 'facultatif' }, nomDossier(f.dossier)),
  el('span', {}, explication),
  el('span', { className: 'nombre' }, f.taille === undefined ? '' : tailleLisible(f.taille)));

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
  return el('section', {},
    el('h2', {}, 'Restent en place'),
    visibles.map((f) => ligneFichier('div', el('span'), el('span', { className: 'icone' }, icone('cadenas', 16)), f, raisonLisible(f.raison))),
    autres.length > 0 ? el('p', { className: 'discret note' }, `Tribio ne touche pas non plus à : ${autres.join(', ')}.`) : null);
}

function texteRanger(coches, jetes) {
  if (etat.occupe) return 'Un instant';
  if (jetes === 0) return coches > 0 ? `Ranger ${fichiers(coches)}` : 'Ranger';
  return coches > 0 ? `Ranger ${coches}, jeter ${jetes}` : `Mettre ${fichiers(jetes)} à la Corbeille`;
}

function groupeApercu(groupe) {
  return el('div', {},
    el('label', { className: 'groupe' },
      cocheDossier(groupe, { id: `groupe-${groupe.nom}` }),
      dossierDuGroupe(groupe), el('b', {}, groupe.nom), el('small', {}, `${fichiers(groupe.liste.length)}, ${poids(groupe.liste)}`)),
    groupe.liste.map((d) => ligneFichier('label', coche({
      id: `fichier-${d.source}`,
      checked: estCoche(d),
      onchange: (e) => { cocher([d], e.target.checked); afficher(); },
    }), iconeFichier(d.nom), d, pourquoi(d), d.destination)));
}

function ecranApercu() {
  const { mode, familles, laisses, suppressions } = etat.apercu;
  const deplacements = aRanger();
  const coches = nombreCoches();
  return [
    carteBilan(),
    el('div', { className: 'collant' },
      entete('Aperçu du rangement', etat.bilan ? 'Voici ce qui reste dans tes dossiers.' : "Rien n'a bougé. Décoche ce que tu veux laisser en place.",
        el('button', {
          id: 'ranger',
          type: 'button',
          className: 'principal',
          disabled: etat.occupe || (coches === 0 && etat.aJeter.size === 0),
          onclick: ranger,
        }, texteRanger(coches, etat.aJeter.size)))),
    avertissements(),
    mode === 'perso' && familles.length > 0 ? el('section', { className: 'carte' },
      el('h2', {}, 'Familles trouvées'),
      el('p', { className: 'discret' }, 'Change le nom du dossier si tu veux, ou coupe une famille : ses fichiers suivront tes autres règles.'),
      el('ul', {}, familles.map(ligneFamille))) : null,
    deplacements.length > 0 ? el('section', {},
      el('div', { className: 'entete' },
        el('div', {}, el('h2', {}, 'À déplacer'),
          el('small', { id: 'compte', role: 'status' }, `${pluriel(coches, 'fichier coché', 'fichiers cochés')} sur ${deplacements.length}`)),
        boutonSimple(coches > 0 ? 'Tout décocher' : 'Tout cocher', () => { cocher(deplacements, coches === 0); afficher(); }, { id: 'tout' })),
      parDestination(deplacements).map(groupeApercu))
      : el('p', { className: 'carte' }, 'Aucun fichier à ranger dans les dossiers choisis.'),
    suppressions.length > 0 ? el('section', {},
      el('h2', {}, 'À supprimer ?'),
      el('small', { className: 'note' }, "Rien n'est coché d'avance. Ce que tu coches ira à la Corbeille de Windows, où tu peux le récupérer."),
      suppressions.map((s) => ligneFichier('label', cocheJeter(s), iconeFichier(s.nom), s, pourquoiSupprimer(s)))) : null,
    restent(laisses),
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
      ? boutonSimple('Annuler', () => annuler(lot.id, element.id), { 'aria-label': `Annuler le déplacement de ${element.nom}` })
      : el('small', {}, element.type === 'corbeille' ? 'À récupérer dans la Corbeille' : 'Annulé'));
}

function ecranHistorique() {
  return [
    carteBilan(),
    entete('Historique', 'Annuler remet le fichier là où il était.'),
    avertissements(),
    ...etat.historique.map((lot) => el('section', { className: 'carte' },
      el('div', { className: 'entete' },
        el('div', {}, el('h2', {}, dateLisible(lot.date))),
        lot.elements.some((e) => e.type === 'deplacement' && e.etat === 'fait')
          ? boutonSimple('Tout annuler', () => annuler(lot.id), { id: `annuler-${lot.id}` }) : null),
      el('ul', {}, lot.elements.map((element) => ligneHistorique(lot, element))))),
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
    placeholder: 'Sous-dossier (facultatif)',
    'aria-label': 'Sous-dossier, facultatif',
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

function ecranRegles() {
  const { mots, types, familles } = etat.apercu.regles;
  const { brouillon } = etat;
  return [
    entete('Règles', "Tribio regarde d'abord tes exceptions, puis tes mots, puis les familles, puis le type du fichier."),
    avertissements(),
    el('section', { className: 'carte' },
      el('h2', {}, 'Selon un mot dans le nom'),
      mots.length > 0 ? el('ul', {}, mots.map((regle, i) => el('li', { className: 'ligne' },
        dossierDessine(),
        el('span', { className: 'nom' }, el('span', {}, 'Le nom contient ', el('b', {}, `« ${regle.mot} »`)),
          el('small', {}, `Vers ${nomDestination(regle.destination)}`)),
        boutonSimple('Retirer', () => changerRegles({ mots: mots.filter((_, j) => j !== i) }), { 'aria-label': `Retirer la règle ${regle.mot}` }))))
        : el('p', { className: 'discret' }, 'Aucune règle pour le moment.'),
      formulaire(
        () => changerRegles(
          { mots: [...mots, { mot: brouillon.mot, destination: { base: brouillon.base, sousDossier: brouillon.sousDossier } }] },
          () => Object.assign(brouillon, { mot: '', sousDossier: '' }),
        ),
        el('label', {}, el('small', {}, 'Mot à chercher'), el('input', {
          id: 'mot',
          type: 'text',
          className: 'champ',
          maxLength: 80,
          placeholder: 'par exemple : vacances',
          value: brouillon.mot,
          disabled: etat.occupe,
          oninput: (e) => { brouillon.mot = e.target.value; },
        })),
        el('div', { className: 'large' }, el('small', {}, 'Ranger dans'), choixDestination({
          id: 'mot', destination: brouillon, surChangement: (destination) => Object.assign(brouillon, destination),
        })),
        boutonAjouter('ajouter-mot', 'Ajouter la règle'),
      )),
    el('section', { className: 'carte' }, el('label', { className: 'reglage' },
      el('span', { className: 'nom' }, el('b', {}, 'Regrouper par famille'),
        el('small', {}, 'Tribio compare les noms des fichiers, sur ton PC, et propose un dossier quand ils vont ensemble.')),
      interrupteur({ id: 'familles', checked: familles, onchange: (e) => changerRegles({ familles: e.target.checked }) }))),
    el('section', { className: 'carte' },
      el('h2', {}, 'Selon le type de fichier'),
      el('ul', {}, types.map((type) => el('li', { className: 'ligne' },
        iconeType(type.nom),
        el('span', { className: 'nom' }, el('span', {}, type.nom), el('small', {}, type.extensions.join(', '))),
        choixDestination({
          id: `type-${type.nom}`,
          destination: type.destination,
          nePasBouger: true,
          surChangement: (destination) => changerRegles({
            types: types.map((t) => (t === type ? { ...t, destination } : t)),
          }),
        })))),
      el('p', { className: 'discret' }, 'Un type inconnu ne bouge pas, sauf si une règle par mot ou une famille le concerne.')),
  ];
}

// ---------- Options ----------

function carteMode() {
  const choix = (mode, nom, explication) => el('button', {
    id: `mode-${mode}`,
    type: 'button',
    disabled: etat.occupe,
    'aria-pressed': String(etat.apercu.mode === mode),
    onclick: () => changerMode(mode),
  }, el('b', {}, nom), el('small', {}, explication));
  return el('section', { className: 'carte' },
    el('h2', {}, 'Mode'),
    el('div', { className: 'grands-choix' },
      choix('auto', 'Automatique', 'Tribio prépare tout. Tu choisis parmi ses suggestions.'),
      choix('perso', 'Personnalisé', 'Tu règles toi-même les dossiers, les noms et les règles.')));
}

const COULEURS = { vert: 'Vert', bleu: 'Bleu', orange: 'Orange' };

const carteCouleur = () => el('section', { className: 'carte' },
  el('h2', {}, 'Couleur'),
  el('div', { className: 'couleurs', role: 'group', 'aria-label': 'Couleur' },
    Object.entries(COULEURS).map(([couleur, nom]) => el('button', {
      id: `couleur-${couleur}`,
      type: 'button',
      disabled: etat.occupe,
      'aria-pressed': String(etat.apercu.couleur === couleur),
      onclick: () => changerCouleur(couleur),
    }, nom))));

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

const ecranOptions = () => [
  el('h1', {}, 'Options'),
  avertissements(),
  carteMode(),
  el('section', { className: 'carte' }, el('h2', {}, 'Dossiers à ranger'), choixDesDossiers()),
  carteExceptions(),
  carteCouleur(),
  el('section', { className: 'carte a-propos' },
    el('img', { src: 'logo.svg', width: 48, height: 48, alt: '' }),
    el('p', {}, el('b', {}, 'Tribio'), ` ${etat.apercu.version}`, el('br'), 'Développé par Rémi Poulet-Denecque', el('br'),
      el('small', {}, "Tout reste sur ton PC, rien n'est envoyé."))),
];

// ---------- Affichage ----------

const ECRANS = {
  accueil: { nom: 'Accueil', construire: ecranAccueil },
  apercu: { nom: 'Aperçu', construire: ecranApercu },
  regles: { nom: 'Règles', construire: ecranRegles, visible: () => etat.apercu?.mode === 'perso' },
  historique: { nom: 'Historique', construire: ecranHistorique },
  options: { nom: 'Options', construire: ecranOptions },
};

function afficher() {
  const actif = document.activeElement?.id;
  const position = window.scrollY;

  menu.replaceChildren(...Object.entries(ECRANS).filter(([, { visible }]) => visible?.() ?? true).map(([cle, { nom }]) => el('button', {
    type: 'button',
    id: `menu-${cle}`,
    disabled: !etat.apercu,
    'aria-current': etat.ecran === cle ? 'page' : null,
    onclick: () => allerA(cle),
  }, icone(cle, 16), nom)));

  document.body.dataset.couleur = etat.apercu?.couleur ?? 'vert';
  ecran.setAttribute('aria-busy', etat.occupe);
  if (etat.apercu) {
    ecran.replaceChildren(...ECRANS[etat.ecran].construire().filter(Boolean));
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

demander(analyser);
