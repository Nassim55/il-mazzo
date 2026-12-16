#!/usr/bin/env node
// Runs every tests/*.test.js, several at once (one per CPU core: 4 on GitHub's runner), the slowest
// first, and prints one line per suite as it finishes. Each of the jobs is a worker process (tests/worker.js)
// that runs suite after suite (Dec 2026: a process each spent a second a suite starting up); a suite that
// must have a process to itself gets one (see `alone`). Exits non-zero if any suite fails, so it works
// locally and in CI.
//   npm test                 — all suites
//   npm test -- audio nouns  — only suites whose file name contains "audio" or "nouns"
//   TEST_JOBS=1 npm test     — one suite at a time
//   TEST_SHARE=0 npm test    — a process for every suite, as before (to rule the sharing out)
//   node tests/audio.test.js — one suite, with every check listed
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

// The slowest first, so that none is left running on its own at the end (Dec 2026: two of the
// slowest started last and the run waited a minute for them). A full run keeps each suite's time on
// this machine (node_modules/.cache, not committed) to order the next run; a suite with no time yet
// goes first. With none kept (a fresh checkout, CI), this list orders them: the slowest on GitHub's runner, Dec 16 2026
// (regular-verbs-next50 26 s, regular-verbs-additions 24, topics 23, prepositions 20…; the list before had neither verb suite).
const SLOW_FIRST = ['regular-verbs-next50', 'regular-verbs-additions', 'topics', 'prepositions', 'mipiace', 'adjectives', 'sync-client',
  'routing', 'gloss', 'verb-order', 'table', 'racconti-write', 'parla', 'noun-map', 'both-ways', 'verb-notes', 'mobile', 'hand',
  'synonyms', 'verb-infinitive', 'percorso', 'retype', 'last-deck', 'origins', 'saved-deck'];
const TIMES = path.join(__dirname, '..', 'node_modules', '.cache', 'il-mazzo-test-times.json');
let lastTimes = null;
try { lastTimes = JSON.parse(fs.readFileSync(TIMES, 'utf8')); } catch (e) { /* none yet */ }
const name = f => f.replace('.test.js', '');
const estimate = f => {
  if (lastTimes) return lastTimes[name(f)] ?? Infinity;
  const i = SLOW_FIRST.indexOf(name(f));
  return i < 0 ? 0 : SLOW_FIRST.length - i;
};

const filters = process.argv.slice(2);
const files = fs.readdirSync(__dirname)
  .filter(f => f.endsWith('.test.js'))
  .filter(f => !filters.length || filters.some(x => f.includes(x)))
  .sort((a, b) => (estimate(b) - estimate(a)) || a.localeCompare(b));
const cores = typeof os.availableParallelism === 'function' ? os.availableParallelism() : os.cpus().length;
const jobs = Math.max(1, Math.min(Number(process.env.TEST_JOBS) || cores, files.length || 1));

const failed = [], times = {};
const started = Date.now();
let next = 0, running = 0;
console.log(`${files.length} suites, ${jobs} at a time\n`);

// A process of its own for a suite that doesn't end with the harness's done() (it ends the process itself) or that
// loads an ES module with import() (the sync Worker: an ES module stays loaded, and its cache of Google's keys with it)
const SHARE = process.env.TEST_SHARE !== '0';
const alone = f => { const src = fs.readFileSync(path.join(__dirname, f), 'utf8'); return !SHARE || !/\bdone\(\)/.test(src) || /\bimport\(/.test(src); };
const NODE_ARGS = ['--max-old-space-size=4096'];   // room for suites that boot the app many times
const WORKER_RSS = 2 ** 30;   // a worker that has grown past 1 GB is replaced by a fresh one (Node keeps what a heavy suite took; 1.5 GB a worker swapped this laptop)

function report(f, t0, passed, out) {
  const lines = out.trim().split('\n');
  const summary = lines.filter(l => /\d+ passed, \d+ failed|\d+ comparisons, \d+ differences/.test(l)).pop() || '(no summary — see below)';
  console.log(`${passed ? '✓' : '✗'} ${f.replace('.test.js', '').padEnd(28)} ${summary.padEnd(36)} ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  if (passed) times[name(f)] = (Date.now() - t0) / 1000;
  else {
    failed.push(f);
    lines.filter(l => /FAIL|✗|Error|error/.test(l)).slice(0, 20).forEach(l => console.log(`      ${l}`));
  }
}
function runAlone(f, then) {
  const t0 = Date.now();
  let out = '';
  const child = spawn(process.execPath, [...NODE_ARGS, path.join(__dirname, f)]);
  child.stdout.on('data', d => { out += d; });
  child.stderr.on('data', d => { out += d; });
  child.on('close', code => { report(f, t0, code === 0, out); then(); });
}
function startWorker(slot) {
  const child = spawn(process.execPath, [...NODE_ARGS, path.join(__dirname, 'worker.js')], { stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
  let stray = '';   // anything it says outside a suite: shown if it dies in one
  child.stdout.on('data', d => { stray += d; });
  child.stderr.on('data', d => { stray += d; });
  child.on('message', m => {
    if (!m || !m.name || !slot.job || slot.job.worker !== child) return;
    const { f, t0, then } = slot.job;
    slot.job = null;
    if (m.rss > WORKER_RSS) { child.send({ quit: true }); if (slot.worker === child) slot.worker = null; }
    report(f, t0, m.code === 0, m.out);
    then();
  });
  child.on('exit', code => {
    if (slot.worker === child) slot.worker = null;
    if (slot.job && slot.job.worker === child) {   // it died in its suite: that suite failed (a worker retired for its size ends after its last suite, not in the next one)
      const { f, t0, then } = slot.job;
      slot.job = null;
      report(f, t0, false, `${stray}\nError: the worker ended (${code}) during this suite`);
      then();
    }
  });
  return child;
}
function runShared(slot, f, then) {
  if (!slot.worker) slot.worker = startWorker(slot);
  slot.job = { f, t0: Date.now(), then, worker: slot.worker };
  slot.worker.send({ run: name(f) });
}
const slots = Array.from({ length: jobs }, () => ({ worker: null, job: null }));
function launch() {
  for (const slot of slots) {
    if (slot.busy || next >= files.length) continue;
    const f = files[next++];
    slot.busy = true;
    running++;
    const then = () => { slot.busy = false; running--; launch(); };
    if (alone(f)) runAlone(f, then); else runShared(slot, f, then);
  }
  if (running === 0 && next >= files.length && !finishing) finish();
}
let finishing = false;
async function finish() {
  finishing = true;
  await Promise.all(slots.filter(s => s.worker).map(s => new Promise(res => { s.worker.once('exit', res); s.worker.send({ quit: true }); })));   // ended, not left to the OS
  if (!filters.length) try {   // a full run's times, for the next run's order
    const all = fs.readdirSync(__dirname).filter(f => f.endsWith('.test.js')).map(name);
    const kept = Object.fromEntries(Object.entries({ ...lastTimes, ...times }).filter(([k]) => all.includes(k)));
    fs.mkdirSync(path.dirname(TIMES), { recursive: true });
    fs.writeFileSync(TIMES, JSON.stringify(kept, null, 1));
  } catch (e) { /* only the order of the next run depends on it */ }
  console.log(`\n${files.length - failed.length}/${files.length} suites passed in ${((Date.now() - started) / 1000).toFixed(1)}s${failed.length ? ` — failed: ${failed.map(f => f.replace('.test.js', '')).join(', ')}` : ''}`);
  process.exit(failed.length ? 1 : 0);
}
launch();
