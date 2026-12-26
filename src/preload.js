// Seul passage entre la fenêtre et le PC : ces quelques demandes, et rien d'autre.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('tribio', {
  analyser: (choix) => ipcRenderer.invoke('tribio:analyser', choix),
  apercu: (choix) => ipcRenderer.invoke('tribio:apercu', choix),
  ranger: (coches, aJeter) => ipcRenderer.invoke('tribio:ranger', coches, aJeter),
  historique: () => ipcRenderer.invoke('tribio:historique'),
  annuler: (idLot, idElement) => ipcRenderer.invoke('tribio:annuler', idLot, idElement),
  changerMode: (mode) => ipcRenderer.invoke('tribio:changer-mode', mode),
  changerCouleur: (couleur) => ipcRenderer.invoke('tribio:changer-couleur', couleur),
  changerRegles: (regles) => ipcRenderer.invoke('tribio:changer-regles', regles),
  activerDossier: (id, actif) => ipcRenderer.invoke('tribio:activer-dossier', id, actif),
  ajouterDossier: () => ipcRenderer.invoke('tribio:ajouter-dossier'),
  retirerDossier: (id) => ipcRenderer.invoke('tribio:retirer-dossier', id),
});
