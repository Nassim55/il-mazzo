// Test harness: loads the app (index.html) in jsdom and offers small helpers.
// Run one suite with `node tests/<name>.test.js`, or all of them with `npm test`.
const { JSDOM, VirtualConsole } = require('jsdom');
const { implForWrapper } = require('jsdom/lib/jsdom/living/generated/utils');
const { CSSStyleDeclaration } = require(require.resolve('cssstyle', { paths: [require.resolve('jsdom')] }));   // jsdom's own copy
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const FILE = process.env.FILE || path.join(__dirname, '..', 'index.html');
const PAGE_URL = 'http://localhost/index.html';

// The page is read once, and its one inline script (about 2 MB) compiled once, per process
// (Dec 2026: a boot took seconds, and most suites boot several times). jsdom parses the page
// with a one-line stand-in for the script, which runs the compiled copy in the new window at the
// very point the real script would run: while the page is still loading, with
// document.currentScript set, top-level names global, errors reported as the page's own. V8
// keeps the functions it compiles with the shared script, so later boots skip that work too, and
// the HTML parser no longer reads the script a character at a time.
const PAGE = fs.readFileSync(FILE, 'utf8');
const STUB = '__harnessRunApp()';
const SPLIT = (() => {
  const open = PAGE.indexOf('<script>'), start = open + '<script>'.length, end = PAGE.indexOf('</script>', start);
  if (open < 0 || end < 0 || PAGE.indexOf('<script', end) >= 0) return null;   // not one inline script: parse it as it is
  const lineOffset = PAGE.slice(0, start).split('\n').length - 1;   // as jsdom numbers an inline script's lines
  return { html: PAGE.slice(0, start) + STUB + PAGE.slice(end),
           script: new vm.Script(PAGE.slice(start, end), { filename: PAGE_URL, lineOffset }) };
})();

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
function boot(storage = {}, setup = null) {
  const warns = [], errors = [];
  const dom = new JSDOM(SPLIT ? SPLIT.html : PAGE, { runScripts: 'dangerously', url: PAGE_URL, pretendToBeVisual: true, virtualConsole: quietConsole(),
    beforeParse(w) { if (SPLIT) w.__harnessRunApp = () => { delete w.__harnessRunApp; SPLIT.script.runInContext(implForWrapper(w.document)._global, { displayErrors: false }); };
                     for (const [k, v] of Object.entries(storage)) w.localStorage.setItem(k, v);
                     w.MAZZO_INFINITIVE_FIRST = false;   // conjugation rounds without the infinitive card, unless a test's setup turns it on
                     w.MAZZO_VERB_MODE = 'conjugations';   // Presente opens on Infinitives only; the suites that drill forms start on Conjugations (a setup can delete this)
                     w.MAZZO_NEW_WORDS = false;   // a new word's Salta is free; the suites press Salta for a miss, so they get the ordinary skip (a setup can delete this)
                     w.MAZZO_IT_EN_OPEN = true;   // Italian → English plays only topics 80% known English → Italian; the suites that drill it find every topic open (a setup can delete this)
                     w.console.warn = (...a) => warns.push(a.join(' ')); w.addEventListener('error', e => errors.push(e.message)); if (setup) setup(w); } });
  const w = dom.window, d = w.document;
  return { w, d, warns, errors, ev: s => w.eval(s),
    key: (el, k) => el.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })),
    fire: (el, type) => el.dispatchEvent(new w.MouseEvent(type, { bubbles: true, cancelable: true, button: 0 })),
    setVal: (id, v, evt = 'input') => { const el = d.getElementById(id); el.value = v; el.dispatchEvent(new w.Event(evt)); } };
}
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log(`${c ? '✓' : '✗ FAIL'}  ${m}`); };
// done(): print the summary, then end the process once its output is written. A simulated page can
// leave timers pending (a watchdog set far off, a check every few minutes), and Node would otherwise
// wait for each one to fire: the passive suite sat idle for 96 s after its last check.
const done = () => {
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exitCode = fail ? 1 : 0;
  process.stdout.write('', () => process.exit(process.exitCode));
};
module.exports = { boot, ok, done, quietConsole, FILE };
