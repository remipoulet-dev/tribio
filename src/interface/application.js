// Affiche les écrans et réagit aux clics. Les décisions de tri sont prises ailleurs (src/tri).
import { el, icone, tuile } from './elements.js';
import {
  dateLisible, echecLisible, enListe, exemples, fichiers, nomDestination, nomDuDossier, pluriel, pourquoi,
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
  apercu: null, // réponse de Tribio à la dernière analyse
  occupe: true,
  message: null,
  choix: {}, // familles renommées ou coupées
  decoches: new Set(), // chemins des fichiers à laisser en place
  aJeter: new Set(), // chemins des fichiers à mettre à la Corbeille
  bilan: null, // résultat du dernier rangement ou de la dernière annulation
  historique: [],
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

function carteBilan() {
  if (!etat.bilan) return null;
  const { titre, refus, lot } = etat.bilan;
  return el('section', { id: 'bilan', className: 'carte alerte', role: 'status' },
    el('div', { className: 'entete' },
      el('div', {}, el('h2', {}, titre)),
      lot ? el('button', { type: 'button', className: 'secondaire', disabled: etat.occupe, onclick: () => annuler(lot) }, 'Annuler') : null),
    refus.length > 0 ? el('p', {}, `${pluriel(refus.length, 'fichier est resté', 'fichiers sont restés')} en place :`) : null,
    refus.length > 0 ? el('ul', {}, refus.map((r) => el('li', {}, el('b', {}, r.nom), ` : ${echecLisible(r.raison)}`))) : null);
}

// Un fichier promis à la Corbeille n'est plus à ranger.
const aRanger = () => etat.apercu.deplacements.filter((d) => !etat.aJeter.has(d.source));
const estCoche = (d) => !etat.decoches.has(d.source);

function carteSuppressions() {
  const { suppressions } = etat.apercu;
  if (suppressions.length === 0) return null;
  return el('section', { className: 'carte' },
    el('h2', {}, 'À supprimer ?'),
    el('p', { className: 'discret' }, "Rien n'est coché d'avance. Ce que tu coches ira à la Corbeille de Windows, où tu peux le récupérer."),
    el('ul', {}, suppressions.map((s) => el('li', { className: 'ligne' },
      el('label', { className: 'source ton-installateurs' },
        el('input', {
          id: `jeter-${s.source}`,
          type: 'checkbox',
          className: 'coche',
          checked: etat.aJeter.has(s.source),
          disabled: etat.occupe,
          onchange: (e) => {
            if (e.target.checked) etat.aJeter.add(s.source);
            else etat.aJeter.delete(s.source);
            afficher();
          },
        }),
        tuile('corbeille'),
        el('span', { className: 'nom' }, el('b', {}, s.nom), el('small', {}, nomDossier(s.dossier)))),
      el('span', { className: 'vers discret' }, pourquoiSupprimer(s)),
      el('span', { className: 'taille' }, tailleLisible(s.taille))))));
}

const interrupteur = (proprietes) => el('input', {
  type: 'checkbox', role: 'switch', className: 'interrupteur', disabled: etat.occupe, ...proprietes,
});

// ---------- Accueil ----------

function carteDossier(dossier) {
  const nombre = aRanger().filter((d) => d.dossier === dossier.chemin).length;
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
  const gardes = liste.filter(estCoche).length;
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
  const { dossiers } = etat.apercu;
  const deplacements = aRanger();
  const actifs = dossiers.filter((d) => d.actif);
  const choisis = nombreCoches();
  let sousTitre = `${pluriel(choisis, 'fichier choisi', 'fichiers choisis')} dans ${enListe(actifs.map((d) => d.nom))}. Rien ne bouge avant ton accord.`;
  if (actifs.length === 0) sousTitre = 'Aucun dossier choisi. Passe en mode Personnalisé pour en choisir un.';

  return [
    choixDuMode(),
    entete(deplacements.length > 0 ? 'Tout est prêt, tu choisis' : 'Rien à ranger', sousTitre,
      el('button', {
        id: 'analyser', type: 'button', className: 'principal', disabled: etat.occupe || (choisis === 0 && etat.aJeter.size === 0), onclick: lancerAnalyse,
      }, etat.occupe ? 'Analyse en cours' : 'Vérifier')),
    avertissements(),
    deplacements.length > 0 ? el('section', {},
      el('h2', {}, 'Voici ce que je te propose'),
      el('p', { className: 'discret' }, 'Décoche ce que tu ne veux pas, le reste est déjà prêt.'),
      el('ul', { className: 'propositions' }, parDestination(deplacements).map(carteAAccepter))) : null,
    carteSuppressions(),
  ];
}

function accueilPersonnalise() {
  const { dossiers } = etat.apercu;
  const deplacements = aRanger();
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
    carteSuppressions(),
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
        checked: estCoche(d),
        disabled: etat.occupe,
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

const nombreCoches = () => aRanger().filter(estCoche).length;

function texteRanger(coches, jetes) {
  if (etat.occupe) return 'Un instant';
  if (jetes === 0) return coches > 0 ? `Ranger ${fichiers(coches)}` : 'Ranger';
  return coches > 0 ? `Ranger ${coches}, jeter ${jetes}` : `Mettre ${fichiers(jetes)} à la Corbeille`;
}

// Change seulement les textes, sans refaire toute la liste.
function mettreAJourCompte() {
  const coches = nombreCoches();
  const bouton = document.getElementById('ranger');
  bouton.textContent = texteRanger(coches, etat.aJeter.size);
  bouton.disabled = etat.occupe || (coches === 0 && etat.aJeter.size === 0);
  const compte = document.getElementById('compte');
  if (!compte) return;
  compte.textContent = `${pluriel(coches, 'fichier coché', 'fichiers cochés')} sur ${aRanger().length}`;
  document.getElementById('tout').textContent = coches > 0 ? 'Tout décocher' : 'Tout cocher';
}

function toutBasculer() {
  if (nombreCoches() > 0) aRanger().forEach((d) => etat.decoches.add(d.source));
  else etat.decoches.clear();
  afficher();
}

function ecranApercu() {
  const { mode, familles, laisses } = etat.apercu;
  const deplacements = aRanger();
  return [
    carteBilan(),
    entete('Aperçu du rangement', etat.bilan ? 'Voici ce qui reste dans tes dossiers.' : "Rien n'a bougé. Décoche ce que tu veux laisser en place.",
      el('button', { id: 'ranger', type: 'button', className: 'principal', onclick: ranger })),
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
    carteSuppressions(),
    restent(laisses),
  ];
}

// ---------- Historique ----------

function ligneHistorique(lot, element) {
  const annulable = element.type === 'deplacement' && element.etat === 'fait';
  let trajet = `${nomDuDossier(element.source)} → ${element.type === 'corbeille' ? 'Corbeille' : nomDuDossier(element.destination)}`;
  if (element.etat === 'annule') trajet = `De retour dans ${nomDuDossier(element.retour)}`;
  return el('li', { className: 'ligne' },
    el('span', { className: 'source' },
      tuile(element.type === 'corbeille' ? 'corbeille' : 'documents'),
      el('span', { className: 'nom', title: element.destination ?? element.source },
        el('b', {}, element.nom), el('small', {}, trajet))),
    annulable ? el('button', {
      type: 'button',
      className: 'secondaire',
      disabled: etat.occupe,
      'aria-label': `Annuler le déplacement de ${element.nom}`,
      onclick: () => annuler(lot.id, element.id),
    }, 'Annuler') : el('span', { className: 'discret' }, element.type === 'corbeille' ? 'À récupérer dans la Corbeille' : 'Annulé'));
}

function ecranHistorique() {
  return [
    carteBilan(),
    entete('Historique', 'Annuler remet le fichier là où il était.'),
    avertissements(),
    ...etat.historique.map((lot) => el('section', { className: 'carte' },
      el('div', { className: 'entete' },
        el('div', {}, el('h2', {}, dateLisible(lot.date))),
        lot.elements.some((e) => e.type === 'deplacement' && e.etat === 'fait') ? el('button', {
          id: `annuler-${lot.id}`, type: 'button', className: 'secondaire', disabled: etat.occupe, onclick: () => annuler(lot.id),
        }, 'Tout annuler') : null),
      el('ul', {}, lot.elements.map((element) => ligneHistorique(lot, element))))),
    etat.historique.length === 0 ? el('p', { className: 'carte' }, "Tribio n'a encore rien déplacé.") : null,
  ];
}

// ---------- Affichage ----------

const ECRANS = {
  accueil: { nom: 'Accueil', construire: ecranAccueil },
  apercu: { nom: 'Aperçu', construire: ecranApercu },
  historique: { nom: 'Historique', construire: ecranHistorique },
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
    if (etat.ecran === 'apercu') mettreAJourCompte();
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
