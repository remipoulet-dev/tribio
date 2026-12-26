const { test } = require('node:test');
const assert = require('node:assert/strict');
const { nomsTrouves, reglesPretes, motPropose } = require('../src/tri/regles-pretes');
const { verifierRegles } = require('../src/tri/regles-choisies');
const { creerReglesParDefaut } = require('../src/tri/regles-par-defaut');

const fichiers = ["Capture d'écran 2026-12-01.png", 'Screenshot_12.png', 'liste-courses.txt', 'Exposé.pptx'].map((nom) => ({ nom }));

test('les règles prêtes comptent les fichiers concernés', () => {
  const pretes = reglesPretes(fichiers, creerReglesParDefaut());
  assert.deepEqual(
    Object.fromEntries(pretes.map((p) => [p.nom, p.nombre])),
    { "Captures d'écran": 2, 'Cours et devoirs': 1, 'CV et lettres de motivation': 0, 'Vacances et voyages': 0, 'Papiers de la banque': 0 },
  );
});

test('toutes les règles prêtes peuvent être activées, puis ne sont plus proposées', () => {
  let regles = { ...creerReglesParDefaut(), mots: [] };
  for (const { mots, destination } of reglesPretes([], regles)) {
    const resultat = verifierRegles({ ...regles, mots: [...regles.mots, ...mots.map((mot) => ({ mot, destination }))] });
    assert.equal(resultat.probleme, null);
    regles = resultat.regles;
  }
  assert.deepEqual(reglesPretes([], regles), []);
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
