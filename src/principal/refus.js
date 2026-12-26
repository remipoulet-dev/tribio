// Retient ce que l'utilisateur a refusé, pour ne plus le lui proposer.
// Un fichier est reconnu à son emplacement, sa taille et sa date : s'il change, il est proposé à nouveau.
const path = require('node:path');

const source = (f) => path.join(f.dossier, f.nom);
const empreinte = (f) => [f.source, f.taille, f.modifieLe].join('|');

function verifierRefus(brut) {
  const liste = (valeur) => (Array.isArray(valeur) ? valeur : []);
  return {
    fichiers: liste(brut?.fichiers).filter((f) => typeof f?.source === 'string'),
    familles: liste(brut?.familles).filter((id) => typeof id === 'string'),
  };
}

function marquerRefuses(fichiers, refus) {
  const connus = new Set(refus.fichiers.map(empreinte));
  return fichiers.map((f) => (connus.has(empreinte({ ...f, source: source(f) })) ? { ...f, estRefuse: true } : f));
}

/**
 * Au moment de ranger : ce qui était décoché est un refus.
 * laisses : les déplacements décochés ; apercu : le dernier montré ; fichiers : tout ce qui a été lu
 */
function noterRefus({ refus, laisses, apercu, fichiers }) {
  const presents = new Set(fichiers.map(source));
  const dossiersLus = new Set(fichiers.map((f) => f.dossier));
  // On oublie les fichiers disparus, sauf ceux des dossiers qui n'ont pas été lus cette fois.
  const anciens = refus.fichiers.filter((f) => presents.has(f.source) || !dossiersLus.has(path.dirname(f.source)));
  const nouveaux = laisses.map(({ source: s, taille, modifieLe }) => ({ source: s, taille, modifieLe }));
  const remplaces = new Set(nouveaux.map((f) => f.source));

  const decoches = new Set(laisses);
  const montrees = new Set(apercu.familles.map((f) => f.id));
  const refusees = apercu.familles.filter((famille) => {
    if (famille.parRegle) return false; // la règle de l'utilisateur reste valable
    // Refuser un dossier refuse ses sous-dossiers : il faut donc que tout soit décoché, eux compris.
    const membres = apercu.deplacements.filter((d) => d.regle.famille === famille.id || d.regle.famille?.startsWith(`${famille.id}\\`));
    return !famille.active || (membres.length > 0 && membres.every((d) => decoches.has(d)));
  }).map((f) => f.id);

  return {
    fichiers: [...anciens.filter((f) => !remplaces.has(f.source)), ...nouveaux],
    familles: [...refus.familles.filter((id) => !montrees.has(id)), ...refusees],
  };
}

module.exports = { verifierRefus, marquerRefuses, noterRefus };
