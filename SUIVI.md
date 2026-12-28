# Suivi de Tribio

**Où on en est :** les 7 étapes sont faites et Tribio se met à jour tout seul. Les derniers ajouts sont décrits tout en bas.

| Étape | Contenu | État |
| --- | --- | --- |
| 1 | Projet, dépôt et fenêtre vide qui s'ouvre | Faite |
| 2 | Moteur de tri avec tests, sans rien déplacer | Faite |
| 3 | Choix des dossiers et aperçu | Faite |
| 4 | Rangement réel, historique et annulation | Faite |
| 5 | Écrans Règles et Options | Faite |
| 6 | Guide, thèmes et icône | Faite |
| 7 | Installateur, essayé sur un autre PC | Faite, reste à essayer sur un autre PC |

## Étape 1 (26 décembre 2026)

**Fait**

- Cahier des charges, règles de travail et suivi écrits dans le dépôt.
- Application Electron minimale : une fenêtre « Tribio », sans aucun accès aux fichiers.
- Accès au réseau coupé pour toute l'application : Electron essayait de télécharger un dictionnaire d'orthographe sur Internet.

**Vérifié sous Linux**

- La fenêtre s'ouvre, affiche son texte et se ferme correctement.
- Aucune connexion ne part vers Internet, même au premier lancement.
- `contextIsolation` est activé et `nodeIntegration` désactivé.

**Pas encore vérifié**

- L'ouverture sur un vrai PC Windows.

## Étape 2 (26 décembre 2026)

**Fait**

- Moteur de tri dans `src/tri/` : il reçoit une liste de fichiers et répond où irait chacun, ou pourquoi il reste en place. Il ne lit pas le disque et ne déplace rien.
- Règles par défaut du cahier des charges, dans `src/tri/regles-par-defaut.js`.
- Propositions de dossiers par famille (`src/tri/familles.js`) : 2 fichiers sur un même sujet connu (plage, hôtel, voyage : « Vacances »), ou 3 fichiers qui partagent un mot. Les sujets connus sont dans `src/tri/themes.js`.
- Tests dans `test/`, avec des fichiers inventés. Pour les lancer : `npm test`.

**Choix faits, modifiables**

