# Migration de l'hébergement IONOS vers Cloudflare Pages (déploiement en Y)

Runbook du passage de `recos-diet-staging.yann-disanto.com` puis de `recos-diet.yann-disanto.com` de l'hébergement
IONOS (Apache, SFTP) à Cloudflare Pages. Le site sert un service de réanimation : **aucune coupure n'est acceptable**.
Chaque étape se vérifie avant la suivante, et le retour arrière reste possible jusqu'à la fin du Y.

## Principe

Pendant la transition, chaque build part **à la fois** sur IONOS (`deploy.yml`, SFTP, inchangé) et sur Cloudflare
Pages (`deploy-pages.yml`), dans deux chaînes indépendantes de `release.yml` : l'échec de l'une ne bloque jamais
l'autre, avant comme après la bascule. On valide sur l'adresse `pages.dev` de chaque projet, puis on bascule le domaine
en le rattachant au projet Pages (Cloudflare remplace l'A et l'AAAA par un CNAME « Proxied »). IONOS reste à jour, donc
le retour arrière consiste à remettre l'A et l'AAAA.

| Environnement GitHub | Projet Pages | Déployé | Domaine |
|---|---|---|---|
| `staging` | `recos-diet-staging` | à chaque push sur `master` | `recos-diet-staging.yann-disanto.com` |
| `production` | `recos-diet` | à chaque release | `recos-diet.yann-disanto.com` |

Le Y prend fin avec l'hébergement IONOS, **au plus tard le 2027-03-20** (expiration de son certificat).

## Ce que Pages reproduit du `.htaccess`

`projects/web/src/_headers`, `_redirects` et `404.html` (copiés à la racine du build, ignorés par Apache) reproduisent
`projects/web/src/.htaccess`. `hosting.spec.ts` vérifie qu'ils restent alignés : toute modification de l'un va dans
l'autre, dans le même commit.

| `.htaccess` (IONOS) | Cloudflare Pages |
|---|---|
| HTTP → HTTPS en 301 | fait par Cloudflare : `*.pages.dev` d'office, le domaine par le réglage « Always Use HTTPS » de la zone (déjà actif : `ultrastar`, `lotw`) |
| Repli SPA : une route sert `index.html` | `_redirects` : chaque route de `app.routes.ts` réécrite (200) vers l'application |
| Fichier `.js`, `.css`, `.svg`, `.json`, `.png`, `.ico` absent : 404 | `404.html` à la racine coupe le repli de Pages vers `index.html` : **tout** fichier absent répond 404 |
| `Cache-Control: no-cache, must-revalidate` sur `index.html` et les JSON | mêmes valeurs sur `/`, chaque route et `/*.json` |
| `Cache-Control: public, max-age=31536000, immutable` sur les fichiers hachés | `/*.js`, `/styles-*.css`, `/media/*.svg` |
| `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` | mêmes valeurs sur `/*` |
| `Strict-Transport-Security: max-age=86400` | même valeur (voir « HSTS ») |
| — | `Access-Control-Allow-Origin: *`, ajouté par défaut par Pages, retiré |
| — | `X-Robots-Tag: noindex` sur `*.pages.dev` seulement (production, branches, déploiements) |

Les types MIME n'ont rien de particulier dans le `.htaccess` ; Pages sert les mêmes types de média.

### Écarts connus (acceptés)

Mesurés avec `wrangler pages dev` contre le staging IONOS, sur le même build :

- **URL inconnue** (`/page-inconnue`) : IONOS sert l'application (200), dont la route `**` mène à l'accueil ; Pages sert
  `404.html` (404), qui redirige vers l'accueil. Même résultat pour l'utilisateur.
- **Route avec barre finale** (`/phosphorus/`) : IONOS sert la page, Pages répond 404 puis l'accueil. L'application ne
  produit jamais ces URL.
- **`/index.html`** : IONOS 200, Pages 308 vers `/`.
- **Fichiers sans `Cache-Control` chez Apache** (`theme-*.css`, polices, favicons, `3rdpartylicenses.txt`) : Pages
  envoie `public, max-age=0, must-revalidate` (revalidation à chaque chargement), plus prudent que le cache heuristique
  du navigateur.
