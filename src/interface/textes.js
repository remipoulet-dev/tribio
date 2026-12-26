// Les mots affichés à l'écran.

export const pluriel = (nombre, un, plusieurs) => `${nombre.toLocaleString('fr-FR')} ${nombre > 1 ? plusieurs : un}`;
export const fichiers = (nombre) => pluriel(nombre, 'fichier', 'fichiers');

export function tailleLisible(octets) {
  const unites = [['Go', 1024 ** 3], ['Mo', 1024 ** 2], ['Ko', 1024]];
  const [unite, valeur] = unites.find(([, v]) => octets >= v) ?? ['octets', 1];
  return `${(octets / valeur).toLocaleString('fr-FR', { maximumFractionDigits: unite === 'Ko' ? 0 : 1 })} ${unite}`;
}

const BASES = {
  images: 'Images',
  documents: 'Documents',
  videos: 'Vidéos',
  musique: 'Musique',
  telechargements: 'Téléchargements',
};

export const nomDestination = ({ base, sousDossier }) => (
  sousDossier ? `${BASES[base]}/${sousDossier}` : BASES[base]
);

export const enListe = (noms) => new Intl.ListFormat('fr').format(noms);

// « plage.jpg, hôtel.pdf et 2 autres »
export function exemples(noms) {
  const reste = noms.length - 2;
  if (reste <= 0) return enListe(noms);
  return enListe([...noms.slice(0, 2), reste === 1 ? noms[2] : `${reste} autres`]);
}

const RAISONS = {
  'raccourci': 'Raccourci',
  'dossier': 'Dossier',
  'cache-ou-systeme': 'Fichier caché ou système',
  'informations-manquantes': "Windows n'a pas donné assez d'informations",
  'telechargement-en-cours': 'Téléchargement en cours',
  'exception': 'Dans tes exceptions',
  'type-inconnu': 'Type inconnu',
  'deja-range': 'Déjà au bon endroit',
  'destination-invalide': 'Dossier de destination introuvable',
  'destination-illisible': 'Dossier de destination illisible',
};

export const raisonLisible = (raison) => RAISONS[raison];

export const REFUS = {
  'deja-present': 'Ce dossier est déjà dans la liste.',
  'disque-entier': "Choisis un dossier précis plutôt qu'un disque entier.",
  'dossier-systeme': 'Ce dossier sert à Windows ou à des programmes. Tribio préfère ne pas y toucher.',
};

export function pourquoi({ nom, nomFinal, regle, type }) {
  if (nom !== nomFinal) return `Ce nom existe déjà : deviendra « ${nomFinal} »`;
  if (regle.par === 'mot') return `Contient le mot « ${regle.valeur} »`;
  if (regle.par === 'famille') return `Famille, grâce au mot « ${regle.valeur} »`;
  return `Type : ${type}`;
}
