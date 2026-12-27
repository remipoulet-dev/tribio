// « npm run test:fenetre » : ouvre Tribio avec un faux PC, clique, vérifie l'affichage
// s'assure que rien ne bouge avant la validation, puis range et annule tout. Enregistre des images dans « captures ».
const { app } = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { installerFauxPc } = require('../src/principal/faux-pc');

const racine = installerFauxPc(app);
const captures = path.join(__dirname, '..', 'captures');
// Tous les fichiers du faux PC avec leur contenu, sans les dossiers.
const contenu = () => Object.fromEntries(fs.readdirSync(racine, { recursive: true })
  .filter((nom) => !nom.startsWith('Réglages de Tribio') && fs.statSync(path.join(racine, nom)).isFile())
  .sort()
  .map((nom) => [nom.replaceAll('\\', '/'), fs.readFileSync(path.join(racine, nom), 'utf8')]));
const avant = contenu();
// Sous Windows, « cache.pdf » est un fichier caché : il ne doit pas être proposé.
const total = process.platform === 'win32' ? 28 : 29;

const pause = (ms) => new Promise((suite) => { setTimeout(suite, ms); });

async function verifier(page) {
  const dansLaPage = (code) => page.executeJavaScript(code);
  const attendre = async (condition) => {
    for (let essai = 0; essai < 150; essai += 1) {
      if (await dansLaPage(`(async () => Boolean(${condition}))()`)) return;
      await pause(200);
    }
    throw new Error(`Jamais arrivé : ${condition}\n${await dansLaPage('document.body.innerText')}`);
  };
  const pret = "document.getElementById('ecran').ariaBusy === 'false'";
  const texte = () => dansLaPage("document.getElementById('ecran').textContent");
  const photographier = async (nom) => {
    await pause(500);
    fs.mkdirSync(captures, { recursive: true });
    fs.writeFileSync(path.join(captures, nom), (await page.capturePage()).toPNG());
  };

  await attendre(`${pret} && document.getElementById('choix-vrai')`);

  // Le guide s'ouvre la première fois, et une seule.
  // Avant le premier choix, aucun dossier n'est lu.
  assert.equal(await dansLaPage('window.tribio.apercu({}).then((a) => a.deplacements.length + a.laisses.length)'), 0);
  await photographier('guide.png');
  await dansLaPage("document.getElementById('choix-vrai').click()");
  await attendre(`${pret} && document.getElementById('mode-auto')`);
  for (let etape = 0; etape < 2; etape += 1) await dansLaPage("document.getElementById('guide-suite').click()");
  assert.ok((await texte()).includes("C'est toi qui décides"), await texte());
  await dansLaPage("document.getElementById('guide-suite').click()");
  await attendre(`${pret} && document.getElementById('analyser')`);

  // Les photos sont regardées pendant ce temps. Deux images au nom banal sont reconnues à ce qu'elles montrent.
  await attendre(`${pret} && document.getElementById("voir-Captures d'écran") && document.getElementById('images').textContent === ''`);
  await dansLaPage("document.getElementById(\"voir-Captures d'écran\").click()");
  const vues = await dansLaPage("document.querySelector('.volet').textContent");
  assert.ok(['IMG_0412.png', 'IMG_0413.png', "C'est une capture d'écran"].every((mot) => vues.includes(mot)), vues);

  // Mode automatique : refuser un dossier retire ses fichiers, la reprendre les remet.
  assert.ok((await texte()).includes(`${total} fichiers à rangerDans Bureau et Téléchargements`), await texte());
  await photographier('accueil-automatique.png');
  assert.ok((await dansLaPage("document.querySelector('.marque').textContent")).includes('Rémi Poulet-Denecque'));
  assert.ok((await dansLaPage("document.getElementById('place').textContent")).includes('Images : '));
  // Le volet de droite montre les fichiers du dossier choisi, à décocher un par un.
  await dansLaPage("document.getElementById('voir-Vacances').click()");
  assert.ok((await dansLaPage("document.querySelector('.volet').textContent")).includes('plage.jpg'));
  const plage = "[...document.querySelectorAll('.volet li')].find((li) => li.textContent === 'plage.jpg').querySelector('input')";
  await dansLaPage(`${plage}.click()`);
  assert.ok((await texte()).includes(`${total - 1} fichiers choisis`), await texte());
  assert.equal(await dansLaPage("document.getElementById('carte-Documents > Vacances').indeterminate"), true);
  await dansLaPage(`${plage}.click()`);

  // Tout décocher puis tout recocher, avec le même résultat dans l'aperçu. Rien n'est coché dans « À supprimer ? ».
  await dansLaPage("document.getElementById('tout').click()");
  assert.ok((await texte()).includes(`0 fichier coché sur ${total}`), await texte());
  await dansLaPage("document.getElementById('menu-apercu').click()");
  assert.equal(await dansLaPage("document.getElementById('tout').textContent"), 'Tout cocher');
  await dansLaPage("document.getElementById('tout').click()");
  await dansLaPage("document.getElementById('menu-accueil').click()");
  assert.ok((await texte()).includes(`${total} fichiers cochés sur ${total}`), await texte());
  assert.equal(await dansLaPage("document.querySelectorAll('[id^=\"jeter-\"]:checked').length"), 0);

  const carteVacances = "document.getElementById('carte-Documents > Vacances')";
  await dansLaPage(`${carteVacances}.click()`);
  assert.ok((await texte()).includes(`${total - 4} fichiers choisis`), await texte());
  await dansLaPage("document.getElementById('analyser').click()");
  await attendre(`${pret} && document.getElementById('compte')`);
  assert.ok((await texte()).includes(`${total - 4} fichiers cochés sur ${total}`), await texte());
  assert.ok(!(await dansLaPage("Boolean(document.getElementById('nom-Vacances'))")));
  await dansLaPage("document.getElementById('menu-accueil').click()");
  await dansLaPage(`${carteVacances}.click()`);

  // Mode personnalisé.
  await dansLaPage("document.getElementById('mode-perso').click()");
  await attendre(`${pret} && document.getElementById('ajouter')`);
  assert.ok((await texte()).includes(`${total} fichiers à ranger`), await texte());
  await photographier('accueil-personnalise.png');

  await dansLaPage("document.getElementById('analyser').click()");
  await attendre(`${pret} && document.getElementById('compte')`);
  // Au départ, un seul dossier est ouvert, et la première photo est montrée en grand.
  await attendre("document.querySelector('#grande img')?.naturalHeight > 200");
  await photographier('apercu.png');
  await dansLaPage("document.getElementById('tout-ouvrir').click()");
  const apercu = await texte();
  for (const attendu of [
    'Documents > Vacances', "Documents > Recherche d'emploi", 'Documents > Cours > 2025-2026 > Anglais', 'Documents > Cours > Histoire-géo', 'Documents > Papiers administratifs > Attestations et justificatifs', 'Documents > Factures',
    'deviendra « photo (1).jpg »', 'Téléchargement en cours', 'Raccourci', 'Type inconnu', `${total} fichiers cochés sur ${total}`,
  ]) assert.ok(apercu.includes(attendu), `Absent de l'aperçu : ${attendu}\n${apercu}`);
  assert.ok(!apercu.includes('Documents > Camille'), 'Un prénom a donné un dossier');
  assert.ok(!apercu.includes('au-fond.jpg'), 'Un sous-dossier a été fouillé');
  if (process.platform === 'win32') assert.ok(!apercu.includes('cache.pdf'), 'Un fichier caché est proposé');
  assert.ok(!apercu.includes("n'a pas donné assez d'informations"), apercu);
  await attendre("document.querySelectorAll('.fichier .miniature img').length > 2");
  await photographier('apercu-ouvert.png');
  // Cliquer sur un fichier le montre en grand, sans changer sa coche.
  const avantClic = await dansLaPage("document.getElementById('compte').textContent");
  await dansLaPage("document.querySelector('[id^=\"regarder-\"][id$=\"facture-telephone.pdf\"]').click()");
  assert.ok((await dansLaPage("document.querySelector('.visionneuse').textContent")).includes('facture-telephone.pdf'));
  assert.equal(await dansLaPage("document.getElementById('compte').textContent"), avantClic);

  // « Ne plus proposer » retire le fichier, et Options permet de changer d'avis.
  await dansLaPage("document.getElementById('refuser-fichier').click()");
  await attendre(`${pret} && document.getElementById('compte').textContent.endsWith('sur ${total - 1}')`);
  await dansLaPage("document.getElementById('menu-options').click()");
  assert.ok((await dansLaPage("document.getElementById('refus').textContent")).includes('facture-telephone.pdf'));
  await dansLaPage("document.querySelector('#refus li button').click()");
  await attendre(`${pret} && !document.getElementById('refus')`);
  await dansLaPage("document.getElementById('menu-apercu').click()");

  // Décocher un fichier.
  await dansLaPage("document.querySelector('.fichier .coche').click()");
  assert.ok((await texte()).includes(`${total - 1} fichiers cochés sur ${total}`));

  // Renommer une famille, refuser un nom interdit, puis couper la famille.
  const nommer = (nom) => dansLaPage(`{
    const champ = document.getElementById('nom-Vacances');
    champ.value = ${JSON.stringify(nom)};
    champ.dispatchEvent(new Event('change'));
  }`);
  await nommer('Été 2026');
  await attendre(`${pret} && document.getElementById('ecran').textContent.includes('Documents > Été 2026')`);
  await nommer('..\\Ailleurs');
  await attendre(`${pret} && document.getElementById('ecran').textContent.includes("Windows n'accepte pas")`);
  await dansLaPage("document.getElementById('couper-Vacances').click()");
  await attendre(`${pret} && !document.getElementById('ecran').textContent.includes('Documents > Vacances')`);

  // Règles : ajouter un mot, puis ne plus bouger la musique.
  const ecrire = (id, valeur, evenement) => dansLaPage(`{
    const champ = document.getElementById('${id}');
    champ.value = ${JSON.stringify(valeur)};
    champ.dispatchEvent(new Event('${evenement}'));
  }`);
  await dansLaPage("document.getElementById('menu-regles').click()");
  await ecrire('mot', 'chorale', 'input');
  await attendre("document.getElementById('trouves').textContent.startsWith('3 fichiers seront rangés')");
  await photographier('regles.png');
  await ecrire('mot', '', 'input');
  await dansLaPage("document.getElementById('ajouter-mot').click()");
  await attendre(`${pret} && document.getElementById('ecran').textContent.includes('Écris un mot à chercher')`);
  await ecrire('mot', 'notes', 'input');
  await ecrire('mot-sous', 'Carnet', 'change');
  await dansLaPage("document.getElementById('ajouter-mot').click()");
  await attendre(`${pret} && document.getElementById('ecran').textContent.includes('Documents > Carnet')`);
  // Une règle prête s'active d'un clic.
  await dansLaPage("document.getElementById('prete-Captures d\\'écran').click()");
  await attendre(`${pret} && document.getElementById("prete-Captures d'écran").checked`);
  // Une règle préparée depuis un fichier de l'aperçu : rien n'est créé avant le clic.
  await dansLaPage("document.getElementById('menu-apercu').click()");
  await dansLaPage("document.querySelector('[id^=\"regarder-\"][id$=\"chorale-photo.jpg\"]').click()");
  await dansLaPage("document.getElementById('faire-regle').click()");
  assert.deepEqual(await dansLaPage("['mot', 'mot-base', 'mot-sous'].map((id) => document.getElementById(id).value)"), ['chorale', 'documents', 'Chorale']);
  assert.ok(!(await texte()).includes('« chorale »'));
  await ecrire('mot', '', 'input');
  await ecrire('type-Musique-base', '', 'change');
  await attendre(`${pret} && document.getElementById('type-Musique-base').value === ''`);

  // Options : une exception.
  await dansLaPage("document.getElementById('menu-options').click()");
  // Couper le regard sur les photos : seuls les noms et les dates comptent. Ce qui a été vu est oublié. Puis le remettre.
  const sortesVues = "window.tribio.apercu({}).then((a) => a.deplacements.filter((d) => d.regle.vu).length)";
  await dansLaPage("document.getElementById('regarder-images').click()");
  await attendre(`${pret} && !document.getElementById('regarder-images').checked`);
  assert.equal(await dansLaPage(sortesVues), 0);
  await dansLaPage("document.getElementById('regarder-images').click()");
  await attendre(`${pret} && document.getElementById('regarder-images').checked`);
  const memoire = () => fs.readFileSync(path.join(racine, 'Réglages de Tribio', 'images-vues.json'), 'utf8');
  await attendre(`(await ${sortesVues}) === 2`).catch((erreur) => { throw new Error(`${erreur.message}\n${memoire()}`); });
  await dansLaPage("document.getElementById('couleur-bleu').click()");
  await attendre(`${pret} && document.body.dataset.couleur === 'bleu'`);
  await dansLaPage("document.getElementById('theme-clair').click()");
  await attendre(`${pret} && matchMedia('(prefers-color-scheme: light)').matches`);
  await dansLaPage("document.getElementById('menu-accueil').click()");
  await photographier('accueil-clair.png');
  await dansLaPage("document.getElementById('menu-options').click()");
  await photographier('options-clair.png');
  await dansLaPage("document.getElementById('theme-sombre').click()");
  await attendre(`${pret} && matchMedia('(prefers-color-scheme: dark)').matches`);
  await dansLaPage("document.getElementById('couleur-vert').click()");
  await attendre(`${pret} && document.body.dataset.couleur === 'vert'`);
  await ecrire('exception', '.zip', 'input');
  await dansLaPage("document.getElementById('ajouter-exception').click()");
  await attendre(`${pret} && document.getElementById('ecran').textContent.includes('Tous les fichiers .zip')`);
  await photographier('options.png');
  await dansLaPage("document.getElementById('menu-apercu').click()");
  const avecRegles = await texte();
  assert.ok(avecRegles.includes('Documents > Carnet'), avecRegles);
  assert.ok(avecRegles.includes('Ta règle : ne pas bouger') && avecRegles.includes('Dans tes exceptions'), avecRegles);

  // Ne plus surveiller le Bureau, et le retenir.
  await dansLaPage("document.getElementById('menu-accueil').click()");
  await dansLaPage("document.getElementById('dossier-bureau').click()");
  await attendre(`${pret} && document.getElementById('ecran').textContent.includes('Pas surveillé')`);
  const reglages = JSON.parse(fs.readFileSync(path.join(racine, 'Réglages de Tribio', 'reglages.json'), 'utf8'));
  assert.equal(reglages.dossiers.bureau, false);
  assert.equal(reglages.mode, 'perso');
  assert.equal(reglages.guide, 'vu');

  assert.deepEqual(contenu(), avant, 'Des fichiers ont bougé avant la validation');

  // Ranger pour de vrai, sur le faux PC.
  await dansLaPage("document.getElementById('dossier-bureau').click()");
  await attendre(`${pret} && !document.getElementById('ecran').textContent.includes('Pas surveillé')`);
  await dansLaPage("document.getElementById('analyser').click()");
  await attendre(`${pret} && document.getElementById('compte')`);
  const suppressions = await texte();
  assert.ok(suppressions.includes('Copie exacte de photo.jpg'), suppressions);
  const jetes = process.platform === 'win32' ? 1 : 0;
  if (jetes) {
    // Ailleurs, on ne peut pas donner une ancienne date d'arrivée à un fichier.
    assert.ok(suppressions.includes('Installateur ou programme, là depuis 6 mois'), suppressions);
    await dansLaPage("document.querySelector('[id^=\"jeter-\"][id$=\"photo - Copie.jpg\"]').click()");
  }
  // D'abord un seul dossier : les autres restent proposés, et ce qui est décoché le reste.
  await dansLaPage("document.getElementById('tout-ouvrir').textContent === 'Tout ouvrir' && document.getElementById('tout-ouvrir').click()");
  await photographier('apercu-dossier.png');
  await dansLaPage("document.getElementById('ranger-Documents > Factures').click()");
  await attendre(`${pret} && document.getElementById('bilan')?.textContent.startsWith('2 fichiers rangés')`);
  assert.deepEqual(Object.keys(contenu()).filter((nom) => nom.startsWith('Documents/')), ['Documents/Factures/facture-electricite.pdf', 'Documents/Factures/facture-telephone.pdf']);
  assert.ok((await texte()).includes(`${total - 5} fichiers cochés sur ${total - 4}`) || jetes === 1, await texte());
  await dansLaPage("document.querySelector('#bilan button').click()");
  await attendre(`${pret} && document.getElementById('bilan')?.textContent.startsWith('2 fichiers remis')`);
  assert.deepEqual(contenu(), avant, "L'annulation d'un seul dossier n'a pas tout remis en place");

  await dansLaPage("document.getElementById('ranger').click()");
  await attendre(`${pret} && document.getElementById('bilan')?.textContent.includes('rangés')`);
  // En moins : un fichier décoché depuis le début, la musique et l'archive.
  const bilan = await dansLaPage("document.getElementById('bilan').textContent");
  assert.ok(bilan.includes(`${total - 3 - jetes} fichiers rangés`), bilan);
  assert.ok(!/restés? en place/.test(bilan), bilan);
  assert.ok(bilan.includes('Factures2 fichiers'), bilan);
  assert.equal(bilan.includes('seront libérés quand tu videras la Corbeille'), jetes === 1, bilan);
  await photographier('bilan.png');
  // Le fichier décoché est toujours proposé, et toujours décoché.
  await dansLaPage("document.getElementById('menu-accueil').click()");
  assert.ok((await texte()).includes('0 fichier coché sur 1'), await texte());

  const apres = contenu();
  assert.equal(Object.keys(apres).length, Object.keys(avant).length - jetes);
  assert.equal(apres['Images/photo.jpg'], avant['Images/photo.jpg'], 'Un fichier a été écrasé');
  assert.equal(apres['Images/photo (1).jpg'], avant['Téléchargements/photo.jpg']);
  assert.ok('Documents/Factures/facture-telephone.pdf' in apres && 'Documents/Carnet/notes.txt' in apres);
  assert.ok('Bureau/Mon jeu.lnk' in apres && 'Bureau/Un dossier/au-fond.jpg' in apres);
  if (jetes) assert.ok(!('Téléchargements/photo - Copie.jpg' in apres));

  // Tout annuler depuis l'historique.
  await dansLaPage("document.getElementById('menu-options').click()");
  assert.ok((await dansLaPage("document.getElementById('refus').textContent")).includes('Vacances'));
  await photographier('options-refus.png');
  await dansLaPage("document.getElementById('tout-reproposer').click()");
  await attendre(`${pret} && !document.getElementById('tout-reproposer')`);
  await dansLaPage("document.getElementById('menu-historique').click()");
  // Un seul des dossiers rangés, puis le reste.
  await dansLaPage("document.querySelector('[id^=\"deplier-\"][id$=\"Factures\"]').click()");
  assert.ok((await texte()).includes('facture-telephone.pdf'), await texte());
  await photographier('historique.png');
  await dansLaPage("document.querySelector('[id^=\"annuler-dossier-\"][id$=\"Factures\"]').click()");
  await attendre(`${pret} && document.getElementById('bilan')?.textContent.startsWith('2 fichiers remis')`);
  assert.ok('Bureau/facture-telephone.pdf' in contenu() && 'Documents/Carnet/notes.txt' in contenu());
  await dansLaPage("document.querySelector('[id^=\"annuler-\"]:not([id^=\"annuler-dossier-\"])').click()");
  await attendre(`${pret} && document.getElementById('bilan') && !document.querySelector('[id^="annuler-"]')`);
  const attendu = { ...avant };
  if (jetes) delete attendu['Téléchargements/photo - Copie.jpg'];
  assert.deepEqual(contenu(), attendu, "L'annulation n'a pas tout remis en place");

  // Tout décocher, choisir un seul dossier, le ranger, puis l'annuler : les autres sont toujours proposés, à chaque moment.
  await dansLaPage("document.getElementById('menu-accueil').click()");
  const proposes = () => dansLaPage("document.getElementById('compte').textContent").then((compte) => Number(compte.split(' sur ')[1]));
  const audepart = await proposes();
  assert.ok(audepart > 20, await texte());
  if (await dansLaPage("document.getElementById('tout').textContent") === 'Tout cocher') await dansLaPage("document.getElementById('tout').click()");
  await dansLaPage("document.getElementById('tout').click()");
  await dansLaPage("document.getElementById('carte-Documents > Factures').click()");
  await dansLaPage("document.getElementById('analyser').click()");
  await attendre(`${pret} && document.getElementById('ranger')?.textContent === 'Ranger (2 fichiers)'`);
  await dansLaPage("document.getElementById('ranger').click()");
  await attendre(`${pret} && document.getElementById('bilan')?.textContent.startsWith('2 fichiers rangés')`);
  assert.equal(await proposes(), audepart - 2);
  await dansLaPage("document.getElementById('menu-historique').click()");
  await dansLaPage("document.querySelector('[id^=\"annuler-dossier-\"][id$=\"Factures\"]').click()");
  await attendre(`${pret} && document.getElementById('bilan')?.textContent.startsWith('2 fichiers remis')`);
  assert.deepEqual(contenu(), attendu, "L'annulation du dossier n'a pas tout remis en place");
  assert.deepEqual(fs.readdirSync(path.join(racine, 'Documents')), [], 'Des dossiers vides sont restés');
  for (const ecran of ['accueil', 'apercu']) {
    await dansLaPage(`document.getElementById('menu-${ecran}').click()`);
    assert.equal(await proposes(), audepart, `Des propositions ont disparu : ${ecran}`);
  }
}

app.on('web-contents-created', (_evenement, page) => {
  const erreurs = [];
  page.on('console-message', ({ level, message }) => { if (level === 'error') erreurs.push(message); });
  page.once('did-finish-load', async () => {
    let code = 0;
    try {
      await verifier(page);
      assert.deepEqual(erreurs, []);
      console.log('Fenêtre vérifiée : tout va bien.');
    } catch (erreur) {
      console.error(erreur);
      code = 1;
    }
    app.exit(code);
  });
});

require('../src/main');
