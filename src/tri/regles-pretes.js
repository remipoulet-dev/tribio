// Règles toutes prêtes, à activer d'un clic, et aide pour en créer de nouvelles.
const { win32: chemin } = require('node:path');
const { contientMot, decouper, enMots, simplifier } = require('./noms');
const { aDuSens, estNombre } = require('./familles');
const { estPrenom } = require('./prenoms');

const REGLES_PRETES = [
  { nom: 'Factures', exemple: 'facture-edf.pdf', mots: ['facture', 'reçu'], destination: { base: 'documents', sousDossier: 'Factures' } },
  {
    nom: "Captures d'écran", exemple: "Capture d'écran 12.png",
    mots: ["capture d'écran", 'capture écran', 'screenshot'],
    destination: { base: 'images', sousDossier: "Captures d'écran" },
  },
  {
    nom: 'Cours et devoirs', exemple: 'cours-maths.pdf',
    mots: ['cours', 'devoir', 'exposé', 'révision'],
    destination: { base: 'documents', sousDossier: 'Cours' },
  },
  {
    nom: 'CV et lettres de motivation', exemple: 'CV_2026.pdf',
    mots: ['CV', 'lettre de motivation', 'lettre motivation'],
    destination: { base: 'documents', sousDossier: "Recherche d'emploi" },
  },
  {
    nom: 'Vacances et voyages', exemple: 'billet de train.pdf',
    mots: ['vacances', 'voyage', 'hôtel', 'billet de train', "billet d'avion"],
    destination: { base: 'documents', sousDossier: 'Vacances' },
  },
  {
    nom: 'Papiers de la banque', exemple: 'RIB.pdf',
    mots: ['relevé de compte', 'relevé bancaire', 'RIB', 'virement'],
    destination: { base: 'documents', sousDossier: 'Banque' },
  },
];

// Les noms de fichiers qui contiennent au moins un de ces mots.
function nomsTrouves(fichiers, mots) {
  return fichiers.filter((f) => mots.some((mot) => contientMot(f.nom, mot))).map((f) => f.nom);
}

const memeEndroit = (a, b) => a.base === b.base && enMots(a.sousDossier ?? '') === enMots(b.sousDossier ?? '');

/**
 * Toutes les règles par mot à montrer, celles de Tribio puis celles de l'utilisateur :
 * [{ nom, mots, destination, prete, active, exemple, nombre }]
 * « mots » : ceux de la règle si elle est active, sinon ceux qu'il faut ajouter pour l'activer.
 * « exemple » : un vrai fichier concerné, sinon un nom inventé (ou null).
 */
function listerRegles(fichiers, regles) {
  const decrire = (regle) => {
    const trouves = nomsTrouves(fichiers, regle.mots);
    return { ...regle, exemple: trouves[0] ?? regle.exemple ?? null, nombre: trouves.length };
  };
  const restantes = new Set(regles.mots);
  const pretes = REGLES_PRETES.map((prete) => {
    const cherches = new Set(prete.mots.map(enMots));
    const presentes = regles.mots.filter((r) => cherches.has(enMots(r.mot)));
    const siennes = presentes.filter((r) => memeEndroit(r.destination, prete.destination));
    if (siennes.length > 0) {
      siennes.forEach((r) => restantes.delete(r));
      return { ...prete, mots: siennes.map((r) => r.mot), prete: true, active: true };
    }
    const pris = new Set(presentes.map((r) => enMots(r.mot)));
    return { ...prete, mots: prete.mots.filter((mot) => !pris.has(enMots(mot))), prete: true, active: false };
  }).filter((prete) => prete.mots.length > 0);

  const autres = [...Map.groupBy(restantes, ({ destination: d }) => `${d.base}|${d.sousDossier ?? ''}`).values()].map((groupe) => ({
    nom: null, mots: groupe.map((r) => r.mot), destination: groupe[0].destination, prete: false, active: true,
  }));
  return [...pretes, ...autres].map(decrire);
}

// Le premier mot du nom qui veut dire quelque chose : « IMG_mariage_12.jpg » → « mariage ».
// Un prénom seulement s'il n'y a rien d'autre.
function motPropose(nom) {
  const mots = decouper(chemin.parse(nom).name).filter((mot) => aDuSens(simplifier(mot)) && !estNombre(mot));
  return mots.find((mot) => !estPrenom(simplifier(mot))) ?? mots[0] ?? '';
}

module.exports = { nomsTrouves, listerRegles, motPropose };
