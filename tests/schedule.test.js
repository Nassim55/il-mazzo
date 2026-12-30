// The schedule behind every word: a box from 1 to 7 and the day it's next due, moved by every answer, with the clock under
// test control. It's how a word comes to be known, and fades (knowing, palest). Until Dec 30 2026 it also dealt Ripasso del
// giorno, thirty words a day; your palest words and your most missed took its place, and nothing is due any more.
const { boot, ok, done } = require('./harness');
const DAY = 86400000;
const T0 = Date.UTC(2026, 9, 16, 9, 0, 0);   // tests run in UTC (CI and local runs)
let clock = T0;
const timeHook = w => { w.Date.now = () => clock; };
const history = {
  'sostantivi-stats-v1': JSON.stringify({ pane: { seen: 6, wrong: 3 }, casa: { seen: 4, wrong: 1 }, libro: { seen: 5, wrong: 0 }, acqua: { seen: 1, wrong: 0 } }),
  'verbi-regolari-stats': JSON.stringify({ capire: { attempts: 4, wrongs: 2 } }),
  'aggettivi-stats-v1': JSON.stringify({ piccolo: { seen: 2, wrong: 1 } }),
  'mazzo-ripasso-dir': 'en-it',
  'flipcards-subject': 'nouns'
};
const { w, d, ev, errors, warns } = boot(history, timeHook);
const t0 = ev('today()');
const rec = (subj, k, dir = 'en-it') => ev(`loadSrs('${subj}', '${dir}')['${k}']`);
ok(warns.length === 0 && errors.length === 0, 'loads cleanly');

// ---- Progress from before the schedule: every word section's gets a day to count from, whichever page is open ----
ok(rec('nouns', 'pane').b === 1 && rec('nouns', 'pane').d === t0 && rec('nouns', 'casa').d === t0, 'weak words (≥ 25% wrong) start at box 1');
const libro = rec('nouns', 'libro'), acqua = rec('nouns', 'acqua');
ok(libro.b === 4 && libro.d > t0 && libro.d <= t0 + 8 && acqua.b === 3 && acqua.d > t0 && acqua.d <= t0 + 4, 'solid words further up, spread over the coming days');
ok(rec('verbs', 'capire').b === 1 && rec('adjectives', 'piccolo').b === 1, 'and the other sections’ words too: a regular verb’s in its own store, an adjective’s');

// ---- The rules ----
ev("srsAnswer('nouns', 'en-it', 'gatto', true)");
ok(rec('nouns', 'gatto').b === 1 && rec('nouns', 'gatto').d === t0 + 1, 'a first correct answer: box 1, a day on');
ev("srsAnswer('nouns', 'en-it', 'gatto', true)");
ok(rec('nouns', 'gatto').b === 1, 'a second correct answer the same day does not move it again');
clock += DAY; ev("srsAnswer('nouns', 'en-it', 'gatto', true)");
ok(rec('nouns', 'gatto').b === 2 && rec('nouns', 'gatto').d === t0 + 1 + 2, 'next day: box 2, two days out');
ev("srsAnswer('nouns', 'en-it', 'gatto', false)");
ok(rec('nouns', 'gatto').b === 1 && rec('nouns', 'gatto').d === t0 + 2, 'a wrong answer: back to box 1');
for (let i = 0; i < 9; i++) { clock += DAY; ev("srsAnswer('nouns', 'en-it', 'cane', true)"); }
ok(rec('nouns', 'cane').b === 7 && rec('nouns', 'cane').d === ev('today()') + 64, 'intervals cap at 64 days (box 7)');
clock = T0;
ev(`(() => { const s = loadSrs('nouns', 'en-it'), t = today(); s.casa = { b: 1, d: t, l: t - 1, h: '1111111111' }; s.sole = { b: 1, d: t, l: t - 1, h: '10' };
  saveSrs('nouns', 'en-it', s); srsAnswer('nouns', 'en-it', 'casa', true); srsAnswer('nouns', 'en-it', 'sole', true); })()`);
ok(rec('nouns', 'casa').b === 4 && rec('nouns', 'casa').d === t0 + 8, 'a word you know, right again: straight to box 4, eight days (well known, in I progressi)');
ok(rec('nouns', 'sole').b === 2 && rec('nouns', 'sole').d === t0 + 2, 'a word still being learnt: a box at a time');

// ---- Nothing is due, nor moved from day to day ----
clock = T0 + 9 * DAY;
const before = w.localStorage.getItem('sostantivi-stats-v1:srs');
ev('showSetup()');
ok(w.localStorage.getItem('sostantivi-stats-v1:srs') === before && !Object.keys(w.localStorage).some(k => /^mazzo-ripasso-spread/.test(k)), 'nine days on, the page drawn: the schedule is as your answers left it');
ok(!/due|Ripasso/.test(d.getElementById('todo-items').textContent) && d.getElementById('bell-count').hidden, 'and the bell counts none of it');

// ---- Backups and reset ----
const keys = Object.keys(ev('buildBackup()').data);
ok(keys.includes('sostantivi-stats-v1:srs') && keys.includes('verbi-regolari-stats:srs') && keys.includes('mazzo-ripasso-dir'), 'backups include the schedules (and the direction Ripasso went, for as long as a device has it)');
w.confirm = () => true;
d.getElementById('reset-stats').click();
ok(w.localStorage.getItem('sostantivi-stats-v1:srs') === null && w.localStorage.getItem('verbi-regolari-stats:srs') !== null, "resetting a section's progress clears its schedule only");
ok(errors.length === 0, `no runtime errors ${errors.join('; ')}`);
done();
