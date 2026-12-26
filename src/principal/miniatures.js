// Petites images des photos, pour les reconnaître avant de ranger. Les photos sont seulement lues, sur le PC.
const { nativeImage } = require('electron');

const TAILLE = { width: 96, height: 96 };

// Renvoie une adresse « data: », ou null si l'image ne peut pas être montrée.
async function miniature(fichier) {
  // Une photo gardée seulement en ligne (OneDrive) serait téléchargée : on n'y touche pas.
  if (fichier?.type !== 'Images' || fichier.estEnLigne !== false) return null;
  try {
    const image = process.platform === 'linux'
      ? nativeImage.createFromPath(fichier.source).resize({ height: TAILLE.height }) // pour les essais
      : await nativeImage.createThumbnailFromPath(fichier.source, TAILLE);
    return image.isEmpty() ? null : image.toDataURL();
  } catch {
    return null;
  }
}

module.exports = { miniature };
