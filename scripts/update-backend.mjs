// npm run backend:update: link this app to the newest website/backend on GitHub.
//
// The website repo is included here as a git submodule (folder website/). This
// moves that link to the latest commit on the website's main branch and saves it
// as a commit in this app repo. Push afterwards (git push) to share it.
//
// Do this after pushing website/backend changes, so the app repo always records
// which backend version it works with.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const git  = (args, opts = {}) => spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', ...opts });
const fail = msg => { console.error(`\n❌ ${msg}\n`); process.exit(1); };

// "160000 <commit> 0	website": the website version this repo currently records
const linkedCommit = () => git(['ls-files', '-s', 'website']).stdout.split(/\s+/)[1];

const before = linkedCommit();
if (!before) fail('No linked website found (the website/ submodule is missing).');

console.log('Fetching the latest website version from GitHub…');
const upd = git(['submodule', 'update', '--init', '--remote', 'website'], { stdio: 'inherit' });
if (upd.status !== 0) fail('Could not update. Check your internet connection and GitHub access.');

const after = git(['rev-parse', 'HEAD'], { cwd: path.join(ROOT, 'website') }).stdout.trim();
if (after === before) {
  console.log(`\n✅ Already up to date: linked to website ${before.slice(0, 7)}.`);
  process.exit(0);
}

const changes = git(['log', '--oneline', `${before}..${after}`], { cwd: path.join(ROOT, 'website') }).stdout.trim();
console.log(`\nNew website commits:\n${changes || '(history not available)'}\n`);

git(['add', 'website']);
const commit = git(['commit', '-m', `Link website/backend ${after.slice(0, 7)}`, '-m', changes || '', '--', 'website']);
if (commit.status !== 0) fail(`Could not save the link:\n${commit.stderr || commit.stdout}`);

console.log(`✅ Linked to website ${after.slice(0, 7)} (was ${before.slice(0, 7)}) and saved as a commit.`);
console.log('   Run  git push  to share it on GitHub.');
