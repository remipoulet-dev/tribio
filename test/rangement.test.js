// Tests du rangement réel, de l'historique et de l'annulation, sur de faux dossiers temporaires.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { deplacerFichiers } = require('../src/principal/deplacer');
const { Historique, decrire } = require('../src/principal/historique');
const { ranger, annuler } = require('../src/principal/rangement');

const sousWindows = process.platform === 'win32';

function fauxPc(t, fichiers) {
  const racine = fs.mkdtempSync(path.join(os.tmpdir(), 'tribio-rangement-'));
  t.after(() => fs.rmSync(racine, { recursive: true, force: true }));
  const pc = {
    racine,
    chemin: (nom) => path.join(racine, ...nom.split('/')),
    lire: (nom) => fs.readFileSync(pc.chemin(nom), 'utf8'),
    existe: (nom) => fs.existsSync(pc.chemin(nom)),
    ecrire: (nom, texte = nom) => {
      fs.mkdirSync(path.dirname(pc.chemin(nom)), { recursive: true });
      fs.writeFileSync(pc.chemin(nom), texte);
    },
    fiche: (source, destination) => ({
      nom: path.basename(source),
      source: pc.chemin(source),
      destination: destination && pc.chemin(destination),
      ...decrire(pc.chemin(source)),
    }),
    historique: () => new Historique(pc.chemin('reglages/historique.json')),
  };
  fichiers.forEach((nom) => pc.ecrire(nom));
  return pc;
}

const lancer = (historique, deplacements, suppressions = [], mettreALaCorbeille = async (c) => fs.unlinkSync(c)) => (
  ranger({ deplacements, suppressions, historique, mettreALaCorbeille })
);

test('un fichier est déplacé avec son contenu et sa date, et le dossier manquant est créé', async (t) => {
  const pc = fauxPc(t, ['Bureau/été & fête.jpg']);
  const fiche = pc.fiche('Bureau/été & fête.jpg', 'Images/Été/été & fête.jpg');
  const bilan = await lancer(pc.historique(), [fiche]);
  assert.deepEqual([bilan.ranges, bilan.refus], [1, []]);
  assert.equal(pc.existe('Bureau/été & fête.jpg'), false);
  assert.equal(pc.lire('Images/Été/été & fête.jpg'), 'Bureau/été & fête.jpg');
  assert.equal(decrire(fiche.destination).modifieLe, fiche.modifieLe);
});

test('un fichier existant n’est jamais écrasé', async (t) => {
  const pc = fauxPc(t, ['Bureau/a.jpg', 'Bureau/b.jpg', 'Images/a.jpg']);
  const historique = pc.historique();
  const bilan = await lancer(historique, [pc.fiche('Bureau/a.jpg', 'Images/a.jpg'), pc.fiche('Bureau/b.jpg', 'Images/b.jpg')]);
  assert.equal(bilan.ranges, 1);
  assert.deepEqual(bilan.refus, [{ nom: 'a.jpg', raison: 'nom-pris' }]);
  assert.equal(pc.lire('Bureau/a.jpg'), 'Bureau/a.jpg');
  assert.equal(pc.lire('Images/a.jpg'), 'Images/a.jpg');
  assert.deepEqual(historique.lister()[0].elements.map((e) => e.nom), ['b.jpg']);
});

test('un fichier disparu ou modifié depuis l’aperçu est laissé et signalé', async (t) => {
  const pc = fauxPc(t, ['Bureau/a.jpg', 'Bureau/b.jpg']);
  const fiches = [pc.fiche('Bureau/a.jpg', 'Images/a.jpg'), pc.fiche('Bureau/b.jpg', 'Images/b.jpg')];
  fs.unlinkSync(pc.chemin('Bureau/a.jpg'));
  pc.ecrire('Bureau/b.jpg', 'nouveau contenu plus long');
  const historique = pc.historique();
  const bilan = await lancer(historique, fiches);
  assert.deepEqual(bilan.refus.map((r) => r.raison), ['disparu', 'modifie']);
  assert.equal(pc.lire('Bureau/b.jpg'), 'nouveau contenu plus long');
  assert.deepEqual(historique.lister(), []);
});

test('un fichier ouvert par un autre programme reste en place', { skip: !sousWindows }, async (t) => {
  const pc = fauxPc(t, ['Bureau/ouvert.docx', 'Bureau/libre.docx']);
  const programme = spawn(process.execPath, ['-e', "require('fs').openSync(process.argv[1]); console.log('ouvert'); setInterval(() => {}, 1000)", pc.chemin('Bureau/ouvert.docx')]);
  await new Promise((suite) => { programme.stdout.once('data', suite); });
  try {
    const bilan = await lancer(pc.historique(), [
      pc.fiche('Bureau/ouvert.docx', 'Documents/ouvert.docx'), pc.fiche('Bureau/libre.docx', 'Documents/libre.docx'),
    ]);
    assert.deepEqual(bilan.refus, [{ nom: 'ouvert.docx', raison: 'ouvert' }]);
    assert.equal(bilan.ranges, 1);
    assert.ok(pc.existe('Bureau/ouvert.docx') && !pc.existe('Documents/ouvert.docx'));
  } finally {
    const fin = new Promise((suite) => { programme.once('exit', suite); });
    programme.kill();
    await fin;
  }
});

