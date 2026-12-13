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
| P-2 | À l'ouverture, le patient mesure 170 cm et pèse 70 kg ([#50](https://github.com/recos-diet/recos-diet/issues/50)). | À valider |
| P-3 | IMC = poids (kg) / taille (m)². | À valider |
| P-4 | Poids ajusté : si l'IMC dépasse 25, poids idéal + 0,25 × (poids − poids idéal), avec poids idéal = 25 × taille (m)² ; sinon, poids réel. Il ne s'affiche que s'il est inférieur au poids réel, les deux arrondis au dixième. Il cite aujourd'hui [2] et [23] ; source à citer : [#136](https://github.com/recos-diet/recos-diet/issues/136). | Validée |
| P-5 | Les cibles par kilo (kcal/kg/j, g/kg/j) se calculent sur le poids ajusté. | Validée |
| P-6 | Le bouton « Nouveau patient » du panneau Patient remet le site dans son état d'ouverture : la taille et le poids de P-2, aucune pathologie (Obésité suit l'IMC, PA-1), la nutrition entérale (PR-1) et son produit par défaut (PR-4). Le dernier produit choisi pour chaque type est oublié, comme en PR-5 ([#171](https://github.com/recos-diet/recos-diet/issues/171)). | Validée |

## 2. Sélection des pathologies

Les pathologies sont Anorexie mentale, Cirrhose, Dénutrition-SRI, EER continue, Obésité et OH. Leurs noms servent de clés
dans les JSON, écrits à l'identique.

| # | Règle | Statut |
|---|---|---|
| PA-1 | Obésité est cochée automatiquement dès que l'IMC atteint 30, et décochée en dessous. Elle ne se coche pas à la main : sa case, toujours désactivée, porte l'infobulle « Cochée automatiquement à partir d'un IMC de 30. » | À valider |
| PA-2 | Dès que l'IMC atteint 18, Anorexie mentale est décochée si elle l'était, et ne peut plus être cochée. Elle redevient cochable sous 18, sans se recocher. Tant qu'elle est désactivée, sa case porte l'infobulle « Ne peut être cochée que si l'IMC est inférieur à 18. » Le seuil de 18 précède celui d'Obésité (30) : les deux ne coexistent jamais. | Validée |
| PA-3 | Anorexie mentale exclut toutes les autres pathologies : la cocher décoche les autres, qui ne peuvent plus être cochées tant qu'elle reste cochée. Leurs cases, désactivées, portent alors l'infobulle « Anorexie mentale exclut les autres pathologies : décochez-la pour cocher celle-ci. » (Obésité garde la sienne, PA-1). La décocher ne recoche rien. | Validée |
| PA-4 | Les pathologies autres qu'Anorexie mentale se combinent librement. | À valider |

## 3. Produits

| # | Règle | Statut |
|---|---|---|
| PR-1 | Seuls les produits du type de nutrition choisi sont proposés. Le type par défaut est la nutrition entérale. | À valider |
| PR-2 | Avec Anorexie mentale, seuls les produits compatibles avec l'anorexie sont proposés. | À valider |
| PR-3 | Avec EER continue, seuls les produits compatibles avec l'EER sont proposés : un seul par type de nutrition (tableau ci-dessous), qui est choisi, sans autre choix possible. La règle vaut quel que soit l'IMC : Obésité ne joue aucun rôle dans le choix du produit ([#169](https://github.com/recos-diet/recos-diet/issues/169)). | Validée |
| PR-4 | Les produits sont présentés dans un ordre fixé par l'équipe, le même dans la liste déroulante et sur la page Produits. Entérale : Nutrison Protein Plus Energy, Nutrison Protein Plus Energy Multi Fibre, Sondalis Energy, Sondalis Energy Fibre, Sondalis HP 2kcal, Sondalis HP 2kcal Fibre, Nutrison Protein intense, Sondalis T Energy, Peptamen HN, Peptisorb, Sondalis Junior Standard. Parentérale : Réanutriflex Omega N8, SMOFKABIVEN E ([#163](https://github.com/recos-diet/recos-diet/issues/163), à ajouter), SMOFKABIVEN PROTEINE N10, Mednutriflex Omega N5E, Olimel N7E, Olimel N9, Periolimel N4E. C'est l'ordre de `products.json`. Le premier de chaque type est le produit par défaut : Nutrison Protein Plus Energy en entérale, Réanutriflex Omega N8 en parentérale. | Validée |
| PR-5 | Quand une restriction de produits disparaît (Anorexie mentale décochée, EER continue décochée), le produit par défaut du type de nutrition est choisi : aucune autre restriction ne reste, l'anorexie excluant les autres pathologies (PA-3) ; le dernier produit choisi pour chaque type est oublié, et chaque type repart de son produit par défaut ([#167](https://github.com/recos-diet/recos-diet/issues/167)). Sinon, quand le produit choisi n'est plus proposé : après un changement de type de nutrition, le dernier produit choisi pour ce type, sinon le premier produit proposé (le produit par défaut s'il est compatible) ; quand l'anorexie ou EER continue apparaît, le premier produit compatible. Si aucun produit n'est compatible, le produit choisi reste. | Validée |
| PR-6 | Certains produits portent des indications, mentions courtes qui aident le médecin à choisir (tableau ci-dessous). Elles s'affichent à la suite du nom, plus petites, en italique et en bleu, dans la liste déroulante et sur la page Produits ([#166](https://github.com/recos-diet/recos-diet/issues/166)). Le nom du produit n'est que son nom commercial. | Validée |

Produits compatibles aujourd'hui (`products.json`, qui porte aussi la densité énergétique, la teneur protéique, les
indications et la description de chaque produit) :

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
| Parentérale | SMOFKABIVEN E ([#163](https://github.com/recos-diet/recos-diet/issues/163), à ajouter) | sans électrolyte |
| Parentérale | SMOFKABIVEN PROTEINE N10 | Réa, CVVH |
| Parentérale | Mednutriflex Omega N5E | USC |
| Parentérale | Olimel N7E | USC |
| Parentérale | Olimel N9 | sans électrolyte |
| Parentérale | Periolimel N4E | VVP, Midline |

## 4. Débits cibles

Le code applique encore les paliers DC-1 à DC-3. L'équipe a validé entre le 2026-10-04 et le 2026-10-13 une refonte par
phases (DC-4 à DC-8), en cours de développement ([#42](https://github.com/recos-diet/recos-diet/issues/42)). Le détail de
la refonte (affichage, apports non nutritionnels, exemple de référence chiffré, questions ouvertes) est dans sa
[spécification](https://github.com/recos-diet/recos-diet/blob/feat/target_flows/docs/debits-cibles/README.md), sur la
branche `feat/target_flows`.

| # | Règle | Statut |
|---|---|---|
| DC-1 | Paliers proposés (kcal/kg/j) : 10 avec Anorexie mentale ou Dénutrition-SRI ; 15 avec Dénutrition-SRI sans anorexie ; 20 et 25 sans anorexie ; 30 sans anorexie ni obésité. Par exemple : aucune pathologie, 20, 25 et 30 ; Dénutrition-SRI, 10 à 30 ; Anorexie mentale, 10 ; Obésité, 20 et 25. | Remplacée |
| DC-2 | Pour chaque palier : débit (mL/h) = poids ajusté × palier / densité du produit (kcal/L) × 1000 / 24 ; énergie (kcal/j) = palier × poids ajusté ; protéines (g/j) = teneur du produit (g/L) × volume (L/j), et par kilo sur le poids ajusté. L'affichage arrondit le débit, les kcal et les g à l'unité, les g/kg/j au dixième. | Remplacée |
| DC-3 | Aucun débit ne s'affiche tant que le patient et le produit ne sont pas connus. | À valider |
| DC-4 | Trois phases ; le médecin en choisit une, la phase 1 par défaut, et seule celle-ci s'affiche (tableau ci-dessous). | À appliquer |
| DC-5 | Anorexie mentale : seule la phase 1 est proposée, avec les mêmes chiffres. Les autres pathologies n'ont aucun effet sur les phases, les paliers ni la cible protéique. | À appliquer |
| DC-6 | Débit calculé sur 24 h et arrondi à l'entier le plus proche ; l'énergie et les protéines réelles se calculent sur le débit arrondi. | À appliquer |
| DC-7 | Statut protéique de chaque palier, sans marge de tolérance : dans la cible, au-dessus ou en dessous, avec l'écart en g/j. Phases 1 et 2 : borne haute seule. | À appliquer |
| DC-8 | Les apports énergétiques non nutritionnels (propofol, glucosés, CVVH citrate) sont déduits de la cible, sauf en phase 1 ; le débit est alors libellé « Débit cible corrigé ». | À appliquer |
| DC-9 | Au-dessus des débits, une frise affiche « 20 kcal » phase aiguë » 25 kcal » phase de réhabilitation » 30 kcal », sans le 30 avec Obésité ; elle ne tient compte d'aucune autre pathologie (avec Anorexie mentale, DC-1 ne propose pourtant que 10). | Remplacée : la frise doit suivre la phase choisie (#42) |

| Phase | Paliers énergétiques (kcal/kg/j) | Protéines (g/kg/j) |
|---|---|---|
| 1. Défaillance stabilisée | 6 | ≤ 0,4 |
| 2. Phase aiguë tardive | 10, 15, 20 | ≤ 0,9 |
| 3. Réhabilitation (libellé à confirmer) | 20, 25 (30 plus tard, pour une future pathologie « patient chronique ») | 1,2 à 1,5 |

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
| MN-1 | Dose la plus haute : la ligne prend la dose la plus élevée des recommandations fusionnées. Aucune pathologie n'impose une dose plus basse que celle d'une autre pathologie ; seul un remplacement (MN-5) écarte la dose générale. | À appliquer : l'EER continue impose encore 100 mg/jour de Vit. B1 face aux 500 mg/jour d'une autre pathologie ([#46](https://github.com/recos-diet/recos-diet/issues/46)) |
| MN-2 | Mentions cumulées : toutes les mentions s'affichent, dans l'ordre où les pathologies ont été cochées, sauf celles qu'une recommandation retire explicitement. | Validée |
| MN-3 | Références cumulées : les références de toutes les recommandations qui entrent en jeu s'affichent, même quand une autre recommandation l'emporte sur la dose ou remplace la générale. | À appliquer : la référence d'une générale remplacée par un retrait disparaît (Vit. B1 sous EER continue, Vit. K sous anorexie) |
| MN-4 | Retrait pour toute la sélection : une pathologie peut retirer un micronutriment, même si une autre pathologie cochée le recommande. Anorexie mentale retire l'Alvityl, car tout passe en IV. | Validée |
| MN-5 | Remplacement de la générale : une recommandation de pathologie peut prendre la place de la recommandation générale. La dose et les mentions de la générale ne s'affichent plus ; sa référence reste (MN-3). | À appliquer : le code simule ce remplacement par un retrait du micronutriment et un nom à espace final (#46) |

Cas de remplacement : la Vit. B1 sous Dénutrition-SRI, OH et Anorexie mentale (le code l'obtient aujourd'hui en retirant
les mentions de la générale, dont la dose est plus basse) ; la Vit. K sous Anorexie mentale en parentérale. L'EER
continue, qui remplace aujourd'hui la Vit. B1 générale, n'y ajoutera plus qu'une mention (B1-8).

### 6.2 Résultats attendus

Chaque cas donne la ligne affichée. Sauf indication contraire, elle est la même en entérale et en parentérale, et la
mention « en IV » ne s'affiche qu'en entérale. Obésité n'a aucune recommandation de micronutriment : un cas sans
anorexie vaut avec ou sans elle. Pour un cas en attente, la ligne indiquée est l'affichage actuel, que le code garde
jusqu'à la réponse. Les références sont listées dans l'ordre des recommandations fusionnées ; l'application les affiche
triées par numéro.

#### Vitamine B1

| # | Pathologies cochées | Dose | Mentions | Références | Statut |
|---|---|---|---|---|---|
| B1-1 | Aucune, ou Cirrhose | 250 mg/jour | 100 à 300 mg/jour les 3 à 4 premiers jours | [24] | À appliquer : une seule mention, au lieu de « 100 à 300 mg/jour » et « pendant 3 à 4 jours » |
| B1-2 | Anorexie mentale | 500 mg/jour | en IV | [24] [13] [21] | Validée |
| B1-3 | Dénutrition-SRI | 500 mg/jour | pendant 10 jours minimum | [24] [14] | Validée ; « 500 mg/jour » à appliquer en parentérale (6.3) |
| B1-4 | OH | 500 mg/jour | en IV ; majorer à 1g/jour pendant 10 jours en cas de dénutrition-SRI | [24] [15] | En attente : mention de l'OH à revoir |
| B1-7 | Dénutrition-SRI + OH | 500 mg/jour (« 500 mg/j » en parentérale quand Dénutrition-SRI est cochée avant OH : à dose égale, la fusion garde le libellé de la première ; 6.3) | pendant 10 jours minimum ; en IV ; majorer à 1g/jour pendant 10 jours en cas de dénutrition-SRI | [24] [14] [15] | En attente : 1 g/jour ? |
| B1-8 | EER continue | 250 mg/jour | 100 à 300 mg/jour les 3 à 4 premiers jours ; 100 mg/jour à partir du 5ème jour | [24] | À appliquer |
| B1-9 | EER continue + Dénutrition-SRI | 500 mg/jour | Aucune aujourd'hui ; en attente | [24] [14] | À appliquer pour la dose et les références ; mentions en attente |
| B1-10 | EER continue + OH | 500 mg/jour | Aucune aujourd'hui ; en attente | [24] [15] | À appliquer pour la dose et les références ; mentions en attente |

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
| K-2 | Anorexie mentale | Vit. K, sans dose | sur avis médical | [6] [7] [17] | Validée ; références à appliquer (MN-3), aucune aujourd'hui |
| NC-1 | Aucune, Cirrhose, Dénutrition-SRI ou OH | Nutryelt 1 ampoule 10ml/jour ; Cernevit 1 ampoule 5ml/jour | aucune | [10] | Validée |
| NC-2 | Anorexie mentale | Nutryelt 1 ampoule 10ml/jour ; Cernevit 1 ampoule 5ml/jour | aucune | [10] [13] | Validée |
| NC-3 | EER continue | Nutryelt 2 ampoules 10ml/jour ; Cernevit 2 ampoules 5ml/jour | aucune | [10] [5] | Validée ; libellé « /jour » à appliquer (6.3) |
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

- Les doses quotidiennes s'écrivent « /jour » : « 500 mg/j » (Vit. B1, Dénutrition-SRI en parentérale) devient
  « 500 mg/jour » ; « 2 ampoules 10ml » et « 2 ampoule 5ml » (EER continue en parentérale) deviennent
  « 2 ampoules 10ml/jour » et « 2 ampoules 5ml/jour ». À appliquer.
- « majorer à 1g/jour » n'est pas réécrit. En attente : la mention de l'OH est à revoir (B1-4).

## 7. Saisie des données cliniques

Ces règles techniques garantissent que les JSON produisent les résultats ci-dessus ; elles ne demandent pas de validation
clinique.

| # | Règle | Contrôle |
|---|---|---|
| D-1 | Les noms de pathologie et de type de nutrition s'écrivent dans les JSON exactement comme dans le domaine (`Pathology`, `NutritionType`). | Aucun |
| D-2 | Un micronutriment porte le même nom dans toutes ses recommandations et dans les exclusions, sans espace en début ni en fin : la fusion compare les noms à l'identique ([#46](https://github.com/recos-diet/recos-diet/issues/46)). Aujourd'hui « Vit. B1 » et « Vit. K » s'écrivent avec une espace finale dans les recommandations qui remplacent la générale (MN-5). | À ajouter à `recos-data.spec.ts`, avec #46 |
| D-3 | Une recommandation n'utilise que les clés connues, et ne retire que des mentions présentes dans le même fichier. | `recos-data.spec.ts` |
| D-4 | Le nom d'un produit, qui l'identifie, n'est que son nom commercial, sans mention entre parenthèses : ses indications vont dans `indications` (PR-6), une liste éventuellement vide. | `products-data.spec.ts` |

## 8. En attente

1. **B1-9 et B1-10 :** mentions affichées avec EER continue + Dénutrition-SRI ou OH. Soit les mentions de la pathologie
   associée, sans « 100 mg/jour à partir du 5ème jour », soit aucune mention.
2. **Vit. B1 sous OH :** la mention « majorer à 1g/jour pendant 10 jours en cas de dénutrition-SRI » est à revoir
   (B1-4). Avec Dénutrition-SRI + OH (B1-7), la case réponse porte « ~~OK~~ non », et la question sur 1 g/jour « non,
   à confirmer ».
3. **AL-4 :** un « non » isolé figure près de la question sur la compatibilité des mentions, alors que le cas est validé.
4. **Références manquantes** (Vit. B1, B6 et C sous EER continue, Vit. K sous anorexie) : traitées par la refonte des
   références que mène l'équipe.
5. **Règles « À valider »** des sections 1 à 5, et questions ouvertes de la refonte des débits cibles (section 7 de sa
   spécification).

## 9. Historique des validations

| Date | Source | Règles |
|---|---|---|
| 2026-10-04 au 2026-10-13 | Retours de l'équipe sur la refonte des débits cibles ([#42](https://github.com/recos-diet/recos-diet/issues/42)) | P-4, P-5, DC-4 à DC-8 |
| 2026-10-28 | Questionnaire sur les micronutriments du 2026-10-27, rempli à la main par l'équipe | PA-2, PA-3, section 6 |
| 2026-12-13 | Demande de l'équipe relayée par [#167](https://github.com/recos-diet/recos-diet/issues/167) : retour au produit par défaut quand une restriction disparaît | PR-5 |
| 2026-12-13 | Demande de l'équipe relayée par [#168](https://github.com/recos-diet/recos-diet/issues/168) : l'anorexie mentale exclut les autres pathologies | PA-2, PA-3 ; retrait des cas de micronutriments associant l'anorexie à une autre pathologie |
| 2026-12-13 | Demande de l'équipe relayée par [#166](https://github.com/recos-diet/recos-diet/issues/166) : indications des produits | PR-6 |
| 2026-12-13 | Demande de l'équipe relayée par [#171](https://github.com/recos-diet/recos-diet/issues/171) : bouton « Nouveau patient » | P-6 |
| 2026-12-13 | Demande de l'équipe relayée par [#169](https://github.com/recos-diet/recos-diet/issues/169) : produit unique avec EER continue, quel que soit l'IMC | PR-3, PR-5 |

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
