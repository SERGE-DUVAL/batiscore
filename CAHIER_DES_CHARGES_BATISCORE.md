# Cahier des charges — MVP « BatiScore »

> **À Claude Code** : construis toute l'application décrite ici, **de bout en bout et sans me poser de questions**. Quand un point n'est pas précisé, fais le choix le plus simple qui marche et note-le dans le README. Ensuite, **publie le code sur mon GitHub et déploie l'application sur Vercel** (section 12).
> Objectif : une **démo fonctionnelle et impressionnante** à présenter demain en classe (programme « Shift » / design thinking, équipe FC Impactant, partenaire **Geominnov**).
> L'ancien nom provisoire était « Pacte Copro ». **Le nom de l'application est désormais BatiScore.**
> Ce dossier contient aussi l'image **`reference-vue-eclatee.png`**. Ouvre-la et regarde-la avant de coder la 3D : c'est le style visuel attendu pour la vue éclatée (§ 6.6).
> **Livrables finaux** : (1) l'application en ligne sur Vercel ; (2) le code sur GitHub ; (3) le rapport Word **`docs/Rapport_Datamining_BatiScore.docx`** (§ 16).

---

## 1. Contexte

Les étés sont de plus en plus chauds, les sécheresses fissurent les immeubles, les orages abîment les toits, et les vagues de froid font éclater les canalisations. Beaucoup d'immeubles ne sont pas prêts.

Des outils existent déjà pour connaître les risques climatiques d'une adresse (Bat-ADAPT de l'OID, « Aux alentours » de la MAIF, « Que risque ma maison » de la Matmut). Mais ils se contentent d'**informer**. Aucun n'aide une copropriété à **décider ensemble**, et aucun ne **montre visuellement** où l'immeuble va céder.

**BatiScore** aide une copropriété à passer de l'inquiétude à l'action. Il apporte six choses :
1. un diagnostic climat de l'immeuble, avec un score de A à E façon Nutri-Score ;
2. **un jumeau 3D interactif de l'immeuble** qui montre les failles futures selon le risque : canicule, **grand froid**, sécheresse (fissures) et orage. C'est **notre différenciation principale** ;
3. un plan de travaux chiffré, qui compare **le coût de ne rien faire** et **le coût de la solution** ;
4. un argumentaire personnalisé pour chaque copropriétaire, plus **un espace locataires pensé pour les faire adhérer au projet** ;
5. une répartition juste des coûts et une simulation du vote en AG ;
6. un financement en partie avancé par l'assureur, et un kit AG à imprimer.

### Personas
- **Maya**, 33 ans, propriétaire de son appartement dans une copropriété en Île-de-France. C'est l'utilisatrice principale. Elle a mal vécu la dernière canicule, fait attention à ses dépenses, n'est pas experte et manque de temps.
- **Sophie**, responsable innovation chez un assureur. Elle veut faire agir les assurés avant un sinistre (vue assureur).
- **Les locataires** de l'immeuble. Ils ne votent pas en AG, mais ils peuvent pousser leur propriétaire à voter pour.
- **Geominnov** : le fournisseur de données géographiques et climatiques (simulé dans le MVP).

### Question du projet
« Comment pourrions-nous, avec Geominnov, donner à Maya des arguments simples et chiffrés pour convaincre sa copropriété d'agir contre la chaleur et les autres risques climatiques ? »

---

## 2. Périmètre du MVP

**Inclus :**
- le diagnostic et le score A–E (immeuble, par appartement, score futur) ;
- le **jumeau 3D interactif** avec 4 scénarios ;
- le plan de travaux avec le comparatif « ne rien faire / agir » ;
- les argumentaires pour les copropriétaires ;
- l'**espace locataires** ;
- la répartition des coûts et la simulation du vote ;
- le simulateur de financement par l'assureur ;
- le kit AG en PDF ;
- la vue assureur.

**Inclus aussi (nouveau)** :
- les **vraies données publiques** via des API (Géorisques/BRGM, BDNB, Open-Meteo, Base Adresse Nationale), avec des données de secours pré-enregistrées (§ 4 bis) ;
- la **vue éclatée 3D** façon plan technique, avec ses zones de turbulence (§ 6.6) ;
- le **scanner de fissures par IA** (§ 8 bis) ;
- l'**alerte canicule de l'immeuble** (§ 8 ter) ;
- le **datamining**, la page « Données et analyses », et le **rapport Word** (§ 15 et § 16).

**Exclu** (à présenter comme « prochaines étapes ») :
- les données Geominnov réelles : ensoleillement et îlot de chaleur restent simulés tant que Geominnov n'a pas donné d'accès, et il faut l'afficher clairement ;
- les données de sinistres réelles de l'assureur et un modèle de machine learning de prédiction des sinistres (il faudrait ces données) ;
- l'authentification, l'envoi réel de messages, les capteurs IoT.

Chaque chiffre affiche sa provenance avec un badge : **« Donnée réelle »** (avec la source et la date) ou **« Simulé »**. La mention « Démo — chiffres indicatifs » reste en pied de page.

---

## 3. Stack technique (imposée)

- **Vite + React 19 + TypeScript + Tailwind CSS 3.**
- **3D : `three` + `@react-three/fiber` v9 + `@react-three/drei` v10** (versions compatibles avec React 19).
  - Pour les étiquettes 3D, utiliser `<Html>` de drei, **pas `<Text>`**, qui télécharge une police depuis un CDN.
  - Ne pas utiliser `<Environment>` avec des fichiers HDR distants. La démo doit marcher même avec une mauvaise connexion.
- État global : `zustand`, avec persistance `localStorage` entourée de `try/catch`.
- Icônes : `lucide-react`.
- Navigation : un état interne ou un hash (`#/diagnostic`).
- **Fonctions serverless Vercel** dans le dossier `/api` (Node, TypeScript). Elles servent à appeler les API publiques (pas de souci de CORS, mise en cache 24 h) et l'API de Claude pour la vision et la rédaction (la clé reste côté serveur, dans la variable d'environnement `ANTHROPIC_API_KEY`). **Sans clé, l'appli doit continuer à marcher** en mode dégradé (§ 8 bis).
- **Datamining** : scripts Python dans `/datamining` (pandas, numpy, scikit-learn, matplotlib, python-docx), avec un `requirements.txt`.
- Le composant 3D est chargé en `React.lazy` pour que la page d'accueil s'affiche vite.
- Tests : `vitest` sur le moteur de calcul.
- Interface entièrement en **français**. Format des montants : `160 000 €`. Températures en °C.
- `vite.config.ts` : `base: './'`.

---

## 4. Données simulées

### 4.1 Immeubles de démonstration

Créer `src/data.ts`. L'immeuble principal de la démo est le **12 rue des Lilas, 93100 Montreuil**.

