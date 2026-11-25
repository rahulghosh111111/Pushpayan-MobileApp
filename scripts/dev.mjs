// npm run dev: start the CactusMart database, the shared backend and this app
// together, all connected.
//
//   1. Finds the backend: CACTUSMART_BACKEND_DIR from this app's .env if set (on the
//      computer where you edit the website, e.g. ../PoojaNew/backend), otherwise the
//      linked copy in website/backend (the website repo, added as a git submodule).
//   2. Starts the backend's local database (npm run db:start), if the backend has one.
//   3. Starts the backend (npm run dev, auto-restarts when you edit backend code),
//      unless it is already running.
//   4. Starts Expo and tells the app which port the backend uses (read from the
//      backend's own .env, PORT=...). Change the port there and the app follows.
//
// Extra arguments go to Expo, e.g.  npm run dev -- --web   or   npm run dev -- --clear
// Press Ctrl+C to stop everything.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT   = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const IS_WIN = process.platform === 'win32';

/** Minimal .env reader (KEY=value lines; # comments). */
function readEnv(file) {
  if (!fs.existsSync(file)) return {};
  const out = {};
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return out;
}

const appEnv     = { ...readEnv(path.join(ROOT, '.env')), ...process.env };
const LINKED     = path.join(ROOT, 'website');               // git submodule: the website repo
const customDir  = appEnv.CACTUSMART_BACKEND_DIR?.trim();
const backendDir = customDir ? path.resolve(ROOT, customDir) : path.join(LINKED, 'backend');
const backendPkg = path.join(backendDir, 'package.json');
const git = (args, cwd = ROOT) => spawnSync('git', args, { cwd, encoding: 'utf8' });

// Fresh clone without --recurse-submodules: download the linked website repo
if (!customDir && !fs.existsSync(backendPkg)) {
  console.log('[dev] Downloading the linked website repo (git submodule)…');
  spawnSync('git', ['submodule', 'update', '--init', 'website'], { cwd: ROOT, stdio: 'inherit' });
}

if (!fs.existsSync(path.join(backendDir, 'server.js')) || !fs.existsSync(backendPkg)) {
  console.error(`\n❌ CactusMart backend not found at ${backendDir}`);
  console.error('   Set CACTUSMART_BACKEND_DIR in this app\'s .env to the backend folder,');
  console.error('   or run:  git submodule update --init website\n');
  process.exit(1);
}

/** Compare the backend you run with the website version this app repo is linked to. */
function versionNote() {
  // "160000 <commit> 0	website": the website version this app repo records
  const linked = git(['ls-files', '-s', 'website']).stdout.split(/\s+/)[1];
  if (!linked) return null;
  const repoRoot = git(['rev-parse', '--show-toplevel'], backendDir).stdout.trim();
  const running  = git(['rev-parse', 'HEAD'], backendDir).stdout.trim();
  if (!repoRoot || !running) return null;
  const dirty = git(['status', '--porcelain', '--', '.'], backendDir).stdout.trim() !== '';
  if (running === linked && !dirty) return `✅ Backend matches the website version this app is linked to (${linked.slice(0, 7)}).`;
  return `ℹ️  Backend in ${repoRoot} is at ${running.slice(0, 7)}${dirty ? ' + unsaved changes' : ''}; `
       + `this app repo links ${linked.slice(0, 7)}. After you push website changes, run:  npm run backend:update`;
}

const backendEnv  = readEnv(path.join(backendDir, '.env'));
const backendPort = Number(process.env.PORT || backendEnv.PORT) || 3000;
const scripts     = JSON.parse(fs.readFileSync(backendPkg, 'utf8')).scripts ?? {};
const tag = (name, color) => `\x1b[${color}m[${name}]\x1b[0m`;
const B = tag('backend', 36), A = tag('app', 32), D = tag('dev', 35);

