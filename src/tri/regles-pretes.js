// Règles toutes prêtes, à activer d'un clic, et aide pour en créer de nouvelles.
const { win32: chemin } = require('node:path');
const { contientMot, decouper, enMots, simplifier } = require('./noms');
const { aDuSens, estNombre } = require('./familles');

const REGLES_PRETES = [
  { nom: 'Factures', mots: ['facture', 'reçu'], destination: { base: 'documents', sousDossier: 'Factures' } },
  {
    nom: "Captures d'écran",
    mots: ["capture d'écran", 'capture écran', 'screenshot'],
    destination: { base: 'images', sousDossier: "Captures d'écran" },
  },
  {
    nom: 'Cours et devoirs',
    mots: ['cours', 'devoir', 'exposé', 'révision'],
    destination: { base: 'documents', sousDossier: 'Études' },
  },
  {
    nom: 'CV et lettres de motivation',
    mots: ['CV', 'lettre de motivation', 'lettre motivation'],
    destination: { base: 'documents', sousDossier: "Recherche d'emploi" },
  },
  {
    nom: 'Vacances et voyages',
    mots: ['vacances', 'voyage', 'hôtel', 'billet de train', "billet d'avion"],
    destination: { base: 'documents', sousDossier: 'Vacances' },
  },
  {
    nom: 'Papiers de la banque',
    mots: ['relevé de compte', 'relevé bancaire', 'RIB', 'virement'],
    destination: { base: 'documents', sousDossier: 'Banque' },
  },
];

// Les noms de fichiers qui contiennent au moins un de ces mots.
function nomsTrouves(fichiers, mots) {
  return fichiers.filter((f) => mots.some((mot) => contientMot(f.nom, mot))).map((f) => f.nom);
}

// Une règle prête disparaît de la liste dès que l'utilisateur a une règle pour un de ses mots.
function reglesPretes(fichiers, regles) {
  const pris = new Set(regles.mots.map((regle) => enMots(regle.mot)));
  return REGLES_PRETES
    .filter(({ mots }) => !mots.some((mot) => pris.has(enMots(mot))))
    .map((prete) => ({ ...prete, nombre: nomsTrouves(fichiers, prete.mots).length }));
}

// Le premier mot du nom qui veut dire quelque chose : « IMG_mariage_12.jpg » → « mariage ».
function motPropose(nom) {
  return decouper(chemin.parse(nom).name).find((mot) => aDuSens(simplifier(mot)) && !estNombre(mot)) ?? '';
}

module.exports = { nomsTrouves, reglesPretes, motPropose };
