#!/usr/bin/env node
// Runs every tests/*.test.js in its own Node process, several at once (one per CPU core: 4 on
// GitHub's runner), the slowest first, and prints one line per suite as it finishes.
// Exits non-zero if any suite fails, so it works locally and in CI.
//   npm test                 — all suites
//   npm test -- audio nouns  — only suites whose file name contains "audio" or "nouns"
//   TEST_JOBS=1 npm test     — one suite at a time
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

function runOne(f) {
  const t0 = Date.now();
  let out = '';
  const child = spawn(process.execPath, ['--max-old-space-size=4096', path.join(__dirname, f)]);   // room for suites that boot the app many times
  child.stdout.on('data', d => { out += d; });
  child.stderr.on('data', d => { out += d; });
  child.on('close', code => {
    const lines = out.trim().split('\n');
    const summary = lines.filter(l => /\d+ passed, \d+ failed|\d+ comparisons, \d+ differences/.test(l)).pop() || '(no summary — see below)';
    const passed = code === 0;
    console.log(`${passed ? '✓' : '✗'} ${f.replace('.test.js', '').padEnd(28)} ${summary.padEnd(36)} ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    if (passed) times[name(f)] = (Date.now() - t0) / 1000;
    else {
      failed.push(f);
      lines.filter(l => /FAIL|✗|Error|error/.test(l)).slice(0, 20).forEach(l => console.log(`      ${l}`));
    }
    running--;
    launch();
  });
}
function launch() {
  while (running < jobs && next < files.length) { running++; runOne(files[next++]); }
  if (running === 0 && next >= files.length) {
    if (!filters.length) try {   // a full run's times, for the next run's order
      const all = fs.readdirSync(__dirname).filter(f => f.endsWith('.test.js')).map(name);
      const kept = Object.fromEntries(Object.entries({ ...lastTimes, ...times }).filter(([k]) => all.includes(k)));
      fs.mkdirSync(path.dirname(TIMES), { recursive: true });
      fs.writeFileSync(TIMES, JSON.stringify(kept, null, 1));
    } catch (e) { /* only the order of the next run depends on it */ }
    console.log(`\n${files.length - failed.length}/${files.length} suites passed in ${((Date.now() - started) / 1000).toFixed(1)}s${failed.length ? ` — failed: ${failed.map(f => f.replace('.test.js', '')).join(', ')}` : ''}`);
    process.exit(failed.length ? 1 : 0);
  }
}
launch();
