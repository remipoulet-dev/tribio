// Déplace des fichiers, sans jamais remplacer un fichier existant.
// fs.rename de Node.js écrase la destination : il ne faut pas l'utiliser ici.
const fs = require('node:fs/promises');
const { lancerScript } = require('./powershell');

// 1. Ouvrir le fichier « pour soi seul » : Windows refuse si un autre programme l'utilise.
// 2. File.Move refuse de lui-même si le nom est déjà pris à l'arrivée.
const SCRIPT = `
while (($ligne = $entree.ReadLine()) -ne $null) {
  $chemins = $ligne.Split([char]9)
  $reponse = 'fait'
  try {
    $flux = [System.IO.File]::Open($chemins[0], 'Open', 'Read', 'None')
    $flux.Close()
    [System.IO.File]::Move($chemins[0], $chemins[1])
    if ([System.IO.File]::Exists($chemins[0])) { $reponse = 'copie' }
  } catch {
    $erreur = $_.Exception
    while ($erreur.InnerException) { $erreur = $erreur.InnerException }
    $reponse = [string]($erreur.HResult -band 0xFFFF)
  }
  $sortie.Write($reponse + [char]10)
  $sortie.Flush()
}
`;

const CODES_WINDOWS = {
  2: 'disparu', 3: 'disparu', 5: 'interdit', 32: 'ouvert', 33: 'ouvert', 39: 'disque-plein', 80: 'nom-pris', 112: 'disque-plein', 183: 'nom-pris',
};
const CODES_NODE = { ENOENT: 'disparu', EACCES: 'interdit', EPERM: 'interdit', EEXIST: 'nom-pris', ENOSPC: 'disque-plein' };

// Pour les essais hors de Windows : un lien refuse lui aussi un nom déjà pris.
async function deplacerAilleurs({ source, destination }) {
  try {
    await fs.link(source, destination);
    await fs.unlink(source);
    return 'fait';
  } catch (erreur) {
    return CODES_NODE[erreur.code] ?? 'echec';
  }
}

/**
 * chemins : [{ source, destination }]. Renvoie une réponse par fichier, dans l'ordre :
 * 'fait', 'copie' (l'original n'a pas pu être retiré), la raison de l'échec,
 * ou undefined si Windows n'a pas répondu.
 */
async function deplacerFichiers(chemins) {
  if (chemins.length === 0) return [];
  if (process.platform !== 'win32') {
    const reponses = [];
    for (const paire of chemins) reponses.push(await deplacerAilleurs(paire));
    return reponses;
  }
  const lignes = await lancerScript(SCRIPT, chemins.map(({ source, destination }) => `${source}\t${destination}`));
  return chemins.map((_, i) => (/^\d+$/.test(lignes[i]) ? CODES_WINDOWS[lignes[i]] ?? 'echec' : lignes[i]));
}

module.exports = { deplacerFichiers };
