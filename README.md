# CasaScore

**Votre immeuble est-il prêt pour les étés… et les hivers qui arrivent ?**

CasaScore donne à une copropriété une **note climat de A à E** pour aujourd'hui, 2030 et 2050, à partir de vraies données publiques (sol argileux, catastrophes naturelles, projections climatiques, bâtiment, prix).
Sa différence : un **jumeau 3D multi-risques** de l'immeuble, avec une **vue éclatée « plan technique »** qui montre où il va céder (canicule, grand froid, sécheresse, orage) et ce que changent les travaux.
Et surtout une **aide à la décision collective** : plan de travaux chiffré, « ne rien faire coûte plus cher », argumentaire pour chaque copropriétaire, Pacte des locataires, répartition, vote probable, financement par l'assureur et Kit AG prêt à imprimer.
Bonus : scanner de fissures par IA (avec un mode manuel sans IA), alerte canicule de l'immeuble et page « Données et analyses » issue d'un vrai datamining.
Projet FC Impactant × Geominnov — démo : chiffres indicatifs, tous les montants sont des **estimations** à confirmer par devis.
Nom de code dans le cahier des charges : *BatiScore* (le dépôt et les identifiants internes gardent ce nom).

- **Dépôt GitHub** : <https://github.com/SERGE-DUVAL/batiscore>
- **Application en ligne** : <https://batiscore-demo1.vercel.app> (voir aussi la section [Déploiement](#déploiement--github-puis-vercel))
- **Rapport de datamining** : [`docs/Rapport_Datamining_BatiScore.docx`](docs/Rapport_Datamining_BatiScore.docx)

---

## Sommaire

