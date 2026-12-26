// Petits outils pour fabriquer la page. Les noms de fichiers passent toujours par du texte
// simple, jamais par du HTML : un nom piégé ne peut donc rien exécuter.

export function el(balise, proprietes = {}, ...enfants) {
  const element = document.createElement(balise);
  for (const [nom, valeur] of Object.entries(proprietes)) {
    if (valeur === undefined || valeur === null) continue;
    if (nom.startsWith('on')) element.addEventListener(nom.slice(2), valeur);
    else if (nom in element && nom !== 'list') element[nom] = valeur;
    else element.setAttribute(nom, valeur);
  }
  element.append(...enfants.flat().filter((enfant) => enfant !== null && enfant !== undefined));
  return element;
}

const TRACES = {
  accueil: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  apercu: 'M4 6h10M4 12h10M4 18h6M15 17l2.5 2.5L22 14',
  historique: 'M12 4a8 8 0 1 1-7.5 5.2M4 4v5.5h5.5M12 8v4.5l3 2',
  corbeille: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6',
  cadenas: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  regles: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5v5M8 14.5v5',
  options: 'M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1',
  fleche: 'M4 12h16M14 6l6 6-6 6',
  gauche: 'M15 5l-7 7 7 7',
  droite: 'M9 5l7 7-7 7',
  haut: 'M5 15l7-7 7 7',
  bas: 'M5 9l7 7 7-7',
  loupe: 'M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM16 16l5 5',
  valide: 'M4 12l5 5L20 6',
  images: 'M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 4M15.5 9h.01',
  documents: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
  videos: 'M3 6h12v12H3zM15 10.5l6-3v9l-6-3',
  musique: 'M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
  installateurs: 'M12 3v11M7.5 10l4.5 4.5 4.5-4.5M4 17v4h16v-4',
  archives: 'M4 4h16v5H4zM5 9v11h14V9M10 13h4',
  autre: 'M6 3h8l4 4v14H6zM14 3v4h4',
  // Sujets connus (mêmes noms que dans src/tri/themes.js).
  Vacances: 'M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5',
  Cours: 'M2 9l10-5 10 5-10 5zM6 11.5V17c3 2.5 9 2.5 12 0v-5.5M22 9v6',
  "Recherche d'emploi": 'M3 8h18v12H3zM9 8V4h6v4M3 13h18',
  Logement: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  'Santé': 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  Banque: 'M3 9l9-5 9 5zM5 12v6M10 12v6M14 12v6M19 12v6M3 21h18',
  'Impôts': 'M5 3h14v18H5zM9 7h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01',
  Voiture: 'M3 17v-5l3-6h12l3 6v5zM3 12h18M7 17v2M17 17v2',
  Factures: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  Achats: 'M5 8h14l-1 13H6zM9 8V6a3 3 0 0 1 6 0v2',
  'École': 'M4 21V10l8-6 8 6v11zM10 21v-6h4v6M12 9.5h.01',
  Travail: 'M3 8h18v12H3zM9 8V4h6v4M3 13h18',
  "Modes d'emploi": 'M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14',
  'Papiers administratifs': 'M5 3h14v18H5zM8 7h8M8 11h8M13 16.5c1-2 2 1.5 3 0',
  'Documents scannés': 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M3 12h18',
  Recettes: 'M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21V3c-3 2-3.5 6-3 10h3',
};

export const aUnDessin = (nom) => Object.hasOwn(TRACES, nom);

export function icone(nom, taille = 22) {
  const espace = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(espace, 'svg');
  const attributs = {
    width: taille, height: taille, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
    'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true',
  };
  for (const [cle, valeur] of Object.entries(attributs)) svg.setAttribute(cle, valeur);
  const trace = document.createElementNS(espace, 'path');
  trace.setAttribute('d', TRACES[nom]);
  svg.append(trace);
  return svg;
}

// Le dossier de Windows, dessiné en CSS : jaune, ou à la couleur d'un type, avec un petit dessin.
export const dossierDessine = ({ dessin, couleur = '', taille = '' } = {}) => el('span', {
  className: `dossier-dessine ${couleur && `dossier-${couleur}`} ${taille}`, 'aria-hidden': 'true',
}, dessin ? icone(dessin) : null);
