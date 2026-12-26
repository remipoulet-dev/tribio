// Tests du moteur de tri. Tous les fichiers sont inventés : rien n'est lu ni déplacé.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { preparerRangement } = require('../src/tri/moteur');
const { creerReglesParDefaut } = require('../src/tri/regles-par-defaut');

const BUREAU = 'C:\\Faux\\Bureau';
const DOSSIERS = {
  images: 'C:\\Faux\\Images',
  documents: 'D:\\Faux\\Documents',
  videos: 'C:\\Faux\\Vidéos',
  musique: 'C:\\Faux\\Musique',
  telechargements: 'C:\\Faux\\Téléchargements',
};

function fichier(nom, details = {}) {
  return {
    nom, dossier: BUREAU, taille: 100,
    estDossier: false, estLien: false, estCache: false, estSysteme: false,
    ...details,
  };
}

function ranger(fichiers, { regles = creerReglesParDefaut(), dossiers = DOSSIERS, existants = {} } = {}) {
  return preparerRangement({
    fichiers, regles, dossiers,
    nomsExistants: (dossier) => existants[dossier] ?? [],
  });
}

function destination(nom, options) {
  const { deplacements, laisses } = ranger([fichier(nom)], options);
  assert.equal(deplacements.length, 1, `${nom} laissé : ${laisses[0]?.raison}`);
  return deplacements[0].destination;
}

function raison(f, options) {
  const { deplacements, laisses } = ranger([typeof f === 'string' ? fichier(f) : f], options);
  assert.deepEqual(deplacements, []);
  return laisses[0].raison;
}

test('chaque type va dans son dossier', () => {
  const attendu = {
    'plage.jpg': 'C:\\Faux\\Images\\plage.jpg',
    'cv.pdf': 'D:\\Faux\\Documents\\cv.pdf',
    'lettre.docx': 'D:\\Faux\\Documents\\lettre.docx',
    'budget.xlsx': 'D:\\Faux\\Documents\\budget.xlsx',
    'expose.pptx': 'D:\\Faux\\Documents\\expose.pptx',
    'notes.txt': 'D:\\Faux\\Documents\\notes.txt',
    'film.mp4': 'C:\\Faux\\Vidéos\\film.mp4',
    'chanson.mp3': 'C:\\Faux\\Musique\\chanson.mp3',
    'setup.exe': 'C:\\Faux\\Téléchargements\\Installateurs\\setup.exe',
    'setup.msi': 'C:\\Faux\\Téléchargements\\Installateurs\\setup.msi',
    'a.zip': 'C:\\Faux\\Téléchargements\\Archives\\a.zip',
    'a.rar': 'C:\\Faux\\Téléchargements\\Archives\\a.rar',
    'a.7z': 'C:\\Faux\\Téléchargements\\Archives\\a.7z',
  };
  for (const [nom, chemin] of Object.entries(attendu)) assert.equal(destination(nom), chemin);
});

test('les majuscules de l’extension ne comptent pas', () => {
  assert.equal(destination('PLAGE.JPG'), 'C:\\Faux\\Images\\PLAGE.JPG');
});

test('un type inconnu ou absent ne bouge pas', () => {
  assert.equal(raison('donnees.xyz'), 'type-inconnu');
  assert.equal(raison('sans-extension'), 'type-inconnu');
});

test('le mot dans le nom passe avant le type', () => {
  for (const nom of ['facture.pdf', 'Factures_2026.jpg', '2026facture-edf.pdf', 'MaFacture.pdf']) {
    assert.equal(destination(nom), `D:\\Faux\\Documents\\Factures\\${nom}`);
  }
});

test('un mot n’est pas trouvé au milieu d’un autre mot ni dans l’extension', () => {
  assert.equal(destination('manufacture.pdf'), 'D:\\Faux\\Documents\\manufacture.pdf');
  assert.equal(destination('facturette.pdf'), 'D:\\Faux\\Documents\\facturette.pdf');
  const regles = creerReglesParDefaut();
  regles.mots = [{ mot: 'pdf', destination: { base: 'images' } }];
  assert.equal(destination('cv.pdf', { regles }), 'D:\\Faux\\Documents\\cv.pdf');
});

test('accents, espaces et tirets ne gênent pas la recherche d’un mot', () => {
  const regles = creerReglesParDefaut();
  regles.mots = [
    { mot: 'été', destination: { base: 'images', sousDossier: 'Été' } },
    { mot: 'Carte Grise', destination: { base: 'documents', sousDossier: 'Voiture' } },
  ];
  assert.equal(destination('ETE-2026.png', { regles }), 'C:\\Faux\\Images\\Été\\ETE-2026.png');
  assert.equal(destination('carte_grise.pdf', { regles }), 'D:\\Faux\\Documents\\Voiture\\carte_grise.pdf');
});

