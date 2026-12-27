// Retient ce que l'utilisateur ne veut plus voir proposé. C'est toujours un clic exprès (« Ne plus proposer ») :
// décocher un fichier veut seulement dire « pas cette fois ».
// Un fichier est reconnu à son emplacement, sa taille et sa date : s'il change, il est proposé à nouveau.
const path = require('node:path');

const source = (f) => path.join(f.dossier, f.nom);
const empreinte = (f) => [f.source, f.taille, f.modifieLe].join('|');

// Jusqu'à la version 0.10.0, tout fichier décoché devenait un refus. Ceux-là sont oubliés, pour être proposés à nouveau.
const VOULUS = 'voulus';

function verifierRefus(brut) {
  const liste = (valeur) => (brut?.sorte === VOULUS && Array.isArray(valeur) ? valeur : []);
  return {
    sorte: VOULUS,
    fichiers: liste(brut?.fichiers).filter((f) => typeof f?.source === 'string'),
    familles: liste(brut?.familles).filter((id) => typeof id === 'string'),
  };
}

function marquerRefuses(fichiers, refus) {
  const connus = new Set(refus.fichiers.map(empreinte));
  return fichiers.map((f) => (connus.has(empreinte({ ...f, source: source(f) })) ? { ...f, estRefuse: true } : f));
}

// deplacements : ceux à ne plus proposer ; lus : tous les fichiers de la dernière analyse
function refuserFichiers(refus, deplacements, lus) {
  const presents = new Set(lus.map(source));
  const dossiersLus = new Set(lus.map((f) => f.dossier));
  const nouveaux = deplacements.map(({ source: s, taille, modifieLe }) => ({ source: s, taille, modifieLe }));
  const remplaces = new Set(nouveaux.map((f) => f.source));
  // On oublie les fichiers disparus, sauf ceux des dossiers qui n'ont pas été lus cette fois.
  const anciens = refus.fichiers.filter((f) => !remplaces.has(f.source) && (presents.has(f.source) || !dossiersLus.has(path.dirname(f.source))));
  return { ...refus, fichiers: [...anciens, ...nouveaux] };
}

function proposerFamille(refus, id, oui) {
  const autres = refus.familles.filter((autre) => autre !== id);
  return { ...refus, familles: oui ? autres : [...autres, id] };
}

module.exports = { verifierRefus, marquerRefuses, refuserFichiers, proposerFamille };
