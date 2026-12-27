// Tests de la lecture des dossiers et des réglages, sur de faux dossiers temporaires.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { lireDossiers } = require('../src/principal/lecture');
const { interpreter } = require('../src/principal/attributs-windows');
const { construireApercu } = require('../src/principal/apercu');
const { listerDossiers, raisonDeRefuser } = require('../src/principal/dossiers');
const { marquerRefuses } = require('../src/principal/refus');
const { lireReglages, ecrireReglages } = require('../src/principal/reglages');
const { creerReglesParDefaut } = require('../src/tri/regles-par-defaut');

const sousWindows = process.platform === 'win32';

function fauxDossier(t, noms = []) {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'tribio-test-'));
  t.after(() => fs.rmSync(dossier, { recursive: true }));
  noms.forEach((nom) => fs.writeFileSync(path.join(dossier, nom), 'abc'));
  return dossier;
}

const parNom = (fichiers) => Object.fromEntries(fichiers.map((f) => [f.nom, f]));

test('la lecture décrit les fichiers sans entrer dans les sous-dossiers', async (t) => {
  const dossier = fauxDossier(t, ['été & fête.jpg', 'notes.txt']);
  fs.mkdirSync(path.join(dossier, 'Sous'));
  fs.writeFileSync(path.join(dossier, 'Sous', 'au-fond.jpg'), 'abc');
  const { fichiers, erreurs, attributsManquants } = await lireDossiers([dossier]);
  const lus = parNom(fichiers);
  assert.deepEqual(Object.keys(lus).sort(), ['Sous', 'notes.txt', 'été & fête.jpg']);
  assert.equal(lus.Sous.estDossier, true);
  assert.equal(lus['été & fête.jpg'].taille, 3);
  assert.equal(lus['été & fête.jpg'].estCache, false);
  assert.deepEqual(erreurs, []);
  assert.equal(attributsManquants, false);
});

test('un dossier introuvable est signalé et les autres sont lus', async (t) => {
  const dossier = fauxDossier(t, ['a.jpg']);
  const absent = path.join(dossier, 'absent');
  const { fichiers, erreurs } = await lireDossiers([absent, dossier]);
  assert.deepEqual(erreurs, [absent]);
  assert.deepEqual(fichiers.map((f) => f.nom), ['a.jpg']);
});

test('Windows signale les fichiers cachés et système', { skip: !sousWindows }, async (t) => {
  const premier = fauxDossier(t, ['caché.jpg', 'système.jpg', 'normal.jpg']);
  const second = fauxDossier(t, ['caché.jpg']);
  execFileSync('attrib', ['+h', path.join(premier, 'caché.jpg')]);
  execFileSync('attrib', ['+s', path.join(premier, 'système.jpg')]);
  const { fichiers } = await lireDossiers([premier, second]);
  const lus = parNom(fichiers.filter((f) => f.dossier === premier));
  assert.deepEqual([lus['caché.jpg'].estCache, lus['caché.jpg'].estSysteme], [true, false]);
  assert.deepEqual([lus['système.jpg'].estCache, lus['système.jpg'].estSysteme], [false, true]);
  assert.deepEqual([lus['normal.jpg'].estCache, lus['normal.jpg'].estSysteme], [false, false]);
  assert.equal(fichiers.find((f) => f.dossier === second).estCache, false);
});

test('la réponse de Windows est bien comprise', () => {
  const lus = interpreter(['0|34|caché.jpg', '1|36|a|b.jpg', '1|4194432|nuage.jpg', 'ligne bizarre'], ['A', 'B']);
  assert.deepEqual(lus.get('A').get('caché.jpg'), { estCache: true, estSysteme: false, estEnLigne: false });
  assert.deepEqual(lus.get('B').get('a|b.jpg'), { estCache: false, estSysteme: true, estEnLigne: false });
  assert.deepEqual(lus.get('B').get('nuage.jpg'), { estCache: false, estSysteme: false, estEnLigne: true });
  assert.equal(interpreter([], ['A']).get('A').size, 0);
});

