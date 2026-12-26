// Images des photos, petites ou grandes, pour les reconnaître avant de ranger. Les photos sont seulement lues, sur le PC.
const { nativeImage } = require('electron');

const PETITE = 96;
const GRANDE = 640;

// Renvoie une adresse « data: », ou null si l'image ne peut pas être montrée.
async function miniature(fichier, grande = false) {
  // Une photo gardée seulement en ligne (OneDrive) serait téléchargée : on n'y touche pas.
  if (fichier?.type !== 'Images' || fichier.estEnLigne !== false) return null;
  const cote = grande ? GRANDE : PETITE;
  try {
    const image = process.platform === 'linux'
      ? nativeImage.createFromPath(fichier.source).resize({ height: cote }) // pour les essais
      : await nativeImage.createThumbnailFromPath(fichier.source, { width: cote, height: cote });
    return image.isEmpty() ? null : image.toDataURL();
  } catch {
    return null;
  }
}

module.exports = { miniature };
