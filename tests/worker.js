#!/usr/bin/env node
// run-all's worker (Dec 2026): runs suites one after another in this one process, as run-all sends them,
// instead of a process each. A suite then skips the second or so a fresh process spends starting Node,
// loading jsdom and warming it up (18 middling suites: 65 s one process each, 47 s in one).
//
// Each suite runs as it would alone: its output kept for run-all, the harness's count fresh, and when it ends —
// done()'s process.exit, which here ends only the suite, or an error nothing caught — its windows are closed,
// the Node timers it left are cleared, whatever it changed on the global object (fetch, for one) is put back,
// and its file is forgotten so nothing holds on to it. run-all keeps a suite in a process of its own when it
// doesn't end with the harness's done() or loads an ES module (import(): those stay loaded for good, state and all).
const path = require('path');
const harness = require('./harness');

const realExit = process.exit.bind(process);
const realWrite = { out: process.stdout.write, err: process.stderr.write };
const realTimers = { setTimeout, setInterval, clearTimeout, clearInterval };
let current = null;

const globalsNow = () => new Map(Reflect.ownKeys(globalThis).map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
const same = (a, b) => a.value === b.value && a.get === b.get && a.set === b.set;
function putBack(before) {
  for (const k of Reflect.ownKeys(globalThis)) {
    const was = before.get(k), now = Object.getOwnPropertyDescriptor(globalThis, k);
    try {
      if (!was) { if (now.configurable) delete globalThis[k]; }
      else if (!same(was, now)) Object.defineProperty(globalThis, k, was);
    } catch (e) { /* not ours to change */ }
  }
  for (const [k, d] of before) if (!Object.getOwnPropertyDescriptor(globalThis, k)) try { Object.defineProperty(globalThis, k, d); } catch (e) { /* as above */ }
}

function run(name) {
  const file = path.join(__dirname, `${name}.test.js`);
  const before = globalsNow(), chunks = [], timers = new Set();
  const keep = (chunk, enc, cb) => {
    chunks.push(typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString());
    const then = typeof enc === 'function' ? enc : cb;
    if (then) process.nextTick(then);
    return true;
  };
  process.stdout.write = keep;
  process.stderr.write = keep;
  // the suite's own Node timers, cleared when it ends (alone, the process's end would have)
  globalThis.setTimeout = (...a) => { const t = realTimers.setTimeout(...a); timers.add(t); return t; };
  globalThis.setInterval = (...a) => { const t = realTimers.setInterval(...a); timers.add(t); return t; };
  harness.startSuite();
  let ended = false;
  current = {
    end(code, err) {
      if (ended) return;
      ended = true;
      current = null;
      if (err) chunks.push(`\n${err && err.stack || err}\n`);
      harness.endSuite();
      for (const t of timers) { realTimers.clearTimeout(t); realTimers.clearInterval(t); }
      process.stdout.write = realWrite.out;
      process.stderr.write = realWrite.err;
      putBack(before);
      process.exitCode = undefined;
      delete require.cache[file];
      process.send({ name, code: Number(code) || 0, out: chunks.join(''), rss: process.memoryUsage().rss });
    },
  };
  try { require(file); } catch (e) { current.end(1, e); }
}

process.exit = code => { if (current) current.end(code ?? process.exitCode ?? 0); else realExit(code); };
const failed = e => { if (current) current.end(1, e); else { console.error(e); realExit(1); } };   // alone, it would have ended the process
process.on('uncaughtException', failed);
process.on('unhandledRejection', failed);
process.on('message', m => { if (m && m.run) run(m.run); else if (m && m.quit) realExit(0); });
process.on('disconnect', () => realExit(0));   // run-all has gone
