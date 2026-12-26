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

const ECHECS = {
  'ouvert': 'ouvert dans un autre programme, ferme-le puis réessaie',
  'interdit': 'Windows refuse de le déplacer',
  'nom-pris': 'un fichier du même nom vient d’arriver dans le dossier, relance l’analyse',
  'disparu': "il n'est plus à sa place",
  'modifie': "il a changé depuis l'analyse, relance-la",
  'disque-plein': 'le disque de destination est plein',
  'destination-illisible': "le dossier n'est pas accessible",
  'copie': "il a été copié, mais l'original n'a pas pu être retiré",
  'corbeille-impossible': "la Corbeille n'est pas disponible pour lui",
  'echec': "Windows n'a pas réussi à le déplacer",
};
export const echecLisible = (raison) => ECHECS[raison];

function duree(jours) {
  if (jours >= 730) return `${Math.floor(jours / 365)} ans`;
  return jours >= 365 ? '1 an' : `${Math.floor(jours / 30)} mois`;
}

export function pourquoiSupprimer({ raison, original, jours }) {
  if (raison === 'copie') return `Copie exacte de ${original}`;
  if (raison === 'installateur') return `Installateur ou programme, là depuis ${duree(jours)}`;
  return `Gros fichier, pas modifié depuis ${duree(jours)}`;
}

export const dateLisible = (iso) => {
  const texte = new Date(iso).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  return texte[0].toUpperCase() + texte.slice(1);
};

export const nomDuDossier = (chemin) => chemin.split(/[\\/]/).at(-2);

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