const npm = (args, cwd) => spawnSync(`npm ${args}`, { cwd, stdio: 'inherit', shell: true });

async function ping(port) {
  try {
    const res = await fetch(`http://localhost:${port}/api/ping`, { signal: AbortSignal.timeout(1500) });
    return res.ok;
  } catch { return false; }
}

console.log(`${D} Backend: ${backendDir}`);
const note = versionNote();
if (note) console.log(`${D} ${note}`);

// ── 1. Backend packages ──────────────────────────────────────
if (!fs.existsSync(path.join(backendDir, 'node_modules'))) {
  console.log(`${D} Installing backend packages…`);
  if (npm('install', backendDir).status !== 0) process.exit(1);
}

// ── 2. Database ──────────────────────────────────────────────
if (scripts['db:start']) {
  console.log(`${D} Starting the database…`);
  if (npm('run --silent db:start', backendDir).status !== 0) {
    console.warn(`${D} ⚠️  Database did not start. First time? Run:  npm --prefix "${backendDir}" run db:init`);
  }
}

// ── 3. Backend ───────────────────────────────────────────────
const children = [];
function stopAll(code = 0) {
  for (const c of children) {
    if (c.exitCode !== null || !c.pid) continue;
    if (IS_WIN) spawnSync('taskkill', ['/pid', String(c.pid), '/T', '/F'], { stdio: 'ignore' });
    else c.kill('SIGINT');
  }
  process.exit(code);
}
process.on('SIGINT', () => stopAll(0));
process.on('SIGTERM', () => stopAll(0));

if (await ping(backendPort)) {
  console.log(`${D} Backend already running on port ${backendPort}: using it.`);
} else {
  console.log(`${D} Starting the backend from ${backendDir} (port ${backendPort})…`);
  const backend = spawn('npm run dev', {
    cwd: backendDir,
    shell: true,
    stdio: ['ignore', 'pipe', 'pipe'],
    // Lets the browser preview (localhost:8081) call the backend. Phones don't need this.
    env: { ...process.env, FRONTEND_URL: process.env.FRONTEND_URL || backendEnv.FRONTEND_URL || 'http://localhost:8081' },
  });
  children.push(backend);
  const relay = stream => stream.on('data', chunk => {
    for (const line of chunk.toString().split(/\r?\n/)) if (line.trim()) console.log(`${B} ${line}`);
  });
  relay(backend.stdout);
  relay(backend.stderr);
  backend.on('exit', code => {
    console.error(`${D} The backend stopped (exit ${code}). Stopping the app too.`);
    stopAll(code ?? 1);
  });

  let up = false;
  for (let i = 0; i < 40 && !up; i++) {
    await new Promise(r => setTimeout(r, 500));
    up = await ping(backendPort);
  }
  if (!up) console.warn(`${D} ⚠️  Backend isn't answering on port ${backendPort} yet; check the [backend] lines above.`);
  else console.log(`${D} ✅ Backend ready on http://localhost:${backendPort}`);
}

// ── 4. App ───────────────────────────────────────────────────
const apiOverride = appEnv.EXPO_PUBLIC_API_URL?.trim();
console.log(apiOverride
  ? `${D} App will use EXPO_PUBLIC_API_URL = ${apiOverride}`
  : `${D} App will use the backend on this computer, port ${backendPort} (phones: same Wi-Fi).`);

const expoArgs = process.argv.slice(2).map(a => (/^[\w:=./-]+$/.test(a) ? a : JSON.stringify(a))).join(' ');
const app = spawn(`npx expo start ${expoArgs}`.trim(), {
  cwd: ROOT,
  shell: true,
  stdio: 'inherit',                         // keeps Expo's QR code and keyboard shortcuts
  env: { ...process.env, EXPO_PUBLIC_BACKEND_PORT: String(backendPort) },
});
children.push(app);
app.on('exit', code => { console.log(`${A} Expo stopped.`); stopAll(code ?? 0); });
