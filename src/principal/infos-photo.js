// Lit ce que l'appareil photo a écrit au début d'un fichier JPEG (« EXIF ») : la date de la prise de vue,
// et s'il y a une marque d'appareil. Le lieu n'est pas lu.
const fs = require('node:fs/promises');

const DEBUT = 128 * 1024; // ces informations sont toujours au début
const MARQUE = 0x010f;
const SUITE = 0x8769;
const PRISE_LE = 0x9003;

// Trouve le bloc EXIF parmi les morceaux du JPEG, ou renvoie null.
function trouverBloc(octets) {
  if (octets.length < 4 || octets.readUInt16BE(0) !== 0xffd8) return null;
  let position = 2;
  while (position + 10 < octets.length && octets[position] === 0xff) {
    const taille = octets.readUInt16BE(position + 2);
    if (octets[position + 1] === 0xe1 && octets.toString('latin1', position + 4, position + 10) === 'Exif\0\0') {
      return octets.subarray(position + 10, position + 2 + taille);
    }
    if (octets[position + 1] === 0xda || taille < 2) return null; // l'image commence
    position += 2 + taille;
  }
  return null;
}

function lireBloc(bloc) {
  const petit = bloc.toString('latin1', 0, 2) === 'II';
  const court = (p) => (petit ? bloc.readUInt16LE(p) : bloc.readUInt16BE(p));
  const long = (p) => (petit ? bloc.readUInt32LE(p) : bloc.readUInt32BE(p));
  const lireListe = (debut) => new Map(Array.from({ length: court(debut) }, (_, i) => debut + 2 + i * 12)
    .map((p) => [court(p), { nombre: long(p + 4), valeur: p + 8 }]));

  const generales = lireListe(long(4));
  const suite = generales.has(SUITE) ? lireListe(long(generales.get(SUITE).valeur)) : new Map();
  const date = suite.get(PRISE_LE);
  const debutDate = date ? long(date.valeur) : 0;
  const texte = date ? bloc.toString('latin1', debutDate, debutDate + 10) : '';
  return {
    appareil: generales.has(MARQUE),
    priseLe: /^(19|20)\d{2}:\d{2}:\d{2}$/.test(texte) ? texte.replaceAll(':', '-') : null, // « 2025-07-14 »
  };
}

function lireInfos(octets) {
  try {
    const bloc = trouverBloc(octets);
    if (bloc) return lireBloc(bloc);
  } catch (erreur) {
    if (!(erreur instanceof RangeError)) throw erreur; // un bloc abîmé ou coupé
  }
  return { appareil: false, priseLe: null };
}

async function lireInfosPhoto(chemin) {
  const fichier = await fs.open(chemin, 'r');
  try {
    const { buffer, bytesRead } = await fichier.read(Buffer.alloc(DEBUT), 0, DEBUT, 0);
    return lireInfos(buffer.subarray(0, bytesRead));
  } finally {
    await fichier.close();
  }
}

module.exports = { lireInfos, lireInfosPhoto };
