// Ce qu'une image montre : ses thèmes, et comment choisir entre eux. Le regard lui-même est dans src/principal/regard.js.
// Aucune personne n'est reconnue : « Personnes » veut seulement dire qu'on voit quelqu'un.
const { enMots, contientMotEntier } = require('./noms');

// raison : montrée dans l'aperçu.
// photo : une vraie photo, rangée dans son année (« 2025 > Plage et mer »). Le reste a son propre dossier.
const SORTES = {
  plage: { nom: 'Plage et mer', raison: 'On y voit la plage ou la mer', photo: true },
  nature: { nom: 'Montagne et nature', raison: 'On y voit un paysage de nature', photo: true },
  nourriture: { nom: 'Nourriture', raison: 'On y voit à manger ou à boire', photo: true },
  animaux: { nom: 'Animaux', raison: 'On y voit un animal', photo: true },
  fleurs: { nom: 'Fleurs et plantes', raison: 'On y voit des fleurs ou des plantes', photo: true },
  ville: { nom: 'Ville et monuments', raison: 'On y voit une ville ou un monument', photo: true },
  vehicules: { nom: 'Voitures et motos', raison: 'On y voit un véhicule', photo: true },
  personnes: { nom: 'Personnes', raison: 'On y voit une ou plusieurs personnes', photo: true },
  fetes: { nom: 'Fêtes et concerts', raison: 'On y voit une fête ou un concert', photo: true },
  sport: { nom: 'Sport', raison: 'On y voit du sport', photo: true },
  papiers: { nom: 'Papiers en photo', raison: 'On y voit un papier avec du texte', photo: false },
  captures: { nom: "Captures d'écran", raison: "C'est une capture d'écran", photo: false },
  dessins: { nom: 'Dessins et logos', raison: "C'est un dessin ou un logo", photo: false },
  messagerie: { nom: 'Reçues par messagerie', raison: 'Son nom vient de WhatsApp ou d’une autre messagerie', photo: false },
};

const CONFIANCE_MINIMUM = 0.7; // en dessous, Tribio hésite : il ne dit rien
const CONFIANCE_CAPTURES = 0.9; // le modèle en voit souvent à tort : dessins simples, objets avec un écran
const PRECISION = 100; // réglage du modèle : écarte plus ou moins les réponses proches

/**
 * vecteur : ce que le modèle dit de l'image. textes : [{ sorte, vecteur }], voir modele/textes.json.
 * Renvoie la sorte la plus probable, ou null si Tribio hésite ou si rien ne correspond (sorte « autre »).
 */
function choisirSorte(vecteur, textes) {
  const longueur = Math.hypot(...vecteur);
  const notes = textes.map((t) => (PRECISION * t.vecteur.reduce((total, v, i) => total + v * vecteur[i], 0)) / longueur);
  const meilleure = Math.max(...notes);
  const poids = notes.map((note) => Math.exp(note - meilleure));
  const total = poids.reduce((a, b) => a + b, 0);
  const parSorte = new Map();
  textes.forEach(({ sorte }, i) => parSorte.set(sorte, (parSorte.get(sorte) ?? 0) + poids[i] / total));
  const [sorte, confiance] = [...parSorte].reduce((a, b) => (b[1] > a[1] ? b : a));
  return confiance >= (sorte === 'captures' ? CONFIANCE_CAPTURES : CONFIANCE_MINIMUM) && Object.hasOwn(SORTES, sorte) ? sorte : null;
}

const CAPTURES = ['capture', 'screenshot', 'screen shot', 'screen recording'];
const MESSAGERIES = [/^IMG-\d{8}-WA\d+/i, /^WhatsApp Image/i, /^received_\d+/i, /^FB_IMG_\d+/i, /^signal-\d{4}/i, /^Snapchat-\d+/i, /^telegram[-_ ]/i];

/**
 * Rassemble ce que disent le nom et le regard.
 * vue : { sorte, appareil } venant de src/principal/regard.js, ou undefined si l'image n'a pas été regardée.
 */
function sorteDeLImage(nom, vue) {
  const texte = enMots(nom);
  if (CAPTURES.some((mot) => contientMotEntier(texte, mot))) return 'captures';
  // Un appareil photo ne fait ni capture d'écran ni logo : le modèle s'est trompé.
  const trompe = vue?.appareil && ['captures', 'dessins'].includes(vue.sorte);
  if (vue?.sorte && !trompe) return vue.sorte;
  return MESSAGERIES.some((motif) => motif.test(nom)) ? 'messagerie' : null;
}

module.exports = { SORTES, choisirSorte, sorteDeLImage };