| Champ | 12 rue des Lilas (Montreuil) | 45 av. Jean Jaurès (Clamart) | 8 rue du Parc (Versailles) |
|---|---|---|---|
| Année | 1965 | 1985 | 2005 |
| Niveaux | RDC + 6 | RDC + 4 | RDC + 3 |
| Logements | 21 (3 par niveau) | 15 | 12 |
| Toit | Toit-terrasse bitumé sombre, **non isolé**, 420 m² | Tuiles, isolation moyenne, 300 m² | Isolé, clair, 260 m² |
| Prix au m² | 5 100 € | 5 900 € | 7 200 € |
| DPE | E | D | C |
| Sol argileux (Géorisques) | aléa moyen, fissures existantes | aléa fort | aléa faible |
| Ensoleillement du toit / îlot de chaleur / végétation (Geominnov) | 92 / 78 / 9 % | 70 / 52 / 24 % | 55 / 30 / 41 % |
| Jours > 35 °C (2025 / 2030 / 2050) | 6 / 11 / 24 | 4 / 8 / 19 | 3 / 6 / 15 |
| Nuits > 20 °C (2025 / 2030 / 2050) | 9 / 17 / 38 | 5 / 11 / 27 | 2 / 6 / 18 |
| Jours de gel (2025 / 2030 / 2050) | 22 / 16 / 9 | 26 / 19 / 11 | 30 / 23 / 14 |
| Vague de froid extrême | −11 °C | −12 °C | −13 °C |
| Colonnes d'eau calorifugées (isolées contre le gel) | non | oui | oui |
| Coût moyen des sinistres du quartier (assureur, anonymisé) | 312 €/an | 268 €/an | 141 €/an |

Si l'adresse tapée est inconnue, prendre un des 3 immeubles de façon **déterministe** (hash de l'adresse modulo 3) et remplacer l'adresse affichée par celle tapée. La démo ne doit jamais planter.

### 4.2 Habitants du 12 rue des Lilas (21 lots)

Chaque lot a les champs suivants : `id, numero (ex. "6-A"), nom, etage (0 = RDC), colonne (0, 1 ou 2), surface, tantiemes, statut (occupant | bailleur), profil (retraite | famille | bailleur | jeune_actif | investisseur | couple), orientation (sud | nord | traversant), revenusModestes, locataire? {nom, situation, loyer}, note`.

Les **tantièmes** sont proportionnels aux surfaces, et leur somme vaut exactement 1000.

Profils clés à inclure :
- **Maya L.** : 3-A, 52 m², sud, porteuse du projet.
- **M. Bernard** : 6-A, 78 ans, retraité, juste sous le toit-terrasse, revenus modestes.
- **Famille Roche** : 6-C, enfant asthmatique.
- **M. Rossi** : RDC-A, côté nord, peu exposé à la chaleur. C'est lui qui risque de bloquer le vote.
- **Mme Moreau** : 4-C, 81 ans, vit seule.
- **Famille Martin** : 1-A, 2 enfants. **Famille Benali** : 2-A, un bébé.
- **Bailleurs** avec leurs locataires :
  - Mme Diallo (3-B), louée à Karim, 31 ans, infirmier de nuit, 880 €/mois ;
  - M. Ferreira, propriétaire de 3 lots (1-B, 4-B, 6-B), loués à Lucas (étudiant), Awa (jeune diplômée) et Fatou (aide-soignante), 820 à 890 €/mois ;
  - SCI Horizon (2-B, 5-B), louée à Inès et Hugo, et à Thomas (développeur en télétravail).
- Les autres lots sont des familles, des couples et des jeunes actifs. Environ un tiers des lots sont loués.

### 4.3 Catalogue de solutions, avec des prix réalistes

Ce sont des prix de marché, à présenter comme des **estimations à confirmer par devis**.

| id | Solution | Catégorie | Coût | Gain en canicule (moyen / dernier étage) | Gain chauffage | Aide MaPrimeRénov' | Phase |
|---|---|---|---|---|---|---|---|
| g1 | Fermer volets et rideaux côté soleil | geste gratuit | 0 € | −1,5 °C | — | non | 1 |
| g2 | Aérer la nuit (ventilation traversante) | geste gratuit | 0 € | −1 °C | — | non | 1 |
| g3 | Couper et purger l'eau avant une absence en hiver | geste gratuit | 0 € | — | évite le gel | non | 1 |
| g4 | Signaler et dater toute fissure (photo) | geste gratuit | 0 € | — | — | non | 1 |
| i1 | Film anti-chaleur sur les vitres | petit travail chez soi | ≈ 280 €/logement | −1 °C | — | non | 1 |
| i2 | Ventilateur de plafond | petit travail chez soi | ≈ 320 €/logement | −0,8 °C (ressenti −2 à −3 °C) | — | non | 1 |
| i3 | Robinets thermostatiques + joints | petit travail chez soi | ≈ 260 €/logement | — | −8 % | non | 1 |
| c1 | **Isolation du toit-terrasse par l'extérieur** | collectif (vote en AG) | 420 m² × 175 € = **73 500 €** (marché : 120 à 230 €/m²) | −1,2 / **−4,5 °C** | −18 % | oui | 2 |
| c2 | **Revêtement réfléchissant « cool roof »** | collectif | 420 m² × 28 € = **11 760 €** (marché : 20 à 35 €/m²) | −0,8 / −2,5 °C | — | non | 1 |
| c3 | Volets et brise-soleil, façade sud | collectif | 30 fenêtres × 950 € = **28 500 €** | −2,5 °C | −2 % | oui | 2 |
| c4 | Végétaliser la cour + 5 arbres | collectif | **14 000 €** | −0,7 °C | — | non | 2 |
| c5 | **Isoler les colonnes d'eau + câble antigel** | collectif | **6 500 €** | — | −3 % | oui | 1 |
| c6 | **Drainage et gestion des eaux de pluie** en pied d'immeuble (contre les fissures) | collectif | **22 000 €** | — | — | non | 1 |
| c7 | Ventilation nocturne / VMC hygroréglable | collectif | **38 000 €** | −1,3 °C | −6 % | oui | 3 |
| c8 | Jauges de suivi des fissures + diagnostic de structure | collectif | **3 500 €** | — | — | non | 1 |

Les gains ne s'additionnent pas simplement. Utiliser un rendement décroissant : `gain = max × (1 − e^(−somme/max))`, avec `max` = 6,5 °C pour un étage courant et 11 °C pour le dernier étage.

Plan par défaut : toutes les solutions sauf c7. Pour l'immeuble des Lilas, cela donne environ **198 000 € de travaux collectifs** avant aides.

### 4.4 Coût de ne rien faire, avec des montants réalistes

C'est le cœur de la persuasion. Il faut l'afficher sous la forme **« Si ça arrive : X € — La solution : Y € »**.

| id | Conséquence si on ne fait rien | Montant si ça arrive | Probabilité sur 15 ans | Solution qui l'évite | Coût de la solution | Source à citer |
|---|---|---|---|---|---|---|
| k1 | **Reprise des fondations (micropieux) après des fissures dues à la sécheresse** | **160 000 €** | 30 % | Drainage c6 + jauges c8 | **25 500 €** | Micropieux > 100 000 € en moyenne ; RGA = 1re cause d'indemnisation catastrophe naturelle sur 10 ans ; 16 500 € en moyenne par sinistre sur une maison (ministère de la Transition écologique) |
| k2 | **Perte de valeur si le DPE de l'immeuble passe de E à F** | 5 % de la valeur totale ≈ **290 000 €** (environ 13 000 € par appartement) | 60 % | Isolation du toit c1 + brise-soleil c3 | **102 000 €** avant aides | Notaires de France, étude « valeur verte » : appartements G environ 12 % moins chers que D ; décote F-G d'environ 5 % en petite couronne |
| k3 | Réfection d'urgence de l'étanchéité du toit (chocs thermiques, grêle) | 420 m² × 95 € ≈ **40 000 €** + dégâts dans les logements | 70 % | Cool roof c2 (et étanchéité refaite avec c1) | **11 760 €** | Prix de marché |
| k4 | Climatiseurs achetés appartement par appartement | 21 × 1 800 € ≈ **37 800 €** + électricité | 80 % | Brise-soleil c3 | **28 500 €** | Prix de marché |
| k5 | **Colonne d'eau gelée qui inonde 5 à 8 logements** (grand froid) | **≈ 18 000 €** | 35 % | Isolation des colonnes c5 | **6 500 €** | Coût moyen d'un dégât des eaux ≈ 1 250 € (France Assureurs) ; une colonne commune touche plusieurs logements |
| k6 | Loyers perdus : logements interdits à la location (loi Climat : G en 2025, F en 2028, E en 2034) | 1 an de loyer par logement loué ≈ **77 000 €** | 50 % | Isolation du toit c1 | inclus | Loi Climat et Résilience |

