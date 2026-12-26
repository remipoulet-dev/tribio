// Tests des règles choisies par l'utilisateur.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { verifierRegles } = require('../src/tri/regles-choisies');
const { creerReglesParDefaut } = require('../src/tri/regles-par-defaut');
const { choisirRegle } = require('../src/tri/moteur');
const { proposerFamilles } = require('../src/tri/familles');

const defaut = { ...creerReglesParDefaut(), familles: true };
const versDocuments = (sousDossier) => ({ base: 'documents', sousDossier });

test('les règles de départ sont acceptées telles quelles', () => {
  assert.deepEqual(verifierRegles(defaut), { regles: defaut, probleme: null });
  assert.deepEqual(verifierRegles(undefined).regles, defaut);
});

test('une règle correcte est nettoyée puis gardée', () => {
  const { regles, probleme } = verifierRegles({
    mots: [{ mot: ' Été ', destination: versDocuments(' Voyages/Été ') }, { mot: 'chat', destination: { base: 'images', sousDossier: '' } }],
    exceptions: { noms: [' notes.txt '], extensions: ['*.PSD', '.zip'] },
    familles: false,
  });
  assert.equal(probleme, null);
  assert.deepEqual(regles.mots, [
    { mot: 'Été', destination: versDocuments('Voyages\\Été') }, { mot: 'chat', destination: { base: 'images' } },
  ]);
  assert.deepEqual(regles.exceptions, { noms: ['notes.txt'], extensions: ['psd', 'zip'] });
  assert.equal(regles.familles, false);
});

test('les règles incorrectes sont écartées avec une raison', () => {
  const probleme = (brut) => verifierRegles(brut).probleme;
  assert.equal(probleme({ mots: [{ mot: ' - ', destination: versDocuments('A') }] }), 'mot-vide');
  assert.equal(probleme({ mots: [{ mot: 'été', destination: versDocuments('A') }, { mot: 'ETE', destination: versDocuments('B') }] }), 'mot-existe');
  for (const sousDossier of ['..', 'a?b', 'C:\\Windows', '/racine']) {
    assert.equal(probleme({ mots: [{ mot: 'x', destination: versDocuments(sousDossier) }] }), 'dossier-invalide', sousDossier);
  }
  assert.equal(probleme({ mots: [{ mot: 'x', destination: { base: 'C:\\' } }] }), 'dossier-invalide');
  assert.equal(probleme({ types: [{ nom: 'Images', destination: { base: 'ailleurs' } }] }), 'dossier-invalide');
  assert.equal(probleme({ exceptions: { noms: ['  '] } }), 'exception-vide');
  assert.equal(probleme({ exceptions: { noms: ['a.txt', 'A.TXT'] } }), 'exception-existe');
  for (const bizarre of [null, 3, [], { mots: 5, types: 'x', exceptions: 7 }, { mots: [null], types: [null], exceptions: { noms: [4] } }]) {
    assert.ok(Array.isArray(verifierRegles(bizarre).regles.mots));
  }
});

test('« ne pas bouger » un type vaut aussi pour les familles, mais un mot choisi reste prioritaire', () => {
  const { regles } = verifierRegles({ ...defaut, types: [{ nom: 'Images', destination: null }] });
  assert.deepEqual(choisirRegle('chat.jpg', regles), { laisser: 'type-bloque' });
  assert.equal(choisirRegle('facture.jpg', regles).regle.par, 'mot');
  const famille = { id: 'Vacances', mot: 'plage', destination: versDocuments('Vacances') };
  assert.deepEqual(choisirRegle('plage.jpg', regles, famille), { laisser: 'type-bloque' });
  assert.equal(choisirRegle('plage.pdf', regles, famille).regle.par, 'famille');

  const fichier = (nom) => ({ nom, dossier: 'C:\\B', taille: 1, estDossier: false, estLien: false, estCache: false, estSysteme: false });
  const familles = proposerFamilles({
    fichiers: ['hotel.jpg', 'valise.jpg'].map(fichier), regles, dossiers: { images: 'C:\\I', documents: 'C:\\D' },
  });
  assert.deepEqual(familles, []);
});
