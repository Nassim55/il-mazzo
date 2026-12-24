// Test harness: loads the app (index.html, with app.css, data.js and app.js) in jsdom and offers small helpers.
// Run one suite with `node tests/<name>.test.js`, or all of them with `npm test`.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const CACHE = path.join(__dirname, '..', 'node_modules', '.cache');   // kept between runs on this machine, not committed
// Node keeps what it compiles of jsdom and the modules it loads (a few hundred files) on disk, so each suite's process
// doesn't compile them afresh: loading jsdom takes about 50 ms less (Dec 2026). Before jsdom is required.
try { require('module').enableCompileCache?.(path.join(CACHE, 'node-compile-cache')); } catch (e) { /* an older Node: compiled as before */ }
const { JSDOM, VirtualConsole } = require('jsdom');
const { implForWrapper } = require('jsdom/lib/jsdom/living/generated/utils');
const { CSSStyleDeclaration } = require(require.resolve('cssstyle', { paths: [require.resolve('jsdom')] }));   // jsdom's own copy
const cssom = require(require.resolve('rrweb-cssom', { paths: [require.resolve('jsdom')] }));   // jsdom's CSS parser

// jsdom parses the page's stylesheet (app.css, 300 KB) at every boot, about 4% of all test time (Dec 2026).
// Nothing edits a parsed stylesheet (no insertRule, no rule's style written), so every window in this process
// shares the one parse of a large sheet; each document still keeps its own list of sheets and its own style cache.
const parseCss = cssom.parse, parsedCss = new Map();
cssom.parse = text => {
  if (text.length < 20000) return parseCss(text);
  if (!parsedCss.has(text)) parsedCss.set(text, parseCss(text));
  return parsedCss.get(text);
};
const FILE = process.env.FILE || path.join(__dirname, '..', 'index.html');
const PAGE_URL = 'http://localhost/index.html';

// The page's own files (Dec 2026: the stylesheet, data and code left index.html): the stylesheet
// and scripts it loads from its own folder, as `<link rel="stylesheet" href="app.css?v=…">` and
// `<script src="data.js?v=…">`. jsdom fetches nothing here, so the harness reads them itself.
const LOCAL_CSS = /<link rel="stylesheet" href="([\w.-]+\.css)(?:\?[^"]*)?">\n?/g;
const LOCAL_JS = /<script src="([\w.-]+\.js)(?:\?[^"]*)?"><\/script>\n?/g;
const RAW = fs.readFileSync(FILE, 'utf8');
const own = f => fs.readFileSync(path.join(path.dirname(FILE), f), 'utf8');
// The page as one document, its stylesheet written in and its scripts inline, in order: for suites
// that hand the page to jsdom themselves (the -vs-original ones).
function pageInline() {
  return RAW.replace(LOCAL_CSS, (m, f) => `<style>\n${own(f)}</style>\n`).replace(LOCAL_JS, (m, f) => `<script>\n${own(f)}</script>\n`);
}

// The page is read once, and its scripts (about 2 MB) compiled once, per process (Dec 2026: a boot
// took seconds, and most suites boot several times). jsdom parses the page with a one-line stand-in
// where the scripts are, which runs the compiled copies in the new window at the very point the real
// ones would run: while the page is still loading, top-level names global (shared between the
// scripts, as classic scripts share them), errors reported as the page's own. V8 keeps the functions
// it compiles with the shared scripts, so later boots skip that work too.
const STUB = '<script>__harnessRunApp()</script>\n';
const SPLIT = (() => {
  const files = [...RAW.matchAll(LOCAL_JS)];
  if (files.length) {   // the page as published: its stylesheet inline, a stand-in for its scripts
    const html = RAW.replace(LOCAL_CSS, (m, f) => `<style>\n${own(f)}</style>\n`).replace(LOCAL_JS, (m, f) => f === files[0][1] ? STUB : '');
    return { html, scripts: files.map(([, f]) => new vm.Script(own(f), { filename: `http://localhost/${f}` })) };
  }
  // one inline script (a page from before the split, given as FILE)
  const open = RAW.indexOf('<script>'), start = open + '<script>'.length, end = RAW.indexOf('</script>', start);
  if (open < 0 || end < 0 || RAW.indexOf('<script', end) >= 0) return null;   // not one inline script: parse it as it is
  const lineOffset = RAW.slice(0, start).split('\n').length - 1;   // as jsdom numbers an inline script's lines
  return { html: RAW.slice(0, start) + '__harnessRunApp()' + RAW.slice(end),
           scripts: [new vm.Script(RAW.slice(start, end), { filename: PAGE_URL, lineOffset })] };
})();
const PAGE = SPLIT ? null : RAW;

