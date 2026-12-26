// Tests des suggestions de fichiers à supprimer.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fichiersProposables, proposerSuppressions } = require('../src/tri/suppressions');
const { chercherCopies } = require('../src/principal/copies');
const { creerReglesParDefaut } = require('../src/tri/regles-par-defaut');

const JOUR = 24 * 60 * 60 * 1000;
const MAINTENANT = 1000 * JOUR;
const Mo = 1024 * 1024;

const fichier = (nom, { age = 0, creeIlYA = age, ...details } = {}) => ({
  nom, dossier: 'C:\\Faux', taille: 100, estDossier: false, estLien: false, estCache: false, estSysteme: false, estEnLigne: false,
  modifieLe: MAINTENANT - age * JOUR, creeLe: MAINTENANT - creeIlYA * JOUR, ...details,
});

function proposer(fichiers, { groupesDeCopies = [], regles = creerReglesParDefaut() } = {}) {
  const proposables = fichiersProposables(fichiers, regles);
  return proposerSuppressions({ proposables, groupesDeCopies, maintenant: MAINTENANT })
    .map(({ fichier: f, ...reste }) => ({ nom: f.nom, ...reste }));
}

test('un vieil installateur et un gros fichier oublié sont suggérés', () => {
  assert.deepEqual(proposer([
    fichier('vieux.exe', { age: 240 }), fichier('recent.exe', { age: 10 }), fichier('vieux.pdf', { age: 900 }),
    fichier('film.mkv', { age: 800, taille: 900 * Mo }), fichier('film-recent.mkv', { age: 30, taille: 900 * Mo }),
  ]), [{ nom: 'vieux.exe', raison: 'installateur', jours: 240 }, { nom: 'film.mkv', raison: 'gros', jours: 800 }]);
});

test('un vieux programme arrivé récemment sur le PC n’est pas suggéré', () => {
  assert.deepEqual(proposer([fichier('outil.exe', { age: 900, creeIlYA: 2 })]), []);
});

test('les fichiers protégés et les exceptions ne sont jamais suggérés', () => {
  const regles = creerReglesParDefaut();
  regles.exceptions.noms = ['garder.exe'];
  assert.deepEqual(proposer([
    fichier('garder.exe', { age: 500 }), fichier('cache.exe', { age: 500, estCache: true }), fichier('flou.exe', { age: 500, estCache: undefined }),
  ], { regles }), []);
});

test('parmi des copies, l’original est gardé', () => {
  const groupe = [fichier('photo (1).jpg', { age: 9 }), fichier('photo - Copie.jpg', { age: 8 }), fichier('photo.jpg', { age: 1 })];
  assert.deepEqual(proposer(groupe, { groupesDeCopies: [groupe] }), [
    { nom: 'photo (1).jpg', raison: 'copie', original: 'photo.jpg' },
    { nom: 'photo - Copie.jpg', raison: 'copie', original: 'photo.jpg' },
  ]);
});

test('seuls les contenus vraiment identiques sont des copies', async (t) => {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'tribio-copies-'));
  t.after(() => fs.rmSync(dossier, { recursive: true }));
  const long = 'x'.repeat(100000);
  const contenus = {
    'a.jpg': 'abc', 'a2.jpg': 'abc', 'b.jpg': 'abd', 'vide1.txt': '', 'vide2.txt': '',
    'long1.pdf': `${long}1`, 'long2.pdf': `${long}2`, 'long3.pdf': `${long}1`, 'nuage.jpg': 'abc',
  };
  const fichiers = Object.entries(contenus).map(([nom, texte]) => {
    fs.writeFileSync(path.join(dossier, nom), texte);
    return fichier(nom, { dossier, taille: texte.length, estEnLigne: nom === 'nuage.jpg' });
  });
  const copies = await chercherCopies(fichiers);
  assert.deepEqual(copies.map((groupe) => groupe.map((f) => f.nom)), [['a.jpg', 'a2.jpg'], ['long1.pdf', 'long3.pdf']]);
});
