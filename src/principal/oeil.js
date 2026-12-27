// Programme à part, lancé par regard.js : il fait tourner le modèle qui reconnaît les images.
// Séparé pour ne jamais bloquer la fenêtre, et pour rendre la mémoire une fois le travail fini.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const modeles = require('onnxruntime-web/wasm');

const MODELE = path.join(__dirname, '..', '..', 'modele', 'images.onnx');
const COTE = 224;

// La moitié du processeur au plus : l'ordinateur reste utilisable pendant ce temps.
modeles.env.wasm.numThreads = Math.max(1, Math.min(4, Math.floor(os.availableParallelism() / 2)));
const session = modeles.InferenceSession.create(fs.readFileSync(MODELE));

process.parentPort.on('message', async ({ data: { numero, pixels } }) => {
  try {
    const image = new modeles.Tensor('float32', pixels, [1, 3, COTE, COTE]);
    const { image_features: resultat } = await (await session).run({ image });
    process.parentPort.postMessage({ numero, vecteur: resultat.data });
  } catch (erreur) {
    process.parentPort.postMessage({ numero, erreur: String(erreur) });
  }
});
