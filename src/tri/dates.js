// Retrouve la date d'un fichier : celle écrite dans son nom d'abord, puis celle de la prise de vue, sinon celle donnée par Windows.
const { win32: chemin } = require('node:path');
const { decouper, simplifier } = require('./noms');

const MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
const JOUR = 24 * 60 * 60 * 1000;
const COPIES_EN_MASSE = 10;

// Renvoie une date à midi, ou null si elle n'existe pas (31 février) ou n'a pas de sens (1850, dans dix ans).
function creerDate(annee, mois, jour, maintenant) {
  const date = new Date(annee, mois - 1, jour, 12);
  const existe = date.getMonth() === mois - 1 && date.getDate() === jour;
  return existe && annee >= 1990 && date.getTime() <= maintenant + 366 * JOUR ? date : null;
}

// « modifie » : date du fichier, pour deviner l'année de « 21 avril » (la dernière fois qu'il y a eu un 21 avril).
function lireDansLeNom(nom, modifie, maintenant) {
  const texte = chemin.parse(nom).name;
  const premiere = (motif, lire) => {
    for (const trouve of texte.matchAll(motif)) {
      const date = lire(trouve.slice(1).map(Number));
      if (date) return date;
    }
    return null;
  };
  const complete = premiere(/(?<!\d)(\d{4})([-_. ]?)(\d{2})\2(\d{2})(?!\d)/g, ([a, , m, j]) => creerDate(a, m, j, maintenant)) // 20241105, 2024-11-05
    ?? premiere(/(?<!\d)(\d{1,2})[-_. ](\d{1,2})[-_. ](\d{4})(?!\d)/g, ([j, m, a]) => creerDate(a, m, j, maintenant)) // 16.11.2024
    ?? premiere(/(?<!\d)(\d{2})[-_.](\d{2})[-_.](\d{2})(?![-_.]?\d)/g, ([j, m, a]) => creerDate(2000 + a, m, j, maintenant)); // 16.11.24
  if (complete) return complete;
  const mois = premiere(/(?<!\d|\d[-_.])(20\d{2})[-_.](0[1-9]|1[0-2])(?!\d|[-_.]\d)/g, ([a, m]) => creerDate(a, m, 1, maintenant)) // 2024-11
    ?? premiere(/(?<!\d|\d[-_.])(0[1-9]|1[0-2])[-_.](20\d{2})(?!\d|[-_.]\d)/g, ([m, a]) => creerDate(a, m, 1, maintenant)); // 11-2024
  if (mois) return mois;
  // « 2024-2025 » : une année scolaire, donc une date au milieu de sa première moitié.
  const annees = premiere(/(?<!\d)(20\d{2})[-_/ ](20\d{2})(?!\d)/g, ([a, b]) => (b === a + 1 ? creerDate(a, 11, 1, maintenant) : null));
  if (annees) return annees;

  const sansAnnee = (jour, mois) => {
    if (modifie === null) return null;
    const annee = modifie.getFullYear();
    // Le nom peut annoncer une date un peu à venir (« devoir pour le 12.01 »).
    return [annee + 1, annee, annee - 1].map((a) => creerDate(a, mois, jour, maintenant))
      .find((date) => date && date.getTime() <= modifie.getTime() + 31 * JOUR) ?? null;
  };
  const mots = decouper(texte).map(simplifier);
  const i = mots.findIndex((mot) => MOIS.includes(mot));
  if (i !== -1) {
    const mois = MOIS.indexOf(mots[i]) + 1;
    const jour = /^\d{1,2}$/.test(mots[i - 1]) ? Number(mots[i - 1]) : null;
    if (/^\d{4}$/.test(mots[i + 1])) return creerDate(Number(mots[i + 1]), mois, jour ?? 1, maintenant); // 21 avril 2025, avril 2025
    if (jour !== null) return sansAnnee(jour, mois); // 21 avril
  }
  // 16.11, avec un zéro devant les petits nombres : « 1.2 » est plutôt un numéro.
  return premiere(/(?<![\d.])(\d{2})\.(\d{2})(?![\d]|\.\d)/g, ([j, m]) => sansAnnee(j, m));
}

// « Vacances 2025 » : une année seule ne donne pas de date, mais elle suffit pour un dossier « 2025 ».
function lireAnnee(nom, maintenant) {
  const annees = new Set(chemin.parse(nom).name.match(/(?<!\d)20\d{2}(?!\d)/g));
  const [annee] = annees;
  return annees.size === 1 && Number(annee) <= new Date(maintenant).getFullYear() + 1 ? Number(annee) : null;
}

/**
 * Donne une date à chaque fichier : Map fichier → { date, sure, annee, anneeSure }.
 * « date » et « annee » sont null si rien n'est fiable, « sure » dit si c'est écrit dans le nom ou dans la photo.
 * Des fichiers copiés tous ensemble (changement de PC) portent la date de la copie : elle ne dit rien.
 */
function daterFichiers(fichiers, maintenant) {
  const jourDe = (f) => new Date(f.modifieLe).toDateString();
  const connus = fichiers.filter((f) => Number.isFinite(f.modifieLe));
  const parJour = Map.groupBy(connus, jourDe);
  return new Map(fichiers.map((f) => {
    const nombre = Number.isFinite(f.modifieLe) ? parJour.get(jourDe(f)).length : 0;
    const fiable = nombre > 0 && !(nombre >= COPIES_EN_MASSE && nombre > connus.length / 2);
    const modifie = fiable ? new Date(f.modifieLe) : null;
    const [a, m, j] = (f.vue?.priseLe ?? '').split('-').map(Number);
    const prise = j ? creerDate(a, m, j, maintenant) : null;
    const ecrite = lireDansLeNom(f.nom, modifie, maintenant) ?? prise;
    const date = ecrite ?? modifie;
    const anneeEcrite = ecrite?.getFullYear() ?? lireAnnee(f.nom, maintenant);
    return [f, { date, sure: ecrite !== null, annee: anneeEcrite ?? date?.getFullYear() ?? null, anneeSure: anneeEcrite !== null }];
  }));
}

// Une année scolaire commence en août : « 2024-2025 ».
function anneeScolaire(date) {
  const debut = date.getMonth() >= 7 ? date.getFullYear() : date.getFullYear() - 1;
  return `${debut}-${debut + 1}`;
}

const NOMS_DES_MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
// « 07 juillet » : le numéro garde les mois dans l'ordre.
const moisLisible = (date) => `${String(date.getMonth() + 1).padStart(2, '0')} ${NOMS_DES_MOIS[date.getMonth()]}`;

const proches = (a, b, jours) => a !== null && b !== null && Math.abs(a - b) <= jours * JOUR;

module.exports = { daterFichiers, anneeScolaire, moisLisible, proches };
