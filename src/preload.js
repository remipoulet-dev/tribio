// Seul passage entre la fenêtre et le PC : ces quelques demandes, et rien d'autre.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('tribio', {
  analyser: (choix) => ipcRenderer.invoke('tribio:analyser', choix),
  apercu: (choix) => ipcRenderer.invoke('tribio:apercu', choix),
  changerMode: (mode) => ipcRenderer.invoke('tribio:changer-mode', mode),
  activerDossier: (id, actif) => ipcRenderer.invoke('tribio:activer-dossier', id, actif),
  ajouterDossier: () => ipcRenderer.invoke('tribio:ajouter-dossier'),
  retirerDossier: (id) => ipcRenderer.invoke('tribio:retirer-dossier', id),
});
