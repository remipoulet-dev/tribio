// Reconnaît les noms de personnes : « Anglais Camille Durand.docx » parle d'anglais, pas de Camille.
// Prénoms courants, sans accent. Ceux qui sont aussi des mots de tous les jours (rose, marine, victoire) sont absents.
const { enMots } = require('./noms');

const PRENOMS = new Set(`
  abel achille adam adele adrien agathe agnes ahmed aicha alain alan albert alex alexandra alexandre alexia alexis ali alice alicia aline alix
  alya amandine ambre amelia amelie amina amine amir anais andre andrea ange angelique anissa anita anna anne annie anthony antoine antoinette
  antonin apolline ariane aristide armand arnaud arthur assia astrid aubin audrey augustin aurelie aurelien axel axelle aya aymeric ayoub baptiste
  barbara basile bastien beatrice benedicte benjamin benoit bernadette bernard bertrand bilal blandine boris brahim brice brigitte bruno
  camille candice capucine carine carla caroline catherine cathy cecile cedric celia celine chantal charles charlie charline charlotte chloe
  christelle christian christiane christine christophe clara claude claudia claudine clemence clement cleo clothilde colette constance corentin
  corinne cyril cyrille cyrine damien daniel daniele danielle daphne david deborah delphine denis denise diana didier dimitri djibril dominique
  dorian dylan eden edouard eleonore eliane elias elie eliott elisa elisabeth elise eloane elodie eloise elsa emeline emile emilie emilien
  emma emmanuel emmanuelle enora enzo eric erwan esteban estelle esther ethan etienne eugenie eva evan eve evelyne ewen fabien fabienne fabrice
  fanny farid fatima fatou faustine felix fernand flavie florence florent florian florine france francine francis franck francois francoise
  frederic frederique gabin gabriel gabrielle gael gaelle gaetan gaspard gauthier genevieve geoffrey georges gerald geraldine gerard germain ghislain
  gilbert gilles ginette giulia gregoire gregory guillaume gustave guy hamza hannah hassan helena helene henri hector herve hubert hugo ibrahim
  ilan ilyes imane imran ines irene iris isaac isabelle ismael issa jacqueline jacques jade jamila jean jeanne jennifer jeremie jeremy jerome
  jessica joachim joanna joel joelle johan johanna john jonathan jordan joris joseph josephine josette joshua josiane jules julia julian julie
  julien juliette justin justine kamel karim karima karine kelly kenza kevin khadija kylian laetitia laila lana laura laure laurence laurent
  laurie lea leandre leila lena leo leon leonie leopold leslie lilia lilian liliane lilou lily lina linda lionel lisa lise livia loan loane
  loic lola loris lou louane loubna louis louisa louise louka luc lucas lucie lucien lucile lucille ludivine ludovic luna lydia lydie lyna
  madeleine maelle maelys mael magali malik malika malo manon marc marcel marceau margaux margot marguerite maria mariam marianne marie marin marion
  marius marjorie marlene martin martine mary maryam maryse mathias mathieu mathilde mathis mathys matteo matthias matthieu maud maureen maurice
  max maxence maxime maya megane mehdi melanie melina melissa melodie mia michael michel michele micheline mickael mila milan milo mireille
  mohamed mohammed monique morgan morgane moussa mustapha myriam nabil nadege nadia nadine naim nais naomi nassim natacha natalia nathalie
  nathan nathanael nicolas nicole nina nino noa noah noe noel noelie noemie nolan nora norbert nour odette odile oceane oliver olivia olivier
  omar oscar pablo pascal pascale patrice patricia patrick paul paula pauline philippe philippine pierre pierrick quentin rachel rachid rania
  raphael raphaelle raymond rebecca regis remi remy renaud rene renee richard robert robin rodolphe rodrigue roger roland romain romane romeo
  romy ronan roxane ruben sabine sabrina sacha said salma salome samia samir samuel samy sandra sandrine sara sarah sebastien selena selma
  serena serge severine simon simone sofia sofiane solene solenn sonia sophia sophie stella stephane stephanie steven suzanne swann sylvain sylvia
  sylvie tanguy tatiana tania teo thais theo theodore theophile therese thibaud thibault thibaut thierry thomas tiago tifenn tiffany tim timeo
  timothe timothee titouan tom tony tristan ugo ulysse valentin valentine valerie vanessa veronique vincent virginie vivien wassim wendy
  william xavier yacine yael yanis yann yannick yasmine yassine yoann yohan yohann youcef youssef yves yvette yvonne zacharie zakaria zelie zoe
`.trim().split(/\s+/));

/**
 * Tous les mots qui sont des noms de personnes parmi ces fichiers.
 * listes : les mots simplifiés de chaque nom de fichier
 * nomsDuCompte : le nom du compte Windows, souvent raccourci (« camil » pour Camille)
 */
function reconnaitrePersonnes(listes, nomsDuCompte = []) {
  const compte = nomsDuCompte.flatMap((nom) => enMots(nom).split(' ')).filter((mot) => mot.length >= 3);
  const ressemble = (nom, mot) => nom === mot || (mot.length >= 4 && nom.startsWith(mot)) || (nom.length >= 5 && mot.startsWith(nom));
  const estConnu = (mot) => PRENOMS.has(mot) || compte.some((nom) => ressemble(nom, mot));

  // Un nom de famille suit presque toujours un prénom : « Camille Durand ».
  const vus = new Map();
  for (const mots of listes) {
    mots.forEach((mot, i) => {
      if (mot.length < 3) return;
      const compteur = vus.get(mot) ?? { total: 0, apresPrenom: 0 };
      compteur.total += 1;
      if (i > 0 && estConnu(mots[i - 1])) compteur.apresPrenom += 1;
      vus.set(mot, compteur);
    });
  }
  return new Set([...vus].filter(([mot, { total, apresPrenom }]) => (
    estConnu(mot) || (apresPrenom >= 2 && apresPrenom / total >= 0.75)
  )).map(([mot]) => mot));
}

module.exports = { estPrenom: (mot) => PRENOMS.has(mot), reconnaitrePersonnes };
