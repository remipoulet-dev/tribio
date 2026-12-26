// « npm run test:mise-a-jour », sous Windows, après « npm run installateur » : installe un ancien Tribio (0.0.1),
// lui propose la version de « dist » depuis un faux GitHub sur ce PC, et vérifie qu'il se met à jour en gardant ses réglages.
// À lancer seulement sur une machine d'essai.
const assert = require('node:assert/strict');
const { execFileSync, spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { attendre, dansLaPage, PORT } = require('./outils-installateur');

const racine = path.join(__dirname, '..');
const dist = path.join(racine, 'dist');
const ancien = path.join(racine, 'dist-ancien');
const { build, version } = require('../package.json');

const dossier = path.join(process.env.LOCALAPPDATA, 'Programs', 'Tribio');
const programme = path.join(dossier, 'Tribio.exe');
const reglages = path.join(process.env.APPDATA, 'Tribio', 'reglages.json');
const installe = () => fs.existsSync(programme) && execFileSync('powershell.exe', [
  '-NoProfile', '-Command', '(Get-Item -LiteralPath $env:TRIBIO).VersionInfo.ProductVersion',
], { env: { ...process.env, TRIBIO: programme }, encoding: 'utf8' }).trim();
const ouverts = () => execFileSync('tasklist', ['/FI', 'IMAGENAME eq Tribio.exe', '/NH'], { encoding: 'utf8' }).includes('Tribio.exe');

// Le même Tribio, avec un vieux numéro et l'adresse du faux GitHub.
function fabriquerAncien(adresse) {
  const configuration = path.join(racine, 'dist-ancien.json');
  fs.writeFileSync(configuration, JSON.stringify({
    ...build,
    directories: { output: ancien },
    extraMetadata: { version: '0.0.1', misesAJour: { adresses: ['127.0.0.1'] } },
    publish: [{ provider: 'generic', url: adresse }],
  }));
  execFileSync(process.execPath, [
    require.resolve('electron-builder/cli.js'), '--win', '--publish', 'never', '--config', configuration,
  ], { cwd: racine, stdio: 'inherit' });
}

async function verifier() {
  const demandes = [];
  const serveur = http.createServer((demande, reponse) => {
    const nom = path.basename(decodeURIComponent(new URL(demande.url, 'http://x').pathname));
    demandes.push({ nom, identifiant: demande.headers['x-user-staging-id'] });
    const fichier = path.join(dist, nom);
    if (!fs.existsSync(fichier)) { reponse.writeHead(404).end(); return; }
    reponse.writeHead(200, { 'content-length': fs.statSync(fichier).size });
    fs.createReadStream(fichier).pipe(reponse);
  });
  await new Promise((suite) => { serveur.listen(0, '127.0.0.1', suite); });

  fabriquerAncien(`http://127.0.0.1:${serveur.address().port}`);
  execFileSync(path.join(ancien, 'Tribio-Setup-0.0.1.exe'), ['/S']);
  await attendre("l'installation", () => installe()?.startsWith('0.0.1'));
  spawn(programme, [`--remote-debugging-port=${PORT}`], { detached: true, stdio: 'ignore' }).unref();
  await attendre('la fenêtre', () => dansLaPage("window.tribio.changerPreference('couleur', 'orange').then(() => true)"));
  await attendre('la nouvelle version', () => dansLaPage("Boolean(document.getElementById('redemarrer'))"), 240);
  console.log(await dansLaPage("document.getElementById('mise-a-jour').textContent"));
  assert.ok(installe().startsWith('0.0.1'), 'Installé sans attendre');

  await dansLaPage("setTimeout(() => document.getElementById('redemarrer').click())");
  await attendre('la mise à jour', () => installe()?.startsWith(version), 240);
  await attendre('la réouverture', ouverts);
  assert.equal(JSON.parse(fs.readFileSync(reglages, 'utf8')).couleur, 'orange', 'Les réglages ont été perdus');
  assert.ok(demandes.every((d) => /^0[0-]+$/.test(d.identifiant ?? '0')), 'Un numéro propre au PC est envoyé');
  serveur.close();

  execFileSync('taskkill', ['/IM', 'Tribio.exe', '/F']);
  execFileSync(path.join(dossier, 'Uninstall Tribio.exe'), ['/S']);
  await attendre('la désinstallation', () => !fs.existsSync(programme));
  console.log(`Mise à jour vérifiée : de 0.0.1 à ${version}, réglages gardés.`);
}

verifier().then(() => process.exit(0), (erreur) => {
  console.error(erreur);
  process.exit(1);
});
