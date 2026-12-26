// Met Tribio à jour depuis les versions publiées sur GitHub. C'est le seul usage d'Internet de l'application.
// L'adresse du dépôt est dans package.json (« build.publish »), avec les adresses autorisées (« misesAJour »).
// Tribio demande seulement s'il existe une version plus récente : rien sur l'utilisateur ni sur ses fichiers.
const { app, session } = require('electron');
const { misesAJour } = require('../../package.json');

const ATTENTE = 6 * 60 * 60 * 1000; // si Tribio reste ouvert, il redemande toutes les six heures

// Coupe l'accès au réseau, sauf vers GitHub. À appeler avant que l'application soit prête.
// Sans cela, Electron télécharge par exemple un dictionnaire d'orthographe.
function limiterReseau() {
  app.commandLine.appendSwitch('host-resolver-rules', ['MAP * ~NOTFOUND', ...misesAJour.adresses.map((a) => `EXCLUDE ${a}`)].join(', '));
  app.commandLine.appendSwitch('no-proxy-server');
}

// La fenêtre, elle, n'a aucun accès à Internet, même vers GitHub.
function isolerFenetre() {
  session.defaultSession.webRequest.onBeforeRequest(
    { urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] },
    (_details, repondre) => repondre({ cancel: true }),
  );
}

/**
 * quandPrete : appelée avec le numéro de la nouvelle version, une fois téléchargée et contrôlée.
 * Elle s'installe à la fermeture de Tribio, ou tout de suite avec « installer ».
 */
function suivreMisesAJour(quandPrete) {
  const { autoUpdater } = require('electron-updater');
  autoUpdater.logger = null;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  // Par défaut, un numéro propre à chaque PC est envoyé : on met le même pour tout le monde.
  autoUpdater.requestHeaders = { 'x-user-staging-id': '00000000-0000-0000-0000-000000000000' };
  // Pas d'Internet, ou GitHub ne répond pas : Tribio marche sans, il réessaiera.
  autoUpdater.on('error', () => {});
  autoUpdater.on('update-downloaded', ({ version }) => quandPrete(version));

  const verifier = () => { autoUpdater.checkForUpdates().catch(() => {}); };
  verifier();
  setInterval(verifier, ATTENTE).unref();
  return {
    installer: () => autoUpdater.quitAndInstall(true, true), // sans question, puis rouvre Tribio
    remettreAPlusTard: () => { autoUpdater.autoInstallOnAppQuit = false; },
  };
}

module.exports = { limiterReseau, isolerFenetre, suivreMisesAJour };
