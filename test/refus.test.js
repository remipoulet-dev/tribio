const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { marquerRefuses, noterRefus, verifierRefus } = require('../src/principal/refus');

const DOSSIER = path.resolve('Bureau');
const fichier = (nom, taille = 3) => ({ dossier: DOSSIER, nom, taille, modifieLe: 1 });
const deplacement = (nom, famille) => ({ source: path.join(DOSSIER, nom), taille: 3, modifieLe: 1, regle: { famille } });
const refuses = (fichiers, refus) => marquerRefuses(fichiers, refus).filter((f) => f.estRefuse).map((f) => f.nom);

test('un fichier décoché est refusé, jusqu’à ce qu’il change', () => {
  const laisse = deplacement('a.jpg');
  const refus = noterRefus({
    refus: verifierRefus(null), laisses: [laisse], apercu: { familles: [], deplacements: [laisse] }, fichiers: [fichier('a.jpg'), fichier('b.jpg')],
  });
  assert.deepEqual(refuses([fichier('a.jpg'), fichier('b.jpg')], refus), ['a.jpg']);
  assert.deepEqual(refuses([fichier('a.jpg', 4)], refus), []);
});

test('une famille coupée ou toute décochée est refusée, pas une famille décochée en partie', () => {
  const [a, b, c, d] = [deplacement('a', 'Vacances'), deplacement('b', 'Vacances'), deplacement('c', 'Santé'), deplacement('d', 'Santé')];
  const familles = [{ id: 'Vacances', active: true }, { id: 'Santé', active: true }, { id: 'Banque', active: false }];
  const { familles: refusees } = noterRefus({
    refus: { fichiers: [], familles: ['Santé', 'Voiture'] }, laisses: [a, b, c], apercu: { familles, deplacements: [a, b, c, d] }, fichiers: [],
  });
  assert.deepEqual(refusees, ['Voiture', 'Vacances', 'Banque']);
});

test('les fichiers disparus sont oubliés, pas ceux des dossiers non lus', () => {
  const ailleurs = path.resolve('Autre', 'x.jpg');
  const { fichiers } = noterRefus({
    refus: { fichiers: [{ source: path.join(DOSSIER, 'parti.jpg') }, { source: ailleurs }], familles: [] },
    laisses: [], apercu: { familles: [], deplacements: [] }, fichiers: [fichier('a.jpg')],
  });
  assert.deepEqual(fichiers.map((f) => f.source), [ailleurs]);
});

test('décocher les fichiers en vrac d’un dossier ne refuse pas ses sous-dossiers', () => {
  const [vrac, anglais] = [deplacement('cours.pdf', 'Cours'), deplacement('anglais.pdf', 'Cours\\Anglais')];
  const familles = [{ id: 'Cours', active: true }, { id: 'Cours\\Anglais', active: true }];
  const refusees = (laisses) => noterRefus({
    refus: { fichiers: [], familles: [] }, laisses, apercu: { familles, deplacements: [vrac, anglais] }, fichiers: [],
  }).familles;
  assert.deepEqual(refusees([vrac]), []);
  assert.deepEqual(refusees([vrac, anglais]), ['Cours', 'Cours\\Anglais']);
});
