# Règles des recommandations nutritionnelles

Ce document fait foi pour les règles que Recos Diet applique : calculs sur le patient, sélection des pathologies, choix
du produit, débits cibles, alertes et micronutriments. Le domaine (`projects/domain`) et les données cliniques
(`projects/web/src/assets/*.json`) doivent l'appliquer : un écart entre eux et ce document est un bug.

Toute règle nouvelle ou modifiée est d'abord validée par l'équipe diététique du CHU de Toulouse. Elle est ensuite inscrite
ici, dans la même pull request que le code, les données et les tests qui l'appliquent. Les résultats attendus des
sections 4 et 6 servent de tests de non-régression.

## Statuts

| Statut | Sens |
|---|---|
| Validée | Confirmée par l'équipe diététique et appliquée par le code. |
| À appliquer | Confirmée par l'équipe, pas encore appliquée par le code. |
| À valider | Appliquée par le code, pas encore revue avec l'équipe. |
| Remplacée | Appliquée par le code, mais une règle validée la remplace. |
| En attente | Question posée à l'équipe, sans réponse (section 8) : le code garde son comportement actuel. |

Les numéros entre crochets sont ceux de la page Bibliographie de l'application ; l'annexe les relie aux identifiants de
`bibliography.json`.

## 1. Patient

| # | Règle | Statut |
|---|---|---|
| P-1 | La taille se saisit en centimètres entiers, entre 100 et 300 cm (une partie décimale est ignorée) ; le poids, entre 10 et 700 kg, accepte les décimales. Une valeur hors bornes ou non numérique est ignorée : rien n'est recalculé. | À valider |
| P-2 | À l'ouverture, le patient n'a ni taille ni poids : les deux champs sont vides, l'en-tête du panneau Patient affiche « Taille et poids à renseigner », l'IMC et le poids ajusté ne s'affichent pas, aucune pathologie n'est cochée, Anorexie mentale ne peut pas l'être tant que l'IMC n'est pas connu (PA-2), et aucun débit cible ne s'affiche (DC-3). L'IMC, le poids ajusté, Obésité (PA-1) et les débits cibles se calculent dès que la taille et le poids sont tous deux saisis ([#50](https://github.com/recos-diet/recos-diet/issues/50)). | Validée |
| P-3 | IMC = poids (kg) / taille (m)². Il s'affiche au dixième, comme le poids dans l'en-tête du panneau Patient, avec une virgule et sans zéro final (DC-14). | À valider |
| P-4 | Poids ajusté : si l'IMC dépasse 25, poids idéal + 0,25 × (poids − poids idéal), avec poids idéal = 25 × taille (m)² ; sinon, poids réel. Il ne s'affiche que s'il est inférieur au poids réel, les deux arrondis au dixième, et s'affiche lui aussi au dixième, sans zéro final (DC-14). Il cite aujourd'hui [2] et [23] ; source à citer : [#136](https://github.com/recos-diet/recos-diet/issues/136). | Validée |
| P-5 | Les cibles par kilo (kcal/kg/j, g/kg/j) se calculent sur le poids ajusté. | Validée |
| P-6 | Le bouton « Nouveau patient » du panneau Patient remet le site dans son état d'ouverture : le patient sans taille ni poids (P-2), aucune pathologie, la nutrition entérale (PR-1) et son produit par défaut (PR-4), les débits cibles en phase 1 (DC-4) sans cas particulier (DC-11) ni apport non nutritionnel (DC-12). Le dernier produit choisi pour chaque type est oublié, comme en PR-5 ([#171](https://github.com/recos-diet/recos-diet/issues/171)). | Validée |

## 2. Sélection des pathologies

Les pathologies sont Anorexie mentale, Cirrhose, Dénutrition-SRI, EER continue, Obésité et OH. Leurs noms servent de clés
dans les JSON, écrits à l'identique.

| # | Règle | Statut |
|---|---|---|
| PA-1 | Obésité est cochée automatiquement dès que l'IMC atteint 30, et décochée en dessous. Elle ne se coche pas à la main : sa case, toujours désactivée, porte l'infobulle « Cochée automatiquement à partir d'un IMC de 30. » | À valider |
| PA-2 | Dès que l'IMC atteint 18, Anorexie mentale est décochée si elle l'était, et ne peut plus être cochée. Elle redevient cochable sous 18, sans se recocher. Tant qu'elle est désactivée, sa case porte l'infobulle « Ne peut être cochée que si l'IMC est inférieur à 18. » Le seuil de 18 précède celui d'Obésité (30) : les deux ne coexistent jamais. | Validée |
| PA-3 | Anorexie mentale exclut toutes les autres pathologies : la cocher décoche les autres, qui ne peuvent plus être cochées tant qu'elle reste cochée. Leurs cases, désactivées, portent alors l'infobulle « L'anorexie mentale exclut les autres pathologies. » (Obésité garde la sienne, PA-1). La décocher ne recoche rien. | Validée |
| PA-4 | Les pathologies autres qu'Anorexie mentale se combinent librement. | À valider |

