// Tests des dates lues dans les noms de fichiers, avec des noms inventés.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { daterFichiers, anneeScolaire } = require('../src/tri/dates');

const le = (annee, mois, jour) => new Date(annee, mois - 1, jour, 10).getTime();
const MAINTENANT = le(2026, 12, 26);
const lisible = (d) => d && [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-');
const dater = (nom, modifieLe) => {
  const f = { nom, modifieLe };
  return lisible(daterFichiers([f], MAINTENANT).get(f).date);
};

test('la date écrite dans le nom passe avant celle du fichier', () => {
  const cas = {
    'Anglais 16.11.2024.docx': '2024-11-16', 'demande_V1_20241105.PDF': '2024-11-5', 'scan_08-03-2025-101500.pdf': '2025-3-8',
    '2024-03-05 notes.txt': '2024-3-5', 'devoir 16.11.24.docx': '2024-11-16', 'IMG_20230714_120000.jpg': '2023-7-14',
    'IMG-20230714-WA0001.jpg': '2023-7-14', 'réunion 21 Avril 2025.docx': '2025-4-21', 'avril 2025.pdf': '2025-4-1',
    'paie 2024-11.pdf': '2024-11-1', 'paie_03-2025.pdf': '2025-3-1',
    'planning 2023-2024.pdf': '2023-11-1',
  };
  for (const [nom, attendu] of Object.entries(cas)) assert.equal(dater(nom, le(2026, 5, 1)), attendu, nom);
});

test('la date de la prise de vue passe avant celle du fichier, mais après le nom', () => {
  const photo = (nom, priseLe) => {
    const f = { nom, modifieLe: le(2026, 5, 1), vue: { priseLe } };
    const { date, sure } = daterFichiers([f], MAINTENANT).get(f);
    return [lisible(date), sure];
  };
  assert.deepEqual(photo('DSC_12.jpg', '2024-08-15'), ['2024-8-15', true]);
  assert.deepEqual(photo('IMG_20230714_120000.jpg', '2024-08-15'), ['2023-7-14', true]);
  assert.deepEqual(photo('DSC_12.jpg', '2024-02-31'), ['2026-5-1', false]);
  assert.deepEqual(photo('DSC_12.jpg', null), ['2026-5-1', false]);
});

test('sans année dans le nom, elle est déduite de la date du fichier', () => {
  assert.equal(dater('devoir 21 Avril.docx', le(2025, 4, 24)), '2025-4-21');
  assert.equal(dater('devoir 14.11.docx', le(2025, 1, 10)), '2024-11-14');
  assert.equal(dater('devoir pour le 12.01.docx', le(2024, 12, 20)), '2025-1-12');
  assert.equal(dater('devoir 14.11.docx'), null);
});

test('un nombre qui n’est pas une date est ignoré', () => {
  for (const nom of ['845120067311.pdf', 'version 1.2.3.pdf', 'photo 99.99.2024.jpg', '31.02.2025.pdf', 'facture 20991231.pdf', 'plan 1.2.pdf', 'mars.pdf']) {
    assert.equal(dater(nom, le(2026, 5, 1)), '2026-5-1', nom);
  }
});

test('des fichiers copiés tous le même jour n’ont pas de date fiable', () => {
  const copies = Array.from({ length: 12 }, (_, i) => ({ nom: `doc ${i}.pdf`, modifieLe: le(2026, 5, 1) }));
  const autre = { nom: 'autre.pdf', modifieLe: le(2025, 5, 1) };
  const dates = daterFichiers([...copies, autre], MAINTENANT);
  assert.equal(dates.get(copies[0]).date, null);
  assert.equal(lisible(dates.get(autre).date), '2025-5-1');
});

test('une année scolaire va d’août à juillet', () => {
  assert.equal(anneeScolaire(new Date(2024, 8, 1)), '2024-2025');
  assert.equal(anneeScolaire(new Date(2025, 5, 30)), '2024-2025');
});

test('une année seule suffit pour un dossier par année', () => {
  const annee = (nom) => { const f = { nom }; const { annee: a, anneeSure } = daterFichiers([f], MAINTENANT).get(f); return anneeSure ? a : null; };
  assert.deepEqual(['hôtel 2025.pdf', 'hôtel 2045.pdf', '2024 et 2025.pdf', 'ref 120256.pdf', 'hôtel.pdf'].map(annee), [2025, null, null, null, null]);
});
