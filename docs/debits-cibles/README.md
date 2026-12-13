# Débits cibles par phase — spécification métier (validée le 2026-12-13)

Document de travail pour la refonte de la carte « Débits cibles » (issue
[#42](https://github.com/recos-diet/recos-diet/issues/42), branche `feat/target_flows`).
Il consigne le besoin exprimé par l'équipe diététique du CHU de Toulouse le temps de terminer la
feature. L'équipe a validé la maquette version 12 le 2026-12-13. Une fois la feature livrée, les
règles figées ici doivent vivre dans le code (spec `daily-target-flows.spec.ts`), dans les données
(`assets/*.json`) et, dans la même pull request, dans
[docs/regles-recommandations.md](https://github.com/recos-diet/recos-diet/blob/master/docs/regles-recommandations.md)
(section 4), qui reflète les règles appliquées par le code ; ce document pourra alors être réduit à
un historique de décision ou supprimé.

Fichiers associés :

- [maquettes.html](maquettes.html) — maquette interactive validée (s'ouvre dans un navigateur, sans
  serveur ni connexion). HTML, CSS et JavaScript natifs, sans dépendance : elle n'a pas à suivre
  les versions d'Angular de l'application.
- [retours-2026-10-13.txt](retours-2026-10-13.txt) et
  [transcript-vocal-2026-10-26.txt](transcript-vocal-2026-10-26.txt) — retours de l'équipe sur les
  maquettes.
- [Note d'audit ARCH-1](../pistes-amelioration-2026-10-03.md) — constat de départ (paliers 10/30
  modifiés sans trace, bandeau `flows-strip` désynchronisé, absence de spec).

## Historique des décisions

| Date | Décision |
|---|---|
| 2026-10-04 | Trois phases nommées remplacent les paliers 10/15/20/25/30. Débit arrondi à l'entier le plus proche, apports réels calculés sur le débit arrondi. |
| 2026-10-06 | Après revue des premières maquettes (A horizontale, B verticale, C tableau) : une seule phase affichée à la fois, choisie par le médecin ; visuel de la maquette B. Phases 2 et 3 découpées en paliers de réalimentation progressive. Anorexie mentale : phase 1 seule. Libellé « Statut protéique » supprimé, écart protéique exprimé en g/j. |
| 2026-10-06 | Sélecteur de phase : frise cliquable (variante onglets écartée). Phase 1 sélectionnée par défaut. Aucune autre pathologie n'a d'effet sur les phases. Libellés : « Réalimentation progressive » seul, au-dessus de la cible protéique ; « Cible énergétique » devant chaque palier. |
| 2026-10-06 | Phase conservée quand le poids, le produit ou les pathologies changent. Poids de calcul = poids ajusté (égal au poids réel si IMC ≤ 30). Débit toujours sur 24 h/24. Cible protéique à mettre davantage en valeur ; proposition à valider : bornes en g/kg/j dans la frise. |
| 2026-10-06 | Anorexie mentale : phase 1 avec les mêmes chiffres que pour les autres patients. Statut protéique : pas de borne basse en phases 1 et 2, pas de marge de tolérance. Si la frise porte les bornes, elle affiche aussi les bornes énergétiques, et l'en-tête de phase ne reprend la cible protéique qu'en g/j. |
| 2026-10-13 | Variante 1 retenue : bornes énergétiques et protéiques dans la frise, cible protéique en g/j seulement dans l'en-tête de phase. Phases renommées « Défaillance stabilisée », « Phase aiguë tardive », « Réhabilitation ». Phase 1 : cible énergétique de 6 kcal/kg/j (au lieu de ≤ 10). Poids ajusté appliqué dès IMC > 25 : retour sur la condition modifiée par 49a98b7, sa nouvelle formule est conservée. Nouveau concept : apports énergétiques non nutritionnels (propofol, glucosé, CVVH citrate), déduits de la cible énergétique sauf en phase 1, avec un débit libellé « Débit cible corrigé ». |
| 2026-10-26 | Correction du débit abandonnée (trop de cas particuliers, cf. note vocale `transcript-vocal-2026-10-26.txt`) : les débits cibles restent ceux des paliers 6, 10, 15, 20, 20, 25 kcal/kg/j. Les apports non nutritionnels deviennent informatifs : pour chaque débit, énergie réelle totale (produit + apports non nutritionnels), surplus par rapport à la cible énergétique et taux de surplus. Avertissement éventuel encore à discuter. |
| 2026-11-24 | Après l'analyse des recommandations SRLF 2025 et SFAR 2026 : débits toujours non corrigés. Alerte quand l'énergie réelle totale (apports non nutritionnels compris) dépasse la cible maximale de la phase, 10 kcal/kg/j en phase 1, 20 en phase 2, 25 en phase 3, avec la valeur de l'excès. Phase 3 : case « Cas particulier 30 kcal/kg (sur avis médical/diet) » qui ajoute le palier 30 et porte le seuil d'alerte à 30 ; elle remplace la future pathologie « patient chronique ». |
| 2026-11-25 | Retours sur la maquette version 9 : phase 1 renommée « Défaillance(s) stabilisée(s) » ; nombres affichés sans zéro final après la virgule (9 et non 9,0) ; « dont x kcal/kg/j non nutritionnelles » (les kilocalories) ; débit théorique retiré de l'affichage, seul le débit cible reste. |
| 2026-12-06 | Retour sur la maquette version 10 : la valeur de la cible protéique de la phase (« ≤ 28 g/j ») était trop grosse face aux cibles énergétiques et aux bornes de la frise. Elle passe à la taille du texte, en gras, à la couleur de la phase, dans son encadré. |
| 2026-12-13 | Retours sur la maquette version 11 : variante Glucosé 30 % (1200 kcal/L) ajoutée ; débit du glucosé saisi en mL/j (celui du propofol reste en mL/h) ; décocher un produit non nutritionnel vide son débit. |
| 2026-12-13 | Maquette version 12 validée. Ses hypothèses deviennent des règles (§ 7) : alerte seulement avec des apports non nutritionnels et strictement au-dessus de la cible maximale, libellé de l'alerte, cas particulier 30, total et alerte de chaque palier sans sélection d'un palier, saisie incomplète non comptée, libellé « Réhabilitation ». Seule la bibliographie reste ouverte. |

## 1. Objectif

Remodeler la partie « débits cibles » pour la réactualiser par rapport aux dernières recommandations
des sociétés savantes de nutrition, et mieux représenter les **phases** des stratégies
nutritionnelles en soins critiques. Aujourd'hui l'UI raisonne en « paliers » de cible énergétique
(10, 15, 20, 25, 30 kcal/kg/j) affichés tous ensemble ; demain le médecin choisit la phase courante
du patient et ne voit que les paliers et la cible protéique de cette phase.

## 2. Phases et paliers

| # | Phase | Énergie, recos (kcal/kg/j) | Paliers énergétiques (kcal/kg/j) | Cible maximale, seuil d'alerte (kcal/kg/j) | Protéines, recos (g/kg/j) |
|---|---|---|---|---|---|
| 1 | Défaillance(s) stabilisée(s) | 6 | 6 | 10 | ≤ 0,4 |
| 2 | Phase aiguë tardive | 10 à 20 | 10, 15, 20 | 20 | ≤ 0,9 |
| 3 | Réhabilitation | 20 à 25 (20 à 30 en cas particulier) | 20, 25 (+ 30 en cas particulier) | 25 (30 en cas particulier) | 1,2 à 1,5 |

Règles transmises par l'équipe diététique :

- Chaque palier est une **cible énergétique** pour laquelle on calcule un débit.
- La phase 2 dure environ 5 jours et la réalimentation doit y être **progressive** : afficher
  seulement la cible finale (20) serait trompeur pour le médecin. On affiche donc les trois paliers
  10, 15, 20, dans l'ordre de progression.
- La phase 3 suit le même principe avec les paliers 20 et 25. Le palier 30 est un **cas
  particulier**, décidé sur avis médical ou diététique : une case à cocher l'ajoute (§ 5) et porte la
  cible maximale de la phase à 30. Il ne dépend d'aucune pathologie.
- Chaque phase a une **cible maximale** (10, 20, 25 ou 30 kcal/kg/j) : au-delà, une alerte signale
  l'excès d'énergie réelle totale, apports non nutritionnels compris (§ 3).
- La **cible protéique est globale à la phase** (pas par palier). Phases 1 et 2 : borne haute seule.
  Phase 3 : fourchette.
- **L'apport énergétique prime** sur l'apport protéique : du fait de la composition des produits
  disponibles, il n'est pas toujours possible d'atteindre les deux objectifs. On vise l'énergie et on
  signale si les protéines sont ou non dans la cible.

### Pathologies

- **Anorexie mentale** : seule la phase 1 est proposée (les phases 2 et 3 ne sont pas affichées),
  avec les mêmes chiffres que pour les autres patients.
- **Patient chronique** : la pathologie envisagée pour le palier 30 n'est plus nécessaire, la case
  « cas particulier » la remplace (décision du 2026-11-24).
- Autres pathologies (Dénutrition-SRI, obésité, cirrhose…) : aucun effet sur les phases, les paliers
  ou les bornes protéiques (confirmé par l'équipe). Le palier 15 propre à SRI dans le code actuel
  disparaît : il fait désormais partie de la phase 2 pour tous.

## 3. Calcul

Notations : `P` poids ajusté du patient (kg) — égal au poids réel si IMC ≤ 25 (décision du
2026-10-13, appliquée depuis la version 2.4.0) —, `E` cible énergétique du palier (kcal/kg/j),
`K` densité énergétique du produit (kcal/L), `G` teneur protéique du produit (g/L), `A` apports
énergétiques non nutritionnels (kcal/j, § 4), qui n'entrent pas dans le débit, `C` cible maximale de
la phase (kcal/kg/j, § 2).

1. Cible énergétique du palier : `E` kcal/kg/j, soit `P × E` kcal/j.
2. Débit théorique, toujours sur 24 h/24 : `D_th = P × E / K × 1000 / 24` (mL/h). Il n'est pas
   affiché (décision du 2026-11-25).
3. **Débit cible = `D = arrondi(D_th)` à l'entier le plus proche** (règle figée par l'équipe
   diététique, pas d'arrondi par défaut). Seuls des débits entiers sont applicables sur les pompes ;
   c'est une contrainte opérationnelle, pas un choix d'affichage.
4. Volume quotidien effectif : `V = D × 24 / 1000` (L/j).
5. Apports « réels », **toujours calculés à partir du débit arrondi `D`** :
   - énergie réelle totale `= V × K + A` (kcal/j) ; énergie par kg `= (V × K + A) / P` (kcal/kg/j) ;
   - protéines totales `= V × G` (g/j) ; protéines par kg `= V × G / P` (g/kg/j). Les apports non
     nutritionnels n'apportent pas de protéines.
6. Alerte de dépassement, seulement si `A > 0` (validé avec la maquette, § 7) : énergie totale
   affichée `T = arrondi((V × K + A) / P)` au dixième ; si `T > C`, excès `T − C` (kcal/kg/j) et
   `V × K + A − C × P` (kcal/j). À `T = C`, pas d'alerte. Sans apport non nutritionnel, l'arrondi du
   débit peut à lui seul faire passer un palier au-dessus de `C` (palier 20 à 20,1 ; palier 25 à
   25,2 dans l'exemple ci-dessous) : pas d'alerte dans ce cas.
7. Bornes protéiques de la phase en g/j : `borne (g/kg/j) × P`.
8. Statut protéique de chaque palier : dans la cible si les protéines réelles respectent les bornes
   de la phase, **sans marge de tolérance**. Phases 1 et 2 : pas de borne basse, un apport très bas
   est dans la cible. Sinon hors cible, par excès ou par défaut, avec un **écart exprimé en g/j** (protéines
   réelles g/j − borne dépassée g/j).

Différence avec le code actuel (`projects/domain/src/target-flows/daily-target-flows.ts`) : le débit
y est calculé en flottant puis arrondi **à l'affichage** seulement, et les apports sont dérivés de la
cible théorique, pas du débit arrondi. Il n'y a ni notion de phase, ni cible protéique, ni statut.

### Exemple de référence

Patient 70 kg, Nutrison Protein Plus Energy (1500 kcal/L, 75 g/L), sans apport non nutritionnel :

| Phase | Palier | Cible kcal/j | D_th | D (mL/h) | kcal/j réel | kcal/kg/j réel | g prot/j | g/kg/j | Bornes g/j | Statut (écart) |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 6 | 420 | 11,67 | **12** | 432 | 6,2 | 21,6 | 0,31 | ≤ 28 | dans la cible |
| 2 | 10 | 700 | 19,44 | **19** | 684 | 9,8 | 34,2 | 0,49 | ≤ 63 | dans la cible |
| 2 | 15 | 1050 | 29,17 | **29** | 1044 | 14,9 | 52,2 | 0,75 | ≤ 63 | dans la cible |
| 2 | 20 | 1400 | 38,89 | **39** | 1404 | 20,1 | 70,2 | 1 | ≤ 63 | au-dessus (+7,2 g/j) |
| 3 | 20 | 1400 | 38,89 | **39** | 1404 | 20,1 | 70,2 | 1 | 84 à 105 | en dessous (−13,8 g/j) |
| 3 | 25 | 1750 | 48,61 | **49** | 1764 | 25,2 | 88,2 | 1,26 | 84 à 105 | dans la cible |
| 3, cas particulier | 30 | 2100 | 58,33 | **58** | 2088 | 29,8 | 104,4 | 1,49 | 84 à 105 | dans la cible |

Sans apport non nutritionnel, aucune alerte, bien que les paliers 20 (20,1) et 25 (25,2) dépassent de
quelques dixièmes leur cible maximale à cause de l'arrondi du débit (§ 3, point 6).

Même patient avec du propofol à 10 mL/h : `A = 10 × 24 × 1,1 = 264` kcal/j, soit 3,8 kcal/kg/j.
Débits et protéines inchangés (tableau précédent) ; seules l'énergie totale et l'alerte changent.

| Phase | Palier | Cible kcal/j | D (mL/h) | kcal/j produit | kcal/j total | kcal/kg/j total | Cible maximale | Alerte (excès) |
|---|---|---|---|---|---|---|---|---|
| 1 | 6 | 420 | **12** | 432 | 696 | 9,9 | 10 | aucune |
| 2 | 10 | 700 | **19** | 684 | 948 | 13,5 | 20 | aucune |
| 2 | 15 | 1050 | **29** | 1044 | 1308 | 18,7 | 20 | aucune |
| 2 | 20 | 1400 | **39** | 1404 | 1668 | 23,8 | 20 | +3,8 kcal/kg/j (+268 kcal/j) |
| 3 | 20 | 1400 | **39** | 1404 | 1668 | 23,8 | 25 | aucune |
| 3 | 25 | 1750 | **49** | 1764 | 2028 | 29 | 25 | +4 kcal/kg/j (+278 kcal/j) |
| 3, cas particulier | 20 | 1400 | **39** | 1404 | 1668 | 23,8 | 30 | aucune |
| 3, cas particulier | 25 | 1750 | **49** | 1764 | 2028 | 29 | 30 | aucune |
| 3, cas particulier | 30 | 2100 | **58** | 2088 | 2352 | 33,6 | 30 | +3,6 kcal/kg/j (+252 kcal/j) |

Phase 1 avec du propofol à 20 mL/h (`A = 528` kcal/j) : total 960 kcal/j, soit 13,7 kcal/kg/j ;
alerte +3,7 kcal/kg/j (+260 kcal/j).

Ces valeurs sont celles à reprendre dans `daily-target-flows.spec.ts`.

## 4. Apports énergétiques non nutritionnels

Le patient reçoit parfois des produits non nutritionnels qui apportent néanmoins de l'énergie.
L'utilisateur les déclare dans un encart placé au-dessus de la frise. Leur énergie `A` ne modifie
pas le débit cible : elle s'ajoute à l'énergie réelle de chaque palier pour en donner le total, et
déclenche une alerte quand ce total dépasse la cible maximale de la phase (§ 3). Retirer `A` de la cible
pour corriger le débit (décision du 2026-10-13) a été abandonné le 2026-10-26 : trop de cas
particuliers, notamment quand `A` couvre la cible.

| Produit | Apport | Saisie |
|---|---|---|
| Propofol | 1,1 kcal/mL | débit en mL/h |
| Glucosé 2,5 % | 100 kcal/L | variante et débit en mL/j |
| Glucosé 5 % / Polyionique | 200 kcal/L | variante et débit en mL/j |
| Glucosé 10 % | 400 kcal/L | variante et débit en mL/j |
| Glucosé 30 % | 1200 kcal/L | variante et débit en mL/j |
| CVVH citrate | 200 kcal/j, apport fixe | aucune |

`A` (kcal/j) = débit propofol (mL/h) × 24 × 1,1 + débit glucosé (mL/j) / 1000 × apport de la
variante + 200 si CVVH citrate.

Règles transmises par l'équipe diététique :

- Une ligne par produit, avec une case à cocher ; aucun produit coché par défaut. Plusieurs produits
  peuvent être cochés ensemble, mais une seule variante de glucosé à la fois (liste déroulante,
  2,5 % par défaut).
- Les apports propres à chaque produit (tableau ci-dessus) ne sont pas affichés : ils ne servent
  qu'au calcul et n'intéressent pas les utilisateurs.
- Propofol et glucosé cochés : un champ de débit s'affiche, en mL/h pour le propofol, en mL/j pour
  le glucosé (décision du 2026-12-13), obligatoire, entier ou décimal à un chiffre après la virgule.
- Décocher le propofol ou le glucosé vide son débit (décision du 2026-12-13) : le recocher repart
  d'un champ vide. La variante de glucosé choisie est gardée.
- Dernière ligne, seulement si au moins un produit est coché : la somme des apports en kcal/kg/j,
  à 0,1 près.
- Pour chaque débit, quand au moins un apport est saisi : énergie réelle totale, et alerte si elle
  dépasse la cible maximale de la phase, avec la valeur de l'excès (décision du 2026-11-24, qui
  remplace le surplus et le taux de surplus de la version 8).

Validé avec la maquette (version 12, 2026-12-13) :

- Apport de chaque produit en kcal/j sur sa ligne ; total aussi en kcal/j.
- Choisir une variante de glucosé coche le produit.
- Un produit dont le débit manque ou est mal formé n'est pas compté, et son champ est signalé en
  rouge dès qu'on y a saisi quelque chose ou qu'on l'a quitté.
- La part non nutritionnelle est rappelée sous l'énergie réelle totale.
- Sans apport saisi, l'affichage ne change pas : énergie réelle seule, pas d'alerte.
- Les saisies restent en place quand la phase, le poids ou le produit changent.

## 5. Affichage

Ordre dans la carte « Débits cibles » : encart des apports non nutritionnels (§ 4), frise de
sélection de la phase, contenu de la phase choisie.

Nombres affichés sans zéro final après la virgule : 9 et non 9,0, 0,4 et non 0,40 (décision du
2026-11-25). Le nombre de décimales reste un maximum : kcal/kg/j au dixième, g/kg/j au centième.

### Sélection de la phase

- Le médecin choisit la **phase courante** du patient ; seules les informations de cette phase sont
  affichées.
- Sélecteur : **frise cliquable**. Le bandeau à chevrons actuel (`flows-strip`), que les
  utilisateurs connaissent déjà, devient le sélecteur ; il garde l'ordre des phases (1 → 2 → 3) et
  montre la progression. Phase choisie en couleur pleine, autres phases pâles. La variante en
  onglets a été écartée.
- **Phase 1 sélectionnée par défaut.** Le choix est conservé quand le poids, le produit ou les
  pathologies changent (sauf si la phase n'est plus proposée, par exemple anorexie : retour en phase 1).
- Chaque chevron porte, sous le nom de la phase, les bornes des recommandations (le repère des
  médecins) : énergie en kcal/kg/j **et** protéines en g/kg/j (variante 1, retenue le 2026-10-13).
  L'en-tête de la phase ne reprend donc la cible protéique qu'en g/j (le repère des diététiciens).
- Téléphone : trois chevrons avec noms et bornes ne tiennent pas sur 375 px ; les phases non
  choisies se réduisent à leur numéro, la phase choisie prend la place restante.
- Anorexie mentale : le sélecteur ne présente que la phase 1, et un message l'explique.
- Cas particulier coché : le chevron de la phase 3 affiche « Énergie 20 à 30 kcal/kg/j ».

### Contenu d'une phase (visuel de la maquette B)

1. En-tête :
   - nom de la phase ;
   - phases 2 et 3 uniquement : la mention « Réalimentation progressive », en taille de texte normale ;
   - cible protéique de la phase, en g/j seulement (les g/kg/j sont dans la frise), par exemple
     « Cible protéique de la phase **≤ 63 g/j** ». Elle doit ressortir autant que les paliers :
     texte non grisé, encadré à la couleur de la phase, valeur en gras à la couleur de la phase. La
     valeur a la taille du texte, comme la cible énergétique des paliers : agrandie jusqu'à la
     version 10, elle paraissait trop grosse (décision du 2026-12-06) ;
   - phase 3 uniquement : case « Cas particulier 30 kcal/kg/j (sur avis médical ou diététique) »
     (libellé de la maquette, validé ; l'équipe avait écrit « Cas particulier 30 kcal/kg (sur avis
     médical/diet) »). Décochée par défaut ; cochée, elle ajoute le palier 30, marqué « cas
     particulier » (cercle en pointillé sur le rail), et porte la cible maximale de la phase à 30.
     La case est conservée quand la phase, le poids ou le produit changent.
2. Paliers énergétiques empilés verticalement sur un rail, dans l'ordre de progression. Pour chaque
   palier :
   - cible énergétique en kcal/kg/j **et** en kcal/j, libellée « Cible énergétique **10 kcal/kg/j**
     soit 700 kcal/j » (seule la valeur en kcal/kg/j est en gras) ;
   - **débit cible** en mL/h (entier), la donnée principale, celle que le soignant programme ; le
     débit théorique avant arrondi n'est pas affiché (décision du 2026-11-25) ;
   - énergie réelle (kcal/kg/j et kcal/j) et protéines réelles (g/kg/j et g/j). Avec des apports non
     nutritionnels, l'énergie devient « Énergie réelle totale » (« dont x kcal/kg/j non
     nutritionnelles », accordé avec les kilocalories) ;
   - pastille protéique sans libellé : « Protéines dans la cible », « Protéines au-dessus de la cible
     (+x g/j) » ou « Protéines sous la cible (−x g/j) » ;
   - si l'énergie réelle totale dépasse la cible maximale de la phase, une alerte en bas du palier,
     pleine largeur, bord rouge sur fond blanc : « Au-delà de la cible énergétique maximale
     recommandée de 20 kcal/kg/j : **+3,8 kcal/kg/j** (+268 kcal/j) ». L'équipe proposait « au-delà
     des cibles nutritionnelles recommandées de 10 kcal/kg » ; « énergétique » évite de viser aussi
     les protéines, qui ont leur pastille.

## 6. Constats sur l'UI existante

- Toutes les informations ne sont pas présentes, en particulier le statut « dans ou hors de la
  cible » des protéines.
- Les phases ne sont pas identifiées par leur libellé mais par leur cible énergétique (10, 20, 25…).
- L'affichage n'est pas intuitif : le bandeau `flows-strip` représente les phases horizontalement,
  alors que les valeurs sont listées verticalement en dessous, sans correspondance visuelle.
- Le domaine propose le palier 30 hors anorexie et hors obésité (`target30.isRelevant`, rétabli par
  c49aa9d), pour le cas particulier « patient chronique », que la case « cas particulier » de la
  phase 3 traite désormais.

## 7. Questions tranchées

Tranchées le 2026-11-24 : l'avertissement (alerte au-delà de la cible maximale de la phase), le
total en phase 1 (comparé à 10), le taux de surplus (retiré, comme le surplus par rapport au palier).

Tranchées le 2026-12-13, en validant la maquette version 12, qui les présentait comme hypothèses :

1. **Alerte sans apport non nutritionnel** : l'arrondi du débit fait passer certains paliers de
   quelques dixièmes au-dessus de la cible maximale (70 kg, Nutrison Protein Plus Energy : palier 20
   à 20,1, palier 25 à 25,2). Pas d'alerte sans apport non nutritionnel saisi, sinon le débit
   proposé par l'application déclencherait lui-même l'alerte.
2. **Seuil** : l'énergie totale affichée (au dixième) est comparée à la cible maximale ; l'alerte
   n'apparaît que strictement au-dessus (exactement 10 en phase 1 : pas d'alerte).
3. **Libellé et unités de l'alerte** : « Au-delà de la cible énergétique maximale recommandée de
   10 kcal/kg/j : +3,7 kcal/kg/j (+260 kcal/j) ». « Énergétique » au lieu de « nutritionnelles »,
   excès en kcal/kg/j suivi de l'équivalent en kcal/j.
4. **Cas particulier 30** : case dans l'en-tête de la phase 3, conservée quand la phase, le poids ou
   le produit changent ; chevron « 20 à 30 » quand elle est cochée ; libellé écrit « kcal/kg/j » et
   « médical ou diététique ». Elle reste proposée avec l'obésité, que l'ancienne règle (DC-1)
   excluait du palier 30.
5. **Choix d'un palier** : la note vocale du 2026-10-26 évoquait de cocher le palier visé (10, 15
   ou 20) pour en afficher le total. Le total et l'éventuelle alerte de chaque palier s'affichent
   sans sélection.
6. **Saisie incomplète** : un produit coché sans débit valide n'est pas compté et son champ est
   signalé.
7. **Libellé de la phase 3** : « Réhabilitation » (les retours écrivaient « Réabilitation »).

Reste ouvert :

8. **Bibliographie** : en cours de préparation par l'équipe diététique (recommandations SRLF 2025
   et SFAR 2026), à intégrer dans `assets/bibliography.json`.

