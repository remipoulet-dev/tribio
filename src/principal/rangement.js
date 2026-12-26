// Range pour de vrai ce que l'utilisateur a validé dans l'aperçu, et sait revenir en arrière.
const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { nomLibre } = require('../tri/noms');
const { deplacerFichiers } = require('./deplacer');
const { decrire, etatReel } = require('./historique');

// Renvoie true si le dossier existe ou vient d'être créé.
function preparerDossier(dossier) {
  try {
    fs.mkdirSync(dossier, { recursive: true });
    return true;
  } catch {
    return false;
  }
}

// Déplace les éléments et note le résultat de chacun.
// « suivant » est l'état en cas de succès, « precedent » en cas d'échec.
async function deplacerElements(elements, chemins, { suivant, precedent }) {
  const refus = [];
  const possibles = elements.filter((element) => {
    if (preparerDossier(path.dirname(chemins(element).destination))) return true;
    element.etat = precedent;
    refus.push({ nom: element.nom, raison: 'destination-illisible' });
    return false;
  });
  const reponses = await deplacerFichiers(possibles.map(chemins));
  possibles.forEach((element, i) => {
    if (reponses[i] === 'fait') {
      element.etat = suivant;
    } else if (reponses[i] === undefined) {
      // Windows n'a pas répondu : on regarde nous-mêmes où est le fichier.
      element.etat = etatReel(element);
      if (element.etat !== suivant) refus.push({ nom: element.nom, raison: 'echec' });
    } else {
      element.etat = precedent;
      refus.push({ nom: element.nom, raison: reponses[i] });
    }
  });
  return refus;
}

/**
 * deplacements, suppressions : ce que l'utilisateur a coché dans le dernier aperçu,
 *   [{ nom, source, destination, taille, modifieLe }] (sans destination pour les suppressions)
 * mettreALaCorbeille : fonction qui envoie un chemin à la Corbeille, ou échoue sans rien effacer
 * Renvoie { ranges, jetes, refus: [{ nom, raison }] }.
 */
async function ranger({ deplacements, suppressions, historique, mettreALaCorbeille }) {
  const refus = [];
  const elements = [];
  const noter = (type) => (fichier) => {
    const actuel = decrire(fichier.source);
    if (actuel === null) {
      refus.push({ nom: fichier.nom, raison: 'disparu' });
    } else if (actuel.taille !== fichier.taille || actuel.modifieLe !== fichier.modifieLe) {
      refus.push({ nom: fichier.nom, raison: 'modifie' });
    } else {
      const { nom, source, destination, taille, modifieLe } = fichier;
      elements.push({ id: randomUUID(), type, nom, source, destination, taille, modifieLe, etat: 'prevu' });
    }
  };
  deplacements.forEach(noter('deplacement'));
  suppressions.forEach(noter('corbeille'));
  if (elements.length === 0) return { ranges: 0, jetes: 0, refus };

  const lot = { id: randomUUID(), date: new Date().toISOString(), elements };
  historique.ajouter(lot);

  const aDeplacer = elements.filter((e) => e.type === 'deplacement');
  refus.push(...await deplacerElements(aDeplacer, (e) => e, { suivant: 'fait', precedent: 'laisse' }));

  for (const element of elements.filter((e) => e.type === 'corbeille')) {
    try {
      await mettreALaCorbeille(element.source);
    } catch { /* on vérifie juste après si le fichier est encore là */ }
    if (fs.existsSync(element.source)) {
      element.etat = 'laisse';
      refus.push({ nom: element.nom, raison: 'corbeille-impossible' });
    } else {
      element.etat = 'fait';
    }
  }

  const compter = (type) => elements.filter((e) => e.type === type && e.etat === 'fait').length;
  const bilan = { lot: lot.id, ranges: compter('deplacement'), jetes: compter('corbeille'), refus };
  historique.terminer(lot);
  return bilan;
}

// Remet des fichiers là où ils étaient. Sans « idElement », tout le lot revient.
async function annuler({ historique, idLot, idElement }) {
  const lot = historique.lots.find((l) => l.id === idLot);
  const elements = (lot?.elements ?? []).filter((e) => (
    e.type === 'deplacement' && e.etat === 'fait' && (idElement === undefined || e.id === idElement)
  ));

  const nomsPris = new Map();
  for (const element of elements) {
    const dossier = path.dirname(element.source);
    if (!nomsPris.has(dossier)) {
      let noms = [];
      try { noms = fs.readdirSync(dossier); } catch { /* il sera recréé si possible */ }
      nomsPris.set(dossier, new Set(noms.map((nom) => nom.toLowerCase())));
    }
    const pris = nomsPris.get(dossier);
    const nom = nomLibre(path.basename(element.source), pris);
    pris.add(nom.toLowerCase());
    element.retour = path.join(dossier, nom);
    element.etat = 'annulation';
  }
  if (elements.length === 0) return { remis: 0, refus: [] };
  try {
    historique.enregistrer();
  } catch (erreur) {
    elements.forEach((element) => { element.etat = 'fait'; });
    throw erreur;
  }

  const refus = await deplacerElements(
    elements,
    (e) => ({ source: e.destination, destination: e.retour }),
    { suivant: 'annule', precedent: 'fait' },
  );
  historique.enregistrer();
  return { remis: elements.filter((e) => e.etat === 'annule').length, refus };
}

module.exports = { ranger, annuler };
