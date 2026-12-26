// Fichiers auxquels Tribio ne touche pas, quelles que soient les règles choisies.
const { extensionDe } = require('./noms');

const RACCOURCIS = new Set(['lnk', 'url', 'website', 'appref-ms', 'pif']);
const TELECHARGEMENTS_EN_COURS = new Set(['crdownload', 'part', 'partial', 'download', 'opdownload', 'tmp']);
const FICHIERS_SYSTEME = new Set(['desktop.ini', 'thumbs.db']);

function estTelechargementEnCours(fichier) {
  return TELECHARGEMENTS_EN_COURS.has(extensionDe(fichier.nom));
}

// Renvoie la raison de laisser le fichier en place, ou null s'il peut être trié.
// « voisins » : tout le contenu du même dossier.
function raisonDeProteger(fichier, voisins) {
  if (fichier.estLien === true || RACCOURCIS.has(extensionDe(fichier.nom))) return 'raccourci';
  if (fichier.estDossier === true) return 'dossier';
  if (
    fichier.estCache === true
    || fichier.estSysteme === true
    || fichier.nom.startsWith('.')
    || fichier.nom.startsWith('~$') // fichier de travail de Word ou Excel
    || FICHIERS_SYSTEME.has(fichier.nom.toLowerCase())
  ) return 'cache-ou-systeme';

  // Dans le doute, on ne touche à rien : il faut une réponse claire à chaque question.
  const reponses = [fichier.estLien, fichier.estDossier, fichier.estCache, fichier.estSysteme];
  if (reponses.some((reponse) => reponse !== false)) return 'informations-manquantes';

  if (estTelechargementEnCours(fichier)) return 'telechargement-en-cours';
  // Firefox réserve le nom final avec un fichier vide pendant qu'il télécharge à côté.
  if (fichier.taille === 0 && voisins.some(estTelechargementEnCours)) return 'telechargement-en-cours';

  if (fichier.estRefuse === true) return 'refuse'; // l'utilisateur a déjà dit non
  return null;
}

module.exports = { raisonDeProteger };
