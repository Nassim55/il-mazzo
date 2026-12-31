// Memento Vocabula as an iPhone app (trial, Dec 2026): the website's own files, exactly those the deploy publishes
// (site-files.txt), copied into www/ for Capacitor, with native.js loaded first. The site itself is untouched.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(__dirname, 'www');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out);
const files = fs.readFileSync(path.join(root, 'site-files.txt'), 'utf8').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
for (const f of files) fs.cpSync(path.join(root, f), path.join(out, f), { recursive: true });
fs.copyFileSync(path.join(__dirname, 'native.js'), path.join(out, 'native.js'));
const page = path.join(out, 'index.html');
const html = fs.readFileSync(page, 'utf8');
const first = html.indexOf('<script src="data.js');
if (first < 0) throw new Error('index.html: no data.js script tag to put native.js before');
fs.writeFileSync(page, `${html.slice(0, first)}<script src="native.js"></script>\n${html.slice(first)}`);
console.log(`www: ${files.length} entries from site-files.txt, plus native.js`);
