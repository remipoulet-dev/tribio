// Sujets courants : des mots différents qui parlent de la même chose.
// Cette liste est dans l'application, rien n'est demandé à Internet.
// Mots écrits sans accent ni majuscule. Éviter ceux qui ont plusieurs sens (« entretien », « examen »).
const THEMES = [
  {
    nom: 'Vacances',
    mots: ['vacances', 'voyage', 'plage', 'hotel', 'valise', 'camping', 'airbnb', 'billet train', 'billet de train', 'billets train', 'billets de train', 'billet avion', 'billet d avion', 'billets avion', 'billets d avion'],
  },
  {
    nom: 'Études',
    mots: ['cours', 'expose', 'revision', 'devoir', 'dissertation', 'maths'],
  },
  {
    nom: "Recherche d'emploi",
    mots: ['cv', 'lettre motivation', 'lettre de motivation', 'candidature', 'entretien embauche', 'entretien d embauche', 'offre emploi', 'offre d emploi'],
  },
  {
    nom: 'Logement',
    mots: ['loyer', 'bail', 'quittance', 'appartement', 'etat des lieux'],
  },
  {
    nom: 'Santé',
    mots: ['ordonnance', 'mutuelle', 'vaccin', 'carte vitale'],
  },
  {
    nom: 'Banque',
    mots: ['releve compte', 'releve de compte', 'releve bancaire', 'rib', 'virement'],
  },
  {
    nom: 'Impôts',
    mots: ['impot', 'avis imposition', 'avis d imposition'],
  },
  {
    nom: 'Voiture',
    mots: ['voiture', 'carte grise', 'controle technique', 'permis de conduire'],
  },
  {
    nom: 'Recettes',
    mots: ['recette', 'cuisine'],
  },
];

module.exports = { THEMES };
