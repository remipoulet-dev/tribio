// Vérifie les règles choisies par l'utilisateur, avant de les utiliser ou de les enregistrer.
const { creerReglesParDefaut } = require('./regles-par-defaut');
const { sousDossierValide } = require('./destinations');
const { extensionDe, enMots, memeNom } = require('./noms');

const BASES = new Set(['images', 'documents', 'videos', 'musique', 'telechargements']);

const memeMot = (a, b) => enMots(a) === enMots(b);

function nettoyerDestination(destination) {
  const sousDossier = typeof destination?.sousDossier === 'string' ? destination.sousDossier.trim().replaceAll('/', '\\') : '';
  if (!BASES.has(destination?.base) || !sousDossierValide(sousDossier)) return null;
  return sousDossier === '' ? { base: destination.base } : { base: destination.base, sousDossier };
}

/**
 * Garde ce qui est correct et note ce qui ne l'est pas.
 * Renvoie { regles, probleme } : « probleme » est null si tout était bon.
 */
function verifierRegles(brut) {
  const defaut = creerReglesParDefaut();
  if (typeof brut !== 'object' || brut === null) return { regles: { ...defaut, familles: true }, probleme: 'regles-illisibles' };
  let probleme = null;
  const refuser = (raison) => { probleme ??= raison; };

  let { mots } = defaut;
  if (Array.isArray(brut.mots)) {
    mots = [];
    for (const regle of brut.mots) {
      const mot = typeof regle?.mot === 'string' ? regle.mot.trim() : '';
      const destination = nettoyerDestination(regle?.destination);
      if (enMots(mot) === '') refuser('mot-vide');
      else if (mots.some((r) => memeMot(r.mot, mot))) refuser('mot-existe');
      else if (destination === null) refuser('dossier-invalide');
      else mots.push({ mot, destination });
    }
  }

  // Une destination « null » veut dire : ne pas bouger ce type.
  const types = defaut.types.map((type) => {
    const choisi = brut.types?.find?.((t) => t?.nom === type.nom);
    if (choisi === undefined) return type;
    if (choisi.destination === null) return { ...type, destination: null };
    const destination = nettoyerDestination(choisi.destination);
    if (destination === null) refuser('dossier-invalide');
    return destination === null ? type : { ...type, destination };
  });

  const exceptions = { noms: [], extensions: [] };
  for (const nom of Array.isArray(brut.exceptions?.noms) ? brut.exceptions.noms : []) {
    const propre = typeof nom === 'string' ? nom.trim() : '';
    if (propre === '') refuser('exception-vide');
    else if (exceptions.noms.some((n) => memeNom(n, propre))) refuser('exception-existe');
    else exceptions.noms.push(propre);
  }
  for (const extension of Array.isArray(brut.exceptions?.extensions) ? brut.exceptions.extensions : []) {
    const propre = typeof extension === 'string' ? extensionDe(`x.${extension.trim().replace(/^\*?\./, '')}`) : '';
    if (propre === '') refuser('exception-vide');
    else if (exceptions.extensions.includes(propre)) refuser('exception-existe');
    else exceptions.extensions.push(propre);
  }

  return { regles: { mots, types, exceptions, familles: brut.familles !== false }, probleme };
}

module.exports = { verifierRegles };