test('l’aperçu tient compte des noms déjà présents et des familles modifiées', async (t) => {
  const bureau = fauxDossier(t, ['photo.jpg', 'plage.jpg', 'hotel.jpg']);
  const images = fauxDossier(t, ['photo.jpg']);
  const { fichiers } = await lireDossiers([bureau]);
  const preparer = (choix) => {
    const apercu = construireApercu({ fichiers, regles: creerReglesParDefaut(), emplacements: { images }, choix });
    const cibles = Object.fromEntries(apercu.deplacements.map((d) => [d.nom, [d.cible.sousDossier, d.nomFinal, d.regle.par]]));
    return { familles: apercu.familles, cibles };
  };
  const { familles, cibles } = preparer({});
  assert.deepEqual(familles.map((f) => [f.id, f.nombre, f.active]), [['Vacances', 2, true]]);
  assert.deepEqual(cibles['photo.jpg'], [undefined, 'photo (1).jpg', 'type']);
  assert.deepEqual(cibles['plage.jpg'], ['Vacances', 'plage.jpg', 'famille']);

  assert.equal(preparer({ Vacances: { active: true, nom: ' Été ' } }).cibles['plage.jpg'][0], 'Été');
  assert.equal(preparer({ Vacances: { active: false } }).cibles['plage.jpg'][2], 'type');
  for (const nom of ['', '..', 'a\\b', 'a/b', 'a?']) {
    const refuse = preparer({ Vacances: { nom } });
    assert.equal(refuse.familles[0].nomRefuse, nom);
    assert.equal(refuse.cibles['plage.jpg'][0], 'Vacances');
  }
});

test('renommer ou couper un dossier tient compte de ses sous-dossiers', async (t) => {
  const bureau = fauxDossier(t, ['anglais 1.pdf', 'anglais 2.pdf', 'cours.pdf']);
  const fichiers = (await lireDossiers([bureau])).fichiers.map((f) => ({ ...f, modifieLe: undefined })); // sans date
  const documents = path.join(bureau, 'Documents');
  const ranger = (choix) => {
    const { deplacements } = construireApercu({ fichiers, regles: creerReglesParDefaut(), emplacements: { documents }, choix });
    return Object.fromEntries(deplacements.map((d) => [d.nom, d.cible.sousDossier]));
  };
  const attendu = (anglais, cours) => ({ 'anglais 1.pdf': anglais, 'anglais 2.pdf': anglais, 'cours.pdf': cours });
  assert.deepEqual(ranger({}), attendu('Cours\\Anglais', 'Cours'));
  assert.deepEqual(ranger({ Cours: { nom: 'Lycée' }, 'Cours\\Anglais': { nom: 'Langues' } }), attendu('Lycée\\Langues', 'Lycée'));
  assert.deepEqual(ranger({ 'Cours\\Anglais': { active: false } }), attendu('Cours', 'Cours'));
  assert.deepEqual(ranger({ Cours: { active: false } }), attendu(undefined, undefined));
});

test('la règle « facture » est suivie, avec des sous-dossiers en plus', () => {
  const fichiers = ['facture EDF 2025-01.pdf', 'facture EDF 2025-02.pdf', 'facture orange 2025-03.pdf', 'facture 2024-03.pdf'].map((nom) => ({
    nom, dossier: 'C:\\Faux', taille: 1, estDossier: false, estLien: false, estCache: false, estSysteme: false,
  }));
  const ranger = (choix, regles = creerReglesParDefaut()) => construireApercu({
    fichiers, regles, emplacements: { documents: 'C:\\Documents' }, choix,
  }).deplacements.map((d) => d.cible.sousDossier);
  assert.deepEqual(ranger({}), ['Factures\\2025\\EDF', 'Factures\\2025\\EDF', 'Factures\\2025', 'Factures']);
  assert.deepEqual(ranger({ 'Factures\\2025': { active: false } }), ['Factures', 'Factures', 'Factures', 'Factures']);
  // La règle passe avant « ne pas bouger les documents », comme avant.
  const regles = creerReglesParDefaut();
  regles.types.find((t) => t.nom === 'Documents').destination = null;
  assert.equal(ranger({}, regles)[0], 'Factures\\2025\\EDF');
});

test('une règle préparée depuis un dossier daté ne garde pas la date', () => {
  const dossier = 'C:\\Faux';
  const fichiers = [2023, 2024].flatMap((annee) => [1, 2, 3, 4].map((jour) => ({
    nom: `anglais 0${jour}.10.${annee}.pdf`, dossier, taille: 1, estDossier: false, estLien: false, estCache: false, estSysteme: false,
  })));
  const preparer = (choix) => construireApercu({ fichiers, regles: creerReglesParDefaut(), emplacements: { documents: 'C:\\Documents' }, choix }).deplacements[0];
  const { cible, motPropose, dossierPropose } = preparer({});
  assert.deepEqual([cible.sousDossier, motPropose, dossierPropose], ['Cours\\2023-2024\\Anglais', 'anglais', 'Cours\\Anglais']);
  assert.equal(preparer({ 'Cours\\2023-2024\\Anglais': { active: false } }).cible.sousDossier, 'Cours\\2023-2024');
  assert.equal(preparer({ 'Cours\\2023-2024': { active: false } }).cible.sousDossier, 'Cours');
});

