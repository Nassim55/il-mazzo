// Saved data, checked before it's used (Dec 2026, the security review). Progress comes from outside the code — the
// browser's storage (every site on nassim55.github.io shares it), a backup file, the server — so a damaged or made-up
// record must neither stop the app nor put its own markup on the page, and a good one must come through untouched.
const { boot, ok, done } = require('./harness');
const J = JSON.stringify;
const PAY = '"><img src=x class=PWN>\'';   // what an attacker would write in a field
const marks = B => B.d.querySelectorAll('.PWN').length;

// ---- Every store has a rule ----
const A = boot();
const kinds = A.ev(`cleanKind(''), [...cleanKinds]`);
ok(kinds.every(([, kind]) => A.ev(`typeof CLEAN[${J(kind)}]`) === 'function'), 'every kind of store has its rule');
const ruled = new Set(kinds.map(([k]) => k)), plain = A.ev('[SUBJECT_KEY, RIPASSO_DIR_KEY]');
const without = A.ev('storageKeys()').filter(k => !ruled.has(k) && !plain.includes(k));
ok(without.length === 0, `every store a backup holds is checked${without.length ? ': none for ' + without.join(', ') : ' (a new store needs a rule in cleanKind and CLEAN)'}`);

// ---- Good data comes through as it was, to the letter ----
const day = A.ev('today()'), K = n => A.ev(n), now = Date.now();
A.ev(`selectedNouns = new Set(SUBJECTS.nouns.items.slice(0, 4).map(n => n.noun)); startGame(); saveDeckNow();`);
const deckText = A.w.localStorage.getItem(K('SAVED_DECK_KEY'));
const good = {
  'sostantivi-stats-v1': '{"casa":{"seen":4,"wrong":1,"later":{"a":[1]}},  "pane":{"seen":2,"wrong":0}}',   // its spacing, and a field a newer version might add
  'sostantivi-stats-v1:srs': J({ casa: { b: 3, d: day + 2, l: day - 1, h: '1101', rd: 2.5, rl: day - 1, kd: day - 1 }, pane: { b: 0, d: day, l: null } }),
  'sostantivi-assoc-v1': J({ casa: 'a <b>casa</b>dilla & "friends"' }),
  'verbi-regolari-stats': J({ capire: { attempts: 6, wrongs: 2 } }),
  [K('SCENE_KEY')]: J({ cucina: { r: 5, n: { tavolo: [1, now], sedia: [2, now] } } }),
  [K('PATTERNS_KEY')]: J({ articolo: { t: [[now, 0, 'lista'], [now, 1]], ex: [{ at: now, you: 'il <zio>', right: 'lo zio' }] } }),
  [K('RACCONTI_WRITE_KEY')]: J({ fontanella: { cur: 'p1', at: now, prove: { p1: { id: 'p1', n: 1, start: now, at: now, cur: 3, end: 0, paras: { 0: { ok: 1, r: 5, of: 5, m: [], slips: [], at: now, u: now, goes: [[now, 1]] }, 1: { ok: 0, r: 1, of: 6, m: [1, 2, 3, 4, 5], slips: ['è'], at: now, u: 0, goes: [[now, 0], [now, 1]] } } } } }, lista: { cur: null, at: now, prove: {} } }),
  [K('RACCONTI_READ_KEY')]: J({ lista: { p: 2, done: true, reads: 1, at: now } }),
  [K('SAVED_DECK_KEY')]: deckText, [K('LAST_DECK_KEY')]: deckText
};
const G = boot(good), changed = Object.keys(good).filter(k => G.w.localStorage.getItem(k) !== good[k]);
ok(changed.length === 0 && G.errors.length === 0, `sound progress isn't rewritten, nor fields this version doesn't know dropped${changed.length ? ': changed ' + changed.join(', ') : ''}`);

const own = { 'sostantivi-stats-v1:hist': J({ [day - 1]: { n: 5, r: 3, k: 2, p: 4 }, [day]: { n: 5, r: 3, later: 'x' } }),
  [K('HAND_KEY')]: J({ sections: { nouns: { w: ['casa', 'pane'], t: ['in-citta'] }, numeri: { w: ['n3', 'n7'], t: null } }, seq: ['nouns:casa', 'numeri:n3'] }) };   // the app writes these two afresh as it opens (today's figures, the hand's order), so the check alone