- **Réponses 404** : Pages ajoute `Cache-Control: no-store`.
- **`Content-Type`** : Pages ajoute `charset=utf-8` aux types texte et nomme le JavaScript `application/javascript`
  (IONOS : `text/javascript`). Équivalent pour les navigateurs.
- **`/.htaccess`** : 403 chez IONOS, 404 sur Pages (`deploy-pages.yml` le retire du build).
- Pendant le Y, IONOS sert `/_headers`, `/_redirects` et `/404.html` en fichiers ordinaires : sans gravité, rien de
  sensible n'y figure, et il ne faut jamais rien y mettre de sensible.

Sur le **domaine** (servi par Pages à travers la zone `yann-disanto.com`), un écart de plus avec l'adresse `pages.dev`,
mesuré au passage du staging le 2026-12-17 :

- **Fichiers statiques que Pages sert en `max-age=0`** (`theme-*.css`, favicons) : la zone les envoie en
  `public, max-age=14400, must-revalidate` (réglage « Browser Cache TTL » de la zone, 4 h par défaut, commun à
  `ultrastar`, `lotw` et l'apex : ne pas le changer pour ce site). Sans conséquence : les thèmes sont chargés avec
  `?v=<version>`, donc une nouvelle version change leur URL ; `index.html`, les routes et les JSON restent
  `no-cache, must-revalidate`, hors du cache de la zone (`cf-cache-status: DYNAMIC`) ; les bundles gardent leur cache
  d'un an. `compare-sites.sh` entre le domaine et `pages.dev` signale donc 7 écarts de `Cache-Control` (4 thèmes,
  3 favicons), et seulement ceux-là.

## Outils de vérification

