// Tests de ce que Tribio comprend des images, sans faire tourner le modèle (voir « npm run test:fenetre »).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { SORTES, choisirSorte, sorteDeLImage } = require('../src/tri/images');
const { lireInfos } = require('../src/principal/infos-photo');

test('la sorte la plus proche est choisie, et rien si Tribio hésite', () => {
  const textes = [
    { sorte: 'plage', vecteur: [1, 0, 0] }, { sorte: 'animaux', vecteur: [0, 1, 0] }, { sorte: 'autre', vecteur: [0, 0, 1] },
  ];
  assert.equal(choisirSorte([2, 0.1, 0], textes), 'plage');
  assert.equal(choisirSorte([1, 1, 0], textes), null);
  assert.equal(choisirSorte([0, 0, 1], textes), null);
  // Il faut être plus sûr pour une capture d'écran.
  const ecart = (sorte) => choisirSorte([1, 0], [{ sorte, vecteur: [1, 0] }, { sorte: 'autre', vecteur: [0.985, 0] }]); // sûr à 82 %
  assert.deepEqual([ecart('plage'), ecart('captures')], ['plage', null]);
});

test('plusieurs phrases sur le même thème s’additionnent', () => {
  const textes = [{ sorte: 'plage', vecteur: [1, 0] }, { sorte: 'plage', vecteur: [1, 0] }, { sorte: 'ville', vecteur: [1, 0] }, { sorte: 'plage', vecteur: [1, 0] }];
  assert.equal(choisirSorte([1, 0], textes), 'plage'); // 3 sur 4
});

test('le nom et le regard se complètent', () => {
  assert.equal(sorteDeLImage('Capture d’écran 12.png'), 'captures');
  assert.equal(sorteDeLImage('Screenshot_2025-01-02.png', { sorte: 'nourriture' }), 'captures');
  assert.equal(sorteDeLImage('IMG-20250714-WA0003.jpg'), 'messagerie');
  assert.equal(sorteDeLImage('IMG-20250714-WA0003.jpg', { sorte: 'plage' }), 'plage');
  assert.equal(sorteDeLImage('IMG_12.jpg', { sorte: 'captures', appareil: true }), null);
  assert.equal(sorteDeLImage('IMG_12.jpg', { sorte: 'papiers', appareil: true }), 'papiers');
  assert.equal(sorteDeLImage('chat.jpg'), null);
});

test('chaque phrase du modèle parle d’une sorte connue', () => {
  const textes = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'modele', 'textes.json'), 'utf8'));
  const sortes = new Set(textes.map((t) => t.sorte));
  sortes.delete('autre');
  assert.deepEqual([...sortes].sort(), Object.keys(SORTES).filter((s) => s !== 'messagerie').sort());
  assert.ok(textes.every((t) => Buffer.from(t.vecteur, 'base64').length === 512 * 4));
});

// Un début de JPEG inventé, avec la marque de l'appareil et la date.
function fauxJpeg(petit) {
  const bloc = Buffer.alloc(80);
  const court = (v, p) => (petit ? bloc.writeUInt16LE(v, p) : bloc.writeUInt16BE(v, p));
  const long = (v, p) => (petit ? bloc.writeUInt32LE(v, p) : bloc.writeUInt32BE(v, p));
  const entree = (p, nom, type, nombre, valeur) => { court(nom, p); court(type, p + 2); long(nombre, p + 4); long(valeur, p + 8); };
  bloc.write(petit ? 'II' : 'MM', 'latin1');
  court(42, 2);
  long(8, 4);
  court(2, 8);
  entree(10, 0x010f, 2, 4, 0);
  entree(22, 0x8769, 4, 1, 40);
  court(1, 40);
  entree(42, 0x9003, 2, 20, 58);
  bloc.write('2025:07:14 12:00:00\0', 58, 'latin1');
  const entete = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xe1, 0, 8 + bloc.length]);
  return Buffer.concat([entete, Buffer.from('Exif\0\0', 'latin1'), bloc, Buffer.from([0xff, 0xda, 0, 0])]);
}

test('la date de la prise de vue est lue dans la photo', () => {
  for (const petit of [true, false]) assert.deepEqual(lireInfos(fauxJpeg(petit)), { appareil: true, priseLe: '2025-07-14' });
});

test('une image abîmée ou sans information ne bloque rien', () => {
  const rien = { appareil: false, priseLe: null };
  const entier = fauxJpeg(true);
  for (const octets of [Buffer.alloc(0), Buffer.from('abc'), Buffer.from([0xff, 0xd8, 0xff, 0xda, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])]) assert.deepEqual(lireInfos(octets), rien);
  for (let i = 0; i < entier.length; i += 1) assert.doesNotThrow(() => lireInfos(entier.subarray(0, i)));
});