ok(Object.entries(own).every(([k, v]) => A.ev(`JSON.stringify(cleanStore(${J(k)}, JSON.parse(${J(v)})))`) === v && A.ev('cleanedAny') === false), 'nor the days’ history and the hand');

// …and what the app writes as it's played passes its own rules (a rule too strict would delete someone's progress)
for (const s of ['nouns', 'presente', 'numeri']) {
  A.ev(`applySubject('${s}'); showSetup(); selectedNouns = new Set(SUBJECTS['${s}'].items.slice(0, 3).map(n => n.noun)); startGame();`);
  for (const how of ['right', 'miss', 'right']) A.ev(how === 'miss' ? 'handleSubmit(true)' : `document.getElementById('answer').value = deck[index].italian; handleSubmit()`);
  A.ev('saveDeckNow(); showSetup()');
}
const strict = [...ruled].filter(k => { const v = A.w.localStorage.getItem(k); return v !== null && A.ev(`JSON.stringify(cleanStore(${J(k)}, JSON.parse(${J(v)})))`) !== J(JSON.parse(v)); });
ok(!strict.length && [...ruled].filter(k => A.w.localStorage.getItem(k) !== null).length > 8, `three rounds played, right and wrong: every store they wrote passes its rule untouched${strict.length ? ' — not ' + strict.join(', ') : ''}`);

// ---- Damaged records: the app opens, and what's beside them stays ----
const junk = [null, 7, 'x', [], [null], {}, { seen: null, wrong: 'NaN', b: 'x', d: {}, cards: null, deck: null, paras: 3 }];
const synced = A.ev('[...syncedKeys().keys()]'), others = [K('HAND_KEY'), K('MAP_KEY'), K('AUDIO_KEY'), K('PASSIVE_KEY'), K('SYNC_META_KEY')];
const stuck = [];
for (const [i, bad] of junk.entries()) {
  const store = Object.fromEntries([...synced, ...others].map(k => [k, J({ casa: bad, capire: bad, lista: bad, cucina: bad, articolo: bad, deck: bad, sections: bad, seq: bad, epochs: bad, [day]: bad })]));
  store['sostantivi-stats-v1'] = J({ casa: bad, pane: { seen: 3, wrong: 1 } });
  const B = boot(store);
  try { for (const s of ['nouns', 'presente', 'adjectives', 'racconti']) B.ev(`applySubject('${s}'); showSetup();`); B.ev('openItaliano(); closeItaliano()'); } catch (e) { stuck.push(`${i}: ${e.message}`); }
  if (B.errors.length) stuck.push(`${i}: ${B.errors[0]}`);
  if (B.ev("readStats('nouns', 'en-it').pane.seen") !== 3) stuck.push(`${i}: pane lost`);
  B.w.close();
}
ok(!stuck.length, `${junk.length} kinds of damage in every store at once: the app opens, its pages too, and the sound record beside each stays${stuck.length ? ' — ' + stuck.slice(0, 4).join('; ') : ''}`);
const whole = boot(Object.fromEntries([...synced, ...others].map((k, i) => [k, ['null', '[]', '3', '"x"', '{', ''][i % 6]])));
ok(whole.errors.length === 0, 'stores that are not records at all, or not JSON: it opens too');

