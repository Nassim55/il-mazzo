const { boot, ok, done } = require('./harness');
// ---- Session A: some history in both subjects ----
const A = boot({
  'sostantivi-stats-v1': JSON.stringify({ pane: { seen: 4, wrong: 1 }, casa: { seen: 2, wrong: 0 } }),
  'sostantivi-assoc-v1': JSON.stringify({ pane: 'companion' }),
  'verbi-regolari-stats': JSON.stringify({ capire: { attempts: 6, wrongs: 2 } }),
  'verbi-regolari-assoc-v1': JSON.stringify({ capire: 'grasp' }),
  'flipcards-subject': 'verbs'
});
ok(A.d.title === 'Memento Vocabula · Present tense' && A.d.getElementById('app-subtitle').textContent === 'Memento Vocabula · Regular and irregular verbs', `the regular verbs open as Present tense: tab "${A.d.title}", subtitle "${A.d.getElementById('app-subtitle').textContent}"`);
const meta = A.d.getElementById('setup-meta').textContent.replace(/\s+/g, ' ').trim();
ok(/back up · restore ·\s?reset progress/.test(meta), `strip shows back up · restore · reset ("${meta}")`);
const backup = A.ev('buildBackup()');
ok(backup.app === 'il-mazzo' && ['flipcards-subject', 'sostantivi-stats-v1', 'sostantivi-assoc-v1', 'verbi-regolari-stats', 'verbi-regolari-assoc-v1', 'sostantivi-stats-v1:srs', 'verbi-regolari-stats:srs', 'presente-forme-stats-v1:hist'].every(k => k in backup.data) && Object.keys(backup.data).length === 8
   && backup.data['verbi-regolari-assoc-v1'].includes('grasp') && backup.data['flipcards-subject'] === 'presente' && !Object.keys(backup.data).some(k => k.startsWith('presente') && k !== 'presente-forme-stats-v1:hist'),
   `backup holds the 5 saved keys plus the review schedules seeded from them and the day's history I progressi starts — in Conjugations (the harness's mode) the forms' (Dec 2026) (${Object.keys(backup.data).join(', ')})`);
// The download itself (jsdom has no object URLs, so stub them and catch the click)
let downloaded = null;
A.w.URL.createObjectURL = () => 'blob:test'; A.w.URL.revokeObjectURL = () => {};
A.w.HTMLAnchorElement.prototype.click = function () { downloaded = this.download; };
A.d.getElementById('backup-progress').click();
ok(/^memento-vocabula-backup-\d{4}-\d{2}-\d{2}\.json$/.test(downloaded || ''), `"back up" downloads ${downloaded}`);

// ---- Session B: a renamed file in a browser with separate storage (starts empty) ----
const B = boot();
const metaB = B.d.getElementById('setup-meta');
ok(!metaB.classList.contains('empty') && /No noun progress logged yet/.test(metaB.textContent) && !B.d.getElementById('reset-stats') && !!B.d.getElementById('restore-progress'),
   'empty file: strip still visible with "restore" (no reset link)');
const text = JSON.stringify(backup);
B.w.alert = () => {};
B.w.confirm = () => false;
ok(B.ev(`restoreFromText(${JSON.stringify(text)})`) === false && ['sostantivi-stats-v1','sostantivi-assoc-v1','verbi-regolari-stats','verbi-regolari-assoc-v1'].every(k => B.w.localStorage.getItem(k) === null) && B.ev('subject') === 'nouns', 'cancelling the confirmation changes nothing');
let alerted = ''; B.w.alert = m => { alerted = m; };
ok(B.ev(`restoreFromText('{"hello": 1}')`) === false && /isn't a Memento Vocabula backup/.test(alerted), 'a non-backup file is refused with a clear message');
B.w.confirm = () => true;
const tampered = JSON.parse(text); tampered.data['some-other-site'] = '{"x":1}'; tampered.data['sostantivi-assoc-v1'] = JSON.stringify({ pane: 'companion' });
tampered.data['flipcards-subject'] = 'verbs';   // as a backup from before Presente (Dec 2026) has it
ok(B.ev(`restoreFromText(${JSON.stringify(JSON.stringify(tampered))})`) === true, 'restore accepted');
ok(B.w.localStorage.getItem('some-other-site') === null, 'unknown keys in the file are ignored');
ok(B.ev('subject') === 'presente' && B.d.getElementById('app-title').textContent === 'Present tense', 'last-used subject restored: an old backup\'s regular verbs open Present tense');
ok(/1\/250 practised/.test(B.d.getElementById('setup-meta').textContent), 'verb progress restored in the strip (1 of Present tense\'s 250 verbs)');
ok(JSON.parse(B.w.localStorage.getItem('verbi-regolari-stats')).capire.attempts === 6, 'verb stats restored in their original format');
B.d.querySelector('#subject-toggle [data-subject="nouns"]').click();
ok(/2\/1697 practised · 1 with errors logged/.test(B.d.getElementById('setup-meta').textContent.replace(/\s+/g, ' ')), 'noun progress restored');
B.ev("selectedNouns = new Set(['pane']); updateReadout();"); B.d.getElementById('start-btn').click();
B.d.getElementById('answer').value = 'il pane'; B.d.getElementById('submit').click();
ok(B.d.querySelector('.assoc-text')?.textContent === 'companion', 'noun association restored and shown after answering');
ok(A.errors.length === 0 && B.errors.length === 0 && A.warns.length === 0 && B.warns.length === 0, 'no runtime errors or warnings');
done();
