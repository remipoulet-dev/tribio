// Moteur de tri : décide où irait chaque fichier.
// Il ne lit pas le disque et ne déplace rien ; il répond seulement par une liste.
const { win32: chemin } = require('node:path');
const { extensionDe, memeNom, memeDossier, contientMot, nomLibre } = require('./noms');
const { raisonDeProteger } = require('./protections');
const { dossierDeDestination } = require('./destinations');

const sansPoint = (extension) => extension.replace(/^\./, '').toLowerCase();

function contientExtension(extensions, nom) {
  const extension = extensionDe(nom);
  return extension !== '' && extensions.some((e) => sansPoint(e) === extension);
}

function trouverType(nom, types) {
  return types.find(({ extensions }) => contientExtension(extensions, nom));
}

// Priorité : exceptions, puis mot dans le nom, puis famille acceptée, puis type.
// « famille » : { destination, id, mot, vu, parDate, anneeProbable, impose } si ce fichier fait partie d'une famille.
function choisirRegle(nom, regles, famille) {
  const { exceptions, mots, types } = regles;
  if (exceptions.noms.some((n) => memeNom(n, nom)) || contientExtension(exceptions.extensions, nom)) {
    return { laisser: 'exception' };
  }
  const parMot = mots.find(({ mot }) => contientMot(nom, mot));
  // Une famille « imposée » précise la règle : « Factures > 2025 » au lieu de « Factures ».
  if (parMot && !famille?.impose) return { destination: parMot.destination, regle: { par: 'mot', valeur: parMot.mot } };

  // « Ne pas bouger » ce type l'emporte sur les familles, mais pas sur les mots choisis par l'utilisateur.
  const parType = trouverType(nom, types);
  if (parType?.destination === null && !famille?.impose) return { laisser: 'type-bloque' };
  if (famille) {
    const { destination, id, mot, vu = null, parDate = false, anneeProbable = false, impose = false } = famille;
    return { destination, regle: { par: 'famille', valeur: mot, vu, famille: id, parDate, anneeProbable, impose } };
  }
  if (parType) return { destination: parType.destination, regle: { par: 'type', valeur: parType.nom } };

  return { laisser: 'type-inconnu' };
}

/**
 * Prépare l'aperçu du rangement.
 *
 * fichiers : [{ dossier, nom, taille, estDossier, estLien, estCache, estSysteme }]
 * regles : voir regles-par-defaut.js
 * familles : Map « chemin du fichier » → famille acceptée (voir choisirRegle)
 * dossiers : emplacements donnés par Windows (images, documents, videos, musique, telechargements)
 * nomsExistants : fonction qui donne les noms déjà présents dans un dossier de destination,
 *   ou null si ce dossier ne peut pas être lu (ses fichiers restent alors en place)
 *
 * Renvoie { deplacements, laisses }. Chaque fichier reçu est dans l'une des deux listes.
 */
function preparerRangement({ fichiers, regles, familles = new Map(), dossiers, nomsExistants }) {
  const deplacements = [];
  const laisses = [];
  const nomsPrisParDossier = new Map();
  const contenuParDossier = new Map();

  const cle = (dossier) => chemin.resolve(dossier).toLowerCase();

  for (const fichier of fichiers) {
    const k = cle(fichier.dossier);
    if (!contenuParDossier.has(k)) contenuParDossier.set(k, []);
    contenuParDossier.get(k).push(fichier);
  }

  function nomsPris(dossier) {
    const k = cle(dossier);
    if (!nomsPrisParDossier.has(k)) {
      const noms = nomsExistants(dossier);
      nomsPrisParDossier.set(k, noms && new Set(noms.map((nom) => nom.toLowerCase())));
    }
    return nomsPrisParDossier.get(k);
  }

  for (const fichier of fichiers) {
    const { nom, dossier } = fichier;
    const laisser = (raison) => laisses.push({ nom, dossier, raison });

    const protection = raisonDeProteger(fichier, contenuParDossier.get(cle(dossier)));
    if (protection) { laisser(protection); continue; }

    const choix = choisirRegle(nom, regles, familles.get(chemin.join(dossier, nom)));
    if (choix.laisser) { laisser(choix.laisser); continue; }

    const dossierFinal = dossierDeDestination(choix.destination, dossiers);
    if (dossierFinal === null) { laisser('destination-invalide'); continue; }
    if (memeDossier(dossier, dossierFinal)) { laisser('deja-range'); continue; }

    const pris = nomsPris(dossierFinal);
    if (pris === null) { laisser('destination-illisible'); continue; }
    const nomFinal = nomLibre(nom, pris);
    pris.add(nomFinal.toLowerCase());

    deplacements.push({
      nom,
      dossier,
      nomFinal,
      dossierFinal,
      source: chemin.join(dossier, nom),
      destination: chemin.join(dossierFinal, nomFinal),
      cible: choix.destination,
      regle: choix.regle,
    });
  }

  return { deplacements, laisses };
}

module.exports = { choisirRegle, trouverType, preparerRangement };
