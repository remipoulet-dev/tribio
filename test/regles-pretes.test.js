const { test } = require('node:test');
const assert = require('node:assert/strict');
const { nomsTrouves, listerRegles, motPropose } = require('../src/tri/regles-pretes');
const { verifierRegles } = require('../src/tri/regles-choisies');
const { creerReglesParDefaut } = require('../src/tri/regles-par-defaut');

const fichiers = ["Capture d'écran 2026-12-01.png", 'Screenshot_12.png', 'liste-courses.txt', 'Exposé.pptx'].map((nom) => ({ nom }));

const parNom = (liste) => Object.fromEntries(liste.map((r) => [r.nom, r]));

test('chaque règle montre un vrai fichier concerné, sinon un exemple', () => {
  const regles = parNom(listerRegles(fichiers, creerReglesParDefaut()));
  assert.deepEqual([regles.Factures.active, regles.Factures.nombre, regles.Factures.exemple], [true, 0, 'facture-edf.pdf']);
  const captures = regles["Captures d'écran"];
  assert.deepEqual([captures.active, captures.nombre, captures.exemple], [false, 2, "Capture d'écran 2026-12-01.png"]);
});

test('toutes les règles prêtes peuvent être activées, avec leur propre exemple', () => {
  let regles = { ...creerReglesParDefaut(), mots: [] };
  for (const { mots, destination } of listerRegles([], regles)) {
    const resultat = verifierRegles({ ...regles, mots: [...regles.mots, ...mots.map((mot) => ({ mot, destination }))] });
    assert.equal(resultat.probleme, null);
    regles = resultat.regles;
  }
  for (const regle of listerRegles([], regles)) {
    assert.deepEqual([regle.prete, regle.active], [true, true]);
    assert.equal(nomsTrouves([{ nom: regle.exemple }], regle.mots).length, 1, regle.nom);
  }
});

test('les mots de l’utilisateur restent à lui, même vers un dossier d’une règle prête', () => {
  const ailleurs = { base: 'images', sousDossier: 'Reçus' };
  const factures = { base: 'documents', sousDossier: 'Factures' };
  const mots = [{ mot: 'devis', destination: factures }, { mot: 'Reçus', destination: ailleurs }, { mot: 'facture', destination: ailleurs }];
  const regles = listerRegles([], { ...creerReglesParDefaut(), mots });
  assert.deepEqual(regles.filter((r) => !r.prete).map((r) => r.mots), [['devis'], ['Reçus', 'facture']]);
  // « facture » est déjà pris : la règle prête n'ajoute que le mot libre.
  assert.deepEqual(parNom(regles).Factures.mots, ['reçu']);
});

test('un mot est proposé d’après le nom du fichier', () => {
  assert.equal(motPropose('IMG_mariage_12.jpg'), 'mariage');
  assert.equal(motPropose('2026-Été-plage.jpg'), 'Été');
  assert.equal(motPropose('IMG_1234.jpg'), '');
});

test('un fichier qui contient deux des mots ne compte qu’une fois', () => {
  assert.deepEqual(nomsTrouves(fichiers, ['capture', 'écran']), ["Capture d'écran 2026-12-01.png"]);
  assert.deepEqual(nomsTrouves(fichiers, ['']), []);
});
