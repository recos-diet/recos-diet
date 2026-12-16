/*
 * Copyright (c) 2026. Yann D'Isanto
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// Compares the initial bundle of the web app between a base commit and the current checkout (uncommitted changes
// included), from the esbuild metafiles of `ng build web --stats-json`: initial chunks, margin to the budget, then the
// bytes that each package (or, with --modules, each source) adds or removes in the initial chunks.
//
//   npm run bundle:compare -- <base> [--each] [--modules] [--top=<n>]
//
// <base>     any git ref: a commit, a release tag (2.5.0), master...
// --each     also builds every first-parent commit of <base>..HEAD and prints its initial total: who added what
// --modules  details by source file rather than by package
// --top=<n>  rows of the details (default 20)
//
// The base is built in a temporary `git worktree` under dist/bundle-compare/, which shares node_modules when its
// package-lock.json matches the current one and runs `npm ci` otherwise. The metafiles stay in dist/bundle-compare/
// for a closer look; dist/web, which the build of the current checkout overwrites, no longer holds browser-stats.json.

import {execFileSync, execSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const KILOBYTE = 1000; // @angular/build counts 1 kB as 1,000 bytes (BYTES_IN_KILOBYTE)

const args = process.argv.slice(2);
const baseRef = args.find(arg => !arg.startsWith('--'));
const each = args.includes('--each');
const byModule = args.includes('--modules');
const top = Number(args.find(arg => arg.startsWith('--top='))?.slice('--top='.length) ?? 20);

if (!baseRef) {
  console.error('usage: npm run bundle:compare -- <base> [--each] [--modules] [--top=<n>]');
  process.exit(2);
}

const git = (gitArgs, cwd = root) => execFileSync('git', gitArgs, {cwd, encoding: 'utf8'}).trim();
const root = execFileSync('git', ['rev-parse', '--show-toplevel'], {encoding: 'utf8'}).trim();
const workDir = path.join(root, 'dist', 'bundle-compare');
const worktree = path.join(workDir, 'worktree');
const currentLock = fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8');

function run(command, cwd) {
  try {
    execSync(command, {cwd, encoding: 'utf8', stdio: 'pipe'});
  } catch (error) {
    console.error(`\`${command}\` failed in ${cwd}:\n${error.stdout ?? ''}${error.stderr ?? ''}`);
    throw error;
  }
}

// builds the web app in `cwd` and keeps its metafile as dist/bundle-compare/<name>.json
function build(cwd, name) {
  process.stdout.write(`building ${name}... `);
  run('npx ng build web --stats-json', cwd);
  const metafile = path.join(workDir, `${name}.json`);
  fs.renameSync(path.join(cwd, 'dist', 'web', 'browser-stats.json'), metafile);
  console.log('done');
  return initialBundle(JSON.parse(fs.readFileSync(metafile, 'utf8')));
}

// the initial chunks: main, the chunks it imports statically, and the global styles (the theme-*.css files of the
// seasonal themes are entries too, but injected later)
function initialBundle(metafile) {
  const outputs = metafile.outputs;
  const names = Object.keys(outputs);
  const initial = new Set(names.filter(name => /^styles-[^/]*\.css$/.test(name)));
  const pending = names.filter(name => /^main-[^/]*\.js$/.test(name));
  while (pending.length) {
    const name = pending.pop();
    if (initial.has(name)) {
      continue;
    }
    initial.add(name);
    pending.push(...(outputs[name].imports ?? []).filter(i => i.kind === 'import-statement').map(i => i.path));
  }
  const chunks = [...initial].map(name => ({name, bytes: outputs[name].bytes})).sort((a, b) => b.bytes - a.bytes);
  const sources = {};
  for (const name of initial) {
    for (const [input, {bytesInOutput}] of Object.entries(outputs[name].inputs)) {
      const source = input.replace(/\\/g, '/').replace(/^.*?node_modules\//, 'node_modules/');
      sources[source] = (sources[source] ?? 0) + bytesInOutput;
    }
  }
  return {chunks, total: chunks.reduce((sum, chunk) => sum + chunk.bytes, 0), sources};
}

// node_modules/@angular/material/... → @angular/material, projects/web/src/... → projects/web
function packageOf(source) {
  const dependency = source.match(/^node_modules\/((@[^/]+\/)?[^/]+)/);
  if (dependency) {
    return dependency[1];
  }
  const project = source.match(/^projects\/[^/]+/);
  return project ? project[0] : source;
}

function budget() {
  const angularJson = JSON.parse(fs.readFileSync(path.join(root, 'angular.json'), 'utf8'));
  const budgets = angularJson.projects.web.architect.build.configurations.production.budgets;
  const initial = budgets.find(b => b.type === 'initial');
  const toBytes = size => {
    const [, value, unit] = size.match(/^([\d.]+)\s*(b|kb|mb|gb)?$/i);
    return Number(value) * {b: 1, kb: KILOBYTE, mb: KILOBYTE ** 2, gb: KILOBYTE ** 3}[(unit ?? 'b').toLowerCase()];
  };
  return {warning: toBytes(initial.maximumWarning), error: toBytes(initial.maximumError)};
}

const kB = bytes => `${(bytes / KILOBYTE).toFixed(2)} kB`;
const signed = bytes => `${bytes > 0 ? '+' : ''}${kB(bytes)}`;

// a worktree left by an interrupted run: drop its node_modules link first, so that nothing deletes the shared one
function removeWorktree() {
  const link = path.join(worktree, 'node_modules');
  if (fs.existsSync(link) && fs.lstatSync(link).isSymbolicLink()) {
    fs.unlinkSync(link);
  }
  if (fs.existsSync(worktree)) {
    try {
      git(['worktree', 'remove', '--force', worktree]);
    } catch {
      // a folder git no longer knows as a worktree
      fs.rmSync(worktree, {recursive: true, force: true});
    }
  }
  git(['worktree', 'prune']);
}

// links the shared node_modules when the worktree's lock matches the current one, installs its own otherwise
let installedLock;
function installDependencies() {
  const lock = fs.readFileSync(path.join(worktree, 'package-lock.json'), 'utf8');
  if (lock === installedLock) {
    return;
  }
  const link = path.join(worktree, 'node_modules');
  if (fs.existsSync(link)) {
    if (fs.lstatSync(link).isSymbolicLink()) {
      fs.unlinkSync(link);
    } else {
      // the worktree's own install, from an earlier commit of --each
      fs.rmSync(link, {recursive: true, force: true});
    }
  }
  if (lock === currentLock) {
    fs.symlinkSync(path.join(root, 'node_modules'), link, 'junction');
  } else {
    process.stdout.write(`package-lock.json differs at ${git(['rev-parse', '--short', 'HEAD'], worktree)}: npm ci... `);
    run('npm ci --no-audit --no-fund', worktree);
    console.log('done');
  }
  installedLock = lock;
}

const baseSha = git(['rev-parse', '--verify', `${baseRef}^{commit}`]);
fs.mkdirSync(workDir, {recursive: true});
removeWorktree();

const head = build(root, 'head');
const perCommit = [];
let base;
try {
  git(['worktree', 'add', '--detach', worktree, baseSha]);
  installDependencies();
  base = build(worktree, git(['rev-parse', '--short', baseSha]));
  if (each) {
    const commits = git(['rev-list', '--first-parent', '--reverse', `${baseSha}..HEAD`]).split('\n').filter(Boolean);
    for (const commit of commits) {
      git(['checkout', '--quiet', '--detach', commit], worktree);
      installDependencies();
      const short = git(['rev-parse', '--short', commit]);
      perCommit.push({short, subject: git(['log', '-1', '--format=%s', commit]), total: build(worktree, short).total});
    }
  }
} finally {
  removeWorktree();
}

const {warning, error} = budget();
console.log(`\nInitial bundle (budget: warning ${kB(warning)}, error ${kB(error)}, 1 kB = 1,000 bytes)`);
for (const [label, bundle] of [[`base ${baseRef}`, base], ['current checkout', head]]) {
  const chunks = bundle.chunks.map(chunk => `${chunk.name.replace(/-[A-Za-z0-9_]+\./, '.')} ${kB(chunk.bytes)}`);
  console.log(`  ${label.padEnd(24)} ${kB(bundle.total).padStart(11)}  (${chunks.join(', ')}), `
    + `${kB(warning - bundle.total)} under the warning`);
}
console.log(`  ${'difference'.padEnd(24)} ${signed(head.total - base.total).padStart(11)}`);

if (perCommit.length) {
  console.log(`\nBy commit, first parent of ${baseRef}..HEAD (uncommitted changes in the current checkout only)`);
  let previous = base.total;
  for (const {short, subject, total} of perCommit) {
    console.log(`  ${short} ${kB(total).padStart(11)} ${signed(total - previous).padStart(11)}  ${subject}`);
    previous = total;
  }
}

const group = byModule ? source => source : packageOf;
const grouped = sources => Object.entries(sources).reduce((sums, [source, bytes]) => {
  sums[group(source)] = (sums[group(source)] ?? 0) + bytes;
  return sums;
}, {});
const before = grouped(base.sources);
const after = grouped(head.sources);
const rows = [...new Set([...Object.keys(before), ...Object.keys(after)])]
  .map(key => ({key, before: before[key] ?? 0, after: after[key] ?? 0}))
  .map(row => ({...row, delta: row.after - row.before}))
  .filter(row => row.delta !== 0)
  .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
console.log(`\nBytes in the initial chunks by ${byModule ? 'source' : 'package'}, largest changes first `
  + '(minified, before the module wrappers: the sum differs slightly from the chunks)');
for (const row of rows.slice(0, top)) {
  console.log(`  ${signed(row.delta).padStart(11)}  ${kB(row.before).padStart(10)} → ${kB(row.after).padStart(10)}  ${row.key}`);
}
if (rows.length > top) {
  console.log(`  ... ${rows.length - top} more (--top=${rows.length})`);
}
console.log(`\nMetafiles: ${path.relative(root, workDir)}`);