- `bash .github/scripts/compare-sites.sh <référence> <candidat>` : compare deux sites URL par URL (statut, SHA-256 du
  contenu, en-têtes du `.htaccess`), routes, données, bundles, thèmes, fichiers absents, URL inconnue et `noindex`.
  Sert pour le staging à tout moment (il ne sert une release qu'après sa publication) et pour la production.
- `bash .github/scripts/check-production.sh <url>` : le contrôle quotidien (dernière release, données du tag, bundles,
  HTTP → HTTPS, certificat). Fonctionne sur une adresse `pages.dev` (vérifié : redirection 301 et certificat).
- `deploy-pages.yml` vérifie lui-même, après chaque déploiement, l'adresse de production du projet : version du
  build, routes en 200, bundle absent en 404, en-têtes, `noindex`, absence d'`Access-Control-Allow-Origin`.

À lancer depuis la racine du dépôt, `gh` connecté. Depuis le poste, les requêtes passent par WARP : en cas de doute sur
un cache DNS local, forcer l'adresse avec `curl --resolve <hôte>:443:<IP>`.

## Calendrier

Ce changement entre dans la `2.6.0`, en recette par l'équipe diététique. Il ne change rien à l'application : trois
fichiers statiques de plus dans le build, que Apache sert comme des fichiers ordinaires.

| Étape | État |
|---|---|
| 1 à 4 : projets, réglages, fusion (#200, #201), validation du staging sur `pages.dev` | **faites** le 2026-12-17 |
| 6 : bascule du staging | **faite** le 2026-12-17, avant l'étape 5 (voir ci-dessous) |
| 5 : publication de la `2.6.0`, validation de la production sur `pages.dev` | à la fin de la recette |
| 7 : bascule de la production | après l'étape 5 |

Le staging a basculé pendant la recette, sur décision de Yann : la règle « aucun changement DNS avant la `2.6.0` »
protégeait la production et la recette. Le staging n'est pas le service hospitalier, et basculer tôt fait tourner la
recette de la `2.6.0` sur Pages, c'est-à-dire sur l'hôte de la future production, avec IONOS en retour arrière.

**La production ne bascule pas tant que la `2.6.0` n'est pas déployée sur IONOS, que `check-production.sh` ne passe
pas sur `https://recos-diet.yann-disanto.com` et que la production `pages.dev` n'est pas validée (étape 5).**

## Préalable : le déploiement IONOS

Le déploiement IONOS fonctionne. L'échec de la `2.5.0` (2026-12-11) venait de l'ancien `deploy.yml`, qui cherchait le
dossier `SFTP_DEST` (`/recos-diet`) alors que l'utilisateur SFTP de production est désormais confiné à la racine du site
(`mirror: Access failed: No such file (/recos-diet)` dans « Back up the deployed site »). Corrigé sur `master` le
2026-12-13 (`67b4951`) ; le staging se déploie depuis sans erreur. La `2.6.0` sera le premier déploiement de production
avec le `deploy.yml` corrigé : surveiller son job « Production ». Une relance des jobs du run de la `2.5.0` échouerait de
nouveau (un run rejoue les workflows de son propre commit). La variable d'environnement `SFTP_DEST` ne sert plus :
elle a été supprimée des environnements.

## Étape 1 — Créer les deux projets Pages (Yann)

Le tableau de bord ne crée plus de projet Pages (« Create application » crée un Worker) et wrangler bascule vers
Workers quand il détecte un agent : dans une **fenêtre PowerShell ordinaire** (pas le terminal de Claude), avec le
**compte Cloudflare personnel** (vérifier l'e-mail sur la page d'autorisation, le poste a aussi un compte
professionnel via WARP) :

```powershell
$env:CLOUDFLARE_ACCOUNT_ID = "<id du compte personnel>"
npx --yes wrangler@4.175.0 login
npx --yes wrangler@4.175.0 pages project create recos-diet-staging --production-branch=master --force
npx --yes wrangler@4.175.0 pages project create recos-diet --production-branch=master --force
npx --yes wrangler@4.175.0 logout
```

Relever l'adresse `pages.dev` attribuée à chaque projet : les noms sont uniques au monde, Cloudflare ajoute un suffixe
si le nom est pris (`ultrastar-ag7`, `lotw-aop`). Les noms de projet, eux, restent `recos-diet-staging` et `recos-diet`
(ceux de `release.yml`).

*Fait le 2026-12-17, sans suffixe : `https://recos-diet-staging.pages.dev` et `https://recos-diet.pages.dev`.*

## Étape 2 — Jeton et réglages des environnements GitHub (Yann)

1. Créer un jeton Cloudflare dédié à ce dépôt : *Account policy* › Developer Platform › **Cloudflare Pages** › Edit
   (pas « Account Custom Pages »), compte personnel seulement. Il vaut pour tous les projets Pages du compte.
2. Dans GitHub › Settings › Environments, **uniquement en secrets d'environnement**, jamais en secrets de dépôt, sur
   `staging` **et** `production` :
   - secret `CLOUDFLARE_API_TOKEN` ;
   - secret `CLOUDFLARE_ACCOUNT_ID` ;
   - variable `PAGES_URL` : l'adresse `pages.dev` du projet de l'environnement (`https://recos-diet-staging….pages.dev`
     pour `staging`, `https://recos-diet….pages.dev` pour `production`).
3. Les deux environnements n'acceptent déjà que `master` : rien à changer.

Sans ces réglages, les jobs Pages échouent dès leur première étape (sans toucher à IONOS) : faire l'étape 2 avant de
fusionner.

## Étape 3 — Fusionner la pull request

Avant de fusionner, vérifier la syntaxe des workflows (`actionlint`) : la CI d'une pull request ne lit pas
`release.yml`, et un `release.yml` invalide n'enverrait plus aucun run sur `master`, staging IONOS et publication de la
`2.6.0` compris.

La PR passe de brouillon à prête, ses checks passent, puis elle est fusionnée en squash. Son titre en `fix(hosting):`
l'inscrit au changelog de la `2.6.0`, dont la PR de release est déjà ouverte. Le push de fusion déploie le staging sur
IONOS **et** sur Pages (version `2.6.0-rc.<n>+<commit>`). Prévenir l'équipe en recette : le staging propose de
recharger la page, comme à chaque commit, sans aucun changement clinique.

## Étape 4 — Valider le staging sur `pages.dev`

```bash
bash .github/scripts/compare-sites.sh https://recos-diet-staging.yann-disanto.com <PAGES_URL du staging>
```

Attendu : « Les deux sites servent la même chose » (même build des deux côtés). Puis, dans un navigateur, sur
l'adresse `pages.dev` : l'accueil, chaque page du menu, un rechargement sur une route (`/products`), une URL inconnue
(retour à l'accueil), « Nouveau patient » et un calcul de débits. Vérifier `noindex` :

```bash
curl -sI <PAGES_URL du staging>/ | grep -i x-robots-tag
```

Chaque commit fusionné pendant la recette redéploie les deux staging : refaire la comparaison de temps en temps.

*Fait le 2026-12-17 (`2.6.0-rc.27`) : « Les deux sites servent la même chose », thèmes compris, et passage dans le
navigateur sans anomalie. Depuis la bascule du staging (étape 6), `recos-diet-staging.yann-disanto.com` est servi par
Pages : cette commande compare alors Pages à lui-même à travers la zone (voir l'étape 6), et le staging IONOS n'a plus
de nom pour être comparé.*

## Étape 5 — Publier la `2.6.0` et valider la production sur `pages.dev`

Une fois la recette validée, fusionner la PR de release `2.6.0` (approuver d'abord les runs de son dernier commit). Le
run déploie la `2.6.0` sur IONOS (sauvegarde comprise) et sur Pages, dans les deux environnements ; un échec côté Pages
ne bloque pas la production IONOS. Puis :

```bash
bash .github/scripts/check-production.sh https://recos-diet.yann-disanto.com
bash .github/scripts/check-production.sh <PAGES_URL de la production>
bash .github/scripts/compare-sites.sh https://recos-diet.yann-disanto.com <PAGES_URL de la production>
```

Les trois doivent passer. Même passage dans le navigateur qu'à l'étape 4.

## Étape 6 — Basculer le staging

*Faite le 2026-12-17 vers 17 h 30 UTC, avant l'étape 5 (voir « Calendrier »), en prévenant l'équipe en recette.
Cloudflare a remplacé l'A `217.160.0.196` et l'AAAA `2001:8d8:100f:f000::2f5`, rien d'autre ; « Active » en quelques
minutes ; toutes les vérifications ci-dessous passées.*

Dans Cloudflare › Workers & Pages › `recos-diet-staging` › Custom domains › *Set up a custom domain* :
`recos-diet-staging.yann-disanto.com`. Cloudflare remplace **exactement** l'A et l'AAAA de `recos-diet-staging` par
un CNAME « Proxied » vers l'adresse `pages.dev` ; vérifier dans DNS › Records que rien d'autre n'a bougé
(`recos-diet`, `home`, `lotw`, `ultrastar`). Attendre le statut « Active ».

Vérifier :

```bash
nslookup recos-diet-staging.yann-disanto.com braelyn.ns.cloudflare.com
curl -sI https://recos-diet-staging.yann-disanto.com/ | grep -iE '^(server|x-robots-tag|strict-transport)'
```

Attendu : des IP Cloudflare, `Server: cloudflare`, HSTS, **pas** de `X-Robots-Tag`, et `http://` en 301 vers
`https://`. Puis :

```bash
bash .github/scripts/compare-sites.sh <PAGES_URL du staging> https://recos-diet-staging.yann-disanto.com
```

Même déploiement des deux côtés : statuts et contenus identiques, `noindex` sur `pages.dev` seulement, et exactement
les 7 écarts de `Cache-Control` que pose la zone (thèmes et favicons, voir « Écarts connus ») ; tout autre écart est à
comprendre avant d'aller plus loin. Enfin, un passage dans le navigateur. Laisser le staging tourner ainsi au moins
quelques jours avant la production.

## Étape 7 — Basculer la production

**Quand** : le service de réanimation fonctionne jour et nuit ; choisir le créneau le moins chargé d'après les
statistiques WebStat d'IONOS, en semaine, en étant disponible pour un retour arrière pendant l'heure qui suit. Le Y
rend la bascule sans coupure en principe (les deux hôtes servent la même release, un visiteur au cache DNS en retard
voit encore IONOS) ; le seul risque est la minute où le domaine devient actif dans Pages.

Même geste qu'à l'étape 6, sur le projet `recos-diet` et `recos-diet.yann-disanto.com`. Vérifier :

```bash
nslookup recos-diet.yann-disanto.com braelyn.ns.cloudflare.com
curl -sI https://recos-diet.yann-disanto.com/ | grep -iE '^(server|x-robots-tag|strict-transport)'
bash .github/scripts/check-production.sh
bash .github/scripts/compare-sites.sh <PAGES_URL de la production> https://recos-diet.yann-disanto.com
gh workflow run production-check.yml
```

Attendu : IP Cloudflare, `Server: cloudflare`, pas de `noindex`, contrôles verts, et la comparaison limitée aux
7 écarts de `Cache-Control` de la zone, comme pour le staging. Ouvrir le site dans un navigateur
(rechargement forcé) et faire un calcul complet. Le contrôle quotidien (`production-check.yml`) suit ensuite le
domaine sans changement.

## Retour arrière (staging ou production)

Effet en 5 minutes environ, valable tant que le Y garde IONOS à jour et que son certificat est valide (2027-03-20).
Pour `<nom>` = `recos-diet-staging` ou `recos-diet` :

1. Cloudflare › DNS de `yann-disanto.com` › supprimer le CNAME `<nom>` ;
2. recréer, en **« DNS only »**, TTL **5 min** (valeurs du 2026-12-17, à recouper avec celles d'`ultrastar` et de
   `lotw` dans la zone) :
   - A `<nom>` `217.160.0.196`
   - AAAA `<nom>` `2001:8d8:100f:f000::2f5`
3. facultatif : retirer le domaine dans Pages › Custom domains ;
4. vérifier `nslookup <nom>.yann-disanto.com braelyn.ns.cloudflare.com`, puis `Server: Apache` sur
   `curl -sI https://<nom>.yann-disanto.com/`, puis `check-production.sh` (production).

Un mauvais déploiement sur Pages, sans changer d'hôte : Workers & Pages › projet › Deployments › déploiement précédent
› *Rollback to this deployment* (Pages garde tous les déploiements).

## HSTS : à relever après la `2.6.0` (décision de Yann)

Les deux hôtes envoient `Strict-Transport-Security: max-age=86400` (un jour), valeur courte posée tant que la
redirection HTTP → HTTPS se rodait. **À décider par Yann**, une fois la `2.6.0` en production et la bascule faite :
passer à `max-age=31536000` (un an) dans `.htaccess` **et** `_headers`, dans le même commit (`hosting.spec.ts` le
vérifie), en `fix(hosting):` pour qu'une release le livre. Conséquence : pendant un an, un navigateur qui a vu le site
refuse tout accès en HTTP, sans retour possible ; c'est sans risque ici, les deux hôtes servant HTTPS (Cloudflare
renouvelle son certificat, celui d'IONOS vaut jusqu'au 2027-03-20, après la fin du Y). Ne pas ajouter
`includeSubDomains` ni `preload` sans étudier les autres sous-domaines (`home` notamment).

## Fin du Y (au plus tard le 2027-03-20)

Une fois les deux domaines servis par Pages et l'hébergement IONOS résilié :

1. retirer de `release.yml` les jobs `deploy-staging` et `deploy-production`, et faire dépendre la production Pages de
   la release seule ; supprimer `deploy.yml` ;
2. retirer `.htaccess` (fichier et entrée `assets` d'`angular.json`) ; `hosting.spec.ts` compare alors `_headers` aux
   valeurs attendues plutôt qu'au `.htaccess` ; retirer l'étape qui le supprime dans `deploy-pages.yml` ;
3. supprimer les secrets `SFTP_*` et la variable `SFTP_KNOWN_HOSTS` des environnements ;
4. mettre à jour `CLAUDE.md` et ce document.
