// Seul passage entre la fenêtre et le PC : ces quelques demandes, et rien d'autre.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('tribio', {
  analyser: (choix) => ipcRenderer.invoke('tribio:analyser', choix),
  apercu: (choix) => ipcRenderer.invoke('tribio:apercu', choix),
  ranger: (coches, aJeter, enJeu) => ipcRenderer.invoke('tribio:ranger', coches, aJeter, enJeu),
  changerEssai: (essai) => ipcRenderer.invoke('tribio:changer-essai', essai),
  ouvrirEssai: () => ipcRenderer.invoke('tribio:ouvrir-essai'),
  reproposer: (source) => ipcRenderer.invoke('tribio:reproposer', source),
  miniature: (source, grande) => ipcRenderer.invoke('tribio:miniature', source, grande),
  historique: () => ipcRenderer.invoke('tribio:historique'),
  annuler: (idLot, idElement) => ipcRenderer.invoke('tribio:annuler', idLot, idElement),
  changerPreference: (nom, valeur) => ipcRenderer.invoke('tribio:changer-preference', nom, valeur),
  essayerMots: (mots) => ipcRenderer.invoke('tribio:essayer-mots', mots),
  changerRegles: (regles) => ipcRenderer.invoke('tribio:changer-regles', regles),
  activerDossier: (id, actif) => ipcRenderer.invoke('tribio:activer-dossier', id, actif),
  ajouterDossier: () => ipcRenderer.invoke('tribio:ajouter-dossier'),
  retirerDossier: (id) => ipcRenderer.invoke('tribio:retirer-dossier', id),
  versionPrete: () => ipcRenderer.invoke('tribio:version-prete'),
  quandVersionPrete: (action) => { ipcRenderer.on('tribio:version-prete', (_evenement, version) => action(version)); },
  quandImages: (action) => { ipcRenderer.on('tribio:images', (_evenement, etat) => action(etat)); },
  installerMiseAJour: () => ipcRenderer.invoke('tribio:installer-mise-a-jour'),
});
