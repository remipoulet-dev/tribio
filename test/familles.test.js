// Tests des propositions de dossiers par famille, avec des fichiers inventés.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { proposerFamilles } = require('../src/tri/familles');
const { THEMES } = require('../src/tri/themes');
const { enMots } = require('../src/tri/noms');
const { creerReglesParDefaut } = require('../src/tri/regles-par-defaut');

const DOSSIERS = {
  images: 'C:\\Faux\\Images',
  documents: 'C:\\Faux\\Documents',
  videos: 'C:\\Faux\\Vidéos',
  musique: 'C:\\Faux\\Musique',
  telechargements: 'C:\\Faux\\Téléchargements',
};

const fichier = (nom, details = {}) => ({
  nom, dossier: 'C:\\Faux\\Bureau', taille: 100,
  estDossier: false, estLien: false, estCache: false, estSysteme: false, ...details,
});

function proposer(noms, regles = creerReglesParDefaut(), nomsDuCompte = []) {
  const fichiers = noms.map((n) => (typeof n === 'string' ? fichier(n) : n));
  return proposerFamilles({ fichiers, regles, dossiers: DOSSIERS, nomsDuCompte });
}

const nomsDe = (proposition) => proposition.membres.map((m) => m.fichier.nom);
const resume = (propositions) => propositions.map((p) => [p.id, p.base, p.membres.length]);
const classer = (noms, nomsDuCompte) => Object.fromEntries(proposer(noms, undefined, nomsDuCompte).map((p) => [p.id, nomsDe(p)]));

test('des fichiers qui partagent un mot forment une famille', () => {
  const propositions = proposer(['chorale-concert.jpg', 'Chorale 2026.png', 'notre_chorale.jpg', 'chat.jpg']);
  assert.deepEqual(resume(propositions), [['Chorale', 'images', 3]]);
});

test('il faut au moins trois fichiers', () => {
  assert.deepEqual(proposer(['chorale 1.jpg', 'chorale 2.jpg', 'chat.jpg']), []);
});

test('à nombre égal, le nom le plus précis est choisi, avec ses accents', () => {
  const propositions = proposer(['stage été Lyon.pdf', 'stage_ete_lyon 2.pdf', 'StageÉtéLyon-3.pdf']);
  assert.deepEqual(resume(propositions), [['Stage Été Lyon', 'documents', 3]]);
});

test('le singulier et le pluriel vont ensemble', () => {
  const propositions = proposer(['poeme hiver.pdf', 'poemes mer.pdf', 'poemes nuit.pdf']);
  assert.deepEqual(resume(propositions), [['Poeme', 'documents', 3]]);
});

test('une famille de types mélangés va dans Documents', () => {
  const propositions = proposer(['mariage liste.xlsx', 'mariage salle.jpg', 'mariage danse.mp4']);
  assert.deepEqual(resume(propositions), [['Mariage', 'documents', 3]]);
});

test('un fichier n’est que dans une seule famille', () => {
  const propositions = proposer([
    'chorale concert.pdf', 'chorale partition.pdf', 'chorale planning.pdf', 'chorale concert 2.pdf',
    'concert billet.pdf', 'concert affiche.pdf', 'concert programme.pdf',
  ]);
  const noms = propositions.flatMap(nomsDe);
  assert.equal(new Set(noms).size, noms.length);
  assert.deepEqual(resume(propositions), [['Concert', 'documents', 5]]);
});

test('les mots vagues, les dates et les numéros ne font pas une famille', () => {
  assert.deepEqual(proposer(['IMG_2026_01.jpg', 'IMG_2026_02.jpg', 'IMG_2026_03.jpg']), []);
  assert.deepEqual(proposer(['Capture d’écran 1.png', 'Capture d’écran 2.png', 'Capture d’écran 3.png']), []);
  assert.deepEqual(proposer(['mars a.pdf', 'mars b.pdf', 'mars c.pdf']), []);
});

