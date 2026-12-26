// Point de départ de Tribio : ouvre la fenêtre de l'application.
const { app, BrowserWindow, Menu } = require('electron');
const path = require('node:path');

// Tout reste sur le PC : on coupe l'accès au réseau de toute l'application.
// Sans cela, Electron télécharge par exemple un dictionnaire d'orthographe.
app.commandLine.appendSwitch('host-resolver-rules', 'MAP * ~NOTFOUND');
app.commandLine.appendSwitch('no-proxy-server');

function ouvrirFenetre() {
  const fenetre = new BrowserWindow({
    width: 1000,
    height: 700,
    minWidth: 720,
    minHeight: 520,
    title: 'Tribio',
    backgroundColor: '#f6f7f9',
    show: false,
    webPreferences: {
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

  // On attend que la page soit prête pour éviter un flash blanc.
  fenetre.once('ready-to-show', () => fenetre.show());
  fenetre.loadFile(path.join(__dirname, 'interface', 'index.html'));
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  ouvrirFenetre();
});

app.on('window-all-closed', () => app.quit());
