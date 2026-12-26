// Mode essai (« --essai ») : fabrique un faux PC dans un dossier temporaire, avec des fichiers inventés.
// Les vrais fichiers ne sont ni lus ni touchés.
const { nativeImage } = require('electron');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const CONTENU = {
  Bureau: [
    'plage.jpg', 'budget-vacances.xlsx', 'exposé-histoire.pptx', 'lettre-motivation.docx', 'facture-telephone.pdf',
    'chorale-photo.jpg', 'notes.txt', 'Mon jeu.lnk', 'capture-ecran.png', 'cache.pdf',
    'Anglais DS Camille Durand 14.10.2025.docx', 'Anglais Camille Durand 12.03.2026.docx', 'histoire chapitre 2.docx',
  ],
  'Téléchargements': [
    'photo.jpg', 'billets-train.pdf', 'hôtel-réservation.pdf', 'cours-maths.pdf', 'CV_2026.docx', 'facture-electricite.pdf',
    'chorale-concert.mp4', 'chorale-partition.pdf', 'chanson.mp3', 'installation-lecteur.exe', 'sauvegarde.zip',
    'cours-histoire.pdf.crdownload', 'maison.blend', 'vieux-programme.exe',
    'attestation-domicile.pdf', 'demande_pieces_justificatives.pdf',
  ],
  Images: ['photo.jpg'],
  Documents: [],
  'Vidéos': [],
  Musique: [],
};

// De vraies petites photos, toutes différentes : un ciel, un soleil et une mer inventés.
function fausseImage(numero, png) {
  const cote = 120;
  const pixels = Buffer.alloc(cote * cote * 4, 255);
  const teinte = (numero * 47) % 200;
  for (let i = 0; i < cote * cote; i += 1) {
    const x = i % cote;
    const y = Math.floor(i / cote);
    const soleil = (x - 80) ** 2 + (y - 35) ** 2 < 300;
    pixels.set(soleil ? [90, 210, 255] : y > 75 ? [160, 120, teinte] : [255 - y, 200 - teinte / 2, teinte], i * 4); // bleu, vert, rouge
  }
  const image = nativeImage.createFromBitmap(pixels, { width: cote, height: cote });
  return png ? image.toPNG() : image.toJPEG(80);
}

// Fait croire que le fichier est là depuis 200 jours.
function vieillir(fichier) {
  const date = new Date(Date.now() - 200 * 24 * 60 * 60 * 1000);
  if (process.platform === 'win32') {
    execFileSync('powershell.exe', ['-NoProfile', '-Command', '(Get-Item -LiteralPath $env:TRIBIO_FICHIER).CreationTime = (Get-Date).AddDays(-200)'], {
      env: { ...process.env, TRIBIO_FICHIER: fichier },
    });
  }
  fs.utimesSync(fichier, date, date);
}

function creerFauxPc() {
  const racine = fs.mkdtempSync(path.join(os.tmpdir(), 'tribio-essai-'));
  for (const [dossier, noms] of Object.entries(CONTENU)) {
    fs.mkdirSync(path.join(racine, dossier));
    noms.forEach((nom, i) => {
      const image = /\.(jpg|png)$/.exec(nom);
      fs.writeFileSync(path.join(racine, dossier, nom), image
        ? fausseImage(dossier.length + i, image[1] === 'png') : `${dossier} ${nom} `.repeat(100 * (i + 1)));
    });
  }
  const telechargements = path.join(racine, 'Téléchargements');
  fs.copyFileSync(path.join(telechargements, 'photo.jpg'), path.join(telechargements, 'photo - Copie.jpg'));
  vieillir(path.join(telechargements, 'vieux-programme.exe'));
  fs.mkdirSync(path.join(racine, 'Bureau', 'Un dossier'));
  fs.writeFileSync(path.join(racine, 'Bureau', 'Un dossier', 'au-fond.jpg'), 'x');
  if (process.platform === 'win32') execFileSync('attrib', ['+h', path.join(racine, 'Bureau', 'cache.pdf')]);
  return racine;
}

// Dit à l'application que son Bureau, ses Images... sont ceux du faux PC.
function installerFauxPc(app) {
  const racine = creerFauxPc();
  const cles = {
    desktop: 'Bureau', downloads: 'Téléchargements', pictures: 'Images', documents: 'Documents', videos: 'Vidéos', music: 'Musique',
  };
  for (const [cle, dossier] of Object.entries(cles)) app.setPath(cle, path.join(racine, dossier));
  app.setPath('userData', path.join(racine, 'Réglages de Tribio'));
  return racine;
}

module.exports = { installerFauxPc };
