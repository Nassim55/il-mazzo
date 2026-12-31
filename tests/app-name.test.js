// The app's name (Dec 31 2026, Nassim: Memento Vocabula, "remember the vocabulary", in Il Mazzo's place). It's said in
// app.js (APP_NAME), index.html and the manifest, which must agree; the old one shows nowhere. What it's kept under stays
// il-mazzo: a backup made before the change must still restore.
const fs = require('fs'), path = require('path');
const { boot, ok, done } = require('./harness');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const OLD = /il mazzo(?! salvato| in mano)/i;

const B = boot({ 'flipcards-subject': 'nouns' }), { d, ev } = B;
const name = ev('APP_NAME'), man = JSON.parse(read('manifest.webmanifest')), html = read('index.html');
ok(name === 'Memento Vocabula' && man.name === name && html.includes(`<title>${name} — `) && html.includes(`id="app-subtitle">${name} · `), `app.js, the page and the manifest all say ${name}`);
ok(name.startsWith(man.short_name) && html.includes(`apple-mobile-web-app-title" content="${man.short_name}"`) && man.short_name.length <= 12, `under the icon, ${man.short_name}: short enough not to be cut off`);
ok(d.querySelector('.mast-title').textContent === name && d.title === `${name} · Nouns`, 'the top of the page and its tab');

// nothing shown, read aloud or explained says the old name
const said = doc => [doc.title, doc.body.textContent, ...[...doc.querySelectorAll('[title], [aria-label], [placeholder]')].flatMap(e => ['title', 'aria-label', 'placeholder'].map(a => e.getAttribute(a) || ''))].filter(t => OLD.test(t)).map(t => t.slice(0, 80));
ok(said(d).length === 0, `the page never says Il Mazzo ${said(d).join(' | ')}`);
ok(ev('Object.values(SUBJECTS).every(s => !s.subtitle || s.subtitle.startsWith(`${APP_NAME} · `))') && !OLD.test(JSON.stringify(ev('GLOSS'))), 'nor any section, nor a label\'s slip');
const code = read('app.js').split('\n').filter(l => !/^\s*\/\//.test(l)).map(l => l.replace(/\s\/\/ .*$/, '')).filter(l => OLD.test(l) && !/OLD_LABELS = /.test(l));
ok(code.length === 0, `nor any line of the code but the one that reads old titles ${code.map(l => l.trim().slice(0, 80)).join(' | ')}`);

// kept under the old name, on purpose
ok(ev("storedLabel('Il Mazzo · My hand')") === `${name} · My hand`, 'a round kept under the old name is shown under the new one');
ok(ev('BACKUP_APP') === 'il-mazzo' && ev('buildBackup().app') === 'il-mazzo', 'a backup keeps its mark, so those made before still restore');
ok(/const CACHE = 'il-mazzo-v\d+'/.test(read('sw.js')), 'and the offline copy its prefix, so a new version clears the old ones away');
ok(B.errors.length === 0, 'no errors');
done();
