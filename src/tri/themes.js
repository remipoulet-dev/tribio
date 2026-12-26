// Sujets courants : des mots différents qui parlent de la même chose.
// Cette liste est dans l'application, rien n'est demandé à Internet.
// Mots écrits sans accent ni majuscule. À égalité, le premier sujet de la liste gagne.
//
// mots : suffisent à eux seuls.
// fragiles : ont aussi un autre sens (« histoire »). Ils ne comptent qu'avec un indice dans le nom,
//   ou si l'utilisateur a déjà plusieurs documents sûrs sur ce sujet.
// indices : ne disent pas grand-chose seuls (« chapitre »), mais confirment les mots fragiles.
// sousDossiers : créés seulement s'ils contiennent plusieurs fichiers. « enDernier » : si aucun autre ne convient.
// motsCommuns : les sortes sont trouvées dans les noms (« facture edf 1 » et « facture edf 2 » → EDF).
// plan : l'ordre des sous-dossiers. ['annee', 'sorte'] donne « Travail > 2025 > Fiches de paie ».
//   Une année n'est créée que s'il y a assez de fichiers, sauf avec « anneeToujours ».
// anneeScolaire : « 2024-2025 » au lieu de « 2025 ».
const THEMES = [
  {
    nom: 'Vacances',
    plan: ['annee', 'sorte'],
    motsCommuns: true,
    mots: ['vacances', 'voyage', 'plage', 'hotel', 'valise', 'camping', 'airbnb', 'billet train', 'billet de train', 'billets train', 'billets de train', 'billet avion', 'billet d avion', 'billets avion', 'billets d avion', 'carte embarquement', 'carte d embarquement'],
  },
  {
    nom: "Recherche d'emploi",
    plan: ['annee'],
    mots: ['cv', 'curriculum vitae', 'lettre motivation', 'lettre de motivation', 'candidature', 'entretien embauche', 'entretien d embauche', 'offre emploi', 'offre d emploi'],
  },
  {
    nom: 'Travail',
    plan: ['annee', 'sorte'],
    mots: ['arret de travail', 'rapport activite', 'rapport d activite'],
    indices: ['entreprise', 'employeur', 'salarie', 'collegue', 'client', 'bureau', 'equipe'],
    sousDossiers: [
      { nom: 'Fiches de paie', mots: ['bulletin de paie', 'bulletin paie', 'bulletins de paie', 'bulletin de salaire', 'bulletin salaire', 'fiche de paie', 'fiche paie', 'fiches de paie'] },
      { nom: 'Contrats', mots: ['contrat de travail', 'contrat travail', 'avenant au contrat de travail', 'promesse embauche', 'promesse d embauche'] },
      { nom: 'Réunions', mots: ['compte rendu de reunion', 'compte rendu reunion', 'cr reunion', 'ordre du jour'], fragiles: ['reunion', 'compte rendu'] },
      { nom: 'Notes de frais', mots: ['note de frais', 'notes de frais', 'note frais', 'frais professionnel'] },
      { nom: 'Congés', mots: ['demande de conge', 'demande conge', 'conges payes'], fragiles: ['conge'] },
      { nom: 'Plannings', mots: ['planning travail', 'planning equipe'], fragiles: ['planning'] },
    ],
  },
  {
    nom: 'École',
    plan: ['annee', 'sorte'],
    anneeScolaire: true,
    mots: [
      'cantine', 'periscolaire', 'carnet de correspondance', 'bulletin scolaire', 'fournitures scolaires', 'liste de fournitures', 'sortie scolaire',
      'parents d eleves', 'parents eleves', 'centre de loisirs', 'creche', 'assistante maternelle', 'reunion parents', 'kermesse',
    ],
    motsCommuns: true,
  },
  {
    nom: 'Factures',
    plan: ['annee', 'sorte'],
    mots: ['facture', 'invoice'],
    motsCommuns: true, // les fournisseurs
  },
  {
    nom: 'Achats',
    plan: ['annee'],
    mots: ['bon de commande', 'confirmation de commande', 'confirmation commande', 'devis', 'garantie', 'ticket de caisse', 'bon de livraison', 'etiquette retour', 'bon de retour'],
  },
  {
    nom: 'Logement',
    plan: ['annee'],
    mots: ['loyer', 'bail', 'quittance', 'appartement', 'etat des lieux', 'contrat de location'],
  },
  {
    nom: 'Santé',
    plan: ['annee'],
    mots: ['ordonnance', 'mutuelle', 'vaccin', 'carte vitale', 'certificat medical', 'prise de sang'],
  },
  {
    nom: 'Banque',
    plan: ['annee'],
    mots: ['releve compte', 'releve de compte', 'releve bancaire', 'rib', 'virement'],
  },
  {
    nom: 'Impôts',
    plan: ['annee'],
    mots: ['impot', 'avis imposition', 'avis d imposition', 'declaration de revenus', 'declaration revenus'],
  },
  {
    nom: 'Voiture',
    plan: ['annee'],
    mots: ['voiture', 'carte grise', 'controle technique', 'permis de conduire'],
  },
  {
    nom: 'Recettes',
    mots: ['recette', 'cuisine'],
  },
  {
    nom: "Modes d'emploi",
    mots: ['notice', 'mode emploi', 'mode d emploi', 'manuel utilisateur', 'manuel utilisation', 'manuel d utilisation', 'guide utilisateur', 'guide utilisation', 'guide d utilisation'],
  },
  {
    nom: 'Papiers administratifs',
    plan: ['sorte', 'annee'],
    mots: ['formulaire', 'cerfa', 'procuration', 'autorisation', 'dossier inscription', 'dossier d inscription', 'inscription', 'cpam', 'caf'],
    sousDossiers: [
      { nom: 'Assurances', mots: ['assurance', 'constat amiable', 'responsabilite civile'] },
      { nom: 'Contrats et conventions', mots: ['contrat', 'convention', 'avenant', 'accord prealable', 'resiliation'] },
      { nom: 'Attestations et justificatifs', mots: ['attestation', 'justificatif', 'justificative', 'certificat'] },
      {
        nom: "Papiers d'identité",
        mots: ['passeport', 'carte identite', 'carte d identite', 'piece identite', 'piece d identite', 'acte de naissance', 'livret de famille', 'titre de sejour'],
      },
    ],
  },
  {
    nom: 'Cours',
    plan: ['annee', 'sorte'],
    anneeScolaire: true,
    anneeToujours: true,
    mots: [
      'cours', 'expose', 'revision', 'devoir', 'dissertation', 'interro', 'interrogation', 'controle continu', 'td', 'tp',
      'bts', 'dut', 'baccalaureat', 'cap blanc', 'grand oral', 'fiche de revision', 'fiches de revision',
    ],
    indices: [
      'ds', 'dm', 'dst', 'bac', 'brevet', 'chapitre', 'lecon', 'exercice', 'corrige', 'correction', 'epreuve', 'evaluation', 'controle', 'partiel',
      'oral', 'sujet', 'sequence', 'seance', 'semestre', 'trimestre', 'vocabulaire', 'grammaire', 'fiche', 'synthese', 'diaporama',
      'seconde', 'terminale', 'lycee', 'college', 'universite', 'licence', 'master', 'prof', 'professeur',
    ],
    sousDossiers: [
      {
        nom: 'Stage',
        mots: ['rapport de stage', 'rapport stage', 'convention de stage', 'convention stage', 'attestation de stage', 'attestation stage', 'journal de stage', 'soutenance de stage'],
        fragiles: ['stage', 'alternance'],
      },
      { nom: 'Anglais', mots: ['anglais'], fragiles: ['english', 'toeic', 'toefl'] },
      { nom: 'Espagnol', fragiles: ['espagnol'] },
      { nom: 'Allemand', fragiles: ['allemand'] },
      { nom: 'Italien', fragiles: ['italien'] },
      { nom: 'Français', fragiles: ['francais', 'litterature', 'commentaire compose'] },
      { nom: 'Culture générale', mots: ['culture generale et expression', 'cge'], fragiles: ['culture generale', 'culture general', 'culture g'] },
      { nom: 'Maths', mots: ['maths', 'mathematique'], fragiles: ['math', 'algebre', 'geometrie', 'statistique', 'probabilite'] },
      { nom: 'Physique-chimie', mots: ['physique chimie'], fragiles: ['physique', 'chimie'] },
      { nom: 'SVT', mots: ['svt'], fragiles: ['biologie', 'geologie'] },
      { nom: 'Histoire-géo', mots: ['histoire geo', 'histoire geographie', 'hggsp'], fragiles: ['histoire', 'geographie', 'geo', 'geopolitique'] },
      { nom: 'Philosophie', fragiles: ['philosophie', 'philo'] },
      { nom: 'CEJM', mots: ['cejm', 'cejma'] },
      { nom: 'Droit', fragiles: ['droit', 'juridique'] },
      { nom: 'Économie', fragiles: ['economie', 'eco', 'ses'] },
      { nom: 'Gestion', fragiles: ['gestion', 'comptabilite', 'compta', 'management', 'marketing'] },
      {
        nom: 'Informatique',
        mots: ['veille technologique', 'veille informatique', 'packet tracer'],
        fragiles: [
          'informatique', 'veille', 'sio', 'reseau', 'reseaux', 'virtualisation', 'virtualbox', 'vmware', 'hyper v', 'active directory', 'windows server',
          'gpo', 'dhcp', 'dns', 'vlan', 'cisco', 'linux', 'powershell', 'cybersecurite', 'serveur', 'base de donnees', 'bases de donnees', 'sql',
          'algorithme', 'algorithmique', 'programmation', 'python', 'java', 'javascript', 'php', 'html', 'css',
        ],
      },
      { nom: 'Examens', enDernier: true, mots: ['bts blanc', 'bac blanc', 'brevet blanc', 'examen blanc', 'annales'], fragiles: ['epreuve', 'examen', 'partiel'] },
    ],
  },
  {
    nom: 'Documents scannés',
    plan: ['annee'],
    seulement: 'documents', // pas les photos ni les vidéos
    mots: ['scan', 'scanned', 'scanner', 'numerisation', 'numerise', 'camscanner'],
  },
];

module.exports = { THEMES };
