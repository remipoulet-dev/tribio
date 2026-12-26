// Prépare ce que l'écran Aperçu affiche, à partir des fichiers lus et des choix de l'utilisateur.
const fs = require('node:fs');
const path = require('node:path');
const { preparerRangement, trouverType } = require('../tri/moteur');
const { proposerFamilles } = require('../tri/familles');
const { motPropose } = require('../tri/regles-pretes');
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
 * suppressions : suggestions de src/tri/suppressions.js
 * famillesRefusees : noms des familles que l'utilisateur ne veut plus
 * choix : { [nom proposé]: { active, nom } }, seulement pour les familles modifiées à l'écran.
 */
function construireApercu({ fichiers, regles, emplacements, choix = {}, suppressions = [], famillesRefusees = [] }) {
  const propositions = regles.familles === false ? [] : proposerFamilles({ fichiers, regles, dossiers: emplacements });
  const familles = propositions.map((proposition) => {
    const choisi = Object.hasOwn(choix, proposition.nom) ? choix[proposition.nom] : {};
    const nomVoulu = typeof choisi.nom === 'string' ? choisi.nom.trim() : proposition.nom;
    const valide = nomDeFamilleValide(nomVoulu);
    return {
      id: proposition.nom,
      nom: valide ? nomVoulu : proposition.nom,
      nomRefuse: valide ? null : nomVoulu,
      active: choisi.active ?? !famillesRefusees.includes(proposition.nom),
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
  const source = (f) => path.join(f.dossier, f.nom);
  const parSource = new Map(fichiers.map((f) => [source(f), f]));
  const etat = (f) => {
    const { taille, modifieLe, estEnLigne } = parSource.get(source(f));
    return { source: source(f), taille, modifieLe, estEnLigne, type: trouverType(f.nom, regles.types)?.nom ?? null };
  };

  return {
    familles: familles.map(({ regles: _, ...famille }) => famille),
    deplacements: deplacements.map((d) => ({
      ...d,
      destination: cheminLocal(d.destination),
      motPropose: d.regle.par === 'famille' ? d.regle.valeur : motPropose(d.nom), // pour en faire une règle
      ...etat(d),
    })),
    suppressions: suppressions.map(({ fichier, ...suggestion }) => ({
      ...suggestion, nom: fichier.nom, dossier: fichier.dossier, ...etat(fichier),
    })),
    laisses: laisses.map((f) => ({ ...f, source: source(f) })),
  };
}

module.exports = { construireApercu };
