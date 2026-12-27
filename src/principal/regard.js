// Regarde les images pour savoir ce qu'elles montrent. Tout se passe sur le PC, et les images sont seulement lues.
const { nativeImage, utilityProcess } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { choisirSorte } = require('../tri/images');
const { ecrireJson } = require('./ecrire-json');
const { lireInfosPhoto } = require('./infos-photo');

const COTE = 224; // taille des images attendues par le modèle
const PETIT_FICHIER = 1024 * 1024;
const TEXTES = path.join(__dirname, '..', '..', 'modele', 'textes.json');
const VERSION = 1; // à augmenter si le modèle ou les thèmes changent : les images seront regardées à nouveau
const ECHECS_MAXIMUM = 3; // de suite : le modèle ne marche pas sur ce PC

// Moyenne et écart des couleurs rouge, vert et bleu dans les images qui ont servi à créer le modèle.
const MOYENNES = [0.48145466, 0.4578275, 0.40821073];
const ECARTS = [0.26862954, 0.26130258, 0.27577711];

// Le carré du milieu de l'image, sous la forme attendue par le modèle. Ce qui est transparent devient blanc.
function enPixels(image) {
  const { width, height } = image.getSize();
  const echelle = COTE / Math.min(width, height);
  const reduite = image.resize({ width: Math.max(COTE, Math.round(width * echelle)), height: Math.max(COTE, Math.round(height * echelle)), quality: 'best' });
  const taille = reduite.getSize();
  const carre = reduite.crop({ x: Math.floor((taille.width - COTE) / 2), y: Math.floor((taille.height - COTE) / 2), width: COTE, height: COTE });
  const octets = carre.toBitmap(); // bleu, vert, rouge, opacité
  const pixels = new Float32Array(3 * COTE * COTE);
  for (let i = 0; i < COTE * COTE; i += 1) {
    const vide = 255 - octets[i * 4 + 3];
    for (let couleur = 0; couleur < 3; couleur += 1) {
      pixels[couleur * COTE * COTE + i] = ((octets[i * 4 + 2 - couleur] + vide) / 255 - MOYENNES[couleur]) / ECARTS[couleur];
    }
  }
  return pixels;
}

// Les petits fichiers sont lus en entier. Pour les grandes photos, la miniature de Windows va bien plus vite,
// mais elle est parfois agrandie depuis une toute petite : dans ce cas, on lit aussi la photo.
async function ouvrirImage({ chemin, taille }) {
  const entiere = () => nativeImage.createFromPath(chemin); // JPEG et PNG seulement
  const miniature = () => (process.platform === 'linux' ? nativeImage.createEmpty() // pas de miniatures ici, pour les essais
    : nativeImage.createThumbnailFromPath(chemin, { width: COTE * 2, height: COTE * 2 }).catch(() => nativeImage.createEmpty()));
  const assezGrande = (image) => Math.min(...Object.values(image.getSize())) >= COTE;

  let reserve = null;
  for (const lire of taille <= PETIT_FICHIER ? [entiere, miniature] : [miniature, entiere]) {
    const image = await lire();
    if (assezGrande(image)) return image;
    if (!image.isEmpty()) reserve ??= image;
  }
  if (!reserve) throw new Error('Image illisible');
  return reserve;
}

// Démarre oeil.js. « regarder » lui confie une image et renvoie sa réponse.
function ouvrirOeil() {
  const programme = utilityProcess.fork(path.join(__dirname, 'oeil.js'), [], { serviceName: 'Tribio images' });
  const attentes = new Map();
  let suivant = 0;
  let ferme = false;
  programme.on('message', ({ numero, vecteur, erreur }) => {
    const { resoudre, rejeter } = attentes.get(numero);
    attentes.delete(numero);
    if (erreur) rejeter(new Error(erreur));
    else resoudre(vecteur);
  });
  programme.on('exit', () => {
    ferme = true;
    attentes.forEach(({ rejeter }) => rejeter(new Error('Le modèle s’est arrêté')));
  });
  return {
    regarder: (pixels) => new Promise((resoudre, rejeter) => {
      if (ferme) { rejeter(new Error('Le modèle s’est arrêté')); return; }
      attentes.set(suivant, { resoudre, rejeter });
      programme.postMessage({ numero: suivant, pixels });
      suivant += 1;
    }),
    fermer: () => programme.kill(),
  };
}

