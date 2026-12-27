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
    'attestation-domicile.pdf', 'demande_pieces_justificatives.pdf', 'IMG_0412.png', 'IMG_0413.png',
  ],
  Images: ['photo.jpg'],
  Documents: [],
  'Vidéos': [],
  Musique: [],
};

// De vraies petites images, toutes différentes : des taches de lumière floues, où il n'y a rien à reconnaître.
function fausseImage(numero, png) {
  const cote = 240;
  const pixels = Buffer.alloc(cote * cote * 4, 255);
  const taches = [0, 1, 2, 3].map((i) => ({
    x: (numero * 53 + i * 97) % cote, y: (numero * 31 + i * 71) % cote, couleur: [(numero * 47 + i * 90) % 256, (numero * 29 + i * 130) % 256, (numero * 83 + i * 60) % 256],
  }));
  for (let i = 0; i < cote * cote; i += 1) {
    const poids = taches.map(({ x, y }) => Math.exp(-(((i % cote) - x) ** 2 + (Math.floor(i / cote) - y) ** 2) / 6000) + 0.001);
    const total = poids.reduce((a, b) => a + b);
    pixels.set([0, 1, 2].map((c) => taches.reduce((somme, { couleur }, t) => somme + couleur[c] * poids[t], 0) / total), i * 4);
  }
  const image = nativeImage.createFromBitmap(pixels, { width: cote, height: cote });
  return png ? image.toPNG() : image.toJPEG(80);
}

// Une fausse conversation sur un téléphone : son nom ne dit rien, mais Tribio doit voir que c'est une capture d'écran.
function fausseConversation(numero) {
  const largeur = 240;
  const hauteur = 420;
  const pixels = Buffer.alloc(largeur * hauteur * 4, 255);
  const remplir = (x, y, l, h, couleur) => {
    for (let j = y; j < y + h; j += 1) for (let i = x; i < x + l; i += 1) pixels.set(couleur, (j * largeur + i) * 4);
  };
  const [bleu, blanc, gris, vert, encre] = [[150, 90, 20], [255, 255, 255], [235, 235, 235], [200, 248, 220], [70, 70, 70]];
  remplir(0, 0, largeur, 44, bleu);
  remplir(12, 14, 16, 16, blanc);
  remplir(40, 14, 90, 7, blanc);
  let y = 58;
  for (let bulle = 0; bulle < 6; bulle += 1) {
    const envoyee = (bulle + numero) % 2 === 1;
    const l = 110 + ((bulle * 37 + numero * 23) % 70);
    const h = 34 + ((bulle * 13 + numero) % 3) * 10;
    const x = envoyee ? largeur - l - 10 : 10;
    remplir(x, y, l, h, envoyee ? vert : gris);
    for (let ligne = y + 8; ligne < y + h - 6; ligne += 10) {
      for (let mot = x + 8; mot < x + l - 24; mot += 18) remplir(mot, ligne, 8 + ((mot + ligne) % 3) * 3, 4, encre);
    }
    y += h + 10;
  }
  remplir(0, hauteur - 40, largeur, 40, gris);
  remplir(12, hauteur - 30, largeur - 60, 20, blanc);
  remplir(largeur - 38, hauteur - 32, 24, 24, bleu);
  return nativeImage.createFromBitmap(pixels, { width: largeur, height: hauteur }).toPNG();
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
      let contenu = `${dossier} ${nom} `.repeat(100 * (i + 1));
      if (nom.startsWith('IMG_')) contenu = fausseConversation(i);
      else if (image) contenu = fausseImage(dossier.length + i, image[1] === 'png');
      fs.writeFileSync(path.join(racine, dossier, nom), contenu);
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