Pour chaque conséquence, afficher le **montant brut**, le **risque pondéré** (montant × probabilité) et le **ratio** (par exemple « 1 € de prévention évite 6 € de dégâts »).

Le dossier mentionnait l'exemple « 150 000 € de dégâts contre 2 000 € de solution ». Les chiffres ci-dessus en sont la version réaliste et sourcée.

### 4.5 Aides (calcul simplifié, toujours marqué « estimation »)

- **MaPrimeRénov' Copropriété** : 30 % des travaux éligibles, plafond 25 000 € par logement, sous condition d'un gain énergétique d'au moins 35 % validé par un audit. Plus une prime de 1 500 € par foyer modeste occupant.
- **CEE** (certificats d'économies d'énergie) : 5 % des travaux collectifs.
- **Aides locales** : 5 % (paramétrable).

Résultat attendu pour l'immeuble des Lilas : environ 71 000 € d'aides, soit environ **126 000 € net** à répartir.

### 4 bis. Données réelles : d'où elles viennent

**Règle d'or : l'IA ne fabrique jamais un chiffre.** Les chiffres viennent des sources ci-dessous ; l'IA sert seulement à analyser des photos et à rédiger des textes.

| Besoin | Source réelle | Accès | Usage dans BatiScore |
|---|---|---|---|
| Adresse → coordonnées | Base Adresse Nationale (API Adresse / Géoplateforme IGN) | gratuit, sans clé | autocomplétion, latitude et longitude, code INSEE |
| **Géologie** : sol argileux, mouvements de terrain, cavités, radon, inondation | **API Géorisques** (données du **BRGM**), zonage argiles millésime 2026 | gratuit, sans clé | critère « Avenir », risque fissures, points de faille de la 3D |
| Historique des catastrophes naturelles de la commune | API Géorisques (arrêtés CatNat / GASPAR) | gratuit | frise « sécheresses reconnues depuis 1989 », datamining |
| **Climat futur** : températures 1950-2050 | **Open-Meteo Climate API** (modèles CMIP6, données corrigées) | gratuit, sans clé | calcul des jours > 35 °C, nuits > 20 °C et jours de gel pour 2025, 2030 et 2050, à l'adresse exacte |
| Climat passé | Open-Meteo Historical Weather API | gratuit | tendance 1990-2025, validation des projections |
| Référence officielle du climat futur | DRIAS / TRACC (Météo-France) | téléchargement uniquement, pas d'API | citée comme référence. Optionnel : pré-calculer les indicateurs TRACC pour l'Île-de-France dans un JSON |
| **Prévisions à 7 jours** (alerte canicule) | Open-Meteo Forecast API, avec le modèle Météo-France (`meteofrance_seamless`) | gratuit | § 8 ter |
| **Le bâtiment** : année, hauteur, emprise au sol, DPE, matériaux, vitrage, chauffage, exposition aux argiles | **API BDNB Open** (CSTB) | gratuit, avec un quota | pré-remplir le diagnostic, et **générer la forme 3D réelle** (emprise extrudée à la hauteur réelle) |
| Prix de l'immobilier | DVF (Demandes de valeurs foncières, data.gouv) | gratuit | prix au m² réel du quartier, pour la perte ou le gain de valeur |
| Ensoleillement, îlot de chaleur, végétation | Geominnov | sur partenariat | **simulé** pour l'instant (badge « Simulé ») |

**Consignes à Claude Code :**
1. Avant de coder chaque appel, **vérifie l'URL exacte et les paramètres dans la documentation officielle à jour** de l'API.
2. Tous les appels passent par `/api/*` (serverless), avec un délai maximal de 6 s.
3. **Mode secours obligatoire** : `npm run datamining` (§ 15) enregistre les vraies réponses pour les 3 adresses de démo dans `public/data/*.json`. Si une API ne répond pas pendant la présentation, l'appli bascule sans bruit sur ces fichiers et affiche un petit badge « données en cache du JJ/MM ». **La démo ne doit jamais tomber en panne à cause d'une API.**
4. Pour une adresse inconnue : vraies données si possible, et pour ce qui manque, les valeurs simulées de la commune, avec le badge « Simulé ».

---

## 5. Moteur de calcul (`src/engine.ts`, fonctions pures et testées)

### 5.1 Score A–E
Le principe : **risque = danger climatique × exposition × fragilité du bâtiment.**

Les 5 critères sont notés de 0 (très bon) à 100 (très mauvais), avec ces poids :

| Critère | Poids | Formule de base | Effet des travaux |
|---|---|---|---|
| Toit | 25 % | `(100 − isolation) × 0,5 + ensoleillement × 0,3` | c1 : −50 ; c2 : −22 |
| Façades et fenêtres | 20 % | 35 si protections solaires, sinon 62 ; +8 si vitrage ancien | c3 : −40 |
| Ventilation | 15 % | 62 si naturelle, 48 si simple flux, 30 si hygroréglable | c7 : −40 |
| Environnement | 20 % | `îlot × 0,5 + (100 − végétation) × 0,3` | c4 : −18 |
| Avenir | 20 % | `jours35 × 1,1 + nuits20 × 0,6 + argile × (1 + 0,25 × indiceAnnée) + 8 si colonnes non isolées` | c6 : −18 ; c5 : −6 ; c1 : −10 ; c3 : −8 |

Pour l'argile : faible = 10, moyen = 25, fort = 38. L'indice d'année vaut 0 en 2025, 1 en 2030 et 2 en 2050.

Conversion en lettre : A < 20 ≤ B < 40 ≤ C < 55 ≤ D < 70 ≤ E.
Couleurs : A `#038141`, B `#85BB2F`, C `#FECB02`, D `#EE8100`, E `#E63E11`.

**Résultats attendus** (à vérifier par un test) : les Lilas sont **D (≈ 64) en 2025**, D en 2030 et **E en 2050**. La phrase générée doit être « Si on ne fait rien, l'immeuble passera de **D à E vers 2039** ». Après le plan par défaut, l'immeuble est noté **B**.

