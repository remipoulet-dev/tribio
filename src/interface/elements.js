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
  auto: 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 17v4M17 19h4',
  perso: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5v5M8 14.5v5',
  dossier: 'M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  fleche: 'M4 12h16M14 6l6 6-6 6',
  cadenas: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  images: 'M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 4M15.5 9h.01',
  documents: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
  videos: 'M3 6h12v12H3zM15 10.5l6-3v9l-6-3',
  musique: 'M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
  installateurs: 'M12 3v11M7.5 10l4.5 4.5 4.5-4.5M4 17v4h16v-4',
  archives: 'M4 4h16v5H4zM5 9v11h14V9M10 13h4',
  autre: 'M6 3h8l4 4v14H6zM14 3v4h4',
};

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

export const tuile = (nom) => el('span', { className: 'tuile' }, icone(nom));
