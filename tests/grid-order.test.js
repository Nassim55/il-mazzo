const { boot, ok, done } = require('./harness');
const { d, ev, errors, warns } = boot();
const chips = () => { ev('fillGrid()'); return [...d.querySelectorAll('.verb-chip')].map(c => c.dataset.noun); };   // the folded grid's tiles are made when it opens
const head = () => d.querySelector('.noun-grid-head .theme-eyebrow').textContent;
ok(warns.length === 0 && errors.length === 0, 'loads cleanly');
ok(JSON.stringify(chips()) === JSON.stringify(ev('NOUN_ITEMS.map(n => n.noun)')) && !/most common first/.test(head()), 'nouns: grid keeps its own order');
d.querySelector('#subject-toggle [data-subject="presente"]').click();
const all = chips(), isReg = new Set(ev('VERB_ITEMS.map(n => n.noun)')), reg = all.filter(k => isReg.has(k)), irr = all.filter(k => !isReg.has(k));
ok(JSON.stringify(all) === JSON.stringify(ev('VERB_ALL_ORDER')) && /most common first/.test(head()), `Present tense: grid in frequency order, regular and irregular together (${all.slice(0, 6).join(', ')}…), heading says so`);
ok(JSON.stringify(reg) === JSON.stringify(ev('VERB_FREQUENCY_ORDER')) && reg.indexOf('vedere') === 0 && reg.indexOf('sostituire') > 100, 'the regular verbs keep their own frequency order: vedere first; the old order is gone');
ok(JSON.stringify(irr) === JSON.stringify(ev('IRREG_FREQUENCY_ORDER')), 'the irregular verbs keep theirs, as before');
d.querySelector('#subject-toggle [data-subject="adjectives"]').click();
ok(JSON.stringify(chips()) === JSON.stringify(ev('adjData.map(a => a.it)')) && !/most common first/.test(head()), 'adjectives: grid keeps its own order');
// Selection is unaffected: theme + click still toggle the right verbs
d.querySelector('#subject-toggle [data-subject="presente"]').click();
ev("selectedNouns.clear(); deckTopics = []; updateReadout(); fillGrid();");
d.querySelector('.verb-chip[data-noun="vedere"]').dispatchEvent(new d.defaultView.MouseEvent('mousedown', { bubbles: true }));
d.dispatchEvent(new d.defaultView.MouseEvent('mouseup', { bubbles: true }));
ok(ev('[...selectedNouns]').join() === 'vedere' && !d.querySelector('.verb-chip[data-noun="vedere"]').classList.contains('unselected'), 'clicking a chip still selects that verb');
ok(errors.length === 0, 'no runtime errors');
done();
