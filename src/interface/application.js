// Affiche les écrans et réagit aux clics. Les décisions de tri sont prises ailleurs (src/tri).
import { el, icone, tuile } from './elements.js';
import {
  enListe, exemples, fichiers, nomDestination, pluriel, pourquoi, raisonLisible, REFUS, tailleLisible,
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
  apercu: null, // réponse de Tribio à la dernière analyse
  occupe: true,
  message: null,
  choix: {}, // familles renommées ou coupées
  decoches: new Set(), // chemins des fichiers à laisser en place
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
    etat.message = "Tribio n'a pas réussi à terminer. Aucun fichier n'a bougé. Réessaie en cliquant sur Analyser.";
  }
  etat.occupe = false;
  afficher();
}

async function analyser() {
  etat.apercu = await window.tribio.analyser(etat.choix);
}

function allerA(nom) {
  etat.ecran = nom;
  afficher();
  window.scrollTo(0, 0);
  ecran.focus();
}

const lancerAnalyse = () => demander(async () => {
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

function avertissements() {
  const lignes = [];
  if (etat.message) lignes.push(etat.message);
  if (etat.apercu?.attributsManquants) {
    lignes.push("Windows n'a pas tout dit sur certains fichiers. Dans le doute, Tribio les laisse en place.");
  }
  return el('div', { role: 'status' }, lignes.map((ligne) => el('p', { className: 'carte alerte' }, ligne)));
}

const interrupteur = (proprietes) => el('input', {
  type: 'checkbox', role: 'switch', className: 'interrupteur', disabled: etat.occupe, ...proprietes,
});

// ---------- Accueil ----------

function carteDossier(dossier) {
  const nombre = etat.apercu.deplacements.filter((d) => d.dossier === dossier.chemin).length;
  let info = 'Pas surveillé';
  if (dossier.erreur) info = 'Introuvable ou interdit';
  else if (dossier.actif) info = pluriel(nombre, 'fichier à ranger', 'fichiers à ranger');

  return el('li', { className: 'dossier' },
    el('label', { title: dossier.chemin },
      tuile('dossier'),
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
    }, 'Retirer de la liste') : null);
}

// Regroupe les déplacements selon leur destination, du plus grand groupe au plus petit.
function parDestination(deplacements) {
  const groupes = Map.groupBy(deplacements, (d) => nomDestination(d.cible));
  return [...groupes].map(([nom, liste]) => ({ nom, liste })).sort((a, b) => b.liste.length - a.liste.length);
}

const resume = (liste) => `${fichiers(liste.length)}, ${tailleLisible(liste.reduce((total, d) => total + d.taille, 0))}`;

function pile(liste) {
  // Trois feuilles au plus, de types différents si possible.
  const types = [...new Set(liste.map((d) => visuel(d.type)))];
  const feuilles = [...types, ...liste.slice(types.length).map((d) => visuel(d.type))].slice(0, 3);
  return el('div', { className: `pile pile-${feuilles.length} ton-${feuilles[0]}`, 'aria-hidden': 'true' },
    feuilles.map((type) => el('span', { className: `feuille ton-${type}` }, icone(type, 30))));
}

function carteProposee({ nom, liste }) {
  const { regle, cible } = liste[0];
  const mots = [...new Set(liste.map((d) => d.regle.valeur))];
  return el('li', { className: 'proposition', title: nom },
    pile(liste),
    el('b', {}, cible.sousDossier),
    el('small', {}, resume(liste)),
    el('small', {}, `${regle.par === 'mot' ? 'Ta règle' : 'Mots repérés'} : ${mots.slice(0, 3).join(', ')}`));
}

// Mode automatique : chaque dossier proposé est une carte à accepter ou à refuser.
function carteAAccepter({ nom, liste }) {
  const gardes = liste.filter((d) => !etat.decoches.has(d.source)).length;
  return el('li', {},
    el('label', { className: 'proposition acceptable' },
      pile(liste),
      el('input', {
        id: `carte-${nom}`,
        type: 'checkbox',
        className: 'coche',
        checked: gardes > 0,
        indeterminate: gardes > 0 && gardes < liste.length,
        disabled: etat.occupe,
        'aria-label': `Ranger ${fichiers(liste.length)} dans ${nom}`,
        onchange: (e) => {
          liste.forEach((d) => (e.target.checked ? etat.decoches.delete(d.source) : etat.decoches.add(d.source)));
          afficher();
        },
      }),
      el('b', {}, liste[0].cible.sousDossier ?? nom),
      el('small', {}, gardes < liste.length ? `${gardes} sur ${fichiers(liste.length)}` : resume(liste)),
      el('small', { className: 'exemples' }, exemples(liste.map((d) => d.nom))),
      el('small', {}, `Vers ${nom}`)));
}

function choixDuMode() {
  const bouton = (mode, nom) => el('button', {
    id: `mode-${mode}`,
    type: 'button',
    disabled: etat.occupe,
    'aria-pressed': String(etat.apercu.mode === mode),
    onclick: () => changerMode(mode),
  }, icone(mode, 20), nom);
  return el('div', { className: 'modes', role: 'group', 'aria-label': 'Mode de rangement' },
    bouton('auto', 'Automatique'), bouton('perso', 'Personnalisé'));
}

function accueilAutomatique() {
  const { dossiers, deplacements } = etat.apercu;
  const actifs = dossiers.filter((d) => d.actif);
  const choisis = nombreCoches();
  let sousTitre = `${pluriel(choisis, 'fichier choisi', 'fichiers choisis')} dans ${enListe(actifs.map((d) => d.nom))}. Rien ne bouge avant ton accord.`;
  if (actifs.length === 0) sousTitre = 'Aucun dossier choisi. Passe en mode Personnalisé pour en choisir un.';

  return [
    choixDuMode(),
    entete(deplacements.length > 0 ? 'Tout est prêt, tu choisis' : 'Rien à ranger', sousTitre,
      el('button', {
        id: 'analyser', type: 'button', className: 'principal', disabled: etat.occupe || choisis === 0, onclick: lancerAnalyse,
      }, etat.occupe ? 'Analyse en cours' : 'Vérifier')),
    avertissements(),
    deplacements.length > 0 ? el('section', {},
      el('h2', {}, 'Voici ce que je te propose'),
      el('p', { className: 'discret' }, 'Décoche ce que tu ne veux pas, le reste est déjà prêt.'),
      el('ul', { className: 'propositions' }, parDestination(deplacements).map(carteAAccepter))) : null,
  ];
}

function accueilPersonnalise() {
  const { dossiers, deplacements } = etat.apercu;
  const actifs = dossiers.filter((d) => d.actif);
  const proposes = parDestination(deplacements.filter((d) => d.regle.par !== 'type'));
  const reste = parDestination(deplacements.filter((d) => d.regle.par === 'type'));

  return [
    choixDuMode(),
    entete(
      deplacements.length > 0 ? pluriel(deplacements.length, 'fichier à ranger', 'fichiers à ranger') : 'Rien à ranger',
      actifs.length > 0 ? 'Rien ne bouge avant ton accord.' : 'Choisis au moins un dossier à surveiller.',
      el('button', {
        id: 'analyser', type: 'button', className: 'principal', disabled: etat.occupe || actifs.length === 0, onclick: lancerAnalyse,
      }, etat.occupe ? 'Analyse en cours' : 'Analyser'),
    ),
    avertissements(),
    el('section', { 'aria-label': 'Dossiers à ranger' },
      el('ul', { className: 'dossiers' }, dossiers.map(carteDossier)),
      el('button', {
        id: 'ajouter', type: 'button', className: 'secondaire', disabled: etat.occupe, onclick: () => changerDossier(window.tribio.ajouterDossier),
      }, 'Ajouter un dossier'),
      el('p', { className: 'discret' }, 'Les sous-dossiers ne sont jamais fouillés.')),
    proposes.length > 0 ? el('section', {},
      el('h2', {}, 'Dossiers proposés'),
      el('p', { className: 'discret' }, "Des fichiers qui vont ensemble, d'après leur nom."),
      el('ul', { className: 'propositions' }, proposes.map(carteProposee))) : null,
    reste.length > 0 ? el('section', {},
      el('h2', {}, 'Le reste, par type'),
      el('ul', { className: 'dossiers' }, reste.map(({ nom, liste }) => {
        const type = visuel(liste[0].type);
        return el('li', { className: `dossier ton-${type}` }, el('div', {}, tuile(type),
          el('span', { className: 'nom' }, el('b', {}, nom), el('small', {}, resume(liste)))));
      }))) : null,
  ];
}

const ecranAccueil = () => (etat.apercu.mode === 'auto' ? accueilAutomatique() : accueilPersonnalise());

// ---------- Aperçu ----------

const ligneFamille = (famille) => el('li', { className: 'ligne' },
  tuile('dossier'),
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

function ligneDeplacement(d) {
  const type = visuel(d.type);
  return el('li', { className: 'ligne' },
    el('label', { className: `source ton-${type}` },
      el('input', {
        type: 'checkbox',
        className: 'coche',
        checked: !etat.decoches.has(d.source),
        onchange: (e) => {
          if (e.target.checked) etat.decoches.delete(d.source);
          else etat.decoches.add(d.source);
          mettreAJourCompte();
        },
      }),
      tuile(type),
      el('span', { className: 'nom' }, el('b', {}, d.nom), el('small', {}, nomDossier(d.dossier)))),
    el('div', { className: 'vers' },
      icone('fleche', 20),
      el('span', { className: 'nom' },
        el('span', { className: 'destination', title: d.destination }, nomDestination(d.cible)),
        el('small', {}, pourquoi(d)))),
    el('span', { className: 'taille' }, tailleLisible(d.taille)));
}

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
  return el('section', { className: 'carte' },
    el('h2', {}, 'Restent en place'),
    visibles.length > 0 ? el('ul', {}, visibles.map((f) => el('li', { className: 'ligne' },
      el('span', { className: 'source' }, tuile('cadenas'),
        el('span', { className: 'nom' }, el('b', {}, f.nom), el('small', {}, nomDossier(f.dossier)))),
      el('span', { className: 'vers discret' }, raisonLisible(f.raison))))) : null,
    autres.length > 0 ? el('p', { className: 'discret' }, `Tribio ne touche pas non plus à : ${autres.join(', ')}.`) : null);
}

const nombreCoches = () => etat.apercu.deplacements.filter((d) => !etat.decoches.has(d.source)).length;

// Change seulement les textes, sans refaire toute la liste.
function mettreAJourCompte() {
  const coches = nombreCoches();
  document.getElementById('compte').textContent = `${pluriel(coches, 'fichier coché', 'fichiers cochés')} sur ${etat.apercu.deplacements.length}`;
  document.getElementById('tout').textContent = coches > 0 ? 'Tout décocher' : 'Tout cocher';
}

function toutBasculer() {
  if (nombreCoches() > 0) etat.apercu.deplacements.forEach((d) => etat.decoches.add(d.source));
  else etat.decoches.clear();
  afficher();
}

function ecranApercu() {
  const { mode, deplacements, familles, laisses } = etat.apercu;
  return [
    entete('Aperçu du rangement', "Rien n'a bougé. Décoche ce que tu veux laisser en place.",
      el('div', { className: 'action' },
        el('button', { type: 'button', className: 'principal', disabled: true, 'aria-describedby': 'bientot' }, 'Ranger'),
        el('small', { id: 'bientot' }, 'Disponible à la prochaine étape'))),
    avertissements(),
    mode === 'perso' && familles.length > 0 ? el('section', { className: 'carte' },
      el('h2', {}, 'Familles trouvées'),
      el('p', { className: 'discret' }, 'Change le nom du dossier si tu veux, ou coupe une famille : ses fichiers suivront tes autres règles.'),
      el('ul', {}, familles.map(ligneFamille))) : null,
    deplacements.length > 0 ? el('section', { className: 'carte' },
      el('div', { className: 'entete' },
        el('div', {}, el('h2', {}, 'À déplacer'), el('p', { id: 'compte', className: 'discret', role: 'status' })),
        el('button', { id: 'tout', type: 'button', className: 'secondaire', onclick: toutBasculer })),
      el('ul', {}, deplacements.map(ligneDeplacement)))
      : el('p', { className: 'carte' }, 'Aucun fichier à ranger dans les dossiers choisis.'),
    restent(laisses),
  ];
}

// ---------- Affichage ----------

const ECRANS = {
  accueil: { nom: 'Accueil', construire: ecranAccueil },
  apercu: { nom: 'Aperçu', construire: ecranApercu },
};

function afficher() {
  const actif = document.activeElement?.id;
  const position = window.scrollY;

  menu.replaceChildren(...Object.entries(ECRANS).map(([cle, { nom }]) => el('button', {
    type: 'button',
    id: `menu-${cle}`,
    disabled: !etat.apercu,
    'aria-current': etat.ecran === cle ? 'page' : null,
    onclick: () => allerA(cle),
  }, icone(cle), nom)));

  ecran.setAttribute('aria-busy', etat.occupe);
  if (etat.apercu) {
    ecran.replaceChildren(...ECRANS[etat.ecran].construire().filter(Boolean));
    if (document.getElementById('compte')) mettreAJourCompte();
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
