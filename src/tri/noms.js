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

// Découpe un texte en mots sans accents ni majuscules : « MaFacture_Été2026 » → « ma facture ete 2026 ».
function enMots(texte) {
  return texte
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')
    .replace(/(\p{L})(\p{N})/gu, '$1 $2')
    .replace(/(\p{N})(\p{L})/gu, '$1 $2')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

// Le mot doit être au début d'un mot du nom : « facture » est trouvé dans
// « Factures_2026.pdf », mais pas dans « manufacture.pdf ».
function contientMot(nom, mot) {
  const cherche = enMots(mot);
  if (cherche === '') return false;
  return ` ${enMots(chemin.parse(nom).name)}`.includes(` ${cherche}`);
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

module.exports = { extensionDe, memeNom, memeDossier, contientMot, nomLibre };