// ---- Markup in a field never reaches the page ----
const words = A.ev('SUBJECTS.nouns.items.slice(0, 20).map(n => n.noun)'), each = v => Object.fromEntries(words.map(n => [n, v]));
const hostile = {
  'sostantivi-stats-v1': J(each({ seen: PAY, wrong: PAY })), 'sostantivi-stats-v1:srs': J(each({ b: 2, d: day, l: PAY, h: PAY, rd: PAY, rl: PAY, kd: PAY })),
  'sostantivi-stats-v1:hist': J({ [day]: { n: PAY, r: PAY, k: PAY, p: PAY } }), 'sostantivi-assoc-v1': J(each(PAY)), [K('PASSIVE_KEY')]: J({ reps: PAY }), [K('AUDIO_KEY')]: J({ rate: PAY, voiceURI: PAY })
};
const H = boot(hostile);
let seen = marks(H);
for (const go of ["applySubject('nouns'); showSetup()", "openFocusModal('setup')", 'closeFocusModal()', 'openItaliano()', ...[0, 1, 2, 3].map(i => `IT_VIEWS[${i}] && showItalianoView(IT_VIEWS[${i}][0])`), 'closeItaliano()']) { H.ev(go); seen += marks(H); }
ok(seen === 0 && H.errors.length === 0, 'markup in counts, schedules, days, associations and settings: shown as text, or not at all');
const poison = (key, change) => { const s = JSON.parse(deckText); change(s.deck); return boot({ [K(key)]: J(s) }); };
const fields = c => Object.keys(c).filter(f => typeof c[f] === 'string' && !['key', 'subject', 'person', 'kind'].includes(f)).concat('note', 'rule', 'swapRule', 'ownRule', 'example', 'hook');
let found = 0, wrote = [];
for (const [key, resume] of [['SAVED_DECK_KEY', 'resumeSavedDeck(false)'], ['LAST_DECK_KEY', 'resumeLastDeck(false)']]) {
  for (const [what, change] of [['its cards', d => d.cards.forEach(c => fields(c).forEach(f => { if (f !== 'noun') c[f] = PAY; }))], ['its cards, of a word not in the deck', d => d.cards.forEach(c => { fields(c).forEach(f => { c[f] = PAY; }); c.noun = 'zz-nowhere'; })],
    ['its place', d => { d.index = PAY; d.score = PAY; }], ['its labels', d => { d.labels = { title: PAY, subtitle: PAY, doc: PAY }; }]]) {
    const B = poison(key, change); let n = marks(B);
    for (const go of [resume, 'handleSubmit(true)', 'showSetup()']) { try { B.ev(go); } catch (e) { wrote.push(`${what}: ${e.message}`); } n += marks(B); }
    if (n) wrote.push(`${key} ${what}`); found += n; B.w.close();
  }
}
ok(found === 0 && !wrote.length, `a saved deck, and the last one, with markup in its cards, its place and its labels: none reaches the page${wrote.length ? ' — ' + wrote.join('; ') : ''}`);

const nowhere = [];
for (const subj of ['forme', 'constructor']) for (const [what, change] of [['deck', d => { d.subject = subj; }], ['card', d => { d.cards.forEach(c => { c.subject = subj; }); }]]) {
  const B = poison('LAST_DECK_KEY', change);
  try { B.ev('resumeLastDeck(false)'); B.ev('showSetup()'); } catch (e) { nowhere.push(`${what} of ${subj}: ${e.message}`); }
  if (B.ev('subject') !== 'nouns') nowhere.push(`${what} of ${subj}: left in ${B.ev('subject')}`);
  B.w.close();
}
ok(!nowhere.length, `a last deck, or its cards, of a section with no page: nothing breaks${nowhere.length ? ' — ' + nowhere.join('; ') : ''}`);

// ---- The server's copy ----
const wild = J({ 'sostantivi-stats-v1': { v: { casa: null, pane: { seen: 3, wrong: 1 } }, e: Number.MAX_SAFE_INTEGER }, 'aggettivi-stats-v1': { v: 'x', e: 0 }, 'not-a-store': { v: {}, e: 0 }, 'frasi-stats-v1': null, constructor: { v: {}, e: 0 } });
const items = A.ev(`cleanItems(JSON.parse(${J(wild)}))`);
ok(J(items) === '{"sostantivi-stats-v1":{"v":{"pane":{"seen":3,"wrong":1}},"e":0}}', 'a damaged copy on the server: only the stores and records that make sense are merged, and no epoch that would win for ever');

