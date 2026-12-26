// Point de départ de Tribio : ouvre la fenêtre de l'application.
const { app, BrowserWindow, Menu, nativeTheme } = require('electron');
const path = require('node:path');
const { brancherActions, estOccupe } = require('./principal/actions');
const { installerFauxPc } = require('./principal/faux-pc');

const PAGE = path.join(__dirname, 'interface', 'index.html');

// Tout reste sur le PC : on coupe l'accès au réseau de toute l'application.
// Sans cela, Electron télécharge par exemple un dictionnaire d'orthographe.
app.commandLine.appendSwitch('host-resolver-rules', 'MAP * ~NOTFOUND');
app.commandLine.appendSwitch('no-proxy-server');

// « Tribio.exe --essai » : tout se passe dans un faux PC. À faire avant de lire les réglages.
const dossierEssai = process.argv.includes('--essai') ? installerFauxPc(app) : null;

function ouvrirFenetre() {
  const fenetre = new BrowserWindow({
    width: 1200,
    height: 820,
    minWidth: 720,
    minHeight: 520,
    title: 'Tribio',
    icon: path.join(__dirname, 'icone.ico'),
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#202020' : '#f3f3f3',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      // Sécurité : la page affichée n'a aucun accès direct au PC.
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  // Tribio n'affiche que ses propres pages : aucun lien ne peut ouvrir autre chose.
  fenetre.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  fenetre.webContents.on('will-navigate', (evenement) => evenement.preventDefault());

  // On ne ferme pas au milieu d'un rangement.
  fenetre.on('close', (evenement) => { if (estOccupe()) evenement.preventDefault(); });

  // On attend que la page soit prête pour éviter un flash blanc.
  fenetre.once('ready-to-show', () => fenetre.show());
  fenetre.loadFile(PAGE);
}

// Un seul Tribio ouvert à la fois : deux rangements en même temps mélangeraient l'historique.
if (app.requestSingleInstanceLock()) {
  app.on('second-instance', () => {
    const [fenetre] = BrowserWindow.getAllWindows();
    if (fenetre?.isMinimized()) fenetre.restore();
    fenetre?.focus();
  });
  app.whenReady().then(() => {
    app.setAppUserModelId('com.github.remipoulet-dev.tribio'); // le même que dans package.json
    Menu.setApplicationMenu(null);
    brancherActions(PAGE, dossierEssai);
    ouvrirFenetre();
  });
} else {
  app.quit();
}

app.on('window-all-closed', () => app.quit());
