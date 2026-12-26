// Outils pour lire et comparer les noms de fichiers comme le fait Windows.
const { win32: chemin } = require('node:path');

// « Photo.JPG » → « jpg ». Un fichier sans extension donne une chaîne vide.
function extensionDe(nom) {
  return chemin.extname(nom).slice(1).toLowerCase();
}

// Windows ne fait pas de différence entre « Photo.jpg » et « photo.JPG ».
function memeNom(a, b) {
  return a.toLowerCase() === b.toLowerCase();
}

function memeDossier(a, b) {
  return memeNom(chemin.resolve(a), chemin.resolve(b));
}

// Découpe un texte en mots : « MaFacture_Été2026 » → ['Ma', 'Facture', 'Été', '2026'].
function decouper(texte) {
  return texte
    .normalize('NFC')
    .replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')
    .replace(/(\p{L})(\p{N})/gu, '$1 $2')
    .replace(/(\p{N})(\p{L})/gu, '$1 $2')
    .split(/[^\p{L}\p{N}\p{M}]+/u)
    .filter((mot) => mot !== '');
}

// Retire accents et majuscules : « Été » → « ete ».
function simplifier(mot) {
  return mot.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

function enMots(texte) {
  return decouper(texte).map(simplifier).join(' ');
}

// « texte » et « mot » sont déjà simplifiés (voir enMots). Le mot doit être entier, au pluriel ou non.
function contientMotEntier(texte, mot) {
  return ['', 's', 'x'].some((fin) => ` ${texte} `.includes(` ${mot}${fin} `));
}

// « cours » est trouvé dans « Cours_maths.pdf », mais pas dans « courses.txt » ni « parcours.pdf ».
function contientMot(nom, mot) {
  const cherche = enMots(mot);
  if (cherche === '') return false;
  return contientMotEntier(enMots(chemin.parse(nom).name), cherche);
}

// Renvoie un nom libre : « photo.jpg », sinon « photo (1).jpg », « photo (2).jpg »...
// « nomsPris » contient les noms déjà utilisés, en minuscules.
function nomLibre(nom, nomsPris) {
  if (!nomsPris.has(nom.toLowerCase())) return nom;
  const { name, ext } = chemin.parse(nom);
  let numero = 1;
  while (nomsPris.has(`${name} (${numero})${ext}`.toLowerCase())) numero += 1;
  return `${name} (${numero})${ext}`;
}

module.exports = {
  extensionDe, memeNom, memeDossier, decouper, simplifier, enMots, contientMotEntier, contientMot, nomLibre,
};