// ---- A backup file ----
const R = boot({ 'sostantivi-stats-v1': J({ casa: { seen: 9, wrong: 0 } }), 'aggettivi-stats-v1': J({ bello: { seen: 2, wrong: 0 } }) });
R.w.alert = () => {}; R.w.confirm = () => true;
const file = data => J({ app: 'il-mazzo', version: 1, savedAt: '2026-12-01', data });
ok(R.ev(`restoreFromText(${J(file({ 'sostantivi-stats-v1': J({ casa: null, pane: { seen: PAY, wrong: 1 } }), 'mazzo-sync-meta-v1': J({ session: 'x'.repeat(43) }), 'someone-elses': '{}', 'flipcards-subject': 'constructor' }))})`) === true
   && R.w.localStorage.getItem('sostantivi-stats-v1') === '{"pane":{"seen":0,"wrong":1}}' && !R.w.localStorage.getItem('someone-elses') && !/x{43}/.test(R.w.localStorage.getItem('mazzo-sync-meta-v1') || '') && marks(R) === 0 && R.errors.length === 0,
   'a doctored backup: its damage is left out, and it can set neither the sign-in, nor another app’s data, nor a section that isn’t one');
const F = boot({ 'sostantivi-stats-v1': J({ casa: { seen: 9, wrong: 0 } }), 'aggettivi-stats-v1': J({ bello: { seen: 2, wrong: 0 } }) });
F.w.alert = () => {}; F.w.confirm = () => true;
const proto = Object.getPrototypeOf(F.w.localStorage), set = proto.setItem;
let puts = 0;
proto.setItem = function (k, v) { if (++puts === 2) throw new Error('QuotaExceededError'); return set.call(this, k, v); };
const went = F.ev(`restoreFromText(${J(file({ 'sostantivi-stats-v1': '{"pane":{"seen":1,"wrong":0}}', 'frasi-stats-v1': '{"x":{"seen":1,"wrong":0}}' }))})`);
proto.setItem = set;
ok(went === false && JSON.parse(F.w.localStorage.getItem('sostantivi-stats-v1')).casa.seen === 9 && JSON.parse(F.w.localStorage.getItem('aggettivi-stats-v1')).bello.seen === 2, 'a restore that runs out of room half-way puts back what was here');

// ---- Links ----
const lost = [];
for (const h of ['#/constructor', '#/__proto__', '#/toString', '#/hasOwnProperty', '#/italiano/constructor', '#/italiano/__proto__', '#/forme', '#/sostantivi/__proto__', '#/scene/constructor', '#/racconti/constructor/leggi', '#/%E0%A4%A', `#/${encodeURIComponent(PAY)}`, `#/sostantivi/${encodeURIComponent(PAY)}`]) {
  const B = boot({ 'flipcards-subject': 'nouns' }, w => w.history.replaceState(null, '', h));
  if (B.errors.length || marks(B) || !B.ev('opens(subject)') || B.d.querySelector('.container').dataset.view !== 'setup') lost.push(`${h}: ${B.errors[0] || 'nothing open'}`);
  B.w.close();
}
ok(!lost.length, `a link to #/constructor, #/__proto__, #/forme… opens the app as any unknown one does${lost.length ? ' — ' + lost.join('; ') : ''}`);
ok(boot({ 'flipcards-subject': 'constructor' }).errors.length === 0 && boot({ 'flipcards-subject': 'forme' }).errors.length === 0, 'and so does a last section that isn’t one');

// ---- Another site's frame ----
const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'app.js'), 'utf8'), at = src.indexOf('if (window.top !== window.self)');
const guard = src.slice(at, src.indexOf('\n  }\n', at) + 4), runGuard = window => { const document = { documentElement: { textContent: 'the page' } }; let stopped = false; try { new Function('window', 'document', guard)(window, document); } catch (e) { stopped = true; } return stopped && document.documentElement.textContent === ''; };
const me = { location: { origin: 'https://nassim55.github.io' } }, alone = { ...me }; alone.top = alone.self = alone;
const framed = { ...me, top: { get location() { throw new Error('SecurityError'); } } }; framed.self = framed;
const other = { ...me, top: { location: { origin: 'https://evil.example' } } }; other.self = other;
ok(at > 0 && at < src.indexOf('SUBJECTS') && runGuard(framed) && runGuard(other) && !runGuard(alone), 'inside another site’s page the app doesn’t start; in a window of its own it does');
done();
