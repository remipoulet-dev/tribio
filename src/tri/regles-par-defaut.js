// Règles de tri au premier lancement. L'utilisateur peut tout modifier dans l'écran Règles.
//
// Une destination ne contient jamais de chemin en dur : « base » désigne un dossier
// dont l'emplacement sera demandé à Windows, « sousDossier » est facultatif.

function creerReglesParDefaut() {
  return {
    // Fichiers à laisser en place, quoi que disent les autres règles.
    exceptions: { noms: [], extensions: [] },

    // Mots cherchés dans le nom. Si plusieurs conviennent, le premier de la liste gagne.
    mots: [
      { mot: 'facture', destination: { base: 'documents', sousDossier: 'Factures' } },
    ],

    types: [
      {
        nom: 'Images',
        extensions: ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'heic', 'heif', 'tif', 'tiff', 'svg', 'avif'],
        destination: { base: 'images' },
      },
      {
        nom: 'Documents',
        extensions: [
          'pdf',
          'doc', 'docx', 'docm', 'odt', 'rtf',
          'xls', 'xlsx', 'xlsm', 'ods', 'csv',
          'ppt', 'pptx', 'pptm', 'pps', 'ppsx', 'odp',
          'txt',
        ],
        destination: { base: 'documents' },
      },
      {
        nom: 'Vidéos',
        extensions: ['mp4', 'mov', 'avi', 'mkv', 'wmv', 'webm', 'm4v', 'mpg', 'mpeg', '3gp'],
        destination: { base: 'videos' },
      },
      {
        nom: 'Musique',
        extensions: ['mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a', 'wma', 'opus'],
        destination: { base: 'musique' },
      },
      {
        nom: 'Installateurs',
        extensions: ['exe', 'msi'],
        destination: { base: 'telechargements', sousDossier: 'Installateurs' },
      },
      {
        nom: 'Archives',
        extensions: ['zip', 'rar', '7z'],
        destination: { base: 'telechargements', sousDossier: 'Archives' },
      },
    ],
  };
}

module.exports = { creerReglesParDefaut };
