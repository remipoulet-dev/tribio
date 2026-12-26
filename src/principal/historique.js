// Le carnet de bord : chaque déplacement y est noté avant d'avoir lieu, puis confirmé après.
// Si le PC s'éteint au milieu, on retrouve donc ce qui a vraiment bougé.
//
// États d'un élément : « prevu » → « fait », puis « annulation » → « annule ».
const fs = require('node:fs');
const path = require('node:path');
const { ecrireJson } = require('./ecrire-json');

function decrire(chemin) {
  try {
    const { size, mtimeMs } = fs.statSync(chemin);
    return { taille: size, modifieLe: mtimeMs };
  } catch {
    return null;
  }
}

// Certains disques arrondissent l'heure à deux secondes près.
const memeFichier = (a, b) => a !== null && a.taille === b.taille && Math.abs(a.modifieLe - b.modifieLe) <= 2000;

// Regarde sur le disque ce qu'est devenu un élément resté en suspens.
function etatReel(element) {
  if (element.etat === 'prevu') {
    if (fs.existsSync(element.source)) return 'prevu'; // il n'a pas bougé
    if (element.type === 'corbeille') return 'fait';
    return memeFichier(decrire(element.destination), element) ? 'fait' : 'prevu';
  }
  if (element.etat === 'annulation') {
    return !fs.existsSync(element.destination) && fs.existsSync(element.retour) ? 'annule' : 'fait';
  }
  return element.etat;
}

class Historique {
  constructor(fichier) {
    this.fichier = fichier;
    this.lots = [];
    let texte;
    try {
      texte = fs.readFileSync(fichier, 'utf8');
    } catch (erreur) {
      if (erreur.code === 'ENOENT') return; // premier lancement
      throw erreur;
    }
    try {
      const { lots } = JSON.parse(texte);
      if (!Array.isArray(lots)) throw new Error('Historique abîmé');
      this.lots = lots;
    } catch {
      // On garde le fichier abîmé de côté au lieu de l'écraser.
      fs.renameSync(fichier, path.join(path.dirname(fichier), `historique-abime-${Date.now()}.json`));
    }
  }

  enregistrer() {
    ecrireJson(this.fichier, { lots: this.lots });
  }

  ajouter(lot) {
    this.lots.unshift(lot);
    try {
      this.enregistrer();
    } catch (erreur) {
      this.lots.shift();
      throw erreur; // sans trace écrite, rien ne doit bouger
    }
  }

  // Retire les éléments qui n'ont finalement pas bougé.
  terminer(lot) {
    lot.elements = lot.elements.filter((element) => element.etat !== 'laisse');
    if (lot.elements.length === 0) this.lots = this.lots.filter((l) => l !== lot);
    this.enregistrer();
  }

  // Les lots à afficher, du plus récent au plus ancien, après vérification des éléments en suspens.
  lister() {
    for (const lot of this.lots) for (const element of lot.elements) element.etat = etatReel(element);
    return this.lots
      .map((lot) => ({ ...lot, elements: lot.elements.filter((element) => element.etat !== 'prevu') }))
      .filter((lot) => lot.elements.length > 0);
  }
}

module.exports = { Historique, decrire, etatReel };