### 5.2 Score par risque (0–100), utilisé par la 3D
- **Chaleur** : moyenne(toit, façades, environnement) + 9 × indice d'année.
- **Froid** : `(100 − isolation toit) × 0,55` + 30 si colonnes non isolées + 12 si vitrage ancien ; c1 : −38 ; c5 : −28.
- **Sécheresse (fissures)** : argile (faible 18, moyen 50, fort 72) + 15 si fissures existantes + 10 × indice d'année ; c6 : −35 ; c8 : −8 ; c4 : −6.
- **Orage et grêle** : 40 + 22 si toit bitumé + 8 × indice d'année ; c1 : −18 ; c6 : −18 ; c2 : −8.

### 5.3 Par logement
- **Température en canicule** : `27 + îlot/100 × 2 + (étage/nbÉtages) × 1,5` ; au dernier étage, `+ (100 − isolation)/100 × 4,5` ; orientation sud +1,5, nord −0,6, traversant −1 ; 2030 +0,9, 2050 +2,6 ; puis on retire les gains des travaux (§ 4.3). Minimum 24 °C.
  Valeurs attendues : le 6-A est à environ **38 °C en 2050** sans travaux et **30 °C** après.
- **Heures de surchauffe** par été : `(temp − 26) × 95`.
- **Grand froid** :
  - consommation de chauffage selon le DPE (D 230, E 300, F 380 kWh/m²/an), avec +45 % au dernier étage non isolé et +12 % au RDC ;
  - prix : 0,16 €/kWh ;
  - **température ressentie** à −11 °C dehors : 19 °C, moins 3,5 °C au dernier étage non isolé, moins 1,2 °C au RDC, moins 0,8 °C côté nord ou avec un vitrage ancien. Le 6-A doit être à environ **15 °C ressentis** sans travaux et **18,8 °C** après.
- **Gain de valeur** : 5 % de la valeur du logement si c1 ou c3 sont faits.
- **Part du coût de ne rien faire** : somme des risques pondérés × tantièmes / 1000.

### 5.4 Répartition des coûts (3 modes, dont la somme est toujours égale au total)
1. **Classique** : selon les tantièmes.
2. **Selon le bénéfice** : 50 % selon les tantièmes et 50 % selon le confort gagné (°C gagnés × surface).
3. **Solidaire et phasé** : comme le mode 2, avec −20 % pour les foyers modestes occupants. La part de chaque lot est bornée entre 70 % et 115 % de sa part classique, puis on renormalise.

Afficher le bandeau : « Toute répartition différente des tantièmes doit être votée en AG. Proposition indicative. »

### 5.5 Simulation du vote en AG
Pour chaque lot, on compare un **bénéfice perçu** à l'**effort demandé** :
- **sans argumentaire**, le bénéfice perçu vaut `°C gagnés × 350 + économie de chauffage annuelle × 1,5` ;
- **avec l'argumentaire BatiScore**, on ajoute `gain de valeur × 0,1 + part de l'inaction × 0,1 + loyer annuel protégé × 0,5 + climatiseur évité × 0,5` ;
- l'effort vaut `à payer au départ + mensualité × 12 × 1,2` ;
- le lot vote **pour** si le rapport bénéfice/effort est d'au moins 1,5 ;
- le risque de blocage est élevé si ce rapport est inférieur à 0,8, moyen entre 0,8 et 1,5.

La majorité de l'article 25 exige **plus de 500/1000 tantièmes**. Résultat attendu : environ **0 tantième sans argumentaire**, et **750 à 870 avec** (selon le mode). C'est la démonstration de l'impact de l'appli.

### 5.6 Financement par l'assureur
Trois curseurs : part avancée (0–60 %, **40 %** par défaut), durée (2–7 ans, **5** par défaut), taux (0–3 %, **0 %** par défaut).
Pour chaque lot : montant à payer au départ, et mensualité (formule d'emprunt classique ; si le taux est 0 %, capital / nombre de mois).
La prime d'assurance reste **stable**.
**Côté assureur** : sinistres évités (somme des risques pondérés de k1, k3 et k5) comparés au montant avancé, avec la phrase « chaque euro investi en prévention évite X € de sinistres ».

---

## 6. ⭐ Le jumeau 3D interactif (la différenciation principale)

Créer `src/Building3D.tsx`. L'immeuble est construit **en code** avec des formes simples (pas de fichier 3D à télécharger).

### 6.1 Géométrie
- Chaque logement est un bloc cliquable : 4 m de large, 3 m de haut, 9 m de profondeur, disposés en 3 colonnes sur RDC + N étages, d'après les vrais lots (§ 4.2).
- Fenêtres sur les façades sud (avant) et nord, porte d'entrée, toit-terrasse avec acrotère (le muret en bordure du toit).
- Colonne d'eau visible sur le côté de l'immeuble, un sol, un ciel coloré selon le scénario, et des ombres portées.

### 6.2 Interactions (obligatoires)
- **OrbitControls** : rotation, zoom et déplacement à la souris et au doigt, avec amortissement. Distance de 14 à 80. On ne doit pas pouvoir passer sous le sol. Rotation automatique activable.
- **Survol d'un logement** : il s'éclaire légèrement, le curseur devient une main, et une étiquette affiche « 6-A · 38,2 °C ».
- **Clic sur un logement** : il est sélectionné (contour blanc et pulsation), et un panneau latéral affiche :
  - l'occupant, et le locataire s'il y en a un ;
  - la température en canicule (2025 et 2050), avant et après travaux ;
  - la température ressentie en grand froid et la facture de chauffage ;
  - la lettre du logement ;
  - la comparaison « Si on ne fait rien : X € pour vous / Votre part de la solution : Y € » ;
  - un bouton « Voir son argumentaire ».
- **Points de faille** : des pastilles rouges « ! » qui pulsent, placées dans la scène (avec `<Html>`). Un clic ouvre une fiche : titre, explication, **coût si ça arrive**, solution et son prix.
- **Commandes en surimpression** :
  - les onglets de scénario : 🔥 Canicule · ❄️ Grand froid · 🏚 Sécheresse / fissures · ⛈ Orage / grêle ;
  - la frise **2025 / 2030 / 2050**, qui intensifie les effets ;
  - l'interrupteur **Avant / Après travaux** ;
  - « Afficher les valeurs de tous les logements » ;
  - la rotation automatique ;
  - une légende des couleurs.

### 6.3 Les 4 scénarios (ce qui doit se voir)

| Scénario | Couleur des logements | Effets animés | Points de faille |
|---|---|---|---|
| **Canicule** | Température de 24 °C (vert d'eau) à 39 °C (rouge sombre) | Soleil visible, lumière chaude, **ondes de chaleur** qui montent du toit (plans orange qui s'effacent), toit qui « rougeoie » s'il est sombre | Toit à ~70 °C en surface ; façade sud sans protection (nombre de jours > 35 °C) ; cour bétonnée = îlot de chaleur (végétation en %, donnée Geominnov) |
| **Grand froid** (−11 °C) | Température ressentie de 14,5 °C (bleu profond) à 19 °C (blanc) | **Chute de neige** (particules), fenêtres éclairées, **fuites de chaleur** (cônes orange) au-dessus du toit non isolé, **colonne d'eau gelée** (bleu glacé, stalactites, pulsation) | Colonne non isolée : « inondation de 5 à 8 logements ≈ 18 000 € — solution 6 500 € » ; fuite de chaleur par le toit (6e étage à 15 °C ressentis) |
| **Sécheresse / fissures** | Risque de fissure, plus fort en bas de l'immeuble (beige → brun) | **Fissures dans le sol** autour de l'immeuble et **fissures en escalier** dans les angles de façade, qui **grandissent selon l'année** (2025 → 2050) | « Fissure en escalier : reprise des fondations ≈ 160 000 € — solution : drainage + jauges ≈ 25 500 € » ; sol argileux qui se rétracte |
| **Orage / grêle** | Risque d'infiltration (dernier étage et RDC plus touchés) | Ciel sombre, **pluie** (particules rapides), **éclairs** (flash de lumière toutes les 5 s), **flaques** sur le toit | Étanchéité fatiguée : « réfection d'urgence ≈ 40 000 € » ; gouttières qui débordent et détrempent le sol argileux |

### 6.4 Mode « Après travaux » (les travaux doivent se voir en 3D)
- **c1** : une couche d'isolant jaune apparaît sous le toit ; les fuites de chaleur disparaissent.
- **c2** : le toit devient blanc ; les ondes de chaleur disparaissent.
- **c3** : des lames de brise-soleil apparaissent sur la façade sud, à chaque étage.
- **c4** : des arbres et une pelouse apparaissent dans la cour.
- **c5** : la colonne devient plus épaisse et grise ; plus de glace.
- **c6** : un anneau bleu de drainage apparaît autour de l'immeuble ; les fissures se réduisent nettement.
- Les couleurs des logements se recalculent en direct.
- **Animation de transition** de 1 s lors du passage avant → après.

### 6.5 Performance
Viser 60 images/s sur un ordinateur portable et rester fluide sur mobile : `dpr={[1, 2]}`, au maximum ~2 500 particules, ombres en 2048 px. Le canvas fait 70 % de la hauteur de l'écran sur ordinateur et 60 % sur mobile.

### 6.6 ⭐ Vue éclatée (« dissection » de l'immeuble) avec zones de turbulence

**Référence visuelle : `reference-vue-eclatee.png`, à ouvrir absolument.** On y voit une maison en **vue éclatée isométrique**, style **plan technique** :
- un fond bleu-vert sombre en léger dégradé ;
- les arêtes dessinées en **fil de fer**, de deux couleurs : **vert menthe** pour la structure et **rose/magenta** pour les éléments mis en avant ;
- le **toit soulevé** au-dessus du reste ;
- des **lignes pointillées verticales** qui relient chaque couche à sa place d'origine ;
- des **flèches de cote** (dimensions) ;
- des **lignes d'appel** qui finissent par une **pastille ronde** ;
- et surtout des **« zones de turbulence »** : des taches lumineuses dégradées (cœur rose vif, halo rose puis vert d'eau) posées sur les surfaces à problème.

**Il faut reproduire exactement ce principe sur notre immeuble.**

**Commandes :**
- un bouton **« Vue assemblée / Vue éclatée »** ;
- un curseur **« Éclatement » de 0 à 100 %**, qui anime l'écartement des couches en 1,2 s (easing) ;
- un sélecteur de style **« Réaliste / Plan technique »**. La vue éclatée passe automatiquement en style plan technique.

**Les couches** (de haut en bas). Chacune se soulève ou s'écarte, reliée à sa position d'origine par une ligne pointillée verticale :
1. **Revêtement et étanchéité du toit** : soulevé de +6 m.
2. **Isolant du toit** : soulevé de +4 m. Il est absent, ou en pointillés rouges, s'il n'y a pas d'isolation.
3. **Chaque niveau** (dalle et logements) : écarté verticalement de 1,2 m par niveau.
4. **Façade sud** (fenêtres et brise-soleil) : se détache vers l'avant de +3 m, comme un panneau.
5. **Colonne d'eau** et réseaux : se décalent sur le côté.
6. **Fondations** : descendent de −2 m.
7. **Bloc de sol argileux** sous l'immeuble : coupe du terrain avec des strates, et des fissures de retrait quand le risque sécheresse est élevé.

**Le style plan technique :**
- fond en dégradé `#1f4a52` vers `#2b5c61` ;
- arêtes en `EdgesGeometry` + `LineSegments` : vert menthe `#5fd3b5` pour la structure, rose `#ff6fb5` pour les éléments en faute ;
- faces très transparentes (opacité 0,06) ;
- **cotes** : flèches et texte en `<Html>`, par exemple « H = 21 m », « Toit 420 m² », « Largeur 12 m » ; avec la BDNB, ce sont les vraies dimensions ;
- caméra **orthographique isométrique** disponible (bouton « Isométrique »), en plus de la perspective libre.

