// Retient le mode et les dossiers choisis, dans un petit fichier du profil de l'utilisateur.
const fs = require('node:fs');
const path = require('node:path');
const { ecrireJson } = require('./ecrire-json');

// Un fichier absent, abîmé ou modifié à la main ne doit jamais bloquer Tribio :
// tout ce qui n'est pas reconnu reprend sa valeur de départ.
function verifier(brut) {
  const dossiers = brut?.dossiers ?? {};
  const ajoutes = Array.isArray(brut?.ajoutes) ? brut.ajoutes : [];
  return {
    mode: brut?.mode === 'perso' ? 'perso' : 'auto',
    dossiers: {
      bureau: dossiers.bureau !== false,
      telechargements: dossiers.telechargements !== false,
    },
    ajoutes: ajoutes
      .filter((d) => typeof d?.chemin === 'string' && path.isAbsolute(d.chemin))
      .map((d) => ({ chemin: d.chemin, actif: d.actif !== false })),
  };
}

function lireReglages(fichier) {
  try {
    return verifier(JSON.parse(fs.readFileSync(fichier, 'utf8')));
  } catch {
    return verifier(null);
  }
}

module.exports = { lireReglages, ecrireReglages: ecrireJson };