1. [Installation et lancement](#installation-et-lancement)
2. [Tests](#tests)
3. [Datamining et rapport Word](#datamining-et-rapport-word)
4. [Déploiement : GitHub puis Vercel](#déploiement--github-puis-vercel)
5. [Script de démo pour l'oral](#script-de-démo-pour-loral-3-minutes)
6. [Architecture](#architecture)
7. [Vraies données, cache et mode secours](#vraies-données-cache-et-mode-secours)
8. [Hypothèses de calcul](#hypothèses-de-calcul-en-toute-transparence)
9. [Sources](#sources)
10. [Choix faits quand le cahier des charges ne précisait pas](#choix-faits-quand-le-cahier-des-charges-ne-précisait-pas)
11. [Limites connues](#limites-connues)
12. [Prochaines étapes](#prochaines-étapes)

---

## Installation et lancement

Prérequis : **Node.js 22** et npm. Pour le datamining : **Python 3.10 ou plus**.

```bash
npm install
npm run dev          # http://localhost:5173 (les fonctions /api sont servies en local par Vite)
npm run build        # vérification TypeScript (tsc -b) + build de production dans dist/
npm test             # tests du moteur de calcul et des argumentaires (Vitest)
```

`npm run preview` sert le build mais **sans** les fonctions `/api` : l'appli bascule alors sur le cache (badges « données en cache »). Pour tout tester comme en production, utilisez `npm run dev` ou `vercel dev`.

### IA (optionnelle)

Le scanner de fissures et le bouton « Améliorer avec l'IA » appellent l'API Claude **côté serveur** (fonctions `api/fissure.ts` et `api/rediger.ts`). Pour les activer en local :

```bash
cp .env.example .env.local     # puis renseignez ANTHROPIC_API_KEY=...
```

**Sans clé, tout marche** : le scanner passe en mesure manuelle (4 clics sur la photo, règle de trois avec la pièce de monnaie) et les messages restent ceux des modèles. La clé n'est jamais envoyée au navigateur et `.env*` est exclu de git.

### Mode développement sans API publiques

```bash
VITE_SANS_API=1 npx vite       # lit les vraies données dans le cache, sans interroger Géorisques, BDNB, DVF ni Open-Meteo
```

Utile pour ne pas épuiser les quotas des API publiques pendant les tests (les suggestions d'adresses restent actives).

---

## Tests

`npm test` lance Vitest sur `tests/` :

- **tests obligatoires du cahier (§ 11)** : somme des tantièmes = 1000 ; les Lilas sont D en 2025, E en 2050 et passent à E vers 2039 ; après le plan par défaut l'immeuble est noté B ; les 3 modes de répartition ont la même somme que le total (à 30 € près) ; le vote est rejeté sans argumentaire et adopté avec ; la mensualité est juste avec un taux à 0 % ;
- tests complémentaires du moteur (aides, conséquences, températures, financement, affinage) et des argumentaires (chiffres du lot présents, 3 tons × 3 formats, aucun « undefined » ni « NaN »).

Outil de contrôle des chiffres clés : `npx tsx outils/sonde.ts`.

---

## Datamining et rapport Word

```bash
pip install -r datamining/requirements.txt
npm run datamining      # = python datamining/run_all.py
```

Démarche **CRISP-DM** en 4 scripts :

| Script | Rôle |
|---|---|
| `datamining/01_collecte.py` | Collecte des données publiques réelles (BAN, Géorisques, Open-Meteo CMIP6 + ERA5, BDNB, DVF) pour les 3 adresses de démo, mises en cache dans `datamining/raw/` avec la date d'extraction |
| `datamining/02_preparation.py` | Nettoyage, imputation, valeurs aberrantes, indicateurs (jours > 35 °C, nuits > 20 °C, jours de gel…) |
| `datamining/03_analyses.py` | Tendances et pentes, clustering (k-means + ACP) et immeubles jumeaux, classement de vulnérabilité, CatNat et étés secs, valeur verte → `public/data/*.json` (cache de l'appli) et `docs/figures/*.png` |
| `datamining/04_rapport_word.py` | Génère **`docs/Rapport_Datamining_BatiScore.docx`** (python-docx) |

Relancer ne re-télécharge rien : les réponses des API sont réutilisées depuis `datamining/raw/`. Les données brutes ne sont **pas** versionnées (taille, et conditions de réutilisation de DVF) : un clone neuf les re-télécharge au premier `npm run datamining`. Option : `python datamining/run_all.py --sans-collecte`.

---

## Déploiement : GitHub puis Vercel

Le projet est prêt pour Vercel : `vercel.json` (framework Vite, `npm run build`, sortie `dist/`), fonctions serverless dans `api/` (Node 22), routage par `#/` (aucune réécriture d'URL nécessaire).

1. **GitHub** — dépôt public `SERGE-DUVAL/batiscore` :

   ```bash
   git remote add origin https://github.com/SERGE-DUVAL/batiscore.git
   git push -u origin main
   ```

2. **Vercel** — au choix :
   - **4 clics** : vercel.com → *Add New…* → *Project* → importer `SERGE-DUVAL/batiscore` → *Deploy*. Chaque `git push` redéploie ensuite automatiquement ;
   - ou en ligne de commande : `npm i -g vercel`, `vercel login`, puis `vercel --prod --yes`.
3. **Clé IA (optionnelle)** : `vercel env add ANTHROPIC_API_KEY` (ou *Settings → Environment Variables*), puis redéployer. Sans clé, l'appli reste en mode sans IA.
4. **Prévisualiser avant la production** : une branche autre que `main` (par exemple `casascore`) est déployée par Vercel en *Preview*, sans toucher au site en ligne. On la valide sur son adresse de prévisualisation, puis on la fusionne dans `main` : le site de production se met à jour tout seul.

---

## Script de démo pour l'oral (3 minutes)

Avant de commencer : ouvrez l'appli, cliquez sur **« Réinitialiser la démo »** en bas de page (état propre), et gardez un onglet ouvert sur la vue 3D pour qu'elle soit déjà chargée.

| # | Écran — ce que je clique | Ce que je dis (phrase clé) |
|---|---|---|
| 1 | **Accueil** → je tape « 12 rue des Lilas, Montreuil » (suggestions de la Base Adresse Nationale) → **« Obtenir mon CasaScore en 30 secondes »** | « Maya habite au 3e étage. Elle tape son adresse… CasaScore interroge en direct Géorisques, les projections climatiques de Météo-France, la base des bâtiments et les prix réels. » |
| 2 | **Diagnostic** : la grande échelle A–E, la frise 2025 → 2030 → 2050, les 4 jauges | « Son immeuble est noté **D** aujourd'hui. Si on ne fait rien, il passera **E vers 2039**. Et ce n'est pas qu'une note : sol argileux, 16 arrêtés de catastrophe naturelle dont 9 pour sécheresse — ce sont de vraies données, avec leur source. » |
| 3 | **Jumeau 3D** : l'immeuble apparaît propre, comme dans la rue → **clic sur l'immeuble** | « Vu de la rue, il a l'air en bon état. Un clic, et on l'ouvre comme une maquette : les zones rouges montrent exactement où il va céder. » |
| 4 | **Points faibles** → glisser la **barre des années** de 2025 à **2050** → clic sur une zone rouge qui pulse | « Le temps passe : les zones grossissent. Regardez le 6e étage : **38,2 °C en 2050**. Ici, le toit sans isolant : voici ce que ça coûte et la solution. » |
| 5 | **État de l'immeuble** (année 2050) | « Et voilà son vrai visage en 2050 sans travaux : peinture qui s'écaille, fissures en escalier, colonne d'eau rouillée, humidité en pied de façade. » |
| 6 | **Climat** → **Grand froid**, puis bouton **Avant / Après travaux** | « En grand froid, la colonne d'eau gèle. Avec le plan, le 6e étage passe de 38 à **30 °C** et les zones rouges s'éteignent. » |
| 7 | **Plan et budget** → section « Ne rien faire coûte plus cher » | « Le chiffre à retenir : **160 000 € contre 25 500 €**. Si les fondations bougent, c'est 160 000 € ; le drainage et le suivi des fissures coûtent 25 500 €. 1 € de prévention évite 6 € de dégâts. Au total, le plan passe l'immeuble de **D à B**. » |
| 8 | **Convaincre** → carte de M. Bernard (6-A) puis d'un bailleur → ton / format → **Copier** | « Chaque copropriétaire reçoit un message avec **ses** chiffres : la santé pour M. Bernard au 6e, la loi Climat et le loyer pour le bailleur. Sans argumentaire, **0 tantième** vote pour ; avec CasaScore, **716 sur 1000** : le vote passe. » |
| 9 | **Locataires** → un locataire → **« J'adhère au Pacte »** | « Les locataires ne votent pas, mais ils parlent à leur propriétaire. Le Pacte leur montre leur logement en 2050 et leur donne un message prêt à envoyer. » |
| 10 | **Répartition** → les 3 modes | « Trois façons de partager la facture : aux tantièmes, selon le bénéfice, ou solidaire. La jauge montre la majorité de l'article 25. » |
| 11 | **Financement** → curseur de l'assureur | « L'assureur avance 40 % sans intérêt : chaque euro avancé évite environ **2 € de sinistres**. La prime reste stable. » |
| 12 | **Kit AG** → **Imprimer / PDF** | « Tout est prêt pour l'assemblée générale : diagnostic, vue 3D, plan, budget, répartition, projet de résolution. » |

Si le temps le permet (bonus) :

- **Scanner de fissures** → « Essayer avec un exemple » : « On photographie une fissure avec une pièce de 1 € à côté : l'IA mesure sa largeur ; sans IA, 4 clics suffisent. La mesure s'ajoute à la 3D et au Kit AG. »
- **Alerte canicule** → « Simuler une canicule » : « Le bandeau rouge prévient tout l'immeuble, avec la liste des voisins fragiles et un message WhatsApp prêt. Avec les travaux, M. Bernard aurait **30 °C au lieu de 38 °C**. »
- **Je suis : assureur** → portefeuille de 25 copropriétés : « Sophie voit où agir avant le sinistre. »
- **Données et analyses** : « Les tendances, les immeubles jumeaux et la valeur verte viennent d'un vrai datamining, documenté dans le rapport Word. »

> Les montants affichés à l'écran viennent du moteur de calcul : si vous changez le plan, les phrases ci-dessus changent aussi. Les valeurs de ce script correspondent au **plan par défaut** de l'immeuble des Lilas.

---

## Architecture

```text
batiscore/
├── api/                     # fonctions serverless Vercel (Node 22)
│   ├── adresse.ts           #   BAN : suggestions d'adresses
│   ├── georisques.ts        #   argile, CatNat, radon, séisme, mouvements de terrain, cavités
│   ├── climat.ts            #   projections CMIP6 (Open-Meteo) : indicateurs par horizon
│   ├── previsions.ts        #   prévisions à 7 jours + détection de canicule
│   ├── bdnb.ts              #   fiche du bâtiment (CSTB)
│   ├── dvf.ts               #   prix au m² des ventes d'appartements
│   ├── fissure.ts           #   scanner de fissures (Claude, vision + sortie JSON)
│   ├── rediger.ts           #   « Améliorer avec l'IA » (Claude), chiffres vérifiés
│   └── _lib/                #   outils communs (délais, cache CDN, erreurs, client Claude)
├── src/
│   ├── data.ts              # immeubles, lots, solutions, conséquences, sources, portefeuille assureur
│   ├── engine.ts            # moteur pur : scores, températures, budget, aides, répartition, vote, financement
│   ├── argumentaires.ts     # messages copropriétaires et locataires (3 tons × 3 formats)
│   ├── Building3D.tsx       # jumeau 3D réaliste (scénarios, failles, travaux, usure)
│   ├── three/               # contrat 3D commun, vue éclatée « plan technique », usure, chargement différé
│   ├── donnees/             # chargement des vraies données + cache + fusion avec le scénario de démo
│   ├── store.ts             # zustand + persistance localStorage protégée
│   ├── hooks.ts, router.ts  # immeuble courant, alerte canicule, navigation par #/
│   ├── ui.tsx, format.ts    # composants (EchelleLettres, Jauge, Card, Segmented…) et formats français
│   ├── pages/               # un écran par fichier (JumeauInteractif = écran #/jumeau)
│   ├── components/          # morceaux d'écrans (jumeau, fissures, canicule, graphiques…)
│   └── App.tsx
├── datamining/              # pipeline Python CRISP-DM (§ 15)
├── public/data/*.json       # cache des vraies données (produit par le datamining)
├── docs/                    # rapport Word + figures
└── tests/                   # Vitest
```

Choix techniques : React 19 + TypeScript strict + Vite, Tailwind CSS, three.js via @react-three/fiber et drei (chargés à la demande : la 3D n'alourdit pas le premier affichage), zustand, lucide-react, qrcode. Aucune police ni ressource 3D téléchargée à l'exécution.

---

## Vraies données, cache et mode secours

| Donnée | Source | Usage dans l'appli |
|---|---|---|
| Adresse → coordonnées, code INSEE | Base Adresse Nationale (Géoplateforme) | suggestions, géocodage |
| Sol argileux, arrêtés CatNat depuis 1982, autres risques | Géorisques (BRGM) | critère « Environnement », risque sécheresse/fissures, frise CatNat |
| Climat futur (jours > 35 °C, nuits > 20 °C, gel) | Open-Meteo, modèles CMIP6 (médiane et fourchette), ERA5 pour le passé | critère « Avenir », températures 2030/2050 |
| Prévisions à 7 jours | Open-Meteo, modèle Météo-France | alerte canicule |
| Bâtiment (année, hauteur, emprise, DPE, matériaux) | BDNB (CSTB) | fiche du bâtiment, emprise réelle dans la 3D |
| Prix au m² | DVF (DGFiP / data.gouv.fr) | valeur des logements, valeur verte |

- Toutes les requêtes passent par les fonctions `/api/*` (délai maximal ≈ 6 s, réponses mises en cache sur le CDN de Vercel).
- **Mode secours** : pour les 3 adresses de démo, `public/data/<id>.json` contient les vraies réponses enregistrées par `npm run datamining`. Si une API ne répond pas, l'appli garde le cache, sans bruit, avec le badge **« données en cache du JJ/MM »**. Si le réseau est coupé, tout marche.
- **Adresse inconnue** : vraies données si possible ; ce qui manque garde des valeurs simulées, signalées par le badge **« Simulé »**.
- Chaque chiffre affiché porte sa provenance : **Donnée réelle**, **en cache du JJ/MM** ou **Simulé**.

---

## Hypothèses de calcul (en toute transparence)

Toutes les constantes sont regroupées dans `HYPOTHESES` (`src/engine.ts`). Principe : **risque = danger climatique × exposition × fragilité du bâtiment**.

- **Score A–E** (0 = très bon, 100 = très mauvais) : moyenne pondérée de 5 critères — toit 25 %, façades 20 %, ventilation 15 %, environnement 20 %, avenir 20 %. Lettres : A < 20, B < 40, C < 55, D < 70, E au-delà. Le critère « Avenir » combine les jours > 35 °C et les nuits > 20 °C projetés pour l'année choisie, l'aggravation du retrait-gonflement des argiles et les colonnes d'eau non isolées ; chaque solution du plan retire des points au critère qu'elle traite.
- **Température d'un logement en canicule** : 27 °C de base + îlot de chaleur (jusqu'à +2 °C) + hauteur (jusqu'à +1,5 °C au dernier niveau) + toit non isolé au dernier étage (jusqu'à +4,5 °C) + orientation (sud +1,5 °C, nord −0,6 °C, traversant −1 °C) + réchauffement (+0,9 °C en 2030, +2,6 °C en 2050). Gains des travaux à rendement décroissant (gain = max × (1 − e^(−somme/max)), max 6,5 °C, 11 °C au dernier étage) ; les travaux ne font jamais descendre sous 24 °C.
- **Heures de surchauffe** : 95 heures par degré au-dessus de 26 °C sur un été.
- **Chauffage** : consommation selon le DPE (A 50 → G 450 kWh/m²/an), 0,16 €/kWh, +45 % sous un toit non isolé, +12 % au rez-de-chaussée, jusqu'à −60 % avec les travaux.
- **Ne rien faire (horizon 15 ans)** : fondations 160 000 € (probabilité 10/30/45 % selon l'argile), perte de valeur 5 % si le DPE se dégrade, étanchéité du toit 95 €/m², climatiseurs 1 800 € par logement, colonne d'eau gelée 18 000 € (35 %), loyers perdus (loi Climat). Risque pondéré = montant × probabilité.
- **Aides** (calcul simplifié) : MaPrimeRénov' Copropriété 30 % des travaux éligibles (plafond 25 000 € par logement), affichée **« sous réserve d'audit »** si le gain énergétique estimé n'atteint pas 35 % ; 1 500 € par foyer modeste occupant ; CEE 5 % ; aides locales 5 %.
- **Répartition** : classique (tantièmes) ; selon le bénéfice (50 % tantièmes + 50 % confort gagné, en °C gagnés × surface) ; solidaire et phasée (comme la précédente, −20 % pour les foyers modestes occupants, chaque part restant entre 70 % et 115 % de la part classique). La somme est toujours égale au total.
- **Vote** : chaque copropriétaire compare ses bénéfices (degrés gagnés valorisés 350 €/°C, économies de chauffage, valeur, loyer protégé, climatiseur évité, part du coût de l'inaction) à ses mensualités ; l'argumentaire rend visibles les bénéfices qu'il ignorait. Majorité de l'article 25 : plus de 500 tantièmes sur 1000.
- **Financement** : l'assureur avance une part (40 % par défaut) à 0 %, remboursée sur 5 ans ; « sinistres évités » = risques pondérés couverts (fondations, étanchéité, colonne d'eau).

**Résultats pour le 12 rue des Lilas (plan par défaut)** : D (63,7) en 2025 → E vers 2039 → **B** après travaux ; travaux collectifs 159 760 €, aides ≈ 56 026 €, **net ≈ 103 734 €** ; risques sur 15 ans : 622 615 € bruts, 324 921 € pondérés ; vote : 0 tantième sans argumentaire, 716 avec (aux tantièmes).

---

## Sources

Réelles : Base Adresse Nationale (IGN / DINUM), Géorisques (BRGM), Open-Meteo (CMIP6, ERA5, Météo-France), BDNB (CSTB), DVF (DGFiP).
Références citées : DRIAS / trajectoire TRACC (Météo-France), Notaires de France (valeur verte), France Assureurs (coût moyen d'un dégât des eaux), barèmes MaPrimeRénov' Copropriété (Anah).
Simulées (en attendant les partenaires) : ensoleillement du toit, îlot de chaleur et végétation (Geominnov), sinistres du quartier et portefeuille assureur.
La liste complète, avec la nature de chaque source, est affichée dans l'appli (Diagnostic et « Données et analyses »).

---

## Choix faits quand le cahier des charges ne précisait pas

Règle suivie : le choix le plus simple qui marche.

1. **Immeubles de démo** : leurs valeurs par défaut sont celles du cahier (scénario pédagogique : D ≈ 64, E vers 2039, B après le plan). L'interrupteur **« Calculer avec les données réelles »** (Diagnostic) remplace l'argile, le climat et le prix par les vraies données de l'adresse (aux Lilas : argile forte, score ≈ 64,5, toujours D). Pour une adresse inconnue, les vraies données sont utilisées d'office.
2. **Immeuble fictif à une vraie adresse** : les immeubles de démo sont fictifs. La BDNB décrit à ces adresses des bâtiments réels différents : sa fiche est affichée, mais son année et son DPE ne remplacent les valeurs que pour une adresse inconnue.
3. **Adresse inconnue** : un modèle d'immeuble est choisi de façon déterministe à partir de l'adresse (toujours le même pour la même adresse), puis corrigé par toutes les vraies données disponibles.
4. **Climat** : pour les 3 adresses de démo, les projections viennent du cache (médiane de 7 modèles CMIP6, calcul lourd). Pour une autre adresse, `/api/climat` interroge 3 modèles (EC_Earth3P_HR, MPI_ESM1_2_XR, CMCC_CM2_VHR4), avec la position arrondie à 0,05° et un cache CDN de 30 jours, pour rester dans les quotas gratuits d'Open-Meteo. Fenêtres : 2025 = 2016–2035, 2030 = 2021–2040, 2050 = 2041–2050.
5. **Plan par défaut** : toutes les solutions pertinentes pour l'immeuble, sauf c7 ; aux Lilas, 159 760 € de travaux collectifs. Le cahier annonçait ≈ 71 000 € d'aides et ≈ 126 000 € net : le moteur, qui applique les règles du § 4.5, trouve 56 026 € d'aides et 103 734 € net. Nous gardons les valeurs calculées.
6. **MaPrimeRénov'** : comptée mais marquée « sous réserve d'audit », car le gain énergétique estimé (31 %) est sous le seuil de 35 %.
7. **Vote** : avec argumentaire, 716 tantièmes aux tantièmes (944 selon le bénéfice, 772 solidaire) ; le cahier citait 748 à titre d'exemple. Sans argumentaire : 0.
8. **Valeur verte** : écart de prix entre classes DPE si la jointure DVF × DPE locale est assez fournie ; sinon, référence nationale des Notaires de France, et l'appli le dit.
9. **Canicule** : 3 jours consécutifs avec Tmin ≥ 21 °C et Tmax ≥ 31 °C (Paris et petite couronne), seuils modifiables. Température d'un logement pendant l'épisode prévu = sa température de canicule 2025 décalée de (Tmax prévue − 34 °C) × 0,5.
10. **IA** : modèle `claude-opus-5-5`, appelé uniquement côté serveur, avec sortie JSON structurée et **repli automatique côté serveur** (`fallbacks: 'default'`, bêta *server-side fallback*) si le modèle est indisponible. Le texte « amélioré » est refusé s'il contient un chiffre absent du modèle (règle d'or : aucun chiffre inventé). La gravité d'une fissure est recalculée côté serveur à partir de la largeur, sans faire confiance au modèle.
11. **Navigation par `#/`** (hébergement statique sans réécriture), **persistance** des choix dans le navigateur (protégée si le stockage est indisponible), bouton **« Réinitialiser la démo »**.
12. **3D construite en code** (pas de fichier 3D), chargée à la demande ; pas d'environnement HDR distant.
13. **Identité CasaScore** : bleu nuit (confiance) pour la marque, bordeaux (chaleur, action) pour les boutons d'action, crème en fond, sable pour les surfaces douces, vert sauge pour le positif, brun graphite pour le texte ; échelle A–E : `#3F8E5F`, `#8DB255`, `#E8B84A`, `#E08A3D`, `#CF4A3B`, avec un texte foncé sur B, C et D pour le contraste. Les nuanciers Tailwind (`slate`, `teal`, `orange`…) sont redéfinis sur cette palette dans `tailwind.config.js` ; la vue éclatée garde son style « plan technique » (traits menthe, zones rose fluo) sur fond bleu nuit.
14. **Écran Jumeau** : on arrive sur l'immeuble propre ; un clic ouvre les points faibles (vue éclatée) ; la barre des années fait varier en continu de 2025 à 2050 ; « État de l'immeuble » montre l'usure de l'année (illustration tirée des scores, pas un diagnostic de structure). L'ancienne page `src/pages/Jumeau.tsx` reste dans le code, sans route.

---

## Limites connues

- Les projections CMIP6 à maille ~25–50 km **sous-estiment les extrêmes urbains** (îlot de chaleur) : c'est précisément ce qu'apporteraient les données Geominnov.
- Les températures par logement, coûts et probabilités sont des **ordres de grandeur** issus d'hypothèses publiques simplifiées, pas une étude thermique.
- Les sinistres du quartier et le portefeuille assureur sont **simulés**.
- Les API publiques ont des quotas (Open-Meteo notamment) : en cas de dépassement, l'appli passe sur le cache ou les valeurs simulées, avec le bon badge.

---

## Prochaines étapes

- Brancher les **vraies API Geominnov** (ensoleillement, îlot de chaleur, végétation) et approfondir l'usage de la **BDNB**, de **Géorisques** et des données **Météo-France** (DRIAS / TRACC).
- **Pilote** avec des copropriétés en Île-de-France (syndics, conseils syndicaux).
- **Partenariat assureur** : financement de la prévention, suivi des sinistres évités.
- **Extension aux inondations** (débordement, ruissellement, remontée de nappe).
