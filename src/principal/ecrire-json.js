// Écrit un fichier de Tribio à côté, puis remplace l'ancien : une coupure de courant ne l'abîme pas.
const fs = require('node:fs');
const path = require('node:path');

function ecrireJson(fichier, contenu) {
  fs.mkdirSync(path.dirname(fichier), { recursive: true });
  const nouveau = `${fichier}.nouveau`;
  const descripteur = fs.openSync(nouveau, 'w');
  try {
    fs.writeFileSync(descripteur, JSON.stringify(contenu));
    fs.fsyncSync(descripteur);
  } finally {
    fs.closeSync(descripteur);
  }
  fs.renameSync(nouveau, fichier);
}

module.exports = { ecrireJson };