**Les zones de turbulence (points chauds) :**
- Taches lumineuses posées sur la surface concernée, avec un dégradé radial : cœur `#ff4fa3`, puis rose clair, puis halo `#3fbfa3` transparent. Texture générée dans un canvas, ou shader.
- Elles sont **animées** : pulsation lente et contour légèrement déformé par du bruit, pour faire « turbulence ».
- **Leur taille et leur intensité dépendent du score de risque** (0–100) du scénario et de l'année choisis.
- Elles **diminuent ou disparaissent** quand on active les travaux qui corrigent le problème.
- Chaque zone a une **ligne d'appel** qui se termine par une pastille ronde. **Au clic**, une fiche s'ouvre : le problème, la donnée réelle et sa source, le coût si ça arrive, la solution et son prix.

| Scénario | Zones de turbulence |
|---|---|
| Canicule | dessus du toit-terrasse, logements du dernier étage, fenêtres de la façade sud |
| Grand froid | isolant manquant du toit (fuite de chaleur), menuiseries, colonne d'eau en cave |
| Sécheresse | angles des fondations, bloc de sol argileux (fissures), pied de façade |
| Orage / grêle | relevés d'étanchéité du toit, descentes d'eau pluviale, sous-sol |

**Interactions** : rotation et zoom ; clic sur une couche pour l'**isoler** (les autres s'estompent à 15 %) ; survol qui affiche le nom de la couche. Le mode « Après travaux » fonctionne aussi en vue éclatée : par exemple, la couche d'isolant apparaît en vert.

**Usage à l'oral** : c'est **l'écran choc de la démo**. On ouvre l'immeuble comme une maquette et on montre exactement où il va céder.

---

## 7. Écrans

Navigation avec un stepper en haut. Interface **mobile first**. Sélecteur « Je suis : copropriétaire / assureur ».

1. **Accueil** : promesse « Votre immeuble est-il prêt pour les étés… et les hivers qui arrivent ? », champ d'adresse avec suggestions, bouton « Obtenir mon BatiScore en 30 secondes », lien de démo « 12 rue des Lilas, Montreuil ». Ajouter un mini-aperçu 3D qui tourne, plus 3 bénéfices.
2. **Chargement** (2,5 s) : « Ensoleillement et îlot de chaleur (Geominnov)… Sol argileux (Géorisques)… Projections Météo-France 2050… Sinistres du quartier (assureur)… »
3. **Diagnostic** :
   - grande échelle A–E et phrase sur le score futur ;
   - frise 2025 / 2030 / 2050 ;
   - **4 jauges de risque** (canicule, froid, fissures, orage) ;
   - 5 cartes de critères ;
   - indicateurs : jours > 35 °C, nuits > 20 °C, jours de gel, température maximale au dernier étage, heures de surchauffe, sinistres du quartier ;
   - bloc « Affiner mon score » : choix du DPE et cases photo (« toit sombre », « pas de volets », « fissure visible ») qui augmentent l'indice de confiance ;
   - liste des sources ;
   - bouton principal **« Voir les failles en 3D »**.
