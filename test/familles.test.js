// Tests des propositions de dossiers par famille, avec des fichiers inventés.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { proposerFamilles } = require('../src/tri/familles');
const { preparerRangement } = require('../src/tri/moteur');
const { creerReglesParDefaut } = require('../src/tri/regles-par-defaut');

const DOSSIERS = {
  images: 'C:\\Faux\\Images',
  documents: 'C:\\Faux\\Documents',
  videos: 'C:\\Faux\\Vidéos',
  musique: 'C:\\Faux\\Musique',
  telechargements: 'C:\\Faux\\Téléchargements',
};

const fichier = (nom, details = {}) => ({
  nom, dossier: 'C:\\Faux\\Bureau', taille: 100,
  estDossier: false, estLien: false, estCache: false, estSysteme: false, ...details,
});

function proposer(noms, regles = creerReglesParDefaut()) {
  const fichiers = noms.map((n) => (typeof n === 'string' ? fichier(n) : n));
  return proposerFamilles({ fichiers, regles, dossiers: DOSSIERS });
}

const resume = (propositions) => propositions.map((p) => [p.nom, p.regles[0].destination.base, p.fichiers.length]);

test('des fichiers qui partagent un mot forment une famille', () => {
  const propositions = proposer(['chorale-concert.jpg', 'Chorale 2026.png', 'notre_chorale.jpg', 'chat.jpg']);
  assert.deepEqual(resume(propositions), [['Chorale', 'images', 3]]);
});

test('il faut au moins trois fichiers', () => {
  assert.deepEqual(proposer(['chorale 1.jpg', 'chorale 2.jpg', 'chat.jpg']), []);
});

test('à nombre égal, le nom le plus précis est choisi, avec ses accents', () => {
  const propositions = proposer(['stage été Lyon.pdf', 'stage_ete_lyon 2.pdf', 'StageÉtéLyon-3.pdf']);
  assert.deepEqual(resume(propositions), [['Stage Été Lyon', 'documents', 3]]);
});

test('le singulier et le pluriel vont ensemble', () => {
  const propositions = proposer(['poeme hiver.pdf', 'poemes mer.pdf', 'poemes nuit.pdf']);
  assert.deepEqual(resume(propositions), [['Poeme', 'documents', 3]]);
});

test('une famille de types mélangés va dans Documents', () => {
  const propositions = proposer(['mariage liste.xlsx', 'mariage salle.jpg', 'mariage danse.mp4']);
  assert.deepEqual(resume(propositions), [['Mariage', 'documents', 3]]);
});

test('un fichier n’est que dans une seule famille', () => {
  const propositions = proposer([
    'chorale concert.pdf', 'chorale partition.pdf', 'chorale planning.pdf', 'chorale concert 2.pdf',
    'concert billet.pdf', 'concert affiche.pdf', 'concert programme.pdf',
  ]);
  const noms = propositions.flatMap((p) => p.fichiers.map((f) => f.nom));
  assert.equal(new Set(noms).size, noms.length);
  assert.deepEqual(resume(propositions), [['Concert', 'documents', 5]]);
});

test('les mots vagues, les dates et les numéros ne font pas une famille', () => {
  assert.deepEqual(proposer(['IMG_2026_01.jpg', 'IMG_2026_02.jpg', 'IMG_2026_03.jpg']), []);
  assert.deepEqual(proposer(['Capture d’écran 1.png', 'Capture d’écran 2.png', 'Capture d’écran 3.png']), []);
  assert.deepEqual(proposer(['mars a.pdf', 'mars b.pdf', 'mars c.pdf']), []);
});

test('un mot qui ressemble n’entre pas dans la famille', () => {
  const [port] = proposer(['port a.jpg', 'port b.jpg', 'port c.jpg', 'portugal.jpg']);
  assert.deepEqual(port.fichiers.map((f) => f.nom), ['port a.jpg', 'port b.jpg', 'port c.jpg']);
});

test('protections, exceptions et règles existantes sont respectées', () => {
  const regles = creerReglesParDefaut();
  regles.exceptions.noms = ['chorale 1.pdf'];
  assert.deepEqual(proposer([
    'chorale 1.pdf', 'chorale 2.pdf', 'chorale 3.pdf', 'chorale.lnk', fichier('chorale 4.pdf', { estCache: true }),
  ], regles), []);
  assert.deepEqual(proposer(['facture edf 1.pdf', 'facture edf 2.pdf', 'facture edf 3.pdf']), []);
});

test('des types tous inconnus ne sont pas proposés', () => {
  assert.deepEqual(proposer(['projet a.xyz', 'projet b.xyz', 'projet c.xyz']), []);
});

test('une proposition acceptée range exactement les fichiers annoncés', () => {
  const fichiers = ['chorale 1.pdf', 'chorale 2.mp3', 'chorale 3.jpg', 'chat.jpg'].map((n) => fichier(n));
  const regles = creerReglesParDefaut();
  const [proposition] = proposerFamilles({ fichiers, regles, dossiers: DOSSIERS });
  regles.mots.push(...proposition.regles);
  const { deplacements } = preparerRangement({ fichiers, regles, dossiers: DOSSIERS, nomsExistants: () => [] });
  const ranges = deplacements.filter((d) => d.dossierFinal === 'C:\\Faux\\Documents\\Chorale').map((d) => d.nom);
  assert.deepEqual(ranges, proposition.fichiers.map((f) => f.nom));
  assert.equal(ranges.length, 3);
});

test('des mots différents sur un même sujet forment une famille, dès deux fichiers', () => {
  const propositions = proposer(['plage.jpg', 'Hôtel réservation.pdf', 'billets-de-train.pdf', 'CV.pdf', 'lettre_de_motivation.docx', 'chat.jpg']);
  assert.deepEqual(resume(propositions), [['Vacances', 'documents', 3], ["Recherche d'emploi", 'documents', 2]]);
  assert.deepEqual(proposer(['plage.jpg', 'chat.jpg']), []);
});

test('un mot qui ressemble ne fait pas entrer dans un sujet', () => {
  const [etudes] = proposer(['cours.pdf', 'exposé.pdf', 'courses.pdf']);
  assert.deepEqual(etudes.fichiers.map((f) => f.nom), ['cours.pdf', 'exposé.pdf']);
});

test('un sujet accepté range exactement les fichiers annoncés, même avec deux sujets possibles', () => {
  const noms = ['plage.jpg', 'hotel.pdf', 'voyage cours.pdf', 'exposé.pdf', 'devoirs.pdf', 'chat.jpg'];
  const fichiers = noms.map((n) => fichier(n));
  const regles = creerReglesParDefaut();
  const propositions = proposerFamilles({ fichiers, regles, dossiers: DOSSIERS });
  regles.mots.push(...propositions.flatMap((p) => p.regles));
  const { deplacements } = preparerRangement({ fichiers, regles, dossiers: DOSSIERS, nomsExistants: () => [] });
  for (const { nom, fichiers: annonces } of propositions) {
    const ranges = deplacements.filter((d) => d.dossierFinal.endsWith(`\\${nom}`)).map((d) => d.nom);
    assert.deepEqual(ranges.sort(), annonces.map((f) => f.nom).sort());
  }
  assert.deepEqual(propositions.map((p) => [p.nom, p.fichiers.length]), [['Vacances', 3], ['Études', 2]]);
});