test('un mot qui ressemble n’entre pas dans la famille', () => {
  const [port] = proposer(['port a.jpg', 'port b.jpg', 'port c.jpg', 'portugal.jpg']);
  assert.deepEqual(nomsDe(port), ['port a.jpg', 'port b.jpg', 'port c.jpg']);
});

test('protections, exceptions et règles existantes sont respectées', () => {
  const regles = creerReglesParDefaut();
  regles.exceptions.noms = ['chorale 1.pdf'];
  assert.deepEqual(proposer([
    'chorale 1.pdf', 'chorale 2.pdf', 'chorale 3.pdf', 'chorale.lnk', fichier('chorale 4.pdf', { estCache: true }),
  ], regles), []);
  assert.deepEqual(proposer(['facture edf 1.pdf', 'facture edf 2.pdf', 'facture edf 3.pdf']), []);
});

test('des types tous inconnus ne sont pas proposés', () => {
  assert.deepEqual(proposer(['projet a.xyz', 'projet b.xyz', 'projet c.xyz']), []);
});

test('des mots différents sur un même sujet forment une famille, dès deux fichiers', () => {
  const propositions = proposer(['plage.jpg', 'Hôtel réservation.pdf', 'billets-de-train.pdf', 'CV.pdf', 'lettre_de_motivation.docx', 'chat.jpg']);
  assert.deepEqual(resume(propositions), [['Vacances', 'documents', 3], ["Recherche d'emploi", 'documents', 2]]);
  assert.deepEqual(proposer(['plage.jpg', 'chat.jpg']), []);
});

test('un mot qui ressemble ne fait pas entrer dans un sujet', () => {
  const [cours] = proposer(['cours.pdf', 'exposé.pdf', 'courses.pdf']);
  assert.deepEqual(nomsDe(cours), ['cours.pdf', 'exposé.pdf']);
});

test('avec deux sujets possibles, le plus précis gagne, sinon le premier de la liste', () => {
  assert.deepEqual(classer(['plage.jpg', 'hotel.pdf', 'voyage cours.pdf', 'exposé.pdf', 'devoirs.pdf', 'chat.jpg', 'anglais devoir voyage.pdf']), {
    Vacances: ['plage.jpg', 'hotel.pdf', 'voyage cours.pdf'], Cours: ['exposé.pdf', 'devoirs.pdf', 'anglais devoir voyage.pdf'],
  });
});

test('les cours sont rangés par matière, pas au nom de l’élève', () => {
  assert.deepEqual(classer([
    'Anglais DS BTS BLANC Camille Durand.docx', 'anglais Camille Durand.docx', 'CEJM Camille Durand 4 mai.docx', 'CEJM DS 14.10.docx',
    'BTS SIO épreuve écrite Camille Durand.pdf', 'BTS blanc sujet.pdf', 'TP à rendre.docx', 'Français Lyon.docx', 'français synthèse Camille.docx',
    'La virtualisation.docx', 'diaporama-veille.pdf', 'Active Directory.docx',
  ]), {
    Cours: ['BTS blanc sujet.pdf', 'TP à rendre.docx'],
    'Cours\\Anglais': ['Anglais DS BTS BLANC Camille Durand.docx', 'anglais Camille Durand.docx'],
    'Cours\\Français': ['Français Lyon.docx', 'français synthèse Camille.docx'],
    'Cours\\CEJM': ['CEJM Camille Durand 4 mai.docx', 'CEJM DS 14.10.docx'],
    'Cours\\Informatique': ['BTS SIO épreuve écrite Camille Durand.pdf', 'La virtualisation.docx', 'diaporama-veille.pdf', 'Active Directory.docx'],
  });
});

test('un sous-dossier n’est pas créé pour un seul fichier', () => {
  assert.deepEqual(classer(['cours maths.pdf', 'exposé svt.pdf']), { Cours: ['cours maths.pdf', 'exposé svt.pdf'] });
});