## 3. Produits

| # | Règle | Statut |
|---|---|---|
| PR-1 | Seuls les produits du type de nutrition choisi sont proposés. Le type par défaut est la nutrition entérale. | À valider |
| PR-2 | Avec Anorexie mentale, seuls les produits compatibles avec l'anorexie sont proposés. | À valider |
| PR-3 | Avec EER continue, seuls les produits compatibles avec l'EER sont proposés : un seul par type de nutrition (tableau ci-dessous), qui est choisi, sans autre choix possible. La règle vaut quel que soit l'IMC : Obésité ne joue aucun rôle dans le choix du produit ([#169](https://github.com/recos-diet/recos-diet/issues/169)). | Validée |
| PR-4 | Les produits sont présentés dans un ordre fixé par l'équipe, le même dans la liste déroulante et sur la page Produits. Entérale : Nutrison Protein Plus Energy, Nutrison Protein Plus Energy Multi Fibre, Sondalis Energy, Sondalis Energy Fibre, Sondalis HP 2kcal, Sondalis HP 2kcal Fibre, Nutrison Protein intense, Sondalis T Energy, Peptamen HN, Peptisorb, Sondalis Junior Standard. Parentérale : Réanutriflex Omega N8, SMOFKABIVEN E, SMOFKABIVEN PROTEINE N10, Mednutriflex Omega N5E, Olimel N7E, Olimel N9, Periolimel N4E. C'est l'ordre de `products.json`. Le premier de chaque type est le produit par défaut : Nutrison Protein Plus Energy en entérale, Réanutriflex Omega N8 en parentérale. | Validée |
| PR-5 | Quand une restriction de produits disparaît (Anorexie mentale décochée, EER continue décochée), le produit par défaut du type de nutrition est choisi : aucune autre restriction ne reste, l'anorexie excluant les autres pathologies (PA-3) ; le dernier produit choisi pour chaque type est oublié, et chaque type repart de son produit par défaut ([#167](https://github.com/recos-diet/recos-diet/issues/167)). Sinon, quand le produit choisi n'est plus proposé : après un changement de type de nutrition, le dernier produit choisi pour ce type, sinon le premier produit proposé (le produit par défaut s'il est compatible) ; quand l'anorexie ou EER continue apparaît, le premier produit compatible. Si aucun produit n'est compatible, le produit choisi reste. | Validée |
| PR-6 | Certains produits portent des indications, mentions courtes qui aident le médecin à choisir (tableau ci-dessous). Elles s'affichent à la suite du nom, plus petites, en italique et en bleu, dans la liste déroulante et sur la page Produits ([#166](https://github.com/recos-diet/recos-diet/issues/166)). Le nom du produit n'est que son nom commercial. | Validée |

Produits compatibles aujourd'hui (`products.json`, qui porte aussi la densité énergétique, la teneur protéique, les
indications et la description de chaque produit ; la page Produits affiche la densité en kcal/L et la teneur en g/L,
avec une virgule, une espace fine entre les milliers (1 500 kcal/L) et sans zéro final, comme en DC-14) :

| Nutrition | Compatibles avec l'anorexie | Compatible avec EER continue |
|---|---|---|
| Entérale | Sondalis Junior Standard | Nutrison Protein intense |
| Parentérale | Mednutriflex Omega N5E, Periolimel N4E | SMOFKABIVEN PROTEINE N10 |

Indications (PR-6) ; les produits absents n'en ont pas :

| Nutrition | Produit | Indications |
|---|---|---|
| Entérale | Sondalis HP 2kcal | concentré |
| Entérale | Sondalis HP 2kcal Fibre | concentré |
| Entérale | Sondalis T Energy | diarrhées non infectieuses |
| Entérale | Peptamen HN | malabsorption |
| Entérale | Peptisorb | hypolipidique |
| Entérale | Sondalis Junior Standard | anorexie mentale |
| Parentérale | Réanutriflex Omega N8 | Réa, sans électrolyte |
| Parentérale | SMOFKABIVEN E | avec électrolytes |
| Parentérale | SMOFKABIVEN PROTEINE N10 | Réa, CVVH |
| Parentérale | Mednutriflex Omega N5E | USC |
| Parentérale | Olimel N7E | USC |
| Parentérale | Olimel N9 | sans électrolyte |
| Parentérale | Periolimel N4E | VVP, Midline |

## 4. Débits cibles

Les débits cibles se calculent par phase de la stratégie nutritionnelle ([#42](https://github.com/recos-diet/recos-diet/issues/42)),
comme dans la maquette validée par l'équipe le 2026-12-13
([maquettes.html](debits-cibles/maquettes.html), [historique des décisions](debits-cibles/README.md)). Les phases et
les apports non nutritionnels sont décrits dans `target-flow-phases.json` et `non-nutritional-intakes.json`. Les
anciennes règles DC-1 (paliers selon les pathologies), DC-2 (débit arrondi à l'affichage seulement) et DC-9 (frise
fixe) ont disparu avec cette refonte.

Notations : `P` poids ajusté (P-4, en kg), `E` palier (kcal/kg/j), `K` densité énergétique du produit (kcal/L), `G` teneur
protéique du produit (g/L), `A` apports énergétiques non nutritionnels (kcal/j, DC-12), `C` cible maximale de la phase
(kcal/kg/j).

| # | Règle | Statut |
|---|---|---|
| DC-3 | Aucun débit ne s'affiche tant que la taille et le poids du patient ne sont pas saisis (P-2) : à la place de la frise et des paliers, la carte Débits cibles affiche « Renseignez la taille et le poids du patient pour calculer les débits cibles. » Les apports non nutritionnels restent saisissables, et leur total ne s'affiche alors qu'en kcal/j. Le produit, lui, est toujours connu (PR-4). | Validée |
| DC-4 | Trois phases (tableau ci-dessous) ; le médecin en choisit une dans la frise (DC-10), la phase 1 par défaut, et seule celle-ci s'affiche. En phases 2 et 3, la réalimentation est progressive : tous les paliers de la phase s'affichent, dans l'ordre de progression. | Validée |
| DC-5 | Anorexie mentale : seule la phase 1 est proposée, avec les mêmes chiffres. Les autres pathologies n'ont aucun effet sur les phases, les paliers, la cible protéique ni le cas particulier 30 (DC-11). | Validée |
| DC-6 | Débit cible `D = P × E / K × 1000 / 24` (mL/h), sur 24 h, arrondi à l'entier le plus proche ; le débit avant arrondi ne s'affiche pas. L'énergie réelle (`V × K + A`, avec `V = D × 24 / 1000` L/j) et les protéines réelles (`V × G`) se calculent sur le débit arrondi, par jour et par kilo de poids ajusté. | Validée |
| DC-7 | Statut protéique de chaque palier, sans marge de tolérance : dans la cible, au-dessus ou en dessous, avec l'écart en g/j. Phases 1 et 2 : borne haute seule. | Validée |
| DC-8 | Les apports énergétiques non nutritionnels (DC-12) ne modifient jamais le débit cible : ils s'ajoutent à l'énergie réelle de chaque palier, qui devient « Énergie réelle totale », suivie de « dont x kcal/kg/j non nutritionnelles ». Leur déduction de la cible, validée le 2026-10-13, a été abandonnée le 2026-10-26. | Validée |
| DC-10 | La frise est le sélecteur de phase : chaque chevron porte le nom de la phase et les bornes des recommandations, énergie en kcal/kg/j et protéines en g/kg/j ; l'en-tête de la phase choisie donne la cible protéique en g/j. La phase choisie reste la même quand le poids, le produit ou les pathologies changent, sauf si elle n'est plus proposée : retour en phase 1. | Validée |
| DC-11 | Cas particulier 30 : en phase 3, une case « Cas particulier 30 kcal/kg/j (sur avis médical ou diététique) », décochée par défaut, ajoute le palier 30 et porte la cible maximale de la phase à 30. Elle ne dépend d'aucune pathologie et reste cochée quand la phase, le poids ou le produit changent. | Validée |
| DC-12 | Apports non nutritionnels (tableau ci-dessous) : aucun produit coché par défaut, plusieurs à la fois, une seule variante de glucosé (2,5 % par défaut ; en choisir une coche le glucosé). Débit obligatoire pour le propofol et le glucosé, entier ou à une décimale ; un débit absent ou mal formé n'est pas compté et son champ est signalé. Décocher un produit vide son débit. `A` = débit propofol (mL/h) × 24 × 1,1 + débit glucosé (mL/j) / 1000 × apport de la variante + 200 si CVVH citrate. Chaque produit coché affiche son apport en kcal/j, puis le total s'affiche en kcal/kg/j et en kcal/j ; l'apport propre à chaque produit (kcal/mL, kcal/L) ne s'affiche pas. | Validée |
| DC-13 | Alerte de dépassement, par palier, seulement si `A > 0` : énergie totale `T = (V × K + A) / P`, arrondie au dixième ; si `T` dépasse strictement `C`, « Au-delà de la cible énergétique maximale recommandée de `C` kcal/kg/j : +`(T − C)` kcal/kg/j (+`(V × K + A − C × P)` kcal/j) ». | Validée |
| DC-14 | Les nombres s'affichent sans zéro final après la virgule (9 et non 9,0), avec au plus une décimale pour les kcal/kg/j et deux pour les g/kg/j. | Validée |

| Phase | Paliers énergétiques (kcal/kg/j) | Cible maximale `C` (kcal/kg/j) | Protéines (g/kg/j) |
|---|---|---|---|
| 1. Défaillance(s) stabilisée(s) | 6 | 10 | ≤ 0,4 |
| 2. Phase aiguë tardive | 10, 15, 20 | 20 | ≤ 0,9 |
| 3. Réhabilitation | 20, 25 ; 30 en cas particulier (DC-11) | 25 ; 30 en cas particulier | 1,2 à 1,5 |

| Apport non nutritionnel | Apport | Saisie |
|---|---|---|
| Propofol | 1,1 kcal/mL | débit en mL/h |
| Glucosé 2,5 % | 100 kcal/L | variante et débit en mL/j |
| Glucosé 5 % / Polyionique | 200 kcal/L | variante et débit en mL/j |
| Glucosé 10 % | 400 kcal/L | variante et débit en mL/j |
| Glucosé 30 % | 1200 kcal/L | variante et débit en mL/j |
| CVVH citrate | 200 kcal/j, apport fixe | aucune |

### Résultats attendus

Patient de 70 kg (poids ajusté), Nutrison Protein Plus Energy (1500 kcal/L, 75 g/L), sans apport non nutritionnel :

| Phase | Palier | Débit (mL/h) | Énergie réelle | Protéines réelles | Statut protéique |
|---|---|---|---|---|---|
| 1 | 6 | 12 | 6,2 kcal/kg/j, 432 kcal/j | 0,31 g/kg/j, 21,6 g/j | dans la cible (≤ 28 g/j) |
| 2 | 10 | 19 | 9,8 kcal/kg/j, 684 kcal/j | 0,49 g/kg/j, 34,2 g/j | dans la cible (≤ 63 g/j) |
| 2 | 15 | 29 | 14,9 kcal/kg/j, 1044 kcal/j | 0,75 g/kg/j, 52,2 g/j | dans la cible (≤ 63 g/j) |
| 2 | 20 | 39 | 20,1 kcal/kg/j, 1404 kcal/j | 1 g/kg/j, 70,2 g/j | au-dessus de la cible (+7,2 g/j) |
| 3 | 20 | 39 | 20,1 kcal/kg/j, 1404 kcal/j | 1 g/kg/j, 70,2 g/j | sous la cible (−13,8 g/j ; 84 à 105 g/j) |
| 3 | 25 | 49 | 25,2 kcal/kg/j, 1764 kcal/j | 1,26 g/kg/j, 88,2 g/j | dans la cible (84 à 105 g/j) |
| 3, cas particulier | 30 | 58 | 29,8 kcal/kg/j, 2088 kcal/j | 1,49 g/kg/j, 104,4 g/j | dans la cible (84 à 105 g/j) |

Sans apport non nutritionnel, aucune alerte, bien que les paliers 20 (20,1) et 25 (25,2) dépassent de quelques dixièmes
leur cible maximale à cause de l'arrondi du débit (DC-13).

Même patient avec du propofol à 10 mL/h (`A` = 264 kcal/j, soit 3,8 kcal/kg/j) : débits et protéines inchangés. Seuls ces
paliers déclenchent l'alerte :

| Phase | Palier | Énergie réelle totale | Alerte |
|---|---|---|---|
| 2 | 20 | 23,8 kcal/kg/j, 1668 kcal/j | +3,8 kcal/kg/j (+268 kcal/j) |
| 3 | 25 | 29 kcal/kg/j, 2028 kcal/j | +4 kcal/kg/j (+278 kcal/j) |
| 3, cas particulier | 30 | 33,6 kcal/kg/j, 2352 kcal/j | +3,6 kcal/kg/j (+252 kcal/j) |

Autres cas :

- Phase 3 avec le cas particulier coché, propofol à 10 mL/h : le palier 25 (29 kcal/kg/j) reste sous la cible maximale de
  30, pas d'alerte.
- Phase 1, propofol à 20 mL/h (`A` = 528 kcal/j) : énergie réelle totale 13,7 kcal/kg/j (960 kcal/j), alerte
  +3,7 kcal/kg/j (+260 kcal/j). À 268 kcal/j d'apports (700 kcal/j au total, exactement 10 kcal/kg/j), pas d'alerte.
- Glucosé 30 % à 500 mL/j : `A` = 600 kcal/j.

## 5. Alertes et avis diététique

| # | Règle | Statut |
|---|---|---|
| AV-1 | Le niveau d'avis diététique est le plus élevé des pathologies cochées : « Avis diététique fortement recommandé » avec Anorexie mentale, « Avis diététique recommandé » avec Dénutrition-SRI. | À valider |
| AV-2 | Alertes de niveau élevé : Anorexie mentale, « Démarrer la nutrition seulement après correction des bilans biologiques » ; Dénutrition-SRI, « Ne pas débuter la nutrition avec un débit supérieur à 15 kcal/kg/j » [8]. Une alerte commune à deux pathologies ne s'affiche qu'une fois, les plus graves en premier. | À valider |
| AV-3 | Une alerte peut aussi être attachée à un produit (`warnings.json`) ; aucune n'est définie aujourd'hui. | À valider |

## 6. Micronutriments

L'équipe a validé ces règles et ces cas sur le questionnaire du 2026-10-27, sauf les points en attente (section 8).

### 6.1 Règles de combinaison

Pour chaque type de nutrition, l'outil part d'une recommandation générale, valable pour tout patient, puis ajoute celles
de chaque pathologie cochée. Les recommandations d'un même micronutriment fusionnent en une seule ligne :

| # | Règle | Statut |
|---|---|---|
| MN-1 | Dose la plus haute : la ligne prend la dose la plus élevée des recommandations fusionnées. Aucune pathologie n'impose une dose plus basse que celle d'une autre pathologie ; seul un remplacement (MN-5) écarte la dose générale. | Validée |
| MN-2 | Mentions cumulées : toutes les mentions s'affichent, dans l'ordre où les pathologies ont été cochées, sauf celles qu'une recommandation retire explicitement. | Validée |
| MN-3 | Références cumulées : les références de toutes les recommandations qui entrent en jeu s'affichent, même quand une autre recommandation l'emporte sur la dose ou remplace la générale. | Validée |
| MN-4 | Retrait pour toute la sélection : une pathologie peut retirer un micronutriment, même si une autre pathologie cochée le recommande. Anorexie mentale retire l'Alvityl, car tout passe en IV. | Validée |
| MN-5 | Remplacement de la générale : une recommandation de pathologie peut prendre la place de la recommandation générale. La dose et les mentions de la générale ne s'affichent plus ; sa référence reste (MN-3). La recommandation de pathologie le déclare par `"replacesShared": true` ([#46](https://github.com/recos-diet/recos-diet/issues/46)). | Validée |

Cas de remplacement : la Vit. B1 sous Dénutrition-SRI, OH et Anorexie mentale, que les données obtiennent en retirant
les mentions de la générale, dont la dose est plus basse ; la Vit. K sous Anorexie mentale en parentérale, seule
recommandation qui porte `replacesShared`. L'EER continue ne remplace pas la Vit. B1 générale : elle y ajoute une
mention (B1-8).

### 6.2 Résultats attendus

Chaque cas donne la ligne affichée. Sauf indication contraire, elle est la même en entérale et en parentérale, et la
mention « en IV » ne s'affiche qu'en entérale. Obésité n'a aucune recommandation de micronutriment : un cas sans
anorexie vaut avec ou sans elle. Pour un cas en attente, la ligne indiquée est l'affichage actuel, que le code garde
jusqu'à la réponse. Les références sont listées dans l'ordre des recommandations fusionnées ; l'application les affiche
triées par numéro. `micronutriments-data.spec.ts` vérifie chacun de ces cas sur les JSON, avec et sans Obésité.

#### Vitamine B1

| # | Pathologies cochées | Dose | Mentions | Références | Statut |
|---|---|---|---|---|---|
| B1-1 | Aucune, ou Cirrhose | 250 mg/jour | 100 à 300 mg/jour les 3 à 4 premiers jours | [24] | Validée |
| B1-2 | Anorexie mentale | 500 mg/jour | en IV | [24] [13] [21] | Validée |
| B1-3 | Dénutrition-SRI | 500 mg/jour | pendant 10 jours minimum | [24] [14] | Validée |
| B1-4 | OH | 500 mg/jour | en IV ; majorer à 1g/jour pendant 10 jours en cas de dénutrition-SRI | [24] [15] | En attente : mention de l'OH à revoir |
| B1-7 | Dénutrition-SRI + OH | 500 mg/jour | pendant 10 jours minimum ; en IV ; majorer à 1g/jour pendant 10 jours en cas de dénutrition-SRI | [24] [14] [15] | En attente : 1 g/jour ? |
| B1-8 | EER continue | 250 mg/jour | 100 à 300 mg/jour les 3 à 4 premiers jours ; 100 mg/jour à partir du 5ème jour | [24] | Validée |
| B1-9 | EER continue + Dénutrition-SRI | 500 mg/jour | Aucune aujourd'hui ; en attente | [24] [14] | Validée pour la dose et les références ; mentions en attente |
| B1-10 | EER continue + OH | 500 mg/jour | Aucune aujourd'hui ; en attente | [24] [15] | Validée pour la dose et les références ; mentions en attente |

#### Alvityl et vitamine C (nutrition entérale)

| # | Pathologies cochées | Affichage | Mentions | Références | Statut |
|---|---|---|---|---|---|
| AL-1 | Aucune, Cirrhose ou OH | Alvityl 1 comprimé/jour | si apports < 1500 kcal/j | [11] | Validée |
| AL-2 | EER continue | Alvityl 2 comprimés/jour | si apports < 1500 kcal/j ; puis 1 comprimé/jour lorsque le besoin énergétique est atteint | [11] [5] | Validée |
| AL-3 | Dénutrition-SRI | Alvityl 1 comprimé/jour | si apports < 1500 kcal/j ; pendant 10 jours minimum | [11] [14] | Validée |
| AL-4 | EER continue + Dénutrition-SRI | Alvityl 2 comprimés/jour | si apports < 1500 kcal/j ; puis 1 comprimé/jour lorsque le besoin énergétique est atteint ; pendant 10 jours minimum | [11] [5] [14] | Validée ; une rature à confirmer (section 8) |
| AL-5 | Anorexie mentale | Pas d'Alvityl ; Nutryelt 1 ampoule 10ml/jour et Cernevit 1 ampoule 5ml/jour | en IV | [13] | Validée |
| C-1 | EER continue | Vit. C, sans dose | 250 mg/jour maximum ; incluse dans l'Alvityl | aucune | Validée |

#### Vitamine K, vitamine C, Nutryelt et Cernevit (nutrition parentérale)

| # | Pathologies cochées | Affichage | Mentions | Références | Statut |
|---|---|---|---|---|---|
| K-1 | Toute sélection sans anorexie | Vit. K 10 mg par semaine | si pas de contre-indication médicale | [6] [7] [17] | Validée |
| K-2 | Anorexie mentale | Vit. K, sans dose | sur avis médical | [6] [7] [17] | Validée |
| NC-1 | Aucune, Cirrhose, Dénutrition-SRI ou OH | Nutryelt 1 ampoule 10ml/jour ; Cernevit 1 ampoule 5ml/jour | aucune | [10] | Validée |
| NC-2 | Anorexie mentale | Nutryelt 1 ampoule 10ml/jour ; Cernevit 1 ampoule 5ml/jour | aucune | [10] [13] | Validée |
| NC-3 | EER continue | Nutryelt 2 ampoules 10ml/jour ; Cernevit 2 ampoules 5ml/jour | aucune | [10] [5] | Validée |
| C-3 | EER continue | Vit. C, sans dose | 250 mg/jour maximum ; incluse dans le Cernevit | aucune | À valider |

#### Vitamine B6, vitamine B9 et zinc

| # | Pathologies cochées | Affichage | Mentions | Références | Statut |
|---|---|---|---|---|---|
| B6-1 | EER continue | Vit. B6 100 mg/jour | aucune | aucune | Validée |
| B6-2 | OH, avec ou sans EER continue | Vit. B6 250 mg/jour | en IV ; sur une courte durée | [16] [22] | Validée |
| B9-1 | Dénutrition-SRI | Vit. B9 25 mg/jour | si dénutrition sévère uniquement ; pendant les 3 premiers jours | [9] | Validée |
| B9-2 | Anorexie mentale | Vit. B9 25 mg/jour | en IV ; pendant les 3 premiers jours | [9] | Validée |
| ZN-1 | Cirrhose | Zinc 15 mg/jour | en IV ; seulement si encéphalopathie hépatique, carence ou infection du liquide d'ascite | [18] [19] [20] | Validée |
| ZN-2 | Anorexie mentale | Zinc 10 mg/jour | en IV | [12] [21] | Validée |

### 6.3 Libellés

- Les doses quotidiennes s'écrivent « /jour » : « 500 mg/jour » (Vit. B1, Dénutrition-SRI en parentérale, autrefois
  « 500 mg/j ») ; « 2 ampoules 10ml/jour » et « 2 ampoules 5ml/jour » (EER continue en parentérale, autrefois
  « 2 ampoules 10ml » et « 2 ampoule 5ml »). Validée.
- « majorer à 1g/jour » n'est pas réécrit. En attente : la mention de l'OH est à revoir (B1-4).

## 7. Saisie des données cliniques

Ces règles techniques garantissent que les JSON produisent les résultats ci-dessus ; elles ne demandent pas de validation
clinique. Leurs contrôles tournent avec les tests web, donc dans le check `Build and test` de chaque pull request et de
chaque push sur `master` : une erreur de saisie fait échouer la livraison au lieu d'atteindre la production en silence
([#53](https://github.com/recos-diet/recos-diet/issues/53)). `npm run test:data` lance ces contrôles seuls.
`domain-loader.service.spec.ts` construit en plus le domaine depuis les JSON réels, comme au démarrage de l'application.

| # | Règle | Contrôle |
|---|---|---|
| D-1 | Les noms de pathologie et de type de nutrition s'écrivent dans les JSON exactement comme dans le domaine (`Pathology`, `NutritionType`). | `clinical-data.spec.ts` |
| D-2 | Un micronutriment porte le même nom dans toutes ses recommandations et dans les exclusions, sans espace en début ni en fin : la fusion compare les noms à l'identique ([#46](https://github.com/recos-diet/recos-diet/issues/46)). Une recommandation qui remplace la générale (MN-5) le déclare par `"replacesShared": true`, seulement dans une recommandation de pathologie dont le micronutriment a une recommandation générale. | `recos-data.spec.ts` |
| D-3 | Une recommandation n'utilise que les clés connues, et ne retire que des mentions présentes dans le même fichier. | `clinical-data.spec.ts`, `recos-data.spec.ts` |
| D-4 | Le nom d'un produit, qui l'identifie, n'est que son nom commercial, sans mention entre parenthèses : ses indications vont dans `indications` (PR-6), une liste éventuellement vide. | `products-data.spec.ts` |
| D-5 | Chaque JSON clinique suit son schéma (`clinical-data.schemas.ts`) : clés connues, types attendus, textes non vides et sans espace en début ni en fin, quantités en nombre strictement positif, unités de la liste fermée, niveaux d'alerte `medium` ou `high` (un niveau inconnu lève aussi une erreur, signalée par la snackbar d'erreur du domaine, au lieu de masquer en silence le bandeau d'avis diététique). `survey.json` et `theme.json`, sans donnée clinique, n'en ont pas. | `clinical-data.spec.ts` |
| D-6 | Toute référence citée, par une recommandation ou une alerte, existe dans `bibliography.json`. Les identifiants y sont uniques, les numéros vont de 1 au nombre d'entrées, sans trou, et un libellé n'est pas tronqué. Le libellé de `tnctav-p2137` (« p.2137 chapitre », sans numéro) attend la correction de l'équipe. | `clinical-data.spec.ts` |
| D-7 | Une unité dénombrable (ampoule, comprimé) s'écrit au pluriel à partir d'une quantité de 2, et un micronutriment garde la même unité, au pluriel près, dans un même fichier : la fusion compare les quantités seules et garde l'unité de la plus haute (MN-1). | `clinical-data.spec.ts` |
| D-8 | Une pathologie, ou un produit dans `warnings.json`, n'a qu'une entrée par fichier ; un produit d'alerte existe dans `products.json` ; un micronutriment retiré (MN-4) a une recommandation. | `clinical-data.spec.ts` |

## 8. En attente

1. **B1-9 et B1-10 :** mentions affichées avec EER continue + Dénutrition-SRI ou OH. Soit les mentions de la pathologie
   associée, sans « 100 mg/jour à partir du 5ème jour », soit aucune mention. En attendant, aucune ne s'affiche : la
   Vit. B1 de l'EER continue retire celles de Dénutrition-SRI et d'OH (`excludedClauses`) ; la première réponse
   reviendrait à supprimer ce retrait.
2. **Vit. B1 sous OH :** la mention « majorer à 1g/jour pendant 10 jours en cas de dénutrition-SRI » est à revoir
   (B1-4). Avec Dénutrition-SRI + OH (B1-7), la case réponse porte « ~~OK~~ non », et la question sur 1 g/jour « non,
   à confirmer ».
3. **AL-4 :** un « non » isolé figure près de la question sur la compatibilité des mentions, alors que le cas est validé.
4. **Références manquantes** (Vit. B1, B6 et C sous EER continue, Vit. K sous anorexie, règles DC-4 à DC-14 tirées des
   recommandations SRLF 2025 et SFAR 2026) : traitées par la refonte des références que mène l'équipe.
5. **Règles « À valider »** des sections 1 à 5.

## 9. Historique des validations

| Date | Source | Règles |
|---|---|---|
| 2026-10-04 au 2026-10-13 | Retours de l'équipe sur la refonte des débits cibles ([#42](https://github.com/recos-diet/recos-diet/issues/42)) | P-4, P-5, DC-4 à DC-8 |
| 2026-10-26 au 2026-12-13 | Retours de l'équipe sur les maquettes des débits cibles, après l'analyse des recommandations SRLF 2025 et SFAR 2026 ; maquette version 12 validée le 2026-12-13 ([#42](https://github.com/recos-diet/recos-diet/issues/42), [#170](https://github.com/recos-diet/recos-diet/issues/170)) | DC-4 à DC-8 révisées (DC-8 : apports non nutritionnels informatifs), DC-10 à DC-14 ; DC-1, DC-2 et DC-9 retirées |
| 2026-10-28 | Questionnaire sur les micronutriments du 2026-10-27, rempli à la main par l'équipe | PA-2, PA-3, section 6 |
| 2026-12-13 | Demande de l'équipe relayée par [#167](https://github.com/recos-diet/recos-diet/issues/167) : retour au produit par défaut quand une restriction disparaît | PR-5 |
| 2026-12-13 | Demande de l'équipe relayée par [#168](https://github.com/recos-diet/recos-diet/issues/168) : l'anorexie mentale exclut les autres pathologies | PA-2, PA-3 ; retrait des cas de micronutriments associant l'anorexie à une autre pathologie |
| 2026-12-13 | Demande de l'équipe relayée par [#166](https://github.com/recos-diet/recos-diet/issues/166) : indications des produits | PR-6 |
| 2026-12-13 | Demande de l'équipe relayée par [#171](https://github.com/recos-diet/recos-diet/issues/171) : bouton « Nouveau patient » | P-6 |
| 2026-12-13 | Demande de l'équipe relayée par [#169](https://github.com/recos-diet/recos-diet/issues/169) : produit unique avec EER continue, quel que soit l'IMC | PR-3, PR-5 |
| 2026-12-14 | Implémentation de la refonte des débits cibles ([#42](https://github.com/recos-diet/recos-diet/issues/42)) : le bouton « Nouveau patient » remet aussi la carte des débits cibles dans son état d'ouverture, choix validé par le mainteneur | P-6 |
| 2026-12-14 | Décision de l'équipe relayée par [#50](https://github.com/recos-diet/recos-diet/issues/50) : l'état d'ouverture, rétabli par « Nouveau patient », n'a aucune information sur le patient (ni taille ni poids), tout le reste dans son état par défaut | P-2, P-6, DC-3 |
| 2026-12-14 | Implémentation des règles de micronutriments du questionnaire du 2026-10-28 ([#46](https://github.com/recos-diet/recos-diet/issues/46)) : marqueur `replacesShared` pour la Vit. K sous anorexie, plus de retrait de la Vit. B1 sous EER continue ni d'espace finale ; mentions de B1-9 et B1-10 toujours en attente | MN-1, MN-3, MN-5, B1-1, B1-3, B1-8, B1-9 et B1-10 (dose et références), K-2, NC-3, section 6.3 ; contrôle de D-2 |

La page « À propos » affiche la date de la dernière validation des recommandations par l'équipe diététique
(`lastValidationDate` de `clinical-data-info.json`, [#80](https://github.com/recos-diet/recos-diet/issues/80)). C'est
la date de la dernière ligne de ce tableau qui change ce que l'application recommande :

- **compte** : une ligne sur les calculs qui alimentent les cibles (P-3 à P-5), les pathologies, les produits, les
  débits cibles, les alertes, les micronutriments ou leurs références, même si elle touche aussi l'affichage ;
- **ne compte pas** : une ligne qui ne touche que la saisie, la navigation ou l'affichage (P-1, P-2, P-6, infobulles,
  libellés), ni une implémentation ou un choix du mainteneur.

Une pull request qui ajoute une ligne qui compte met aussi à jour `lastValidationDate`. Au 2026-12-14, c'est le
2026-12-13 ([#166](https://github.com/recos-diet/recos-diet/issues/166) à
[#169](https://github.com/recos-diet/recos-diet/issues/169), maquette version 12 des débits cibles).

## Annexe : références citées

Numérotation de `bibliography.json` au 2026-10-28 ; elle changera avec la refonte des références.

| N° | Identifiant | Référence |
|---|---|---|
| [2] | `espen-p52` | ESPEN (2019), Guideline on clinical nutrition in the intensive care unit, p. 52 |
| [5] | `afar-p208` | AFAR (2014), Nutrition artificielle en réanimation, p. 208 |
| [6] | `tnctav-p1499` | SFNCM (2016), Traité de nutrition clinique à tous les âges de la vie, p. 1499 |
| [7] | `tnctav-p1735-1736` | Idem, p. 1735-1736 |
| [8] | `tnctav-p1852` | Idem, p. 1852 |
| [9] | `tnctav-p1853` | Idem, p. 1853 |
| [10] | `tnctav-p2133` | Idem, p. 2133 |
| [11] | `tnctav-p2137` | Idem, p. 2137 |
| [12] | `tnctav-p2737` | Idem, p. 2737 |
| [13] | `tnctav-p2742` | Idem, p. 2742 |
| [14] | `nice` | NICE (2017), Nutrition support for adults |
| [15] | `sri-prev` | Barras-Moret et al. (2011), Le syndrome de renutrition inapproprié : la clé du traitement est la prévention |
| [16] | `pc-alcool-p376` | Airagnais et al. (2019), La prise en charge du syndrome de sevrage de l'alcool, p. 376 |
| [17] | `bd-pub-medocs-cernevit` | Base de données publique des médicaments (2020), fiche Cernevit |
| [18] | `monitoring-in-cirrhosis-p927-928` | Koop et al. (2018), An argument for vitamin D, A and zinc monitoring in cirrhosis, p. 927-928 |
| [19] | `easl-cpgonicld-p14` | EASL (2019), Clinical practice guideline on nutrition in chronic liver disease, p. 14 |
| [20] | `srmauozthe-p2-p5` | Chavez-Tapia et al. (2013), Use of oral zinc in the treatment of hepatic encephalopathy, p. 2 et 5 |
| [21] | `md374smani` | Hanachi et al. (2019), Micronutrients Deficiencies in 374 Severely Malnourished Anorexia Nervosa Inpatients |
| [22] | `ncm-v25-p172-176` | Dupont et al. (2011), Nutrition clinique et métabolisme, vol. 25, n° 3, p. 172-176 |
| [23] | `ideal-body-weight-equation` | Peterson et al. (2016), Universal equation for estimating ideal body weight and body weight at any BMI |
| [24] | `espen-p27` | ESPEN (2022), Clinical Nutrition, recommandation 14.5 |
