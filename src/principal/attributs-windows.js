// Demande à Windows quels fichiers sont cachés ou système : Node.js ne sait pas le dire.
const { lancerScript } = require('./powershell');

const CACHE = 0x2;
const SYSTEME = 0x4;
// Fichiers gardés seulement en ligne (OneDrive) : les ouvrir les téléchargerait.
const EN_LIGNE = 0x1000 | 0x40000 | 0x400000;

// Lit seulement la liste des noms, sans entrer dans les sous-dossiers.
const SCRIPT = `
$numero = 0
while (($dossier = $entree.ReadLine()) -ne $null) {
  try {
    foreach ($element in (New-Object System.IO.DirectoryInfo $dossier).EnumerateFileSystemInfos()) {
      $sortie.Write([string]$numero + '|' + [string][int]$element.Attributes + '|' + $element.Name + [char]10)
    }
  } catch { }
  $numero++
}
`;

function interpreter(lignes, dossiers) {
  const resultat = new Map(dossiers.map((dossier) => [dossier, new Map()]));
  for (const ligne of lignes) {
    const morceaux = /^(\d+)\|(-?\d+)\|(.+)$/.exec(ligne);
    if (!morceaux) continue;
    const attributs = Number(morceaux[2]);
    resultat.get(dossiers[Number(morceaux[1])])?.set(morceaux[3], {
      estCache: (attributs & CACHE) !== 0,
      estSysteme: (attributs & SYSTEME) !== 0,
      estEnLigne: (attributs & EN_LIGNE) !== 0,
    });
  }
  return resultat;
}

// Renvoie, pour chaque dossier, les attributs de chaque nom. En cas d'échec, les réponses
// manquent et le moteur laisse les fichiers concernés en place.
async function lireAttributsWindows(dossiers) {
  return interpreter(await lancerScript(SCRIPT, dossiers), dossiers);
}

module.exports = { lireAttributsWindows, interpreter };
