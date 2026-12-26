// Prépare ce que l'écran Aperçu affiche, à partir des fichiers lus et des choix de l'utilisateur.
const fs = require('node:fs');
const { preparerRangement, trouverType } = require('../tri/moteur');
const { proposerFamilles } = require('../tri/familles');
const { sousDossierValide } = require('../tri/destinations');

// Le moteur écrit les chemins à la façon de Windows. Ailleurs (essais), on les traduit.
const cheminLocal = (dossier) => (process.platform === 'win32' ? dossier : dossier.replaceAll('\\', '/'));

function nomsExistants(dossier) {
  try {
    return fs.readdirSync(cheminLocal(dossier));
  } catch (erreur) {
    return erreur.code === 'ENOENT' ? [] : null; // il sera créé, ou bien il est illisible
  }
}

function nomDeFamilleValide(nom) {
  return nom !== '' && !/[\\/]/.test(nom) && sousDossierValide(nom);
}

/**
 * choix : { [nom proposé]: { active, nom } }, seulement pour les familles modifiées à l'écran.
 */
function construireApercu({ fichiers, regles, emplacements, choix = {} }) {
  const familles = proposerFamilles({ fichiers, regles, dossiers: emplacements }).map((proposition) => {
    const choisi = Object.hasOwn(choix, proposition.nom) ? choix[proposition.nom] : {};
    const nomVoulu = typeof choisi.nom === 'string' ? choisi.nom.trim() : proposition.nom;
    const valide = nomDeFamilleValide(nomVoulu);
    return {
      id: proposition.nom,
      nom: valide ? nomVoulu : proposition.nom,
      nomRefuse: valide ? null : nomVoulu,
      active: choisi.active !== false,
      nombre: proposition.fichiers.length,
      mots: proposition.regles.map((regle) => regle.mot),
      regles: proposition.regles,
    };
  });

  const reglesCompletes = {
    ...regles,
    mots: [
      ...regles.mots,
      ...familles.filter((f) => f.active).flatMap((famille) => famille.regles.map(({ mot, destination }) => ({
        mot,
        destination: { ...destination, sousDossier: famille.nom },
        famille: famille.id,
      }))),
    ],
  };

  const { deplacements, laisses } = preparerRangement({
    fichiers, regles: reglesCompletes, dossiers: emplacements, nomsExistants,
  });
  const cle = (f) => `${f.dossier}|${f.nom}`;
  const tailles = new Map(fichiers.map((f) => [cle(f), f.taille]));

  return {
    familles: familles.map(({ regles: _, ...famille }) => famille),
    deplacements: deplacements.map((d) => ({
      ...d,
      taille: tailles.get(cle(d)),
      type: trouverType(d.nom, regles.types)?.nom ?? null,
    })),
    laisses,
  };
}

module.exports = { construireApercu };
