// Lance un petit script Windows. Les données passent par l'entrée du programme, jamais dans
// le texte du script : un nom de fichier ne peut donc pas être pris pour une commande.
const { spawn } = require('node:child_process');
const path = require('node:path');

const DEBUT = `
$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding $false
$entree = New-Object System.IO.StreamReader([Console]::OpenStandardInput(), $utf8)
$sortie = New-Object System.IO.StreamWriter([Console]::OpenStandardOutput(), $utf8)
`;

// « lignes » est lu par le script avec $entree.ReadLine(). Renvoie les lignes écrites dans $sortie,
// même incomplètes si le script s'est arrêté avant la fin.
function lancerScript(script, lignes) {
  const programme = path.join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  return new Promise((resoudre) => {
    const enfant = spawn(programme, ['-NoProfile', '-NonInteractive', '-Command', `${DEBUT}${script}\n$sortie.Flush()`], {
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'ignore'],
    });
    const morceaux = [];
    enfant.stdout.on('data', (morceau) => morceaux.push(morceau));
    enfant.stdin.on('error', () => {}); // le script s'est arrêté avant d'avoir tout lu
    enfant.on('error', () => resoudre([]));
    enfant.on('close', () => {
      const texte = Buffer.concat(morceaux).toString('utf8');
      resoudre(texte.split('\n').slice(0, -1).map((ligne) => ligne.replace(/\r$/, '')));
    });
    enfant.stdin.end(lignes.map((ligne) => `${ligne}\n`).join(''), 'utf8');
  });
}

module.exports = { lancerScript };
