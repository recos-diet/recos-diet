---
name: bundle-budget
description: Find out why the initial bundle of the web app grew, and what to cut, by comparing the esbuild metafiles of two commits with `npm run bundle:compare`. Use it whenever the production build warns or fails on the `initial` budget of angular.json, when someone asks how much a change, a dependency or a commit weighs in the bundle, before raising a budget threshold, or when a feature adds a library or a Material component and the margin under the warning matters.
---

# Bundle budget drift

The production build (`npm run build`, CI included) checks the `initial` budget of `angular.json`. The rule of
`CLAUDE.md` holds: a warning means the bundle drifted, so find the cause before touching the threshold. This skill
finds it with numbers, then weighs the ways to win bytes back.

## 1. Measure and compare

Pick a base the bundle was fine at: the last release tag (`git describe --tags --abbrev=0`), `master` when
investigating a branch, or the commit of a known measure. Then run, as a single command:

```bash
npm run bundle:compare -- <base>
```

It builds the current checkout (uncommitted changes included) and the base, in a temporary worktree, then prints the
initial chunks of both, their margin under the warning, and the bytes each package gained or lost in the initial
chunks. A build takes about 45 seconds, and the base needs an `npm ci` of about a minute when its
`package-lock.json` differs.

- `--modules` details by source file: use it once the package that grew is known, to see which of its modules came
  in (`@angular/material/fesm2022/snack-bar.mjs`) or which of the app's files grew.
- `--each` also builds every first-parent commit since the base and prints its total, to tell which merge added what.
  One build per commit: run it in the background when there are more than a few.
- `--top=<n>` shows more rows.

The metafiles stay in `dist/bundle-compare/<commit>.json` (`outputs[...].inputs[...].bytesInOutput`) for a question
the summary does not answer. Sizes are in kB of 1,000 bytes, as the budget counts them. Running
`ng build web --stats-json` by hand leaves the metafile in `dist/web/browser-stats.json`: delete it, since the deploy
uploads `dist/web` as is (the script moves it out).

## 2. Read the result

Look at the largest rows first, and ask whether each one is wanted:

- **A package that should not be in the bundle at all**: a test or validation library imported by app code rather
  than by a spec, a whole icon or utility set imported instead of the few items in use. Moving the import out, or
  importing the item, is the cheapest fix.
- **A new Material or CDK module** (`snack-bar.mjs`, `dialog.mjs`, more of `_overlay-module-chunk.mjs`): a feature
  added a component. Wanted, usually, but it is where the bytes went.
- **The app's own sources** (`projects/web`, `projects/domain`) grow by a few hundred bytes per feature: this is the
  slow drift, not a cause to fix.

Say how much of the difference each cause explains, with the commits from `--each` when attribution matters.

## 3. Weigh the reductions

Measure every option before proposing it: apply it in the working tree, rerun `npm run bundle:compare -- HEAD`, and
report the gain in kB. Rank them from the simplest to the most structural.

- **Remove or replace a dependency** that weighs more than what the app uses of it. Replacing
  `@fortawesome/angular-fontawesome` by `IconComponent` won about 100 kB with the same rendering: check the rendering
  in the browser, not only the build.
- **Load on demand** (`loadComponent` in `app.routes.ts`, `@defer`, `import()`) is rarely worth it here. The pages
  share Material with the home page, so their chunks are small. And the deploy deletes the chunks of the previous
  build, so a tab left open for days on a ward computer fails to load them. Propose it only for a large, rarely used
  part, with a measured gain and an answer to that failure (a reload, or loading the chunk at startup).
- **Raising the threshold** only once the drift is understood and wanted, with the reason in the pull request.

## 4. Report

Give the user the cause in numbers (total before and after, the margin left, the packages or commits responsible),
then the options with their measured gains and risks, and wait for their choice before any structural change. Once a
change lands, nothing in `CLAUDE.md` needs a new measure: the build prints the sizes.