function lireTextes() {
  return JSON.parse(fs.readFileSync(TEXTES, 'utf8')).map(({ sorte, vecteur }) => {
    const octets = Uint8Array.from(Buffer.from(vecteur, 'base64'));
    return { sorte, vecteur: new Float32Array(octets.buffer) };
  });
}

class Regard {
  // memoire : fichier où retenir ce qui a été vu, pour ne pas regarder deux fois la même image.
  constructor(memoire, surAvancee) {
    this.memoire = memoire;
    this.surAvancee = surAvancee;
    this.tour = 0;
    this.travail = null;
    this.etat = { enCours: false, faites: 0, total: 0, panne: false };
    this.vues = new Map();
    try {
      const { version, vues } = JSON.parse(fs.readFileSync(memoire, 'utf8'));
      if (version === VERSION) this.vues = new Map(Object.entries(vues));
    } catch {
      // Rien de retenu, ou un fichier abîmé : on regardera à nouveau.
    }
  }

  static cle = (f) => `${path.join(f.dossier, f.nom)}|${f.taille}|${f.modifieLe}`;

  // Renvoie { sorte, appareil, priseLe }, ou undefined si l'image n'a pas encore été regardée.
  vue(fichier) {
    return this.vues.get(Regard.cle(fichier));
  }

  avancer(changement) {
    Object.assign(this.etat, changement);
    this.surAvancee({ ...this.etat });
  }

  retenir() {
    ecrireJson(this.memoire, { version: VERSION, vues: Object.fromEntries(this.vues) });
  }

  // Une fois la promesse tenue, plus aucune image n'est ouverte : elles peuvent être déplacées.
  async arreter() {
    this.tour += 1;
    this.oeil?.fermer();
    await this.travail;
  }

  // Regarde les images encore inconnues, l'une après l'autre. Une nouvelle demande remplace la précédente.
  async regarder(images) {
    await this.arreter();
    const { tour } = this;
    this.travail = this.toutRegarder(images, tour).catch(() => this.avancer({ enCours: false, panne: true }));
  }

  async toutRegarder(images, tour) {
    const cles = new Set(images.map(Regard.cle));
    this.vues = new Map([...this.vues].filter(([cle]) => cles.has(cle)));
    const nouvelles = images.filter((f) => !this.vue(f));
    if (nouvelles.length === 0) { this.avancer({ enCours: false, faites: 0, total: 0, panne: false }); return; }

    this.avancer({ enCours: true, faites: 0, total: nouvelles.length, panne: false });
    const textes = lireTextes();
    const oeil = ouvrirOeil();
    this.oeil = oeil;
    let echecs = 0;
    try {
      for (const fichier of nouvelles) {
        const vue = await this.regarderUne(fichier, oeil, textes);
        if (this.tour !== tour) break;
        if (vue) this.vues.set(Regard.cle(fichier), vue);
        echecs = vue ? 0 : echecs + 1;
        if (echecs === ECHECS_MAXIMUM) break;
        this.avancer({ faites: this.etat.faites + 1 });
      }
    } finally {
      oeil.fermer();
      this.oeil = null;
    }
    this.retenir();
    this.avancer({ enCours: false, panne: echecs === ECHECS_MAXIMUM });
  }

  // Renvoie null si le modèle n'a pas répondu : l'image sera regardée une prochaine fois.
  async regarderUne(fichier, oeil, textes) {
    const chemin = path.join(fichier.dossier, fichier.nom);
    const vue = { sorte: null, appareil: false, priseLe: null };
    let pixels;
    try {
      Object.assign(vue, await lireInfosPhoto(chemin));
      pixels = enPixels(await ouvrirImage({ chemin, taille: fichier.taille }));
    } catch {
      return vue; // abîmée, ouverte ailleurs ou d'un format inconnu : on garde ce qu'on a pu lire
    }
    try {
      return { ...vue, sorte: choisirSorte(await oeil.regarder(pixels), textes) };
    } catch {
      return null;
    }
  }
}

module.exports = { Regard };