- Un mot est cherché entier, au singulier ou au pluriel, sans tenir compte des majuscules ni des accents : « facture » trouve « Factures_2026.pdf », et « cours » ne trouve pas « courses.txt » (précisé à l'étape 6).
- Une règle par mot s'applique à tous les types, même inconnus.
- Si plusieurs mots conviennent, le premier de la liste gagne.
- Si Tribio n'est pas sûr qu'un fichier est normal (caché, système...), il le laisse en place.
- Les familles sont repérées par les noms seulement : Tribio n'ouvre pas les fichiers et ne regarde que les dossiers choisis, sans les sous-dossiers.
- Une proposition acceptée devient une ou plusieurs règles par mot, modifiables comme les autres.

## Étape 3 (26 décembre 2026)

**Fait**

- Deux modes. Automatique : Tribio décrit ce qu'il propose, il n'y a plus qu'à accepter ou décocher. Personnalisé : on choisit les dossiers, les noms et les familles. Les deux passent par l'aperçu.
- Accueil : dossiers à ranger (Bureau, Téléchargements et ceux qu'on ajoute), nombre de fichiers, dossiers proposés, bouton Analyser.
- Aperçu : familles à renommer ou à couper, liste « fichier → destination » avec cases à cocher, fichiers laissés en place avec la raison.
- Style de la maquette, logo choisi et mention « Développé par Rémi Poulet-Denecque ». Le style a été refait à l'étape 5.
- Les dossiers choisis sont retenus d'une fois sur l'autre.
- Tribio demande à Windows quels fichiers sont cachés ou système. Sans réponse, il les laisse en place.
- Un disque entier, les dossiers de Windows et ceux des programmes ne peuvent pas être ajoutés.
- `npm run essai` ouvre Tribio avec un faux PC, sans lire les vrais fichiers.
- GitHub essaie Tribio sur une machine Windows à chaque proposition de changement (`.github/workflows/essai-windows.yml`).

## Étape 4 (26 décembre 2026)

**Fait**

- Bouton Ranger : déplace exactement ce qui est coché dans l'aperçu, sans jamais remplacer un fichier existant.
- Restent en place et sont signalés : les fichiers ouverts, bloqués, disparus ou modifiés depuis l'analyse.
- Historique : chaque déplacement est noté avant d'avoir lieu. On peut annuler un fichier ou tout un rangement, même après avoir fermé Tribio ou après une coupure de courant.
- « À supprimer ? » : copies exactes, installateurs de plus de 3 mois, fichiers de plus de 500 Mo inchangés depuis un an. Rien n'est coché d'avance, et ce qui est coché va à la Corbeille de Windows.
- Un seul Tribio peut être ouvert à la fois, et il ne se ferme pas au milieu d'un rangement.

**À savoir**

- Pour trouver les copies exactes, Tribio compare le contenu des fichiers de même taille, sur le PC. Il ne lit pas ceux gardés seulement en ligne (OneDrive), ni ceux de plus de 500 Mo.
- Un fichier mis à la Corbeille se récupère depuis la Corbeille, pas depuis l'Historique.
- Annuler laisse en place les dossiers créés, même vides.

## Étape 5 (26 décembre 2026)

**Fait**

- Écran Règles, visible en mode personnalisé : ranger selon un mot du nom, regrouper ou non par famille, choisir le dossier de chaque type ou « Ne pas bouger ».
- Écran Options : mode, dossiers à ranger, exceptions (un nom de fichier ou une extension), couleur (vert, bleu ou orange).
- Les règles sont vérifiées avant d'être enregistrées, puis retenues d'une fois sur l'autre.
- Nouveau design dans l'esprit de Windows 11, avec la police de Windows : liste compacte, détails du dossier à droite, barre d'état en bas.
- Icônes de fichiers en couleur, dossiers illustrés et barre de place.
- « Développé par Rémi Poulet-Denecque » en haut du menu, visible sur tous les écrans.
- Nouveau logo « Trois dossiers », dans `src/interface/logo.svg`.

**À savoir**

- « Ne pas bouger » l'emporte sur les familles, mais pas sur une règle par mot.
- Les règles choisies s'appliquent aussi en mode automatique.

**À prévoir**

- L'étape 6, ci-dessous.

## Étape 6 (26 décembre 2026)

**Fait**

- Guide de départ en quatre pages, au premier lancement. Il se revoit depuis Options.
- Thème clair ou sombre, au choix dans Options.
- Icône de la fenêtre, dans `src/icone.ico`.
- Règles plus simples : des règles prêtes à activer (captures d'écran, cours, CV, vacances, banque), une phrase à compléter, et « Toujours ranger comme ça » à côté d'un fichier de l'aperçu. Chaque règle montre un exemple : « facture-edf.pdf → Documents > Factures ».
- Aperçu refait : la photo ou le fichier choisi en grand à gauche, et une seule liste à droite, dossier par dossier, avec le trajet de départ à arrivée.
- « Ranger ce dossier » range un seul dossier de l'aperçu, « Tout ranger » le reste. Les dossiers pas encore rangés ne sont pas des refus.
- Miniatures des photos, faites par Windows sur le PC. Une photo gardée seulement en ligne (OneDrive) montre une icône, pour ne pas la télécharger.
- Tribio retient les refus : ce qui est décoché au moment de cliquer sur Ranger n'est plus proposé.
- Bilan après chaque rangement : fichiers par dossier, et place que libérera la Corbeille.

**À savoir**

- Un fichier refusé est proposé à nouveau s'il change, ou avec « Proposer à nouveau » (aperçu et Options).
- Décocher sans cliquer sur Ranger n'est pas un refus.
- Déplacer des fichiers ne libère pas de place : le bilan ne parle que de la Corbeille, une fois vidée.

**À prévoir**

- L'étape 7, ci-dessous.

## Étape 7

**Fait**

- Installateur Windows fabriqué par GitHub (`npm run installateur`) et joint aux versions publiées dans [Releases](https://github.com/remipoulet-dev/tribio/releases).
- À chaque changement, GitHub installe Tribio sur une machine Windows, range et annule de faux fichiers, puis désinstalle.
- Mode essai avec de faux fichiers, proposé dès la première page du guide. Aucun vrai dossier n'est lu avant ce choix.

**À savoir**

- L'installateur n'est pas signé (un certificat est payant) : Windows affiche « Windows a protégé votre ordinateur » au premier lancement.
- La désinstallation garde l'historique et les réglages, dans le profil Windows de l'utilisateur.

**À faire**

- Essayer l'installateur sur un autre PC. Sur celui de Rémi, il s'installe et analyse les fichiers ; le rangement n'est pas encore confirmé.
- Envoyer aux amies le lien de [Releases](https://github.com/remipoulet-dev/tribio/releases) : le dépôt est public depuis le 27 décembre 2026.
- Publier la première version dans Releases, pour avoir un lien durable. En attendant, l'installateur d'essai est joint à chaque essai Windows, dans l'onglet Actions, pendant 90 jours.

## Tri plus malin (version 0.8.0)

Validé par Rémi le 26 décembre 2026, avec une demande en plus : l'année scolaire avant la matière. Premier retour sur un vrai PC : des cours allaient dans un dossier au nom de l'élève, et beaucoup de documents restaient en vrac.

**Fait**

- Cours reconnus et rangés par année scolaire, puis par matière : « Documents > Cours > 2024-2025 > Anglais ». Une matière demande au moins 2 fichiers. Sans date fiable : « Cours > Anglais ».
- Nouveaux sujets : papiers administratifs (contrats, attestations, identité), travail, modes d'emploi, documents scannés.
- Un nom de personne ne fait plus de dossier : prénoms courants, nom du compte Windows, et nom de famille qui suit un prénom.
- Un mot à double sens (« histoire », « réseau ») ne compte qu'avec un indice : un autre mot, beaucoup de cours, ou un cours daté des mêmes jours.
- Date lue dans le nom, sinon celle du fichier. Si l'année vient de la date du fichier, l'aperçu dit « année à vérifier ». Papiers de la banque, du travail et des impôts : un sous-dossier par année quand il y en a beaucoup. Photos sans sujet : par année, puis par mois à partir de 20.

**À savoir**

- Tribio lit seulement les noms et les dates, pas le contenu : un fichier au nom peu parlant (« TC5.docx ») reste dans Documents.
- Les listes de mots sont dans `src/tri/themes.js` et `src/tri/prenoms.js`.

## Mises à jour automatiques (version 0.9.0)

**Fait**

- Tribio regarde au démarrage, puis toutes les six heures, s'il existe une version plus récente sur GitHub. Il la télécharge et propose de redémarrer, sinon il l'installe à la fermeture. Jamais pendant un rangement.
- Les réglages et l'historique sont gardés.
- Pour publier une version : changer son numéro dans `package.json` et fusionner. GitHub fabrique, essaie et publie. Si un essai échoue, rien n'est publié.
- La fenêtre n'a aucun accès à Internet. Seule la mise à jour peut joindre GitHub, sans rien envoyer sur l'utilisateur.

**À savoir**

- Le dépôt doit être public : une clé GitHub dans l'application pourrait être volée.
- L'adresse du dépôt est dans `package.json`, « build.publish ».
- Une version sans les mises à jour (0.7 ou 0.8) doit être remplacée une dernière fois à la main.

## La même logique pour tout (version 0.10.0)

**Fait**

- L'année et la sorte servent à tous les sujets, plus seulement aux cours. Travail : « 2025 > Fiches de paie ». Factures : « 2025 > EDF ». Vacances : « 2025 > Espagne ». Papiers administratifs : « Assurances > 2025 ». Photos : « 2025 > Mariage ».
- Nouveaux sujets : École, Achats, et Travail complété (réunions, notes de frais, congés, plannings).
- Les projets et loisirs restent trouvés par le mot commun de leurs fichiers.
- Essayé avec trois profils inventés : élève, salarié, parent.

**À savoir**

- Chaque sujet est décrit dans `src/tri/themes.js` : ses mots, ses sortes et l'ordre de ses sous-dossiers (`plan`). Ajouter un sujet ne demande pas de changer le code.
- Une année demande au moins 4 fichiers dans le sujet, dont 2 de cette année. Une sorte demande au moins 2 fichiers. Pour les cours, l'année est toujours créée.
- La règle « facture » reste valable : Tribio ajoute seulement des sous-dossiers.

## Les images selon ce qu'elles montrent (version 0.11.0)

**Fait**

- Tribio regarde les images et regroupe celles qui montrent la même chose : « Images > 2025 > Plage et mer ». L'aperçu dit pourquoi : « On y voit la plage ou la mer ».
- Treize thèmes : plage, nature, nourriture, animaux, fleurs, ville, véhicules, personnes, fêtes, sport, papiers en photo, captures d'écran, dessins et logos.
- Captures d'écran et images reçues par messagerie reconnues aussi à leur nom.
- La date de la prise de vue, écrite dans la photo, sert à trouver l'année.
- Le regard se fait pendant que l'utilisateur continue. Dans l'aperçu, rien ne change sans un clic sur « Mettre à jour l'aperçu ». Tout se coupe dans Options.
- Aucune image envoyée, aucune personne reconnue. Une image gardée seulement en ligne n'est pas regardée.

**Mesuré, sur 700 images libres de droits (Open Images)**

- Tribio donne un thème à un peu plus d'une image sur deux, et ne dit rien pour les autres. Quand il répond, il se trompe environ 3 fois sur 100, surtout en voyant des captures d'écran là où il n'y en a pas (compté à l'œil sur les réponses qui ne suivaient pas les étiquettes).
- Un tiers de seconde par image, une seule fois : ce qui a été vu est retenu dans `images-vues.json`, avec les réglages.

**À savoir**

- Le modèle est dans `modele/`, il se refabrique avec `outils/preparer-modele.py`. Les thèmes sont dans `src/tri/images.js` et `outils/textes-images.json`.
- OpenAI conseille d'essayer son modèle sur chaque usage avant de s'en servir. C'est la raison des mesures ci-dessus, et de l'aperçu à valider.
- Le lieu des photos n'est pas utilisé : trouver le nom d'une ville demanderait Internet.
- Un thème demande au moins 2 images de la même année.

**Aussi dans cette version**

- « Tout cocher / Tout décocher » sur l'accueil comme dans l'aperçu. « À supprimer ? » n'est jamais concerné.
- Décocher veut dire « pas cette fois » : le fichier reste proposé, même après un rangement ou une annulation. Pour ne plus le voir, il y a « Ne plus proposer ». La liste est dans Options, où l'on peut changer d'avis.
- Avant, tout ce qui était décoché disparaissait des propositions. Ces refus notés à tort sont oubliés à la mise à jour, avec les dossiers coupés dans les anciennes versions.
- L'Historique montre chaque dossier rangé, avec « Annuler ce dossier ». On peut toujours annuler un seul fichier ou tout le rangement.
- Annuler retire aussi les dossiers créés par Tribio, s'ils sont vides. Ceux d'avant cette version restent : rien ne dit qui les a créés.

## Règles de travail (28 décembre 2026)

- Les règles du projet sont maintenant dans `REGLES.md`. Les lire avant de modifier Tribio.
- Les enregistrements GitHub sont au nom de Rémi seulement.
- L'application ne change pas, le numéro de version non plus.