## 8. Pistes techniques (pour mémoire, à affiner à l'implémentation)

- Décrire les phases dans un fichier de données (`assets/phases.json` : nom, rang, paliers, cible
  maximale, palier du cas particulier, bornes protéiques, règles d'applicabilité par pathologie)
  plutôt qu'en constantes TypeScript, dans l'esprit « les données cliniques sont du JSON ».
- `DailyTargetFlows` calcule toutes les phases applicables (avec arrondi, apports réels et statut
  protéique) et publie le résultat ; la phase sélectionnée reste un état d'affichage dans le
  composant, sauf si une autre partie de l'app doit en dépendre (avertissements, micronutriments).
- Apports non nutritionnels : produits et apports dans les données (par exemple
  `assets/non-nutritional-intakes.json`) ; un sous-domaine dédié tient la saisie, calcule `A` en
  kcal/j et publie un `...UpdatedEvent` ; `DailyTargetFlows` s'y abonne pour calculer l'énergie
  réelle totale et l'alerte éventuelle de chaque palier, sans toucher au débit. La saisie est une
  écriture du composant vers le domaine, comme `patient.updateSize(...)`.
- Cas particulier 30 : la case change les paliers et la cible maximale, donc le calcul des alertes.
  Elle passe par le domaine (écriture du composant, comme les apports non nutritionnels), qui ajoute
  le palier 30 à la phase 3 et publie les phases recalculées.
- Encart en composants Material déjà thémés (`mat-checkbox`, `mat-select`, `mat-form-field` /
  `matInput`, mixins présents dans `theme.scss`). Débit saisi en texte (`inputmode="decimal"`)
  pour accepter la virgule, validé par un motif « entier ou une décimale ».
- Fusionner `flows-strip` et `target-flows` en un seul composant, dans la carte « Débits cibles » de
  `page-home` : la frise devient le sélecteur de phase (rôle `tablist`, navigation clavier
  gauche/droite) ; l'UI ne doit plus arrondir.
- Composant fusionné selon les conventions de l'application depuis Angular 22 : standalone (ce que
  le template utilise dans `imports`), dépendances par `inject()`, détection de changements `OnPush`
  (par défaut), `@if` / `@for` dans le template.
  - Les phases calculées passent par `TargetFlowsService` (`BehaviorSubject` initialisé par le
    getter du domaine puis alimenté par `DailyTargetFlowsUpdatedEvent`), lues avec `async` ou
    `toSignal`.
  - La phase sélectionnée est un `signal` local ; la phase affichée, un `computed` qui revient en
    phase 1 quand la phase choisie n'est plus proposée (anorexie). Avec `OnPush`, une valeur
    affectée dans un `subscribe()` ne rafraîchirait pas la vue.
- Reprendre le HTML et le CSS de la maquette (`.strip` / `.chev` en `clip-path`, `.steps` / `.rail` /
  `.step-grid`, `.pill`) ; ses couleurs de phase viennent déjà de `flows-strip.component.css` et
  `styles.css`. La frise reste sur mesure, sans `mat-tab-group` : aucun mixin à ajouter dans
  `theme.scss` pour elle. Les SVG en ligne de la
  maquette deviennent des icônes FontAwesome (`FaIconComponent`), comme dans le reste de
  l'application.
- Formatage des nombres : la maquette affiche des virgules (`Intl.NumberFormat("fr-FR")`),
  l'application actuelle des points (`toFixed`), et aucune locale n'y est enregistrée. Soit
  `registerLocaleData(localeFr)` et `LOCALE_ID` à `'fr'` dans `app.config.ts` avec `DecimalPipe`,
  soit un pipe dédié sur `Intl.NumberFormat`.
- Supprimer la logique pathologie → paliers de `PathologyContext` (SRI) ; seule l'anorexie mentale
  restreint les phases.
- Livrer sous `feat(target-flows): …` pour tracer la règle dans le CHANGELOG.
