// Prépare ce que l'écran Aperçu affiche, à partir des fichiers lus et des choix de l'utilisateur.
const fs = require('node:fs');
const path = require('node:path');
const { win32 } = require('node:path');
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
 * famillesRefusees : identifiants des familles que l'utilisateur ne veut plus
 * nomsDuCompte : le nom du compte Windows, qui ne doit pas devenir un dossier
 * choix : { [identifiant]: { active, nom } }, seulement pour les familles modifiées à l'écran.
 */
function construireApercu({ fichiers, regles, emplacements, choix = {}, suppressions = [], famillesRefusees = [], nomsDuCompte = [] }) {
  const propositions = regles.familles === false ? [] : proposerFamilles({
    fichiers, regles, dossiers: emplacements, nomsDuCompte,
  });
  const familles = propositions.map((proposition) => {
    const choisi = Object.hasOwn(choix, proposition.id) ? choix[proposition.id] : {};
    const nomVoulu = typeof choisi.nom === 'string' ? choisi.nom.trim() : proposition.nom;
    const valide = nomDeFamilleValide(nomVoulu);
    return {
      ...proposition,
      nom: valide ? nomVoulu : proposition.nom,
      nomRefuse: valide ? null : nomVoulu,
      active: choisi.active ?? !famillesRefusees.includes(proposition.id),
      nombre: proposition.membres.length,
    };
  });

  // Renommer ou couper un dossier vaut pour ses sous-dossiers.
  // Couper un sous-dossier laisse ses fichiers dans le dossier qui devait le contenir.
  const parId = new Map(familles.map((f) => [f.id, f]));
  const lignee = (famille) => (famille ? [...lignee(parId.get(famille.parent)), famille] : []);
  const enChemin = (liste) => win32.join(liste[0].prefixe, ...liste.map((f) => f.nom));
  const acceptees = new Map();
  const dossierSansDate = new Map();
  for (const famille of familles) {
    const entiere = lignee(famille);
    const coupure = entiere.findIndex((f) => !f.active);
    const gardee = coupure === -1 ? entiere : entiere.slice(0, coupure);
    if (gardee.length === 0) continue;
    const { id, base, prefixe, parDate } = gardee.at(-1);
    const sansDate = gardee.filter((f) => !f.parDate);
    dossierSansDate.set(id, sansDate.length > 0 ? enChemin(sansDate) : prefixe);
    const datee = gardee.some((f) => f.parDate);
    for (const { fichier, mot, vu, dateSure, impose } of famille.membres) {
      acceptees.set(win32.join(fichier.dossier, fichier.nom), {
        id, mot, vu, impose, parDate, anneeProbable: datee && !dateSure, destination: { base, sousDossier: enChemin(gardee) },
      });
    }
  }

  const { deplacements, laisses } = preparerRangement({
    fichiers, regles, familles: acceptees, dossiers: emplacements, nomsExistants,
  });
  const source = (f) => path.join(f.dossier, f.nom);
  const parSource = new Map(fichiers.map((f) => [source(f), f]));
  const etat = (f) => {
    const { taille, modifieLe, estEnLigne } = parSource.get(source(f));
    return { source: source(f), taille, modifieLe, estEnLigne, type: trouverType(f.nom, regles.types)?.nom ?? null };
  };

  return {
    familles: familles.map(({ membres: _, ...famille }) => famille),
    deplacements: deplacements.map((d) => ({
      ...d,
      destination: cheminLocal(d.destination),
      // Pour en faire une règle. Elle servira aussi les prochaines années : pas de date dans son dossier.
      motPropose: d.regle.par === 'famille' && d.regle.valeur !== null ? d.regle.valeur : motPropose(d.nom),
      dossierPropose: dossierSansDate.get(d.regle.famille) ?? d.cible.sousDossier ?? '',
      ...etat(d),
    })),
    suppressions: suppressions.map(({ fichier, ...suggestion }) => ({
      ...suggestion, nom: fichier.nom, dossier: fichier.dossier, ...etat(fichier),
    })),
    laisses: laisses.map((f) => ({ ...f, source: source(f) })),
  };
}

module.exports = { construireApercu };
