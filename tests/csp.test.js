// The page's security policy (Nov 2026): only this site's own scripts run, plus Google's sign-in; data
// goes only to this site, the sync API and Google's sign-in. Since Dec 2026 the scripts are files of
// their own (data.js, app.js), so the policy names no hash and nothing inline may run at all.
const { ok, done } = require('./harness');
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const meta = /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(html);
ok(!!meta, 'the page carries a Content-Security-Policy');
const policy = Object.fromEntries((meta ? meta[1] : '').split(';').map(d => d.trim().split(/\s+/)).filter(d => d[0]).map(([k, ...v]) => [k, v]));
const scripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
ok(scripts.length === 3 && scripts.every(([, attrs, body]) => /^ src="(data|scenes|app)\.js\?v=[^"]+"$/.test(attrs) && !body.trim()),
   'three scripts, all this site\'s own files (data.js, scenes.js since Dec 12 2026, then app.js) — nothing written into the page');
ok((policy['script-src'] || []).join(' ') === "'self' https://accounts.google.com/gsi/client",
   "scripts: this site's files and Google's sign-in — no hash, nothing inline");
ok((policy['connect-src'] || []).join(' ') === "'self' https://il-mazzo-sync.il-mazzo.workers.dev https://accounts.google.com/gsi/", 'data goes only to this site, the sync API and Google\'s sign-in');
ok(policy['object-src'] && policy['object-src'][0] === "'none'" && policy['base-uri'].join() === "'none'" && policy['form-action'].join() === "'none'" && policy['default-src'].join() === "'none'" && (policy['frame-src'] || []).join() === 'https://accounts.google.com/gsi/',
   'anything not named is refused: no plug-ins, no rebasing links, no forms sent anywhere (Dec 2026), frames only for Google\'s sign-in');
ok(!/\son[a-z]+="/.test(html), 'no onclick-style attributes in the markup (the policy would block them)');
ok(!/\son[a-z]+=\\?["']/.test(fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8').replace(/\/\/[^\n]*/g, '')),
   'none written by the code either');
done();
