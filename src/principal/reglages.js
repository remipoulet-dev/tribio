// Retient les préférences, les dossiers et les règles choisis, dans un petit fichier du profil de l'utilisateur.
const fs = require('node:fs');
const path = require('node:path');
const { verifierRefus } = require('./refus');
const { ecrireJson } = require('./ecrire-json');
const { verifierRegles } = require('../tri/regles-choisies');

// Les valeurs possibles de chaque préférence. La première est celle de départ.
const PREFERENCES = {
  mode: ['auto', 'perso'],
  couleur: ['vert', 'bleu', 'orange'],
  theme: ['sombre', 'clair'],
  images: ['regarder', 'ignorer'], // regarder ce que montrent les photos, ou seulement leur nom et leur date
  guide: ['a-voir', 'vu'],
};

// Un fichier absent, abîmé ou modifié à la main ne doit jamais bloquer Tribio :
// tout ce qui n'est pas reconnu reprend sa valeur de départ.
function verifier(brut) {
  const dossiers = brut?.dossiers ?? {};
  const ajoutes = Array.isArray(brut?.ajoutes) ? brut.ajoutes : [];
  return {
    ...Object.fromEntries(Object.entries(PREFERENCES).map(([nom, valeurs]) => (
      [nom, valeurs.includes(brut?.[nom]) ? brut[nom] : valeurs[0]]
    ))),
    dossiers: {
      bureau: dossiers.bureau !== false,
      telechargements: dossiers.telechargements !== false,
    },
    ajoutes: ajoutes
      .filter((d) => typeof d?.chemin === 'string' && path.isAbsolute(d.chemin))
      .map((d) => ({ chemin: d.chemin, actif: d.actif !== false })),
    regles: verifierRegles(brut?.regles).regles,
    refus: verifierRefus(brut?.refus),
  };
}

function lireReglages(fichier) {
  try {
    return verifier(JSON.parse(fs.readFileSync(fichier, 'utf8')));
  } catch {
    return verifier(null);
  }
}

module.exports = { PREFERENCES, lireReglages, ecrireReglages: ecrireJson };
