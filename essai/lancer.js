// « npm run essai » : ouvre Tribio avec un faux PC. Tes vrais fichiers ne sont ni lus ni touchés.
const { app } = require('electron');
const { installerFauxPc } = require('./faux-pc');

console.log(`Faux PC : ${installerFauxPc(app)}`);
require('../src/main');