test('si deux mots conviennent, le premier de la liste gagne', () => {
  const regles = creerReglesParDefaut();
  regles.mots.push({ mot: 'edf', destination: { base: 'images' } });
  assert.equal(destination('edf-facture.pdf', { regles }), 'D:\\Faux\\Documents\\Factures\\edf-facture.pdf');
});

test('un mot vide ne capture aucun fichier', () => {
  const regles = creerReglesParDefaut();
  regles.mots = [{ mot: ' - ', destination: { base: 'images' } }];
  assert.equal(destination('cv.pdf', { regles }), 'D:\\Faux\\Documents\\cv.pdf');
});

test('les exceptions passent avant tout le reste', () => {
  const regles = creerReglesParDefaut();
  regles.exceptions = { noms: ['Facture-a-garder.pdf'], extensions: ['.PNG'] };
  assert.equal(raison('facture-a-garder.PDF', { regles }), 'exception');
  assert.equal(raison('facture.png', { regles }), 'exception');
});

test('les raccourcis, dossiers et fichiers cachés ou système ne bougent pas', () => {
  assert.equal(raison('Facture.lnk'), 'raccourci');
  assert.equal(raison('site.url'), 'raccourci');
  assert.equal(raison(fichier('photo.jpg', { estLien: true })), 'raccourci');
  assert.equal(raison(fichier('facture.pdf', { estDossier: true })), 'dossier');
  assert.equal(raison(fichier('facture.pdf', { estCache: true })), 'cache-ou-systeme');
  assert.equal(raison(fichier('facture.pdf', { estSysteme: true })), 'cache-ou-systeme');
  assert.equal(raison('desktop.ini'), 'cache-ou-systeme');
  assert.equal(raison('~$facture.docx'), 'cache-ou-systeme');
  assert.equal(raison('.facture.txt'), 'cache-ou-systeme');
});

test('dans le doute sur un fichier, on n’y touche pas', () => {
  assert.equal(raison(fichier('photo.jpg', { estCache: undefined })), 'informations-manquantes');
});

test('les téléchargements en cours ne bougent pas', () => {
  for (const nom of ['facture.pdf.crdownload', 'facture.part', 'facture.tmp']) {
    assert.equal(raison(nom), 'telechargement-en-cours');
  }
});

test('le fichier vide réservé par Firefox pendant un téléchargement ne bouge pas', () => {
  const { deplacements, laisses } = ranger([
    fichier('film.mp4', { taille: 0 }), fichier('aB3x.mp4.part'), fichier('fini.mp4'),
  ]);
  assert.deepEqual(deplacements.map((d) => d.nom), ['fini.mp4']);
  assert.deepEqual(laisses.map((l) => l.raison), ['telechargement-en-cours', 'telechargement-en-cours']);
  assert.equal(ranger([fichier('vide.txt', { taille: 0 })]).deplacements.length, 1);
});

test('un nom déjà pris reçoit un numéro, sans tenir compte des majuscules', () => {
  const existants = { 'C:\\Faux\\Images': ['PHOTO.jpg', 'photo (1).JPG'] };
  assert.equal(destination('photo.jpg', { existants }), 'C:\\Faux\\Images\\photo (2).jpg');
  assert.equal(destination('autre.jpg', { existants }), 'C:\\Faux\\Images\\autre.jpg');
});

test('deux fichiers du même nom venant de deux dossiers ne s’écrasent pas', () => {
  const { deplacements } = ranger([
    fichier('photo.jpg'), fichier('Photo.jpg', { dossier: DOSSIERS.telechargements }),
  ]);
  assert.deepEqual(deplacements.map((d) => d.nomFinal), ['photo.jpg', 'Photo (1).jpg']);
});

test('un fichier déjà dans le bon dossier ne bouge pas', () => {
  assert.equal(raison(fichier('photo.jpg', { dossier: 'c:\\faux\\images\\' })), 'deja-range');
});

test('une destination inconnue ou qui sort de son dossier est refusée', () => {
  assert.equal(raison('photo.jpg', { dossiers: {} }), 'destination-invalide');
  for (const sousDossier of ['..', '..\\Ailleurs', 'A/../../B', 'C:\\Windows', '\\Racine', 'a?b', 'NUL', 'fin.']) {
    const regles = creerReglesParDefaut();
    regles.mots = [{ mot: 'photo', destination: { base: 'images', sousDossier } }];
    assert.equal(raison('photo.jpg', { regles }), 'destination-invalide', sousDossier);
  }
});

test('chaque fichier est déplacé ou laissé, et rien n’est modifié', () => {
  const fichiers = ['a.jpg', 'b.xyz', 'c.lnk', 'facture.pdf'].map((nom) => Object.freeze(fichier(nom)));
  const { deplacements, laisses } = ranger(Object.freeze(fichiers));
  assert.deepEqual([...deplacements, ...laisses].map((f) => f.nom).sort(), fichiers.map((f) => f.nom).sort());
});