test('si le dossier de destination ne peut pas être créé, le fichier reste en place', async (t) => {
  const pc = fauxPc(t, ['Bureau/a.jpg', 'obstacle']);
  const bilan = await lancer(pc.historique(), [pc.fiche('Bureau/a.jpg', 'obstacle/a.jpg')]);
  assert.deepEqual(bilan.refus, [{ nom: 'a.jpg', raison: 'destination-illisible' }]);
  assert.ok(pc.existe('Bureau/a.jpg'));
});

test('sans pouvoir noter le déplacement, rien ne bouge', async (t) => {
  const pc = fauxPc(t, ['Bureau/a.jpg']);
  const historique = pc.historique();
  pc.ecrire('reglages'); // un fichier à la place du dossier : l'écriture va échouer
  await assert.rejects(lancer(historique, [pc.fiche('Bureau/a.jpg', 'Images/a.jpg')]));
  assert.ok(pc.existe('Bureau/a.jpg'));
  assert.deepEqual(historique.lister(), []);
});

test('annuler remet tout en place, même après avoir relancé Tribio', async (t) => {
  const pc = fauxPc(t, ['Bureau/a.jpg', 'Bureau/b.jpg']);
  await lancer(pc.historique(), [pc.fiche('Bureau/a.jpg', 'Images/a.jpg'), pc.fiche('Bureau/b.jpg', 'Images/b (1).jpg')]);
  const historique = pc.historique();
  const [lot] = historique.lister();
  assert.deepEqual(await annuler({ historique, idLot: lot.id, ids: [lot.elements[0].id] }), { remis: 1, refus: [] });
  assert.ok(pc.existe('Bureau/a.jpg') && !pc.existe('Bureau/b.jpg'));
  assert.deepEqual(await annuler({ historique, idLot: lot.id }), { remis: 1, refus: [] });
  assert.equal(pc.lire('Bureau/b.jpg'), 'Bureau/b.jpg');
  assert.deepEqual(pc.historique().lister()[0].elements.map((e) => e.etat), ['annule', 'annule']);
  assert.deepEqual(await annuler({ historique, idLot: lot.id }), { remis: 0, refus: [] });
});

test('annuler retire les dossiers créés par Tribio, seulement s’ils sont vides', async (t) => {
  const pc = fauxPc(t, ['Bureau/a.pdf', 'Bureau/b.pdf', 'Bureau/c.jpg', 'Bureau/d.pdf', 'Documents/ancien.txt']);
  fs.mkdirSync(pc.chemin('Images/Vide avant'), { recursive: true });
  const { lot } = await lancer(pc.historique(), [
    pc.fiche('Bureau/a.pdf', 'Documents/Cours/2025/a.pdf'), pc.fiche('Bureau/b.pdf', 'Documents/Cours/b.pdf'),
    pc.fiche('Bureau/c.jpg', 'Images/Vide avant/c.jpg'), pc.fiche('Bureau/d.pdf', 'Documents/Achats/d.pdf'),
  ]);
  const historique = pc.historique(); // après avoir relancé Tribio
  const annulerUn = (nom) => annuler({ historique, idLot: lot, ids: historique.lots[0].elements.filter((e) => e.nom === nom).map((e) => e.id) });
  await annulerUn('a.pdf');
  assert.deepEqual([pc.existe('Documents/Cours/2025'), pc.existe('Documents/Cours/b.pdf')], [false, true]);
  pc.ecrire('Documents/Achats/.caché'); // ajouté par l'utilisateur
  await annuler({ historique, idLot: lot });
  assert.deepEqual(['Documents/Cours', 'Documents', 'Images/Vide avant', 'Documents/Achats/.caché'].map(pc.existe), [false, true, true, true]);
});

test('un dossier utilisé par deux rangements est retiré avec le dernier', async (t) => {
  const pc = fauxPc(t, ['Bureau/a.pdf', 'Bureau/b.pdf']);
  const historique = pc.historique();
  const premier = await lancer(historique, [pc.fiche('Bureau/a.pdf', 'Documents/Cours/a.pdf')]);
  const second = await lancer(historique, [pc.fiche('Bureau/b.pdf', 'Documents/Cours/b.pdf')]);
  await annuler({ historique, idLot: premier.lot });
  assert.equal(pc.existe('Documents/Cours/b.pdf'), true);
  await annuler({ historique, idLot: second.lot });
  assert.equal(pc.existe('Documents/Cours'), false);
});

