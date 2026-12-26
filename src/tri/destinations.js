// Transforme une destination (« documents » + « Factures ») en vrai chemin.
const { win32: chemin } = require('node:path');

const INTERDITS = /[<>:"|?*\u0000-\u001f]/;
const NOMS_RESERVES = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$/i;

// Un sous-dossier doit rester à l'intérieur de sa base et avoir un nom accepté par Windows.
function sousDossierValide(sousDossier) {
  if (sousDossier === '') return true;
  return sousDossier.split(/[\\/]/).every((partie) => (
    partie !== ''
    && !INTERDITS.test(partie)
    && !NOMS_RESERVES.test(partie)
    && !/[. ]$/.test(partie) // exclut aussi « . » et « .. »
  ));
}

// « dossiers » : emplacements donnés par Windows, ex. { documents: 'D:\\Documents' }.
// Renvoie null si l'emplacement est inconnu ou si le sous-dossier est refusé.
function dossierDeDestination(destination, dossiers) {
  const base = dossiers[destination.base];
  const sousDossier = destination.sousDossier ?? '';
  if (typeof base !== 'string' || !chemin.isAbsolute(base)) return null;
  if (!sousDossierValide(sousDossier)) return null;
  return chemin.join(base, sousDossier);
}

module.exports = { dossierDeDestination, sousDossierValide };
