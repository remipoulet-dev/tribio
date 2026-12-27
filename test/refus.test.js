const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { marquerRefuses, proposerFamille, refuserFichiers, verifierRefus } = require('../src/principal/refus');

const DOSSIER = path.resolve('Bureau');
const fichier = (nom, taille = 3) => ({ dossier: DOSSIER, nom, taille, modifieLe: 1 });
const deplacement = (nom) => ({ source: path.join(DOSSIER, nom), taille: 3, modifieLe: 1 });
const refuses = (fichiers, refus) => marquerRefuses(fichiers, refus).filter((f) => f.estRefuse).map((f) => f.nom);

test('un fichier refusé n’est plus proposé, jusqu’à ce qu’il change', () => {
  const lus = [fichier('a.jpg'), fichier('b.jpg')];
  const refus = refuserFichiers(verifierRefus(null), [deplacement('a.jpg')], lus);
  assert.deepEqual(refuses(lus, refus), ['a.jpg']);
  assert.deepEqual(refuses([fichier('a.jpg', 4)], refus), []);
  assert.equal(refuserFichiers(refus, [deplacement('a.jpg')], lus).fichiers.length, 1);
});

test('un dossier refusé peut être proposé à nouveau', () => {
  const refus = proposerFamille(proposerFamille(verifierRefus(null), 'Vacances', false), 'Santé', false);
  assert.deepEqual(refus.familles, ['Vacances', 'Santé']);
  assert.deepEqual(proposerFamille(refus, 'Vacances', true).familles, ['Santé']);
});

test('les fichiers disparus sont oubliés, pas ceux des dossiers non lus', () => {
  const ailleurs = path.resolve('Autre', 'x.jpg');
  const refus = { ...verifierRefus(null), fichiers: [{ source: path.join(DOSSIER, 'parti.jpg') }, { source: ailleurs }] };
  assert.deepEqual(refuserFichiers(refus, [], [fichier('a.jpg')]).fichiers.map((f) => f.source), [ailleurs]);
});

test('les refus des anciennes versions, notés en décochant, sont oubliés', () => {
  const ancien = { fichiers: [deplacement('a.jpg')], familles: ['Vacances'] };
  assert.deepEqual(verifierRefus(ancien), { sorte: 'voulus', fichiers: [], familles: [] });
  assert.deepEqual(verifierRefus({ sorte: 'voulus', ...ancien }), { sorte: 'voulus', ...ancien });
});