4. **Jumeau 3D** : tout le § 6.
5. **Plan et budget** :
   - solutions en 3 colonnes à cocher, avec le phasage en 3 étapes ;
   - total, aides détaillées, net à répartir ;
   - les 4 chiffres pour Maya : coût après aides, gain de confort, économies, retour sur investissement ;
   - passage de lettre (« D → B ») ;
   - **section « Ne rien faire coûte plus cher »** : une carte par conséquence du § 4.4, sous la forme « Si ça arrive : 160 000 € / La solution : 25 500 € », avec une barre comparative et le ratio ;
   - grand total sur 15 ans : environ 610 000 € de risques bruts, ou environ 320 000 € en risques pondérés, contre environ 126 000 € net de travaux.
6. **Convaincre les copropriétaires** :
   - une carte par lot, avec son profil ;
   - un message généré selon le profil (retraité au dernier étage → santé ; famille → enfants, valeur, facture ; bailleur → loi Climat et loyer menacé ; RDC → fissures et fondations, sa part des 160 000 € ; investisseur → valeur et vacance locative) ;
   - **les chiffres du lot** dans le message : °C avant/après, mensualité, gain de valeur, part du coût de l'inaction ;
   - choix du ton (chaleureux, factuel, direct) et du format (WhatsApp, e-mail, mot dans la boîte aux lettres) ;
   - boutons Copier et Ouvrir WhatsApp (`https://wa.me/?text=`) ;
   - compteur « Votes probables : sans argumentaire 0 / avec BatiScore 748 tantièmes ».
7. **⭐ Espace locataires — « Le Pacte des locataires »** (voir § 8).
8. **Répartition** : les 3 modes côte à côte, un tableau par lot (montant, écart avec le mode classique, à payer au départ, mensualité, °C gagnés, risque de blocage, vote probable), une jauge des voix pour (seuil à 501), et un interrupteur « avec / sans argumentaire ».
9. **Financement** : les curseurs, le reste à payer par lot (minimum, maximum, et le lot de Maya), la prime stable, le retour sur investissement pour l'assureur, et des badges pour les autres risques repérés (fissures, orage).
10. **Kit AG** : document imprimable (`@media print`, 2 à 4 pages A4) contenant le diagnostic, une capture de la 3D (`canvas.toDataURL`, avec `preserveDrawingBuffer`), le plan phasé, le budget et les aides, le tableau « ne rien faire / agir », la répartition retenue, le financement, et un **projet de résolution** type. Boutons Imprimer/PDF et « Envoyer au syndic » (`mailto:`).
11. **Après travaux** : animation du score D → B, prime stable, impact (°C gagnés, heures de surchauffe évitées, sinistres évités).
12. **Scanner de fissures** (§ 8 bis), accessible depuis le Diagnostic et depuis la 3D en mode sécheresse.
13. **Alerte canicule** (§ 8 ter) : bandeau en haut de l'appli et page dédiée.
14. **Données et analyses** (§ 15) : les résultats du datamining présentés en graphiques.
15. **Vue assureur (Sophie)** : portefeuille fictif de 25 copropriétés (répartition A–E, montant avancé, sinistres évités, copros ayant voté des travaux, top 5 des immeubles à risque avec leur risque principal).

---

## 8. ⭐ L'espace locataires : vraiment les convaincre d'adhérer

Les locataires ne votent pas, mais ils influencent leur propriétaire. Cet espace doit être **émotionnel, simple et concret**. C'est une page de persuasion, pas un tableau.

- **Choix du locataire** (Karim, Awa, Lucas, Fatou, Thomas, Inès et Hugo…), ou un lien direct par logement.
- **Accroche personnalisée en grand** : « Karim, l'été dernier il a fait 31,3 °C dans votre logement. En 2050, ce sera 33,9 °C. »
- **Comparaison visuelle** avant / après (deux thermomètres animés), plus une mini-vue 3D centrée sur **son** logement en surbrillance.
- **5 arguments** sous forme de cartes avec icônes :
  1. **Un logement plus frais** : °C gagnés, heures d'étuve évitées par été.
  2. **Moins de charges** : économie de chauffage en € par an ; plus besoin de climatiseur mobile (≈ 400 €).
  3. **0 € pour vous** : les travaux des parties communes sont payés par les propriétaires.
  4. **Vous gardez votre logement** : sans travaux, un logement classé E ne pourra plus être loué en 2034 (loi Climat).
  5. **Votre santé** : au-delà de 28 °C la nuit, on ne récupère plus. Adapter le texte à la situation : travail de nuit pour Karim, télétravail pour Thomas.
- **Preuve sociale** : bouton **« J'adhère au Pacte »** et compteur « 4 locataires sur 7 ont déjà adhéré », avec des avatars.
- **Message prêt à envoyer au propriétaire**, avec ses chiffres : boutons Copier et WhatsApp.
- **Affiche pour le hall** : version imprimable « Locataires du 12 rue des Lilas : votre logement va-t-il tenir l'été 2050 ? Scannez pour voir », avec un QR code vers la page locataires (librairie `qrcode`).
- **Ton** : chaleureux et concret, sans jargon. Expliquer les mots techniques (DPE, AG…) dans des info-bulles.

**Point juridique à afficher honnêtement** : le loyer ne peut pas augmenter pendant le bail à cause de ces travaux. Une éventuelle réévaluation au renouvellement du bail reste encadrée par la loi. Ne rien promettre de plus.

---

## 8 bis. ⭐ Scanner de fissures par IA

**Parcours** :
1. L'habitant prend ou importe une photo de la fissure (`<input type="file" accept="image/*" capture="environment">`).
2. Il **pose une pièce à côté** pour donner l'échelle : pièce de 1 € = 23,25 mm, pièce de 2 € = 25,75 mm, au choix.
3. **Analyse IA** : la fonction `/api/fissure` envoie l'image à l'API vision de Claude. Elle demande une réponse JSON stricte avec : la largeur estimée en mm, l'orientation (verticale, horizontale, en escalier ou oblique), la forme (en escalier dans un angle = signe typique de sol argileux), la gravité, la cause probable, et un **indice de confiance**.
4. **Mode manuel et mode secours** (sans clé API ou si la confiance est faible) : l'utilisateur clique sur les deux bords de la pièce, puis sur les deux bords de la fissure, et l'appli calcule la largeur par simple règle de trois.
5. **Classement** : moins de 0,2 mm = microfissure (à surveiller) ; de 0,2 à 2 mm = fissure (à surveiller par un professionnel) ; plus de 2 mm = **lézarde** (expertise de structure recommandée).
6. **Suivi dans le temps** : chaque photo est enregistrée avec sa date, sa largeur et sa localisation (« angle sud-est, RDC »). Une courbe montre l'évolution, et une alerte s'affiche si la fissure s'élargit de plus de 0,5 mm en 3 mois.
7. **Effets** : le score « Sécheresse » est affiné, une zone de turbulence s'ajoute à l'endroit indiqué dans la 3D, et le Kit AG reçoit une annexe « Suivi des fissures ».
8. **Démo** : prévoir 2 photos d'exemple intégrées (une microfissure, une fissure en escalier), pour présenter sans avoir de vraie fissure sous la main.