test('un dossier refait par l’utilisateur, ou venant d’un ancien historique, est laissé', async (t) => {
  const pc = fauxPc(t, ['Bureau/a.pdf', 'Bureau/b.pdf']);
  const historique = pc.historique();
  const { lot } = await lancer(historique, [pc.fiche('Bureau/a.pdf', 'Documents/Cours/a.pdf')]);
  historique.lots[0].dossiersCrees.forEach((d) => { d.creeLe -= 5000; }); // ce n'est plus le même dossier
  await annuler({ historique, idLot: lot });
  assert.equal(pc.existe('Documents/Cours'), true);
  const ancien = await lancer(historique, [pc.fiche('Bureau/b.pdf', 'Documents/Achats/b.pdf')]);
  delete historique.lots[0].dossiersCrees;
  await annuler({ historique, idLot: ancien.lot });
  assert.equal(pc.existe('Documents/Achats'), true);
});

test('annuler n’écrase pas un nouveau fichier arrivé entre-temps', async (t) => {
  const pc = fauxPc(t, ['Bureau/a.jpg']);
  const historique = pc.historique();
  const { lot } = await lancer(historique, [pc.fiche('Bureau/a.jpg', 'Images/a.jpg')]);
  pc.ecrire('Bureau/a.jpg', 'nouveau');
  await annuler({ historique, idLot: lot });
  assert.equal(pc.lire('Bureau/a.jpg'), 'nouveau');
  assert.equal(pc.lire('Bureau/a (1).jpg'), 'Bureau/a.jpg');
});

test('annuler un fichier qui n’est plus là le signale', async (t) => {
  const pc = fauxPc(t, ['Bureau/a.jpg']);
  const historique = pc.historique();
  const { lot } = await lancer(historique, [pc.fiche('Bureau/a.jpg', 'Images/a.jpg')]);
  fs.unlinkSync(pc.chemin('Images/a.jpg'));
  assert.deepEqual(await annuler({ historique, idLot: lot }), { remis: 0, refus: [{ nom: 'a.jpg', raison: 'disparu' }] });
});

test('la Corbeille reçoit seulement ce qui est demandé, et un échec laisse le fichier', async (t) => {
  const pc = fauxPc(t, ['Bureau/a.jpg', 'Bureau/b.jpg']);
  const historique = pc.historique();
  const corbeille = async (chemin) => {
    if (chemin.endsWith('b.jpg')) throw new Error('refus');
    fs.renameSync(chemin, pc.chemin('jete.jpg'));
  };
  const bilan = await lancer(historique, [], [pc.fiche('Bureau/a.jpg'), pc.fiche('Bureau/b.jpg')], corbeille);
  assert.deepEqual([bilan.jetes, bilan.refus], [1, [{ nom: 'b.jpg', raison: 'corbeille-impossible' }]]);
  assert.ok(pc.existe('Bureau/b.jpg'));
  assert.deepEqual(await annuler({ historique, idLot: bilan.lot }), { remis: 0, refus: [] });
});

test('après une coupure, l’historique retrouve ce qui a vraiment bougé', async (t) => {
  const pc = fauxPc(t, ['Bureau/a.jpg', 'Bureau/b.jpg']);
  const elements = ['a.jpg', 'b.jpg'].map((nom) => ({
    id: nom, type: 'deplacement', etat: 'prevu', ...pc.fiche(`Bureau/${nom}`, `Images/${nom}`),
  }));
  pc.historique().ajouter({ id: 'lot', date: new Date().toISOString(), elements });
  fs.mkdirSync(pc.chemin('Images'));
  assert.deepEqual(await deplacerFichiers([elements[0]]), ['fait']); // puis le PC s'éteint
  const historique = pc.historique();
  assert.deepEqual(historique.lister()[0].elements.map((e) => e.nom), ['a.jpg']);
  assert.deepEqual(await annuler({ historique, idLot: 'lot' }), { remis: 1, refus: [] });
  assert.ok(pc.existe('Bureau/a.jpg') && pc.existe('Bureau/b.jpg'));
});

test('un historique abîmé est gardé de côté', (t) => {
  const pc = fauxPc(t, []);
  pc.ecrire('reglages/historique.json', '{"lots":[{');
  assert.deepEqual(pc.historique().lister(), []);
  const [garde] = fs.readdirSync(pc.chemin('reglages'));
  assert.match(garde, /^historique-abime-\d+\.json$/);
  assert.equal(pc.lire(`reglages/${garde}`), '{"lots":[{');
});