test('un mot à double sens ne suffit pas, sauf avec un indice ou beaucoup de cours', () => {
  assert.deepEqual(classer(['histoire du soir.pdf', 'réseau.docx', 'notre histoire.pdf', 'serveur.txt']), {});
  assert.deepEqual(classer(['histoire chapitre 2.pdf', 'philo sujet 4.docx']), { Cours: ['histoire chapitre 2.pdf', 'philo sujet 4.docx'] });
  const { Cours, 'Cours\\Informatique': informatique } = classer(['cours a.pdf', 'TP b.pdf', 'devoir c.pdf', 'réseau.docx', 'serveur.txt', 'réseau.png']);
  assert.deepEqual([Cours, informatique], [['cours a.pdf', 'TP b.pdf', 'devoir c.pdf'], ['réseau.docx', 'serveur.txt']]);
});

test('les papiers administratifs sont reconnus, et les sujets plus précis passent avant', () => {
  assert.deepEqual(classer([
    '1234567_Demande_pieces_justificatives_V1.PDF', 'attestation-domicile.pdf', 'ACCORD-PREALABLE-CONVENTION.pdf', 'contrat téléphone.pdf', 'cerfa.pdf',
    'fiche de paie mars.pdf', 'contrat de travail.pdf', 'convention de stage.pdf', 'rapport_de_stage.docx',
  ]), {
    Travail: ['fiche de paie mars.pdf', 'contrat de travail.pdf'],
    'Papiers administratifs': ['cerfa.pdf'],
    'Papiers administratifs\\Contrats et conventions': ['ACCORD-PREALABLE-CONVENTION.pdf', 'contrat téléphone.pdf'],
    'Papiers administratifs\\Attestations et justificatifs': ['1234567_Demande_pieces_justificatives_V1.PDF', 'attestation-domicile.pdf'],
    Cours: [],
    'Cours\\Stage': ['convention de stage.pdf', 'rapport_de_stage.docx'],
  });
});

test('un nom de personne ne fait jamais un dossier', () => {
  assert.deepEqual(classer(['Camille Durand a.pdf', 'Camille Durand b.pdf', 'Camille Durand c.pdf']), {});
  assert.deepEqual(classer(['xavion 1.pdf', 'Xavion 2.pdf', 'xavion 3.pdf']), { Xavion: ['xavion 1.pdf', 'Xavion 2.pdf', 'xavion 3.pdf'] });
  assert.deepEqual(classer(['xavion 1.pdf', 'Xavion 2.pdf', 'xavion 3.pdf'], ['xavio']), {});
  assert.deepEqual(classer(['xavion 1.pdf', 'Xavion 2.pdf', 'xavion 3.pdf'], ['xaviond']), {});
  assert.deepEqual(classer(['a.b@exemple.fr.txt', 'c.d@exemple.fr.txt', 'e.f@exemple.fr.txt']), {});
  assert.deepEqual(classer(['chorale Camille 1.pdf', 'chorale Camille 2.pdf', 'Camille chorale.pdf']), { Chorale: ['chorale Camille 1.pdf', 'chorale Camille 2.pdf', 'Camille chorale.pdf'] });
});

test('un installateur n’entre dans aucun sujet', () => {
  assert.deepEqual(classer(['python cours.exe', 'cours a.pdf', 'cours b.pdf']), { Cours: ['cours a.pdf', 'cours b.pdf'] });
});

test('les listes de mots sont écrites comme le moteur les lit', () => {
  const mots = THEMES.flatMap((t) => [t, ...(t.sousDossiers ?? [])]).flatMap((t) => [...(t.mots ?? []), ...(t.fragiles ?? []), ...(t.indices ?? [])]);
  assert.deepEqual(mots.filter((mot) => mot !== enMots(mot)), []);
});