L'écran affiche toujours ce message : « Estimation automatique, qui ne remplace pas l'avis d'un expert en structure. »

## 8 ter. ⭐ Alerte canicule de l'immeuble

- Chaque jour, la fonction `/api/previsions` interroge les **prévisions à 7 jours** d'Open-Meteo, avec le modèle Météo-France, pour la position de l'immeuble.
- **Seuil canicule pour Paris et la petite couronne** : au moins 3 jours consécutifs avec une température minimale ≥ 21 °C **et** une maximale ≥ 31 °C. Le seuil est modifiable selon le département.
- Si le seuil est atteint, un **bandeau rouge** s'affiche : « Canicule prévue à partir de jeudi : 34 °C le jour, 23 °C la nuit ». Il donne la température estimée dans chaque logement, avec le modèle du § 5.3 appliqué à la prévision.
- **Plan canicule de l'immeuble** :
  - liste des **voisins fragiles** qui ont accepté d'y figurer (M. Bernard au 6-A, Mme Moreau au 4-C), avec un binôme de voisins pour aller les voir ;
  - check-list (volets fermés en journée, aération la nuit, hydratation) ;
  - message WhatsApp prêt à envoyer au groupe de l'immeuble ;
  - rappel du numéro **Canicule Info Service, 0 800 06 66 66** (appel gratuit).
- Un bouton **« Simuler une canicule »** permet de la déclencher pendant la démo.
- **Lien avec le projet** : après l'alerte, afficher « Avec les travaux, M. Bernard aurait 30 °C au lieu de 38 °C ». L'alerte devient un argument pour l'AG.

---

## 9. Design

- Nom et logo **BatiScore** : lettre « B » dans une pastille dégradée du vert au rouge, et texte en Space Grotesk ou Inter.
- Couleur principale teal-600 (fraîcheur), accent orange (chaleur), bleu glacier pour le froid.
- Le score A–E et la 3D sont les deux éléments visuels centraux.
- Phrases courtes, info-bulles « ? » sur les termes techniques. Contrastes AA. `aria-label` sur les jauges.
- Pied de page : « BatiScore — projet FC Impactant × Geominnov — démo, données simulées, chiffres indicatifs », plus un bouton « Réinitialiser la démo ».

---

## 10. Structure du projet

```
batiscore/
├── src/
│   ├── data.ts            # immeubles, lots, solutions, conséquences, sources
│   ├── engine.ts          # scores, températures, budget, aides, répartition, vote, financement
│   ├── argumentaires.ts   # messages copropriétaires et locataires
│   ├── Building3D.tsx     # jumeau 3D (scénarios, failles, travaux)
│   ├── store.ts           # zustand + persistance localStorage protégée
│   ├── ui.tsx             # composants (EchelleLettres, Jauge, Card, Segmented…)
│   ├── pages/             # une page par écran
│   └── App.tsx
├── tests/engine.test.ts
├── README.md
└── vercel.json            # optionnel
```

---

## 11. Critères d'acceptation

1. `npm install && npm run dev` fonctionne. `npm run build` passe sans erreur TypeScript. `npm test` est vert.
2. **Tests obligatoires** :
   - la somme des tantièmes vaut 1000 ;
   - les Lilas sont D en 2025, E en 2050, et passent à E vers 2039 ;
   - après le plan par défaut, l'immeuble est noté B ;
   - les 3 modes de répartition ont une somme égale au total (à 30 € près) ;
   - le vote est rejeté sans argumentaire et adopté avec ;
   - la mensualité est correcte avec un taux à 0 %.
3. La 3D tourne, zoome et se clique sur ordinateur et sur mobile ; les 4 scénarios, la frise des années et le mode avant/après changent visiblement la scène ; les points de faille ouvrent leur fiche.
4. Le parcours complet de la démo prend moins de 3 minutes sans bug : adresse → diagnostic → 3D (canicule puis grand froid) → plan (« 160 000 € contre 25 500 € ») → convaincre → locataires → répartition → financement → kit AG.
5. Une adresse inconnue donne quand même un diagnostic cohérent.
6. Le kit AG s'imprime proprement en PDF.
7. Chaque montant porte la mention « estimation ». Les sources sont listées dans l'appli.
8. **Vue éclatée** : le curseur sépare les couches de façon animée ; le style plan technique ressemble à `reference-vue-eclatee.png` (fil de fer vert menthe et rose, pointillés, cotes, pastilles) ; les zones de turbulence pulsent, changent selon le scénario et l'année, diminuent après travaux, et ouvrent une fiche au clic.
9. **Données réelles** : pour « 12 rue des Lilas, Montreuil » (ou toute adresse réelle tapée), l'argile, l'historique CatNat et les projections climatiques viennent des API, avec un badge de source. Si le réseau est coupé, l'appli marche avec le cache.
10. Le scanner de fissures marche **avec** l'IA (si la clé est présente) et **sans** elle (mode manuel). L'alerte canicule se déclenche avec le bouton de simulation.
11. `npm run datamining` s'exécute sans erreur, génère les JSON, les graphiques et **`docs/Rapport_Datamining_BatiScore.docx`**, qui s'ouvre proprement dans Word.

---

## 12. Mise en ligne : GitHub puis Vercel

Mon compte GitHub : **https://github.com/SERGE-DUVAL**

1. Vérifie que `gh` est connecté : `gh auth status`. Sinon, lance `gh auth login`, et je me connecterai dans le navigateur.
2. Crée le dépôt public et pousse le code :
   ```bash
   git init && git add . && git commit -m "BatiScore : MVP démo (diagnostic, jumeau 3D, argumentaires, financement)"
   gh repo create SERGE-DUVAL/batiscore --public --source=. --remote=origin --push
   ```
3. Déploie sur Vercel :
   ```bash
   npm i -g vercel
   vercel login          # je me connecte avec mon compte GitHub
   vercel --prod --yes   # Framework : Vite, build : npm run build, sortie : dist
   ```
   Si la connexion en ligne de commande échoue, donne-moi les 4 clics à faire : vercel.com → Add New → Project → importer `SERGE-DUVAL/batiscore` → Deploy. Chaque `git push` redéploiera ensuite automatiquement.
4. Ajoute la variable d'environnement `ANTHROPIC_API_KEY` sur Vercel (`vercel env add ANTHROPIC_API_KEY`) si je te donne une clé. Sinon, laisse l'appli en mode sans IA, qui doit marcher. **Ne jamais pousser de clé sur GitHub** : `.env` doit être dans `.gitignore`.
5. **À la fin, donne-moi** le lien du dépôt GitHub et l'URL Vercel (`https://batiscore….vercel.app`), et vérifie que le site s'ouvre et que la 3D s'affiche.

---

## 13. README à produire

- Présentation de BatiScore en 5 lignes, avec ce qui le différencie : le jumeau 3D multi-risques et l'aide à la décision collective.
- Installation, lancement, tests et déploiement.
- **Script de démo pour l'oral** : chaque écran à cliquer et la phrase clé à dire. Exemple pour la 3D : « Regardez le 6e étage : 38 °C en 2050. Passons en grand froid : la colonne d'eau gèle, ce qui inonde 8 logements pour 18 000 €. La solution coûte 6 500 €. »
- Hypothèses de calcul et sources, en toute transparence.
- Prochaines étapes : vraies API Geominnov, BDNB, Géorisques et Météo-France ; pilote avec des copropriétés en Île-de-France ; partenariat assureur ; extension aux inondations.