// jsdom gives every element it makes a CSSStyleDeclaration, a costly object (Dec 2026: a
// twentieth of the suites' time), though few elements' style is ever read. Make each one when
// first used instead, from the element's style attribute, linked to it the way jsdom links it.
for (const mod of ['HTMLElement-impl', 'SVGElement-impl']) {
  const proto = require(`jsdom/lib/jsdom/living/nodes/${mod}`).implementation.prototype;
  proto._initElementCSSInlineStyle = function () { this._settingCssText = false; };
  const own = (el, style) => Object.defineProperty(el, '_style', { value: style, writable: true, configurable: true, enumerable: true });
  Object.defineProperty(proto, '_style', { configurable: true,
    get() {
      const style = own(this, new CSSStyleDeclaration(text => {   // as jsdom's own: the style written back to the attribute
        if (!this._settingCssText) { this._settingCssText = true; this.setAttributeNS(null, 'style', text); this._settingCssText = false; }
      }))._style;
      const attr = this.getAttributeNS(null, 'style');
      if (attr !== null) { const was = this._settingCssText; this._settingCssText = true; style.cssText = attr; this._settingCssText = was; }
      return style;
    },
    set(style) { own(this, style); } });
}

// jsdom reports browser features it doesn't implement (scrolling etc.) as errors;
// they're harmless here, so keep the output to what matters
function quietConsole() {
  const vc = new VirtualConsole();
  vc.sendTo(console, { omitJSDOMErrors: true });
  vc.on('jsdomError', e => { if (!/Not implemented/.test(e.message)) console.error(e.message); });
  return vc;
}
// The app's start-up data check (validateSubjects) gives the same findings at every boot of one process, the data
// being the same: the first boot's are handed to the later ones (MAZZO_DATA_FINDINGS), which report them again
let dataFindings = null;
function boot(storage = {}, setup = null) {
  const warns = [], errors = [];
  const dom = new JSDOM(SPLIT ? SPLIT.html : PAGE, { runScripts: 'dangerously', url: PAGE_URL, pretendToBeVisual: true, virtualConsole: quietConsole(),
    beforeParse(w) { if (SPLIT) w.__harnessRunApp = () => { delete w.__harnessRunApp; const g = implForWrapper(w.document)._global; for (const s of SPLIT.scripts) s.runInContext(g, { displayErrors: false }); };
                     if (dataFindings) w.MAZZO_DATA_FINDINGS = dataFindings;   // the data check's findings from this process's first boot: said again, not worked out again
                     for (const [k, v] of Object.entries(storage)) w.localStorage.setItem(k, v);
                     w.MAZZO_INFINITIVE_FIRST = false;   // conjugation rounds without the infinitive card, unless a test's setup turns it on
                     w.MAZZO_VERB_MODE = 'conjugations';   // Presente opens on Infinitives only; the suites that drill forms start on Conjugations (a setup can delete this)
                     w.MAZZO_NEW_WORDS = false;   // a new word's Skip is free; the suites press Skip for a miss, so they get the ordinary skip (a setup can delete this)
                     w.MAZZO_CARRY_ON = false;   // Start goes back to a round left part-way; the suites start the same hand over and over, so they get a new round each time (a setup can delete this)
                     w.MAZZO_IT_EN_OPEN = true;   // Italian → English plays only topics 80% known English → Italian; the suites that drill it find every topic open (a setup can delete this)
                     w.console.warn = (...a) => warns.push(a.join(' ')); w.addEventListener('error', e => errors.push(e.message)); if (setup) setup(w); } });
  const w = dom.window, d = w.document;
  if (windows) windows.push(new WeakRef(w));   // in a worker: closed when the suite ends
  if (!dataFindings && Array.isArray(w.MAZZO_DATA_FINDINGS)) dataFindings = w.MAZZO_DATA_FINDINGS;
  return { w, d, warns, errors, ev: s => w.eval(s),
    key: (el, k) => el.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })),
    fire: (el, type) => el.dispatchEvent(new w.MouseEvent(type, { bubbles: true, cancelable: true, button: 0 })),
    setVal: (id, v, evt = 'input') => { const el = d.getElementById(id); el.value = v; el.dispatchEvent(new w.Event(evt)); } };
}
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log(`${c ? '✓' : '✗ FAIL'}  ${m}`); };
// done(): print the summary, then end the process once its output is written. A simulated page can
// leave timers pending (a watchdog set far off, a check every few minutes), and Node would otherwise
// wait for each one to fire: the passive suite sat idle for 96 s after its last check. In a worker
// (tests/worker.js) the worker takes that process.exit as the suite's end and goes on to the next.
const done = () => {
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exitCode = fail ? 1 : 0;
  process.stdout.write('', () => process.exit(process.exitCode));
};
// For tests/worker.js, which runs suites one after another in one process: a fresh count for each, and
// each one's windows closed when it ends (their timers stopped). Held weakly: a window a suite has
// dropped can still be collected while the suite runs.
let windows = null;
function startSuite() { pass = 0; fail = 0; windows = []; }
function endSuite() {
  for (const ref of windows || []) { const w = ref.deref(); if (w) try { w.close(); } catch (e) { /* closed already */ } }
  windows = [];
}
module.exports = { boot, ok, done, quietConsole, FILE, pageInline, startSuite, endSuite };