const le = (annee, mois, jour) => new Date(annee, mois - 1, jour, 10).getTime();
const date = (nom, ...jour) => fichier(nom, { modifieLe: le(...jour) });

test('un document du même moment qu’un cours aide à le reconnaître, mais la date seule ne suffit pas', () => {
  const autour = (jour) => classer([
    date('cours a.pdf', 2025, 3, 10), date('réseau.docx', 2025, 3, jour), date('courrier.docx', 2025, 3, 10),
  ]);
  assert.deepEqual(autour(12), { Cours: [], 'Cours\\2024-2025': ['cours a.pdf', 'réseau.docx'] });
  assert.deepEqual(autour(28), {});
});

test('les cours vont par année scolaire, puis par matière, même avec peu de fichiers', () => {
  const propositions = proposer([
    'anglais 16.11.2023.docx', 'anglais 20241105.docx', 'maths 3 mars 2025.docx', date('maths.docx', 2024, 10, 2), 'anglais.docx', 'TP.docx', 'cours 2024-2025.pdf',
  ]);
  assert.deepEqual(Object.fromEntries(propositions.map((p) => [p.id, nomsDe(p)])), {
    Cours: ['TP.docx'], 'Cours\\Anglais': ['anglais.docx'],
    'Cours\\2023-2024': [], 'Cours\\2023-2024\\Anglais': ['anglais 16.11.2023.docx'],
    'Cours\\2024-2025': ['cours 2024-2025.pdf'], 'Cours\\2024-2025\\Anglais': ['anglais 20241105.docx'],
    'Cours\\2024-2025\\Maths': ['maths 3 mars 2025.docx', 'maths.docx'],
  });
  // Seule la date écrite dans le nom est sûre.
  assert.deepEqual(propositions.at(-1).membres.map((m) => m.dateSure), [true, false]);
});

test('les papiers de la banque sont séparés par année quand il y en a beaucoup', () => {
  const noms = [2024, 2025].flatMap((annee) => [1, 2, 3, 4].map((mois) => `relevé de compte ${annee}-0${mois}-05.pdf`));
  assert.deepEqual(Object.keys(classer(noms.slice(0, 7))), ['Banque']);
  assert.deepEqual(classer(noms), { Banque: [], 'Banque\\2024': noms.slice(0, 4), 'Banque\\2025': noms.slice(4) });
});

test('un dossier déjà rangé n’est plus proposé, sauf pour le ranger mieux', () => {
  const dedans = (nom) => fichier(nom, { dossier: 'C:\\Faux\\Documents\\Cours' });
  assert.deepEqual(classer([dedans('cours a.pdf'), dedans('TP b.pdf')]), {});
  assert.deepEqual(Object.keys(classer([dedans('cours a.pdf'), dedans('anglais 1.pdf'), dedans('anglais 2.pdf')])), ['Cours', 'Cours\\Anglais']);
});

test('les photos sans sujet sont rangées par année, puis par mois si elles sont nombreuses', () => {
  const photos = (nombre, mois) => Array.from({ length: nombre }, (_, i) => `IMG_2024${mois}${String(i + 1).padStart(2, '0')}_1200.jpg`);
  assert.deepEqual(classer(photos(9, '07')), {});
  assert.deepEqual(Object.keys(classer(photos(12, '07'))), ['2024']);
  assert.deepEqual(resume(proposer([...photos(12, '07'), ...photos(9, '08'), 'IMG_20230101.jpg'])), [
    ['2024', 'images', 0], ['2024\\07 juillet', 'images', 12], ['2024\\08 août', 'images', 9],
  ]);
  const regles = creerReglesParDefaut();
  regles.types.find((t) => t.nom === 'Images').destination = { base: 'images', sousDossier: 'Photos' };
  assert.deepEqual(proposer(photos(12, '07'), regles).map((p) => [p.prefixe, p.id]), [['Photos', '2024']]);
});
