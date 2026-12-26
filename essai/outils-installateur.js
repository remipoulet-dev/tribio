// Pour les essais de l'installateur : attendre, et piloter la fenêtre du vrai Tribio installé.
const PORT = 9333;
const pause = (ms) => new Promise((suite) => { setTimeout(suite, ms); });

async function attendre(quoi, condition, essais = 120) {
  for (let essai = 0; essai < essais; essai += 1) {
    const resultat = await Promise.resolve().then(condition).catch(() => null);
    if (resultat) return resultat;
    await pause(500);
  }
  throw new Error(`Jamais arrivé : ${quoi}`);
}

// Évalue du code dans la fenêtre de Tribio. Chaque appel ouvre sa connexion : Tribio redémarre pendant l'essai.
async function dansLaPage(code) {
  const pages = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  const connexion = new WebSocket(pages.find((page) => page.type === 'page').webSocketDebuggerUrl);
  try {
    return await new Promise((resoudre, rejeter) => {
      connexion.onerror = () => rejeter(new Error('Connexion perdue'));
      connexion.onclose = connexion.onerror;
      connexion.onopen = () => connexion.send(JSON.stringify({
        id: 1, method: 'Runtime.evaluate', params: { expression: code, awaitPromise: true, returnByValue: true },
      }));
      connexion.onmessage = ({ data }) => {
        const { result } = JSON.parse(data);
        if (result.exceptionDetails) rejeter(new Error(result.exceptionDetails.exception?.description ?? 'Erreur dans la page'));
        else resoudre(result.result.value);
      };
    });
  } finally {
    connexion.close();
  }
}

module.exports = { attendre, dansLaPage, PORT };
