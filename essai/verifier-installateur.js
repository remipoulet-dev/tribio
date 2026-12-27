// « npm run test:installateur », sous Windows : installe Tribio, l'ouvre comme un utilisateur,
// passe en mode essai, range et annule de faux fichiers, puis désinstalle. À lancer seulement sur une machine d'essai.
const assert = require('node:assert/strict');
const { execFileSync, spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { attendre, dansLaPage, PORT } = require('./outils-installateur');

async function essayerTribio(programme, options = []) {
  spawn(programme, [...options, `--remote-debugging-port=${PORT}`], { detached: true, stdio: 'ignore' }).unref();
  await attendre('le guide', () => dansLaPage("Boolean(document.getElementById('choix-essai'))"));
  await dansLaPage("setTimeout(() => document.getElementById('choix-essai').click())");
  await attendre('le mode essai', () => dansLaPage("Boolean(document.getElementById('quitter-essai') && document.getElementById('guide-suite'))"));

  const bilan = await dansLaPage(`(async () => {
    const { deplacements, essai } = await window.tribio.analyser({});
    let vues = 0; // images reconnues à ce qu'elles montrent
    for (let i = 0; i < 120 && vues === 0; i += 1) {
      await new Promise((suite) => { setTimeout(suite, 500); });
      vues = (await window.tribio.apercu({})).deplacements.filter((d) => d.regle.vu).length;
    }
    const { lot, ranges, refus } = await window.tribio.ranger(deplacements.map((d) => d.source), []);
    const annulation = await window.tribio.annuler(lot);
    return { essai, vues, prevus: deplacements.length, ranges, refus, remis: annulation.remis };
  })()`);
  console.log(bilan);
  assert.equal(bilan.essai, true);
  assert.ok(bilan.prevus > 15);
  assert.ok(bilan.vues >= 2, "Les images n'ont pas été reconnues");
  assert.deepEqual([bilan.ranges, bilan.remis, bilan.refus], [bilan.prevus, bilan.prevus, []]);
  await dansLaPage('setTimeout(() => window.close())');
  await attendre('la fermeture', () => fetch(`http://127.0.0.1:${PORT}/json`).then(() => false, () => true));
}

async function verifier() {
  const dist = path.join(__dirname, '..', 'dist');
  const installateur = path.join(dist, fs.readdirSync(dist).find((nom) => /^Tribio-Setup-.*\.exe$/.test(nom)));
  const dossier = path.join(process.env.LOCALAPPDATA, 'Programs', 'Tribio');
  const programme = path.join(dossier, 'Tribio.exe');
  const raccourci = path.join(process.env.APPDATA, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Tribio.lnk');

  execFileSync(installateur, ['/S']);
  await attendre("l'installation", () => fs.existsSync(programme) && fs.existsSync(raccourci));
  console.log('Installé.');
  await essayerTribio(programme);
  execFileSync(path.join(dossier, 'Uninstall Tribio.exe'), ['/S']);
  await attendre('la désinstallation', () => !fs.existsSync(programme) && !fs.existsSync(raccourci));
  console.log('Installateur vérifié : tout va bien.');
}

// « node essai/verifier-installateur.js programme options » essaie un programme sans l'installer.
const [programme, ...options] = process.argv.slice(2);
(programme ? essayerTribio(programme, options) : verifier()).then(() => process.exit(0), (erreur) => {
  console.error(erreur);
  process.exit(1);
});
