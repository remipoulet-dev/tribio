// Demande à Windows quels fichiers sont cachés ou système : Node.js ne sait pas le dire.
const { execFile } = require('node:child_process');
const path = require('node:path');

const CACHE = 2;
const SYSTEME = 4;

// Le script est fixe. Les dossiers passent par une variable, jamais dans le texte du script.
// Il lit seulement la liste des noms, sans entrer dans les sous-dossiers.
const SCRIPT = `
$ErrorActionPreference = 'Stop'
$dossiers = ConvertFrom-Json $env:TRIBIO_DOSSIERS
$texte = New-Object System.Text.StringBuilder
$numero = 0
foreach ($dossier in $dossiers) {
  try {
    foreach ($element in (New-Object System.IO.DirectoryInfo $dossier).EnumerateFileSystemInfos()) {
      [void]$texte.Append($numero).Append('|').Append([int]$element.Attributes).Append('|').Append($element.Name).Append([char]10)
    }
  } catch { }
  $numero++
}
$octets = [System.Text.Encoding]::UTF8.GetBytes($texte.ToString())
$sortie = [Console]::OpenStandardOutput()
$sortie.Write($octets, 0, $octets.Length)
$sortie.Flush()
`;

function interpreter(texte, dossiers) {
  const resultat = new Map(dossiers.map((dossier) => [dossier, new Map()]));
  for (const ligne of texte.split('\n')) {
    const morceaux = /^(\d+)\|(-?\d+)\|(.+)$/.exec(ligne);
    if (!morceaux) continue;
    const attributs = Number(morceaux[2]);
    resultat.get(dossiers[Number(morceaux[1])])?.set(morceaux[3], {
      estCache: (attributs & CACHE) !== 0,
      estSysteme: (attributs & SYSTEME) !== 0,
    });
  }
  return resultat;
}

// Renvoie, pour chaque dossier, les attributs de chaque nom. En cas d'échec, les réponses
// manquent et le moteur laisse les fichiers concernés en place.
function lireAttributsWindows(dossiers) {
  const powershell = path.join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  return new Promise((resoudre) => {
    execFile(powershell, ['-NoProfile', '-NonInteractive', '-Command', SCRIPT], {
      env: { ...process.env, TRIBIO_DOSSIERS: JSON.stringify(dossiers) },
      encoding: 'utf8',
      windowsHide: true,
      timeout: 30000,
      maxBuffer: 64 * 1024 * 1024,
    }, (erreur, sortie) => resoudre(interpreter(erreur ? '' : sortie, dossiers)));
  });
}

module.exports = { lireAttributsWindows, interpreter };