test('après la mise à jour, ce que la 0.10.0 avait caché à tort est de nouveau proposé', async (t) => {
  const bureau = fauxDossier(t, ['plage.jpg', 'hotel.jpg', 'chat.jpg']);
  const { fichiers } = await lireDossiers([bureau]);
  // Les réglages tels que la 0.10.0 les laissait après « tout décocher sauf un dossier ».
  const reglages = path.join(fauxDossier(t), 'reglages.json');
  fs.writeFileSync(reglages, JSON.stringify({
    mode: 'perso', guide: 'vu', refus: { fichiers: fichiers.map((f) => ({ source: path.join(bureau, f.nom), taille: f.taille, modifieLe: f.modifieLe })), familles: ['Vacances'] },
  }));
  const { refus, mode, regles } = lireReglages(reglages);
  const apercu = construireApercu({
    fichiers: marquerRefuses(fichiers, refus), regles, emplacements: { images: path.join(bureau, 'Images') }, famillesRefusees: refus.familles,
  });
  assert.equal(mode, 'perso');
  assert.deepEqual([apercu.deplacements.length, apercu.familles[0].active], [3, true]);
});

test('si la destination est illisible, le fichier reste en place', async (t) => {
  const bureau = fauxDossier(t, ['photo.jpg', 'pas-un-dossier']);
  const { fichiers } = await lireDossiers([bureau]);
  const { deplacements, laisses } = construireApercu({
    fichiers, regles: creerReglesParDefaut(), emplacements: { images: path.join(bureau, 'pas-un-dossier') },
  });
  assert.deepEqual(deplacements, []);
  assert.equal(laisses.find((f) => f.nom === 'photo.jpg').raison, 'destination-illisible');
});

test('les réglages sont retenus, et un fichier abîmé ne bloque rien', (t) => {
  const fichier = path.join(fauxDossier(t), 'profil', 'reglages.json');
  const regles = { ...creerReglesParDefaut(), familles: true };
  const depart = { mode: 'auto', couleur: 'vert', theme: 'sombre', images: 'regarder', guide: 'a-voir', dossiers: { bureau: true, telechargements: true }, ajoutes: [], regles, refus: { sorte: 'voulus', fichiers: [], familles: [] } };
  assert.deepEqual(lireReglages(fichier), depart);
  const nouveaux = { mode: 'perso', couleur: 'bleu', theme: 'clair', images: 'ignorer', guide: 'vu', dossiers: { bureau: false, telechargements: true }, ajoutes: [{ chemin: os.tmpdir(), actif: false }], regles: { ...regles, mots: [], familles: false }, refus: { sorte: 'voulus', fichiers: [{ source: 'C:\\a.jpg', taille: 1, modifieLe: 2 }], familles: ['Vacances'] } };
  ecrireReglages(fichier, nouveaux);
  assert.deepEqual(lireReglages(fichier), nouveaux);
  for (const abime of ['{"doss', 'null', '{"couleur":"rose"}', '{"ajoutes":[null,{"chemin":"relatif"}]}']) {
    fs.writeFileSync(fichier, abime);
    assert.deepEqual(lireReglages(fichier), depart);
  }
});

test('un dossier inconnu de Windows n’est pas proposé', () => {
  const reglages = { dossiers: { bureau: true, telechargements: true }, ajoutes: [] };
  assert.deepEqual(listerDossiers(reglages, { bureau: 'C:\\B' }).map((d) => d.id), ['bureau']);
});

test('les disques entiers et les dossiers de Windows sont refusés', { skip: !sousWindows }, () => {
  const env = { SystemRoot: 'C:\\Windows', ProgramFiles: 'C:\\Program Files', APPDATA: 'C:\\Users\\a\\AppData\\Roaming' };
  const refuser = (chemin) => raisonDeRefuser(chemin, [{ chemin: 'D:\\Photos' }], env);
  assert.equal(refuser('D:\\'), 'disque-entier');
  assert.equal(refuser('c:\\windows\\System32'), 'dossier-systeme');
  assert.equal(refuser('C:\\Program Files'), 'dossier-systeme');
  assert.equal(refuser('d:\\photos'), 'deja-present');
  assert.equal(refuser('C:\\Windows perso'), null);
  assert.equal(refuser('D:\\Photos\\2026'), null);
});