---

## 14. Ordre de réalisation

1. Projet, types, données (§ 4).
2. **Datamining et cache des vraies données** (§ 4 bis et § 15), puis les fonctions `/api`.
3. Moteur de calcul et tests (§ 5).
4. **Jumeau 3D, puis vue éclatée** (§ 6 et § 6.6) : c'est la priorité absolue pour la démo.
5. Scanner de fissures et alerte canicule (§ 8 bis et § 8 ter).
6. Accueil, Diagnostic, Plan avec « ne rien faire / agir ».
7. Convaincre et **Espace locataires** (§ 8).
8. Répartition, Financement, Kit AG, Après travaux, Vue assureur, page Données et analyses.
9. Finitions : responsive, README.
10. **Rapport Word** (§ 16).
11. **GitHub + Vercel** (§ 12), puis vérification en ligne.

---

## 15. Datamining

**Objectif** : extraire, nettoyer, croiser et analyser les données publiques autour de l'immeuble, pour **justifier le score**, **révéler des tendances** et **trouver des immeubles comparables**. On suit la démarche **CRISP-DM** : compréhension du besoin, compréhension des données, préparation, modélisation, évaluation, déploiement.

**Commande** : `npm run datamining`, qui lance `python datamining/run_all.py`.

### 15.1 Collecte (`datamining/01_collecte.py`)
- **Zone d'étude** : la commune de l'immeuble démo (Montreuil, INSEE 93048), plus un rayon de 1 km. Faire de même pour les 2 autres adresses de démo.
- **Données à collecter** :
  - BDNB : tous les bâtiments résidentiels collectifs de la zone (année, hauteur, nombre de logements, DPE, matériaux, exposition aux argiles) ;
  - Géorisques : zonage argiles et **arrêtés CatNat depuis 1982**, par type ;
  - Open-Meteo : historique quotidien 1990-2025 et projections 2025-2050 (plusieurs modèles CMIP6) ;
  - DVF : ventes d'appartements sur 5 ans.
- Données brutes dans `datamining/raw/` (exclues de git si trop lourdes), avec la date d'extraction.

### 15.2 Préparation (`02_preparation.py`)
- Nettoyage : doublons, valeurs manquantes (imputation par la médiane du même type de bâtiment), valeurs aberrantes (méthode IQR), normalisation.
- Indicateurs calculés :
  - par an : jours > 35 °C, nuits > 20 °C, jours de gel, plus longue vague de chaleur, cumul de pluie de l'été ;
  - prix au m² médian par classe DPE (quand la jointure est possible) ;
  - nombre d'arrêtés CatNat sécheresse par décennie.

### 15.3 Analyses et modèles (`03_analyses.py`)
1. **Tendance climatique** : régression linéaire sur 1990-2050 du nombre de jours > 35 °C et de nuits > 20 °C, avec la pente « +X jours par décennie » et une bande d'incertitude entre modèles (minimum / médiane / maximum).
2. **Clustering des immeubles** : K-means (k entre 3 et 6, choisi avec la méthode du coude et le score de silhouette) sur les variables année, hauteur, DPE, exposition aux argiles, matériau et nombre de logements. On nomme chaque profil, par exemple « Barres des années 60, toit-terrasse, très vulnérables ». On situe l'immeuble démo dans son cluster et on liste ses **5 « immeubles jumeaux »** (plus proches voisins).
3. **Classement de vulnérabilité** : appliquer le score BatiScore (§ 5) à tous les immeubles de la zone, voir la distribution A–E de la commune, et donner le rang de l'immeuble démo (« plus vulnérable que 78 % des immeubles de Montreuil »).
4. **Sécheresse et sinistres** : frise des arrêtés CatNat sécheresse, et lien avec les étés secs de l'historique météo (corrélation).
5. **Valeur verte locale** : écart de prix au m² entre les classes DPE dans la zone, si la jointure DVF + DPE donne assez de données. Sinon, utiliser le chiffre national des Notaires de France et le dire.

### 15.4 Sorties
- Fichiers `public/data/<adresse>.json` : le cache de l'appli (§ 4 bis) et les résultats d'analyses.
- Graphiques PNG dans `docs/figures/` (matplotlib, style propre, titres en français).
- Page **« Données et analyses »** dans l'appli :
  - courbes de tendance chaleur et gel avec la bande d'incertitude ;
  - nuage de points des clusters, avec l'immeuble démo en surbrillance ;
  - distribution A–E de la commune ;
  - frise CatNat ;
  - liste des immeubles jumeaux ;
  - pour chaque graphique, une phrase « Ce que ça veut dire » en français simple.

**Honnêteté** : chaque graphique indique sa source, sa date d'extraction et ses limites. On n'écrit pas « prédiction par IA » là où il s'agit de projections climatiques ou de règles de calcul.

## 16. Rapport Word final : `docs/Rapport_Datamining_BatiScore.docx`

Le rapport est **généré automatiquement à la fin** par `datamining/04_rapport_word.py` (python-docx). Il est en français, avec une mise en page propre : police Calibri 11, titres numérotés, table des matières, en-tête « BatiScore — FC Impactant × Geominnov », numéros de page.

**Plan du rapport :**
1. **Page de garde** : titre, sous-titre « Datamining et données du projet BatiScore », équipe FC Impactant, partenaire Geominnov, date.
2. **Table des matières.**
3. **Résumé** : en une page, les 5 chiffres clés et les conclusions.
4. **Contexte et problématique** : Maya, la copropriété, la question du projet.
5. **Sources de données** : un tableau avec la source, le producteur, l'URL, la licence, la date d'extraction, les variables utilisées et les limites (BAN, Géorisques/BRGM, BDNB/CSTB, Open-Meteo/CMIP6, DRIAS/TRACC comme référence, DVF, Geominnov simulé).
6. **Méthodologie CRISP-DM** : les étapes, le nettoyage, les indicateurs, le choix de k (avec la courbe du coude et le score de silhouette), le calcul du score.
7. **Résultats** : chaque graphique de `docs/figures/` avec sa légende et son interprétation.
   - tendance chaleur et gel ;
   - clusters et immeubles jumeaux ;
   - classement de vulnérabilité de la commune ;
   - CatNat et sécheresse ;
   - valeur verte.
8. **De la donnée à l'application** : comment ces résultats alimentent le score, la 3D (zones de turbulence), les argumentaires et la page « Données et analyses ». Schéma de l'architecture : API → serverless → cache → appli.
9. **Rôle de l'IA** : vision pour les fissures, rédaction des argumentaires. Et ce que l'IA ne fait pas : elle n'invente aucun chiffre.
10. **Limites et biais** : données simulées de Geominnov, incertitude des modèles climatiques, quotas d'API, couverture partielle des DPE.
11. **Prochaines étapes** : données Geominnov réelles, sinistres de l'assureur avec un modèle prédictif supervisé, pilote en Île-de-France.
12. **Annexes** : dictionnaire des variables, exemples de requêtes API, versions des librairies.

À la fin, **donne-moi le chemin du fichier .docx** et vérifie qu'il s'ouvre : recharge-le avec python-docx et compte les titres et les images.
