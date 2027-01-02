# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Recos Diet is a French-language web app presenting nutritional recommendations for adult ICU patients on
artificial nutrition (enteral/parenteral), built with the dietetics team of CHU de Toulouse. All UI text, enum
values and JSON data are in French.

## Workspace layout

Angular 22 workspace with two projects declared in `angular.json`:

- `projects/domain` — the domain, imported as `@recos-diet/domain`. Pure TypeScript domain model with no Angular
  dependency. All clinical computation lives here. It is a `library` project with `test` and `lint` targets only:
  no build target, nothing is packaged. Its `test` target compiles the specs with the options of
  `web:build:development` (`buildTarget`), since the `unit-test` builder requires a build target.
- `projects/web` — the Angular application (Material, Font Awesome icons). It imports the domain through the
  `@recos-diet/domain` alias, which `tsconfig.json` maps to the sources (`projects/domain/src/public-api.ts`).

Consequence: the web app compiles the domain sources itself. No domain build is needed before `npm start` or the
web tests, and `ng serve` reloads on domain edits. CI builds `web` only.

## Commands

Node 24 (`.nvmrc`, which CI reads through `actions/setup-node`); `engines.node` accepts what Angular 22 supports
(`^22.22.3 || ^24.15.0 || >=26.0.0`), `engines.npm` asks for npm 11.18.0 or later, and `.npmrc` sets `engine-strict`,
so `npm ci` fails with `EBADENGINE` on any other version. npm 11.18.0 is the first that both reads the lock and
applies `allowScripts`: npm 11 (Dependabot's included) leaves out of the lock the optional peer dependencies nothing
asks for, which npm before 11.5.0 reports as `Missing: chokidar@5.0.0 from lock file`; npm before 11.16.0 ignores
`strict-allow-scripts`, and 11.16 and 11.17 reject `fsevents` (optional, macOS only) even where it is not installed.
Node 22 ships npm 10, Node 24 before 24.20 and Node 26 before 26.6 an older npm 11: `npm install -g npm@11` first.

Dependency install scripts: `package.json#allowScripts` names the only dependencies allowed to run one (`esbuild`,
`lmdb`, `msgpackr-extract`, `@parcel/watcher`, by name, so any version), and `.npmrc` sets `strict-allow-scripts`.
An install fails with `ESTRICTALLOWSCRIPTS`, before any script runs, as soon as another dependency brings an install
script. Review that script, then `npm install-scripts approve --no-allow-scripts-pin <pkg>` (or `deny`);
`npm install-scripts ls` lists the pending ones.

```bash
npm start                       # ng serve (web, development config), also watches the domain sources
npm run build                   # generate:version (prebuild), then ng build web (production)
npm test                        # ng test domain --no-watch && ng test web --no-watch
npm run test:domain             # domain tests in watch mode, with coverage
npm run test:data               # the specs of the clinical JSON assets only (schemas, cross-checks, expected results)
npm run lint                    # ng lint: every project (domain, then web)
npm run lint:domain
npm run lint:web
npm run generate:version        # writes projects/web/src/version.json (gitignored) from package.json version
npm run bundle:compare -- <ref>  # initial bundle of the checkout vs <ref> (bundle-budget skill)
```

`ng build` targets a single project: always name it (`ng build web`), there is no default project.

Tests run on Vitest through the `@angular/build:unit-test` builder, in jsdom (no browser). `angular.json` sets the
builder, and the `vitest-base.config.mts` of each project the rest: spies restored after each test as with Jasmine
(`restoreMocks`), and the report paths. The builder initializes TestBed itself, there is no `test.ts`. Specs use the
Vitest globals (`describe`, `it`, `expect`, `vi`, typed by `vitest/globals`). Reports go to `reports/<project>/`
(gitignored): JUnit with `--reporters=junit`, Cobertura with `--coverage` (templates excluded, as with Karma). A spec
reads a JSON asset through an import (`import themeAsset from '../../assets/theme.json'`), not a `fetch`: nothing
serves the assets. There is no zone.js, hence no `fakeAsync` / `waitForAsync`: timers go through
`vi.useFakeTimers()`, requests through `HttpTestingController`, and a component spec waits with
`fixture.whenStable()`. The builder refuses `vi.mock` of a relative import: replace a dependency through TestBed.

Run one project, or one spec file:

```bash
npx ng test domain --no-watch
npx ng test domain --no-watch --include='**/patient.spec.ts'
```

`describe.only` / `it.only` focus within a file, and `--filter=<regex>` runs the tests whose name matches.

`eslint.config.js` (flat config, shared by both projects) also enforces the `.ts` code style through `@stylistic`:
single quotes (`quote_type` of `.editorconfig`) and `{X}` without inner spaces. `npx ng lint <project> --fix`
restores it, for example after an `ng update` migration that rewrote code as `{ X }`.

The production build enforces an `initial` bundle budget in `angular.json` (warning 1mb, error 1.5mb) and CI runs
it, so exceeding the error fails the pipeline. `@angular/build` counts 1 kB as 1,000 bytes: the warning falls at
1,000,000 bytes, and the sizes the build prints use the same unit. A warning means the bundle drifted: find out why
with the `bundle-budget` skill before raising the threshold. Loading on demand (`loadComponent`, `@defer`, `import()`)
saves little here, the pages sharing Material with the home page, and breaks long-lived tabs: the deploy deletes the
chunks of the previous build, so a tab left open for days on the ward can no longer load them. The
`anyComponentStyle` budget (2 kB warning, 4 kB error) applies to the compiled styles of each component, emulated
attributes included: split a component rather than raise it.

The web app builds with `@angular/build` (esbuild, Vite dev server); `outputPath.browser` is `""` so the build
lands directly in `dist/web`, which the deploy uploads as is (with `.htaccess`, `version.json`, and the `_headers`,
`_redirects` and `404.html` of Cloudflare Pages at its root).

## Domain architecture (projects/domain/src)

The domain is **event-driven**. `Domain` (`domain.ts`) is the composition root: it constructs every sub-domain
with a shared `DomainEventBus` and the repository/read interfaces it needs. Sub-domains never reference each
other directly; they communicate exclusively via events.

- `DomainEventBus` (`domain.events.ts`) is a minimal `publish` / `subscribe(eventType, consumer)` interface.
  Events are plain classes, and subscribers subscribe with the class itself (`subscribe(FooEvent, evt => ...)`,
  the bus filters with `instanceof`). Never identify an event by its class name (`FooEvent.name`): the production
  build minifies class names and they collide (every event class was named `t`, which left staging blank while
  `npm start`, not minified, worked). Each sub-domain has a sibling `*.events.ts` file.
  `InMemoryDomainEventBus` (`in-memory-domain-event-bus.ts`) is its only implementation, used by the app and by the
  specs: synchronous delivery in subscription order, and a subscription removed during a `publish` no longer
  receives that event. A consumer that throws does not stop the delivery (#49): the bus logs the event and the error
  with `console.error`, calls its optional `onConsumerError` handler, and the next consumers still receive the event.
  The web app passes a handler that opens a snackbar asking to reload the page (`DomainErrorService`). The sub-domains
  keep mutating their state before they publish: a failing consumer leaves the publisher's state up to date.
- The standard sub-domain shape: subscribe to input events in the constructor, keep private state, recompute,
  publish an `...UpdatedEvent`. Expose a getter so the UI can read the current value at startup before any event
  fires.
- Data access is declared as `...Read` / `...Repository` interfaces in the domain and implemented in the web
  project's `infra/` layer. The domain never loads data itself.
- The reactive chain that drives most of the app:
  `Patient.updateSize` → `PatientInfoUpdatedEvent` → `Pathologies` (auto-adds `OBESITE` at BMI ≥ 30 and removes
  anorexia) → `SelectedPathologiesEvent` → `Products` (filters available products by nutrition type /
  anorexia / EER compatibility and re-selects if needed) → `SelectedProductNutritionInfoEvent` →
  `DailyTargetFlows` → `DailyTargetFlowsUpdatedEvent`. `Micronutriments` and `Warnings` also listen to the
  pathology and nutrition-type events.
- `DailyTargetFlows` computes the target flows by phase (section 4 of `docs/regles-recommandations.md`): every phase
  offered to the patient (anorexia keeps phase 1 only), with the phase chosen by the physician and the special case
  of phase 3, both held by the domain. `NonNutritionalIntakes` holds the non-nutritional intakes entered (propofol,
  glucosé, CVVH citrate) and publishes their energy in `NonNutritionalIntakesUpdatedEvent`, which `DailyTargetFlows`
  adds to the real energy of each step, never to its flow.
- The patient opens without height nor weight (rule P-2): `Patient` publishes `PatientInfoUpdatedEvent` only once both
  are known, so at opening no BMI, no obesity and no target flow exist yet (`getPhases()` is empty). A sub-domain that
  derives something from the patient starts without it.
- `Patient.newPatient()` (the « Nouveau patient » button, rule P-6) publishes `NewPatientEvent`: Patient, Pathologies,
  Nutrition, Products, DailyTargetFlows and NonNutritionalIntakes each return to their opening state, in any order, and
  publish their usual events for the views. No `PatientInfoUpdatedEvent` follows: the sub-domains that hold the patient
  (or its BMI, its adjusted weight) forget it on `NewPatientEvent`. A sub-domain that holds a new user input subscribes
  to it too.
- Anything the web app needs must be exported from `public-api.ts`; that file is what the `@recos-diet/domain`
  alias resolves to.

### Domain tests

Domain specs are plain unit tests, no `TestBed`. `shared.spec.ts` provides `EventsCaptor` (records events of one
type; `expectEventsCount`, `mapSingleEvent`, `close()`); it holds no test, so `exclude` (`angular.json`) keeps Vitest
from rejecting it, and the specs that import it still compile it. Typical spec: build the class with a new
`InMemoryDomainEventBus`, publish input events or call methods, assert on the captured output events.
`warnings.spec.ts` shows the table-driven `params.forEach(param => it(...))` style used for rule matrices. Classes
that hold subscriptions (`Warnings`, `Micronutriments`) expose `close()`; call it in `afterEach`.

## Web architecture (projects/web/src)

- **Bootstrap**: standalone app, no NgModule. `main.ts` calls `bootstrapApplication(AppComponent, appConfig)`;
  `app/app.config.ts` holds the root providers (`provideZonelessChangeDetection()`, `provideRouter` with
  `app/app.routes.ts`, HttpClient) and runs `DomainLoaderService.load()` through `provideAppInitializer`. It
  fetches every JSON asset through `JsonAssetLoaderService` (cache-busted `GET /assets/<name>.json`), wraps each in
  a `Memory*Repository` from `infra/`, creates the bus (`InMemoryDomainEventBus` of the domain) and builds the
  `Domain`. Nothing renders until this resolves.
- **Components** are standalone and list what their template uses in `imports`; dependencies come from `inject()`,
  not constructor parameters (both enforced by lint). They use the default `OnPush` change detection, and the app is
  zoneless (no zone.js, no `polyfills`): anything the template shows must come from an `async` pipe, a signal, an
  input or one of the template's own events. A value assigned in a `subscribe()`, `setTimeout` or DOM listener
  callback only shows up when something else refreshes the view (see `toSignal` in `AppComponent.currentRoute`).
  `AppUpdater` opens a non-blocking snackbar without replacing a domain error. Only its action reloads the page.
  `ThemeService` swaps the theme `<link>`.
- **Icons**: `<app-icon [icon]="faBars" aria-hidden="true">` (`app/icon/icon.component.ts`) draws an icon definition
  of `@fortawesome/free-solid-svg-icons` (its path, CC BY 4.0, credited in the `3rdpartylicenses.txt` of the build)
  with the base style of Font Awesome 7. Do not bring back `@fortawesome/angular-fontawesome`: its runtime,
  `fontawesome-svg-core`, weighed about 100 kB of the initial bundle.
- **`DomainService`** (`app/domain.service.ts`) exposes the built `Domain` and its sub-domains to Angular.
- **Feature services** (`app/<feature>/<feature>.service.ts`) are the domain→RxJS bridge: seed a
  `BehaviorSubject` from the domain getter, then subscribe to the matching `...UpdatedEvent` on
  `domainService.EventBus()` and `next()` the payload. Components consume the `x$` observables for reads and
  call domain methods directly (e.g. `patient.updateSize(...)`) for writes. Follow this pattern for new features.
- **Import rule**: web code imports domain types from `@recos-diet/domain`, never from `projects/domain/src`
  through a relative path.
- `infra/utils.ts` `Verbose` logging is on when the hostname contains `localhost` or `staging`.
- **Material theme**: `src/theme.scss` (M2 API, deep-purple/amber like the former `deeppurple-amber` prebuilt
  theme) only includes the `*-theme` mixins of the components in use. Using a new Material component means adding
  its mixin there, otherwise it renders without theme colors. It also styles the side menu (`.mat-mdc-nav-list`):
  token overrides through `mat.list-overrides`, which fail the build if Material renames a token, rather than
  hand-written `--mat-*` variables or legacy classes that stop applying silently.
- **Seasonal themes** (Christmas, Halloween, April Fools, summer) only add decorations, they do not touch the Material theme.
  `assets/theme.json` picks one: `"auto"` (the season of the day, `MM-DD` bounds included, a season may span the new
  year), `"none"`, or a theme name to force. `ThemeService.start()`, run by an app initializer, appends
  `<link href="theme-<name>.css?v=<version>">`, then reads `theme.json` again every `themeCheckDelay` (`environment`)
  and when the tab becomes visible again: the site stays open for days on the ward computers, so it swaps or removes
  the `<link>` without any reload, and keeps the current theme when `theme.json` cannot be read. In dev, `ng serve`
  reloads the page on any asset edit: test with `--live-reload=false`. Each theme is a style bundle with `"inject": false` in `angular.json`:
  built from `src/themes/<name>/<name>.scss` as an unhashed `theme-<name>.css`, outside the initial budget. It places
  its SVGs through the mixins of `src/themes/_decorations.scss`, only in empty areas (under the side menu, under the
  disclaimer, the header padding of the outermost cards and expansion panels). Adding a theme: its folder, its
  `angular.json` entry and its name in `themes` (`theme.service.ts`).

## Clinical data is JSON, not code

All recommendations live in `projects/web/src/assets/*.json`: `products.json`, `recos-enterale.json`,
`recos-parenterale.json`, `recos-exclusions.json`, `warnings.json`, `target-flow-phases.json`,
`non-nutritional-intakes.json`, `bibliography.json`, `clinical-data-info.json`, `survey.json`. Most
`fix:`/`chore:` commits in history are edits to these files. Their shapes are the `Json*` / `*Entity` interfaces
in the corresponding `infra/memory-*.repository.ts`.

The specs of the web project check them, so a hand-editing error fails the required `Build and test` check rather than
reaching production silently (section 7 of `docs/regles-recommandations.md`, #53): `clinical-data.spec.ts` validates
each clinical asset against its ajv schema (`infra/clinical-data.schemas.ts`, imported by the specs only: ajv stays out
of the bundle and the app never validates at startup) and cross-checks the files (pathologies, products, bibliography
references, units); `domain-loader.service.spec.ts` builds the domain from the real assets through
`HttpTestingController`; the `*-data.spec.ts` pin the expected clinical results. `npm run test:data` runs them alone.
A new key or unit in a JSON file goes into its schema in the same change.

The domain enums are **serialized display strings** and are used verbatim as keys in the JSON
(`Pathology.DENUTRITION_SRI = 'Dénutrition-SRI'`, `NutritionType.PARENTERALE = 'Parentérale'`). Renaming an enum
value silently breaks data matching (the schemas now reject it); change both sides together.

`docs/regles-recommandations.md` is the reference for the rules (patient, pathologies, products, target flows,
warnings, micronutriments), each with its status (validated, to apply, to validate, pending): a gap between it and
the domain or the JSON is a bug. A rule change is validated by the dietetics team first, then lands in that file in
the same pull request as the data, code and tests that apply it. Its expected micronutriment results are the cases
the non-regression tests check.

The « À propos » page shows the date of the last validation of the recommendations by the dietetics team,
`lastValidationDate` of `clinical-data-info.json` (`ClinicalDataInfoService`, #80). It is the date of the last row
of section 9 of `docs/regles-recommandations.md` (« Historique des validations ») that changes what the application
recommends; the criterion is written under that table. A pull request that adds such a row updates
`lastValidationDate` too. No test compares them: sorting the rows would mean reading their text.

## Versioning, release and deploy

The repository is https://github.com/recos-diet/recos-diet (moved from GitLab on 2026-10-14). CI runs on GitHub
Actions (`.github/workflows/`):

- `verify.yml`: lint, build (initial budget included), domain and web tests (Vitest, jsdom), and `npm audit
  --omit=dev --audit-level=high`, blocking on ready pull requests only. Runs on pull requests; `release.yml` calls it.
  The Lint job lints each project in its own step: GitHub shows at most 10 warning annotations per step.
  `maxWarnings: 0` (`angular.json`, both projects) makes a warning fail `ng lint` like an error, so `npm run lint`
  locally and the required `Lint` check reject it.
  It sends both Cobertura reports to Coveralls in one build (`coverallsapp/github-action`, authenticated by the
  `GITHUB_TOKEN`, `fail-on-error: false`), which comments the coverage on the pull request; the `master` builds are
  the base of the comparison. `release.yml` only grants `contents: read` and a called workflow cannot ask for more:
  anything in `verify.yml` that needs `pull-requests: write` or `checks: write` must also be granted by `release.yml`.
- `release.yml`: on every push to `master`, `googleapis/release-please-action` opens or updates the release pull
  request, then the run verifies and deploys to staging. Merging the release pull request is the approval: its push
  makes release-please publish the release, and the same run deploys its build to production (backed up first). Only
  a release reaches production. *Run workflow* (`workflow_dispatch`) starts a run on the current `master` without
  deploying production; to deploy a release again, re-run the jobs of its run.
- Build version: the `release-please` job of `release.yml` computes it and `verify.yml` receives it as its `version`
  input, set with `npm pkg set` (`npm version` drops the `+` build metadata) before building. `2.4.0-rc.12+a1b2c3d`:
  the version of the open release pull request (label `autorelease: pending`), the commits since the last release tag
  and the commit. `2.3.1+a1b2c3d` when no release is due, `2.4.0` on the push that publishes it: that build goes to
  staging, then to production. Pull requests build the `package.json` version.
- `master` is protected by the `default branch` ruleset: pull request required, `Lint` and `Build and test` required.
  The release pull request is created with the `GITHUB_TOKEN`: GitHub creates its `pull_request` runs (Verify, Lint
  review) awaiting approval (`action_required`), again after each update by release-please. Approve the runs of its
  last commit (*Approve workflows to run*), then merge once the checks pass; bypassing the ruleset is the fallback.
  The release-please README says no workflow runs on such pull requests: no longer true. Release-please needs the
  repository setting *Allow GitHub Actions to create and approve pull requests* (Settings → Actions → General).
- `deploy.yml` (reusable): lftp mirror of the build over SFTP. The `staging` and `production` environments hold the
  `SFTP_HOST`/`SFTP_USERNAME`/`SFTP_PASSWORD` secrets and only accept deployments from `master`. Each SFTP user is
  confined to the root of its site and cannot reach the other one: the mirror targets the directory it lands in (`.`)
  and deletes there whatever the build no longer has. Production is backed up as a run artifact (30 days) before each
  deploy. `.htaccess` in the build output provides the SPA rewrite. A re-run uses the workflows of the run's own
  commit: the `2.5.0` run, from before the SFTP users were confined, still looks for the old `recos-diet` folder.
- Deployment in Y while the site moves from the IONOS hosting to Cloudflare Pages (`docs/migration-cloudflare-pages.md`,
  runbook of the switch, rollback and end of the Y): `release.yml` also sends the same build to two Pages projects,
  `recos-diet-staging` and `recos-diet` (production branch `master`), through `deploy-pages.yml` (`wrangler pages
  deploy`, then a check of the production address), in a chain of its own: a failure on one host never blocks the other.
  Its settings live on the `staging` and `production` environments only: secrets `CLOUDFLARE_API_TOKEN`,
  `CLOUDFLARE_ACCOUNT_ID`, variable `PAGES_URL`. `_headers`, `_redirects` and `404.html` (`projects/web/src`, Pages only,
  served as plain files by IONOS) reproduce `.htaccess`: each route of `app.routes.ts` is rewritten to the application,
  any other url gets `404.html` (404, then the home page), so a missing bundle answers 404. Keep them aligned with
  `.htaccess` in the same commit, a new route included: `hosting.spec.ts` compares them. `compare-sites.sh <reference>
  <candidate>` compares two sites file by file (status, content, headers), for the staging at any time.
  The Y ends with the IONOS hosting, by 2027-03-20 (expiry of its certificate).
- `production-check.yml`: every day at 05:17 UTC (`schedule`) and on *Run workflow*, runs
  `.github/scripts/check-production.sh` against production: `/version.json` announces the latest GitHub release, every
  file of `projects/web/src/assets/` in its tag (listed from the tag, not by hand) is served under `/assets/` with the
  same SHA-256, the scripts and stylesheets of `index.html` answer, `http://` redirects with a 301 to `https://`, and
  the certificate expires in more than 14 days. No secret, no environment: the site is public and the `GITHUB_TOKEN`
  reads the release. A failure keeps the issue *Production : le contrôle quotidien échoue* open: the first failed run
  opens it, each next one comments it, the first run that passes again closes it. Only the `report` job has
  `issues: write`. Run it by hand after a deploy (`gh workflow run production-check.yml`) to close that issue at once.
  The script runs locally too (`bash .github/scripts/check-production.sh [<url>]`, with `gh` signed in). GitHub only
  runs a schedule from the default branch, and disables it after 60 days without activity on a public repository:
  *Enable workflow* on its Actions page restores it. It does not cover the JavaScript bundles,
  which have no reference outside the 7-day build artifact.
- `lint-review.yml`: on pull requests only, `reviewdog/action-eslint` runs `eslint` (not `ng lint`) on
  `projects/*/src` and posts its findings on the lines the pull request adds or changes as review comments. Never
  blocking, the Lint job of `verify.yml` stays the gate. It is a separate workflow because it needs
  `pull-requests: write`, and `release.yml` calls `verify.yml` with `contents: read` only: a called workflow cannot
  ask for more than its caller grants. Every finding, untouched lines included, stays in the annotations of the Lint
  job (problem matchers of `actions/setup-node`). Skipped on the pull requests of Dependabot.
- Dependabot: alerts, malware alerts and security updates are on (Settings → Advanced Security), and
  `.github/dependabot.yml` adds monthly version updates for npm and for the GitHub Actions (it updates the SHA pins
  and their `# vX.Y.Z` comment), after a 7-day cooldown. The npm minor and patch updates come grouped: first one pull
  request for all the `@angular/*` packages, production and development alike (`@angular/compiler-cli` requires the
  exact version of `@angular/compiler`: split by dependency type, they failed `npm ci` with `ERESOLVE`), then one for
  the other production dependencies and one for the other development ones. The order of the groups does not decide
  where a dependency goes: Dependabot picks the group it deems the most specific, and the `dependency-type` groups beat
  the `angular` one, so both exclude `@angular/*` (`exclude-patterns`). The majors come one by one. Security updates
  come one per alert, without cooldown. Commit prefixes: `chore(deps):` for a production dependency,
  `chore(deps-dev):` for a development one, `ci(deps):` for the actions; none of them releases anything, a version
  bump is not a fix. Merge them in squash: the pull request title becomes the commit. When an update fixes a bug or a
  vulnerability of a production dependency (security updates included), rename its pull request to `fix(deps): …`
  before merging, so that a release ships it to production; otherwise it waits for the next release. The majors of
  `@angular/*` and `angular-eslint`, and the minors of `typescript` (pinned by Angular's peer dependency), are
  ignored: they go through `ng update`. The majors of `@types/node` follow `.nvmrc`. Its pull
  requests carry the default `dependencies` and `javascript` labels: `labels: []` did not remove them.
- A commit message containing a skip marker such as `[skip ci]`, even quoted in its body, cancels the push and pull
  request workflows of that commit.

Releases and versions:

- **Conventional commits are required**: `feat:` / `fix:` / `perf:` (optionally scoped, e.g. `fix(products): ...`)
  call for a release; the other types (`chore:`, `docs:`, `ci:`, `refactor:`...) are hidden from the changelog and
  release nothing. Data edits are `fix(data):` commits, so they reach production and `AppUpdater` prompts the open
  tabs to reload (the data is only read at startup).
- `.release/release-please-config.json` and `.release/release-please-manifest.json` (current version) configure
  release-please: `node` release type (`package.json`, `package-lock.json`, `CHANGELOG.md`), tags and GitHub
  release names `x.y.z` without `v` like the existing tags, release pull request titled `chore(release): x.y.z`. `bootstrap-sha` (the commit of
  tag `2.3.1`, the last semantic-release release) only serves while no GitHub release exists. Up to 2.3.1 the
  changelog was written by semantic-release, which `.releaserc` configured.
- Version flow: `environment.prod.ts` imports the `package.json` version at build time (only that value ends up
  in the bundle); `version.json` is generated, not tracked, by `generate:version`, which the npm `prebuild` hook
  runs (locally and in CI). In production `AppUpdater` polls `/version.json` and prompts a reload when it differs
  from the running build; the staging version changes with every commit, so every staging deploy prompts too, and
  renews the theme stylesheets (`?v=<version>`). Dev builds report `SNAPSHOT-<timestamp>`.
- Default branch is `master`; feature work happens on `feat/*` branches.

Issues: #1 to #86 were imported from GitLab with their numbers, so `#N` references in the history still match.
Every issue has a type, chosen by asking whether a user (clinician, dietitian) will see a difference: `Feature`
(new or improved behavior they see), `Bug` (wrong behavior of the app, a test, a script or a workflow), `Refactor`
(the app code restructured, same behavior) or `Chore` (no change for users: dependencies, build, lint, CI/CD,
hosting, tests, docs, hardening). The type is the nature of the work, not the commit prefix: an `.htaccess` change is
a `Chore` committed as `fix:` so that a release ships it. Every issue also has three organization fields. `Effort`
and `Gain` (Low/Medium/High) replace GitLab's scoped labels. `Category` is the area of the product the issue changes:
`Clinical data` (content the dietitians validate: the JSON assets, the clinical texts of the pages), `Domain`
(`projects/domain`), `UI`, `Tests`, `Tooling`, `CI/CD` (what runs in GitHub Actions, `deploy.yml` included), `Infra`
(what the server does: `.htaccess`, HTTPS, domains) and `Docs`. A new page is `UI` even when its content is clinical,
editing the clinical text of an existing page is `Clinical data`, and an issue that adds a domain mechanism for a
clinical rule is `Domain`. Cross-cutting concerns are labels, not categories: `security` and `accessibility`. The
repository is public: vulnerabilities go through GitHub's private vulnerability reporting, never a public issue;
`SECURITY.md` tells reporters how, and what counts as one (a wrong clinical recommendation is a public issue).
The `audit-2026-10` label marks the issues of `docs/pistes-amelioration-2026-10-03.md`. Their titles have no prefix:
the piste ID (`SEC-4`...) is in the first column of the table that opens their body, and they cite each other as
`SEC-3 (#65)`.
