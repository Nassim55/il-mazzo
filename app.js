// Il Mazzo's code. index.html loads data.js first (the word data, notes, origins and stories), then this
// file; a "→ data.js: NAME" line marks where a block of data sat before the split (Dec 2026).

  // → data.js: NOUN_ITEMS

  // ===== Notes for every noun (Nov 2026, in batches, most common first) =====
  // → data.js: NOUN_NOTES
  for (const n of NOUN_ITEMS) if (!n.note && Object.prototype.hasOwnProperty.call(NOUN_NOTES, n.noun)) n.note = NOUN_NOTES[n.noun];

  // ===== Frequency ranking — 1 = the most common of the deck's nouns =====
  // → data.js: NOUN_FREQUENCY_ORDER
  function rankOf(noun) { return frequencyRank[noun] ?? Infinity; }

  // The setup grid's order: sections with chipOrder 'frequency' (the verbs) show the
  // most common first; the others keep their own grouping. Display order only.
  function gridItems() {
    if (SUBJECTS[subject].chipOrder !== 'frequency') return nounData;
    return nounData.slice().sort((a, b) => rankOf(a.noun) - rankOf(b.noun));
  }
  function gridChipsHTML() {   // a tile per word, lit when it's in your deck
    const isVerbs = isVerbSubject();
    return gridItems().map(n => { const sh = chipShadeAttrs(n.noun); return `
          <button type="button" class="verb-chip${selectedNouns.has(n.noun) ? '' : ' unselected'}${sh.cls}" data-noun="${n.noun}"${sh.attrs}>
            <div class="verb-chip-mark">●</div>
            <div class="verb-chip-italian">${n.display || n.noun}</div>
            <div class="verb-chip-english">${isVerbs ? n.en.split(' / ').map(m => `<span class="meaning">${m}</span>`).join('&nbsp;/ ') : n.en}</div>
          </button>
        `; }).join('');
  }
  // A map section's grid (Every noun, one by one) is folded away and hidden: its tiles are made when the fold opens,
  // not on every redraw of the page — two-thirds of the nouns page's elements, Dec 2026. The fold's toggle calls this.
  function fillGrid() {
    const grid = document.getElementById('verb-grid');
    if (!grid || !grid.dataset.lazy) return;
    delete grid.dataset.lazy;
    grid.innerHTML = gridChipsHTML();
  }
  function compareFrequency(a, b) { return (rankOf(a) - rankOf(b)) || a.localeCompare(b); }

  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // Normalize: lowercase, strip accents, turn apostrophes into spaces (so "l'amico"
  // and "l amico" both compare equal), collapse whitespace.
  function normalize(s) {
    return s.toLowerCase().trim()
      .replace(/[àáâã]/g, 'a')
      .replace(/[èéêë]/g, 'e')
      .replace(/[ìíîï]/g, 'i')
      .replace(/[òóôõö]/g, 'o')
      .replace(/[ùúûü]/g, 'u')
      .replace(/ç/g, 'c')   // English façade (Dec 2026): Italian never has it
      .replace(/[`'´’]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // Italian definite articles (singular + plural — covers all the wrong guesses
  // a learner might plausibly type). After normalize() the apostrophe in "l'"
  // is gone, so the bare "l" form covers it.
  const ARTICLES = ["il", "lo", "la", "l", "i", "gli", "le", "un", "uno", "una"];

  // Returns { correct, reason? } where reason is 'missing-article' or 'wrong-article'
  function checkAnswer(rawGuess, card) {
    const tidy = s => normalize(s).replace(/\s+/g, ' ');
    const guess = tidy(rawGuess);
    const correct = tidy(card.italian);
    const bare = correct.replace(/^(il|lo|la|i|gli|le|l)\s+/, '');   // the noun without its article: one word, or a few (il fine settimana)

    if (guess === '') return { correct: false };
    if (guess === correct || (card.alts || []).some(a => tidy(a) === guess)) return { correct: true };
    if (guess === bare) return { correct: false, reason: 'missing-article' };

    const m = guess.match(/^(\S+)\s+(.+)$/);
    if (m && ARTICLES.includes(m[1]) && m[2] === bare) {
      return { correct: false, reason: 'wrong-article' };
    }
    return { correct: false };
  }

  // ===== Italian → English checking =====
  // Lenient on purpose: "the/a/an" is optional, bracketed qualifiers are ignored,
  // each slash-separated meaning counts ("the rock/cliff" accepts rock or cliff),
  // and punctuation, hyphens and spacing don't matter (band-aid = band aid = bandaid).
  function englishCore(s) {
    return normalize(s)
      .replace(/\([^)]*\)/g, ' ')
      .replace(/[^a-z0-9\/ ]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^(the|a|an) /, '');
  }

  function compactEnglish(s) {
    return s.replace(/[\s\/]/g, '');
  }

  function checkEnglish(rawGuess, card) {
    const guess = englishCore(rawGuess);
    if (guess === '') return { correct: false };
    const core = englishCore(card.english);
    const alternatives = [core, ...core.split('/').map(p => p.trim().replace(/^(the|a|an) /, ''))];
    const g = compactEnglish(guess);
    return { correct: alternatives.some(a => a && compactEnglish(a) === g) };
  }

  // ===== Verb answer checking and pronunciation (ported from the verb game) =====
  // Same logic as verbi-regolari.html; only normalize/checkAnswer were renamed so
  // they don't clash with the noun versions.
  function normalizeVerb(s) {
    return s.toLowerCase().trim()
      .replace(/[àáâã]/g, 'a')
      .replace(/[èéêë]/g, 'e')
      .replace(/[ìíîï]/g, 'i')
      .replace(/[òóôõö]/g, 'o')
      .replace(/[ùúûü]/g, 'u')
      .replace(/[`'´’]/g, '')
      .replace(/[.!?,;]+$/, '')
      .replace(/\s+/g, ' ');
  }

  // ===== English answer variants (for reverse-direction mode) =====
  // Iteratively generates all reasonable phrasings a user might type for a given
  // English prompt. Handles he/she, you (pl), optional (reside)/(music) clarifications,
  // and optional "to" for infinitives.
  // Splits "I leave (behind) / let" into ["I leave (behind)", "I let"], carrying the
  // subject (or infinitive "to") over to alternatives that don't repeat it.
  // " / " with spaces separates meanings; "he/she" (no spaces) is left intact.
  const SUBJECT_RE = /^(you \(pl\)|he\/she|you|they|we|to|i)\s+/;
  function splitAlternatives(expected) {
    const parts = expected.split(' / ');
    if (parts.length === 1) return parts;
    const m = normalizeVerb(parts[0]).match(SUBJECT_RE);
    const subject = m ? m[1] : '';
    return parts.map((p, i) =>
      (i === 0 || !subject || SUBJECT_RE.test(normalizeVerb(p))) ? p : `${subject} ${p}`);
  }

  function acceptableEnglishAnswers(expected) {
    // Seed with the full answer, a no-space-slash version, and each meaning on its own.
    let variants = new Set([
      normalizeVerb(expected),
      normalizeVerb(expected.replace(/ \/ /g, '/')),
      ...splitAlternatives(expected).map(normalizeVerb)
    ]);
    let grew = true;
    while (grew) {
      grew = false;
      const snapshot = [...variants];
      for (const v of snapshot) {
        // he/she → he, she, she/he, he or she
        if (v.includes('he/she')) {
          for (const sub of ['he', 'she', 'she/he', 'he or she']) {
            const nv = v.replace('he/she', sub);
            if (!variants.has(nv)) { variants.add(nv); grew = true; }
          }
        }
        // you (pl) → you, you all, y'all, yall
        if (v.includes('you (pl)')) {
          for (const sub of ['you', 'you all', 'yall']) {
            const nv = normalizeVerb(v.replace('you (pl)', sub));
            if (!variants.has(nv)) { variants.add(nv); grew = true; }
          }
        }
        // Strip parenthetical clarifications like "(reside)", "(music)"
        const stripped = v.replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
        if (stripped && stripped !== v && !variants.has(stripped)) {
          variants.add(stripped); grew = true;
        }
        // …or type the bracketed words without brackets: "try (to)" → "try to"
        const unwrapped = v.replace(/\((?!pl\))([^)]*)\)/g, '$1').replace(/\s+/g, ' ').trim();
        if (unwrapped !== v && !variants.has(unwrapped)) {
          variants.add(unwrapped); grew = true;
        }
        // "to X" ↔ "X"
        if (v.startsWith('to ')) {
          const noTo = v.slice(3);
          if (!variants.has(noTo)) { variants.add(noTo); grew = true; }
        }
      }
    }
    return variants;
  }

  // Which pronouns are valid for each person key.
  // lui covers lui/lei/egli/ella; loro covers loro/essi/esse.
  const validPronounsFor = {
    io: ["io"],
    tu: ["tu"],
    lui: ["lui", "lei", "egli", "ella"],
    noi: ["noi"],
    voi: ["voi"],
    loro: ["loro", "essi", "esse"]
  };

  const ALL_PRONOUNS = ["io", "tu", "lui", "lei", "egli", "ella", "noi", "voi", "loro", "essi", "esse"];
  const pronounRegex = new RegExp(`^(${ALL_PRONOUNS.join("|")})\\s+(.+)$`);

  // Returns { correct: bool, reason?: 'wrong-pronoun' }
  // Pronoun is optional — but if typed, it must match the card's person.
  // (Ported from the verb game's checkAnswer; direction now comes from the engine.)
  // Adjectives (ported): any accepted form counts, and the form you typed is echoed back.
  // Italian → English accepts any of the meanings ('tall · high' → tall or high).
  function checkAdjAnswer(rawGuess, card, itToEn) {
    if (itToEn) return checkEnglish(rawGuess, { english: card.english.replace(/ · /g, '/') });
    const guess = normalizeAdj(rawGuess);
    const match = card.accepted.find(a => normalizeAdj(a) === guess);
    return { correct: guess !== '' && !!match, match };
  }

  function checkVerbAnswer(rawGuess, card, itToEn) {
    // Italian → English (reverse) uses variant-based matching for lenient English input.
    if (itToEn) {
      const uk = s => s.replace(/iz(e|es|ed|ing)\b/g, 'is$1');   // organise = organize, recognise = recognize
      const guess = uk(normalizeVerb(rawGuess));
      if (!guess) return { correct: false };
      return { correct: [...acceptableEnglishAnswers(card.english)].some(a => uk(a) === guess) };
    }
    const guess = normalizeVerb(rawGuess);
    const correct = normalizeVerb(card.italian);
    // Infinitive mode — no pronoun handling
    if (!card.person) {
      return { correct: guess !== '' && guess === correct };
    }
    const m = guess.match(pronounRegex);
    if (m) {
      const typedPronoun = m[1];
      const verbPart = m[2];
      if (!validPronounsFor[card.person].includes(typedPronoun)) {
        return { correct: false, reason: 'wrong-pronoun' };
      }
      return { correct: verbPart === correct };
    }
    return { correct: guess !== '' && guess === correct };
  }

  // ===== Italian syllabifier and stress marker =====
  // Computes dictionary-style pronunciation like "ri·pè·te·re" for any regular form.

  const ITALIAN_VOWELS = 'aeiou';
  const STRONG_VOWELS = 'aeo';
  const WEAK_VOWELS = 'iu';
  const STRESS_MAP = { a: 'à', e: 'è', i: 'ì', o: 'ò', u: 'ù' };

  function isVowel(c) { return ITALIAN_VOWELS.includes(c); }
  function isStrong(c) { return STRONG_VOWELS.includes(c); }
  function isWeak(c) { return WEAK_VOWELS.includes(c); }

  // Can this consonant cluster start a syllable in Italian?
  function isValidOnset(cluster) {
    const n = cluster.length;
    if (n <= 1) return true;
    if (n === 2) {
      const c1 = cluster[0], c2 = cluster[1];
      if (c1 === c2) return false;                                   // no geminates as onset
      if (c1 === 's' && 'pctdfmnbgvhz'.includes(c2)) return true;    // impure s
      if ('pbtdcgfv'.includes(c1) && 'lr'.includes(c2)) return true; // obstruent + liquid
      if (cluster === 'gn' || cluster === 'gl' || cluster === 'ch' || cluster === 'gh') return true;
      return false;
    }
    if (n === 3) {
      // str, spr, spl, scr, sdr, sfr, sgl, sbr…
      if (cluster[0] === 's' && 'pctdfbg'.includes(cluster[1]) && 'lr'.includes(cluster[2])) return true;
      if (cluster === 'sch' || cluster === 'sgh') return true;   // ri·schio
      return false;
    }
    return false;
  }

  // Split a run of 3+ vowels into syllabic chunks (rightward-greedy diphthong).
  function splitVowelGroup(vg) {
    if (vg.length <= 2) return [vg];
    const chunks = [];
    let rem = vg;
    while (rem.length > 2) {
      const v2 = rem[rem.length - 2], v3 = rem[rem.length - 1];
      if (isWeak(v2) || isWeak(v3)) {
        chunks.unshift(rem.slice(-2));   // last two form a diphthong
        rem = rem.slice(0, -2);
      } else {
        chunks.unshift(rem.slice(-1));   // strong+strong = hiatus, split off last
        rem = rem.slice(0, -1);
      }
    }
    if (rem) chunks.unshift(rem);
    return chunks;
  }

  function syllabify(word) {
    const w = word.toLowerCase();
    if (!w) return [];

    // Segment into V-runs and C-runs.
    const segs = [];
    let i = 0;
    while (i < w.length) {
      const isV = isVowel(w[i]);
      const start = i;
      while (i < w.length && isVowel(w[i]) === isV) i++;
      segs.push({ type: isV ? 'V' : 'C', str: w.slice(start, i) });
    }

    // Expand long vowel runs into diphthong-sized chunks.
    const expanded = [];
    for (const s of segs) {
      if (s.type === 'V') {
        for (const chunk of splitVowelGroup(s.str)) expanded.push({ type: 'V', str: chunk });
      } else {
        expanded.push(s);
      }
    }

    // Build syllables using the maximal-onset principle.
    const sylls = [];
    let cur = '';
    let k = 0;
    if (expanded.length && expanded[0].type === 'C') {
      cur = expanded[0].str;
      k = 1;
    }
    while (k < expanded.length) {
      const s = expanded[k];
      if (s.type === 'V') {
        // If cur already ends in a vowel, we're at a hiatus boundary — push and start fresh.
        if (cur && isVowel(cur[cur.length - 1])) {
          sylls.push(cur);
          cur = '';
        }
        cur += s.str;
      } else {
        const cons = s.str;
        const hasMore = k + 1 < expanded.length;
        if (!hasMore) {
          cur += cons;
        } else {
          // Find the maximal suffix of cons that's a valid onset.
          let onset = 0;
          for (let j = 1; j <= cons.length; j++) {
            if (isValidOnset(cons.slice(-j))) onset = j;
            else break;
          }
          if (onset === 0) {
            cur += cons;
            sylls.push(cur);
            cur = '';
          } else {
            cur += cons.slice(0, cons.length - onset);
            sylls.push(cur);
            cur = cons.slice(-onset);
          }
        }
      }
      k++;
    }
    if (cur) sylls.push(cur);
    return sylls;
  }

  // Add a grave accent to the stressed vowel of a syllable.
  // For diphthongs: mark the first strong vowel; else the last vowel.
  function markStressInSyllable(syl) {
    const vidx = [];
    for (let i = 0; i < syl.length; i++) if (isVowel(syl[i])) vidx.push(i);
    if (!vidx.length) return syl;
    let idx;
    if (vidx.length === 1) {
      idx = vidx[0];
    } else {
      const strong = vidx.filter(i => isStrong(syl[i]));
      idx = strong.length ? strong[0] : vidx[vidx.length - 1];
    }
    const marked = STRESS_MAP[syl[idx]] || syl[idx];
    return syl.slice(0, idx) + marked + syl.slice(idx + 1);
  }

  // Pronounce a form. Person is null for infinitives.
  // opts.isInfinitive + opts.isSdrucciola choose stress for the infinitive.
  function pronounceForm(form, person, opts) {
    opts = opts || {};
    const sylls = syllabify(form);
    const n = sylls.length;
    if (n === 0) return form;

    let stressIdx;
    if (opts.isInfinitive) {
      stressIdx = (opts.isSdrucciola && n >= 3) ? n - 3 : Math.max(0, n - 2);
    } else if (person === 'loro' && n >= 3) {
      stressIdx = n - 3; // antepenultimate (sdrucciola pattern for 3rd plural)
    } else {
      stressIdx = Math.max(0, n - 2); // penultimate
    }

    sylls[stressIdx] = markStressInSyllable(sylls[stressIdx]);
    return sylls.join('·');
  }


  // Cards for the selected items. Every card has a unique `key` and the `noun`
  // (item key) it belongs to: a noun gives one card, a verb six (or one for its
  // infinitive). Stats, notes, associations and ranks all hang off the item key.
  function buildDeck() {
    const cards = [];
    const keys = playableKeys();
    for (const n of nounData) {
      if (!keys.has(n.noun)) continue;
      cards.push(...cardsForItem(n));
    }
    return cards;
  }

  function cardsForItem(n) {
    if (n.pp && n.pp.conj && ppMode === 'coniugazioni') return ppConjCards(n);   // Participi, every person
    if (isPhraseSubject()) {
      const p = n.phrase;
      return [{ key: p.key, noun: p.key, english: p.en, italian: p.it, accepted: [p.it, ...p.itAlts],
                englishAll: [...p.en.split(' / '), ...p.enAlts], reg: p.reg, note: n.note || null, example: n.example || null, exampleWord: n.exampleWord || null, natural: n.natural || null, sentPerson: n.person || null, type: n.type || null,
                rule: n.rule || null, ownRule: n.ownRule || null, swapRule: n.swapRule || null, swapKeys: n.swapKeys || null,
                num: !!p.num, mech: !!n.mech, mechPrompt: n.mechPrompt || null, sub: n.sub || null, pp: n.pp || null,
                ...(n.pair ? { pair: n.pair, number: n.number } : {}) }].flatMap(c => {   // Preposizioni's articolate: one of a pair
        if (!n.pl) return [c];
        const pl = { ...c, key: `${c.key}|pl`, english: n.pl.en, italian: n.pl.it, accepted: [n.pl.it, ...n.pl.itAlts], englishAll: [n.pl.en, ...n.pl.enAlts],
                     note: n.pl.note, mechPrompt: n.pl.mechPrompt, sentPerson: n.pl.person, number: 'pl' };
        const on = activeNumbers();
        return [...(on.includes('sg') ? [{ ...c, number: 'sg' }] : []), ...(on.includes('pl') ? [pl] : [])];
      });
    // (A sentence's subject is sentPerson, never person: a card with a person is a verb card everywhere else —
    //  the missed list, the pronoun hint, answer checking)
    }
    if (isAdjSubject()) {
      const a = n.adj;
      if (adjMode === 'dictionary') {
        return [{ key: `${a.it}|dict`, noun: a.it, english: a.en, italian: a.it, type: a.type,
                  accepted: acceptedForms(a), cue: null, note: n.note || null }];
      }
      const slots = a.type === 'inv' ? ['all'] : a.type === '2' ? ['sg', 'pl'] : ['msg', 'fsg', 'mpl', 'fpl'];
      return slots.map((slot, i) => ({
        key: `${a.it}|${slot}`, noun: a.it, english: a.en, italian: ADJ_FORMS[a.it][i], type: a.type,
        accepted: [ADJ_FORMS[a.it][i], ...(ADJ_ALT_FORMS[`${a.it}|${slot}`] || [])], cue: ADJ_CUES[slot], note: n.note || null
      }));
    }
    if (!isVerbSubject()) {
      return [{ key: n.noun, english: n.en, italian: n.it, alts: n.alts || null, noun: n.noun, gender: n.g, note: n.note || null }];
    }
    const v = n.verb;
    if (verbMode === 'infinitives') {
      const isEre = v.it.endsWith('ere');
      const pron = (v.pronMap && v.pronMap.it) || pronounceForm(v.it, null, { isInfinitive: true, isSdrucciola: isEre && !v.piana });
      return [{ key: `${v.it}|inf`, noun: v.it, english: v.en, italian: v.it, person: null,
                pronounLabel: '', verbMeaning: v.en, pron, note: n.note || null }];
    }
    return (formPick ? personOrder.filter(p => formPick.has(formKey(v.it, p))) : activePersons()).map(p => ({
      key: `${v.it}|${p}`, noun: v.it, english: v.prompts[p], italian: v.conj[p], person: p,
      pronounLabel: personLabel[p], verbMeaning: v.en,
      pron: (v.pronMap && v.pronMap[p]) || pronounceForm(v.conj[p], p),
      note: n.note || null
    }));
  }

  // How many cards each selected item contributes
  function cardsPerItem() {
    return isVerbSubject() && verbMode === 'conjugations' ? activePersons().length : 1;
  }

  // ===== State =====
  let selectedNouns = new Set();
  let deck = [];
  let index = 0;
  let score = 0;
  let streak = 0;
  let bestStreak = 0;
  let answered = false;
  // Session layers (all cleared when returning to setup):
  //   sessionPool    — every card from the setup selection. Fixed for the session;
  //                    it's the universe the Focus list and Deck size dropdown draw from.
  //   sessionMaxDeck — the priority set: the setup-capped shuffle at first, or the
  //                    last mid-game Focus pick. Growing the deck pulls from here first.
  //   deck           — the cards actually in play right now.
  // Play again & Reshuffle replay the current deck in a new order.
  let sessionPool = null;
  let sessionMaxDeck = null;
  let sessionFocused = false; // true once a mid-game Focus has been applied
  // Cards missed (wrong or skipped) in the current round, by card key. An "I was
  // right" override takes a card back out. Drives "Practise the ones I missed".
  let roundMissed = new Map();
  let sessionIsReview = false;  // true while replaying a round's missed cards
  // A quick round of the missed cards (Dec 2026, Nassim: option D of the canvas "Il Mazzo — practise the
  // missed, just once"): a detour that leaves the deck alone. `detour` holds the finished round while the
  // quick one plays; its end brings that round's summary back, the cards now right ticked (`missedFixed`).
  let detour = null;
  let missedFixed = new Set();
  // The round's dots (Dec 2026, Nassim: the progress line as circles, one a card — olive if right, red if missed,
  // the map squares' colours — and a done one tapped shows that card's back again). By deck position:
  // { key, miss, free (a new word's free look), back (the card as it was left, ids stripped) }.
  let roundLog = [];
  let peekAt = -1;   // the position whose back is showing over the round, or -1
  // The round's topics on its end card (Dec 2026): whether each word was known, noted just before its first answer of the
  // round ('section|key' → true or false), so the end card can ring the words that became known and give the % before.
  // In memory only; a quick round of the missed keeps its round's notes.
  let roundBefore = new Map();
  // Ripasso del giorno: a mixed review of everything due today, across sections
  let reviewMode = false;
  let reviewReturn = null;      // the section to go back to afterwards
  // How the setup subset is chosen: 'random' or 'frequent' (the N most common).
  // capMode is the setup choice (kept while the page is open); sessionPickMode
  // records what this session actually used, so Deck size grows the same way.
  let capMode = 'random';
  let capValue = '';      // the subset number, kept when returning to setup
  let sessionPickMode = 'random';
  // Presente opens on Infinitives only (Dec 2026, Nassim); the page default window.MAZZO_VERB_MODE is for the tests' harness,
  // which sets 'conjugations' so the suites that drill forms start there (tests/presente.test.js checks the real default)
  let verbMode = window.MAZZO_VERB_MODE === 'conjugations' ? 'conjugations' : 'infinitives';
  let formPick = null;   // a round of just these forms (form keys, `<verb>|<person>`: the map's and I progressi's buttons) — cardsForItem deals only them while startGame builds the deck
  let ppMode = 'participio';   // Participi (Dec 2026): 'participio' (ho preso, one card a verb) | 'coniugazioni' (every person)
  let adjMode = 'dictionary';     // adjectives: 'dictionary' (1 card) | 'forms' (every gender and number)  // verbs: 'conjugations' (6 cards per verb) | 'infinitives' (1)

  // Paint-selection state for the setup screen (null = not dragging)
  let dragMode = null;
  document.addEventListener('mouseup', () => { dragMode = null; });
  document.addEventListener('mouseleave', () => { dragMode = null; });

  // ===== Per-noun progress, persisted to localStorage =====
  // Shape: { [nounKey]: { seen: n, wrong: n } }
  // Practice direction: 'en-it' (English prompt, type the Italian with its
  // article) or 'it-en' (Italian prompt, type the English meaning). Lasts for
  // the page session. Each direction keeps its own progress, so easier
  // recognition practice doesn't dilute the article/gender stats.
  let direction = 'en-it';
  // The three directions: type the Italian, type the English, or hear the Italian
  // and type it ('listen'). Each keeps its own progress.
  const DIR_LABELS = {
    'en-it': { short: 'EN → IT', long: 'English → Italian' },
    'it-en': { short: 'IT → EN', long: 'Italian → English' },
    listen: { short: '🔊 Listening', long: 'Listening' }
  };
  let stats = {};   // loaded for the current subject and direction by applySubject()

  // Keys live in SUBJECTS. Verbs keep the verb game's own format
  // ({ attempts, wrongs }) on disk; in memory everything is { seen, wrong }.
  // Presente (Dec 2026) is the regular and irregular verbs together. Their history stays in the two stores it
  // always had — Verbi regolari's and Verbi irregolari's keys are never renamed: a section with `parts` reads its
  // parts' stores together and writes each word back to its own, so every store keeps its exact old meaning.
  const partKeys = {};
  function partOf(subj, key) {
    const parts = SUBJECTS[subj] && SUBJECTS[subj].parts;
    if (!parts) return subj;
    for (const p of parts) if ((partKeys[p] || (partKeys[p] = new Set(SUBJECTS[p].items.map(n => n.noun)))).has(key)) return p;
    return parts[0];
  }
  const storeParts = subj => SUBJECTS[subj].parts || [subj];
  // Dec 22 2026: the joined grammar sections work the same way. Two things verbs never needed: a card both parts have
  // (come stai? is in Set expressions and in Phrases) is written to both, and read from whichever is further on; and a part
  // may keep to one direction (partWays: the backwards verbs, always from the English, whatever Pronouns' switch says).
  const inPart = (p, key) => { return (partKeys[p] || (partKeys[p] = new Set(SUBJECTS[p].items.map(n => n.noun)))).has(key); };
  const partDir = (subj, p, dir) => (dir === 'it-en' && (SUBJECTS[subj].partWays || {})[p]) || dir;
  const furtherOn = (a, b) => (syncIsObj(a) && syncIsObj(b) && ((b.b || 0) > (a.b || 0) || (b.seen || 0) > (a.seen || 0)) ? b : a);
  function mergeParts(subj, read) {   // each word from its own part's store (a stray copy elsewhere never wins)
    const out = {};
    for (const p of SUBJECTS[subj].parts) for (const [k, v] of Object.entries(read(p))) {
      if (!(k in out)) out[k] = v;
      else if (partOf(subj, k) === p) out[k] = v;
      else if (inPart(p, k)) out[k] = furtherOn(out[k], v);
    }
    return out;
  }
  function splitParts(subj, all, read, write) {   // each word back to its part; what a store holds for other words stays
    for (const p of SUBJECTS[subj].parts) {
      const cur = read(p), before = JSON.stringify(cur);
      for (const k of Object.keys(cur)) if ((partOf(subj, k) === p || inPart(p, k)) && !(k in all)) delete cur[k];
      for (const [k, v] of Object.entries(all)) if (partOf(subj, k) === p || inPart(p, k)) cur[k] = v;
      if (JSON.stringify(cur) !== before) write(p, cur);   // a part with nothing new isn't written
    }
  }
  function statsKey() { return SUBJECTS[subject].statsKeys[direction]; }

  function loadStats() {
    if (SUBJECTS[subject].parts) return readStats(subject, direction);
    try {
      const raw = localStorage.getItem(statsKey());
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return {};
      if (SUBJECTS[subject].statsFormat === 'verb') {
        const out = {};
        for (const [k, s] of Object.entries(parsed)) out[k] = { seen: s.attempts || 0, wrong: s.wrongs || 0 };
        return out;
      }
      return parsed;
    } catch (e) {
      return {};
    }
  }

  function saveStats() {
    if (SUBJECTS[subject].parts) { splitParts(subject, stats, p => readStats(p, partDir(subject, p, direction)), (p, st) => writeStats(p, partDir(subject, p, direction), st)); return; }
    try {
      let data = stats;
      if (SUBJECTS[subject].statsFormat === 'verb') {
        data = {};
        for (const [k, s] of Object.entries(stats)) data[k] = { attempts: s.seen, wrongs: s.wrong };
      }
      localStorage.setItem(statsKey(), JSON.stringify(data));
      syncTouched();
    }
    catch (e) { /* quota full or disabled — silently ignore */ }
  }

  function writeStats(subj, dir, st) {   // { seen, wrong } → the section's own format on disk
    try {
      let data = st;
      if (SUBJECTS[subj].statsFormat === 'verb') { data = {}; for (const [k, x] of Object.entries(st)) data[k] = { attempts: x.seen, wrongs: x.wrong }; }
      localStorage.setItem(SUBJECTS[subj].statsKeys[dir], JSON.stringify(data));
      syncTouched();
    } catch (e) { /* quota full or disabled */ }
  }

  // ===== Spaced repetition: when each item is next due, per section and direction =====
  // One record per item: { b: box 1–7, d: the day it's next due, l: the day it last
  // changed }. Days are whole local days. A correct answer moves an item up a box
  // (at most once a day, so six right conjugations of one verb count once) and sends
  // it out 1, 2, 4, 8, 16, 32 or 64 days; a wrong answer drops it to box 1, due tomorrow.
  const SRS_INTERVALS = [0, 1, 2, 4, 8, 16, 32, 64];
  const SRS_MAX_BOX = 7;
const SRS_KNOWN_BOX = 4;   // a known word, right again, comes back in 8 days at the soonest
const RIPASSO_DOSE = 30;   // a day's Ripasso (Nov 2026): the rest of a backlog waits its turn over the coming days
  function today() {
    const now = Date.now();
    return Math.floor((now - new Date(now).getTimezoneOffset() * 60000) / 86400000);
  }
  // Kept while what it read stays the same (Dec 2026, quicker setup pages): figures worked out from your progress — Il mio
  // italiano, the bell's Ripasso count — were worked out afresh on every tap and every page. keptWhileSame(compute, idOf)
  // works one out again only when a store it read through lsGet (loadSrs, readStats, loadHist) holds something else, or
  // it's another day, or idOf(...args) says otherwise. What it returns is shared: callers only read it.
  var lsReads = null;   // the stores read while one is worked out (var: nothing to trip over if read before this line runs)
  function lsGet(key) {
    const v = localStorage.getItem(key);
    if (lsReads) lsReads.set(key, v);
    return v;
  }
  function keptWhileSame(compute, idOf = () => '') {
    let seen = null, value;
    return (...args) => {
      const id = `${today()}|${idOf(...args)}`;
      let same = !!seen && seen.id === id;
      try { if (same) for (const [k, v] of seen.reads) if (localStorage.getItem(k) !== v) { same = false; break; } } catch (e) { same = false; }
      if (same) {
        if (lsReads) for (const [k, v] of seen.reads) lsReads.set(k, v);   // one kept inside another: the outer one read these too
        return value;
      }
      const outer = lsReads, reads = lsReads = new Map();
      try { value = compute(...args); seen = { id, reads }; }
      finally { lsReads = outer; if (outer) for (const [k, v] of reads) outer.set(k, v); }
      return value;
    };
  }
  function srsKey(subj, dir) { return `${SUBJECTS[subj].statsKeys[dir]}:srs`; }
  function loadSrs(subj, dir) {
    if (SUBJECTS[subj].parts) return mergeParts(subj, p => loadSrs(p, partDir(subj, p, dir)));
    try { const o = JSON.parse(lsGet(srsKey(subj, dir)) || '{}'); return o && typeof o === 'object' ? o : {}; }
    catch (e) { return {}; }
  }
  function saveSrs(subj, dir, srs) {
    if (SUBJECTS[subj].parts) { splitParts(subj, srs, p => loadSrs(p, partDir(subj, p, dir)), (p, o) => saveSrs(p, partDir(subj, p, dir), o)); return; }
    try { localStorage.setItem(srsKey(subj, dir), JSON.stringify(srs)); syncTouched(); } catch (e) { /* storage full */ }
  }
  // Any section's progress, in the common { seen, wrong } shape
  function readStats(subj, dir) {
    if (SUBJECTS[subj].parts) return mergeParts(subj, p => readStats(p, partDir(subj, p, dir)));
    try {
      const parsed = JSON.parse(lsGet(SUBJECTS[subj].statsKeys[dir]) || '{}') || {};
      if (SUBJECTS[subj].statsFormat !== 'verb') return parsed;
      const out = {};
      for (const [k, s] of Object.entries(parsed)) out[k] = { seen: s.attempts || 0, wrong: s.wrongs || 0 };
      return out;
    } catch (e) { return {}; }
  }
  // History from before the schedule existed: weak items come due now, solid ones are
  // spread over the coming days (spread by name, so it's the same on every load)
  function spreadDays(key, span) {
    let h = 0;
    for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return span > 0 ? h % (span + 1) : 0;
  }
  function seedRecord(key, s, t) {
    const rate = s.wrong / s.seen;
    if (s.wrong > 0 && rate >= 0.25) return { b: 1, d: t, l: null };
    if (s.wrong > 0) return { b: 2, d: t + spreadDays(key, 2), l: null };
    const b = s.seen >= 3 ? 4 : 3;
    return { b, d: t + 1 + spreadDays(key, SRS_INTERVALS[b] - 1), l: null };
  }
  function seedSrs(subj, dir) {
    const srs = loadSrs(subj, dir), t = today();
    let added = false;
    for (const [k, s] of Object.entries(readStats(subj, dir))) {
      if (!srs[k] && s.seen > 0) { srs[k] = seedRecord(k, s, t); added = true; }
    }
    if (added) saveSrs(subj, dir, srs);
    return srs;
  }
  let lastSrsChange = null;   // so "I was right" can undo a demotion
  function srsAnswer(subj, dir, key, correct, logIt = true) {   // logIt false: the schedule moves, the record towards knowing it doesn't
    const srs = loadSrs(subj, dir), t = today();
    if (!srs[key]) {   // first time on the schedule: start from any earlier history
      const s = readStats(subj, dir)[key];
      if (s && s.seen > 0) srs[key] = seedRecord(key, s, t);
    }
    const prev = srs[key] ? { ...srs[key] } : null;
    const r = srs[key] ? { ...srs[key] } : { b: 0, d: t, l: null };
    const sBefore = readStats(subj, dir)[key], wasKnown = !!prev && knowState(prev, sBefore).known;
    if (logIt && typeof r.rd !== 'number') r.rd = knowState(r, sBefore).days;   // days right: counted from now on, from the estimate
    const firstToday = r.l !== t;
    if (correct) {
      if (firstToday) { r.b = Math.min(r.b + 1, SRS_MAX_BOX); r.d = t + SRS_INTERVALS[r.b]; }
    } else {
      r.b = 1;
      r.d = t + 1;
    }
    r.l = t;
    if (logIt) r.h = `${r.h || ''}${correct ? 1 : 0}`.slice(-KNOW_LOG);   // the last 20 answers, for knowState
    if (logIt && correct && r.rl !== t) { r.rd += 1; r.rl = t; }   // a new day with a right answer
    if (correct && firstToday && r.b < SRS_KNOWN_BOX && knowState(r, readStats(subj, dir)[key]).known) {   // a word you know skips the short gaps (Nov 2026)
      r.b = SRS_KNOWN_BOX;
      r.d = t + SRS_INTERVALS[r.b];
    }
    if (logIt) {   // the day it became known (Dec 2026, for I progressi's Gained): set as it turns known, gone if it stops being known
      const s = sBefore || { seen: 0, wrong: 0 };
      const isKnown = knowState(r, { seen: (s.seen || 0) + 1, wrong: (s.wrong || 0) + (correct ? 0 : 1) }).known;   // the stats as they'll be after this answer
      if (!isKnown) delete r.kd;
      else if (!wasKnown) r.kd = t;
    }
    srs[key] = r;
    saveSrs(subj, dir, srs);
    lastSrsChange = { subj, dir, key, prev };
  }
  // Knowing a word — not the schedule's question (when to see it again) but your track record. Every answer
  // counts, any day, any deck; answers from before the log (r.h) come from your totals and fill the rest of the 10.
  // Knowing a word (Nov 2026: the last 20 answers, and 3 different days; eased Dec 17 2026). Known when it's right at
  // least 5 times; wrong no more than 3 of the last 10 answers; with no three mistakes in a row (unless 3 right since);
  // wrong no more than 1 time in 3 over the last 20 answers (applied once more than 10 are logged — below that the
  // last-10 rule already caps it); and right on at least 3 different days, so one long sitting doesn't make a word known.
  // Mistakes older than the last 20 answers are forgotten. Days are counted in r.rd (r.rl: the last day
  // counted). Records from before that are estimated: the Ripasso box (up one a day with a right answer,
  // back to 1 after a mistake), less one if the word was ever missed — at least 3 if known by the old rule.
  const KNOW_WINDOW = 10, KNOW_LOG = 20, KNOW_MIN_RIGHT = 5, KNOW_AT = 0.7, KNOW_RUN = 3, KNOW_BACK = 3, KNOW_MAX_WRONG = 1 / 3, KNOW_DAYS = 3;
  const NEVER_TRIED = Object.freeze({ n: 0, right: 0, pct: 0, blocked: false, often: false, days: 0, known: false, why: '' });
  function knowState(r, s) {
    if (!r && !(s && s.seen > 0)) return { ...NEVER_TRIED };   // never answered: what the rest works out to, without the work (most of the deck, most of the time)
    const full = String((r && r.h) || '').slice(-KNOW_LOG), log = full.slice(-KNOW_WINDOW);
    const seen = s && s.seen > 0 ? s.seen : 0, wrong = seen ? Math.min(s.wrong || 0, seen) : 0;
    const olderN = Math.max(0, seen - log.length), olderWrong = Math.max(0, Math.min(olderN, wrong - (log.split('0').length - 1)));
    const fromOld = Math.min(KNOW_WINDOW - log.length, olderN);
    const n = log.length + fromOld;
    const right = (log.split('1').length - 1) + (olderN ? fromOld * (olderN - olderWrong) / olderN : 0);
    const run = log.lastIndexOf('0'.repeat(KNOW_RUN)), blocked = run >= 0 && !log.slice(run + KNOW_RUN).startsWith('1'.repeat(KNOW_BACK));
    const wrongIn = h => h.length - (h.split('1').length - 1);
    const often = full.length > KNOW_WINDOW && wrongIn(full) / full.length > KNOW_MAX_WRONG;   // wrong more than 1 time in 3, over the last 20
    const pct = n ? right / n : 0, recentOk = right >= KNOW_MIN_RIGHT && pct >= KNOW_AT && !blocked;
    const oldKnown = recentOk && !(seen > 0 && wrong / seen > 0.25);   // the rule before Nov 2026 (all-time 1 in 4): for the estimate only
    const box = (r && r.b) || 0, guess = s && s.wrong > 0 ? Math.max(0, box - 1) : box;
    const days = r && typeof r.rd === 'number' ? r.rd : oldKnown ? Math.max(KNOW_DAYS, guess) : guess;
    const known = recentOk && !often && days >= KNOW_DAYS;
    // Why it isn't known yet, for the map's tooltips
    const short = Math.ceil(KNOW_MIN_RIGHT - right - 1e-9);
    let more = 0;
    for (let h = full; often && more < KNOW_LOG && wrongIn(h) / h.length > KNOW_MAX_WRONG; more++) h = `${h}1`.slice(-KNOW_LOG);
    const why = known || !n ? '' : blocked ? 'three mistakes in a row — 3 right in a row win it back'
      : short > 0 ? `${short} more right answer${short > 1 ? 's' : ''} to count`
      : pct < KNOW_AT ? `right ${Math.round(right)} of your last ${n} — needs ${Math.ceil(KNOW_AT * n - 1e-9)}`
      : often ? `wrong ${wrongIn(full)} of your last ${full.length} — ${more} more right answer${more === 1 ? ' brings' : 's bring'} it to 1 in 3`
      : `right on ${days} day${days === 1 ? '' : 's'} — needs ${KNOW_DAYS} different days`;
    return { n, right, pct, blocked, often, days, known, why };
  }
  function srsUndoLast(subj, dir, key) {
    if (!lastSrsChange || lastSrsChange.subj !== subj || lastSrsChange.dir !== dir || lastSrsChange.key !== key) return false;
    const srs = loadSrs(subj, dir);
    if (lastSrsChange.prev) srs[key] = lastSrsChange.prev; else delete srs[key];
    saveSrs(subj, dir, srs);
    lastSrsChange = null;
    return true;
  }
  // Everything due today (or overdue) in one direction, across the word sections —
  // nouns, verbs and adjectives, and the words added from the story: mostly single words
  // (Nov 2026: phrases and sentences stay in their own sections, which
  // still keep their progress) — most overdue first, then the shakiest
  const RIPASSO_SECTIONS = ['nouns', 'presente', 'participi', 'adjectives', 'numeri', 'avverbi', 'racconti'];   // Dec 2026: Presente reads verbs' and irregular's schedules
  // Ripasso as a daily dose (Nov 2026). Today's order: words you're getting wrong (the last answer wrong,
  // or back at the start of the schedule), then the most overdue, then the most common. Once a day, a
  // backlog beyond the dose is spread over the coming days, weakest first, never more than a dose a day.
  const ripassoRank = {};
  const ripassoStruggling = r => r.b <= 1 || /0$/.test(r.h || '');
  function ripassoOrder(a, b) {
    const sa = ripassoStruggling(a.r), sb = ripassoStruggling(b.r);
    if (sa !== sb) return sa ? -1 : 1;
    if (a.r.d !== b.r.d) return a.r.d - b.r.d;
    const rank = x => (ripassoRank[x.subj] || (ripassoRank[x.subj] = Object.fromEntries((SUBJECTS[x.subj].frequency || SUBJECTS[x.subj].items.map(i => i.noun)).map((k, i) => [k, i]))))[x.n.noun] ?? 1e9;
    return (rank(a) - rank(b)) || a.n.noun.localeCompare(b.n.noun);
  }
  function spreadRipasso(dir) {
    const t = today(), mark = `mazzo-ripasso-spread-${dir}`;
    try { if (Number(localStorage.getItem(mark)) === t) return; } catch (e) { return; }
    const maps = {}, due = [], load = {};
    for (const subj of RIPASSO_SECTIONS) {
      const srs = maps[subj] = seedSrs(subj, dir);
      for (const n of SUBJECTS[subj].items) {
        const r = srs[n.noun];
        if (!r) continue;
        if (r.d <= t) due.push({ subj, n, r }); else load[r.d] = (load[r.d] || 0) + 1;
      }
    }
    if (due.length > RIPASSO_DOSE) {
      due.sort(ripassoOrder);
      const touched = new Set();
      let day = t + 1;
      for (const x of due.slice(RIPASSO_DOSE)) {
        while ((load[day] || 0) >= RIPASSO_DOSE) day++;
        x.r.d = day;
        load[day] = (load[day] || 0) + 1;
        touched.add(x.subj);
      }
      touched.forEach(subj => saveSrs(subj, dir, maps[subj]));
    }
    try { localStorage.setItem(mark, String(t)); } catch (e) { /* ignore */ }
  }
  function nextOnSchedule(dir, count) {   // done for today: the next ones due, for a dose more
    const t = today(), out = [];
    for (const subj of RIPASSO_SECTIONS) {
      const srs = seedSrs(subj, dir);
      for (const n of SUBJECTS[subj].items) {
        const r = srs[n.noun];
        if (r && r.d > t) out.push({ subj, n, r });
      }
    }
    return out.sort((a, b) => (a.r.d - b.r.d) || ripassoOrder(a, b)).slice(0, count);
  }
  function dueList(dir) {
    spreadRipasso(dir);
    const t = today(), out = [];
    for (const subj of RIPASSO_SECTIONS) {
      const srs = seedSrs(subj, dir);
      for (const n of SUBJECTS[subj].items) {
        const r = srs[n.noun];
        if (r && r.d <= t) out.push({ subj, n, r });
      }
    }
    return out.sort(ripassoOrder);
  }
  function dueOnDay(dir, day) {
    let n = 0;
    for (const subj of RIPASSO_SECTIONS) for (const r of Object.values(seedSrs(subj, dir))) if (r.d === day) n++;
    return n;
  }

  // Practising a word anywhere counts for Ripasso del giorno: every answer, in any round, moves
  // the word's schedule just as Ripasso would (that's srsAnswer, below). And when the same word
  // lives in two Ripasso sections — a story word that's also a noun or an adjective (buio,
  // lontano…) — an answer to one counts for the other too, where it's already on the schedule.
  let ripassoTwinMap = null;
  function ripassoTwins(subj, key) {
    if (!ripassoTwinMap) {
      ripassoTwinMap = new Map();
      for (const s of RIPASSO_SECTIONS) for (const n of SUBJECTS[s].items) {
        const k = n.noun.toLowerCase();
        ripassoTwinMap.set(k, [...(ripassoTwinMap.get(k) || []), s]);
      }
    }
    return (ripassoTwinMap.get(String(key).toLowerCase()) || []).filter(s => s !== subj);
  }
  let lastTwinChange = null;   // so "I was right" can put the twins right too
  function srsAnswerTwins(subj, dir, key, correct) {
    lastTwinChange = null;
    if (!RIPASSO_SECTIONS.includes(subj)) return;
    const changed = [], keep = lastSrsChange;
    for (const other of ripassoTwins(subj, key)) {
      if (!loadSrs(other, dir)[key] && !((readStats(other, dir)[key] || {}).seen > 0)) continue;   // not on that section's schedule
      srsAnswer(other, dir, key, correct);
      changed.push(lastSrsChange);
    }
    lastSrsChange = keep;
    if (changed.length) lastTwinChange = { subj, dir, key, changed };
  }
  function srsTwinsRight(subj, dir, key) {
    if (!lastTwinChange || lastTwinChange.subj !== subj || lastTwinChange.dir !== dir || lastTwinChange.key !== key) return;
    const keep = lastSrsChange;
    for (const ch of lastTwinChange.changed) {
      const srs = loadSrs(ch.subj, dir);
      if (ch.prev) srs[key] = ch.prev; else delete srs[key];
      saveSrs(ch.subj, dir, srs);
      srsAnswer(ch.subj, dir, key, true);
    }
    lastSrsChange = keep;
    lastTwinChange = null;
  }

  function recordAnswer(nounKey, isCorrect, card = null) {
    if (!isCorrect && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') { try { navigator.vibrate(35); } catch (e) { /* not allowed */ } }
    if (isFormCard(card)) { recordForm(card, isCorrect); return; }   // a conjugation: its form's record, not the verb's
    srsAnswer(subject, direction, nounKey, isCorrect);
    srsAnswerTwins(subject, direction, nounKey, isCorrect);
    const s = stats[nounKey] || { seen: 0, wrong: 0 };
    s.seen += 1;
    if (!isCorrect) s.wrong += 1;
    stats[nounKey] = s;
    saveStats();
    histRecord(partOf(subject, nounKey), direction, isCorrect);
  }
  // A conjugation's answer (Dec 2026): the form's stats, schedule and history (forme). The verb's review moves on too, as
  // practising a word anywhere counts for Ripasso (which schedules the verb and asks one of its forms) — logIt false: it
  // doesn't count towards knowing the verb, and the Racconti twins are left to the verb's own answers.
  let lastFormChange = null;   // so "I was right" can put both back
  function recordForm(card, correct) {
    const fk = formKey(card.noun, card.person), dir = direction;
    srsAnswer('forme', dir, fk, correct);
    const change = { fk, dir, form: lastSrsChange, verb: null };
    const st = readStats('forme', dir), s = st[fk] || { seen: 0, wrong: 0 };
    s.seen += 1;
    if (!correct) s.wrong += 1;
    st[fk] = s;
    writeStats('forme', dir, st);
    histRecord('forme', dir, correct);
    srsAnswer(subject, dir, card.noun, correct, false);
    change.verb = lastSrsChange;
    lastFormChange = change;
  }
  function formRight(card) {   // "I was right" on a form: the wrong answer becomes a right one
    const ch = lastFormChange, fk = formKey(card.noun, card.person);
    if (!ch || ch.fk !== fk || ch.dir !== direction) return;
    const redo = (c, again) => {
      if (!c) return;
      const srs = loadSrs(c.subj, c.dir);
      if (c.prev) srs[c.key] = c.prev; else delete srs[c.key];
      saveSrs(c.subj, c.dir, srs);
      again(c);
    };
    redo(ch.form, c => srsAnswer('forme', c.dir, c.key, true));
    redo(ch.verb, c => srsAnswer(c.subj, c.dir, c.key, true, false));
    histRight('forme', ch.dir);
    const st = readStats('forme', ch.dir);
    if (st[fk] && st[fk].wrong > 0) { st[fk].wrong -= 1; writeStats('forme', ch.dir, st); }
    lastFormChange = null;
  }

  // ===== Personal word associations, persisted to localStorage =====
  // Shape: { [nounKey]: "free text" }. Shared by both directions. Shown only
  // after a card has been answered, never on the prompt side.
  let associations = {};   // loaded per subject by applySubject()

  function loadAssociations() {
    if (SUBJECTS[subject].parts) return mergeParts(subject, readAssoc);
    return readAssoc(subject);
  }
  function readAssoc(subj) {
    try {
      const raw = localStorage.getItem(SUBJECTS[subj].assocKey);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function saveAssociations() {
    if (SUBJECTS[subject].parts) { splitParts(subject, associations, readAssoc, writeAssoc); return; }
    writeAssoc(subject, associations);
  }
  function writeAssoc(subj, a) {
    try { localStorage.setItem(SUBJECTS[subj].assocKey, JSON.stringify(a)); syncTouched(); }
    catch (e) { /* quota full or disabled — silently ignore */ }
  }

  // Associations are free text typed by the player, so escape before display
  function escapeHTML(s) {
    return s.replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  // A card's English on the card (Dec 2026, Nassim: then (next) read as a second answer). A bracket that says which sense
  // is meant — (as in afterwards), (literally a kick), (not actual), (after non) — is drawn under its own meaning in small
  // plain type, and the meanings stand side by side with a dot between them, never a slash (the tongue/language, to pass /
  // to spend). On the card's prompt and answer (`.en-split`, app.css); anywhere else it reads on one line, the hint in its
  // brackets, softer. The form to give goes under the word too (Dec 18, Nassim): (f) and (m) as feminine and masculine,
  // (tu), (voi), (Lei), (formal), (informal), (neutral) and the register notes as they are; one on the last of several
  // meanings is for the whole card, so it sits under them all. Words you may type, (to), (behind), and you (pl) stay in
  // the line, and checking is untouched. Null when there's nothing to draw; otherwise HTML whose text is the English
  // (its brackets and slashes kept, hidden; m and f spelt out).
  const EN_HINT = /\s*\(((?:as in|literally|not|after) [^)]*|[mf]\.?|tu|voi|Lei|formal|informal|neutral|everyday word|in writing)\)/;
  const EN_TAG_WORDS = { m: 'masculine', 'm.': 'masculine', f: 'feminine', 'f.': 'feminine' };
  const EN_PRONOUNS = new Set(['he', 'she', 'him', 'her', 'his', 'hers']);   // he/she is one meaning
  function enMeanings(s) {   // [meaning, separator, meaning, …]: cut at " / ", " · " and a slash between two words, outside brackets
    const out = [];
    let depth = 0, from = 0;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === '(') depth++;
      else if (c === ')') depth = Math.max(0, depth - 1);
      if (depth) continue;
      let sep = s.startsWith(' / ', i) ? ' / ' : s.startsWith(' · ', i) ? ' · ' : '';
      if (!sep && c === '/' && /[\p{L})]/u.test(s[i - 1] || '') && /\p{L}/u.test(s[i + 1] || '')) {
        const before = (s.slice(0, i).match(/(\p{L}+)$/u) || [])[1], after = (s.slice(i + 1).match(/^(\p{L}+)/u) || [])[1];
        if (!(EN_PRONOUNS.has(String(before).toLowerCase()) && EN_PRONOUNS.has(String(after).toLowerCase()))) sep = '/';
      }
      if (!sep) continue;
      out.push(s.slice(from, i), sep);
      from = i + sep.length;
      i += sep.length - 1;
    }
    out.push(s.slice(from));
    return out;
  }
  function enCardHTML(text) {
    const s = String(text ?? ''), parts = enMeanings(s);
    if (parts.length === 1 && !EN_HINT.test(s)) return null;
    const hintHTML = (m, cls) => `<span class="${cls}">${escapeHTML(m[0].slice(0, m[0].indexOf('(')))}<span class="en-br">(</span>${escapeHTML(EN_TAG_WORDS[m[1]] || m[1])}<span class="en-br">)</span></span>`;
    let all = '';   // a form tag on the last of several meanings: under them all
    const html = parts.map((part, i) => {
      if (i % 2) return `<span class="en-sep"><span class="en-sl">${escapeHTML(part)}</span></span>`;   // a dot, from CSS
      const m = part.match(EN_HINT);
      if (!m) return `<span class="en-m">${escapeHTML(part)}</span>`;
      const word = part.slice(0, m.index) + part.slice(m.index + m[0].length);
      if (parts.length > 1 && i === parts.length - 1 && !/^(?:as in|literally|not|after) /.test(m[1])) {
        all = hintHTML(m, 'en-hint en-all');
        return `<span class="en-m">${escapeHTML(word)}</span>`;
      }
      return `<span class="en-m">${escapeHTML(word)}${hintHTML(m, 'en-hint')}</span>`;
    }).join('');
    return `<span class="en-split">${html}${all}</span>`;
  }
  const enShown = s => enCardHTML(s) ?? s;   // the card's English as the back shows it (raw, as before, when there's nothing to draw)
  const enWords = s => String(s ?? '').replace(new RegExp(EN_HINT.source, 'g'), '');   // the English without its hints: how long it looks

  // ===== Themes — groupings for quick deck-building =====
  // → data.js: NOUN_THEMES

  // =====================================================================
  // ===== VERBS — Verbi Regolari, ported verbatim from verbi-regolari.html
  // =====================================================================
  // → data.js: verbData

  const personOrder = ["io", "tu", "lui", "noi", "voi", "loro"];
  const personLabel = { io: "io", tu: "tu", lui: "lui / lei", noi: "noi", voi: "voi", loro: "loro" };

  // ===== The present at a glance: an irregular verb's forms in a popout (Nov 2026) =====
  // Resting the mouse on an irregular verb's tile shows its six present forms, with the
  // ones that break the regular pattern highlighted. Contracted infinitives are compared
  // with the stem their present is built on (porre: pon-; produrre: produc-; dire: dic-;
  // bere: bev-). It appears after a short pause (never while painting a selection), on
  // keyboard focus, and on a long press on a phone (which doesn't toggle the tile).
  const CONJ_POP = { delay: 280, longPress: 450 };
  const CONJ_STEMS = { dire: 'dic', bere: 'bev' };   // contracted infinitives outside -orre/-urre
  function conjPattern(inf) {
    let stem, end, built = null;
    if (CONJ_STEMS[inf]) { stem = built = CONJ_STEMS[inf]; end = 'ere'; }
    else if (/urre$/.test(inf)) { stem = built = inf.slice(0, -4) + 'uc'; end = 'ere'; }
    else if (/orre$/.test(inf)) { stem = built = inf.slice(0, -4) + 'on'; end = 'ere'; }
    else {
      const m = inf.match(/^(.+)(are|ere|ire)$/);
      if (!m) return null;
      [, stem, end] = m;
    }
    const join = (s, e) => {
      let st = s;
      if (end === 'are' && /[cg]$/.test(st) && /^[ie]/.test(e)) st += 'h';   // cerchi, paghiamo
      if (/i$/.test(st) && /^i/.test(e)) st = st.slice(0, -1);              // mangi, studiamo
      return st + e;
    };
    const ENDS = { are: ['o', 'i', 'a', 'iamo', 'ate', 'ano'], ere: ['o', 'i', 'e', 'iamo', 'ete', 'ono'], ire: ['o', 'i', 'e', 'iamo', 'ite', 'ono'] };
    return {
      end, built,
      plain: ENDS[end].map(e => join(stem, e)),
      isc: end === 'ire' ? ['isco', 'isci', 'isce', 'iamo', 'ite', 'iscono'].map(e => join(stem, e)) : null   // finisco counts as regular too
    };
  }
  // For each person (in personOrder): does the form break the regular pattern?
  function conjBreaks(v, pat = conjPattern(v.it)) {
    return personOrder.map((p, i) => !!pat && v.conj[p] !== pat.plain[i] && !(pat.isc && v.conj[p] === pat.isc[i]));
  }
  function conjPopHTML(v) {
    const pat = conjPattern(v.it), breaks = conjBreaks(v, pat), any = breaks.some(Boolean);
    const rows = personOrder.map((p, i) => `<tr><th>${personLabel[p]}</th><td>${breaks[i] ? `<span class="conj-irr">${escapeHTML(v.conj[p])}</span>` : escapeHTML(v.conj[p])}</td></tr>`).join('');
    const key = !pat ? ''
      : pat.built ? `Built on the stem <em>${pat.built}-</em>, with <em>-ere</em> endings${any ? ` — <span class="conj-irr">highlighted</span>, where it breaks even that` : ''}.`
      : any ? `<span class="conj-irr">Highlighted</span>: where it breaks the regular <em>-${pat.end}</em> pattern.` : '';
    return `<div class="conj-pop-head"><span class="conj-pop-inf">${escapeHTML(v.it)}</span><span class="conj-pop-en">${escapeHTML(v.en)}</span></div>
      <table class="conj-pop-forms">${rows}</table>${key ? `<div class="conj-pop-key">${key}</div>` : ''}`;
  }
  let conjPopTimer = null, conjPopChip = null, conjPopTouchAt = 0, conjPointerAt = 0;
  function conjPopEl() {
    let el = document.getElementById('conj-pop');
    if (!el) {
      el = document.createElement('div');
      el.id = 'conj-pop';
      el.className = 'conj-pop';
      el.setAttribute('role', 'tooltip');
      el.hidden = true;
      document.body.appendChild(el);
    }
    return el;
  }
  function showConjPop(chip) {
    if (!chip.isConnected) return;
    const item = SUBJECTS[subject].items.find(n => n.noun === chip.dataset.noun);
    if (!item || !item.verb || (SUBJECTS[subject].parts && partOf(subject, item.noun) !== 'irregular')) return;   // Presente: the irregular verbs
    const el = conjPopEl();
    el.innerHTML = conjPopHTML(item.verb);
    el.hidden = false;
    if (conjPopChip && conjPopChip !== chip) conjPopChip.removeAttribute('aria-describedby');
    conjPopChip = chip;
    chip.setAttribute('aria-describedby', 'conj-pop');
    // Above the tile where there's room, else below; always inside the window
    const r = chip.getBoundingClientRect(), gap = 8;
    let top = r.top - el.offsetHeight - gap;
    if (top < 8) top = r.bottom + gap;
    const left = Math.max(8, Math.min(r.left, window.innerWidth - el.offsetWidth - 8));
    el.style.top = `${Math.round(top + window.scrollY)}px`;
    el.style.left = `${Math.round(left + window.scrollX)}px`;
  }
  function hideConjPop() {
    clearTimeout(conjPopTimer);
    const el = document.getElementById('conj-pop');
    if (el) el.hidden = true;
    if (conjPopChip) conjPopChip.removeAttribute('aria-describedby');
    conjPopChip = null;
  }
  function wireConjPop(grid) {
    grid.addEventListener('mouseover', e => {
      const chip = e.target.closest('.verb-chip');
      if (!chip || chip === conjPopChip) return;
      clearTimeout(conjPopTimer);
      if (dragMode !== null || e.buttons) { hideConjPop(); return; }   // painting a selection
      if (Date.now() - conjPopTouchAt < 800) return;                   // the mouse events a touch fakes
      conjPopTimer = setTimeout(() => { if (dragMode === null) showConjPop(chip); }, CONJ_POP.delay);
    });
    grid.addEventListener('mouseout', e => {
      const chip = e.target.closest('.verb-chip');
      if (!chip || chip.contains(e.relatedTarget)) return;
      clearTimeout(conjPopTimer);
      if (conjPopChip === chip && Date.now() - conjPopTouchAt > 800) hideConjPop();
    });
    grid.addEventListener('mousedown', () => { conjPointerAt = Date.now(); if (Date.now() - conjPopTouchAt > 800) hideConjPop(); });
    // Keyboard focus shows it too (not the focus a click brings)
    grid.addEventListener('focusin', e => {
      const chip = e.target.closest('.verb-chip');
      if (!chip || Date.now() - conjPointerAt < 600) return;
      clearTimeout(conjPopTimer);
      conjPopTimer = setTimeout(() => showConjPop(chip), CONJ_POP.delay);
    });
    grid.addEventListener('focusout', e => { if (!grid.contains(e.relatedTarget)) hideConjPop(); });
    // A long press on a phone shows it, without toggling the tile
    let press = null;
    grid.addEventListener('touchstart', e => {
      conjPointerAt = Date.now();
      const chip = e.target.closest('.verb-chip');
      if (!chip || e.touches.length !== 1) return;
      if (conjPopChip !== chip) hideConjPop();
      press = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      clearTimeout(conjPopTimer);
      conjPopTimer = setTimeout(() => { conjPopTouchAt = Date.now(); showConjPop(chip); }, CONJ_POP.longPress);
    }, { passive: true });
    grid.addEventListener('touchmove', e => {
      if (!press) return;
      const t = e.touches[0];
      if (Math.hypot(t.clientX - press.x, t.clientY - press.y) > 10) { clearTimeout(conjPopTimer); press = null; }
    }, { passive: true });
    grid.addEventListener('touchend', () => {
      press = null;
      clearTimeout(conjPopTimer);
      if (conjPopChip) conjPopTouchAt = Date.now();   // its release mustn't toggle the tile
    });
    grid.addEventListener('contextmenu', e => { if (e.target.closest('.verb-chip')) e.preventDefault(); });   // a long press isn't a menu
  }
  // A touch elsewhere, a scroll, or leaving the screen closes it
  document.addEventListener('touchstart', e => { if (conjPopChip && !(e.target.closest && e.target.closest('.verb-chip'))) hideConjPop(); }, { passive: true });
  window.addEventListener('scroll', () => { if (conjPopChip) hideConjPop(); }, { passive: true });
  // ===== Which persons to practise, per verb section =====
  // Saved per section and synced with progress, so every device drills the same ones.
  // Conjugation cards — in a round, in Ripasso del giorno, in chapter practice — come
  // only from these persons; at least one always stays selected.
  const VERB_PERSONS_KEY = 'mazzo-verb-persons-v1';
  const PERSON_SETS = { all: personOrder, sing: ['io', 'tu', 'lui'], plur: ['noi', 'voi', 'loro'] };
  function verbPersonsSaved() {
    try { const o = JSON.parse(localStorage.getItem(VERB_PERSONS_KEY) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; }
    catch (e) { return {}; }
  }
  function activePersons(subj = subject) {
    const all = verbPersonsSaved(), parts = SUBJECTS[subj] && SUBJECTS[subj].parts;
    const saved = all[subj] !== undefined || !parts ? all[subj] : all[parts[0]];   // Presente: the regular verbs' choice until it has its own
    const list = Array.isArray(saved) ? personOrder.filter(p => saved.includes(p)) : personOrder;
    return list.length ? list : personOrder;
  }
  // The infinitive first: on unless turned off, kept with the persons (synced) as
  // 'infinitiveFirst'. With nothing saved, the page's default holds (the tests set it off,
  // except tests/verb-infinitive.test.js)
  function infinitiveFirst() {
    const saved = verbPersonsSaved().infinitiveFirst;
    return saved === undefined ? window.MAZZO_INFINITIVE_FIRST !== false : saved !== false;
  }
  function saveInfinitiveFirst(on) {
    const all = verbPersonsSaved();
    all.infinitiveFirst = !!on;
    try { localStorage.setItem(VERB_PERSONS_KEY, JSON.stringify(all)); syncTouched(); } catch (e) { /* storage full */ }
  }
  function saveVerbPersons(subj, list) {
    const all = verbPersonsSaved();
    all[subj] = personOrder.filter(p => list.includes(p));
    try { localStorage.setItem(VERB_PERSONS_KEY, JSON.stringify(all)); syncTouched(); } catch (e) { /* storage full */ }
  }

  // Possessivi's pairs (an item with a `pl`): the singular or both, chosen on its Practise switch
  // (`numberSwitch`, saved under its numberKey); a section without the switch deals both. (Preposizioni's
  // articolate, once pairs like these, are two items each since Dec 2026 — no switch, no `pl`.)
  const PREP_NUMBERS = [['sg', 'Singolare'], ['pl', 'Plurale']];
  const numberKey = () => (SUBJECTS[subject] && SUBJECTS[subject].numberKey) || 'prepositions';
  function activeNumbers() {
    const keys = PREP_NUMBERS.map(x => x[0]);
    if (!(SUBJECTS[subject] && SUBJECTS[subject].numberSwitch)) return keys;
    const all = verbPersonsSaved(), parts = SUBJECTS[subject].parts || [];
    const saved = all[numberKey()] || parts.map(p => all[SUBJECTS[p].numberKey]).find(Array.isArray);   // My, this, some: Possessivi's choice until it has its own
    const list = Array.isArray(saved) ? keys.filter(k => saved.includes(k)) : keys;
    return list.length ? list : keys;
  }
  function saveNumbers(list) {
    const all = verbPersonsSaved();
    all[numberKey()] = PREP_NUMBERS.map(x => x[0]).filter(k => list.includes(k));
    try { localStorage.setItem(VERB_PERSONS_KEY, JSON.stringify(all)); syncTouched(); } catch (e) { /* storage full */ }
  }

  // → data.js: VERB_NOTES

  // Verb themes: grammar groups worked out from the data, then topic groups
  const VERB_THEMES = [
    { key: 'are', label: '-are', en: 'First conjugation, like parlare', nouns: verbData.filter(v => v.it.endsWith('are')).map(v => v.it) },
    { key: 'ere', label: '-ere', en: 'Second conjugation, like vendere', nouns: verbData.filter(v => v.it.endsWith('ere')).map(v => v.it) },
    { key: 'ire', label: '-ire', en: 'Third conjugation, like dormire', nouns: verbData.filter(v => v.it.endsWith('ire') && !v.conj.io.endsWith('isco')).map(v => v.it) },
    { key: 'isc', label: '-isc-', en: '-ire verbs that add -isc-, like capire', nouns: verbData.filter(v => v.conj.io.endsWith('isco')).map(v => v.it) },
    { key: 'cgare', label: '-care/-gare', en: 'Add h before i: cerchi, paghi', nouns: verbData.filter(v => /[cg]are$/.test(v.it)).map(v => v.it) },
    { key: 'iare', label: '-iare', en: 'The stem i merges: mangi, studi', nouns: verbData.filter(v => v.it.endsWith('iare')).map(v => v.it) },
    { key: 'comunicare', label: 'Comunicare', en: 'Communicating', nouns: ['parlare', 'chiamare', 'domandare', 'spiegare', 'mostrare', 'presentare', 'dichiarare', 'affermare', 'salutare', 'ripetere', 'suggerire', 'indicare', 'dimostrare', 'mandare', 'ascoltare', 'rappresentare', 'chiedere', 'rispondere', 'scrivere', 'leggere', 'raccontare', 'significare', 'giurare', 'pregare', 'ammettere', 'richiedere', 'insegnare', 'discutere', 'scherzare', 'promettere', 'confermare', 'assicurare', 'riferire'] },
    { key: 'movimento', label: 'Movimento', en: 'Movement & travel', nouns: ['arrivare', 'tornare', 'entrare', 'partire', 'passare', 'camminare', 'correre', 'saltare', 'guidare', 'viaggiare', 'seguire', 'cadere', 'accompagnare', 'portare', 'tirare', 'lasciare', 'scendere', 'scappare', 'girare', 'raggiungere', 'ballare', 'restare', 'muovere', 'ritornare', 'riportare', 'alzare', 'volare', 'procedere'] },
    { key: 'quotidiano', label: 'Quotidiano', en: 'Everyday life', nouns: ['lavorare', 'mangiare', 'dormire', 'comprare', 'pagare', 'cucinare', 'lavare', 'pulire', 'vestire', 'studiare', 'guardare', 'aspettare', 'costare', 'abitare', 'usare', 'utilizzare', 'controllare', 'contare', 'preparare', 'giocare', 'suonare', 'cantare', 'aprire', 'coprire', 'vendere', 'cercare', 'trovare', 'vivere', 'toccare', 'provare', 'perdere', 'battere', 'costruire', 'vedere', 'prendere', 'mettere', 'chiudere', 'funzionare', 'svegliare', 'sbagliare', 'trattare', 'occupare', 'salvare', 'puntare', 'aggiungere', 'gestire', 'nascondere', 'indossare', 'tagliare', 'organizzare', 'buttare', 'rompere', 'respirare', 'guadagnare', 'scommettere', 'agire'] },
    { key: 'mente', label: 'Mente', en: 'Mind & feelings', nouns: ['pensare', 'ricordare', 'credere', 'sperare', 'temere', 'capire', 'preferire', 'amare', 'desiderare', 'immaginare', 'considerare', 'dimenticare', 'sentire', 'godere', 'soffrire', 'ridere', 'imparare', 'mancare', 'osservare', 'sembrare', 'conoscere', 'decidere', 'odiare', 'adorare', 'meritare', 'interessare', 'intendere', 'evitare', 'esistere', 'piangere', 'preoccupare', 'risolvere', 'riconoscere', 'dipendere', 'comprendere', 'apprezzare', 'notare', 'rischiare'] },
    { key: 'inizio', label: 'Inizio e fine', en: 'Starting, changing & ending', nouns: ['iniziare', 'cominciare', 'finire', 'continuare', 'cambiare', 'diventare', 'creare', 'smettere', 'vincere', 'fermare', 'scoprire', 'rendere', 'crescere', 'superare', 'aumentare', 'nascere', 'distruggere', 'migliorare'] },
    { key: 'persone', label: 'Persone', en: 'With other people', nouns: ['aiutare', 'incontrare', 'accompagnare', 'offrire', 'ricevere', 'accettare', 'celebrare', 'garantire', 'sostituire', 'servire', 'salutare', 'baciare', 'amare', 'sposare', 'ringraziare', 'scusare', 'permettere', 'affrontare', 'combattere', 'uccidere', 'sparare', 'proteggere', 'partecipare', 'condividere', 'rubare', 'colpire', 'attaccare', 'votare', 'assumere', 'rispettare'] }
  ];

  // → data.js: VERB_FREQUENCY_ORDER

  // Verbs as items for the shared engine: `noun` is the item key (the infinitive)
  const VERB_ITEMS = verbData.map(v => ({ noun: v.it, en: v.en, it: v.it, verb: v, note: VERB_NOTES[v.it] || null }));

  // =====================================================================
  // ===== IRREGULAR VERBS — Verbi Irregolari (irregular in the PRESENT tense)
  // =====================================================================
  // → data.js: irregularVerbData, IRREG_NOTES

  // Themes: how each verb is irregular (patterns), then topics
  const IRREG_THEMES = [
    { key: 'essenziali', label: 'Essenziali', en: 'The core verbs', nouns: ['essere', 'avere', 'fare', 'stare', 'dare', 'andare', 'dire', 'venire'] },
    { key: 'modali', label: 'Modali', en: 'Modal verbs', nouns: ['potere', 'volere', 'dovere', 'sapere'] },
    { key: 'go', label: '-go', en: 'io and loro add a g', nouns: irregularVerbData.filter(v => v.conj.io.endsWith('go')).map(v => v.it) },
    { key: 'dittonghi', label: 'uo · ie', en: 'A stressed o or e splits', nouns: ['potere', 'volere', 'morire', 'venire', 'tenere', 'sedere', 'possedere', 'ottenere', 'sostenere', 'mantenere', 'contenere', 'appartenere', 'intervenire', 'provenire', 'convenire', 'divenire'] },
    { key: 'latino', label: 'Radici latine', en: 'A longer Latin stem returns', nouns: irregularVerbData.filter(v => /rre$/.test(v.it) || ['fare', 'dire', 'bere'].includes(v.it)).map(v => v.it) },
    { key: 'brevi', label: 'Forme brevi', en: 'One-syllable forms', nouns: ['essere', 'avere', 'fare', 'sapere', 'stare', 'dare', 'andare', 'potere', 'volere'] },
    { key: 'movimento', label: 'Movimento', en: 'Movement', nouns: ['andare', 'venire', 'uscire', 'salire', 'rimanere', 'provenire', 'apparire', 'stare'] },
    { key: 'mente', label: 'Mente e sentimenti', en: 'Mind & feelings', nouns: ['sapere', 'volere', 'piacere', 'dispiacere', 'parere', 'supporre', 'scegliere'] },
    { key: 'comunicare', label: 'Comunicare', en: 'Communicating', nouns: ['dire', 'proporre', 'tradurre', 'introdurre', 'sostenere', 'intervenire', 'imporre', 'porre', 'convenire'] },
    { key: 'possesso', label: 'Avere e dare', en: 'Having & giving', nouns: ['avere', 'tenere', 'ottenere', 'possedere', 'mantenere', 'contenere', 'appartenere', 'dare', 'togliere', 'raccogliere', 'cogliere', 'accogliere', 'disporre'] },
    { key: 'quotidiano', label: 'Quotidiano', en: 'Everyday life', nouns: ['fare', 'bere', 'sedere', 'uscire', 'riuscire', 'togliere', 'produrre', 'ridurre', 'condurre', 'valere', 'divenire', 'morire', 'essere'] }
  ];

  // Frequency ranking — 1 = the most common of the 50, built the same way as the
  // other decks (wordfreq, infinitive + present forms, weighted by verb use in the
  // UD treebanks). These 50 are the top of a 66-verb pool of present-tense irregulars.
  const IRREG_FREQUENCY_ORDER = [
    'essere', 'avere', 'fare', 'potere', 'stare', 'dire', 'andare', 'volere',
    'sapere', 'dovere', 'venire', 'dare', 'piacere', 'riuscire', 'uscire', 'tenere',
    'rimanere', 'parere', 'morire', 'ottenere', 'valere', 'scegliere', 'sostenere', 'mantenere',
    'salire', 'apparire', 'proporre', 'produrre', 'contenere', 'bere', 'porre', 'togliere',
    'raccogliere', 'ridurre', 'appartenere', 'dispiacere', 'possedere', 'condurre', 'intervenire', 'imporre',
    'disporre', 'provenire', 'convenire', 'accogliere', 'sedere', 'tradurre', 'introdurre', 'divenire',
    'supporre', 'cogliere'
  ];

  const IRREG_ITEMS = irregularVerbData.map(v => ({ noun: v.it, en: v.en, it: v.it, verb: v, note: IRREG_NOTES[v.it] || null }));

  // ===== Participi (Dec 2026): the past participle with its helper — ho preso, sono andato =====
  // → data.js: VERB_ALL_ORDER, PP_IRREGULAR
  // The verbs whose card takes essere: going and coming, staying, becoming, being born and dying, and the verbs
  // that work backwards (mi è piaciuto). A verb that can take either has the helper of the use its card asks for.
  const PP_ESSERE = new Set(['arrivare', 'tornare', 'entrare', 'diventare', 'restare', 'sembrare', 'mancare', 'costare', 'ritornare', 'scappare',
    'cadere', 'partire', 'esistere', 'nascere', 'morire', 'essere', 'stare', 'andare', 'venire', 'piacere', 'riuscire', 'uscire', 'rimanere', 'parere',
    'valere', 'apparire', 'dispiacere', 'intervenire', 'provenire', 'convenire', 'divenire', 'dipendere', 'crescere', 'scendere', 'salire', 'servire',
    'appartenere', 'sedere']);
  // → data.js: PP_ODD_NOTES, PP_DATA, PP_PATTERNS
  const PP_PATTERN_OF = Object.fromEntries(PP_PATTERNS.flatMap(p => p.verbs.map(v => [v, p])));
  const ppEgHTML = it => it.replace(/\[([^\]]+)\]/g, '<strong>$1</strong>');
  // A pattern's why and examples as rows — two a verb at most (so the avere / essere pairs show), six in all: Le regole and the map's topic panel
  function ppPatternRowsHTML(pat) {
    const per = {}, egs = pat.eg.filter(e => (per[e[0]] = (per[e[0]] || 0) + 1) <= 2).slice(0, 6);
    return `<p>${pat.why}</p>${egs.map(([, it, en]) => `<div class="mpv-row"><span class="mpv-it" lang="it">${ppEgHTML(it)}</span><span class="mpv-lit">${en}</span></div>`).join('')}`;
  }
  // The pattern on a card's back: its name, why, and four examples — the verb's own first (up to three), then one each from others
  function ppPatternHTML(pat, inf) {
    const own = pat.eg.filter(e => e[0] === inf).slice(0, 3), seen = new Set([inf]);
    const others = pat.eg.filter(e => !seen.has(e[0]) && seen.add(e[0]));
    return `<div class="pp-pattern"><div class="pp-pattern-name">The pattern · ${pat.name}</div><p class="pp-pattern-why">${pat.why}</p>`
      + `<ul class="pp-eg">${[...own, ...others].slice(0, 4).map(([, it, en]) => `<li><span class="pp-eg-it" lang="it">${ppEgHTML(it)}</span><span class="pp-eg-en">${en}</span></li>`).join('')}</ul></div>`;
  }
  const PP_REGULAR = inf => inf.replace(/are$/, 'ato').replace(/ere$/, 'uto').replace(/ire$/, 'ito');
  const PP_FAMILIES = [   // irregular, by how the participle ends: [key, name, the map's line, ending, the note's examples]
    ['pp-so', '-so', 'preso, messo, chiuso', /[^s]s[oa]$|ss[oa]$/, ['preso', 'messo', 'chiuso', 'deciso']],
    ['pp-sto', '-sto', 'visto, chiesto, rimasto', /st[oa]$/, ['visto', 'chiesto', 'rimasto', 'risposto']],
    ['pp-tto', '-tto', 'fatto, detto, scritto', /tt[oa]$/, ['fatto', 'detto', 'scritto', 'letto']],
    ['pp-rto', '-rto', 'aperto, offerto, morto', /rt[oa]$/, ['aperto', 'offerto', 'morto', 'coperto']],
    ['pp-nlto', '-nto · -lto', 'vinto, scelto, tolto', /[nl]t[oa]$/, ['vinto', 'pianto', 'scelto', 'tolto']]
  ];
  const PP_GROUPS = [['regolari', 'Regolari', '-ato, -uto, -ito'], ['irregolari', 'Irregolari', 'learnt as families'], ['ausiliare', 'Avere o essere', 'the helper verb'],
    ['schemi', 'Gli schemi', 'the patterns English gets wrong']];   // Dec 2026: a row per PP_PATTERNS entry, to practise one at a time
  const ppFeminine = s => s.replace(/o$/, 'a');
  const PP_BY_INF = Object.fromEntries([...verbData, ...irregularVerbData].map(v => [v.it, v]));
  const PP_ITEMS = PP_DATA.map(([inf, past, ppEn, x = {}]) => {
    const part = PP_IRREGULAR[inf] || PP_REGULAR(inf), reg = part === PP_REGULAR(inf), essere = PP_ESSERE.has(inf) || /\bsono\b|\bè\b/.test(x.x || '');
    const s = x.s || 'I';
    const it = x.x || `${s === 'I' ? (essere ? 'sono' : 'ho') : (essere ? 'è' : 'ha')} ${part}`;
    const fem = x.fem !== false && essere && s !== 'he' && /o$/.test(it) ? [ppFeminine(it)] : [];
    const have = s === 'I' ? 'have' : 'has', short = s === 'I' ? "I've" : `${s}'s`;
    const en = x.prompt || `${s === 'I' ? "I've" : `${s} has`} ${ppEn}`;
    const pairs = [[past, ppEn], ...(x.en || [])];
    const enAlts = x.accept || pairs.flatMap(([p, pp]) => [`${s} ${have} ${pp}`, `${short} ${pp}`, `${s} ${p}`, `${have} ${pp}`, p]);
    const fam = reg ? null : (PP_FAMILIES.find(f => f[3].test(part)) || ['pp-altri'])[0];
    const v = PP_BY_INF[inf];
    return { noun: `${inf}-pp`, display: it, it, en: `${inf} · ${en}`, inf, verbEn: v ? v.en : '', type: 'pp', custom: !!x.x,
             pp: { inf, part, essere, reg, fam, regForm: PP_REGULAR(inf), subj: s, note: x.note || null, pairs, prompt: x.prompt || null,
                   conj: s === 'I' && (!x.x || /^mi sono /.test(x.x)) },   // a verb said of things, or one that works backwards, keeps its one card
             phrase: { key: `${inf}-pp`, it, en, itAlts: [...new Set([...fem, ...(x.alts || [])])].filter(a => a !== it), enAlts: [...new Set(enAlts)].filter(a => a !== en), reg: 'neutral' } };
  });
  const PP_ORDER = VERB_ALL_ORDER.map(inf => `${inf}-pp`);
  const PP_THEMES = (() => {
    const rank = Object.fromEntries(PP_ORDER.map((k, i) => [k, i])), byRank = list => list.map(n => n.noun).sort((a, b) => rank[a] - rank[b]);
    const ato = byRank(PP_ITEMS.filter(n => n.pp.reg && /are$/.test(n.inf)));
    const bands = [];
    for (let i = 0; i < ato.length; i += 50) {
      const nouns = ato.slice(i, i + 50), last = i + 50 >= ato.length;
      bands.push({ key: `pp-ato${bands.length + 1}`, group: 'regolari', label: '-are → -ato', nouns,
                   en: i === 0 ? `the ${nouns.length} most common` : last ? `the last ${nouns.length}` : `the next ${nouns.length}` });
    }
    return [...bands,
      { key: 'pp-uto', group: 'regolari', label: '-ere → -uto', en: 'creduto, venduto', nouns: byRank(PP_ITEMS.filter(n => n.pp.reg && /ere$/.test(n.inf))) },
      { key: 'pp-ito', group: 'regolari', label: '-ire → -ito', en: 'dormito, finito', nouns: byRank(PP_ITEMS.filter(n => n.pp.reg && /ire$/.test(n.inf))) },
      ...PP_FAMILIES.map(([key, label, en]) => ({ key, group: 'irregolari', label, en, nouns: byRank(PP_ITEMS.filter(n => n.pp.fam === key)) })),
      { key: 'pp-altri', group: 'irregolari', label: 'Altri', en: 'stato, nato, vissuto, venuto', nouns: byRank(PP_ITEMS.filter(n => n.pp.fam === 'pp-altri')) },
      { key: 'pp-essere', group: 'ausiliare', label: 'Con essere', en: 'sono andato, sono nato', nouns: byRank(PP_ITEMS.filter(n => n.pp.essere)) },
      // a row per pattern (overlapping the rest); its topic panel opens with the why and examples (intro)
      ...PP_PATTERNS.map(pat => ({ key: `pp-pat-${pat.key}`, group: 'schemi', label: pat.label, en: pat.name, intro: ppPatternRowsHTML(pat),
                                   nouns: byRank(PP_ITEMS.filter(n => pat.verbs.includes(n.inf))) }))];
  })();
  // After each answer: how the participle is made, the forms with essere, a word on the verb, then its pattern
  // (every essere card has one — the data check says so — and its why says why essere)
  function ppNote(n) {
    const p = n.pp, em = s => `<em>${s}</em>`, pat = PP_PATTERN_OF[p.inf];
    let how;
    if (p.reg) how = `Regular: ${em(`-${p.inf.slice(-3)}`)} → ${em(`-${p.part.slice(-3)}`)}.`;
    else if (p.fam === 'pp-altri') how = PP_ODD_NOTES[p.inf] || `Irregular: ${em(p.part)}.`;
    else {
      const fam = PP_FAMILIES.find(f => f[0] === p.fam), like = fam[4].filter(w => w !== p.part).slice(0, 3).map(em);
      how = `Irregular: ${em(p.part)}, not ${em(p.regForm)} — the ${em(fam[1])} family, like ${like.join(', ')}.`;
    }
    const own = n.custom && p.note;   // a verb with Italian of its own says it in its note
    const helper = !p.essere || own ? '' : p.subj === 'he' ? ` For her, ${em(ppFeminine(n.it))}.`
      : p.subj === 'I' && !/^mi /.test(n.it) ? ` The ending agrees with the subject: ${em(n.it)}, ${em(ppFeminine(n.it))} — ${em(`siamo ${p.part.slice(0, -1)}i`)}, ${em(`siamo ${p.part.slice(0, -1)}e`)}.`
      : n.phrase.itAlts.includes(ppFeminine(n.it)) ? ` The ending agrees with the subject: ${em(n.it)}, ${em(ppFeminine(n.it))}.` : '';
    return `${how}${helper}${p.note ? ` ${p.note}` : ''}${pat ? ppPatternHTML(pat, p.inf) : ''}`;
  }
  PP_ITEMS.forEach(n => { n.note = ppNote(n); });
  // Coniugazioni (Dec 2026): the whole passato prossimo — the helper's present, then the participle, which agrees with
  // the subject when the helper is essere (siamo andati, andate). Each accepted Italian conjugates the same way
  // (sono andata → siamo andate; mi sono seduto → ci siamo seduti), with or without the subject pronoun.
  const PP_AVERE_PRES = { io: 'ho', tu: 'hai', lui: 'ha', noi: 'abbiamo', voi: 'avete', loro: 'hanno' };
  const PP_ESSERE_PRES = { io: 'sono', tu: 'sei', lui: 'è', noi: 'siamo', voi: 'siete', loro: 'sono' };
  const PP_REFL = { io: 'mi', tu: 'ti', lui: 'si', noi: 'ci', voi: 'vi', loro: 'si' };
  const PP_PRONOUNS = { io: ['io'], tu: ['tu'], lui: ['lui', 'lei'], noi: ['noi'], voi: ['voi'], loro: ['loro'] };
  const PP_EN_SUBJ = { io: ['I'], tu: ['you'], lui: ['he/she', 'he', 'she'], noi: ['we'], voi: ['you (pl)', 'you'], loro: ['they'] };
  const PP_EN_PROMPT = { io: "I've", tu: "you've", lui: 'he/she has', noi: "we've", voi: 'you (pl) have', loro: "they've" };
  const ppPlural = p => p === 'noi' || p === 'voi' || p === 'loro';
  function ppConjOne(form, p) {   // one accepted Italian (io), for person p; null if it isn't helper + participle
    const m = /^(mi sono|ho|sono) (\S+)$/.exec(form);
    if (!m) return null;
    if (m[1] === 'ho') return `${PP_AVERE_PRES[p]} ${m[2]}`;
    const part = ppPlural(p) ? m[2].replace(/o$/, 'i').replace(/a$/, 'e') : m[2];
    return `${m[1] === 'mi sono' ? `${PP_REFL[p]} ` : ''}${PP_ESSERE_PRES[p]} ${part}`;
  }
  const ppConjCache = {};
  function ppConjCards(n) {
    return activePersons('participi').map(p => {
      const ck = `${n.noun}|${p}`;
      if (!ppConjCache[ck]) {
        const pp = n.pp, forms = [n.it, ...n.phrase.itAlts].map(f => ppConjOne(f, p)).filter(Boolean), it = forms[0];
        const accepted = [...new Set(forms.flatMap(f => [f, ...PP_PRONOUNS[p].map(pr => `${pr} ${f}`)]))];
        const was = p === 'io' || p === 'lui' ? 'was' : 'were', have = p === 'lui' ? 'has' : 'have';
        const born = pp.prompt && /^I was /.test(pp.prompt);   // nascere: I was born, we were born
        const en = born ? pp.prompt.replace(/^I was/, `${PP_EN_SUBJ[p][0]} ${was}`) : `${PP_EN_PROMPT[p]} ${pp.pairs[0][1]}`;
        const enAll = PP_EN_SUBJ[p].flatMap(S => born ? [`${S} ${was} born`]
          : [...pp.pairs.flatMap(([past, ppEn]) => [`${S} ${have} ${ppEn}`, `${S} ${past}`]), ...(p === 'lui' ? pp.pairs.map(([, ppEn]) => `${S}'s ${ppEn}`) : [])]);
        const stem = pp.part.slice(0, -1), agree = !pp.essere ? [pp.part] : ppPlural(p) ? [`${stem}i`, `${stem}e`] : [pp.part, `${stem}a`];
        ppConjCache[ck] = { it, accepted, en, enAll: [...new Set([en, ...enAll])], agree };
      }
      const f = ppConjCache[ck];
      return { key: ck, noun: n.noun, english: f.en, italian: f.it, accepted: f.accepted, englishAll: f.enAll, reg: 'neutral', note: n.note || null,
               example: null, exampleWord: null, natural: null, sentPerson: null, type: 'pp', rule: null, ownRule: null, swapRule: null, swapKeys: null,
               num: false, mech: false, mechPrompt: null, sub: null, ppPerson: p, pp: { ...n.pp, person: p, agree: f.agree } };
    });
  }
  // Why, after a wrong answer: the helper missing, wrong, or another person's; a regular ending on an irregular verb; the agreement
  const PP_AVERE = new Set(['ho', 'hai', 'ha', 'abbiamo', 'avete', 'hanno']), PP_ESSERE_FORMS = new Set(['sono', 'sei', 'è', 'e', 'siamo', 'siete']);
  function participioWhy(raw, card) {
    const p = card.pp;
    if (!p) return '';
    const words = String(raw).toLowerCase().normalize('NFC').replace(/[’‘`´]/g, "'").replace(/[^a-zà-ù' ]+/g, ' ').trim().split(/\s+/).filter(Boolean);
    if (!words.length) return '';
    const em = s => `<em>${s}</em>`, Inf = em(p.inf[0].toUpperCase() + p.inf.slice(1)), flat = w => w.replace(/è/g, 'e');
    const given = words[words.length - 1], helper = words.slice(0, -1), stem = p.part.slice(0, -1);
    const agree = p.agree || (p.essere ? [p.part, ppFeminine(p.part)] : [p.part]);
    const who = p.person ? personLabel[p.person] : p.subj === 'I' ? 'io' : 'it';
    const sameWord = given.slice(0, -1) === stem;   // the participle, whatever its ending
    const pat = PP_PATTERN_OF[p.inf], reason = pat && ((pat.becauseFor || {})[p.inf] || pat.because), because = reason ? ` — ${reason}` : '';
    const clitic = (/^(mi|ti|si|ci|vi) /.exec(card.italian) || [])[1];   // mi è mancato, ti sei seduto
    if (sameWord && !helper.length) return `Don't forget the helper: ${em(card.italian)}.`;
    if (sameWord) {
      if (helper.some(w => PP_AVERE.has(w)) && p.essere) return `${Inf} takes ${em('essere')}, not ${em('avere')}${because}: ${em(card.italian)}.`;
      if (clitic && !helper.includes(clitic)) return `Don't forget ${em(clitic)}${because}: ${em(card.italian)}.`;
      if (helper.some(w => PP_ESSERE_FORMS.has(w)) && !p.essere && !card.accepted.some(a => /\b(sono|è)\b/.test(a))) return `${Inf} takes ${em('avere')}: ${em(card.italian)}.`;
      const want = card.italian.split(' ').slice(-2, -1)[0], got = helper[helper.length - 1];
      if (p.person && want && got && flat(got) !== flat(want) && (PP_AVERE.has(got) || PP_ESSERE_FORMS.has(got))) return `For ${em(who)}, the helper is ${em(want)}: ${em(card.italian)}.`;
      if (p.essere && !agree.includes(given)) return `With ${em('essere')} the ending agrees with the subject: for ${em(who)}, ${agree.map(em).join(' or ')}.`;
      if (!p.essere && given !== p.part) return `With ${em('avere')} the participle stays as it is: ${em(card.italian)}.`;
    }
    if (!p.reg && given.slice(0, -1) === p.regForm.slice(0, -1)) {
      const fam = PP_FAMILIES.find(f => f[0] === p.fam);
      return `${Inf}’s participle is irregular: ${em(p.part)}${fam ? ` — the ${em(fam[1])} family` : ''}.`;
    }
    return '';
  }


  // =====================================================================
  // ===== ADJECTIVES — Aggettivi (ported from aggettivi.html)
  // =====================================================================
  // ============================================================================
  // The 100 adjectives of the original aggettivi game (its comment said 50; it holds 100).
  //
  // The user types the masculine singular (dictionary) form.
  // The "type" field marks the agreement pattern:
  //   "4" — four-form adjective (-o/-a/-i/-e), the largest group
  //   "2" — two-form adjective (-e/-i), no separate masculine/feminine ending
  //   "inv" — invariable, never changes
  //
  // The "note" field appears as a teaching tip on a wrong answer for the
  // handful of adjectives with quirks the dictionary form doesn't reveal.
  // ============================================================================
  // → data.js: adjData


  // Helpers ported verbatim (normalize renamed so it doesn't clash with the nouns')
  function normalizeAdj(s) {
    return s
      .toLowerCase()
      .trim()
      .replace(/[\u2018\u2019\u02BC\u02B9´`']/g, '')
      .replace(/[àáâã]/g, 'a')
      .replace(/[èéêë]/g, 'e')
      .replace(/[ìíîï]/g, 'i')
      .replace(/[òóôõö]/g, 'o')
      .replace(/[ùúûü]/g, 'u')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function typeLabel(t) {
    if (t === '4')   return '4-form · -o,-a,-i,-e';
    if (t === '2')   return '2-form · -e,-i';
    if (t === 'inv') return 'invariable';
    return '';
  }

  // For 4-form adjectives ending in -o, the feminine singular is the same
  // stem with -a. 2-form and invariable adjectives have only one singular
  // form, so no alternate to add.
  function acceptedForms(a) {
    const accepted = [a.it];
    if (a.type === '4' && a.it.endsWith('o')) {
      accepted.push(a.it.slice(0, -1) + 'a');
    }
    return accepted;
  }


  // → data.js: ADJ_FORMS
  // Extra spellings accepted for a form
  const ADJ_ALT_FORMS = { "grigio|fpl": ["grige"], "marrone|pl": ["marrone"] };
  const ADJ_CUES = { msg: 'masculine singular', fsg: 'feminine singular', mpl: 'masculine plural', fpl: 'feminine plural',
                     sg: 'singular', pl: 'plural', all: 'every form' };

  // History notes: the original game's tips are kept word for word (with a history
  // line added to some); every other adjective gets a new note
  const ADJ_NOTE_ADDITIONS = {
    buono: "English <b>bonbon</b> came from it too, through French.",
    bello: "<em>Bellus</em> meant pretty, a fond diminutive of <em>bonus</em>.",
    blu: "The older Italian <em>azzurro</em> is sky blue, the colour of the national teams, <em>gli Azzurri</em>.",
    marrone: "<em>Il marrone</em> is a large sweet chestnut, and the colour is named after it.",
    italiano: "Nationality adjectives take a small letter in Italian, as in <em>la cucina italiana</em>."
  };
  // → data.js: ADJ_NEW_NOTES

  // The original game's 11 themes, then agreement patterns
  const ADJ_THEMES = [
    { key: 'dimensione', label: 'Dimensione', en: 'Size & shape', nouns: ['grande','piccolo','alto','basso','lungo','corto','grosso','largo','stretto','profondo','leggero','pesante','breve','enorme','piatto'] },
    { key: 'qualita', label: 'Qualità', en: 'Quality', nouns: ['buono','cattivo','bello','brutto','vero','giusto','sbagliato','sicuro','certo','migliore','perfetto','ottimo','strano','semplice','chiaro','speciale','fantastico','stupido','normale','esatto','grave','impossibile','pericoloso','incredibile','naturale','peggiore','diretto','inutile','positivo','meraviglioso','terribile','falso','carino','particolare','negativo','assurdo','originale','preciso','straordinario','splendido','utile','puro','ovvio','classico','ridicolo','complicato','orribile','specifico','fondamentale','tipico','pessimo','adatto','magnifico','magico','raro','valido','assoluto','evidente','probabile','corretto','stupendo','pratico','complesso','notevole','finto','oscuro'] },
    { key: 'ordine', label: 'Ordine · età', en: 'Order & age', nouns: ['nuovo','vecchio','giovane','primo','ultimo','prossimo','moderno','antico','secondo','terzo','scorso','precedente','principale','continuo','solito','quarto','recente','finale','quinto','successivo','sesto','attuale','futuro','seguente','corrente','adulto','improvviso'] },
    { key: 'sensazione', label: 'Sensazione', en: 'Sensation', nouns: ['caldo','freddo','veloce','lento','dolce','amaro','salato','duro','morbido','fresco','rapido'] },
    { key: 'abilita', label: 'Abilità', en: 'Ability', nouns: ['forte','debole','facile','difficile','capace','potente'] },
    { key: 'emozioni', label: 'Emozioni', en: 'Emotions', nouns: ['felice','triste','stanco','contento','arrabbiato','calmo','nervoso','preoccupato','innamorato','tranquillo','preferito','orgoglioso','interessato','romantico'] },
    { key: 'ricchezza', label: 'Ricchezza', en: 'Wealth', nouns: ['ricco','povero','caro','economico','prezioso','finanziario'] },
    { key: 'stato', label: 'Stato', en: 'Condition', nouns: ['pieno','vuoto','aperto','chiuso','pulito','sporco','libero','occupato','comodo','rotto','sano','malato','vivo','morto','pronto','possibile','presente','necessario','intero','salvo','segreto','fermo','zitto','ferito','nascosto','fortunato','disponibile','nudo','ubriaco','convinto','fisico','mentale','domestico','sconosciuto'] },
    { key: 'colori', label: 'Colori', en: 'Colours', nouns: ['bianco','nero','rosso','verde','giallo','blu','grigio','rosa','viola','marrone'] },
    { key: 'personalita', label: 'Personalità', en: 'Personality', nouns: ['gentile','simpatico','intelligente','importante','interessante','divertente','noioso','serio','allegro','timido','onesto','generoso','coraggioso','bravo','umano','pazzo','attento','solare','sincero','violento','responsabile','attivo','sportivo','curioso'] },
    { key: 'nazionalita', label: 'Nazionalità', en: 'Nationality', nouns: ['italiano','francese','inglese','americano','tedesco','spagnolo','cinese','russo','europeo','giapponese','straniero'] },
    { key: 'confronto', label: 'Confronto', en: 'Comparing', nouns: ['altro','stesso','solo','migliore','unico','diverso','maggiore','simile','superiore','comune','peggiore','massimo','uguale','pari','minore','contrario','relativo','inferiore'] },
    { key: 'societa', label: 'Società', en: 'Public life', nouns: ['pubblico','generale','ufficiale','sociale','reale','nazionale','locale','politico','privato','personale','famoso','militare','civile','economico','noto','legale','europeo','ministeriale','regionale','internazionale','tecnico','sessuale','criminale','scientifico','storico','mondiale','commerciale','elettrico','femminile','armato','nucleare','federale','religioso','sacro','innocente','professionale','popolare','illegale','colpevole','cristiano','digitale','morale','nobile','scolastico','chimico','familiare'] },
    { key: 'distanza', label: 'Distanza', en: 'Near & far', nouns: ['vicino','lontano','interno','centrale','esterno','destro'] },
    { key: 'quantita', label: 'Quantità', en: 'How much', nouns: ['mezzo','vario','completo','medio','singolo','massimo','doppio','minimo','sufficiente','totale','ulteriore'] },
    { key: 'forme4', label: '4 forme', en: '-o · -a · -i · -e', nouns: adjData.filter(a => a.type === '4').map(a => a.it) },
    { key: 'forme2', label: '2 forme', en: '-e · -i', nouns: adjData.filter(a => a.type === '2').map(a => a.it) },
    { key: 'invariabili', label: 'Invariabili', en: 'Never change', nouns: adjData.filter(a => a.type === 'inv').map(a => a.it) },
    { key: 'acca', label: '-chi · -ghi', en: 'The plural adds an h', nouns: adjData.filter(a => /[cg]o$/.test(a.it) && /(chi|ghi)$/.test(ADJ_FORMS[a.it][2])).map(a => a.it) }
  ];

  // → data.js: ADJ_FREQUENCY_ORDER

  const ADJ_ITEMS = adjData.map(a => ({
    noun: a.it, en: a.en, it: a.it, adj: a,
    note: a.note ? (ADJ_NOTE_ADDITIONS[a.it] ? `${a.note} ${ADJ_NOTE_ADDITIONS[a.it]}` : a.note) : (ADJ_NEW_NOTES[a.it] || null)
  }));

  // =====================================================================
  // ===== PHRASES — Frasi (Oct 2026)
  // =====================================================================
  // → data.js: phraseData, PHRASE_NOTES

  const PHRASE_THEMES = [
    { key: 'saluti', label: 'Saluti', en: 'Greetings & goodbyes', nouns: phraseData.filter(p => p.themes.includes('saluti')).map(p => p.key) },
    { key: 'conoscersi', label: 'Conoscersi', en: 'Meeting people', nouns: phraseData.filter(p => p.themes.includes('conoscersi')).map(p => p.key) },
    { key: 'cortesia', label: 'Cortesia', en: 'Politeness', nouns: phraseData.filter(p => p.themes.includes('cortesia')).map(p => p.key) },
    { key: 'cavarsela', label: 'Cavarsela', en: 'Getting by', nouns: phraseData.filter(p => p.themes.includes('cavarsela')).map(p => p.key) },
    { key: 'reazioni', label: 'Reazioni', en: 'Reactions & conversation', nouns: phraseData.filter(p => p.themes.includes('reazioni')).map(p => p.key) },
    { key: 'tulei', label: 'Tu o Lei', en: 'Informal and formal forms', nouns: phraseData.filter(p => p.reg !== 'neutral').map(p => p.key) }
  ];

  // "The most common" order. Phrase-level frequency counts don't exist for most
  // conversational chunks, so this ranks by how many of the surveyed sources list each
  // phrase (most first), with everyday usefulness breaking ties.
  const PHRASE_ORDER = [
    'grazie', 'ciao', 'prego', 'mi-scusi', 'per-favore', 'grazie-mille', 'come-stai',
    'buona-giornata', 'figurati', 'quanto-costa', 'allora', 'buongiorno', 'buonasera', 'va-bene',
    'mi-dispiace', 'arrivederci', 'come-sta', 'di-niente', 'non-capisco', 'mi-chiamo', 'piacere',
    'magari', 'boh', 'vorrei', 'dove-il-bagno', 'il-conto', 'buona-serata', 'non-lo-so',
    'certo', 'davvero', 'dai', 'meno-male', 'scusa', 'come-va', 'tutto-bene',
    'd-accordo', 'ci-vediamo', 'a-presto', 'buonanotte', 'salve', 'come-ti-chiami', 'di-dove-sei',
    'non-fa-niente', 'non-ti-preoccupare', 'un-attimo', 'comunque', 'volentieri', 'puo-ripetere', 'mamma-mia',
    'in-bocca-al-lupo'
  ];

  const PHRASE_ITEMS = phraseData.map(p => ({ noun: p.key, display: p.it, it: p.it, en: p.en, phrase: p, note: PHRASE_NOTES[p.key] || null }));

  // ===== Avverbi e congiunzioni (Nov 2026): the little words — when, where, how much, how;
  // → data.js: AVV_DATA, AVV_EXAMPLES
  const AVV_ITEMS = AVV_DATA.map(p => ({ noun: p.key, display: p.it, it: p.it, en: p.en, phrase: p, note: p.note, example: AVV_EXAMPLES[p.key] || null }));
  const AVV_BY_KEY = new Map(AVV_DATA.map(p => [p.key, p]));
  const AVV_THEMES = [
    { key: 'tempo', label: "Tempo", en: "Time — when", nouns: AVV_DATA.filter(p => p.themes.includes('tempo')).map(p => p.key) },
    { key: 'luogo', label: "Luogo", en: "Place — where", nouns: AVV_DATA.filter(p => p.themes.includes('luogo')).map(p => p.key) },
    { key: 'quantita', label: "Quantità", en: "Amount — how much", nouns: AVV_DATA.filter(p => p.themes.includes('quantita')).map(p => p.key) },
    { key: 'modo', label: "Modo", en: "Manner — how", nouns: AVV_DATA.filter(p => p.themes.includes('modo')).map(p => p.key) },
    { key: 'certezza', label: "Sì, no, forse", en: "Yes, no & maybe", nouns: AVV_DATA.filter(p => p.themes.includes('certezza')).map(p => p.key) },
    { key: 'discorso', label: "Nel discorso", en: "Talking it through", nouns: AVV_DATA.filter(p => p.themes.includes('discorso')).map(p => p.key) },
    { key: 'domande', label: "Domande", en: "Question words", nouns: AVV_DATA.filter(p => p.themes.includes('domande')).map(p => p.key) },
    { key: 'unire', label: "E, ma, o", en: "And, but, or", nouns: AVV_DATA.filter(p => p.themes.includes('unire')).map(p => p.key) },
    { key: 'collegare', label: "Collegare", en: "Linking two clauses", nouns: AVV_DATA.filter(p => p.themes.includes('collegare')).map(p => p.key) }
  ];
  // → data.js: AVV_ORDER

  // Answers: punctuation, accents, apostrophes and spacing never count. English
  // contractions are expanded, so "don't" and "do not" are the same answer.
  function normPhraseIt(s) {
    return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '');
  }
  const EN_CONTRACTIONS = [
    [/\bi'm\b/g, 'i am'], [/\byou're\b/g, 'you are'], [/\bwe're\b/g, 'we are'], [/\bthey're\b/g, 'they are'],
    [/\bit's\b/g, 'it is'], [/\bthat's\b/g, 'that is'], [/\bwhat's\b/g, 'what is'], [/\bwhere's\b/g, 'where is'],
    [/\bhow's\b/g, 'how is'], [/\bwho's\b/g, 'who is'], [/\bthere's\b/g, 'there is'], [/\blet's\b/g, 'let us'],
    [/\bi'd\b/g, 'i would'], [/\bi'll\b/g, 'i will'], [/\bwe'll\b/g, 'we will'], [/\bcan't\b/g, 'cannot'],
    [/\bwon't\b/g, 'will not'], [/\b(\w+)n't\b/g, '$1 not'], [/\b(\w+)'ve\b/g, '$1 have']
  ];
  function normPhraseEn(s) {
    let t = String(s).toLowerCase().replace(/[’`‘]/g, "'").replace(/\([^)]*\)/g, ' ').replace(/…/g, ' ');
    for (const [re, to] of EN_CONTRACTIONS) t = t.replace(re, to);
    return t.replace(/[^a-z0-9]+/g, '');
  }
  // An apostrophe stands for a dropped vowel: a missing one is forgiven (dell amico), one
  // Italian doesn't have is not (del'pane, un'amico)
  const phraseElided = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘`´]/g, "'").match(/[a-z]+'/g) || [];
  function phraseElisionOk(guess, answer) {
    const have = phraseElided(answer);
    return phraseElided(guess).every(e => { const i = have.indexOf(e); if (i < 0) return false; have.splice(i, 1); return true; });
  }
  // ===== Numeri (Nov 2026): how Italian builds a number =====
  // One word up to 999.999 (duemilaventisei); milione and miliardo are nouns, written apart (due milioni).
  // The tens drop their last vowel before uno and otto (ventuno, ventotto); cento keeps its o before uno
  // and otto (centouno, centootto — centuno and centotto are written too) and drops it before ottanta
  // (centottanta); a tre at the very end of a longer number takes an accent (ventitré, milletré).
  const NUMERI_WORD = ['zero', 'uno', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove', 'dieci',
    'undici', 'dodici', 'tredici', 'quattordici', 'quindici', 'sedici', 'diciassette', 'diciotto', 'diciannove'];
  const NUMERI_TENS = ['', '', 'venti', 'trenta', 'quaranta', 'cinquanta', 'sessanta', 'settanta', 'ottanta', 'novanta'];
  const numeriAccent = w => (w.length > 3 && /tre$/.test(w) ? `${w.slice(0, -3)}tré` : w);
  function numeriBelow100(n) {
    if (n < 20) return NUMERI_WORD[n];
    const t = NUMERI_TENS[Math.floor(n / 10)], u = n % 10;
    return !u ? t : (u === 1 || u === 8 ? t.slice(0, -1) : t) + NUMERI_WORD[u];
  }
  function numeriBelow1000(n) {   // no accent yet: it goes on the whole word
    const h = Math.floor(n / 100), r = n % 100;
    const H = !h ? '' : h === 1 ? 'cento' : `${NUMERI_WORD[h]}cento`, R = r ? numeriBelow100(r) : '';
    if (!H || !R) return H + R;
    return (r >= 80 && r < 90 ? H.slice(0, -1) : H) + R;   // centottanta
  }
  function numeriWords(n) {
    if (n === 0) return 'zero';
    const parts = [], bil = Math.floor(n / 1e9), mil = Math.floor(n / 1e6) % 1000, th = Math.floor(n / 1000) % 1000, rest = n % 1000;
    const count = (k, one, many) => (k === 1 ? `un ${one}` : `${numeriAccent(numeriBelow1000(k).replace(/uno$/, 'un'))} ${many}`);   // ventun milioni
    if (bil) parts.push(count(bil, 'miliardo', 'miliardi'));
    if (mil) parts.push(count(mil, 'milione', 'milioni'));
    const small = (th ? (th === 1 ? 'mille' : `${numeriBelow1000(th)}mila`) : '') + (rest ? numeriBelow1000(rest) : '');
    if (small) parts.push(numeriAccent(small));
    return parts.join(' ');
  }
  // Other spellings people write, all accepted: centuno, centotto, centoottanta; ventuno milioni
  function numeriAlts(n) {
    const w = numeriWords(n), out = new Set();
    if (/centouno/.test(w)) out.add(w.replace(/centouno/g, 'centuno'));
    if (/centootto/.test(w)) out.add(w.replace(/centootto/g, 'centotto'));
    if (/centottant/.test(w)) out.add(w.replace(/centottant/g, 'centoottant'));
    if (/\bun (milioni|miliardi)\b/.test(w) === false && /un (milioni|miliardi)/.test(w)) out.add(w);
    if (/(^|\s)(\S*)un (milioni|miliardi)/.test(w)) out.add(w.replace(/un (milioni|miliardi)/, 'uno $1'));
    out.delete(w);
    return [...out];
  }
  // The parts a number is built from, for the answer side and the builder: 1987 → mille · novecento · ottanta · sette
  function numeriParts(n) {
    if (n === 0) return [{ w: 'zero', v: 0 }];
    const out = [], bil = Math.floor(n / 1e9), mil = Math.floor(n / 1e6) % 1000, th = Math.floor(n / 1000) % 1000, rest = n % 1000;
    if (bil) out.push({ w: bil === 1 ? 'un miliardo' : numeriWords(bil * 1e9), v: bil * 1e9 });
    if (mil) out.push({ w: mil === 1 ? 'un milione' : numeriWords(mil * 1e6), v: mil * 1e6 });
    if (th) out.push({ w: th === 1 ? 'mille' : `${numeriBelow1000(th)}mila`, v: th * 1000 });
    if (rest) {
      const h = Math.floor(rest / 100), r = rest % 100;
      if (h) out.push({ w: h === 1 ? 'cento' : `${NUMERI_WORD[h]}cento`, v: h * 100 });
      if (r >= 20 && r % 10) out.push({ w: NUMERI_TENS[Math.floor(r / 10)], v: r - (r % 10) }, { w: NUMERI_WORD[r % 10], v: r % 10 });
      else if (r) out.push({ w: numeriBelow100(r), v: r });
    }
    return out;
  }
  const numeriDigits = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');   // 1.000, 21.000 — Italian thousands
  // → data.js: NUMERI_NOTES
  function numeriNote(n) {   // the rule a spelling uses, for numbers without a note of their own (plain sentences since Dec 2026)
    const w = numeriWords(n), em = s => `<em>${s}</em>`;
    if (n < 100) {
      const tens = NUMERI_TENS[Math.floor(n / 10)], u = n % 10;
      if (u === 1 || u === 8) return `${em(tens)} + ${em(NUMERI_WORD[u])} makes ${em(w)}. The tens drop their last vowel before ${em('uno')} and ${em('otto')}.`;
      if (u === 3) return `${em(tens)} + ${em('tre')} makes ${em(w)}. A ${em('tre')} at the end of a longer number takes an accent.`;
      return `${em(tens)} + ${em(NUMERI_WORD[u])} makes ${em(w)}. Tens, then units, all in one word.`;
    }
    if (n < 1000) {
      const r = n % 100, alt = numeriAlts(n)[0];
      if (r === 1 || r === 8) return `${em('Cento')} keeps its o before ${em(r === 1 ? 'uno' : 'otto')}, so ${em(w)}. ${em(alt)} is written too.`;
      if (r >= 80 && r < 90) return `${em('Cento')} loses its o before ${em('ottanta')}, so ${em(w)}.`;
      if (/tré$/.test(w)) return `Hundreds and the rest, in one word, so ${em(w)}. The final ${em('tre')} takes an accent.`;
      return `${em('Cento')} never changes, as in ${em('duecento')} and ${em('trecento')}. The rest joins on in one word, so ${em(w)}.`;
    }
    if (n < 1e6) {
      if (n < 2000) return `${em('Mille')}, then the rest, all in one word, so ${em(w)}.${/tré$/.test(w) ? ` The final ${em('tre')} takes an accent.` : ''}`;
      if (/centottant/.test(w)) return `${em('Cento')} loses its o before ${em('ottanta')}, and ${em('mille')} becomes ${em('mila')}. All one word, so ${em(w)}.`;
      return `From two thousand up, ${em('mille')} becomes ${em('mila')}. It's all one word, so ${em(w)}.`;
    }
    return `${em('Milione')} and ${em('miliardo')} are nouns. They're written apart, with plurals ${em('milioni')} and ${em('miliardi')}. Put ${em('di')} before what they count, as in ${em(`${w} di euro`)}.`;
  }
  const NUMERI_THEMES_DEF = [   // simply counting (Nov 2026: three rows, no topics)
    ['cento', 'Da zero a cento', 'every number'], ['diecimila', 'Fino a diecimila', 'by hundreds'], ['milione', 'Fino a un milione', 'by ten thousands']];
  const NUMERI_DATA = (() => {
    const out = [];
    const add = (theme, key, en, it, itAlts = [], enAlts = []) => out.push({ key, en, it, itAlts: [...new Set(itAlts)].filter(x => x !== it), enAlts: [...new Set(enAlts)].filter(x => x !== en),
                                                                          reg: 'neutral', themes: [theme], num: true, note: NUMERI_NOTES[key] || null });
    const cardinal = (theme, n) => { add(theme, `n${n}`, numeriDigits(n), numeriWords(n), numeriAlts(n)); out[out.length - 1].note = out[out.length - 1].note || numeriNote(n); };
    for (let n = 0; n <= 100; n++) cardinal('cento', n);                   // every number
    for (let n = 200; n <= 10000; n += 100) cardinal('diecimila', n);      // every hundred (0 and 100 are counted above)
    for (let n = 20000; n <= 1000000; n += 10000) cardinal('milione', n);  // every ten thousand
    return out;
  })();
  const NUMERI_ITEMS = NUMERI_DATA.map(p => ({ noun: p.key, display: p.it, it: p.it, en: p.en, phrase: p, note: p.note }));
  const NUMERI_THEMES = NUMERI_THEMES_DEF.map(([key, label, en]) => ({ key, label, en, nouns: NUMERI_DATA.filter(p => p.themes.includes(key)).map(p => p.key) }));
  const NUMERI_MODES = { 'en-it': 'In lettere — the digits, you write the words', 'it-en': 'In cifre — the words, you type the digits', listen: 'A orecchio — you hear it, you type the digits' };

  function checkPhraseAnswer(rawGuess, card, itToEn) {
    if (itToEn) {
      const g = normPhraseEn(rawGuess);
      return { correct: g !== '' && card.englishAll.some(e => normPhraseEn(e) === g) };
    }
    const g = normPhraseIt(rawGuess);
    const match = card.accepted.find(a => normPhraseIt(a) === g && phraseElisionOk(rawGuess, a));
    return { correct: g !== '' && !!match, match };
  }


  // Validate coverage — logs only, no UI impact. A noun CAN appear in
  // multiple themes (themes are tags, not exclusive buckets) — we only
  // flag accidental duplicates within a single theme.
  // ===== The word engine's small words and names (Scrittura and the Racconti read text with them) =====

  // → data.js: STORY_FN, STORY_NAMES
  // A word right after one of these is read as a noun when it could also be a verb
  // form: la porta (the door), not porta (carries); quanto lavoro, not lavoro (I work)
  const STORY_DETERMINERS = new Set(["il", "lo", "la", "i", "gli", "le", "l'", "un", "uno", "una", "un'", "del", "dello", "della", "dei",
    "degli", "delle", "dell'", "al", "allo", "alla", "ai", "agli", "alle", "all'", "dal", "dallo", "dalla", "dai", "dagli", "dalle", "dall'",
    "nel", "nello", "nella", "nei", "negli", "nelle", "nell'", "sul", "sullo", "sulla", "sui", "sugli", "sulle", "sull'", "in", "di", "a",
    "da", "con", "su", "per", "tra", "fra", "mio", "mia", "tuo", "tua", "suo", "sua", "questo", "questa", "quello", "quella", "quanto", "quanta", "ogni",
    // Dec 2026, with Questo e quello: qualche domanda, not qualche (I) ask
    "questi", "queste", "quest'", "quel", "quell'", "quei", "quegli", "quelle", "qualche", "alcuni", "alcune", "nessun", "nessun'", "nessuna",
    "molta", "molti", "molte", "poca", "pochi", "poche", "tanta", "tanti", "tante", "troppa", "troppi", "troppe"]);

  // ===== The word engine: Italian text read against the decks (the sentence sections and the Racconti) =====
  function storyEsc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // ----- Words: which card (or meaning) each word of the text belongs to -----
  const STORY_WORD_RE = /[A-Za-zÀ-ÖØ-öø-ÿ]+'|[A-Za-zÀ-ÖØ-öø-ÿ]+|\d+/g;
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  let storyIndexCache = null;
  function storyIndex() {
    if (storyIndexCache) return storyIndexCache;
    const verb = new Map(), adj = new Map(), noun = new Map(), phrase1 = new Map(), phraseN = new Map();
    for (const [subj, list] of [['verbs', verbData], ['irregular', irregularVerbData]]) {
      for (const v of list) {
        if (!verb.has(v.it)) verb.set(v.it, { ref: `${subj}:${v.it}`, persons: null });
        for (const [p, f] of Object.entries(v.conj)) {
          const e = verb.get(f);
          if (!e) verb.set(f, { ref: `${subj}:${v.it}`, persons: [p] });
          else if (e.ref === `${subj}:${v.it}` && e.persons && !e.persons.includes(p)) e.persons.push(p);
        }
      }
    }
    for (const a of adjData) for (const f of ADJ_FORMS[a.it]) if (!adj.has(f)) adj.set(f, `adjectives:${a.it}`);
    for (const n of NOUN_ITEMS) if (!noun.has(n.noun)) noun.set(n.noun, `nouns:${n.noun}`);
    for (const p of phraseData) {
      for (const s of [p.it, ...p.itAlts]) {
        const t = (String(s).match(STORY_WORD_RE) || []).map(x => x.toLowerCase());
        if (t.length === 1 && !phrase1.has(t[0])) phrase1.set(t[0], `phrases:${p.key}`);
        else if (t.length > 1 && !phraseN.has(t.join(' '))) phraseN.set(t.join(' '), `phrases:${p.key}`);
      }
    }
    return (storyIndexCache = { verb, adj, noun, phrase1, phraseN });
  }
  function storyResolveWord(ch, w, prev, idx) {
    const n = w.toLowerCase();
    const withPersons = ref => {
      const e = idx.verb.get(n);
      return e && e.ref === ref && e.persons ? { ref, persons: e.persons } : { ref };
    };
    if (own(ch.senses, n)) return withPersons(ch.senses[n]);
    if (own(ch.glossary, n)) return { ref: `story:${ch.glossary[n]}` };
    if (/^[A-ZÀ-Ö]/.test(w) && own(STORY_NAMES, n)) return { ref: `name:${n}` };
    if (prev && STORY_DETERMINERS.has(prev) && idx.noun.has(n)) return { ref: idx.noun.get(n) };
    if (idx.phrase1.has(n)) return { ref: idx.phrase1.get(n) };
    if (idx.verb.has(n)) return withPersons(idx.verb.get(n).ref);
    if (idx.adj.has(n)) return { ref: idx.adj.get(n) };
    if (idx.noun.has(n)) return { ref: idx.noun.get(n) };
    if (own(STORY_FN, n)) return { ref: `fn:${n}` };
    if (own(STORY_NAMES, n)) return { ref: `name:${n}` };
    if (/^\d+$/.test(n)) return { ref: null, num: true };
    return { ref: null, unknown: true };
  }
  // A sentence as text and word segments; a phrase (from the chapter's glossary or
  // the Frasi deck) is one segment when its words are separated only by spaces
  function storySegments(ch, text) {
    const idx = storyIndex();
    const words = [...String(text).matchAll(STORY_WORD_RE)].map(m => ({ s: m[0], n: m[0].toLowerCase(), a: m.index, b: m.index + m[0].length }));
    const joined = k => /^\s*$/.test(text.slice(words[k].b, words[k + 1].a));
    const segs = [];
    let pos = 0;
    for (let i = 0; i < words.length;) {
      if (words[i].a > pos) segs.push({ text: text.slice(pos, words[i].a) });
      let hit = null;
      for (let L = Math.min(4, words.length - i); L >= 2 && !hit; L--) {
        let ok = true;
        for (let k = i; k < i + L - 1; k++) if (!joined(k)) { ok = false; break; }
        if (!ok) continue;
        const key = words.slice(i, i + L).map(w => w.n).join(' ');
        if (own(ch.glossary, key)) hit = { L, ref: `story:${ch.glossary[key]}` };
        else if (idx.phraseN.has(key)) hit = { L, ref: idx.phraseN.get(key) };
      }
      if (hit) {
        segs.push({ text: text.slice(words[i].a, words[i + hit.L - 1].b), ref: hit.ref });
        pos = words[i + hit.L - 1].b;
        i += hit.L;
        continue;
      }
      segs.push({ text: words[i].s, ...storyResolveWord(ch, words[i].s, i > 0 ? words[i - 1].n : null, idx) });
      pos = words[i].b;
      i++;
    }
    if (pos < text.length) segs.push({ text: text.slice(pos) });
    return segs;
  }
  const splitRef = ref => { const c = ref.indexOf(':'); return [ref.slice(0, c), ref.slice(c + 1)]; };
  let storyItemMaps = null;
  function storyItem(subj, key) {
    if (!storyItemMaps) {
      const src = { nouns: NOUN_ITEMS, verbs: VERB_ITEMS, irregular: IRREG_ITEMS, adjectives: ADJ_ITEMS, phrases: PHRASE_ITEMS };
      storyItemMaps = Object.fromEntries(Object.entries(src).map(([s, items]) => [s, new Map(items.map(n => [n.noun, n]))]));
    }
    return storyItemMaps[subj] ? storyItemMaps[subj].get(key) || null : null;
  }

  // ===== Racconti (Nov 2026): short stories to read. Tap a word you don't know: it's marked at once (saved there and
  // → data.js: RACCONTI, RACCONTI_WORDS, RACCONTI_AUDIO
  const RACCONTI_WORDS_KEY = 'mazzo-racconti-words-v1';   // { `card key@story`: { ref, story, p, f, on, at } } — every mark and unmark; the newer wins (before Dec 22 2026, the card key alone)
  const RACCONTI_READ_KEY = 'mazzo-racconti-read-v1';     // { story: { p, done, at } } — where you were
  const RACCONTI_ITEMS = [], RACCONTI_ORDER = [];         // the section's deck: rebuilt from the marks (raccontiRebuild)
  const RACCONTI_THEMES = RACCONTI.map(s => ({ key: s.id, label: s.title, en: `Racconto ${s.n}`, nouns: [] }));
  const RACCONTO_PERSON = { io: 'io', tu: 'tu', lui: 'lui / lei', noi: 'noi', voi: 'voi', loro: 'loro' };
  const raccontoById = id => RACCONTI.find(s => s.id === id) || null;
  // A marked deck word keeps its deck's key (binario, prendere, come): practise it in either place and both count
  // (ripassoTwins); the small words, phrases and the stories' own words keep their kind in front, so no key meets a deck's
  const RACCONTO_LINKED = new Set(['nouns', 'verbs', 'irregular', 'adjectives', 'avverbi']);
  const raccontoKey = ref => { const [k, key] = splitRef(ref); return RACCONTO_LINKED.has(k) ? key : ref.replace(':', '-'); };
  function raccontiLoad(key) {
    try { const v = JSON.parse(localStorage.getItem(key) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (e) { return {}; }
  }
  function raccontiSave(key, v) {   // at once — nothing to press, nothing to wait for; the sync follows by itself
    try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* storage full */ }
    syncTouched();
  }
  // What a word is: its dictionary form and meaning (a name: just what it names)
  function raccontoInfo(story, ref, form, persons) {
    const [kind, key] = splitRef(ref);
    const from = (it, en, alts) => ({ kind, key, it, en, alts: alts || [], persons: persons || null });
    if (kind === 'nouns') { const n = NOUN_ITEMS.find(x => x.noun === key); return n ? from(n.it, n.en) : null; }
    if (kind === 'verbs' || kind === 'irregular') { const v = [...verbData, ...irregularVerbData].find(x => x.it === key); return v ? from(v.it, v.en) : null; }
    if (kind === 'adjectives') { const a = adjData.find(x => x.it === key); return a ? from(a.it, a.en) : null; }
    if (kind === 'phrases') { const q = phraseData.find(x => x.key === key); return q ? from(q.it, q.en, q.itAlts) : null; }
    if (kind === 'avverbi') { const q = AVV_BY_KEY.get(key); return q ? from(q.it, q.en, q.itAlts) : null; }
    if (kind === 'fn') return own(STORY_FN, key) ? from(key, STORY_FN[key]) : null;
    if (kind === 'story') { const w = RACCONTI_WORDS[key]; return w ? from(w.it, w.en, w.alts) : null; }
    if (kind === 'name') { const g = (story && story.names && story.names[key]) || STORY_NAMES[key]; return g ? { kind, key, it: form || key, en: g, name: true, alts: [] } : null; }
    return null;
  }
  // The sentence of the story a word was met in — its card's example
  function raccontoSentence(story, p, form) {
    const text = (story.paragraphs[p] || '').trim();
    const parts = text.match(/[^.!?…]+[.!?…]+[»"]*|[^.!?…]+$/g) || [text];
    const re = new RegExp(`(^|[^\\p{L}'])${String(form).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'iu');
    return (parts.find(x => re.test(x)) || parts[0]).replace(/^[\s«»"]+|[\s«»"]+$/g, '').trim();
  }
  function raccontoItem(rec) {   // a marked word's card: its dictionary form, its meaning, the sentence you met it in
    const story = raccontoById(rec.story), info = story && raccontoInfo(story, rec.ref, rec.f);
    if (!info || info.name || !info.en) return null;
    const key = raccontoKey(rec.ref), bare = String(info.it).replace(/^(il|lo|la|i|gli|le)\s+|^l'/i, '');
    const alts = [...new Set([...(info.alts || []), ...(bare !== info.it ? [bare] : [])])].filter(a => a !== info.it);
    const phrase = { key, it: info.it, en: info.en, enAlts: [], itAlts: alts, reg: 'neutral', themes: [rec.story] };
    return { noun: key, display: info.it, it: info.it, en: info.en, phrase, note: `From the story <em>${storyEsc(story.title)}</em>.`,
             example: [raccontoSentence(story, rec.p, rec.f), ''], exampleWord: rec.f, story: rec.story };
  }
  function raccontiRebuild() {   // the deck from the marks: one card per marked word, in the order you marked them
    const words = raccontiLoad(RACCONTI_WORDS_KEY);
    const recs = Object.values(words).filter(r => r && r.on && raccontoById(r.story)).sort((a, b) => (a.at || 0) - (b.at || 0));
    RACCONTI_ITEMS.length = 0; RACCONTI_ORDER.length = 0;
    RACCONTI_THEMES.forEach(th => { th.nouns.length = 0; });
    for (const rec of recs) {
      const item = raccontoItem(rec);
      if (!item) continue;
      if (!RACCONTI_ITEMS.some(n => n.noun === item.noun)) { RACCONTI_ITEMS.push(item); RACCONTI_ORDER.push(item.noun); }   // marked in two stories: one card, among both stories' words
      const th = raccontoTheme(rec.story);
      if (!th.nouns.includes(item.noun)) th.nouns.push(item.noun);
    }
  }
  // A mark belongs to the story you made it in (Dec 22 2026, Nassim: a word marked in one was highlighted in all of them)
  const raccontoMarks = storyId => Object.values(raccontiLoad(RACCONTI_WORDS_KEY)).filter(r => r && r.on && r.ref && r.story === storyId);
  const raccontoMarked = storyId => new Set(raccontoMarks(storyId).map(r => raccontoKey(r.ref)));
  function raccontoMark(storyId, ref, form, p) {
    const words = raccontiLoad(RACCONTI_WORDS_KEY);
    words[`${raccontoKey(ref)}@${storyId}`] = { ref, story: storyId, p, f: form, on: 1, at: Date.now() };
    raccontiSave(RACCONTI_WORDS_KEY, words);
    raccontiRebuild();
  }
  function raccontoUnmark(key, storyId) {
    const words = raccontiLoad(RACCONTI_WORDS_KEY);
    for (const [k, r] of Object.entries(words)) {   // kept, switched off: so an older mark on another device doesn't bring it back
      if (r && r.on && r.ref && r.story === storyId && raccontoKey(r.ref) === key) words[k] = { ...r, on: 0, at: Date.now() };
    }
    raccontiSave(RACCONTI_WORDS_KEY, words);
    raccontiRebuild();
  }
  // How well you know a marked word, 0 (new) → 1 (known): its card's record in either direction, by the maps' own rule
  function raccontoStrengths() {
    const dirs = ['en-it', 'it-en'].map(d => ({ srs: loadSrs('racconti', d), st: readStats('racconti', d) }));
    return key => {
      let best = 0;
      for (const { srs, st } of dirs) {
        const r = srs[key], s = st[key];
        if (knowState(r, s).known) return 1;
        const last = String((r && r.h) || '').slice(-10), right = (last.match(/1/g) || []).length;
        best = Math.max(best, Math.min(0.9, (right / 8) * 0.65 + Math.min(1, ((r && r.rd) || 0) / 3) * 0.25));
      }
      return best;
    };
  }
  const raccontoAlpha = a => (0.1 + 0.55 * (1 - a)).toFixed(2);   // the mark's highlight: strong when new, fading as you learn
  const raccontoWords = s => s.paragraphs.filter(x => x !== '---').reduce((n, x) => n + (x.match(STORY_WORD_RE) || []).length, 0);
  function raccontoLearning(storyId) {   // marked words not yet known — a story's, or every story's
    const strength = raccontoStrengths();
    return [...new Set(RACCONTI_THEMES.filter(th => !storyId || th.key === storyId).flatMap(th => th.nouns))].filter(k => strength(k) < 1);
  }
  // ---- The contents (Dec 22 2026, B on the canvas "Il Mazzo — a quieter Racconti") ----
  // A book's contents page: a line per story, its title, dots, and how many of its paragraphs are correct, with what it's
  // about underneath. The open story sits beside the lines from 900px (under its own line below that, drawn in one place
  // only): read it, write it back, the same score, and Le mie parole, folded, where its marked words go in your hand.
  let raccontiOpen = null;   // the story opened, this visit (null: the one you were last in; '' none, on a narrow screen)
  let raccontiWordsOpen = false;   // Le mie parole, unfolded in the open story
  const raccontiWideQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(min-width: 900px)') : null;
  const raccontiWide = () => !raccontiWideQuery || raccontiWideQuery.matches;
  function raccontiLatest() {   // the story you were last in, reading or writing
    const read = raccontiLoad(RACCONTI_READ_KEY), write = raccontiLoad(RACCONTI_WRITE_KEY);
    const at = s => Math.max(+(read[s.id] && read[s.id].at) || 0, +(write[s.id] && write[s.id].at) || 0);
    return RACCONTI.reduce((best, s) => (at(s) > at(best) ? s : best), RACCONTI[0]);
  }
  const raccontoTheme = id => RACCONTI_THEMES.find(th => th.key === id);
  // The stories under their level (Dec 2026, Nassim: the five in an A1 section, an A2 one to follow): a heading per
  // level that has a story, in this order, so a story's own `level` is all a new section needs
  const RACCONTI_LEVELS = [['A1', 'beginner'], ['A2', 'elementary']];
  const raccontiLevelHTML = (level, en, n) => `<div class="map-group rc-level" data-level="${level}" role="heading" aria-level="3"><span class="map-group-name">${level}</span><span class="map-group-en">${en} · ${n} ${n === 1 ? 'story' : 'stories'}</span><span class="rc-level-score" aria-hidden="true"><span class="rcw-wide">paragraphs </span>correct</span></div>`;
  function raccontoRowHTML(s, isOpen, wide, byKey) {
    return `
      <div class="rc-row${isOpen ? ' open' : ''}" data-story="${s.id}">
        <button type="button" class="rc-row-head" data-rc-row="${s.id}" aria-expanded="${isOpen}">
          <span class="rc-row-line"><span class="rc-row-it" lang="it">${storyEsc(s.title)}</span><span class="rc-row-dots" aria-hidden="true"></span>${s.english ? `<span class="rc-row-score">${rcwCorrect(s).size} of ${rcwText(s).length}<span class="vh"> paragraphs correct</span></span>` : ''}</span>
          <span class="rc-row-blurb">${storyEsc(s.blurb)}</span>
        </button>
        ${isOpen && !wide ? `<div class="endings map-inline rc-panel">${raccontoPanelHTML(s, byKey)}</div>` : ''}
      </div>`;
  }
  const raccontoPlace = id => { const read = raccontiLoad(RACCONTI_READ_KEY)[id] || {}; return read.p > 0 ? read.p : 0; };   // where Continua picks up
  function raccontoPanelHTML(s, byKey) {
    const read = raccontiLoad(RACCONTI_READ_KEY)[s.id] || {}, at = raccontoPlace(s.id), th = raccontoTheme(s.id), n = th.nouns.length, right = rcwCorrect(s).size, total = rcwText(s).length;
    const met = new Map(raccontoMarks(s.id).map(r => [raccontoKey(r.ref), r.p])), learning = raccontoLearning(s.id).length, added = n > 0 && topicComplete(th) && topicInHand(th);
    const word = k => { const w = byKey.get(k); return `<button type="button" class="rc-word" data-open="${s.id}" data-at="${met.get(k) || 0}" data-word="${escapeHTML(k)}" title="Open the story at this word"><span class="rc-word-it" lang="it">${escapeHTML(w.it)}</span><span>${escapeHTML(w.en)}</span></button>`; };
    return `
      <h3 class="endings-title" lang="it">${storyEsc(s.title)}</h3>
      <div class="endings-sub">${s.level} · ${raccontoWords(s).toLocaleString('en-GB')} words · ${s.minutes} min</div>
      <div class="rc-actions">
        <button type="button" class="submit" data-open="${s.id}"${at > 0 ? ` data-at="${at}"` : ''} data-gloss="auto">${at > 0 ? 'Continua' : read.done ? 'Rileggi' : 'Leggi'}</button>
        ${s.english ? `<button type="button" class="submit secondary" data-write="${s.id}" data-gloss="scrivi dall'inglese">Scrivi dall’inglese</button>` : ''}
      </div>
      ${s.english ? `<div class="rc-score">${rcwScoreHTML(right, total)}${rcwBarHTML(right, total)}</div>` : ''}
      <button type="button" class="rc-fold" data-rc-fold aria-expanded="${raccontiWordsOpen}"><span class="rc-fold-name" lang="it" data-gloss="le mie parole">Le mie parole</span><span class="rc-fold-n">${n || 'none yet'}</span><svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 2l4 4-4 4"/></svg></button>
      <div class="rc-words"${raccontiWordsOpen ? '' : ' hidden'}>
        ${n ? `<div class="rc-words-do">${learning ? `<button type="button" class="submit secondary" data-practise="${s.id}" data-gloss="ripassa">Ripassa · ${learning}</button>` : ''}<button type="button" class="submit secondary rc-add${added ? ' in' : ''}" data-rc-toggle="${s.id}" aria-pressed="${added}" title="${added ? 'Take these words out of your deck' : 'Put these words in your deck'}">${added ? '✓ In deck' : `＋ Add ${n}`}</button></div>${th.nouns.map(word).join('')}`
          : '<p class="rc-empty">Tap a word you don’t know as you read, and press <em lang="it">Segna</em>.</p>'}
      </div>`;
  }
  function renderRaccontiHome() {
    raccontiRebuild();
    const wide = raccontiWide();
    if (raccontiOpen === null || (raccontiOpen && !raccontoById(raccontiOpen))) raccontiOpen = raccontiLatest().id;
    const shown = raccontiOpen || (wide ? raccontiLatest().id : '');
    const byKey = new Map(RACCONTI_ITEMS.map(n => [n.noun, n])), cur = raccontoById(shown);
    gameArea.innerHTML = `
      <div class="rc-home">
        <p class="vh map-dir">Le storie · ${DIR_LABELS[mapDir('racconti')].long}</p>
        <div class="map-layout">
          <div class="map-rows">${RACCONTI_LEVELS.map(([level, en]) => [level, en, RACCONTI.filter(s => s.level === level)]).filter(([, , list]) => list.length)
            .map(([level, en, list]) => raccontiLevelHTML(level, en, list.length) + list.map(s => raccontoRowHTML(s, s.id === shown, wide, byKey)).join('')).join('')}</div>
          <aside class="endings map-panel rc-panel" id="map-panel" data-panel-of="${cur ? escapeHTML(cur.id) : ''}" aria-label="${cur ? escapeHTML(cur.title) : 'The story you open'}">${wide && cur ? raccontoPanelHTML(cur, byKey) : ''}</aside>
        </div>
      </div>`;
    const on = (sel, fn) => gameArea.querySelectorAll(sel).forEach(b => b.addEventListener('click', () => fn(b)));
    on('[data-rc-row]', b => {
      const id = b.dataset.rcRow, narrow = !raccontiWide();
      if (id !== raccontiOpen) raccontiWordsOpen = false;
      raccontiOpen = narrow && raccontiOpen === id ? '' : id;   // on a narrow screen a second tap folds it away
      renderRaccontiHome();
      syncRoute();
      const row = gameArea.querySelector(`.rc-row[data-story="${id}"]`);
      if (narrow && row && row.scrollIntoView) row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
    on('[data-rc-toggle]', b => {   // a story's words, in or out of your deck (the hand)
      const th = raccontoTheme(b.dataset.rcToggle);
      if (!th || !th.nouns.length) return;
      if (topicInHand(th) && topicComplete(th)) topicsOut([th.key]); else topicsIn([th.key]);
      updateReadout();
      renderRaccontiHome();
    });
    on('[data-open]', b => openRacconto(b.dataset.open, +(b.dataset.at || 0), b.dataset.word || null));
    on('[data-practise]', b => raccontoPractise(raccontoLearning(b.dataset.practise)));
    on('[data-write]', b => openRacconto(b.dataset.write, 0, null, 'en'));
    on('[data-rc-fold]', b => { raccontiWordsOpen = b.nextElementSibling.hidden; b.nextElementSibling.hidden = !raccontiWordsOpen; b.setAttribute('aria-expanded', raccontiWordsOpen); });
    applyDockReach();
  }
  if (raccontiWideQuery) {   // across 900px the open story moves between the panel and its row
    const redraw = () => { if (subject === 'racconti' && container.dataset.view === 'setup' && gameArea.querySelector('.rc-home')) keepPanelScroll(renderRaccontiHome); };
    if (typeof raccontiWideQuery.addEventListener === 'function') raccontiWideQuery.addEventListener('change', redraw); else if (raccontiWideQuery.addListener) raccontiWideQuery.addListener(redraw);
  }
  // ---- The reader ----
  let raccontoState = null, raccontoScroll = null, raccontoSpeech = null, rcw = null;   // rcw: writing it back (below)
  function openRacconto(id, at, word, mode) {
    const s = raccontoById(id);
    if (!s) return;
    raccontoStopSpeaking();
    raccontoDetach();
    container.dataset.view = 'racconto'; syncPinnedChart();
    raccontoState = { s, p: at || 0, mode: 'it', counted: false };
    if (mode === 'en') { raccontoState.mode = 'en'; rcwBegin(at || (rcwOpenProva(id) || {}).cur || 0); }
    renderRaccontoReader();
    if (mode === 'en') rcwScrollTo(rcw.p);
    else {
      const target = at ? gameArea.querySelector(`.rc-para[data-p="${at}"]`) : null;
      try { if (target) target.scrollIntoView({ block: 'start' }); else window.scrollTo(0, 0); } catch (e) { /* jsdom */ }
      if (word) gameArea.querySelectorAll('.rc-w').forEach(w => { if (raccontoKey(w.dataset.ref) === word) w.classList.add('is-flash'); });
    }
    raccontoScroll = () => raccontoTrack();
    window.addEventListener('scroll', raccontoScroll, { passive: true });
    syncRoute();
  }
  function renderRaccontoReader() {
    const { s } = raccontoState, en = raccontoState.mode === 'en', marked = raccontoMarked(s.id), strength = raccontoStrengths();
    let first = true;
    const paras = en ? rcwParasHTML() : s.paragraphs.map((text, i) => {
      if (text === '---') return `<div class="rc-break" aria-hidden="true">⁂</div>`;
      const body = storySegments(s, text).map(sg => {
        const shown = storyEsc(sg.text.replace(/'/g, '’'));
        if (!sg.ref) return shown;
        const key = raccontoKey(sg.ref), on = marked.has(key), a = on ? strength(key) : 0, name = sg.ref.startsWith('name:');
        const cls = `rc-w${name ? ' is-name' : ''}${on ? (a >= 1 ? ' is-learnt' : ' is-marked') : ''}`;
        return `<span class="${cls}" role="button" tabindex="0" data-ref="${storyEsc(sg.ref)}" data-f="${storyEsc(sg.text)}"${sg.persons ? ` data-persons="${sg.persons.join(',')}"` : ''}${on && a < 1 ? ` style="--a: ${raccontoAlpha(a)}"` : ''}>${shown}</span>`;
      }).join('');
      const cls = `rc-p${first ? ' rc-first' : ''}${/^«/.test(text) ? ' rc-said' : ''}`;
      first = false;
      return `<div class="rc-para" data-p="${i}"><button type="button" class="rc-listen" data-listen="${i}" aria-label="${raccontoTape() ? 'Listen from here' : 'Listen to this paragraph'}">${TAPE_ICO.play}</button><p class="${cls}" lang="it">${body}</p></div>`;
    }).join('');
    const learning = raccontoLearning(s.id).length;
    gameArea.innerHTML = `
      <article class="rc-reader${en ? ' is-writing' : ''}" aria-labelledby="rc-title">
        <div class="rc-bar">
          <button type="button" class="ghost rc-back" id="rc-back">‹ Indice</button>
          <span class="rc-bar-title" lang="it">${storyEsc(s.title)}</span>
          <div class="rc-mode" role="group" aria-label="Read it in Italian, or write it from the English"><button type="button" data-mode="it" aria-pressed="${!en}">Italiano</button><button type="button" data-mode="en" aria-pressed="${en}">English</button></div>
          <button type="button" class="submit rc-bar-practise" id="rc-practise"${learning && !en ? '' : ' hidden'}>Ripassa · <span id="rc-count">${learning}</span></button>
        </div>
        <header class="rc-head">
          <div class="setup-eyebrow">Racconto ${s.n} · ${s.level}${en ? ' · in English' : ''}</div>
          <h2 class="rc-title" id="rc-title" lang="it">${storyEsc(s.title)}</h2>
          <p class="rc-tip">${en ? 'Tap a paragraph and write it in Italian below — any paragraph, as often as you like. Once it’s correct, it stays correct.'
            : 'Tap a word to see what it means. <em>Segna</em> marks one you don\'t know: it\'s saved at once, and becomes a card.'}</p>
          ${raccontoTape() ? `<button type="button" class="ghost rc-hear" id="rc-hear">${tapeHearHTML(false)}</button>` : ''}
        </header>
        <div class="rc-text">${paras}<p class="rc-fine" lang="it">Fine.</p></div>
        <footer class="rc-foot">${en ? '' : '<button type="button" class="submit rc-write-end" id="rc-write-end">Now write it from the English →</button>'}<button type="button" class="story-read-btn" id="rc-back-end">‹ Back to the stories</button></footer>
        <div class="rc-pop" id="rc-pop" role="dialog" aria-label="The word" hidden></div>
        ${raccontoTape() ? tapeStripHTML() : ''}
        ${en ? `<div class="rcw-strip" id="rcw-strip" role="region" aria-label="Write it in Italian">${rcwStripHTML()}</div>` : ''}
      </article>`;
    wireRaccontoReader();
    if (en) rcwAfterRender();
  }
  function wireRaccontoReader() {
    const root = gameArea.querySelector('.rc-reader');
    if (!root) return;
    document.getElementById('rc-back').addEventListener('click', raccontoClose);
    document.getElementById('rc-back-end').addEventListener('click', raccontoClose);
    document.getElementById('rc-practise').addEventListener('click', () => raccontoPractise(raccontoLearning(raccontoState.s.id)));
    root.querySelectorAll('.rc-mode [data-mode]').forEach(b => b.addEventListener('click', () => raccontoSetMode(b.dataset.mode)));
    const writeEnd = document.getElementById('rc-write-end');
    if (writeEnd) writeEnd.addEventListener('click', () => raccontoSetMode('en'));
    if (raccontoState.mode === 'en') rcwWire();
    tapeWire();
    const text = root.querySelector('.rc-text');
    text.addEventListener('click', e => {
      const go = e.target.closest('[data-rcw-p]');
      if (go) { rcwGoTo(+go.dataset.rcwP); return; }
      const l = e.target.closest('[data-listen]');
      if (l) { raccontoSpeakPara(+l.dataset.listen); return; }
      const w = e.target.closest('.rc-w');
      if (w) { e.stopPropagation(); raccontoTap(w); }
    });
    text.addEventListener('keydown', e => {
      const go = e.target.closest && e.target.closest('[data-rcw-p]');
      if (go && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); rcwGoTo(+go.dataset.rcwP); return; }
      const w = e.target.closest && e.target.closest('.rc-w');
      if (w && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); raccontoTap(w); }
    });
  }
  function raccontoTap(el) {   // a tap shows what the word means (Nov 25: it no longer marks it) — Segna, in its box, does
    gameArea.querySelectorAll('.rc-w.is-flash').forEach(w => w.classList.remove('is-flash'));
    raccontoShowPop(el);
  }
  function raccontoRepaint() {   // the marks and their fading, without redrawing the text
    const marked = raccontoMarked(raccontoState.s.id), strength = raccontoStrengths();
    gameArea.querySelectorAll('.rc-w').forEach(w => {
      const key = raccontoKey(w.dataset.ref), on = marked.has(key), a = on ? strength(key) : 0;
      w.classList.toggle('is-marked', on && a < 1);
      w.classList.toggle('is-learnt', on && a >= 1);
      if (on && a < 1) w.style.setProperty('--a', raccontoAlpha(a)); else w.style.removeProperty('--a');
    });
    const n = raccontoLearning(raccontoState.s.id).length, btn = document.getElementById('rc-practise');
    if (btn) { btn.hidden = !n; document.getElementById('rc-count').textContent = n; }
  }
  function raccontoShowPop(el, added) {
    const pop = document.getElementById('rc-pop'), s = raccontoState.s;
    const info = raccontoInfo(s, el.dataset.ref, el.dataset.f, el.dataset.persons ? el.dataset.persons.split(',') : null);
    if (!pop || !info) return;
    const key = raccontoKey(el.dataset.ref), on = raccontoMarked(s.id).has(key), a = on ? raccontoStrengths()(key) : 0, form = el.dataset.f;
    const status = info.name ? 'A name — not one for your deck' : !on ? (RACCONTI_ITEMS.some(n => n.noun === key) ? 'Marked in another story' : 'Not in your words yet') : a >= 1 ? 'You know this one now' : added ? 'Marked — saved, and in your deck' : 'In your words — still learning';
    const lemma = info.it && info.it.toLowerCase() !== form.toLowerCase() ? `<span class="rc-pop-lemma" lang="it">${storyEsc(info.it.replace(/'/g, '’'))}</span>` : '';
    const person = info.persons && info.persons.length ? `<p class="rc-pop-person"><span lang="it">${info.persons.map(q => `${RACCONTO_PERSON[q] || q} ${storyEsc(form.toLowerCase())}`).join(' · ')}</span></p>` : '';
    pop.innerHTML = `
      <div class="rc-pop-head"><span class="rc-pop-form" lang="it">${storyEsc(form.replace(/'/g, '’'))}</span>${lemma}</div>
      <p class="rc-pop-en">${storyEsc(info.en)}</p>${person}
      <p class="rc-pop-status${on && a < 1 ? ' is-on' : ''}">${status}</p>
      <div class="rc-pop-actions">
        ${info.name ? '' : on ? `<button type="button" class="ghost" data-pop="unmark" data-gloss="togli">Togli</button>` : `<button type="button" class="submit rc-pop-mark" data-pop="mark" data-gloss="segna">Segna</button>`}
        <button type="button" class="ghost" data-pop="say"><svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>Ascolta</button>
        <button type="button" class="ghost rc-pop-close" data-pop="close" aria-label="Close">×</button>
      </div>`;
    pop.hidden = false;
    tapeHold();
    raccontoPopAway();
    const root = gameArea.querySelector('.rc-reader');
    if (root && !(window.matchMedia && window.matchMedia('(max-width: 600px)').matches)) {   // by the word on a computer; a sheet at the foot on a phone
      const r = el.getBoundingClientRect(), R = root.getBoundingClientRect(), w = pop.offsetWidth || 300;
      pop.style.top = `${r.bottom - R.top + 10}px`;
      pop.style.left = `${Math.max(8, Math.min(r.left - R.left - 24, R.width - w - 8))}px`;
    }
    pop.querySelectorAll('[data-pop]').forEach(b => b.addEventListener('click', ev => {
      ev.stopPropagation();
      const act = b.dataset.pop;
      if (act === 'say') speak(form);
      else if (act === 'close') raccontoHidePop();
      else if (act === 'unmark') { raccontoUnmark(key, s.id); raccontoRepaint(); raccontoShowPop(el); }
      else if (act === 'mark') { raccontoMark(s.id, el.dataset.ref, form, +el.closest('.rc-para').dataset.p); raccontoRepaint(); raccontoShowPop(el, true); }
    }));
  }
  // While a word's box is open, a tap anywhere else on the page closes it (Nov 25) — and a tap that lands on another
  // word only closes it, so tapping away never marks a word by mistake; buttons still do their job. Esc closes it too.
  let raccontoAway = null;
  function raccontoPopAway() {
    if (raccontoAway) return;
    const onClick = e => {
      if (e.target.closest && e.target.closest('#rc-pop')) return;
      const onWord = !!(e.target.closest && e.target.closest('.rc-w'));
      raccontoHidePop();
      if (onWord) { e.preventDefault(); e.stopPropagation(); }   // that tap was for closing the box, not marking
    };
    const onKey = e => { if (e.key === 'Escape') raccontoHidePop(); };
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKey, true);
    raccontoAway = () => { document.removeEventListener('click', onClick, true); document.removeEventListener('keydown', onKey, true); };
  }
  function raccontoHidePop() {
    const pop = document.getElementById('rc-pop');
    if (pop) pop.hidden = true;
    if (raccontoAway) { raccontoAway(); raccontoAway = null; }
    tapeUnhold();
  }
  function raccontoTrack() {   // where you are: the first paragraph still on the screen, saved as you go (reading, not writing)
    if (!raccontoState || container.dataset.view !== 'racconto' || raccontoState.mode === 'en') return;
    const paras = [...gameArea.querySelectorAll('.rc-para')];
    const cur = paras.find(x => x.getBoundingClientRect().bottom > 120);
    const p = cur ? +cur.dataset.p : 0, atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40;
    raccontoState.p = p;
    const read = raccontiLoad(RACCONTI_READ_KEY), was = read[raccontoState.s.id] || {};
    const counted = atEnd && !raccontoState.counted;   // read to the end: once per opening (Nov 30: "read 3 times")
    const next = atEnd ? { p: 0, done: true } : { p, done: !!was.done };
    if (was.p === next.p && !!was.done === next.done && !counted) return;
    if (counted) raccontoState.counted = true;
    read[raccontoState.s.id] = { ...next, reads: (+was.reads || 0) + (counted ? 1 : 0), at: Date.now() };
    raccontiSave(RACCONTI_READ_KEY, read);
  }
  function raccontoDetach() { raccontoHidePop(); rcwEnd(); if (raccontoScroll) { window.removeEventListener('scroll', raccontoScroll); raccontoScroll = null; } }
  function raccontoClose() { raccontoStopSpeaking(); raccontoDetach(); showSetup(); }
  // ---- The story read to you (Dec 22 2026, Nassim: Charon, a Chirp 3 HD voice, at 0.65) ----
  // Each story is one recording, audio/<id>.m4a, made once by tools/narrate/record.js; RACCONTI_AUDIO says where each
  // paragraph starts. Listen, in the heading, reads it from the top; a paragraph's ▶ from there on. The paragraph being
  // read is marked, and the page follows it (tapeFollow), unless you've scrolled away; any of the player's buttons brings it back. A word's box holds the reading till it's
  // closed. A recording is real audio, so it plays on with the phone locked, with the lock screen's buttons. A story with
  // no recording, or one that won't load, has the phone's voice, a paragraph at a time, as before.
  const TAPE_ICO = {
    play: '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>',
    pause: '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>',
    prev: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M5 5h2.4v14H5zM19 5v14L8.5 12z"/></svg>',
    next: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M16.6 5H19v14h-2.4zM5 5v14l10.5-7z"/></svg>'
  };
  let tape = null;   // the recording that's open: { a (its audio), of (its RACCONTI_AUDIO), s (the story), p (the paragraph being read, or null), held, failed }
  function raccontoTape() { return (raccontoState && raccontoState.mode !== 'en' && RACCONTI_AUDIO[raccontoState.s.id]) || null; }   // not while writing it: it would say the answers
  const tapeClock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  const tapeOn = () => !!tape && !tape.failed && !tape.a.paused;
  const tapeParaAt = t => tape.of.marks.reduce((p, m, i) => (m <= t + 0.05 && tape.s.paragraphs[i] !== '---' ? i : p), 0);
  function tapeHearHTML(on) {
    const of = raccontoTape(), begun = tape && tape.p !== null;
    return on ? `${TAPE_ICO.pause}<span>Pause</span>` : `${TAPE_ICO.play}<span>${begun ? 'Carry on listening' : `Listen · ${Math.max(1, Math.round(of.secs / 60))} min`}</span>`;
  }
  function tapeStripHTML() {
    const of = raccontoTape();
    return `<div class="rc-tape" id="rc-tape" role="region" aria-label="The story, read to you" hidden>
          <div class="rc-tape-in">
            <button type="button" class="rc-tape-b" data-tape="prev" aria-label="Back a paragraph">${TAPE_ICO.prev}</button>
            <button type="button" class="rc-tape-b rc-tape-play" data-tape="play" aria-label="Play">${TAPE_ICO.play}</button>
            <button type="button" class="rc-tape-b" data-tape="next" aria-label="On a paragraph">${TAPE_ICO.next}</button>
            <input type="range" class="rc-tape-at" id="rc-tape-at" min="0" max="${Math.floor(of.secs)}" step="1" value="0" aria-label="Where you are in the story">
            <span class="rc-tape-t"><span id="rc-tape-t">0:00</span> / ${tapeClock(of.secs)}</span>
            <button type="button" class="rc-tape-b" data-tape="close" aria-label="Stop listening">×</button>
          </div>
          <p class="rc-tape-msg" id="rc-tape-msg" role="status" hidden></p>
        </div>`;
  }
  function tapeWire() {
    const strip = document.getElementById('rc-tape'), hear = document.getElementById('rc-hear');
    if (!strip || !hear) return;
    const toggle = () => (tapeOn() ? tapePause() : tapePlay(undefined, true));
    const acts = { prev: () => tapeSkip(-1), play: toggle, next: () => tapeSkip(1), close: () => { raccontoStopSpeaking(); } };
    hear.addEventListener('click', toggle);
    strip.querySelectorAll('[data-tape]').forEach(b => b.addEventListener('click', () => acts[b.dataset.tape]()));
    document.getElementById('rc-tape-at').addEventListener('input', e => { if (tape) { tapeSeek(+e.target.value); tapeTick(true); } });
  }
  function tapeOpen() {   // the recording, loaded; the same one while the story's open
    const of = raccontoTape();
    if (tape && !tape.failed && tape.of === of) return tape;
    const from = tape && tape.p !== null ? of.marks[tape.p] : 0;   // one that failed: again, from where it was
    tapeClose();
    const a = document.createElement('audio'), t = tape = { a, of, s: raccontoState.s, p: null, held: false, failed: false };
    const mine = fn => () => { if (tape === t) fn(); };
    a.preload = 'auto';
    a.addEventListener('timeupdate', mine(tapeTick));
    a.addEventListener('play', mine(tapeSync));
    a.addEventListener('pause', mine(tapeSync));
    a.addEventListener('ended', mine(() => { tape.p = null; tapeSeek(0); tapeMark(); tapeSync(); }));
    a.addEventListener('error', mine(() => { tape.failed = true; tape.held = false; tapeSync(); }));
    a.src = `audio/${encodeURIComponent(raccontoState.s.id)}.m4a?v=${of.v}`;
    if (from) tapeSeek(from);
    tapeMedia(true);
    return t;
  }
  function tapeSeek(at) {   // before the recording's length is known, some browsers drop a seek: it waits
    const { a } = tape, t = tape;
    if (a.readyState >= 1) { a.currentTime = at; return; }
    if (t.seek === undefined) a.addEventListener('loadedmetadata', () => { a.currentTime = t.seek; delete t.seek; }, { once: true });
    t.seek = at;
  }
  const tapeNow = () => (tape.seek !== undefined ? tape.seek : tape.a.currentTime);
  function tapePlay(i, show) {   // from paragraph i; with none, from where it was; show: and bring it into view
    raccontoHush();
    tapeOpen().held = false;
    if (i !== undefined) tapeSeek(tape.of.marks[i]);
    const t = tape, going = t.a.play();
    if (going && going.catch) going.catch(() => { if (tape === t) tapeSync(); });   // refused, or stopped before it began
    tapeTick(show);
    tapeMark();
  }
  function tapePause() { if (tape) { tape.held = false; tape.a.pause(); tapeSync(); } }
  function tapeSkip(by) {   // a paragraph on, or back to this one's start and then the one before
    if (!tape || tape.failed) return;
    const { marks } = tape.of, now = tapeNow(), p = tapeParaAt(now), said = i => tape.s.paragraphs[i] !== '---';
    let to = p;
    if (by > 0) { do to++; while (to < marks.length && !said(to)); }
    else if (now - marks[p] < 2) { do to--; while (to > 0 && !said(to)); }
    if (to >= marks.length) return;
    tapeSeek(marks[Math.max(0, to)]);
    tapeTick(true);
  }
  function tapeHold() { if (tapeOn()) { tape.held = true; tape.a.pause(); } }
  function tapeUnhold() { if (tape && tape.held) tapePlay(); }
  function tapeClose() {
    if (!tape) return;
    const { a } = tape;
    tape = null;
    tapeMedia(false);
    try { a.pause(); a.removeAttribute('src'); a.load(); } catch (e) { /* gone already */ }   // lets go of the file
  }
  function tapeTick(show) {   // as it's read: the place, and the paragraph; show: you moved it, so bring the paragraph into view
    if (!tape) return;
    const now = tapeNow(), at = document.getElementById('rc-tape-at'), t = document.getElementById('rc-tape-t'), shown = tapeClock(now);
    if (at) { at.value = Math.floor(now); at.setAttribute('aria-valuetext', `${shown} of ${tapeClock(tape.of.secs)}`); at.style.setProperty('--done', `${Math.min(100, now / tape.of.secs * 100).toFixed(1)}%`); }
    if (t && t.textContent !== shown) t.textContent = shown;
    const p = tapeParaAt(now), was = tape.p;
    if (p !== was) { tape.p = p; tapeMark(); }
    if (show || p !== was) tapeFollow(was, p, show);
  }
  function tapeMark() {   // the paragraph being read, marked in the text
    gameArea.querySelectorAll('.rc-para.is-speaking').forEach(x => x.classList.remove('is-speaking'));
    const para = tape && tape.p !== null ? gameArea.querySelector(`.rc-para[data-p="${tape.p}"]`) : null;
    if (para) para.classList.add('is-speaking');
    tapeSync();
  }
  // The page follows the reading (Dec 22 2026, Nassim: "can the screen follow the paragraph being read"): each new paragraph
  // comes to the same height, about a quarter of the way down. Scrolled away from the one before, the page is left where you
  // are; scrolling back to it, or any press that moves or starts the reading (always), picks it up. It used to move only
  // for a paragraph that didn't fit, and Carry on listening, at the top of the page, left it at the top for good.
  function tapeFollow(was, p, always) {
    const at = i => gameArea.querySelector(`.rc-para[data-p="${i}"]`), el = at(p), old = was === null ? el : at(was), strip = document.getElementById('rc-tape');
    if (!el || !old) return;
    const top = 76, foot = window.innerHeight - (strip ? strip.offsetHeight : 0), line = top + (foot - top) * 0.22, r = el.getBoundingClientRect(), o = old.getBoundingClientRect();
    const now = window.scrollY, go = tape.go, going = !!go && Date.now() - go.at < 1500 && now >= Math.min(go.from, go.to) - 2 && now <= Math.max(go.from, go.to) + 2;   // its own scroll, still on the way: not you scrolling away
    if (!always && !going && (o.bottom < top || o.top > foot)) return;
    if (r.top >= top && r.top <= line && r.bottom <= foot) return;   // there already
    const y = Math.max(top + 12, Math.min(line, foot - (r.bottom - r.top) - 16));   // a long one starts higher, so its end shows
    const jump = document.hidden || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);   // hidden (the phone locked): no animation would run
    const to = Math.max(0, now + r.top - y);
    tape.go = { from: now, to, at: Date.now() };
    try { window.scrollTo({ top: to, behavior: jump ? 'auto' : 'smooth' }); } catch (e) { /* jsdom */ }
  }
  function tapeSync() {   // every button says what it would do now
    const strip = document.getElementById('rc-tape'), hear = document.getElementById('rc-hear'), on = tapeOn() || !!(tape && tape.held);
    if (!strip || !hear) return;
    strip.hidden = !tape;
    gameArea.querySelector('.rc-reader').classList.toggle('has-tape', !!tape);
    hear.innerHTML = tapeHearHTML(on);
    const play = strip.querySelector('[data-tape="play"]'), msg = document.getElementById('rc-tape-msg'), failed = !!(tape && tape.failed);
    play.innerHTML = on ? TAPE_ICO.pause : TAPE_ICO.play;
    play.setAttribute('aria-label', on ? 'Pause' : 'Play');
    msg.hidden = !failed;
    msg.textContent = failed ? `The recording won’t load. Are you offline?${chosenVoice() ? ' A paragraph’s own ▶ uses this device’s voice meanwhile.' : ''}` : '';
    gameArea.querySelectorAll('.rc-listen').forEach(b => {
      const here = on && tape.p === +b.dataset.listen;
      if (b.classList.contains('is-on') === here) return;
      b.classList.toggle('is-on', here);
      b.innerHTML = here ? TAPE_ICO.pause : TAPE_ICO.play;
      b.setAttribute('aria-label', here ? 'Pause' : 'Listen from here');
    });
  }
  function tapeMedia(on) {   // the lock screen: the story's name, and its buttons
    const ms = navigator.mediaSession;
    if (!ms) return;
    const set = (action, fn) => { try { ms.setActionHandler(action, on ? fn : null); } catch (e) { /* not this one */ } };
    set('play', () => tapePlay(undefined, true));
    set('pause', () => tapePause());
    set('previoustrack', () => tapeSkip(-1));
    set('nexttrack', () => tapeSkip(1));
    try {
      ms.metadata = on && typeof window.MediaMetadata === 'function' ? new window.MediaMetadata({ title: tape.s.title, artist: `Racconto ${tape.s.n}`, album: 'Racconti · Il Mazzo',
        artwork: [{ src: new URL('icons/icon-512.png', location.href).href, sizes: '512x512', type: 'image/png' }] }) : null;
    } catch (e) { /* no lock-screen card */ }
  }
  function raccontoSpeakPara(i) {   // a paragraph's ▶: the recording from there (again pauses it), else the phone's voice for that one (again stops it)
    if (raccontoTape() && !(tape && tape.failed)) {
      if (tape && tape.p === i) { if (tapeOn()) tapePause(); else tapePlay(undefined, true); } else tapePlay(i, true);
      return;
    }
    const was = raccontoSpeech;
    raccontoHush();
    if (was === i || !raccontoState) return;
    const v = typeof chosenVoice === 'function' ? chosenVoice() : null, para = gameArea.querySelector(`.rc-para[data-p="${i}"]`);
    if (!v || !para || !window.speechSynthesis) return;
    const u = new window.SpeechSynthesisUtterance(raccontoState.s.paragraphs[i]);
    u.voice = v; u.lang = v.lang; u.rate = audioPrefs.rate;
    u.onend = () => { if (raccontoSpeech === i) raccontoHush(); };
    raccontoSpeech = i;
    para.classList.add('is-speaking');
    try { window.speechSynthesis.cancel(); window.speechSynthesis.speak(u); } catch (e) { raccontoHush(); }
  }
  function raccontoStopSpeaking() { tapeClose(); raccontoHush(); tapeSync(); }   // the recording and the phone's voice both
  function raccontoHush() {   // the phone's voice
    if (raccontoSpeech !== null) { try { window.speechSynthesis.cancel(); } catch (e) { /* none */ } }
    raccontoSpeech = null;
    if (typeof gameArea !== 'undefined' && gameArea) gameArea.querySelectorAll('.rc-para.is-speaking').forEach(x => x.classList.remove('is-speaking'));
  }
  // ---- Practising the marked words ----
  function raccontoPractise(keys) {   // a round of these words; the section's own choice of words is left as it was
    keys = keys.filter(k => RACCONTI_ITEMS.some(n => n.noun === k));
    if (!keys.length) return;
    raccontoStopSpeaking(); raccontoDetach();
    if (subject !== 'racconti') applySubject('racconti');
    showSetup();
    const keepWords = [...selectedNouns], keepTopics = (syncDeckTopics() || []).slice();
    deckTopics = null;
    selectedNouns.clear();
    keys.forEach(k => selectedNouns.add(k));
    updateReadout();
    startGame();
    selectedNouns.clear();
    keepWords.forEach(k => selectedNouns.add(k));
    deckTopics = keepTopics;
    syncChipsToDeck();
    updateReadout();
  }

  // ===== Racconti, written back (Nov 30, Nassim's pick C + 1 on the canvas "Il Mazzo — writing the story") =====
  // Read a story in Italian a few times, then flip the reader to English and write it back, a paragraph at a time, in a
  // strip fixed at the foot of the page (Il Mazzo's own keyboard under it on a phone). A paragraph is checked sentence by
  // sentence with Scrittura's comparison and Why. Each slip is put down to a pattern: an expression the rules can't see
  // (RCW_PATTERNS with a finder — fa caldo, c'è, ho … anni…) or one of Why's rules (the article, joined prepositions,
  // agreement, the verb's person, possessives). Every pattern met is a try, right or missed, kept across every story
  // (PATTERNS_KEY), so a slip that keeps coming back says so. One score (Dec 22 2026, Nassim): how many of the story's
  // paragraphs are correct. A paragraph written with every sentence right is correct for good; it can be written again
  // as often as you like, and a slip then takes nothing away. Every go is kept (RACCONTI_WRITE_KEY; the numbered prove it
  // used to be scored by are now only where the goes are saved). (Sbircia, First letters and Salta went in Dec 2026, Nassim: clutter — any
  // paragraph can be chosen, so there's nothing to skip; old records may still carry help or skip.)
  const RACCONTI_WRITE_KEY = 'mazzo-racconti-write-v1';   // { story: { cur, at, prove: { id: { id, n, start, at, cur, end, paras: { p: { ok, r, of, m, slips, at, u, goes } } } } } }
  const PATTERNS_KEY = 'mazzo-patterns-v1';               // { pattern: { t: [[at, 1 | 0, where]…] (the last 40), ex: [{ at, you, right, w }] (the last 3) } }
  const rcwObj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const rcwEm = s => `<em>${storyEsc(String(s).replace(/'/g, '’'))}</em>`;
  // A paragraph's sentences: each ends at . ! ? or … (and any closing quotes) — unless the next word starts in lower
  // case (Ma… adesso sono le sei; «Nessuno lo conosce!» ride la signora), which carries the same sentence on
  function rcwSentences(text) {
    const out = [], t = String(text).trim();
    let cur = '';
    for (let i = 0; i < t.length; i++) {
      cur += t[i];
      if (!/[.!?…]/.test(t[i])) continue;
      while (i + 1 < t.length && /[.!?…»"”]/.test(t[i + 1])) cur += t[++i];
      const next = t.slice(i + 1).match(/\S/);
      if (next && /\p{Ll}/u.test(next[0])) continue;
      if (cur.trim()) out.push(cur.trim());
      cur = '';
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }
  function rcwExpand(s) {   // "un {appartamento piccolo|piccolo appartamento}" → each choice, every combination (at most 64)
    let out = [''];
    for (const part of String(s).split(/(\{[^}]*\})/)) {
      const opts = /^\{.*\}$/.test(part) ? part.slice(1, -1).split('|') : [part];
      out = out.flatMap(o => opts.map(x => o + x)).slice(0, 64);
    }
    return out;
  }
  const rcwBare = s => String(s).replace(/[«»"“”]/g, '').trim();
  const rcwText = s => s.paragraphs.map((x, i) => (x === '---' ? -1 : i)).filter(i => i >= 0);   // the paragraphs to write (not the break)
  let rcwAltIndex = null;
  function rcwAltsFor(story, sentence) {
    if (!rcwAltIndex) rcwAltIndex = new Map();
    if (!rcwAltIndex.has(story.id)) {
      const m = new Map();
      for (const [canon, ...alts] of story.alts || []) m.set(normPhraseIt(canon), [...new Set(alts.flatMap(rcwExpand))]);
      rcwAltIndex.set(story.id, m);
    }
    return rcwAltIndex.get(story.id).get(normPhraseIt(sentence)) || [];
  }
  const RCW_BEFORE_VERB = new Set(['non', 'mi', 'ti', 'si', 'ci', 'vi', 'lo', 'la', 'li', 'le', 'gli', 'ne']);   // Non lo conosco, Mi chiamo
  // Who a sentence is about when its first verb alone says so (Ho trentadue anni → io): then Io ho … is right too
  function rcwPerson(bare) {
    const words = sentenceWords(bare);
    let k = 0;
    while (k < words.length - 1 && RCW_BEFORE_VERB.has(sentenceNorm(words[k]))) k++;
    const first = words[k];
    if (!first) return null;
    const info = sentWordInfo(first, null);
    if (info.kind !== 'verb' || !info.persons) return null;
    const ps = info.persons.filter(q => ['io', 'tu', 'noi', 'voi'].includes(q));
    return ps.length === 1 ? ps[0] : null;
  }
  function rcwCard(story, sentence) {   // a sentence as Scrittura's comparison and Why expect it
    const bare = rcwBare(sentence), person = rcwPerson(bare);
    const alts = rcwAltsFor(story, sentence).map(rcwBare).filter(a => a !== bare);
    const accepted = sentenceAccepted(person, bare, alts);
    // a subject pronoun inside the sentence can go too, as Italian lets it (ma io ascolto → ma ascolto)
    for (const a of [...accepted]) {
      const w = sentenceWords(a);
      w.forEach((x, i) => {
        if (i === 0 || !SENT_PRONOUN.has(sentenceNorm(x)) || !w[i + 1]) return;
        const v = sentWordInfo(w[i + 1], sentenceNorm(x));
        if (v.kind === 'verb' && v.persons && v.persons.length) { const drop = rcwJoin([...w.slice(0, i), ...w.slice(i + 1)]); if (!accepted.includes(drop)) accepted.push(drop); }
      });
    }
    // …and one can come in before a verb inside it whose ending says who alone — io, tu, noi or voi (Dec 2026, Nassim:
    // Nello zaino io metto). It goes before non and any object pronouns (io non lo so); sono (io or loro) gets none.
    // Not in a question (Come torno io a Milano?, not Come io torno), nor where the story reads the word another way:
    // its senses (sei is six, sveglio awake) and its expressions (andata e ritorno).
    const notVerb = new Set(Object.entries(story.senses || {}).filter(([, r]) => !/^(verbs|irregular):/.test(r)).map(([f]) => sentenceNorm(f)));
    const phrases = Object.keys(story.glossary || {}).filter(g => g.includes(' ')).map(g => g.split(' ').map(sentenceNorm));
    for (const a of /\?/.test(bare) ? [] : [...accepted]) {
      const w = sentenceWords(a), n = w.map(sentenceNorm), held = new Set();
      phrases.forEach(ph => n.forEach((_, i) => { if (ph.every((t, j) => n[i + j] === t)) ph.forEach((_, j) => held.add(i + j)); }));
      w.forEach((x, i) => {
        if (i === 0 || held.has(i) || notVerb.has(n[i])) return;
        const v = sentWordInfo(x, n[i - 1]);
        if (v.kind !== 'verb' || !v.persons || v.persons.length !== 1 || !['io', 'tu', 'noi', 'voi'].includes(v.persons[0])) return;
        let k = i;
        while (k > 0 && RCW_BEFORE_VERB.has(sentenceNorm(w[k - 1]))) k--;
        if (k === 0 || SENT_PRONOUN.has(sentenceNorm(w[k - 1]))) return;
        const add = rcwJoin([...w.slice(0, k), v.persons[0], ...w.slice(k)]);
        if (!accepted.includes(add)) accepted.push(add);
      });
    }
    return { it: bare, accepted, sentPerson: person, type: 'presente', english: '' };
  }
  const rcwDigits = s => String(s).replace(/\d+/g, x => (+x <= 999999 ? numeriWords(+x) : x));   // Ho 32 anni = Ho trentadue anni
  const rcwRight = (card, you) => { const y = rcwDigits(you); return card.accepted.some(a => normPhraseIt(y) === normPhraseIt(a) && phraseElisionOk(y, a)); };
  const rcwTokens = raw => String(raw).replace(/[’‘]/g, "'").split(/\s+/).flatMap(w => w.replace(/'/g, "' ").split(' ')).filter(w => /[A-Za-zÀ-ÿ0-9]/.test(w));
  const rcwJoin = ws => ws.map((x, i) => (i < ws.length - 1 && !/'$/.test(x) ? `${x} ` : x)).join('');
  // The paragraph you wrote, cut into the story's sentences: your words are lined up with the whole paragraph's (a
  // longest common subsequence) and each matched word belongs to its sentence; the words between go with the sentence
  // before — or the next one, after a full stop of yours. A missing full stop, or an extra one, cuts nothing wrongly.
  // Dec 2026: when two line-ups match as many words, your own full stops choose — if they make as many sentences as the
  // story's (rcwYourSegs), a word is lined up with the sentence it sits in. Before, the first one won, so a reordered
  // start took a shared word from the next sentence (Il piede mi fa male. Il medico… gave Il medico's il to the first).
  function rcwYourSegs(you, count) {   // which of your sentences each word is in — null unless you wrote `count` of them
    const ends = i => /[.!?…]["»”]*$/.test(you[i]), lower = i => /^[^\p{L}\d]*\p{Ll}/u.test(you[i]);
    for (const strict of [true, false]) {   // as rcwSentences reads (no break before a lower-case word); then any full stop
      const seg = [];
      let k = 0;
      you.forEach((t, i) => { seg.push(k); if (i < you.length - 1 && ends(i) && !(strict && lower(i + 1))) k++; });
      if (k + 1 === count) return seg;
    }
    return null;
  }
  function rcwSplit(raw, sentences) {
    const you = rcwTokens(rcwDigits(raw)), yn = you.map(sentenceNorm), flat = [], owner = [];
    sentences.forEach((s, k) => rcwTokens(rcwBare(s)).forEach(x => { flat.push(sentenceNorm(x)); owner.push(k); }));
    const m = yn.length, n = flat.length, L = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    // a matched word is worth W, more than every tie-break together, so the line-up always matches the most words
    const seg = rcwYourSegs(you, sentences.length), W = m + 1, hit = (i, j) => W + (seg && seg[i] === owner[j] ? 1 : 0);
    for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) {
      L[i][j] = Math.max(L[i + 1][j], L[i][j + 1], yn[i] === flat[j] ? L[i + 1][j + 1] + hit(i, j) : 0);
    }
    const of = new Array(m).fill(-1);
    for (let i = 0, j = 0; i < m && j < n;) {
      if (yn[i] === flat[j] && L[i][j] === L[i + 1][j + 1] + hit(i, j)) { of[i] = owner[j]; i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++;
    }
    let k = 0;
    for (let i = 0; i < m; i++) {
      if (of[i] >= 0) { if (of[i] > k) k = of[i]; of[i] = k; continue; }   // never back to an earlier sentence
      if (i > 0 && /[.!?…]["»”]*$/.test(you[i - 1]) && k < sentences.length - 1) {
        let next = -1;
        for (let q = i + 1; q < m; q++) if (of[q] >= 0) { next = of[q]; break; }
        if (next > k || next === -1) k++;
      }
      of[i] = k;
    }
    const parts = sentences.map(() => []);
    you.forEach((t, i) => parts[of[i]].push(t));
    return parts.map(rcwJoin);
  }
  // Your sentence against the closest right version, in one line: your wrong words struck through, the right ones marked
  function rcwOps(best) {
    const ops = [], { g, w, r } = best;
    for (let i = 0, j = 0; i < g.length || j < w.length;) {
      if (i < g.length && j < w.length && r.inA.has(i) && r.inB.has(j)) { ops.push({ t: 'same', j, x: w[j] }); i++; j++; }
      else if (i < g.length && !r.inA.has(i)) { ops.push({ t: 'del', i, x: g[i] }); i++; }
      else if (j < w.length && !r.inB.has(j)) { ops.push({ t: 'ins', j, x: w[j] }); j++; }
      else { i += i < g.length ? 1 : 0; j += j < w.length ? 1 : 0; }
    }
    return ops;
  }
  function rcwMarkedHTML(best) {
    const runs = [];
    for (const o of rcwOps(best)) {
      const last = runs[runs.length - 1];
      if (last && last.t === o.t && o.t !== 'same') last.xs.push(o.x); else runs.push({ t: o.t, xs: [o.x] });
    }
    return runs.map((r, k) => {
      const x = storyEsc(rcwJoin(r.xs).replace(/'/g, '’')), html = r.t === 'same' ? x : r.t === 'del' ? `<s class="rcw-wrong">${x}</s>` : `<mark class="rcw-miss">${x}</mark>`;
      return k < runs.length - 1 && !/'$/.test(r.xs[r.xs.length - 1]) ? `${html} ` : html;
    }).join('');
  }
  // Your words for a span of the right version you missed: what you wrote from its first word to its last, with any
  // words of yours just before or after it that stand in its place (ci è for c'è, è caldo for fa caldo)
  function rcwYourSpan(best, idx) {
    const ops = rcwOps(best), at = ops.map((o, k) => (o.t !== 'del' && idx.includes(o.j) ? k : -1)).filter(k => k >= 0);
    if (!at.length) return '';
    let a = at[0], b = at[at.length - 1];
    while (a > 0 && ops[a - 1].t === 'del') a--;
    if (ops[b].t === 'ins') while (b < ops.length - 1 && ops[b + 1].t === 'del') b++;   // after it only if its last word is missing
    return rcwJoin(ops.slice(a, b + 1).filter(o => o.t !== 'ins').map(o => o.x)).replace(/[.,!?;:«»"]+/g, '').trim().toLowerCase();
  }

  // ----- The patterns: what a slip is really about -----
  // kind 'expr': an expression found in the right sentence by `find` (word indices); right when your words for it match.
  // kind 'rule': one of Why's rules — every word of that kind in the right sentence is a try, missed when Why explains it.
  // kind 'nudge': more natural, never a slip (sono ingegnere). `short` is the one line in the strip; the rest is the sheet.
  const RCW_AVERE = new Set(['ho', 'hai', 'ha', 'abbiamo', 'avete', 'hanno']);
  const RCW_FEEL = new Set(['fame', 'sete', 'sonno', 'caldo', 'freddo', 'paura', 'fretta', 'ragione', 'torto', 'bisogno']);
  const RCW_FARE = new Set(['faccio', 'fai', 'fa', 'facciamo', 'fate', 'fanno']);
  const RCW_PRENDERE = new Set(['prendo', 'prendi', 'prende', 'prendiamo', 'prendete', 'prendono']);
  const RCW_ROUTINE = new Set(['colazione', 'doccia', 'passeggiata', 'spesa', 'giro', 'bagno']);
  const RCW_TAKEN = new Set(['treno', 'autobus', 'caffe', 'aereo', 'taxi', 'tram', 'metro', 'gelato', 'cappuccino']);
  const RCW_ART = new Set(['il', 'lo', 'la', "l'", 'i', 'gli', 'le', 'un', 'uno', 'una', "un'"]);
  const RCW_DAYS = new Set(['lunedi', 'martedi', 'mercoledi', 'giovedi', 'venerdi', 'sabato', 'domenica']);
  const RCW_TOWNS = new Set(['milano', 'varese', 'torino', 'londra', 'roma', 'napoli', 'firenze', 'venezia', 'bologna', 'parigi', 'boarezzo', 'genova']);
  const RCW_COUNTRIES = new Set(['italia', 'germania', 'francia', 'spagna', 'inghilterra', 'svizzera', 'america', 'lombardia', 'toscana', 'sicilia', 'sardegna', 'liguria']);
  const RCW_IN_PLACES = new Set(['cucina', 'ufficio', 'montagna', 'citta', 'banca', 'piazza', 'campagna', 'centro', 'biblioteca', 'farmacia']);
  const RCW_A_PLACES = new Set(['casa', 'scuola', 'letto', 'teatro']);
  const RCW_JOBS = new Set(['ingegnere', 'medico', 'insegnante', 'avvocato', 'studente', 'studentessa', 'infermiere', 'infermiera', 'cuoco', 'cameriere', 'architetto', 'giornalista']);
  const RCW_CALLED = { mi: ['chiamo'], ti: ['chiami'], si: ['chiama', 'chiamano'], ci: ['chiamiamo'], vi: ['chiamate'] };   // to call oneself: not Beppe mi chiama, he calls me
  let rcwNumSet = null;
  const rcwNum = x => { if (!rcwNumSet) rcwNumSet = new Set(Array.from({ length: 121 }, (_, i) => sentenceNorm(numeriWords(i)))); return rcwNumSet.has(x) || /^\d+$/.test(x); };
  const RCW_PATTERNS = [
    { id: 'tempo-fare', kind: 'expr', name: 'Il tempo con <em>fare</em>', plain: 'Il tempo con fare', gloss: 'the weather: it’s hot, it’s cold', trap: [['è caldo', 'fa caldo']],
      short: 'Italian has no ‘it’ for the weather: the day <em>does</em> it, with <em>fare</em>. <em>È caldo</em> is for a thing (<em>il caffè è caldo</em>); you <em>have</em> the heat: <em>ho caldo</em>.',
      why: 'English says the weather <em>is</em> hot, so <em>è caldo</em> feels right. But Italian has no ‘it’ for the weather: the day <em>does</em> the heat. <em>Fa caldo</em> is, word for word, ‘makes hot’.',
      table: { title: 'Three kinds of hot', rows: [['fa caldo', 'the weather', 'It’s hot today.'], ['ho caldo', 'you feel it', 'I’m hot — <em>avere</em>, like <em>ho fame</em>.'], ['è caldo', 'a thing', 'The coffee is hot: <em>il caffè è caldo</em>.']],
        note: 'Cold works the same: <em>fa freddo</em> · <em>ho freddo</em> · <em>è freddo</em>. And <em>sono freddo</em> would describe your character — a cold person.' },
      family: '<em>fa freddo</em> it’s cold · <em>fa fresco</em> it’s cool · <em>fa bel tempo</em> it’s nice out · <em>fa brutto tempo</em> the weather’s bad. Not every weather word takes <em>fare</em>: <em>c’è il sole</em> it’s sunny · <em>c’è vento</em> it’s windy · <em>piove</em> it’s raining · <em>nevica</em> it’s snowing · <em>è nuvoloso</em> it’s cloudy.',
      remember: 'The weather <em>does</em> · you <em>have</em> · things <em>are</em>.',
      find: n => n.flatMap((x, i) => (x === 'fa' && ['caldo', 'freddo', 'fresco'].includes(n[i + 1]) ? [[i, i + 1]]
        : x === 'fa' && ['bel', 'brutto'].includes(n[i + 1]) ? [n[i + 2] === 'tempo' ? [i, i + 1, i + 2] : [i, i + 1]] : [])) },
    { id: 'avere', kind: 'expr', name: '<em>Avere</em> — what you feel, and your age', plain: 'Avere — what you feel, and your age', gloss: 'I’m hungry, I’m 32', trap: [['sono trentadue', 'ho trentadue anni']],
      short: 'where English <em>is</em> hungry, cold or 32, Italian <em>has</em> it — <em>ho fame</em>, <em>ho trentadue anni</em> — and <em>anni</em> stays.',
      why: 'Where English <em>is</em> hungry, cold or 32, Italian <em>has</em> hunger, cold, 32 years. Keep <em>anni</em>: the number alone doesn’t say it. The question works the same way: <em>Quanti anni hai?</em> — how many years do you have?',
      family: '<em>ho fame</em> hungry · <em>ho sete</em> thirsty · <em>ho sonno</em> sleepy · <em>ho caldo</em> / <em>freddo</em> hot / cold · <em>ho paura</em> afraid · <em>ho fretta</em> in a hurry · <em>ho ragione</em> right · <em>ho torto</em> wrong · <em>ho bisogno di</em> I need',
      remember: 'If you feel it, or count it in years, you <em>have</em> it.',
      find: n => n.flatMap((x, i) => (!RCW_AVERE.has(x) ? [] : RCW_FEEL.has(n[i + 1]) ? [[i, i + 1]] : rcwNum(n[i + 1] || '') && n[i + 2] === 'anni' ? [[i, i + 1, i + 2]] : [])) },
    { id: 'stare', kind: 'expr', name: '<em>Stare</em> — how you are', plain: 'Stare — how you are', gloss: 'I’m well', trap: [['sono bene', 'sto bene']],
      short: 'how you are is <em>stare</em>: <em>sto bene</em>, <em>come stai?</em> — <em>bene</em> and <em>male</em> never go with <em>essere</em>.',
      why: '<em>Essere</em> says what or where something is; how you’re doing is <em>stare</em>. <em>Bene</em> and <em>male</em> go with <em>stare</em>, never with <em>essere</em>.',
      family: '<em>Come stai?</em> how are you? · <em>Come sta?</em> (formal) · <em>sto bene</em> I’m well · <em>sto male</em> I feel awful · <em>sto meglio</em> I’m better',
      remember: '<em>Come stai?</em> is answered with <em>sto</em>.',
      find: n => n.flatMap((x, i) => (['sto', 'stai', 'sta', 'stiamo', 'state', 'stanno'].includes(x) && ['bene', 'male', 'meglio', 'peggio'].includes(n[i + 1]) ? [[i, i + 1]] : [])) },
    { id: 'ce', kind: 'expr', name: 'C’è / ci sono', plain: 'C’è / ci sono', gloss: 'there is, there are', trap: [['ci è il sole', 'c’è il sole'], ['c’è case', 'ci sono case']],
      short: '<em>ci</em> (‘there’) always joins <em>è</em> into <em>c’è</em> — and with more than one thing it’s <em>ci sono</em>.',
      why: '<em>Ci</em> means ‘there’ and sits before the verb; with <em>è</em> it always joins into one word, <em>c’è</em>. The verb follows what comes after it: one thing <em>c’è</em>, more than one <em>ci sono</em>.',
      family: 'Not the same: <em>c’è un gatto</em> there’s a cat — it exists · <em>il gatto è lì</em> the cat is there — where it is · <em>ecco il gatto!</em> here’s the cat — look.',
      remember: 'Count what follows: one → <em>c’è</em>, more → <em>ci sono</em>.',
      find: n => n.flatMap((x, i) => ((x === "c'" && n[i + 1] === 'e') || (x === 'ci' && n[i + 1] === 'sono') ? [[i, i + 1]] : [])) },
    { id: 'fare-prendere', kind: 'expr', name: '<em>Fare</em> and <em>prendere</em> — the daily routine', plain: 'Fare and prendere — the daily routine', gloss: 'I have breakfast, I take the train',
      trap: [['ho colazione', 'faccio colazione'], ['prendo una doccia', 'faccio la doccia']],
      short: 'a routine is something you <em>do</em>, with <em>fare</em> (<em>faccio colazione</em>); <em>prendere</em> is for a thing you take or order (<em>prendo il treno</em>).',
      why: 'English <em>has</em> breakfast and <em>takes</em> a shower; Italian <em>does</em> them, with <em>fare</em>. <em>Prendere</em> is for a thing you take or order: a coffee, a train.',
      family: '<em>faccio colazione</em> I have breakfast · <em>faccio la doccia</em> I have a shower · <em>faccio una passeggiata</em> I go for a walk · <em>faccio la spesa</em> I do the food shopping — but <em>prendo un caffè</em> I’ll have a coffee · <em>prendo il treno</em> I take the train',
      remember: 'An activity → <em>fare</em>; a thing → <em>prendere</em>.',
      find: n => n.flatMap((x, i) => {
        const at = (set, k) => (set.has(n[k]) ? [k] : RCW_ART.has(n[k]) && set.has(n[k + 1]) ? [k, k + 1] : null);
        const fare = RCW_FARE.has(x) && at(RCW_ROUTINE, i + 1), take = RCW_PRENDERE.has(x) && at(RCW_TAKEN, i + 1);
        return fare ? [[i, ...fare]] : take ? [[i, ...take]] : [];
      }) },
    { id: 'ore', kind: 'expr', name: '<em>Sono le …</em> — the time', plain: 'Sono le … — the time', gloss: 'it’s seven, at eight', trap: [['è sette', 'sono le sette'], ['a otto', 'alle otto']],
      short: 'Italian has no ‘it’ here: the hours are the subject, and seven hours are plural — <em>sono le sette</em>, ‘(they) are the seven’; only one o’clock is singular, <em>è l’una</em>.',
      why: 'English says <em>it</em> is seven; Italian has no <em>it</em> here — the hours themselves are the subject. Seven hours are plural, so the verb is plural: <em>sono le sette</em>, word for word ‘(they) are the seven’ (the <em>le</em> is for <em>le ore</em>, the hours). One hour is singular: <em>è l’una</em>, and so are <em>è mezzogiorno</em> and <em>è mezzanotte</em>. ‘At’ joins the same <em>le</em>: <em>alle sette</em>, <em>all’una</em>; and the eight o’clock train is <em>il treno delle otto</em>.',
      remember: 'The hours are the subject: seven of them → <em>sono</em>; one → <em>è l’una</em>.',
      find: n => {
        const skip = new Set(RCW_FINDERS_DALLE(n).flat());
        return n.flatMap((x, i) => {
          if (skip.has(i)) return [];
          if (x === 'sono' && n[i + 1] === 'le' && rcwNum(n[i + 2] || '')) return [[i, i + 1, i + 2]];
          if (x === 'e' && n[i + 1] === "l'" && n[i + 2] === 'una') return [[i, i + 1, i + 2]];
          if (['alle', 'delle', 'dalle'].includes(x) && rcwNum(n[i + 1] || '')) return [[i, i + 1]];
          if (x === "all'" && n[i + 1] === 'una') return [[i, i + 1]];
          return [];
        });
      } },
    { id: 'dalle-alle', kind: 'expr', name: '<em>Dalle … alle …</em>', plain: 'Dalle … alle …', gloss: 'from … to …', trap: [['da nove a sei', 'dalle nove alle sei']],
      short: 'a clock time takes the article <em>le</em> (<em>le nove</em>), so <em>da</em> and <em>a</em> join it: <em>da + le = dalle</em>, <em>a + le = alle</em> — <em>dalle nove alle sei</em>.',
      why: 'A clock time takes the article <em>le</em>: <em>le nove</em> is short for <em>le ore nove</em>, ‘the hours nine’. So <em>da</em> and <em>a</em> join that article — <em>da + le = dalle</em>, <em>a + le = alle</em>: <em>dalle nove alle sei</em>. One o’clock is singular: <em>dall’una alle tre</em>. Days can go either way — <em>dal lunedì al venerdì</em> or <em>da lunedì a venerdì</em> — and both are accepted.',
      remember: 'From nine to six: <em>dalle nove alle sei</em>.',
      find: n => RCW_FINDERS_DALLE(n) },
    { id: 'a-in', kind: 'expr', name: '<em>A</em> or <em>in</em> — places', plain: 'A or in — places', gloss: 'in Milan, to Germany', trap: [['in Milano', 'a Milano']],
      short: 'towns take <em>a</em> (<em>a Milano</em>), countries and regions <em>in</em> (<em>in Germania</em>) — and it’s <em>in cucina</em>, <em>in montagna</em>, but <em>a casa</em>.',
      shortFor: span => {   // the rule for the kind of place it is
        const w = span.split(/\s+/).map(sentenceNorm).pop();
        if (RCW_IN_PLACES.has(w)) return 'everyday places take <em>in</em>, with no article: <em>in montagna</em>, <em>in cucina</em>, <em>in ufficio</em>, <em>in piazza</em> — but <em>a casa</em>.';
        if (RCW_A_PLACES.has(w) || w === 'mare') return 'a few places take <em>a</em>: <em>a casa</em>, <em>a scuola</em>, <em>a letto</em> — and <em>al mare</em>.';
        if (RCW_COUNTRIES.has(w)) return 'countries and regions take <em>in</em>: <em>in Germania</em>, <em>in Italia</em>, <em>in Lombardia</em> — towns take <em>a</em>.';
        return 'towns and cities take <em>a</em>, for ‘in’ and ‘to’ alike: <em>abito a Milano</em>, <em>vado a Varese</em> — countries take <em>in</em>.';
      },
      why: 'Towns and cities take <em>a</em>; countries, regions and big islands take <em>in</em>. The same word does for ‘in’ and ‘to’: <em>abito a Milano, vado a Varese</em> · <em>abito in Italia, vado in Germania</em>.',
      family: 'Everyday places: <em>in cucina</em> · <em>in ufficio</em> · <em>in montagna</em> · <em>in città</em> · <em>in banca</em> · <em>in piazza</em> — but <em>a casa</em> · <em>a scuola</em> · <em>a letto</em> · <em>al mare</em>',
      remember: 'A town → <em>a</em>; a country → <em>in</em>.',
      find: n => n.flatMap((x, i) => ((x === 'a' && (RCW_TOWNS.has(n[i + 1]) || RCW_A_PLACES.has(n[i + 1]))) || (x === 'in' && (RCW_COUNTRIES.has(n[i + 1]) || RCW_IN_PLACES.has(n[i + 1])))
        || (x === 'al' && n[i + 1] === 'mare') ? [[i, i + 1]] : [])) },
    { id: 'per-meta', kind: 'expr', name: '<em>Per</em> — where it’s heading', plain: 'Per — where it’s heading', gloss: 'the train to Varese', trap: [['il treno a Varese', 'il treno per Varese']],
      short: 'a train, a bus or a ticket is <em>for</em> a place, with <em>per</em>: <em>il treno per Varese</em> — <em>a</em> goes with a verb like <em>andare</em>: <em>vado a Varese</em>.',
      why: 'English says the train <em>to</em> Varese, so <em>a</em> feels right. But after a train, a bus or a ticket, Italian names the destination with <em>per</em>, as in ‘the train for Varese’. <em>A</em> goes with a verb that takes you there: <em>vado a Varese</em>, <em>torno a Milano</em>.',
      family: '<em>il treno per Varese</em> the train to Varese · <em>l’autobus per Boarezzo</em> the bus to Boarezzo · <em>un biglietto per Milano</em> a ticket to Milan. One verb takes <em>per</em> too: <em>parto per Varese</em> I leave for Varese.',
      remember: 'The train <em>per</em> Varese · I go <em>a</em> Varese.',
      find: n => n.flatMap((x, i) => (x === 'per' && RCW_TOWNS.has(n[i + 1]) ? [[i, i + 1]] : [])) },
    { id: 'da-persona', kind: 'expr', name: '<em>Da</em> + a person', plain: 'Da + a person', gloss: 'at someone’s place', trap: [['vado a mia sorella', 'vado da mia sorella']],
      short: '<em>da</em> with a person means at or to their place: <em>da sua sorella</em>, <em>da lei</em>.',
      why: '<em>Da</em> with a person means at or to their place, like French <em>chez</em>: <em>dormo da lei</em>, I sleep at hers. With a job it’s where they work: <em>vado dal medico</em>, to the doctor’s.',
      remember: '<em>a</em> a place · <em>da</em> a person.',
      find: n => n.flatMap((x, i) => (x === 'da' && ['me', 'te', 'lui', 'lei', 'noi', 'voi', 'loro'].includes(n[i + 1]) ? [[i, i + 1]]
        : x === 'da' && ['mia', 'mio', 'tua', 'tuo', 'sua', 'suo', 'nostra', 'nostro', 'vostra', 'vostro'].includes(n[i + 1]) && n[i + 2] ? [[i, i + 1, i + 2]]
        : ['dal', 'dalla'].includes(x) && ['medico', 'dottore', 'dentista', 'nonna', 'nonno', 'parrucchiere', 'amico', 'amica', 'fornaio', 'panettiere', 'macellaio', 'fruttivendolo', 'tabaccaio', 'giornalaio', 'barbiere'].includes(n[i + 1]) ? [[i, i + 1]] : [])) },
    { id: 'chiamarsi', kind: 'expr', name: '<em>Mi chiamo</em> — names', plain: 'Mi chiamo — names', gloss: 'my name is Paolo', trap: [['io chiamo Paolo', 'mi chiamo Paolo']],
      short: 'names use <em>chiamarsi</em>, ‘to call oneself’: <em>mi chiamo</em>, <em>si chiama</em> — the <em>mi</em> or <em>si</em> can’t go.',
      why: 'Italian says ‘I call myself’: <em>mi</em> is the ‘myself’. Without it, <em>chiamo Paolo</em> means you’re calling — or phoning — Paolo. <em>Il mio nome è Paolo</em> is right too, just stiffer, and it’s accepted.',
      family: '<em>mi chiamo</em> · <em>ti chiami</em> · <em>si chiama</em> he, she, or you (formal) · <em>Come ti chiami?</em>',
      remember: 'Your name: <em>mi chiamo</em>.',
      find: n => n.flatMap((x, i) => ((RCW_CALLED[x] || []).includes(n[i + 1]) ? [[i, i + 1]] : [])) },
    { id: 'lei', kind: 'expr', name: '<em>Lei</em> — the polite you', plain: 'Lei — the polite you', gloss: 'are you going to Varese?', trap: [['Lei vai', 'Lei va']],
      short: '<em>Lei</em>, the polite you, takes the he/she form of the verb: <em>Lei va</em>, <em>Lei ha</em>, <em>Lei è</em>.',
      why: '<em>Lei</em> is ‘she’ in grammar and ‘you’ in meaning, so the verb takes the he/she form: <em>Lei va</em>, <em>Lei ha fame?</em> Strangers say <em>Lei</em> to each other, as Rosa and Paolo do all story long. The English marks it: you (formal).',
      remember: 'Talking to <em>Lei</em>, conjugate as for <em>lei</em>.',
      find: (n, w, it) => w.flatMap((x, i) => {
        if (x.replace(/[^A-Za-z]/g, '') !== 'Lei' || (i === 0 && !/[«»]/.test(it))) return [];
        const v = w[i + 1] && sentWordInfo(w[i + 1], n[i]);
        return [v && v.kind === 'verb' && v.persons && v.persons.includes('lui') ? [i, i + 1] : [i]];
      }) },
    { id: 'mi-piace', kind: 'expr', name: '<em>Mi piace</em> — the thing does the pleasing', plain: 'Mi piace — the thing does the pleasing', gloss: 'I like cats', trap: [['mi piace i gatti', 'mi piacciono i gatti']],
      short: 'the thing you like is the subject: one thing <em>piace</em>, more <em>piacciono</em>.',
      why: '<em>Piacere</em> is ‘to please’: the thing you like is the subject, and the verb agrees with it — one thing <em>piace</em>, more <em>piacciono</em>, an activity <em>piace</em> (<em>mi piace leggere</em>). The Backwards verbs section drills it.',
      remember: 'What you like is the subject.',
      find: n => n.flatMap((x, i) => (['mi', 'ti', 'gli', 'le', 'ci', 'vi'].includes(x) && ['piace', 'piacciono'].includes(n[i + 1]) ? [[i, i + 1]] : [])) },
    { id: 'mestiere', kind: 'nudge', name: '<em>Sono ingegnere</em>', plain: 'Sono ingegnere', gloss: 'a job, after essere', trap: [['sono un ingegnere', 'sono ingegnere']],
      short: '<em>sono ingegnere</em> is more natural: after <em>essere</em> a job usually goes without an article — yours is right too.',
      why: 'After <em>essere</em>, a job usually goes without an article, like a description: <em>sono ingegnere</em>, <em>è medico</em>. Add an adjective and it comes back: <em>è un bravo medico</em>. With <em>fare</em> it has one: <em>faccio l’ingegnere</em>. Accepted either way — a tip, never a slip.',
      remember: 'A job after <em>essere</em>: no article.',
      find: n => n.flatMap((x, i) => (['sono', 'sei', 'e', 'siamo', 'siete'].includes(x) && RCW_JOBS.has(n[i + 1]) ? [[i, i + 1]] : [])) },
    { id: 'prep-art', kind: 'rule', name: 'Preposizione + articolo', plain: 'Preposizione + articolo', gloss: 'al, della, nel: joined prepositions', trap: [['a la stazione', 'alla stazione'], ['fuori della finestra', 'fuori dalla finestra']],
      short: '<em>a, di, da, in, su</em> join the article into one word.',
      why: '<em>A</em>, <em>di</em>, <em>da</em>, <em>in</em> and <em>su</em> join the article that follows into one word: <em>a</em> + <em>la</em> = <em>alla</em>, <em>da</em> + <em>il</em> = <em>dal</em>, <em>in</em> + <em>lo</em> = <em>nello</em>. Written apart they’re simply wrong. And the preposition itself often isn’t the English one: out of the window is <em>dalla finestra</em> — from it.',
      prepTable: true, remember: '<em>a, di, da, in, su</em> + the article = one word.', match: x => x.kind === 'join' },
    { id: 'articolo', kind: 'rule', name: 'L’articolo', plain: 'L’articolo', gloss: 'il, lo, la, l’ — and where Italian keeps it', trap: [['il zaino', 'lo zaino'], ['persone leggono', 'le persone leggono']],
      short: 'the article follows the noun’s gender and first sound.',
      why: 'The article follows the noun’s gender and first sound: <em>il</em> before most masculine nouns, <em>lo</em> before s + consonant, z, gn or ps (<em>lo zaino</em>), <em>l’</em> before a vowel (<em>l’autobus</em>, <em>l’acqua</em>); <em>la</em> for the feminine. In the plural: <em>i</em>, <em>gli</em>, <em>le</em>. Italian also keeps the article where English drops it: <em>le persone leggono</em> (people read), <em>la pasta</em>, <em>il venerdì</em> (on Fridays), <em>la sera</em> (in the evening).',
      remember: 'The noun’s gender, and its first letter.', match: x => x.kind === 'art' },
    { id: 'accordo-agg', kind: 'rule', name: 'L’accordo dell’aggettivo', plain: 'L’accordo dell’aggettivo', gloss: 'una casa piccola, case piccole', trap: [['una casa piccolo', 'una casa piccola']],
      short: 'an adjective takes its noun’s gender and number.',
      why: 'An adjective takes its noun’s gender and number. Those in <em>-o</em> have four forms — <em>piccolo, piccola, piccoli, piccole</em>; those in <em>-e</em> have two — <em>grande, grandi</em>; a few never change (<em>blu</em>). In the story: <em>le case sono vecchie e grigie</em>.',
      remember: 'The adjective’s ending follows the noun.', match: x => x.kind === 'adj' },
    { id: 'persona-verbo', kind: 'rule', name: 'La persona del verbo', plain: 'La persona del verbo', gloss: 'who’s doing it', trap: [['le persone legge', 'le persone leggono']],
      short: 'the verb’s ending says who’s doing it.',
      why: 'The verb’s ending says who: <em>-o</em> I, <em>-i</em> you, <em>-a</em> / <em>-e</em> he, she, it (and <em>Lei</em>), <em>-iamo</em> we, <em>-ate</em> / <em>-ete</em> / <em>-ite</em> you all, <em>-ano</em> / <em>-ono</em> they. A plural subject — <em>le persone</em>, <em>gli alberi</em> — takes the <em>loro</em> form: <em>le persone leggono</em>.',
      remember: 'Who’s doing it? The ending says.', match: x => x.kind === 'verb' && !!x.verb && !!(x.persons && x.persons.length) && x.n !== sentenceNorm(x.verb.it) },
    { id: 'possessivi', kind: 'rule', name: 'Possessivi e articolo', plain: 'Possessivi e articolo', gloss: 'il mio ufficio, mia sorella', trap: [['mio ufficio', 'il mio ufficio'], ['la mia sorella', 'mia sorella']],
      short: 'possessives take the article, except with one family member.',
      why: 'Possessives take the article — <em>il mio ufficio</em>, <em>la sua vita</em>, <em>i miei gatti</em> — except with one family member: <em>mia sorella</em>, <em>suo figlio</em>. It comes back in the plural (<em>i miei figli</em>), with <em>loro</em> (<em>il loro figlio</em>), and with <em>mamma</em> or <em>papà</em>. With a preposition both join: <em>del suo giardino</em>. And for your body, or what’s plainly yours, Italian often leaves the possessive out: <em>apro gli occhi</em>, I open my eyes.',
      remember: 'A possessive brings its article — unless it’s one relative.', match: x => x.kind === 'poss' }
  ];
  function RCW_FINDERS_DALLE(n) {   // dalle nove alle sei, dal lunedì al venerdì: from … to … with hours or days
    const out = [];
    n.forEach((x, i) => {
      if (!['da', 'dal', 'dalle', "dall'"].includes(x) || !(rcwNum(n[i + 1] || '') || RCW_DAYS.has(n[i + 1]) || n[i + 1] === 'una')) return;
      for (let j = i + 2; j <= i + 4 && j < n.length; j++) {
        if (['a', 'al', 'alle', "all'"].includes(n[j]) && n[j + 1]) { out.push(Array.from({ length: j + 2 - i }, (_, q) => i + q)); return; }
      }
    });
    return out;
  }
  const RCW_BY_ID = new Map(RCW_PATTERNS.map(x => [x.id, x]));
  // Where each pattern is in a right sentence (its words: as written, and normalised)
  function rcwFind(w, it) {
    const n = w.map(sentenceNorm), out = [];
    for (const P of RCW_PATTERNS) if (P.find) for (const idx of P.find(n, w, it)) out.push({ id: P.id, idx: idx.filter(i => i < w.length) });
    return out;
  }
  // ----- Checking a paragraph -----
  function rcwCheckSentence(story, it, you) {
    const card = rcwCard(story, it);
    if (!you) return { it, card, you: '', right: false, empty: true, tries: [], lines: [] };
    const right = rcwRight(card, you), best = sentenceBest(rcwDigits(you), card), w = best.w, n = w.map(sentenceNorm);
    const tries = [], lines = [];
    // the expressions in the right version you were measured against
    for (const f of rcwFind(w, it)) {
      const P = RCW_BY_ID.get(f.id), ok = right || f.idx.every(i => best.r.inB.has(i));
      if (P.kind === 'nudge') continue;
      const rightSpan = rcwJoin(f.idx.map(i => w[i])).replace(/[.,!?;:«»"]+/g, '').toLowerCase(), youSpan = ok ? '' : rcwYourSpan(best, f.idx);
      tries.push({ id: f.id, v: ok ? 1 : 0, you: youSpan, right: rightSpan });
      if (!ok) lines.push({ pat: f.id, html: `${rcwEm(rightSpan)}${youSpan ? `, not ${rcwEm(youSpan)}` : ''}: ${P.shortFor ? P.shortFor(rightSpan) : P.short}` });
    }
    // a job with an article: right, with a tip
    const yn = rcwTokens(rcwDigits(you)).map(sentenceNorm);
    for (const f of RCW_BY_ID.get('mestiere').find(rcwTokens(card.it).map(sentenceNorm))) {
      const job = sentenceNorm(rcwTokens(card.it)[f[1]]);
      if (yn.some((x, i) => ['un', 'una'].includes(x) && yn[i + 1] === job)) lines.push({ pat: 'mestiere', tip: true, html: RCW_BY_ID.get('mestiere').short });
    }
    // Why's rules: each word of a rule's kind is a try — right where you matched it, missed where Why explains it
    const meta = { kinds: [], tags: [] };
    const why = right ? [] : sentenceWhy(rcwDigits(you), card, best, meta);
    const infos = w.map((x, j) => sentWordInfo(x, j > 0 ? n[j - 1] : null));
    for (const P of RCW_PATTERNS.filter(x => x.kind === 'rule')) {
      const matched = infos.filter((x, j) => P.match(x) && (right || best.r.inB.has(j))).length, missed = meta.kinds.filter(k => k === P.id).length;
      for (let q = 0; q < matched; q++) tries.push({ id: P.id, v: 1 });
      for (let q = 0; q < missed; q++) tries.push({ id: P.id, v: 0 });
    }
    // a rule's line about a word an expression's line already explains (dalle in dalle nove alle sei) is left out
    const covered = new Set(tries.filter(t => !t.v && t.right).flatMap(t => t.right.split(/\s+/).map(x => sentenceNorm(x))));
    why.forEach((html, q) => {
      const k = meta.tags[q], said = (/<em[^>]*>([^<]+)<\/em>/.exec(html) || [])[1];
      if (k && said && covered.has(sentenceNorm(said.replace(/&#39;|’/g, "'")))) return;
      lines.push({ pat: k && RCW_BY_ID.has(k) && RCW_BY_ID.get(k).kind === 'rule' ? k : null, html });
    });
    return { it, card, you, right, best, tries, lines };
  }
  function rcwCheckPara(story, p, raw) {
    const sentences = rcwSentences(story.paragraphs[p]), yours = rcwSplit(raw, sentences);
    const sents = sentences.map((it, k) => rcwCheckSentence(story, it, yours[k].trim()));
    return { at: Date.now(), sents, right: sents.filter(x => x.right).length, of: sents.length };
  }

  // ----- The patterns' record: every try, kept across every story and section -----
  function rcwPatternTries(id, all = raccontiLoad(PATTERNS_KEY)) { const t = rcwObj(all[id]).t; return Array.isArray(t) ? t : []; }
  function patternState(id, all = raccontiLoad(PATTERNS_KEY)) {
    const t = rcwPatternTries(id, all), last6 = t.slice(-6), miss6 = last6.filter(x => !x[1]).length, last4 = t.slice(-4), last5 = t.slice(-5);
    return { tries: t.length, misses: t.filter(x => !x[1]).length, slipping: t.length >= 3 && miss6 * 2 >= last6.length && !(last4.length === 4 && last4.every(x => x[1])),
             last: t.slice(-10).map(x => (x[1] ? 1 : 0)), miss5: last5.filter(x => !x[1]).length, of5: last5.length };
  }
  // Records a checked paragraph's tries; returns each pattern's tag for the strip
  function rcwRecord(story, p, res) {
    const all = raccontiLoad(PATTERNS_KEY), before = {}, tags = {};
    res.sents.forEach((x, k) => x.tries.forEach(t => {
      if (!(t.id in before)) before[t.id] = patternState(t.id, all);
      const rec = rcwObj(all[t.id]), where = `${story.id}:${p}:${k}`;
      rec.t = [...rcwPatternTries(t.id, all), [res.at, t.v, where]].slice(-40);
      if (!t.v && t.you) rec.ex = [...(Array.isArray(rec.ex) ? rec.ex : []), { at: res.at, you: t.you, right: t.right, w: where }].slice(-3);
      all[t.id] = rec;
    }));
    raccontiSave(PATTERNS_KEY, all);
    for (const id of Object.keys(before)) {
      const was = before[id], now = patternState(id, all), missedNow = res.sents.some(x => x.tries.some(t => t.id === id && !t.v));
      if (missedNow) tags[id] = now.slipping ? { cls: 't-bad', text: `↻ missed ${now.miss5} of the last ${now.of5}` } : !was.misses ? { cls: 't-new', text: 'first time' } : { cls: 't-new', text: `missed ${now.miss5} of the last ${now.of5}` };
      else if (was.last.slice(-6).includes(0) && RCW_BY_ID.get(id).kind === 'expr') tags[id] = { cls: 't-good', text: '✓ right this time' };
    }
    return tags;
  }
  function rcwUnrecord(story, p, k, at) {   // "mine was right too": that sentence's tries count as right
    const all = raccontiLoad(PATTERNS_KEY), where = `${story.id}:${p}:${k}`;
    for (const id of Object.keys(all)) {
      const rec = rcwObj(all[id]);
      if (Array.isArray(rec.t)) rec.t = rec.t.map(x => (x[0] === at && x[2] === where ? [x[0], 1, x[2]] : x));
      if (Array.isArray(rec.ex)) rec.ex = rec.ex.filter(x => !(x.at === at && x.w === where));
    }
    raccontiSave(PATTERNS_KEY, all);
  }

  // ----- What you've written, saved paragraph by paragraph, and the score -----
  function rcwStoryRec(all, id) { const s = rcwObj(all[id]); s.prove = rcwObj(s.prove); all[id] = s; return s; }
  const rcwProve = id => Object.values(rcwObj(rcwObj(raccontiLoad(RACCONTI_WRITE_KEY)[id]).prove)).filter(x => x && x.id).sort((a, b) => (b.start || 0) - (a.start || 0));
  function rcwOpenProva(storyId) {
    const rec = rcwObj(raccontiLoad(RACCONTI_WRITE_KEY)[storyId]), pr = rcwObj(rec.prove)[rec.cur];
    return pr && pr.id && !pr.end ? pr : null;
  }
  function rcwStartProva(storyId) {
    const all = raccontiLoad(RACCONTI_WRITE_KEY), rec = rcwStoryRec(all, storyId), now = Date.now(), id = `p${now}`;
    rec.prove[id] = { id, n: Object.values(rec.prove).filter(x => x && !x.only).length + 1, start: now, at: now, cur: rcwText(raccontoById(storyId))[0], end: 0, paras: {} };
    rec.cur = id; rec.at = now;
    raccontiSave(RACCONTI_WRITE_KEY, all);
    return rec.prove[id];
  }
  function rcwUpdateProva(storyId, provaId, fn) {
    const all = raccontiLoad(RACCONTI_WRITE_KEY), rec = rcwStoryRec(all, storyId), pr = rec.prove[provaId];
    if (!pr) return null;
    pr.paras = rcwObj(pr.paras);
    fn(pr, rec);
    pr.at = rec.at = Date.now();
    raccontiSave(RACCONTI_WRITE_KEY, all);
    return pr;
  }
  // Every go at a paragraph is kept: [at, 1 every sentence right | 0 not]
  const rcwGoes = r => (r && Array.isArray(r.goes) ? r.goes : r ? [[r.at || 0, r.ok ? 1 : 0]] : []);
  // The paragraphs that are correct: right in any go, ever — so a later slip never takes one away
  function rcwCorrect(s) {
    const right = new Set(rcwProve(s.id).flatMap(pr => Object.entries(rcwObj(pr.paras)).filter(([, r]) => rcwGoes(r).some(g => g[1])).map(([p]) => +p)));
    return new Set(rcwText(s).filter(p => right.has(p)));
  }
  function rcwTodo(s, right, k) {   // the first paragraph not yet correct, from the story's k-th on (then from the start); null: all are
    const text = rcwText(s);
    return [...text.slice(k), ...text.slice(0, k)].find(p => !right.has(p)) ?? null;
  }
  const rcwScoreHTML = (n, total) => `<span class="rcw-count"><b>${n}</b> of ${total} paragraphs correct</span>`;
  const rcwBarHTML = (n, total) => `<div class="rcw-bar" aria-hidden="true"><span style="width: ${(n / Math.max(1, total) * 100).toFixed(1)}%"></span></div>`;
  let rcwOccursCache = new Map();
  function rcwOccurs(s) {   // which of a story's paragraphs hold each pattern
    if (rcwOccursCache.has(s.id)) return rcwOccursCache.get(s.id);
    const out = new Map(RCW_PATTERNS.map(P => [P.id, []]));
    for (const p of rcwText(s)) {
      const found = new Set();
      for (const it of rcwSentences(s.paragraphs[p])) {
        const w = rcwTokens(rcwBare(it)), n = w.map(sentenceNorm);
        rcwFind(w, it).forEach(f => found.add(f.id));
        const infos = w.map((x, j) => sentWordInfo(x, j > 0 ? n[j - 1] : null));
        RCW_PATTERNS.filter(P => P.kind === 'rule' && infos.some(P.match)).forEach(P => found.add(P.id));
      }
      found.forEach(id => out.get(id).push(p));
    }
    rcwOccursCache.set(s.id, out);
    return out;
  }

  // ----- The reader, in English: the page and the strip at its foot -----
  // rcw: { s, provaId, p, only, had, phase: 'type' | 'checked' | 'end', res, tags, typed, idle }
  // only: just these paragraphs, from a pattern's Practise; had: how many were correct before the last check
  // Dec 2026 (Nassim): no typing the missed sentences again after checking — the marked paragraph, the whys, then Avanti
  // idle (Dec 2026, Nassim): a click off the paragraph puts it down — no card, the strip a slim bar — keeping where you were
  function rcwCurProva() { const x = rcw && rcw.provaId ? rcwObj(rcwObj(raccontiLoad(RACCONTI_WRITE_KEY)[rcw.s.id]).prove)[rcw.provaId] : null; return x && x.id ? x : null; }
  const rcwFresh = () => ({ phase: 'type', res: null, tags: {}, typed: '', idle: false });
  function rcwBegin(from, back) {   // from this paragraph, or the next one not yet correct; back: exactly where you were writing
    const s = raccontoState.s, open = rcwOpenProva(s.id), text = rcwText(s);
    const start = text.includes(from) ? from : (text.find(p => p >= (from || 0)) ?? text[0]);
    const p = back ? start : rcwTodo(s, rcwCorrect(s), text.indexOf(start)) ?? start;
    rcw = { s, provaId: open ? open.id : null, p, only: null, had: 0, ...rcwFresh() };
    container.dataset.writing = '1';
    syncOwnKeyboard();
    rcwAwayOn();
  }
  function rcwEnd() {
    rcw = null;
    if (typeof container !== 'undefined' && container) delete container.dataset.writing;
    rcwCloseSheet();
    if (rcwAway) { rcwAway(); rcwAway = null; }
  }
  // A click anywhere off the paragraph — not on another paragraph, the strip, the keys, the sheet or a button — puts it
  // down (Dec 2026, Nassim); so does Esc. Tapping it again, or Riprendi in the slim bar, picks it up as it was.
  let rcwAway = null;
  function rcwAwayOn() {
    if (rcwAway) return;
    const off = '[data-rcw-p], #rcw-strip, #mz-kb, #rcw-sheet, button, a, input, textarea, select, label';
    const onClick = e => {
      if (!rcw || rcw.idle || container.dataset.view !== 'racconto') return;
      if (e.target.closest && e.target.closest(off)) return;
      const sel = window.getSelection && window.getSelection();
      if (sel && !sel.isCollapsed && String(sel)) return;   // letting go after selecting some text isn't a click off
      rcwPutDown();
    };
    const onKey = e => { if (e.key === 'Escape' && rcw && !rcw.idle && container.dataset.view === 'racconto' && !document.getElementById('rcw-sheet')) rcwPutDown(); };
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKey);
    rcwAway = () => { document.removeEventListener('click', onClick, true); document.removeEventListener('keydown', onKey); };
  }
  function rcwPutDown() {   // the page stays where it is
    rcw.idle = true;
    renderRaccontoReader();
  }
  function rcwPickUp() { rcw.idle = false; rcwRefresh(); }
  function raccontoSetMode(mode) {
    if (!raccontoState || raccontoState.mode === mode) return;
    raccontoHidePop(); raccontoStopSpeaking();
    if (mode === 'en') {   // your place both ways: the paragraph you were writing if it's still in view, or where you've read to
      const w = raccontoState.wrote, el = w != null && gameArea.querySelector(`.rc-para[data-p="${w}"]`), r = el && el.getBoundingClientRect(), here = !!r && r.bottom >= 0 && r.top <= window.innerHeight;
      raccontoState.mode = 'en'; rcwBegin(here ? w : raccontoState.p, here);
    } else { raccontoState.mode = 'it'; raccontoState.wrote = rcw.p; rcwEnd(); }
    renderRaccontoReader();
    rcwScrollTo(mode === 'en' ? rcw.p : raccontoState.wrote);
    syncRoute();
  }
  function rcwScrollTo(p) {   // the paragraph, in the room between the bar at the top and the strip (and keys) at the foot
    const el = gameArea.querySelector(`.rc-para[data-p="${p}"]`), strip = document.getElementById('rcw-strip'), kb = document.getElementById('mz-kb');
    if (!el) return;
    try {
      if (!strip) { el.scrollIntoView({ block: 'center' }); return; }
      const r = el.getBoundingClientRect(), top = 76, foot = strip.offsetHeight + (ownKb() && kb ? kb.offsetHeight : 0);
      const room = window.innerHeight - top - foot, y = window.scrollY + r.top - top - Math.max(0, (room - r.height) / 2);
      window.scrollTo(0, Math.max(0, y));
    } catch (e) { /* jsdom */ }
  }
  function rcwRefresh() {   // redraw, the paragraph you're writing kept in view
    renderRaccontoReader();
    if (rcw) rcwScrollTo(rcw.p);
  }
  function rcwGoTo(p) {   // a tap on any paragraph: write that one now, correct already or not
    if (!rcw) return;
    if (p === rcw.p) { if (rcw.idle) rcwPickUp(); return; }   // put down: back as it was
    Object.assign(rcw, { p, ...rcwFresh() });
    rcwRefresh();
  }
  const RCW_PEN = '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>';
  const RCW_TICK = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 8.5l3.6 3.6 7.4-8"/></svg>';
  function rcwParasHTML() {
    const { s, p: now, only } = rcw, right = rcwCorrect(s);
    // Nov 30 (Nassim): the page stays in English the whole time — neither the story's Italian nor yours ever stays on it,
    // so you can come back and write it all again. Dec 2026 (Nassim): laid out exactly as the Italian is — the same type,
    // the drop cap, nothing boxed or labelled. A pencil sits where the Italian's listen button does; the paragraph you're
    // writing is softly highlighted with its pencil filled. Dec 22 (Nassim): a correct paragraph has a tick in the pencil's place.
    let first = true;
    return s.paragraphs.map((text, i) => {
      if (text === '---') return `<div class="rc-break" aria-hidden="true">⁂</div>`;
      const en = storyEsc(s.english[i] || ''), pcls = `rc-p${first ? ' rc-first' : ''}`;
      first = false;
      if (only && !only.includes(i)) return `<div class="rc-para rcw-ctx" data-p="${i}"><p class="${pcls}" lang="en">${en}</p></div>`;
      const ok = right.has(i), cur = i === now && !rcw.idle;
      return `<div class="rc-para${ok ? ' rcw-ok' : ''}${cur ? ' is-now' : ''}" data-p="${i}">`
        + `<span class="rc-listen rcw-pen" aria-hidden="true" data-rcw-p="${i}">${ok ? RCW_TICK : RCW_PEN}</span>`
        + `<p class="${pcls}" lang="en" role="button" tabindex="0" data-rcw-p="${i}"${cur ? ' aria-current="true"' : ''}>${ok ? '<span class="vh">Correct. </span>' : ''}${en}</p></div>`;
    }).join('');
  }
  const rcwShortName = P => P.name.split(' — ')[0];   // the pattern's name without its gloss: the sheet has that
  function rcwTagHTML(id) {
    const P = RCW_BY_ID.get(id), tag = rcw.tags[id];
    return `<div class="rcw-tagrow"><span class="rcw-tag ${tag ? tag.cls : ''}">${rcwShortName(P)}${tag ? ` · ${tag.text}` : ''}</span><button type="button" class="rcw-more" data-rcw-sheet="${id}">Spiegami ›</button></div>`;
  }
  // The checked paragraph, sentence by sentence (Dec 2026, Nassim: it read as a wall of text). Each sentence you got
  // wrong is a card of its own — your Italian marked, "mine was right" beside it, its whys under it; the sentences you
  // got right run on together, plain and quiet; sentences not written are gathered as one card; last, the patterns
  // you'd been slipping on and got right this time.
  function rcwFeedbackHTML(res) {
    const seen = new Set(), shown = [], blocks = [];
    const mine = k => `<button type="button" class="rcw-mine" data-rcw-mine="${k}" title="Mine was right too — count it" aria-label="Mine was right too — count sentence ${k + 1}">✓ mine was right</button>`;
    const it = s => storyEsc(s.replace(/'/g, '’'));
    res.sents.forEach((x, k) => {
      const lines = x.lines.filter(l => (!x.right || l.tip) && !seen.has(l.html)).slice(0, 4);
      lines.forEach(l => { seen.add(l.html); shown.push(l); });
      const last = blocks[blocks.length - 1];
      if (x.right && !lines.length) { if (last && last.t === 'right') last.xs.push(x); else blocks.push({ t: 'right', xs: [x] }); return; }
      if (!x.best && !x.right) { if (last && last.t === 'none') last.xs.push(x); else blocks.push({ t: 'none', xs: [x] }); return; }
      blocks.push({ t: x.right ? 'tip' : 'wrong', x, k, lines });
    });
    const whyHTML = lines => (lines.length ? `<ul class="rcw-why">${lines.map(l => `<li${l.tip ? ' class="is-tip"' : ''}><div class="rcw-why-text">${l.html}</div>${l.pat ? rcwTagHTML(l.pat) : ''}</li>`).join('')}</ul>` : '');
    const html = blocks.map(b => {
      if (b.t === 'right') return `<div class="rcw-s is-right"><span class="rcw-s-mark" aria-label="right">✓</span><p class="rcw-s-it" lang="it">${b.xs.map(x => it(x.you)).join(' ')}</p></div>`;
      if (b.t === 'none') return `<div class="rcw-s is-none"><span class="rcw-s-lab">Not written</span><p class="rcw-s-it" lang="it">${b.xs.map(x => `<mark class="rcw-miss">${it(x.card.it)}</mark>`).join(' ')}</p></div>`;
      if (b.t === 'tip') return `<div class="rcw-s is-right is-tip"><span class="rcw-s-mark" aria-label="right">✓</span><p class="rcw-s-it" lang="it">${it(b.x.you)}</p>${whyHTML(b.lines)}</div>`;
      return `<div class="rcw-s is-wrong"><div class="rcw-s-head"><p class="rcw-s-it" lang="it">${rcwMarkedHTML(b.x.best)}</p>${mine(b.k)}</div>${whyHTML(b.lines)}</div>`;
    }).join('');
    const good = Object.keys(rcw.tags).filter(id => rcw.tags[id].cls === 't-good' && !shown.some(l => l.pat === id));
    const goodHTML = good.length ? `<div class="rcw-good"><span class="rcw-lab is-good">Right this time</span>${good.map(id => `<button type="button" class="rcw-tag t-good" data-rcw-sheet="${id}" title="Spiegami">${rcwShortName(RCW_BY_ID.get(id))} ✓</button>`).join('')}</div>` : '';
    return html + goodHTML;
  }
  function rcwStripHTML() {
    const { s, p, phase, only } = rcw, right = rcwCorrect(s), total = rcwText(s).length, bar = rcwBarHTML(right.size, total), score = rcwScoreHTML(right.size, total);
    if (rcw.idle) return `${bar}<div class="rcw-in rcw-idle"><div class="rcw-head">${score}<button type="button" class="rcw-hint" id="rcw-resume"${phase === 'end' ? '' : ' data-gloss="riprendi"'}>${phase === 'end' ? 'Carry on' : 'Riprendi'} ›</button></div></div>`;
    if (phase === 'end') return `${bar}<div class="rcw-in rcw-end">
      <p class="rcw-score">${only ? `That was all ${only.length}` : `All ${total} paragraphs correct`}</p>
      <p class="rcw-note">${only ? `${score} in the whole story.` : 'They stay correct. Write any of them again whenever you like.'}</p>
      <div class="rcw-row rcw-end-actions"><button type="button" class="submit" id="rcw-again">${only ? 'Carry on with the story' : 'Write it again from the start'}</button><button type="button" class="ghost" id="rcw-home">Back to the stories</button></div>
    </div>`;
    if (phase === 'type') {
      return `${bar}<div class="rcw-in">
        <div class="rcw-head">${score}${right.has(p) ? '<span class="rcw-status">Correct already<span class="rcw-wide">. Write it again if you like.</span></span>' : ''}</div>
        <div class="rcw-row"><textarea class="rcw-input" id="rcw-input" rows="3" lang="it" spellcheck="false" autocomplete="off" autocapitalize="sentences" aria-label="The paragraph in Italian" placeholder="In italiano…">${storyEsc(rcw.typed)}</textarea><button type="button" class="submit rcw-go" id="rcw-go">Controlla</button></div>
      </div>`;
    }
    const res = rcw.res, all = res.right === res.of;
    const status = all ? (res.of === 1 ? 'Right' : `All ${res.of} sentences right`) : `${res.right} of ${res.of} sentences right${right.has(p) ? '. Still counts as correct.' : ''}`;
    return `${bar}<div class="rcw-in">
      <div class="rcw-head">${score}<span class="rcw-status ${all ? 'is-good' : 'is-bad'}">${status}</span></div>
      <div class="rcw-marked">${rcwFeedbackHTML(res)}</div>
      <div class="rcw-row rcw-next"><button type="button" class="submit rcw-go" id="rcw-go">Avanti →</button></div>
    </div>`;
  }
  function rcwAfterRender() {
    const strip = document.getElementById('rcw-strip'), root = gameArea.querySelector('.rc-reader');
    if (!strip || !root || !rcw) return;
    container.dataset.writing = rcw.idle ? 'idle' : rcw.phase === 'type' ? '1' : 'done';   // put down, or nothing to type: Il Mazzo's keys go
    const kb = document.getElementById('mz-kb'), own = ownKb() && container.dataset.writing === '1';
    strip.style.bottom = own && kb ? `${kb.offsetHeight}px` : '';
    root.style.setProperty('--rcw-h', `${strip.offsetHeight + (own && kb ? kb.offsetHeight : 0) + 24}px`);
    const ta = document.getElementById('rcw-input');
    if (own) { if (ta) { ta.setAttribute('readonly', ''); ta.setAttribute('inputmode', 'none'); ta.setAttribute('tabindex', '-1'); } return; }
    const focus = ta || document.getElementById('rcw-go');
    try { if (focus) focus.focus({ preventScroll: true }); } catch (e) { /* jsdom */ }
  }
  function rcwWire() {
    const strip = document.getElementById('rcw-strip');
    if (!strip) return;
    strip.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || !rcw) return;
      if (b.dataset.rcwSheet) { rcwOpenSheet(b.dataset.rcwSheet, b); return; }
      if (b.dataset.rcwMine) { rcwMine(+b.dataset.rcwMine); return; }
      if (b.id === 'rcw-go') rcwGo();
      else if (b.id === 'rcw-again') {   // from the start again; or, after a pattern's paragraphs, back to the story where you were
        const from = rcw.only ? (rcwOpenProva(rcw.s.id) || {}).cur || 0 : 0;
        rcwBegin(from);
        rcwRefresh();
      }
      else if (b.id === 'rcw-home') raccontoClose();
      else if (b.id === 'rcw-resume') rcwPickUp();
    });
    strip.addEventListener('input', e => { if (e.target.id === 'rcw-input' && rcw) rcw.typed = e.target.value; });
    strip.addEventListener('keydown', e => {
      if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
      if (e.target.id === 'rcw-input') { e.preventDefault(); rcwGo(); }
    });
  }
  function rcwGo() {
    if (!rcw) return;
    const shake = el => { if (!el) return; el.classList.remove('retype-miss'); void el.offsetWidth; el.classList.add('retype-miss'); };
    if (rcw.phase === 'type') {
      const ta = document.getElementById('rcw-input');
      if (ta) rcw.typed = ta.value;
      const raw = rcw.typed.trim();
      if (!raw) { shake(ta); return; }
      rcwSubmit(raw);
    } else if (rcw.phase === 'checked') rcwNext();
  }
  const rcwSlipsOf = res => [...new Set(res.sents.flatMap(x => (x.right ? [] : x.tries.filter(t => !t.v).map(t => t.id))))];
  function rcwEnsureProva() { if (!rcwCurProva()) rcw.provaId = rcwStartProva(rcw.s.id).id; }   // the first paragraph checked starts the story's record
  function rcwSubmit(raw) {
    const { s, p } = rcw, res = rcwCheckPara(s, p, raw);
    rcwEnsureProva();
    const tags = rcwRecord(s, p, res);
    const missed = res.sents.map((x, k) => (x.right ? -1 : k)).filter(k => k >= 0);
    const clean = missed.length ? 0 : 1;
    rcw.first = !rcwObj(rcwCurProva().paras)[p];
    rcw.had = rcwCorrect(s).size;
    rcwUpdateProva(s.id, rcw.provaId, pr => {
      const was = pr.paras[p];
      if (was) { was.goes = [...rcwGoes(was), [res.at, clean]]; was.u = res.at; }   // again: one more go on its record
      else pr.paras[p] = { ok: clean, r: res.right, of: res.of, m: missed, slips: rcwSlipsOf(res), at: res.at, u: res.at, goes: [[res.at, clean]] };
      if (!rcw.only) pr.cur = p;
    });
    Object.assign(rcw, { phase: 'checked', res, tags });
    rcwRefresh();
  }
  function rcwMine(k) {   // "Mine was right too": sentence k counts as right, and so do its patterns
    const { s, p, res } = rcw, x = res && res.sents[k];
    if (rcw.phase !== 'checked' || !x || x.right || !x.best) return;
    x.right = true; res.right++;
    rcwUnrecord(s, p, k, res.at);
    const missed = res.sents.map((y, q) => (y.right ? -1 : q)).filter(q => q >= 0);
    const clean = missed.length ? 0 : 1;
    rcwUpdateProva(s.id, rcw.provaId, pr => {
      const r = pr.paras[p];
      if (!r) return;
      r.goes = rcwGoes(r).map(g => (g[0] === res.at ? [g[0], clean] : g)); r.u = Date.now();
      if (rcw.first) Object.assign(r, { r: res.right, m: missed, slips: rcwSlipsOf(res), ok: clean && !r.skip ? 1 : 0 });
    });
    rcwRefresh();
  }
  function rcwNext() {   // the next paragraph not yet correct; once they all are, simply the next in the story
    const { s, p, only } = rcw, text = rcwText(s), right = rcwCorrect(s), all = right.size === text.length, k = text.indexOf(p) + 1;
    const next = only ? only[only.indexOf(p) + 1] ?? null : all ? (rcw.had < text.length ? null : text[k] ?? null) : rcwTodo(s, right, k);
    if (!only) rcwUpdateProva(s.id, rcw.provaId, x => { x.cur = next ?? text[0]; });
    if (next === null) { rcw.phase = 'end'; rcwRefresh(); return; }   // the last one correct, or the end of the story
    Object.assign(rcw, { p: next, ...rcwFresh() });
    renderRaccontoReader();
    rcwScrollTo(next);
  }
  function rcwKbType(ch) {   // Il Mazzo's own keys, in the strip
    if (!rcw || container.dataset.writing !== '1') return;
    const el = rcw.phase === 'type' ? document.getElementById('rcw-input') : null;
    if (!el) return;
    el.value = ch === 'del' ? el.value.slice(0, -1) : el.value + ch;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
  // ----- A pattern, explained: its sheet -----
  function rcwStoryLines(s, P) {   // sentences of the story that use the pattern, its words in bold
    const out = [];
    for (const p of rcwText(s)) for (const it of rcwSentences(s.paragraphs[p])) {
      if (out.length >= 3) return out;
      const w = rcwTokens(rcwBare(it)), n = w.map(sentenceNorm);
      let hit = [];
      if (P.find) hit = (P.find(n, w, it)[0] || []);
      else if (P.match) { const j = w.findIndex((x, q) => P.match(sentWordInfo(x, q > 0 ? n[q - 1] : null))); if (j >= 0) hit = [j]; }
      if (!hit.length) continue;
      out.push(w.map((x, q) => { const t = storyEsc(x.replace(/'/g, '’')), h = hit.includes(q) ? `<b>${t}</b>` : t; return q < w.length - 1 && !/'$/.test(x) ? `${h} ` : h; }).join(''));
    }
    return out;
  }
  let rcwSheetFrom = null;
  function rcwOpenSheet(id, from) {
    rcwCloseSheet();
    const P = RCW_BY_ID.get(id);
    if (!P) return;
    const all = raccontiLoad(PATTERNS_KEY), st = patternState(id, all), ex = (Array.isArray(rcwObj(all[id]).ex) ? all[id].ex : []).slice().reverse();
    const story = (raccontoState && raccontoState.s) || RACCONTI[0], occurs = rcwOccurs(story).get(id) || [], lines = rcwStoryLines(story, P);
    const table = P.table ? `<section><h3 class="rcw-h">${P.table.title}</h3>${P.table.rows.map(([a, b, c]) => `<div class="rcw-tr"><span class="rcw-tit" lang="it">${a}</span><span>${b}</span><span>${c}</span></div>`).join('')}${P.table.note ? `<p class="rcw-txt rcw-small">${P.table.note}</p>` : ''}</section>` : '';
    const prep = P.prepTable ? `<section><h3 class="rcw-h">Every join</h3><div class="rcw-prep" lang="it"><b></b>${['di', 'a', 'da', 'in', 'su'].map(x => `<b>${x}</b>`).join('')}${PREP_TABLE.map(([art, forms]) => `<b>${storyEsc(art.replace(/'/g, '’'))}</b>${forms.map(f => `<span>${storyEsc(f.replace(/'/g, '’'))}</span>`).join('')}`).join('')}</div></section>` : '';
    const ov = document.createElement('div');
    ov.className = 'rcw-sheet-ov';
    ov.id = 'rcw-sheet';
    ov.innerHTML = `<aside class="rcw-sheet" role="dialog" aria-modal="true" aria-labelledby="rcw-sheet-title">
      <div class="rcw-sheet-head"><div><div class="setup-eyebrow">Dove inciampi · la regola</div><h2 class="rcw-sheet-title" id="rcw-sheet-title">${P.name}</h2><p class="rcw-sheet-gloss">${storyEsc(P.gloss)}</p></div>
        <button type="button" class="rcw-sheet-x" id="rcw-sheet-x" aria-label="Close">×</button></div>
      <p class="rcw-trap" lang="it">${P.trap.map(([a, b]) => `<s>${storyEsc(a)}</s> → <b>${storyEsc(b)}</b>`).join(' &nbsp;·&nbsp; ')}</p>
      ${st.tries && P.kind !== 'nudge' ? `<div class="rcw-record" aria-label="Your last ${st.last.length} tries">${st.last.map(v => `<span class="rcw-dot${v ? '' : ' x'}"></span>`).join('')}<span>missed ${st.last.filter(v => !v).length} of the last ${st.last.length}${st.slipping ? ' — keeps slipping' : ''}</span></div>` : ''}
      <section><h3 class="rcw-h">${P.kind === 'nudge' ? 'Why' : 'The trap'}</h3><p class="rcw-txt">${P.why}</p></section>
      ${table}${prep}
      ${P.family ? `<section><h3 class="rcw-h">The family</h3><p class="rcw-txt">${P.family}</p></section>` : ''}
      ${lines.length ? `<section><h3 class="rcw-h">In your story</h3>${lines.map(l => `<p class="rcw-ex" lang="it">${l}</p>`).join('')}</section>` : ''}
      ${ex.length ? `<section><h3 class="rcw-h">Your slips</h3>${ex.map(x => `<p class="rcw-txt" lang="it"><s>${storyEsc(x.you)}</s> → <em>${storyEsc(String(x.right).replace(/'/g, '’'))}</em></p>`).join('')}</section>` : ''}
      <div class="rcw-remember"><h3 class="rcw-h">Remember</h3><p class="rcw-txt">${P.remember}</p></div>
      ${occurs.length && P.kind !== 'nudge' ? `<button type="button" class="submit" id="rcw-sheet-go">▶ Practise · ${occurs.length} paragraph${occurs.length === 1 ? '' : 's'}</button>` : ''}
    </aside>`;
    document.body.appendChild(ov);
    rcwSheetFrom = from || null;
    ov.addEventListener('click', e => { if (e.target === ov) rcwCloseSheet(); });
    ov.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); rcwCloseSheet(); } });
    ov.querySelector('#rcw-sheet-x').addEventListener('click', rcwCloseSheet);
    const go = ov.querySelector('#rcw-sheet-go');
    if (go) go.addEventListener('click', () => {   // just the story's paragraphs that use it, one after another
      rcwCloseSheet();
      Object.assign(rcw, { only: occurs, p: occurs[0], ...rcwFresh() });
      rcwRefresh();
    });
    try { ov.querySelector('#rcw-sheet-x').focus(); } catch (e) { /* jsdom */ }
  }
  function rcwCloseSheet() {
    const ov = document.getElementById('rcw-sheet');
    if (!ov) return;
    ov.remove();
    if (rcwSheetFrom && rcwSheetFrom.isConnected) { try { rcwSheetFrom.focus(); } catch (e) { /* jsdom */ } }
    rcwSheetFrom = null;
  }
  // ===== The sentence engine (Dec 2026: Scrittura's own sentences have gone; what they were built on stays) =====
  // Whole sentences written in full and checked word by word — Al contrario, Si dice così, Possessivi,
  // Preposizioni and the Racconti's writing. Italian usually drops the subject pronoun, so it's optional.
  const SUBJECT_PRONOUN = { io: 'Io', tu: 'Tu', noi: 'Noi', voi: 'Voi', lui: 'Lui', lei: 'Lei', loro: 'Loro' };
  const sentenceKey = it => it.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  // Italian usually drops the subject pronoun: accept the sentence with or without it
  function sentenceAccepted(person, it, alts) {
    const all = [it, ...alts];
    const out = new Set(all);
    const pro = SUBJECT_PRONOUN[person];
    for (const s of all) {
      const m = /^(Io|Tu|Lui|Lei|Noi|Voi|Loro) (.*)$/.exec(s);
      if (m) out.add(m[2].charAt(0).toUpperCase() + m[2].slice(1));
      else if (pro && /^(Non )?[a-zàèéìòù]/i.test(s) && !/^(Il|Lo|La|L'|I|Gli|Le|Un|Una|Uno|Mio|Mia|Miei|Mie|Dove|Dov'|Quando|Che|Cosa|Perché|D'|In|Di|Ogni|Stasera) /i.test(s + ' ')) {
        out.add(`${pro} ${s.charAt(0).toLowerCase()}${s.slice(1)}`);
      }
    }
    return [...out];
  }
  // ===== Mi piace (Nov 2026): verbs like piacere, drilled =====
  // Natural English in, the Italian turned round out: the thing liked is the subject and
  // the person goes in the pronoun. Each row is [level, subject ('cosa' / 'cose' for a
  // thing, else the person who is the subject), Italian, natural English (the prompt),
  // word for word (shown after answering), accepted alternatives]. Every word is in the
  // deck, and no sentence is one of Scrittura's.
  const MIPIACE_LEVELS = [
    ["piace-piacciono", "Piace o piacciono?", "One thing or more"],
    ["lei-formale", "Le piace?", "Formal you: Le"],
    ["piace-fare", "Mi piace fare", "Liking to do things"],
    ["a-marco", "A Marco piace", "People by name"],
    ["non-domande", "Non mi piace · Ti piace?", "Negatives and questions"],
    ["a-me-si", "A me sì, a te no", "Me, not you: a me, a te"],
    ["mancare", "Mi manca", "Missing: mancare"],
    ["servire-bastare", "Mi serve · Mi basta", "Needing, and enough"],
    ["interessare", "Mi interessa · Non mi importa", "Interest, and caring"],
    ["fare-male", "Mi fa male", "What hurts"],
    ["sembrare", "Mi sembra", "Seeming"],
    ["mi-piaci", "Mi piaci · Mi manchi", "People as the subject"],
    ["modi-di-dire", "Ti va? Tocca a te", "Fixed expressions"],
    ["altri-verbi", "Succede, capita, rimane…", "More backwards verbs"]
  ];
  // → data.js: MIPIACE_DATA
  // ===== Mi piace: who is pleased, what pleases, the verb, the kind of sentence (Nov 2026) =====
  // Read off each sentence, so a new one is sorted without extra data. Who: the
  // pronoun or a + someone (gli and le split by the English: he/they, she/formal You).
  // What: one thing (piace), more than one (piacciono), doing something (piace + an
  // infinitive), or a person (mi piaci). A sentence can have two of each (A me sì, a te no).
  const MP_INFINITIVES = new Set([...verbData, ...irregularVerbData].map(v => v.it));
  // → data.js: MP_BACKWARDS
  const MP_LEMMA_OF = [['dispiacere', /^dispiac/], ['piacere', /^piac/], ['mancare', /^manc/], ['servire', /^serv/], ['bastare', /^bast/],
    ['interessare', /^interess/], ['importare', /^import/], ['sembrare', /^sembr/], ['toccare', /^tocc/], ['convenire', /^conv(?:en|ien)/], ['restare', /^rest/],
    ['succedere', /^succed/], ['capitare', /^capit(?:a|ano)$/], ['rimanere', /^riman/], ['occorrere', /^occorr/], ['parere', /^(?:pare|paiono)$/],
    ['spettare', /^spett/], ['andare', /^va$/]];
  const MP_SINGULAR = /^(piace|manca|serve|basta|interessa|importa|fa|sembra|dispiace|va|tocca|conviene|resta|succede|capita|rimane|occorre|pare|spetta|sta)$/;
  const MP_PLURAL = /^(piacciono|mancano|servono|bastano|interessano|importano|fanno|sembrano|restano|succedono|capitano|rimangono|occorrono|paiono|spettano|stanno)$/;
  const MP_FAMILY = /^(piac|manc|serv|bast|interess|import|sembr|dispiac|tocc|conv(?:en|ien)|rest|succed|capit(?:a|ano)$|riman|occorr|pare$|paiono$|spett|sta$|stanno$|fa$|fanno$|va$)/;
  function mipiaceTags(row) {
    const [level, person, it, en] = row;
    const tokens = it.toLowerCase().replace(/’/g, "'").match(/[^\s.,!?¿¡;:«»"]+|[.,!?;:]/g) || [];
    const words = [], clauseStart = new Set();
    tokens.forEach(tok => { if (/^[.,!?;:]$/.test(tok)) clauseStart.add(words.length); else words.push(tok); });
    const E = ' ' + en.toLowerCase().replace(/[.,!?;:]/g, ' ') + ' ';
    const formal = /\(formal\)/.test(en), heThey = /\b(they|them|their)\b/.test(E) ? 'loro' : 'lui';
    const chi = new Set();
    words.forEach((w, i) => {
      const prev = words[i - 1], clitic = MP_FAMILY.test(words[i + 1] || '');   // mi, gli, le… right before the verb (gli occhi is an article)
      if ((w === 'mi' && clitic) || (w === 'me' && prev === 'a')) chi.add('mi');
      else if ((w === 'ti' && clitic) || (w === 'te' && prev === 'a')) chi.add('ti');
      else if (w === 'gli' && clitic) chi.add(heThey);
      else if (w === 'lui' && prev === 'a') chi.add('lui');
      else if (w === 'loro' && prev === 'a') chi.add('loro');
      else if (w === 'le' && clitic) chi.add(formal ? 'Lei' : 'lei');
      else if (w === 'lei' && prev === 'a') chi.add(formal ? 'Lei' : 'lei');
      else if ((w === 'ci' && clitic) || (w === 'noi' && prev === 'a')) chi.add('ci');
      else if ((w === 'vi' && clitic) || (w === 'voi' && prev === 'a')) chi.add('vi');
      else if (/^(a|al|ai|alla|alle|agli|allo|all'.*)$/.test(w) && (i === 0 || clauseStart.has(i) || MP_FAMILY.test(prev || ''))
               && !/^(me|te|lui|lei|noi|voi|loro|chi)$/.test(words[i + 1] || '')) chi.add('nome');   // a + someone: before the verb, or straight after it
    });
    if (!chi.size) chi.add('nessuno');
    const cosa = new Set();
    if (!['cosa', 'cose'].includes(person)) cosa.add('persona');   // mi piaci, ti piaccio: a person is all it is
    else {
      const infinitive = words.some(w => MP_INFINITIVES.has(w));
      if (words.some(w => MP_PLURAL.test(w))) cosa.add('piu');
      if (words.some(w => MP_SINGULAR.test(w))) cosa.add(infinitive ? 'fare' : 'una');
      if (!cosa.size) cosa.add(person === 'cose' ? 'piu' : 'una');   // a reply with no verb: Anche a me
    }
    const frase = new Set();
    if (/\?/.test(it)) frase.add('domande');
    if (words.some(w => /^(non|no|neanche|nemmeno|mai)$/.test(w))) frase.add('negative');
    if (words.some((w, i) => /^(me|te|lui|lei|noi|voi|loro)$/.test(w) && words[i - 1] === 'a')) frase.add('a-me');
    if (!frase.size) frase.add('affermative');
    const lemma = words.includes('male') && words.some(w => /^(fa|fanno)$/.test(w)) ? 'fare male'
      : words.includes('bene') && words.some(w => /^(sta|stanno)$/.test(w)) ? 'stare bene'
      : (MP_LEMMA_OF.find(([, re]) => words.some(w => re.test(w))) || ['piacere'])[0];   // a reply with no verb (Anche a me) answers piacere
    return { chi: [...chi], cosa: [...cosa], frase: [...frase], lemma };
  }
  function mipiaceVerbNote(lemma) {
    const [v, means, says] = MP_BACKWARDS.find(r => r[0] === lemma);
    return `<span class="literal-label">The backwards verb</span> <em>${v}</em>, ${means} — literally, ${says}<br>`;
  }
  const MIPIACE_ITEMS = MIPIACE_DATA.map(([level, person, it, en, literal, alts]) => {
    const key = sentenceKey(it), tg = mipiaceTags([level, person, it, en]);
    return { noun: key, display: it, it, en, level, type: 'piacere', person, natural: null, literal,
             chi: tg.chi, cosa: tg.cosa, frase: tg.frase, lemma: tg.lemma,
             note: mipiaceVerbNote(tg.lemma) + `<span class="literal-label">Word for word</span> <em>${literal}</em>`,
             phrase: { key, it, en, itAlts: sentenceAccepted(person, it, alts).filter(s => s !== it), enAlts: [], reg: 'neutral' } };
  });
  // The map's rows (Dec 22 2026, in Pronouns): the twenty verbs as eight topics, the rarer ones together by what they mean
  const MP_TOPICS = [
    ['piacere', 'Piacere', 'to like', ['piacere']], ['mancare', 'Mancare', 'to miss', ['mancare']],
    ['servire-bastare', 'Servire, bastare', 'need, be enough, be left', ['servire', 'occorrere', 'bastare', 'restare', 'rimanere']],
    ['interessare-importare', 'Interessare, importare', 'be interested, care, mind', ['interessare', 'importare', 'dispiacere']],
    ['sembrare-parere', 'Sembrare, parere', 'to seem, to think', ['sembrare', 'parere']],
    ['succedere-toccare', 'Succedere, toccare', 'happen, be your turn', ['succedere', 'capitare', 'toccare', 'spettare']],
    ['andare-stare-bene', 'Andare, stare bene', 'fancy, suit, had better', ['andare', 'stare bene', 'convenire']],
    ['fare-male', 'Fare male', 'to hurt', ['fare male']]];
  const MIPIACE_THEMES = MP_TOPICS.map(([key, label, en, lemmas]) => ({ key, group: 'contrario', label, en, nouns: MIPIACE_ITEMS.filter(n => lemmas.includes(n.lemma)).map(n => n.noun) }));
  const MIPIACE_ORDER = MIPIACE_ITEMS.map(n => n.noun);
  // ===== Preposizioni (Oct 2026) — the old preposizioni game, rebuilt inside Il Mazzo =====
  // Two kinds of card: fusion drills (di + il libro → del libro, the English after) and
  // usage cards (natural English → the Italian; word for word after). Built on Scrittura's
  // engine — whole phrases, the word-by-word comparison and Why — with each theme's rule
  // used when the preposition itself is wrong. Every word is in the deck (or a small word
  // or name), so each noun's article is known.
  const PREP_GROUPS = [
    ["art", "Le articolate", "preposition + article = one word"],
    ["dove", "Dove", "where"],
    ["di", "Di chi, di cosa", "whose, made of, some"],
    ["quando", "Quando", "when"],
    ["verbi", "Con i verbi", "verbs and their prepositions"],
    ["altre", "Con, per, tra", "with, for, between"]
  ];
  // → data.js: PREP_THEME_DEFS
  // Places (Dec 2026, Nassim: say why, and the pattern): a, in or a + the article is habit
  // more than logic, but three groups cover most places. Each places card's Why names the
  // group its place is in, then the other two. The chart and the topic panel show the same.
  const PREP_PLACE_LINE = {
    art: w => `<em>${w}</em> takes the default for places, <em>a</em> + the article — <em>al cinema, al bar, al ristorante, al mare</em>.`,
    a: w => `<em>${w}</em> is on the short list that takes plain <em>a</em>, no article — <em>a casa, a scuola, a letto, a teatro</em>: learn these by heart.`,
    room: w => `<em>${w}</em> is a room, and rooms take plain <em>in</em>, no article — <em>in cucina, in bagno, in camera</em>.`,
    shop: w => `<em>${w}</em> is a shop ending in <em>-ia</em>, and those take plain <em>in</em>, no article — <em>in farmacia, in pizzeria, in libreria, in macelleria</em>.`,
    area: w => `<em>${w}</em> is an area, and areas take plain <em>in</em>, no article — <em>in centro, in città, in piazza, in montagna</em>.`,
    building: w => `<em>${w}</em> is one of a few buildings that take plain <em>in</em>, no article — <em>in banca, in ufficio, in chiesa, in palestra, in biblioteca</em>.`
  };
  const PREP_PLACE_IN = 'rooms, shops ending in <em>-ia</em>, areas and a few buildings take plain <em>in</em> (<em>in cucina, in farmacia, in centro, in banca</em>)';
  const PREP_PLACE_REST = {
    art: `Only two kinds drop the article: ${PREP_PLACE_IN}, and a short list takes plain <em>a</em> (<em>a casa, a scuola, a letto, a teatro</em>).`,
    a: `Otherwise ${PREP_PLACE_IN}; most other places take <em>a</em> + the article (<em>al cinema, al bar, al ristorante</em>).`,
    in: 'Plain <em>a</em> is just for <em>casa, scuola, letto, teatro</em>; most other places take <em>a</em> + the article (<em>al cinema, al bar, al ristorante</em>).'
  };
  const prepPlace = (kind, word) => `${PREP_PLACE_LINE[kind](word)} ${PREP_PLACE_REST[kind === 'art' || kind === 'a' ? kind : 'in']}`;
  // The three groups as rows: Le regole and the places topic's panel
  const prepPlacesHTML = () => `
          <p>Habit more than logic, but three groups cover most places:</p>
          <div class="mpv-row" data-place="art"><span class="mpv-it">a + the article</span> — <span class="mpv-en">the default: most places</span><span class="mpv-lit"><em>al cinema, al bar, al ristorante, al mare, al parco, allo stadio</em></span></div>
          <div class="mpv-row" data-place="in"><span class="mpv-it">in</span> — <span class="mpv-en">rooms, shops ending in -ia, areas, a few buildings</span><span class="mpv-lit"><em>in cucina, in bagno · in farmacia, in pizzeria · in centro, in piazza, in montagna · in banca, in ufficio, in chiesa, in palestra</em></span></div>
          <div class="mpv-row" data-place="a"><span class="mpv-it">a</span> — <span class="mpv-en">a short list to learn by heart</span><span class="mpv-lit"><em>a casa, a scuola, a letto, a teatro</em></span></div>
          <p class="prep-places-foot">Not sure? <em>a</em> + the article is the commonest. The article comes back when you say which one: <em>in banca</em>, but <em>nella banca di mio padre</em>. And it is habit: <em>a teatro</em> but <em>al cinema</em>; <em>al mare</em> is the seaside, <em>in mare</em> the water.</p>`;
  // Getting about (Dec 2026, Nassim: why in treno but a piedi?): the same split as English —
  // a vehicle is 'by' and takes in, your own feet are 'on' and take a; no article either way,
  // until it's a particular vehicle (con + the article). The chart and the topic panel show it.
  const prepTransportHTML = () => `
          <p>The same split as English: <em>by</em> train is <em>in</em>, <em>on</em> foot is <em>a</em>. No article either way.</p>
          <div class="mpv-row" data-way="in"><span class="mpv-it">in</span> — <span class="mpv-en">any vehicle, where English says ‘by’</span><span class="mpv-lit"><em>in treno, in macchina, in autobus, in aereo, in bici, in moto</em></span></div>
          <div class="mpv-row" data-way="a"><span class="mpv-it">a</span> — <span class="mpv-en">your own feet, or a horse, where English says ‘on’</span><span class="mpv-lit"><em>a piedi, a cavallo</em></span></div>
          <div class="mpv-row" data-way="con"><span class="mpv-it">con</span> + <span class="mpv-en">the article: one particular vehicle</span><span class="mpv-lit"><em>con la macchina di Marco, con il treno delle otto</em></span></div>
          <p>So <em>in</em> doesn't mean inside here: it's <em>in bici</em> and <em>in moto</em> though you sit on them.</p>
          <p>Getting on and off: <em>salgo sul treno</em> (<em>su</em> + the article), <em>scendo dal treno</em> (<em>da</em> + the article).</p>`;
  // Getting about's own lessons (Dec 2026): a horse is like your feet; one particular vehicle
  // takes con; two prepositions in one sentence each keep their own reason
  const PREP_BY = w => `a vehicle takes plain <em>in</em>, where English says 'by' — <em>${w}</em>`;
  const PREP_CON = "one particular vehicle takes <em>con</em> + the article — <em>con la macchina di Marco, con il treno delle otto</em>; any vehicle, no article: <em>in macchina, in treno</em>.";
  const PREP_ON_OFF = "getting on is <em>salire su</em> + the article — <em>sull'autobus, sul treno</em> (into a car, plain <em>in</em>: <em>salgo in macchina</em>); getting off is <em>scendere da</em> + the article — <em>scendo dal treno, dall'autobus</em>.";
  // Where things are (Dec 2026): each place word brings its own preposition — four groups.
  // Each card's Why names its word's group; the chart and the topic panel show all four.
  const PREP_POS_LINE = {
    a: w => `<em>${w}</em> takes <em>a</em>, joined to the article — like most place words: <em>vicino a, davanti a, accanto a, di fronte a, in mezzo a, intorno a, in fondo a, in cima a</em>.`,
    da: w => `<em>${w}</em> takes <em>da</em>, joined to the article — <em>lontano dal centro, fuori dal cinema</em>; most other place words take <em>a</em> (<em>vicino alla stazione</em>).`,
    di: w => `<em>${w}</em> takes <em>di</em>, joined to the article — <em>a destra della banca, a sinistra del parco</em>; most other place words take <em>a</em> (<em>vicino alla stazione</em>).`,
    none: w => `<em>${w}</em> takes the noun directly, no preposition — the group of <em>sotto, sopra, dietro, dentro</em> (<em>${w} al…</em> is heard too).`
  };
  const prepPos = (kind, word) => PREP_POS_LINE[kind](word);
  const prepPositionHTML = () => `
          <p>Each place word brings its own preposition. Four groups:</p>
          <div class="mpv-row" data-pos="a"><span class="mpv-it">a</span> — <span class="mpv-en">most of them, joined to the article</span><span class="mpv-lit"><em>vicino a, davanti a, accanto a, di fronte a · in mezzo a, intorno a, in fondo a, in cima a</em></span></div>
          <div class="mpv-row" data-pos="da"><span class="mpv-it">da</span> — <span class="mpv-en">away from, out of</span><span class="mpv-lit"><em>lontano da, fuori da</em></span></div>
          <div class="mpv-row" data-pos="di"><span class="mpv-it">di</span> — <span class="mpv-en">to the right, to the left</span><span class="mpv-lit"><em>a destra di, a sinistra di</em></span></div>
          <div class="mpv-row" data-pos="none"><span class="mpv-it">nothing</span> — <span class="mpv-en">the noun straight after</span><span class="mpv-lit"><em>sotto il tavolo, sopra il tavolo, dietro la casa, dentro la borsa</em></span></div>
          <p>Before a pronoun, those last four take <em>di</em>: <em>dietro di me, sopra di noi</em>. The others keep theirs: <em>vicino a te</em>.</p>`;
  // da + persona (Dec 2026, Nassim: too many ideas in one row): always to or at someone's place —
  // what changes is whether there's an article for da to join. The whole (Le regole, the topic's
  // panel) shows the three rows; each of its three rows opens on its own pattern.
  const PREP_PERSON = {
    nome: `<div class="mpv-row" data-who="nome"><span class="mpv-it">da</span> — <span class="mpv-en">a name or a pronoun: no article to join</span><span class="mpv-lit"><em>da Marco, da Maria · da me, da te, da lui, da lei, da noi, da voi, da loro · da chi?</em></span></div>`,
    mestiere: `<div class="mpv-row" data-who="mestiere"><span class="mpv-it">dal · dall' · dalla</span> — <span class="mpv-en">a trade or a title: it has the article, and da joins it</span><span class="mpv-lit"><em>dal medico, dal barbiere, dal fornaio · dall'avvocato · dalla signora Ferrari</em></span></div>`,
    famiglia: `<div class="mpv-row" data-who="famiglia"><span class="mpv-it">da or dal?</span> — <span class="mpv-en">family and friends: it depends</span><span class="mpv-lit"><em>da mia madre · dai miei genitori, dalla loro nonna · dal mio amico, da un amico</em></span></div>`
  };
  const prepPersonHTML = focus => ({
    nome: `
          <p>A name or a pronoun has no article, so <em>da</em> stays as it is:</p>
          <div class="mpv-row" data-who="name"><span class="mpv-it">a name</span> — <span class="mpv-en">to or at their place</span><span class="mpv-lit"><em>da Marco, da Maria, da Giovanni</em></span></div>
          <div class="mpv-row" data-who="pronoun"><span class="mpv-it">a pronoun</span> — <span class="mpv-en">my place, yours, theirs…</span><span class="mpv-lit"><em>da me, da te, da lui, da lei · da noi, da voi, da loro</em></span></div>
          <div class="mpv-row" data-who="chi"><span class="mpv-it">da chi?</span> — <span class="mpv-en">whose place?</span><span class="mpv-lit"><em>da chi vai? — da Marco</em></span></div>
          <p>A title brings the article back: <em>da Maria</em>, but <em>dalla signora Ferrari</em>.</p>`,
    mestiere: `
          <p>Someone known by their trade comes with the article — <em>il medico</em> — and <em>da</em> joins it, as English says ‘the doctor’s’:</p>
          <div class="mpv-row" data-who="il"><span class="mpv-it">dal</span> — <span class="mpv-en">da + il</span><span class="mpv-lit"><em>dal medico, dal dentista, dal barbiere, dal meccanico · dal fornaio, dal macellaio, dal tabaccaio</em></span></div>
          <div class="mpv-row" data-who="l"><span class="mpv-it">dall'</span> — <span class="mpv-en">da + l', before a vowel — a man or a woman</span><span class="mpv-lit"><em>dall'avvocato, dall'estetista</em></span></div>
          <div class="mpv-row" data-who="title"><span class="mpv-it">dalla signora…</span> — <span class="mpv-en">a title keeps its article before a name</span><span class="mpv-lit"><em>dalla signora Ferrari</em></span></div>
          <p>The shop itself takes plain <em>in</em>: <em>dal fornaio</em> or <em>in panetteria</em>, <em>dal macellaio</em> or <em>in macelleria</em>.</p>`,
    famiglia: `
          <p>Family is the one that changes. Say it without <em>da</em>: if there's an article, <em>da</em> joins it.</p>
          <div class="mpv-row" data-who="mio"><span class="mpv-it">da</span> — <span class="mpv-en">mio, tuo, suo + one family member: no article</span><span class="mpv-lit"><em>da mia madre, da mio fratello, da tua madre, da suo padre</em></span></div>
          <div class="mpv-row" data-who="art"><span class="mpv-it">dai · dalle · dalla</span> — <span class="mpv-en">the plural, loro, or no possessive: the article is back</span><span class="mpv-lit"><em>dai miei genitori, dalle mie sorelle · dalla loro nonna · dalla nonna, dallo zio</em></span></div>
          <div class="mpv-row" data-who="friend"><span class="mpv-it">dal mio amico</span> — <span class="mpv-en">friends aren't family: the article stays</span><span class="mpv-lit"><em>dal mio amico, dagli amici · but un never joins: da un amico, da un'amica</em></span></div>`
  })[focus] || `
          <p>Always to or at someone's place. What changes is whether there's an article for <em>da</em> to join:</p>
          ${PREP_PERSON.nome}
          ${PREP_PERSON.mestiere}
          ${PREP_PERSON.famiglia}
          <p>The test: say it without <em>da</em>. If an article is there — <em>il medico, i miei genitori</em> — <em>da</em> joins it.</p>`;
  // [theme, person, Italian, English, other Italian, other English, word for word (in a
  //  fusion drill: its prompt), this card's own rule]. Person: who the verb is for (an
  //  optional subject pronoun is accepted); 'cosa' or null — nothing to add
  const PREP_DATA = [
    ["citta", "io", "Vado a Roma.", "I go to Rome.", [], ["I'm going to Rome."], null, null],
    ["citta", "io", "Abito a Milano.", "I live in Milan.", ["Vivo a Milano."], [], "I live at Milan.", null],
    ["citta", "noi", "Siamo a Parigi.", "We are in Paris.", [], [], "We are at Paris.", null],
    ["citta", "io", "Arrivo a Londra.", "I arrive in London.", [], ["I'm arriving in London."], "I arrive at London.", null],
    ["citta", "io", "Sono a Firenze.", "I'm in Florence.", [], [], "I am at Florence.", null],
    ["citta", "io", "Torno a Napoli.", "I go back to Naples.", [], ["I return to Naples.", "I'm going back to Naples."], null, null],
    ["citta", "io", "Vivo a Venezia.", "I live in Venice.", ["Abito a Venezia."], [], "I live at Venice.", null],
    ["citta", "io", "Lavoro a Torino.", "I work in Turin.", [], [], "I work at Turin.", null],

    ["paesi", "io", "Vado in Italia.", "I go to Italy.", [], ["I'm going to Italy."], "I go in Italy.", null],
    ["paesi", "io", "Abito in Francia.", "I live in France.", ["Vivo in Francia."], [], null, null],
    ["paesi", "noi", "Siamo in Spagna.", "We are in Spain.", [], [], null, null],
    ["paesi", "loro", "Vanno in Germania.", "They go to Germany.", [], ["They're going to Germany."], "They go in Germany.", null],
    ["paesi", "io", "Vivo in Inghilterra.", "I live in England.", ["Abito in Inghilterra."], [], null, null],
    ["paesi", "io", "Vado in Sicilia.", "I go to Sicily.", [], ["I'm going to Sicily."], "I go in Sicily.", null],
    ["paesi", "io", "Lavoro in Lombardia.", "I work in Lombardy.", [], [], null, null],
    ["paesi", "io", "Abito negli Stati Uniti.", "I live in the United States.", ["Vivo negli Stati Uniti."], ["I live in the USA.", "I live in the US."], "I live in-the States United.", "a country that takes the article joins it — <em>gli Stati Uniti</em>, so <em>in</em> + <em>gli</em> = <em>negli</em>."],

    ["luoghi", "io", "Sono a casa.", "I'm at home.", [], [], null, prepPlace('a', 'casa')],
    ["luoghi", "io", "Vado a scuola.", "I go to school.", [], ["I'm going to school."], null, prepPlace('a', 'scuola')],
    ["luoghi", "io", "Vado a letto.", "I go to bed.", [], ["I'm going to bed."], null, prepPlace('a', 'letto')],
    ["luoghi", "io", "Sono in cucina.", "I'm in the kitchen.", [], [], "I am in kitchen.", prepPlace('room', 'cucina')],
    ["luoghi", "io", "Lavoro in ufficio.", "I work in the office.", [], ["I work at the office."], "I work in office.", prepPlace('building', 'ufficio')],
    ["luoghi", "io", "Vado in centro.", "I go into town.", [], ["I go downtown.", "I go to the centre.", "I go to the center.", "I'm going into town."], "I go in centre.", prepPlace('area', 'centro')],
    ["luoghi", "io", "Sono in banca.", "I'm at the bank.", [], ["I'm in the bank."], "I am in bank.", prepPlace('building', 'banca')],
    ["luoghi", "io", "Sono al bar.", "I'm at the bar.", [], ["I'm at the café.", "I'm at the cafe."], "I am at-the bar.", prepPlace('art', 'bar')],
    ["luoghi", "io", "Vado al cinema.", "I go to the cinema.", [], ["I'm going to the cinema.", "I go to the movies."], null, prepPlace('art', 'cinema')],
    ["luoghi", "noi", "Andiamo al ristorante.", "We go to the restaurant.", [], ["We're going to the restaurant."], null, prepPlace('art', 'ristorante')],
    // Dec 2026 (Nassim: about 20): ten more, across the three groups
    ["luoghi", "noi", "Andiamo a teatro.", "We go to the theatre.", [], ["We're going to the theatre.", "We go to the theater.", "We're going to the theater."], "We go to theatre.", prepPlace('a', 'teatro')],
    ["luoghi", "io", "Sono in bagno.", "I'm in the bathroom.", [], ["I'm in the toilet.", "I'm in the loo."], "I am in bathroom.", prepPlace('room', 'bagno')],
    ["luoghi", "io", "Vado in farmacia.", "I go to the chemist's.", [], ["I go to the pharmacy.", "I go to the chemist.", "I'm going to the chemist's.", "I'm going to the pharmacy."], "I go in pharmacy.", prepPlace('shop', 'farmacia')],
    ["luoghi", "noi", "Mangiamo in pizzeria.", "We eat at the pizzeria.", [], ["We're eating at the pizzeria.", "We eat in the pizzeria."], "We eat in pizzeria.", prepPlace('shop', 'pizzeria')],
    ["luoghi", "noi", "Siamo in piazza.", "We're in the square.", [], [], "We are in square.", prepPlace('area', 'piazza')],
    ["luoghi", "noi", "Andiamo in montagna.", "We go to the mountains.", [], ["We're going to the mountains."], "We go in mountain.", prepPlace('area', 'montagna')],
    ["luoghi", "io", "Vado in palestra.", "I go to the gym.", [], ["I'm going to the gym."], "I go in gym.", prepPlace('building', 'palestra')],
    ["luoghi", "io", "Studio in biblioteca.", "I study in the library.", [], ["I study at the library.", "I'm studying in the library."], "I study in library.", prepPlace('building', 'biblioteca')],
    ["luoghi", "noi", "Andiamo al mare.", "We go to the seaside.", [], ["We're going to the seaside.", "We go to the sea.", "We're going to the sea."], "We go to-the sea.", prepPlace('art', 'mare')],
    ["luoghi", "io", "Sono al parco.", "I'm at the park.", ["Sono nel parco."], ["I'm in the park."], "I am at-the park.", prepPlace('art', 'parco')],

    // da + persona (Dec 2026, Nassim: three patterns, 15 cards each) — a name or a pronoun: plain da
    ["da-nome", "io", "Vado da Marco.", "I go to Marco's.", [], ["I'm going to Marco's.", "I go to Marco's place.", "I go to Marco's house."], null, null],
    ["da-nome", "io", "Passo da Giovanni.", "I'm dropping by Giovanni's.", [], ["I'll drop by Giovanni's.", "I'll stop by Giovanni's.", "I'm stopping by Giovanni's.", "I'll call in at Giovanni's."], "I pass at Giovanni.", "<em>passare da</em> + a person is to drop by their place — <em>passo da Giovanni</em>, <em>passo da te</em>: <em>da</em> is at someone's, as in <em>vado da Marco</em>."],
    ["da-nome", "noi", "Ci vediamo da Maria.", "See you at Maria's.", [], ["We'll meet at Maria's.", "We meet at Maria's."], null, null],
    ["da-nome", "tu", "Dormi da Maria?", "Are you sleeping at Maria's? (tu)", [], ["Are you staying at Maria's?", "Do you sleep at Maria's?", "Are you sleeping at Maria's place?"], null, null],
    ["da-nome", "noi", "Stasera mangiamo da Marco.", "We're eating at Marco's tonight.", ["Mangiamo da Marco stasera."], ["Tonight we're eating at Marco's.", "We eat at Marco's tonight.", "This evening we're eating at Marco's."], null, null],
    ["da-nome", "cosa", "La festa è da Giovanni.", "The party is at Giovanni's.", [], ["The party's at Giovanni's.", "The party is at Giovanni's place."], "The party is at Giovanni.", null],
    ["da-nome", "loro", "Vengono da me.", "They come to my place.", [], ["They're coming to my place.", "They come to my house."], null, "with a pronoun, <em>da</em> has nothing to join: <em>da me</em>, <em>da te</em>, <em>da noi</em> — to or at my, your, our place."],
    ["da-nome", "tu", "Vieni da me?", "Are you coming to my place? (tu)", [], ["Are you coming to mine?", "Are you coming to my house?", "Do you come to my place?"], "You come at me?", "with a pronoun, <em>da</em> has nothing to join: <em>da me</em>, <em>da te</em>, <em>da lui</em> — to or at my, your, his place."],
    ["da-nome", "noi", "Andiamo da te?", "Shall we go to your place? (tu)", [], ["Shall we go to yours?", "Shall we go to your house?", "Are we going to your place?"], "We go at you?", "with a pronoun, <em>da</em> has nothing to join: <em>da me</em>, <em>da te</em>, <em>da lui</em>, <em>da lei</em> — to or at my, your, his, her place."],
    ["da-nome", "io", "Vado da lui.", "I go to his place.", [], ["I'm going to his place.", "I go to his house."], "I go at him.", "with a pronoun, <em>da</em> has nothing to join: <em>da lui</em>, <em>da lei</em>, <em>da me</em> — to or at his, her, my place."],
    ["da-nome", "io", "Resto da lei.", "I'm staying at her place.", [], ["I stay at her place.", "I'm staying at hers.", "I'm staying at her house."], "I stay at her.", "with a pronoun, <em>da</em> has nothing to join: <em>da lei</em>, <em>da lui</em>, <em>da loro</em> — at her, his, their place."],
    ["da-nome", "voi", "Venite da noi?", "Are you coming to our place? (voi)", [], ["Are you coming to ours?", "Are you coming to our house?", "Do you come to our place?"], "You come at us?", "with a pronoun, <em>da</em> has nothing to join: <em>da noi</em>, <em>da voi</em>, <em>da me</em> — to or at our, your, my place."],
    ["da-nome", "noi", "Veniamo da voi.", "We're coming to your place. (voi)", [], ["We're coming to yours.", "We come to your place.", "We're coming to your house."], "We come at you.", "with a pronoun, <em>da</em> has nothing to join: <em>da voi</em>, <em>da noi</em>, <em>da te</em> — to or at your, our place."],
    ["da-nome", "noi", "Siamo da loro.", "We're at their place.", [], ["We are at their place.", "We're at theirs.", "We're at their house."], "We are at them.", "with a pronoun, <em>da</em> has nothing to join: <em>da loro</em>, <em>da lui</em>, <em>da lei</em> — at their, his, her place."],
    ["da-nome", "tu", "Da chi vai?", "Whose place are you going to? (tu)", [], ["Whose house are you going to?", "Whose place are you going to?"], "At whom you go?", "<em>da chi?</em> asks whose place — <em>chi</em> is a pronoun, with no article, so <em>da</em> stays as it is: <em>da chi vai? — da Marco</em>."],
    // a trade or a title: the article, and da joins it
    ["da-mestiere", "io", "Sono dal medico.", "I'm at the doctor's.", [], [], null, null],
    ["da-mestiere", "io", "Vado dal medico.", "I go to the doctor's.", [], ["I'm going to the doctor's.", "I go to the doctor."], null, null],
    ["da-mestiere", "io", "Vado dal dentista.", "I go to the dentist's.", [], ["I'm going to the dentist's.", "I go to the dentist."], null, null],
    ["da-mestiere", "io", "Sono dal parrucchiere.", "I'm at the hairdresser's.", [], ["I'm at the hairdresser."], null, null],
    ["da-mestiere", "io", "Vado dal barbiere.", "I go to the barber's.", [], ["I'm going to the barber's.", "I go to the barber."], null, null],
    ["da-mestiere", "io", "Vado dall'avvocato.", "I go to the lawyer's.", [], ["I'm going to the lawyer's.", "I go to the lawyer."], null, "<em>da</em> + a person means to or at their place — and before a vowel, <em>da</em> + <em>l'</em> = <em>dall'</em>: <em>dall'avvocato</em>, <em>dall'amico</em>."],
    ["da-mestiere", "io", "Sono dall'estetista.", "I'm at the beautician's.", [], ["I'm at the beautician."], "I am at-the beautician.", "before a vowel the article is <em>l'</em>, for a woman too — <em>l'estetista</em> — and <em>da</em> + <em>l'</em> = <em>dall'</em>: <em>dall'estetista, dall'avvocato</em>."],
    ["da-mestiere", "io", "Vado dalla signora Ferrari.", "I go to Mrs Ferrari's.", [], ["I'm going to Mrs Ferrari's.", "I go to Mrs Ferrari's place.", "I go to Mrs Ferrari's house."], "I go at-the lady Ferrari.", "a title takes the article, even before a name — <em>la signora Ferrari</em>, so <em>dalla signora Ferrari</em>; a name on its own takes none: <em>da Maria</em>."],
    ["da-mestiere", "io", "Porto la macchina dal meccanico.", "I take the car to the mechanic's.", [], ["I take my car to the mechanic's.", "I'm taking the car to the mechanic's.", "I take the car to the mechanic."], "I bring the car at-the mechanic.", null],
    ["da-mestiere", "io", "Porto le scarpe dal calzolaio.", "I take my shoes to the cobbler's.", [], ["I take the shoes to the cobbler's.", "I'm taking my shoes to the cobbler's.", "I take my shoes to the shoemaker's.", "I take my shoes to the cobbler."], "I bring the shoes at-the cobbler.", null],
    ["da-mestiere", "io", "Compro il pane dal fornaio.", "I buy bread at the baker's.", ["Compro il pane dal panettiere."], ["I buy the bread at the baker's.", "I buy bread at the baker."], "I buy the bread from-the baker.", "a shop can go by the person who runs it, with <em>da</em> + the article — <em>dal fornaio, dal macellaio</em>: the baker's, the butcher's, as English says; the shop itself takes plain <em>in</em>: <em>in panetteria, in macelleria</em>."],
    ["da-mestiere", "io", "Vado dal macellaio.", "I go to the butcher's.", [], ["I'm going to the butcher's.", "I go to the butcher."], null, "a shop can go by the person who runs it, with <em>da</em> + the article — <em>dal macellaio, dal fornaio</em>: the butcher's, the baker's, as English says; the shop itself takes plain <em>in</em>: <em>in macelleria, in panetteria</em>."],
    ["da-mestiere", "io", "Compro la frutta dal fruttivendolo.", "I buy fruit at the greengrocer's.", [], ["I buy the fruit at the greengrocer's.", "I buy fruit at the greengrocer."], "I buy the fruit from-the greengrocer.", "a shop can go by the person who runs it, with <em>da</em> + the article — <em>dal fruttivendolo, dal fornaio, dal macellaio</em>: the greengrocer's, the baker's, the butcher's, as English says."],
    ["da-mestiere", "io", "Compro il giornale dal giornalaio.", "I buy the paper at the newsagent's.", [], ["I buy the newspaper at the newsagent's.", "I buy the paper at the newsagent."], "I buy the newspaper from-the newsagent.", "a shop can go by the person who runs it, with <em>da</em> + the article — <em>dal giornalaio, dal fornaio</em>: the newsagent's, the baker's, as English says."],
    ["da-mestiere", "io", "Compro i biglietti dal tabaccaio.", "I buy tickets at the tobacconist's.", [], ["I buy the tickets at the tobacconist's.", "I buy tickets at the tobacconist."], "I buy the tickets from-the tobacconist.", "a shop can go by the person who runs it, with <em>da</em> + the article — <em>dal tabaccaio</em>, the tobacconist's, where Italians buy bus tickets and stamps too; the shop itself takes plain <em>in</em>: <em>in tabaccheria</em>."],
    // family and friends: mio + one family member has no article; plurals, loro, friends have one
    ["da-famiglia", "io", "Mangio da mia madre.", "I eat at my mother's.", [], ["I eat at my mum's.", "I eat at my mom's.", "I'm eating at my mother's."], "I eat at my mother.", "<em>mia</em> + one family member takes no article, so <em>da</em> has nothing to join — <em>da mia madre, da mio zio</em>; in the plural the article is back, and <em>da</em> joins it: <em>dai miei genitori</em>."],
    ["da-famiglia", "io", "Vado da mio fratello.", "I go to my brother's.", [], ["I'm going to my brother's.", "I go to my brother's place.", "I go to my brother's house."], "I go at my brother.", "<em>mio</em> + one family member takes no article, so <em>da</em> has nothing to join — <em>da mio fratello, da mia madre</em>; in the plural the article is back: <em>dai miei fratelli</em>."],
    ["da-famiglia", "io", "Dormo da mia sorella.", "I sleep at my sister's.", [], ["I'm sleeping at my sister's.", "I'm staying at my sister's.", "I sleep at my sister's place."], "I sleep at my sister.", "<em>mia</em> + one family member takes no article, so <em>da</em> has nothing to join — <em>da mia sorella, da mio fratello</em>; in the plural the article is back: <em>dalle mie sorelle</em>."],
    ["da-famiglia", "noi", "Passiamo da tua madre?", "Shall we drop by your mother's? (tu)", [], ["Shall we drop by your mum's?", "Shall we stop by your mother's?", "Shall we call in at your mother's?", "Are we dropping by your mother's?"], "We pass at your mother?", "<em>tua</em> + one family member takes no article, as <em>mia</em> does — so plain <em>da</em>: <em>da tua madre, da tuo padre</em>."],
    ["da-famiglia", "noi", "Andiamo da suo padre.", "We're going to her father's.", [], ["We're going to his father's.", "We go to her father's.", "We go to his father's.", "We're going to her dad's.", "We're going to his dad's."], "We go at her father.", "<em>suo</em> + one family member takes no article, as <em>mio</em> does — so plain <em>da</em>: <em>da suo padre, da sua madre</em>."],
    ["da-famiglia", "io", "Vado dallo zio.", "I go to my uncle's.", ["Vado da mio zio."], ["I go to the uncle's.", "I'm going to my uncle's."], null, null],
    ["da-famiglia", "noi", "Mangiamo dalla nonna.", "We eat at grandma's.", [], ["We eat at the grandmother's.", "We eat at our grandmother's.", "We're eating at grandma's."], null, null],
    ["da-famiglia", "noi", "Siamo dai nonni.", "We are at our grandparents'.", [], ["We are at the grandparents'."], null, null],
    ["da-famiglia", "io", "Torno dai miei genitori.", "I go back to my parents'.", [], ["I'm going back to my parents'.", "I go back to my parents' place.", "I return to my parents'."], "I return at-the my parents.", "family in the plural keeps its article, and <em>da</em> joins it — <em>dai miei genitori, dalle mie sorelle</em>; one family member takes none: <em>da mia madre</em>."],
    ["da-famiglia", "io", "Vado dalle mie sorelle.", "I go to my sisters'.", [], ["I'm going to my sisters'.", "I go to my sisters' place."], "I go at-the my sisters.", "family in the plural keeps its article, and <em>da</em> joins it — <em>le mie sorelle</em>, so <em>dalle mie sorelle</em>; one sister takes none: <em>da mia sorella</em>."],
    ["da-famiglia", "loro", "Dormono dalla loro nonna.", "They sleep at their grandmother's.", [], ["They're sleeping at their grandmother's.", "They sleep at their grandma's.", "They're staying at their grandmother's."], "They sleep at-the their grandmother.", "<em>loro</em> always keeps its article, even before one family member — <em>la loro nonna</em>, so <em>dalla loro nonna</em>; with <em>mia, tua, sua</em> it goes: <em>da mia nonna</em>."],
    ["da-famiglia", "io", "Vado dagli amici.", "I go to my friends'.", ["Vado dai miei amici."], ["I'm going to my friends'.", "I go to my friends' place.", "I go to the friends'."], "I go at-the friends.", "<em>da</em> joins the article — <em>gli amici</em>, so <em>da</em> + <em>gli</em> = <em>dagli</em>: <em>dagli amici</em>, at or to my friends'."],
    ["da-famiglia", "io", "Mangio dal mio amico.", "I eat at my friend's (m.).", [], ["I'm eating at my friend's.", "I eat at my friend's place."], "I eat at-the my friend.", "only family drops the article after <em>mio</em> — a friend isn't family: <em>il mio amico</em>, so <em>dal mio amico</em>; but <em>da mio fratello</em>."],
    ["da-famiglia", "io", "Vado da un amico.", "I go to a friend's (m.).", [], ["I'm going to a friend's.", "I go to a friend's place.", "I go to a friend's house."], "I go at a friend.", "<em>un</em> and <em>una</em> never join a preposition — <em>da un amico, da un'amica</em>; only <em>il, lo, la, i, gli, le</em> do: <em>dall'amico, dagli amici</em>."],
    ["da-famiglia", "io", "Dormo da un'amica.", "I sleep at a friend's (f.).", ["Dormo da una amica."], ["I'm sleeping at a friend's."], null, "<em>un</em> and <em>una</em> never join a preposition — <em>da un'amica, da un amico</em>; only <em>il, lo, la, i, gli, le</em> do: <em>dall'amica, dalle amiche</em>."],

    ["mezzi", "io", "Vado in treno.", "I go by train.", [], ["I'm going by train."], "I go in train.", null],
    ["mezzi", "io", "Viaggio in aereo.", "I travel by plane.", [], ["I'm travelling by plane.", "I fly."], "I travel in plane.", null],
    ["mezzi", "io", "Vengo in macchina.", "I come by car.", [], ["I'm coming by car."], "I come in car.", null],
    ["mezzi", "io", "Vado a piedi.", "I go on foot.", [], ["I walk.", "I'm going on foot."], "I go at feet.", "on foot is <em>a piedi</em>: your own feet take <em>a</em>, as English says 'on' (<em>a cavallo</em>, on horseback, too); a vehicle takes <em>in</em>, as English says 'by' — <em>in treno, in macchina</em>."],
    ["mezzi", "io", "Vado in bicicletta.", "I go by bike.", [], ["I go by bicycle.", "I cycle."], "I go in bicycle.", null],
    ["mezzi", "io", "Arrivo in autobus.", "I arrive by bus.", [], ["I'm arriving by bus."], "I arrive in bus.", null],
    // Dec 2026 (Nassim: about 20): more vehicles, a horse, con for one particular vehicle,
    // getting on and off, and a place and a vehicle in one sentence
    ["mezzi", "io", "Vado in metro.", "I go by metro.", [], ["I go by underground.", "I go by tube.", "I go by subway.", "I'm going by metro."], "I go in metro.", null],
    ["mezzi", "io", "Vado in moto.", "I go by motorbike.", [], ["I go by motorcycle.", "I'm going by motorbike."], "I go in motorbike.", null],
    ["mezzi", "io", "Vengo in taxi.", "I come by taxi.", [], ["I'm coming by taxi.", "I come by cab."], "I come in taxi.", null],
    ["mezzi", "noi", "Viaggiamo in nave.", "We travel by ship.", [], ["We travel by boat.", "We're travelling by ship.", "We're traveling by ship."], "We travel in ship.", null],
    ["mezzi", "noi", "Andiamo in barca.", "We go by boat.", [], ["We're going by boat."], "We go in boat.", null],
    ["mezzi", "io", "Sono in macchina.", "I'm in the car.", [], ["I'm driving."], "I am in car.", "travelling in a vehicle is plain <em>in</em>, no article — <em>sono in macchina, sono in treno</em>; the article is for one particular car: <em>le chiavi sono nella macchina di Marco</em>."],
    ["mezzi", "io", "Vado a cavallo.", "I go on horseback.", [], ["I go horse riding.", "I go riding.", "I ride a horse.", "I'm going on horseback."], "I go at horse.", "on horseback is <em>a cavallo</em>: like <em>a piedi</em>, it takes <em>a</em>, as English says 'on'; a vehicle takes <em>in</em>, as English says 'by' — <em>in treno, in macchina</em>."],
    ["mezzi", "io", "Vado con la macchina di Marco.", "I go in Marco's car.", [], ["I'm going in Marco's car."], "I go with the car of Marco.", PREP_CON],
    ["mezzi", "io", "Parto con il treno delle otto.", "I leave on the eight o'clock train.", ["Parto col treno delle otto."], ["I'm leaving on the eight o'clock train.", "I leave on the 8 o'clock train.", "I take the eight o'clock train."], "I leave with the train of-the eight.", PREP_CON],
    ["mezzi", "io", "Salgo sull'autobus.", "I get on the bus.", ["Salgo in autobus."], ["I'm getting on the bus."], "I climb on-the bus.", PREP_ON_OFF],
    ["mezzi", "io", "Scendo dal treno.", "I get off the train.", [], ["I'm getting off the train."], "I go-down from-the train.", PREP_ON_OFF],
    ["mezzi", "io", "Vado al lavoro in macchina.", "I go to work by car.", ["Vado a lavorare in macchina."], ["I drive to work.", "I'm going to work by car."], "I go to-the work in car.", `two prepositions here: work is <em>al lavoro</em>, <em>a</em> + the article; and ${PREP_BY('in macchina')}.`],
    ["mezzi", "noi", "Andiamo a Roma in treno.", "We go to Rome by train.", [], ["We're going to Rome by train.", "We take the train to Rome."], "We go at Rome in train.", `two prepositions here: cities take <em>a</em> — <em>a Roma</em>; and ${PREP_BY('in treno')}.`],
    ["mezzi", "io", "Torno a casa a piedi.", "I walk home.", ["Vado a casa a piedi."], ["I go home on foot.", "I'm walking home.", "I come home on foot."], "I return at home at feet.", "two <em>a</em>'s: home takes plain <em>a</em> — <em>a casa</em>; and on foot is <em>a piedi</em>, as English says 'on'. A vehicle would take <em>in</em>: <em>torno a casa in macchina</em>."],
    ["mezzi", "loro", "Vanno a scuola in autobus.", "They go to school by bus.", [], ["They're going to school by bus.", "They take the bus to school."], "They go at school in bus.", `two prepositions here: school takes plain <em>a</em> — <em>a scuola</em>; and ${PREP_BY('in autobus')}.`],

    ["posizione", "cosa", "La banca è vicino alla stazione.", "The bank is near the station.", [], [], "The bank is near to-the station.", prepPos('a', 'vicino')],
    ["posizione", "io", "Abito lontano dal centro.", "I live far from the centre.", ["Vivo lontano dal centro."], ["I live far from the center.", "I live far from the town centre."], "I live far from-the centre.", prepPos('da', 'lontano')],
    ["posizione", "cosa", "Il bar è davanti alla chiesa.", "The bar is in front of the church.", [], ["The café is in front of the church.", "The cafe is in front of the church."], "The bar is in-front to-the church.", prepPos('a', 'davanti')],
    ["posizione", "cosa", "La farmacia è accanto al supermercato.", "The chemist's is next to the supermarket.", [], ["The pharmacy is next to the supermarket.", "The chemist is next to the supermarket."], "The pharmacy is beside to-the supermarket.", prepPos('a', 'accanto')],
    ["posizione", "cosa", "Il gatto è sotto il tavolo.", "The cat is under the table.", [], [], null, "<em>sotto</em> takes the noun directly — <em>sotto il tavolo</em>, with no <em>a</em> or <em>di</em>."],
    ["posizione", "cosa", "La macchina è dietro la casa.", "The car is behind the house.", ["La macchina è dietro alla casa."], [], null, "<em>dietro</em> takes the noun directly — <em>dietro la casa</em> (<em>dietro alla casa</em> is heard too)."],
    ["posizione", "cosa", "Il parco è di fronte alla scuola.", "The park is opposite the school.", [], ["The park is across from the school.", "The park is in front of the school."], "The park is of front to-the school.", prepPos('a', 'di fronte')],
    // Dec 2026 (Nassim: about 20): the rest of the a group, da, di, the noun directly, and pronouns
    ["posizione", "cosa", "Il cane dorme davanti alla porta.", "The dog sleeps in front of the door.", [], ["The dog is sleeping in front of the door."], "The dog sleeps in-front to-the door.", prepPos('a', 'davanti')],
    ["posizione", "cosa", "Il tavolo è in mezzo alla stanza.", "The table is in the middle of the room.", [], [], "The table is in middle to-the room.", prepPos('a', 'in mezzo')],
    ["posizione", "noi", "Camminiamo intorno al lago.", "We walk around the lake.", ["Camminiamo attorno al lago."], ["We walk round the lake.", "We're walking around the lake."], "We walk around to-the lake.", prepPos('a', 'intorno')],
    ["posizione", "cosa", "Il bagno è in fondo al corridoio.", "The bathroom is at the end of the corridor.", [], ["The bathroom is at the end of the hall.", "The toilet is at the end of the corridor."], "The bathroom is in bottom to-the corridor.", prepPos('a', 'in fondo')],
    ["posizione", "cosa", "La casa è in cima alla collina.", "The house is at the top of the hill.", [], ["The house is on top of the hill."], "The house is in top to-the hill.", prepPos('a', 'in cima')],
    ["posizione", "io", "Abito vicino a te.", "I live near you. (tu)", ["Vivo vicino a te."], ["I live near you.", "I live close to you."], "I live near to you.", "with a pronoun, <em>vicino a</em> keeps its <em>a</em>, with no article to join — <em>vicino a te</em>, <em>accanto a me</em>, <em>davanti a noi</em>."],
    ["posizione", "io", "Aspetto fuori dal cinema.", "I'm waiting outside the cinema.", ["Aspetto fuori del cinema."], ["I wait outside the cinema."], "I wait outside from-the cinema.", prepPos('da', 'fuori')],
    ["posizione", "cosa", "La posta è a destra della banca.", "The post office is to the right of the bank.", [], ["The post office is on the right of the bank."], "The post is at right of-the bank.", prepPos('di', 'a destra')],
    ["posizione", "cosa", "La scuola è a sinistra del parco.", "The school is to the left of the park.", [], ["The school is on the left of the park."], "The school is at left of-the park.", prepPos('di', 'a sinistra')],
    ["posizione", "cosa", "La lampada è sopra il tavolo.", "The lamp is above the table.", ["La lampada è sopra al tavolo."], ["The lamp is over the table."], null, prepPos('none', 'sopra')],
    ["posizione", "cose", "Le chiavi sono dentro la borsa.", "The keys are inside the bag.", ["Le chiavi sono dentro alla borsa.", "Le chiavi sono nella borsa."], ["The keys are in the bag."], null, prepPos('none', 'dentro')],
    ["posizione", "loro", "Abitano sopra di noi.", "They live above us.", ["Vivono sopra di noi."], ["They live upstairs from us."], "They live above of us.", "before a pronoun, <em>sopra</em> takes <em>di</em> — <em>sopra di noi</em>, <em>sopra di me</em> — though before a noun it takes none: <em>sopra il negozio</em>. <em>Sotto, dietro</em> and <em>dentro</em> do the same."],
    ["posizione", "cosa", "Marco è dietro di me.", "Marco is behind me.", [], [], "Marco is behind of me.", "before a pronoun, <em>dietro</em> takes <em>di</em> — <em>dietro di me</em>, <em>dietro di te</em> — though before a noun it takes none: <em>dietro la casa</em>. <em>Sopra, sotto</em> and <em>dentro</em> do the same."],

    ["possesso", null, "il libro di Marco", "Marco's book", [], ["the book of Marco"], "the book of Marco", null],
    ["possesso", null, "la casa di Maria", "Maria's house", [], ["the house of Maria"], "the house of Maria", null],
    ["possesso", null, "l'amico di mio fratello", "my brother's friend (m.)", [], ["the friend of my brother"], "the friend of my brother", null],
    ["possesso", null, "la macchina del medico", "the doctor's car", [], ["the car of the doctor"], "the car of-the doctor", null],
    ["possesso", null, "il nome del cane", "the dog's name", [], ["the name of the dog"], "the name of-the dog", null],
    ["possesso", null, "la stanza dei bambini", "the children's room", [], ["the kids' room", "the room of the children"], "the room of-the children", null],
    ["possesso", null, "il giardino della nonna", "grandma's garden", [], ["the grandmother's garden"], "the garden of-the grandmother", null],

    ["origine", "io", "Sono di Roma.", "I'm from Rome.", [], [], "I am of Rome.", null],
    ["origine", "tu", "Di dove sei?", "Where are you from? (tu)", [], [], "Of where are you?", null],
    ["origine", "io", "Sono di Milano.", "I'm from Milan.", [], [], "I am of Milan.", null],
    ["origine", "io", "Vengo da Napoli.", "I come from Naples.", [], ["I'm coming from Naples."], null, null],
    ["origine", null, "il treno da Milano", "the train from Milan", [], [], null, "a journey's starting point is <em>da</em>: <em>il treno da Milano</em>."],
    ["origine", "io", "Torno dal lavoro.", "I'm coming back from work.", [], ["I come back from work.", "I return from work.", "I get back from work."], "I return from-the work.", null],

    ["materia", null, "una casa di pietra", "a stone house", [], ["a house of stone", "a house made of stone"], "a house of stone", null],
    ["materia", null, "una borsa di carta", "a paper bag", [], ["a bag of paper", "a bag made of paper"], "a bag of paper", null],
    ["materia", null, "una tazza di caffè", "a cup of coffee", [], [], null, null],
    ["materia", null, "un bicchiere di vino", "a glass of wine", [], [], null, null],
    ["materia", null, "una bottiglia d'acqua", "a bottle of water", ["una bottiglia di acqua"], [], null, null],
    ["materia", null, "un piatto di pasta", "a plate of pasta", [], ["a dish of pasta"], null, null],

    ["partitivo", "io", "Compro del pane.", "I buy some bread.", [], ["I'm buying some bread."], "I buy of-the bread.", null],
    ["partitivo", "io", "Bevo dell'acqua.", "I drink some water.", [], ["I'm drinking some water."], "I drink of-the water.", null],
    ["partitivo", "io", "Ho dei libri.", "I have some books.", [], [], "I have of-the books.", null],
    ["partitivo", "io", "Mangio delle mele.", "I eat some apples.", [], ["I'm eating some apples."], "I eat of-the apples.", null],
    ["partitivo", "io", "Vedo degli amici.", "I see some friends.", [], ["I'm seeing some friends."], "I see of-the friends.", null],
    ["partitivo", "io", "Prendo dello zucchero.", "I take some sugar.", [], ["I'm taking some sugar.", "I have some sugar."], "I take of-the sugar.", null],

    ["da-scopo", null, "qualcosa da bere", "something to drink", [], [], null, null],
    ["da-scopo", null, "qualcosa da mangiare", "something to eat", [], [], null, null],
    ["da-scopo", null, "una camera da letto", "a bedroom", [], [], null, null],
    ["da-scopo", null, "un libro da leggere", "a book to read", [], [], null, null],
    ["da-scopo", "io", "Non ho niente da fare.", "I have nothing to do.", [], ["I don't have anything to do."], "I not have nothing from to-do.", "<em>da</em> + a verb says what something is for — <em>niente da fare</em>. (Italian doubles the negative: <em>non … niente</em>.)"],

    ["momenti", null, "a Natale", "at Christmas", [], [], null, null],
    ["momenti", null, "a Pasqua", "at Easter", [], [], null, null],
    ["momenti", null, "a mezzogiorno", "at noon", [], ["at midday"], null, null],
    ["momenti", null, "a mezzanotte", "at midnight", [], [], null, null],
    ["momenti", null, "alle tre", "at three o'clock", ["alle 3"], ["at three", "at 3"], "at-the three", "clock times take <em>a</em> + the article (<em>le ore</em>, the hours): <em>alle tre</em>."],
    ["momenti", null, "alle otto", "at eight o'clock", ["alle 8"], ["at eight", "at 8"], "at-the eight", null],
    ["momenti", null, "all'una", "at one o'clock", [], ["at one", "at 1"], "at-the one", "one o'clock is singular — <em>l'una</em> — so <em>all'una</em>; the other hours are plural: <em>alle due</em>."],
    ["momenti", null, "A domani!", "See you tomorrow!", [], ["Until tomorrow!"], "To tomorrow!", null],

    ["periodi", null, "d'estate", "in summer", ["in estate"], ["in the summer"], "of summer", null],
    ["periodi", null, "d'inverno", "in winter", ["in inverno"], ["in the winter"], "of winter", null],
    ["periodi", null, "in primavera", "in spring", ["di primavera"], ["in the spring"], null, null],
    ["periodi", null, "in autunno", "in autumn", ["d'autunno"], ["in the autumn", "in fall"], null, null],
    ["periodi", null, "di mattina", "in the morning", ["la mattina"], [], "of morning", null],
    ["periodi", null, "di notte", "at night", ["la notte"], ["in the night"], "of night", null],
    ["periodi", null, "a gennaio", "in January", ["in gennaio"], [], "at January", null],
    ["periodi", null, "la domenica", "on Sundays", [], ["on Sunday", "every Sunday"], "the Sunday", "days take no preposition: <em>la domenica</em> is on Sundays, <em>domenica</em> on (this) Sunday."],

    ["da-tempo", "io", "Abito qui da tre anni.", "I have lived here for three years.", ["Vivo qui da tre anni."], ["I have been living here for three years."], "I live here from three years.", null],
    ["da-tempo", "io", "Studio l'italiano da un anno.", "I have studied Italian for a year.", ["Studio italiano da un anno."], ["I have been studying Italian for a year."], "I study the Italian from a year.", null],
    ["da-tempo", "io", "Ti aspetto da un'ora.", "I have been waiting for you for an hour. (tu)", [], [], "You I wait from an hour.", null],
    ["da-tempo", "io", "Lavoro qui da maggio.", "I have worked here since May.", [], ["I have been working here since May."], "I work here from May.", null],
    ["da-tempo", "io", "La conosco da molto tempo.", "I have known her for a long time.", [], [], "Her I know from much time.", null],
    ["da-tempo", "io", "Non ti vedo da un mese.", "I haven't seen you for a month. (tu)", [], ["I haven't seen you in a month."], "Not you I see from a month.", null],

    ["tra-tempo", null, "tra due ore", "in two hours", ["fra due ore"], ["in two hours' time"], "between two hours", null],
    ["tra-tempo", null, "fra una settimana", "in a week", ["tra una settimana"], ["in a week's time", "in one week"], "between a week", null],
    ["tra-tempo", null, "tra poco", "soon", ["fra poco"], ["in a little while", "shortly", "in a bit"], "between little", null],
    ["tra-tempo", "io", "Arrivo tra cinque minuti.", "I arrive in five minutes.", ["Arrivo fra cinque minuti."], ["I'll arrive in five minutes.", "I'm arriving in five minutes.", "I'll be there in five minutes."], "I arrive between five minutes.", null],
    ["tra-tempo", "io", "Parto fra un mese.", "I leave in a month.", ["Parto tra un mese."], ["I'm leaving in a month.", "I'll leave in a month.", "I leave in a month's time."], "I leave between a month.", null],

    ["verbi-a", "io", "Penso a te.", "I think about you. (tu)", [], ["I'm thinking about you.", "I think of you.", "I'm thinking of you."], "I think to you.", "<em>pensare a</em>: to think about — <em>penso a te</em>. (<em>Pensare di</em> + a verb is to think of doing: <em>penso di partire</em>.)"],
    ["verbi-a", "io", "Penso a Maria.", "I think about Maria.", [], ["I'm thinking about Maria.", "I think of Maria."], "I think to Maria.", null],
    ["verbi-a", "loro", "Giocano a calcio.", "They play football.", [], ["They're playing football.", "They play soccer."], "They play at football.", "<em>giocare a</em>: games and sports take <em>a</em> — <em>giocano a calcio</em>, <em>gioco a tennis</em>. (An instrument is <em>suonare</em>, with no preposition.)"],
    ["verbi-a", "io", "Gioco a tennis.", "I play tennis.", [], ["I'm playing tennis."], "I play at tennis.", null],
    ["verbi-a", "io", "Chiedo a Marco.", "I ask Marco.", [], ["I'm asking Marco."], "I ask to Marco.", "<em>chiedere a</em>: in Italian you ask <em>to</em> someone — <em>chiedo a Marco</em>."],
    ["verbi-a", "io", "Rispondo a Maria.", "I answer Maria.", [], ["I reply to Maria.", "I'm answering Maria."], "I answer to Maria.", null],
    ["verbi-a", "io", "Scrivo a mia madre.", "I write to my mother.", [], ["I'm writing to my mother.", "I write to my mum."], null, null],

    ["verbi-di", "io", "Parlo di Maria.", "I talk about Maria.", [], ["I'm talking about Maria.", "I speak about Maria."], "I speak of Maria.", "<em>parlare di</em>: to talk about (<em>parlare con</em>: to talk with someone)."],
    ["verbi-di", "noi", "Parliamo di calcio.", "We talk about football.", [], ["We're talking about football.", "We talk about soccer."], "We speak of football.", null],
    ["verbi-di", "io", "Ho bisogno di un caffè.", "I need a coffee.", [], [], "I have need of a coffee.", "<em>avere bisogno di</em>: to need — word for word, to have need of."],
    ["verbi-di", "io", "Ho bisogno di soldi.", "I need money.", [], [], "I have need of money.", null],
    ["verbi-di", "io", "Sono innamorato di te.", "I'm in love with you. (tu)", ["Sono innamorata di te."], [], "I am in love of you.", "<em>innamorato di</em>: in love with — Italian says in love <em>of</em>."],
    ["verbi-di", "io", "Ho paura dei cani.", "I'm afraid of dogs.", [], ["I'm scared of dogs."], "I have fear of-the dogs.", "<em>avere paura di</em>: to be afraid of — and <em>di</em> + <em>i cani</em> = <em>dei cani</em>."],
    ["verbi-di", "io", "Mi ricordo di te.", "I remember you. (tu)", [], [], "Myself I remember of you.", "<em>ricordarsi di</em>: to remember — word for word, to remind yourself of."],

    ["verbi-inf", "io", "Comincio a leggere.", "I start to read.", ["Inizio a leggere."], ["I start reading.", "I begin to read.", "I begin reading.", "I'm starting to read."], null, null],
    ["verbi-inf", "io", "Finisco di leggere.", "I finish reading.", [], [], "I finish of to-read.", "<em>finire di</em>: finishing takes <em>di</em> — <em>finisco di leggere</em> (starting takes <em>a</em>: <em>comincio a leggere</em>)."],
    ["verbi-inf", "io", "Provo a parlare italiano.", "I try to speak Italian.", ["Provo a parlare l'italiano."], ["I try speaking Italian.", "I'm trying to speak Italian."], null, null],
    ["verbi-inf", "io", "Riesco a capire.", "I manage to understand.", [], ["I can understand.", "I succeed in understanding."], null, "<em>riuscire a</em>: to manage to — always <em>a</em>."],
    ["verbi-inf", "io", "Decido di partire.", "I decide to leave.", [], [], "I decide of to-leave.", "<em>decidere di</em>: deciding takes <em>di</em>."],
    ["verbi-inf", "io", "Dimentico di chiamare.", "I forget to call.", ["Mi dimentico di chiamare."], [], "I forget of to-call.", null],
    ["verbi-inf", "io", "Imparo a cucinare.", "I learn to cook.", [], ["I'm learning to cook.", "I learn how to cook."], null, null],
    ["verbi-inf", "io", "Ho paura di guidare.", "I'm afraid to drive.", [], ["I'm afraid of driving."], "I have fear of to-drive.", null],

    ["senza", "io", "Aspetto l'autobus.", "I wait for the bus.", [], ["I'm waiting for the bus."], "I wait the bus.", null],
    ["senza", "io", "Cerco le chiavi.", "I'm looking for the keys.", [], ["I look for the keys.", "I'm looking for my keys."], "I search the keys.", null],
    ["senza", "io", "Ascolto la musica.", "I listen to music.", [], ["I'm listening to music.", "I listen to the music."], "I listen the music.", null],
    ["senza", "io", "Guardo il mare.", "I look at the sea.", [], ["I'm looking at the sea."], "I look the sea.", null],
    ["senza", "io", "Pago il caffè.", "I pay for the coffee.", [], ["I'm paying for the coffee."], "I pay the coffee.", null],
    ["senza", "io", "Chiedo il conto.", "I ask for the bill.", [], ["I ask for the check.", "I'm asking for the bill."], "I ask the bill.", null],

    ["con", "io", "Vengo con te.", "I'm coming with you. (tu)", [], ["I come with you."], null, null],
    ["con", "io", "Parlo con mia sorella.", "I talk with my sister.", [], ["I talk to my sister.", "I'm talking with my sister.", "I'm talking to my sister."], null, null],
    ["con", "io", "Esco con gli amici.", "I go out with friends.", ["Esco con i miei amici."], ["I go out with my friends.", "I'm going out with friends."], "I go-out with the friends.", null],
    ["con", null, "un tè con il limone", "a tea with lemon", ["un tè col limone"], ["tea with lemon"], "a tea with the lemon", null],
    ["con", null, "una ragazza con i capelli lunghi", "a girl with long hair", ["una ragazza coi capelli lunghi"], [], "a girl with the hairs long", null],

    ["per", null, "un regalo per te", "a present for you (tu)", [], ["a gift for you"], null, null],
    ["per", "io", "Parto per Roma.", "I leave for Rome.", [], ["I'm leaving for Rome."], null, null],
    ["per", "io", "Passo per Milano.", "I go through Milan.", [], ["I pass through Milan.", "I'm going through Milan."], "I pass for Milan.", "<em>per</em> also means through: <em>passo per Milano</em>."],
    ["per", "io", "Studio per imparare.", "I study to learn.", [], ["I study in order to learn."], "I study for to-learn.", "<em>per</em> + a verb: in order to — <em>studio per imparare</em>."],
    ["per", null, "Grazie per il caffè!", "Thanks for the coffee!", ["Grazie del caffè!"], ["Thank you for the coffee!"], null, null],
    ["per", null, "per sempre", "forever", [], ["for ever", "for always"], "for always", null],

    ["tra", null, "tra casa e lavoro", "between home and work", ["fra casa e lavoro"], [], null, null],
    ["tra", null, "fra amici", "among friends", ["tra amici"], ["between friends"], null, null],
    ["tra", null, "tra noi", "between us", ["fra noi", "tra di noi"], ["among us"], null, null],
    ["tra", "cosa", "La casa è tra il bosco e il lago.", "The house is between the wood and the lake.", ["La casa è fra il bosco e il lago."], ["The house is between the woods and the lake."], null, null]
  ];
  // → data.js: PREP_FUSION
  const PREP_THEME_OF = Object.fromEntries(PREP_THEME_DEFS.map(d => [d[0], d]));
  // After answering: the pieces (di + il libro → del libro), then the sentence word for word
  const prepGloss = (pieces, fused, literal) => `<span class="literal-label">In una parola</span> <em>${pieces.replace(' + ', ' <span class="mech-plus">+</span> ')} → ${fused}</em>`
    + `<span class="literal-label literal-gap">Word for word</span> <em>${literal}</em>`;
  const PREP_FUSION_ITEMS = PREP_FUSION.flatMap(([level, person, sg, pl]) => {
    const [, group, , , rule] = PREP_THEME_OF[level];
    const pair = sentenceKey(sg[0]);
    return [[sg, person, 'sg'], [pl, person === 'cosa' ? 'cose' : person, 'pl']].map(([[it, en, enAlts, pieces, fused, literal], who, number]) => {   // È nel cassetto, Sono nei cassetti
      const key = sentenceKey(it);
      return { noun: key, display: it, it, en, level, group, type: 'prep', person: who, natural: null, literal, pair, number,
               mech: true, mechPrompt: pieces, fused, rule, ownRule: null, note: prepGloss(pieces, fused, literal),
               phrase: { key, it, en, itAlts: sentenceAccepted(who, it, []).filter(s => s !== it), enAlts, reg: 'neutral' } };
    });
  });
  const PREP_ITEMS = [...PREP_FUSION_ITEMS, ...PREP_DATA.map(([level, person, it, en, alts, enAlts, extra, why]) => {
    const [, group, , , rule, mech] = PREP_THEME_OF[level];
    const key = sentenceKey(it);
    const itAll = sentenceAccepted(person, it, alts).filter(s => s !== it);
    const note = mech ? `<span class="literal-label">In una parola</span> <em>${extra.replace(' + ', ' <span class="mech-plus">+</span> ')} → ${it}</em>`
      : extra ? `<span class="literal-label">Word for word</span> <em>${extra}</em>` : null;
    return { noun: key, display: it, it, en, level, group, type: 'prep', person, natural: null, literal: mech ? null : extra,
             mech: !!mech, mechPrompt: mech ? extra : null, rule: why || rule, ownRule: why || null, note,
             phrase: { key, it, en, itAlts: itAll, enAlts: enAlts.filter(x => x !== en), reg: 'neutral' } };
  })];
  // A row inside another (da + persona's three, Dec 2026) carries `sub`, the topic it sits in; that
  // topic holds every card of its rows, so ＋ Add all, the hand and the panel treat it as one
  const PREP_SUB_OF = Object.fromEntries(PREP_THEME_DEFS.filter(d => d[6]).map(d => [d[0], d[6]]));
  const PREP_INTROS = { luoghi: prepPlacesHTML, mezzi: prepTransportHTML, posizione: prepPositionHTML, 'da-persona': prepPersonHTML, 'da-nome': () => prepPersonHTML('nome'), 'da-mestiere': () => prepPersonHTML('mestiere'), 'da-famiglia': () => prepPersonHTML('famiglia') };
  const PREP_THEMES = PREP_THEME_DEFS.map(([key, group, label, en, , , sub]) => ({ key, group, label, en, ...(sub ? { sub } : {}),
    nouns: PREP_ITEMS.filter(n => n.level === key || PREP_SUB_OF[n.level] === key).map(n => n.noun),
    ...(PREP_INTROS[key] ? { intro: PREP_INTROS[key]() } : {}) }));   // places, getting about, where things are and da + persona open their panel with their groups
  const PREP_ORDER = PREP_ITEMS.map(n => n.noun);

  // ===== Possessivi (Nov 2026): my, your, his, her, our, their =====
  // Every card is a phrase, English in, Italian out; most come in pairs — the singular,
  // then its plural straight after (il mio libro, then i miei libri), like the articolate.
  // A possessive agrees with the thing owned, not the owner (la sua casa: his house or
  // hers), takes the article (il mio libro), goes without it for one family member (mia
  // sorella — but le mie sorelle), and loro never changes (il loro, le loro).
  const POSS_OWNERS = { mio: ['mio', 'mia', 'miei', 'mie'], tuo: ['tuo', 'tua', 'tuoi', 'tue'], suo: ['suo', 'sua', 'suoi', 'sue'],
                        nostro: ['nostro', 'nostra', 'nostri', 'nostre'], vostro: ['vostro', 'vostra', 'vostri', 'vostre'], loro: ['loro', 'loro', 'loro', 'loro'] };
  const POSS_OWNER_EN = { mio: 'my', tuo: 'your (tu)', suo: 'his, her or its — and, as Suo, your (formal)', nostro: 'our', vostro: 'your (voi)', loro: 'their' };
  const POSS_OWNER_WHO = { mio: 'io', tuo: 'tu', suo: 'lui · lei', nostro: 'noi', vostro: 'voi', loro: 'loro' };
  const POSS_SLOTS = ['msg', 'fsg', 'mpl', 'fpl'];
  const POSS_SLOT_EN = { msg: 'masculine singular', fsg: 'feminine singular', mpl: 'masculine plural', fpl: 'feminine plural' };
  const POSS_FORM = new Map(Object.entries(POSS_OWNERS).filter(([o]) => o !== 'loro').flatMap(([owner, f]) => f.map((x, k) => [x, { owner, slot: POSS_SLOTS[k] }])));
  const POSS_ART = { il: 'msg', la: 'fsg', i: 'mpl', le: 'fpl', nel: 'msg', nella: 'fsg', nei: 'mpl', nelle: 'fpl', del: 'msg', della: 'fsg', dei: 'mpl', delle: 'fpl',
                     al: 'msg', alla: 'fsg', ai: 'mpl', alle: 'fpl', dal: 'msg', dalla: 'fsg', dai: 'mpl', dalle: 'fpl', sul: 'msg', sulla: 'fsg', sui: 'mpl', sulle: 'fpl' };
  const POSS_JOIN = { nella: ['in', 'la'], nelle: ['in', 'le'], nel: ['in', 'il'], nei: ['in', 'i'], dal: ['da', 'il'], sul: ['su', 'il'], sui: ['su', 'i'], del: ['di', 'il'] };
  const POSS_GROUPS = [['chi', 'Di chi?', 'whose'], ['casi', 'Casi speciali', 'the special cases']];
  const POSS_THEME_DEFS = [   // a short name for the map's row, the English and the forms beneath it (Nov 2026)
    ['mio', 'chi', 'Mio', 'my · mio, mia, miei, mie'],
    ['tuo', 'chi', 'Tuo', 'your (tu) · tuo, tua, tuoi, tue'],
    ['suo', 'chi', 'Suo', 'his, her, its · suo, sua, suoi, sue'],
    ['suo-formale', 'chi', 'Suo, formale', 'your (formal) · il Suo, la Sua'],
    ['nostro', 'chi', 'Nostro', 'our · nostro, nostra, nostri, nostre'],
    ['vostro', 'chi', 'Vostro', 'your (voi) · vostro, vostra, vostri, vostre'],
    ['loro', 'chi', 'Loro', 'their · il loro, la loro — never changes'],
    ['famiglia', 'casi', 'In famiglia', 'mia sorella — no article for one'],
    ['pronomi', 'casi', 'È mio', 'mine, yours, theirs'],
    ['preposizioni', 'casi', 'Nella mia borsa', 'with a preposition'],
    ['dopo', 'casi', 'A casa mia', 'after the noun, in set phrases']
  ];
  // → data.js: POSS_DATA
  // After answering: what the possessive agrees with (or why it has no article), then word for word
  function possNote(it, literal, theme) {
    const words = it.replace(/[.?!,]/g, '').split(/\s+/), lower = words.map(x => x.toLowerCase());
    const pi = lower.findIndex((x, k) => POSS_FORM.has(x) || (x === 'loro' && own(POSS_ART, lower[k - 1] || '')));
    const poss = pi >= 0 ? words[pi] : null, before = pi > 0 ? lower[pi - 1] : null;
    const join = POSS_JOIN[lower[0]];
    let first = '';
    if (!poss) first = '';
    else if (theme === 'famiglia' && !own(POSS_ART, before || '')) first = `<span class="literal-label">No article</span> one family member: <em>${it}</em> — the article comes back in the plural, with <em>loro</em>, and with <em>mamma</em> or <em>papà</em>`;
    else if (theme === 'famiglia') first = `<span class="literal-label">The article is back</span> in the plural: <em>${it}</em>`;
    else if (theme === 'dopo') first = `<span class="literal-label">After the noun</span> in a set phrase, with no article: <em>${it}</em>`;
    else if (lower[pi] === 'loro') first = `<span class="literal-label">Loro never changes</span> — the article shows the gender and number: <em>${words.slice(pi - 1, pi + 2).join(' ')}</em>`;
    else {
      const slot = POSS_FORM.get(lower[pi]).slot, next = words[pi + 1];
      const noun = next && !/^(è|sono)$/i.test(next) ? next : words[lower.findIndex(x => own(POSS_ART, x)) + 1];
      first = `<span class="literal-label">Agreement</span> <em>${poss}</em> agrees with <em>${noun}</em>, ${POSS_SLOT_EN[slot]}${theme === 'suo' ? ' — not with the owner: his or hers, the same word' : ''}`;
    }
    if (join && theme === 'preposizioni') first = `<span class="literal-label">In una parola</span> <em>${join[0]} <span class="mech-plus">+</span> ${join[1]} → ${lower[0]}</em><br>` + first;
    return `${first}${first ? '<br>' : ''}<span class="literal-label">Word for word</span> <em>${literal}</em>`;
  }
  const POSS_ITEMS = POSS_DATA.map(([level, person, [it, en, enAlts, literal, itAlts = []], pl]) => {
    const key = sentenceKey(it), [, group] = POSS_THEME_DEFS.find(d => d[0] === level);
    const plPerson = person === 'cosa' ? 'cose' : person;
    return { noun: key, display: it, it, en, level, group, type: 'poss', person, natural: null, literal, note: possNote(it, literal, level),
             ...(pl ? { pl: { it: pl[0], en: pl[1], enAlts: pl[2], itAlts: sentenceAccepted(plPerson, pl[0], []).filter(s => s !== pl[0]), person: plPerson,
                              literal: pl[3], note: possNote(pl[0], pl[3], level) } } : {}),
             phrase: { key, it, en, itAlts: sentenceAccepted(person, it, itAlts).filter(s => s !== it), enAlts, reg: 'neutral' } };
  });
  const POSS_THEMES = POSS_THEME_DEFS.map(([key, group, label, en]) => ({ key, group, label, en, nouns: POSS_ITEMS.filter(n => n.level === key).map(n => n.noun) }));
  const POSS_ORDER = POSS_ITEMS.map(n => n.noun);

  // ===== Questo e quello (Dec 2026): this, that, all, every, some, none =====
  // Built like Possessivi: phrases, English in, Italian out, the ones that agree in pairs (questo libro, then
  // questi libri). Three groups: questo and quello; the words of quantity before a noun; the ones that stand
  // alone (qualcosa, nessuno, tutti). Quello changes like the article (quel libro, quello zaino, quell'albero)
  // and nessun like un; ogni and qualche never change and take a singular noun; niente and nessuno after the
  // verb keep non. The words themselves are small words the sentence engine reads (STORY_FN), not cards.
  const DET_GROUPS = [['questo', 'Questo e quello', 'this, that'], ['quanti', 'Quanti', 'all, every, some, none'], ['soli', 'Da soli', 'something, someone, nothing']];
  const DET_THEME_DEFS = [   // the map's rows, in teaching order: [key, group, short name, the English and the forms beneath it]
    ['questo', 'questo', 'Questo', 'this · questo, questa, questi, queste'],
    ['quello', 'questo', 'Quello', "that · quel, quello, quell', quella, quei, quegli, quelle"],
    ['tutto', 'quanti', 'Tutto', 'all, the whole · tutto il, tutta la, tutti i, tutte le'],
    ['ogni', 'quanti', 'Ogni', 'every · never changes, a singular noun'],
    ['qualche', 'quanti', 'Qualche', 'a few · never changes, a singular noun'],
    ['alcuni', 'quanti', 'Alcuni', 'some · alcuni, alcune, a plural noun'],
    ['nessun', 'quanti', 'Nessun', 'no, not any · like un, with non'],
    ['molti', 'quanti', 'Molti, pochi', 'many, few · molto, poco, troppo agree'],
    ['qualcosa', 'soli', 'Qualcosa', 'something, anything'],
    ['qualcuno', 'soli', 'Qualcuno', 'someone, anyone'],
    ['niente', 'soli', 'Niente', 'nothing · non… niente'],
    ['nessuno', 'soli', 'Nessuno', 'nobody · non… nessuno'],
    ['ognuno', 'soli', 'Ognuno', 'each one, everyone'],
    ['tutti', 'soli', 'Tutti, tutto', 'everyone, everything']
  ];
  // → data.js: DET_TOPIC_NOTES, DET_DATA
  // Each word's forms, masculine and feminine, singular and plural; before a noun, quello takes the article's shape and nessuno un's
  const DET_WORDS = { questo: ['questo', 'questa', 'questi', 'queste'], quello: ['quello', 'quella', 'quelli', 'quelle'], tutto: ['tutto', 'tutta', 'tutti', 'tutte'],
    molto: ['molto', 'molta', 'molti', 'molte'], poco: ['poco', 'poca', 'pochi', 'poche'], tanto: ['tanto', 'tanta', 'tanti', 'tante'], troppo: ['troppo', 'troppa', 'troppi', 'troppe'],
    nessuno: ['nessuno', 'nessuna'], alcuno: [null, null, 'alcuni', 'alcune'], ognuno: ['ognuno', 'ognuna'], ciascuno: ['ciascuno', 'ciascuna'] };
  const DET_EN = { questo: 'this', quello: 'that', tutto: 'all', ogni: 'every', qualche: 'a few', alcuno: 'some', nessuno: 'no, none', molto: 'much, many', poco: 'little, few',
    tanto: 'so much, so many', troppo: 'too much, too many', ognuno: 'each one', ciascuno: 'each one' };
  const DET_LIKE_ART = { quel: 'il', quello: 'lo', "quell'": "l'", quella: 'la', quei: 'i', quegli: 'gli', quelle: 'le', nessun: 'un', nessuno: 'uno', nessuna: 'una', "nessun'": "un'" };
  const DET_FORM = new Map([
    ...Object.entries(DET_WORDS).flatMap(([word, f]) => f.map((x, k) => [x, { word, slot: POSS_SLOTS[k] }]).filter(([x]) => x)),
    ['quel', { word: 'quello', slot: 'msg' }], ["quell'", { word: 'quello', slot: null }], ['quei', { word: 'quello', slot: 'mpl' }], ['quegli', { word: 'quello', slot: 'mpl' }],
    ["quest'", { word: 'questo', slot: null }], ['nessun', { word: 'nessuno', slot: 'msg' }], ["nessun'", { word: 'nessuno', slot: 'fsg' }],
    ['ogni', { word: 'ogni', slot: null }], ['qualche', { word: 'qualche', slot: null }]]);
  const DET_NEG = new Set(['niente', 'nulla', 'nessuno', 'nessuna', 'nessun', "nessun'", 'mai']);   // after the verb, these keep non
  const DET_BEFORE_NOUN = new Set(DET_THEME_DEFS.filter(d => d[1] !== 'soli').map(d => d[0]));
  const DET_ARTS = new Set(['il', 'lo', "l'", 'la', 'i', 'gli', 'le']);
  // After answering: what the word takes its shape from (the article, un, the noun), then the topic's note or the card's own
  function detNote(it, theme, ownNote) {
    const words = sentenceWords(it).map(x => x.replace(/[.?!,]$/, '')), lower = words.map(x => x.toLowerCase());
    const di = lower.findIndex(x => DET_FORM.has(x)), form = di >= 0 ? lower[di] : null;
    const noun = form && DET_BEFORE_NOUN.has(theme) && words[di + 1] && !/^(è|sono)$/.test(lower[di + 1]) ? words[di + 1] : null;
    const glue = (a, n) => (/'$/.test(a) ? a + n : `${a} ${n}`);
    let first = '';
    if (noun && own(DET_LIKE_ART, form)) {
      first = `<span class="literal-label">${DET_FORM.get(form).word === 'quello' ? 'Like the article' : 'Like un'}</span> <em>${glue(DET_LIKE_ART[form], noun)}</em> → <em>${glue(form, noun)}</em>`;
    } else if (noun && DET_FORM.get(form).word === 'tutto' && DET_ARTS.has(lower[di + 1])) {
      const ni = words.findIndex((x, k) => k > di + 1 && !POSS_FORM.has(x.toLowerCase()));   // tutti i miei amici: past the possessive
      first = `<span class="literal-label">With the article</span> <em>${words.slice(di, ni + 1).join(' ')}</em>, and <em>${form}</em> agrees with <em>${words[ni]}</em>`;
    } else if (noun && DET_FORM.get(form).slot) {
      first = `<span class="literal-label">Agreement</span> <em>${form}</em> agrees with <em>${noun}</em>, ${POSS_SLOT_EN[DET_FORM.get(form).slot]}`;
    }
    return `${first}${first ? '<br>' : ''}${ownNote || DET_TOPIC_NOTES[theme]}`;
  }
  const DET_ITEMS = DET_DATA.map(([level, person, [it, en, enAlts = [], itAlts = [], note = null], pl]) => {
    const key = sentenceKey(it), [, group] = DET_THEME_DEFS.find(d => d[0] === level);
    const plPerson = person === 'cosa' ? 'cose' : person;
    return { noun: key, display: it, it, en, level, group, type: 'det', person, natural: null, note: detNote(it, level, note),
             ...(pl ? { pl: { it: pl[0], en: pl[1], enAlts: pl[2] || [], itAlts: sentenceAccepted(plPerson, pl[0], pl[3] || []).filter(s => s !== pl[0]), person: plPerson,
                              note: detNote(pl[0], level, null) } } : {}),
             phrase: { key, it, en, itAlts: sentenceAccepted(person, it, itAlts).filter(s => s !== it), enAlts, reg: 'neutral' } };
  });
  const DET_THEMES = DET_THEME_DEFS.map(([key, group, label, en]) => ({ key, group, label, en, nouns: DET_ITEMS.filter(n => n.level === key).map(n => n.noun) }));
  const DET_ORDER = DET_ITEMS.map(n => n.noun);
  // ===== Pronomi (Nov 2026): the object pronouns — lo, gli, ci, ne. One card, two ways to play: from the
  // English ("I see him." → Lo vedo.) or in place of the noun ("Vedo [Marco]." → Lo vedo.): the bracketed
  // words are the ones the pronoun replaces, shown underlined. Every card's Italian is unique (its key).
  const PRON_GROUPS = [['diretti', 'Diretti', 'him, her, it, them'], ['indiretti', 'Indiretti', 'to him, to her'], ['ci-ne', 'Ci e ne', 'there, some'],
                       ['tonici', 'Dopo una preposizione', 'with me, for him']];   // Dec 2026: the strong forms
  const PRON_THEME_DEFS = [   // the map's rows, in teaching order: [key, group, short name, the English beneath]
    ['lo-la', 'diretti', 'Lo, la', 'him, her, it'], ['li-le', 'diretti', 'Li, le', 'them'], ['mi-ti', 'diretti', 'Mi, ti, ci, vi', 'me, you, us'],
    ['infinito', 'diretti', "Con l'infinito", 'vederlo, farlo'], ['senza-a', 'diretti', 'Senza «a»', 'wait for, look for, listen to'],
    ['gli-le', 'indiretti', 'Gli, le', 'to him, to her'], ['a-me', 'indiretti', 'A me → mi', 'to me, to you, to us'], ['con-a', 'indiretti', 'Con «a»', 'phone, answer, ask'],
    ['ci', 'ci-ne', 'Ci', 'there'], ['ne', 'ci-ne', 'Ne', 'some, of it'], ['con-me', 'tonici', 'Con me, per lui', 'me, te, lui, lei, noi, voi, loro']];
  // → data.js: PRON_TOPIC_NOTES, PRON_DATA
  const PRON_ITEMS = PRON_DATA.map(([level, en, it, itAlts, sub, own]) => {
    const key = sentenceKey(it), group = PRON_THEME_DEFS.find(d => d[0] === level)[1];
    return { noun: key, display: it, it, en, level, group, type: 'pron', sub, natural: null, note: own || PRON_TOPIC_NOTES[level],
             phrase: { key, it, en, itAlts: itAlts.filter(s => s !== it), enAlts: [], reg: 'neutral' } };
  });
  const PRON_THEMES = PRON_THEME_DEFS.map(([key, group, label, en]) => ({ key, group, label, en, nouns: PRON_ITEMS.filter(n => n.level === key).map(n => n.noun) }));
  const PRON_ORDER = PRON_ITEMS.map(n => n.noun);
  const PRON_MODES = { 'en-it': 'From the English — you write the Italian', 'it-en': 'In place of the noun — a pronoun for the underlined words' };
  const PRON_SHORT = { 'en-it': 'From the English', 'it-en': 'In place of the noun' };
  const PRON_TABLE = [['io', 'mi', 'mi'], ['tu', 'ti', 'ti'], ['lui', 'lo', 'gli'], ['lei', 'la', 'le'], ['Lei', 'La', 'Le'], ['noi', 'ci', 'ci'], ['voi', 'vi', 'vi'], ['loro', 'li · le', 'gli']];
  // "Vedo [Marco]." → the words in brackets underlined, the rest as it is
  const pronSubHTML = sub => escapeHTML(sub).replace(/\[([^\]]+)\]/, '<span class="pron-sub">$1</span>');

  // ===== Si dice così (Dec 2026): where Italian uses another verb than English =====
  // I'm hungry → ho fame (I have hunger); it's hot → fa caldo (it makes heat); I'm well → sto bene.
  // Natural English in, the Italian out; the word for word and the rule after answering. Each topic
  // has a `swap` line: Why gives it when you use another verb (sono for ho) or leave out the topic's
  // own little word (c', ci, mi). A few cards are the contrast (il caffè è caldo) and carry their own.
  const SIDICE_GROUPS = [['avere', 'Avere', 'where English says be'], ['fare', 'Fare', 'where English says be, have, take'], ['altri', 'Altri verbi', 'stare, prendere, ci…']];
  const SIDICE_THEME_DEFS = [   // the map's rows, in teaching order: [key, group, short name, the English beneath]
    ['ho-fame', 'avere', 'Ho fame', 'hungry, thirsty, sleepy, hot, cold'], ['ho-ragione', 'avere', 'Ho ragione', 'right, wrong, afraid, in a hurry'],
    ['ho-anni', 'avere', "Ho trent'anni", 'how old you are'], ['ho-bisogno', 'avere', 'Ho bisogno di', 'I need, I feel like'],
    ['fa-caldo', 'fare', 'Fa caldo', 'the weather'], ['faccio-colazione', 'fare', 'Faccio colazione', 'have breakfast, have a shower'],
    ['faccio-domanda', 'fare', 'Faccio una domanda', 'ask, take a photo, pay attention'],
    ['sto-bene', 'altri', 'Sto bene', 'how you are'], ['prendo', 'altri', 'Prendo un caffè', "I'll have, I take, I make (a decision)"],
    ['c-e', 'altri', "C'è, ci sono", 'there is, there are'], ['ci-vuole', 'altri', "Ci vuole un'ora", 'it takes (time)'], ['mi-chiamo', 'altri', 'Mi chiamo', 'my name is']];
  // → data.js: SIDICE_TOPICS, SIDICE_DATA
  // Mi serve, ti serve: alternatives where the thing is the subject take no subject pronoun (never "Io mi serve")
  const sidiceAccepted = (person, it, alts) => [...new Set([...sentenceAccepted(person, it, alts.filter(a => !/^(Mi|Ti|Ci|Vi|Gli|Le) /.test(a))), ...alts])].filter(s => s !== it);
  const SIDICE_ITEMS = SIDICE_DATA.map(([level, person, en, it, itAlts, literal, x = {}]) => {
    const key = sentenceKey(it), topic = SIDICE_TOPICS[level], group = SIDICE_THEME_DEFS.find(d => d[0] === level)[1];
    return { noun: key, display: it, it, en, level, group, type: 'sidice', person, natural: null, literal,
             note: `${x.note || topic.note}<br><span class="literal-label">Word for word</span> <em>${literal}</em>`,
             swapRule: x.swap || topic.swap, swapKeys: topic.keys || null,
             phrase: { key, it, en, itAlts: sidiceAccepted(person, it, itAlts), enAlts: x.en || [], reg: 'neutral' } };
  });
  const SIDICE_THEMES = SIDICE_THEME_DEFS.map(([key, group, label, en]) => ({ key, group, label, en, nouns: SIDICE_ITEMS.filter(n => n.level === key).map(n => n.noun) }));
  const SIDICE_ORDER = SIDICE_ITEMS.map(n => n.noun);
  // → data.js: SIDICE_TABLE

  // The fusion table, for the side panel: rows the article, columns di · a · da · in · su
  const PREP_TABLE = [['il', ['del', 'al', 'dal', 'nel', 'sul']], ['lo', ['dello', 'allo', 'dallo', 'nello', 'sullo']], ["l'", ["dell'", "all'", "dall'", "nell'", "sull'"]],
    ['la', ['della', 'alla', 'dalla', 'nella', 'sulla']], ['i', ['dei', 'ai', 'dai', 'nei', 'sui']], ['gli', ['degli', 'agli', 'dagli', 'negli', 'sugli']], ['le', ['delle', 'alle', 'dalle', 'nelle', 'sulle']]];
  // What each means, with a hook to remember it by (Nassim's, Nov 30): di and da side by
  // side, as they're the pair that gets mixed up; in needs none
  const PREP_MEANINGS = [
    ['di', 'of', 'Lady Di, Princess of Wales'],
    ['da', 'from', 'Leonardo <em>da</em> Vinci = Leonardo from Vinci'],
    ['a', 'to, at', 'from A to B · @ is an <em>a</em>, and it reads ‘at’'],
    ['in', 'in', ''],
    ['su', 'on', 'a sumo wrestler sitting on you']
  ];

  // Words of a sentence and the deck cards they belong to (as in the story), with
  // plurals found from their singular: i bambini → il bambino
  const SENTENCE_CH = { senses: { vicino: 'fn:vicino', dolci: 'nouns:dolce', intorno: 'avverbi:intorno' }, glossary: {} };   // i dolci: sweets, not sweet   // vicino a: near, not the neighbour   // intorno a: its Avverbi card
  function sentencePluralNoun(n, idx) {
    const c = [];
    if (/chi$/.test(n)) c.push(n.slice(0, -3) + 'co');
    if (/ghi$/.test(n)) c.push(n.slice(0, -3) + 'go');
    if (/che$/.test(n)) c.push(n.slice(0, -3) + 'ca');
    if (/ghe$/.test(n)) c.push(n.slice(0, -3) + 'ga');
    if (/ci$/.test(n)) c.push(n.slice(0, -2) + 'co', n.slice(0, -2) + 'cio');
    if (/i$/.test(n)) c.push(n.slice(0, -1) + 'o', n.slice(0, -1) + 'e', n.slice(0, -1) + 'io', n.slice(0, -1) + 'a');
    if (/e$/.test(n)) c.push(n.slice(0, -1) + 'a');
    if (/[cg]e$/.test(n)) c.push(n.slice(0, -1) + 'ia');   // -cia, -gia after a consonant drop the i: spiagge, arance
    const hit = c.find(x => idx.noun.has(x));
    return hit ? idx.noun.get(hit) : null;
  }
  // A wrong sentence, word by word: lined up with the closest correct version (a
  // longest common subsequence), the missing words marked in the correct one and the
  // wrong or extra ones struck through in yours. An elided article (l', un') is a word.
  function sentenceWords(s) {
    return String(s).replace(/[’‘]/g, "'").split(/\s+/).flatMap(w => w.replace(/'/g, "' ").split(' ')).filter(w => /[A-Za-zÀ-ÿ0-9]/.test(w));
  }
  const sentenceNorm = w => w.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9']/g, '');
  function sentenceLCS(a, b) {
    const m = a.length, n = b.length, L = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const inA = new Set(), inB = new Set();
    for (let i = 0, j = 0; i < m && j < n;) {
      if (a[i] === b[j]) { inA.add(i); inB.add(j); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++;
    }
    return { len: L[0][0], inA, inB };
  }
  // The correct versions closest to the answer (most words in common), spelt-most-alike first
  function sentenceCandidates(raw, card) {
    const g = sentenceWords(raw), gn = g.map(sentenceNorm);
    const all = card.accepted.map(a => {
      const w = sentenceWords(a), r = sentenceLCS(gn, w.map(sentenceNorm));
      // the fewest words swapped, added or dropped: "aspetto per l'autobus" is one away from
      // Aspetto l'autobus (not Io aspetto l'autobus, two); "Ascolti il musica" is one swap from
      // Ascolti la musica — a tie with Ascolti musica that the spelling then settles
      const wn = w.map(sentenceNorm);
      return { w, r, g, primary: -sentEdit(gn, wn), dist: sentEdit(gn.join(' '), wn.join(' ')) };
    });
    const top = Math.max(...all.map(c => c.primary));
    return all.filter(c => c.primary === top).sort((a, b) => a.dist - b.dist);
  }
  const sentenceBest = (raw, card) => sentenceCandidates(raw, card)[0];
  function sentenceDiffHTML(raw, card) {
    // Of the equally close versions, the first whose difference a rule explains — the
    // comparison and the explanation always use the same one
    const cands = sentenceCandidates(raw, card);
    let best = cands[0], why = sentenceWhy(raw, card, best);
    for (const c of cands.slice(1)) { if (why.length) break; const w2 = sentenceWhy(raw, card, c); if (w2.length) { best = c; why = w2; } }
    const g = best.g;
    // An elided word (l', un', d') joins the next one with no space
    const join = (words, kept, cls, tag) => words.map((w, i) => {
      const html = kept.has(i) ? escapeHTML(w) : `<${tag} class="${cls}">${escapeHTML(w)}</${tag}>`;
      return i < words.length - 1 && !/'$/.test(w) ? `${html} ` : html;
    }).join('');
    const yours = join(g, best.r.inA, 'sent-wrong', 's'), right = join(best.w, best.r.inB, 'sent-missing', 'mark');
    return `<div class="sent-diff"><div class="sent-row"><span class="sent-label">You wrote</span><span class="sent-words">${yours}</span></div>
      <div class="sent-row"><span class="sent-label">Correct</span><span class="sent-words">${right}</span></div>
      ${why.length ? `<div class="sent-row sent-why"><span class="sent-label">Why</span><ul class="sent-why-list">${why.map(x => `<li>${x}</li>`).join('')}</ul></div>` : ''}</div>`;
  }
  // ----- Why a sentence is wrong: the rule behind each mistake -----
  // The answer is lined up with the closest correct version, word by word; each
  // mismatch is looked up (every word links to its deck card) and, where a rule
  // explains it, the rule is given: an adjective's ending agreeing with its noun, a
  // verb's ending with its subject, the article for the noun, a preposition joining
  // its article (su + il = sul), a noun's number, non before the verb, word order,
  // spelling. At most three, so the feedback stays short.
  const SENT_ART = { il: ['m', 's'], lo: ['m', 's'], "l'": [null, 's'], la: ['f', 's'], i: ['m', 'p'], gli: ['m', 'p'], le: ['f', 'p'], un: ['m', 's'], uno: ['m', 's'], una: ['f', 's'], "un'": ['f', 's'] };
  // What a noun starts with that calls for lo / gli: Why names the one that applies (gli amici: a vowel; lo studente: s + consonant)
  const LO_SOUNDS = [[/^[aeiou]/, 'a vowel'], [/^h/, 'a silent h'], [/^s[^aeiou]/, 's + consonant'], [/^z/, 'z'], [/^gn/, 'gn'], [/^ps/, 'ps'], [/^pn/, 'pn'], [/^x/, 'x'], [/^y/, 'y']];
  const SENT_JOIN = {};
  for (const [prep, short] of [['a', 'a'], ['di', 'de'], ['da', 'da'], ['in', 'ne'], ['su', 'su']]) {
    for (const [art, end] of [['il', 'l'], ['lo', 'llo'], ["l'", "ll'"], ['la', 'lla'], ['i', 'i'], ['gli', 'gli'], ['le', 'lle']]) SENT_JOIN[short + end] = [prep, art];
  }
  // Prepositions, plain or joined to the article (nel → in): for the theme rules in Why
  const SENT_PREPS = new Set(['di', 'a', 'da', 'in', 'su', 'con', 'per', 'tra', 'fra']);
  const sentPrepOf = n => (SENT_PREPS.has(n) ? n : own(SENT_JOIN, n) ? SENT_JOIN[n][0] : null);
  const SENT_PERSON = { io: 'io', tu: 'tu', lui: 'lui / lei', lei: 'lui / lei', noi: 'noi', voi: 'voi', loro: 'loro', cosa: 'lui / lei', cose: 'loro' };
  // Verbs like piacere: what the subject is doing, word for word
  const SENT_LIKE = { piacere: 'pleasing', dispiacere: 'displeasing', mancare: 'lacking (missing)', servire: 'serving (being needed)', interessare: 'interesting',
                      sembrare: 'seeming', restare: 'remaining', rimanere: 'remaining', andare: 'appealing', fare: 'doing',
                      bastare: 'being enough', importare: 'mattering', toccare: 'falling to someone', convenire: 'suiting',
                      succedere: 'happening', capitare: 'happening', occorrere: 'being needed', parere: 'seeming', spettare: 'falling to someone', stare: 'suiting' };
  const SENT_WHO = { io: 'I am', tu: 'you are', lui: 'he or she is', noi: 'we are', voi: 'you all are', loro: 'they are' };
  const SENT_IOBJ = new Set(['mi', 'ti', 'gli', 'le', 'ci', 'vi']);
  const SENT_IOBJ_EN = { mi: 'to me', ti: 'to you', gli: 'to him (or to them)', le: 'to her', ci: 'to us', vi: 'to you all' };
  const SENT_PRONOUN = new Set(['io', 'tu', 'lui', 'lei', 'noi', 'voi', 'loro']);
  const ADJ_SLOT_NAMES = { '4': ['msg', 'fsg', 'mpl', 'fpl'], '2': ['sg', 'pl'], inv: ['all'] };
  const SLOT_SAYS = { msg: 'masculine singular', fsg: 'feminine singular', mpl: 'masculine plural', fpl: 'feminine plural', sg: 'singular', pl: 'plural' };
  const em = s => `<em>${escapeHTML(s)}</em>`;
  // A word's forms, the right one marked: bello · <bella> · belli · belle
  const emForms = (forms, right) => forms.map(f => (sentenceNorm(f) === right ? `<em class="why-hit">${escapeHTML(f)}</em>` : em(f))).join(' · ');
  function sentWordInfo(word, prev) {
    const n = sentenceNorm(word), idx = storyIndex();
    if (POSS_FORM.has(n)) return { kind: 'poss', n, ...POSS_FORM.get(n) };   // mio, tua, suoi…: whose, and which form
    if (n === 'loro' && prev && own(POSS_ART, prev)) return { kind: 'poss', n, owner: 'loro', slot: POSS_ART[prev] };   // il loro: theirs
    if (DET_FORM.has(n)) return { kind: 'det', n, ...DET_FORM.get(n) };   // questo, quel, tutti, nessun…: which word, and which form
    if (own(SENT_ART, n)) return { kind: 'art', n };
    if (own(SENT_JOIN, n)) return { kind: 'join', n };
    let r = storyResolveWord(SENTENCE_CH, word.replace(/[^A-Za-zÀ-ÿ']/g, ''), prev, idx);
    if (!r.ref) { const p = sentencePluralNoun(n, idx); if (p) r = { ref: p }; }
    if (!r.ref && SENT_EXTRA_FORMS.has(n)) {   // bastare, importare: verbs the engine knows without a card
      const v = SENT_EXTRA_FORMS.get(n);
      return { kind: 'verb', n, key: v.it, verb: v, persons: personOrder.filter(p => sentenceNorm(v.conj[p]) === n) };
    }
    if (!r.ref) return { kind: 'unknown', n };
    const [k, key] = splitRef(r.ref);
    if (k === 'adjectives') {
      const a = adjData.find(x => x.it === key), forms = ADJ_FORMS[key] || [];
      const i = forms.findIndex(f => sentenceNorm(f) === n);
      return { kind: 'adj', n, key, adj: a, forms, slot: i >= 0 ? ADJ_SLOT_NAMES[a.type][i] : null };
    }
    if (k === 'verbs' || k === 'irregular') {
      const v = [...verbData, ...irregularVerbData].find(x => x.it === key);
      return { kind: 'verb', n, key, verb: v, persons: personOrder.filter(p => sentenceNorm(v.conj[p]) === n) };
    }
    if (k === 'nouns') {
      const item = storyItem('nouns', key);
      const same = /[àèéìòù]$|[^aeiouàèéìòù]$/.test(key);   // città, caffè, bar: the plural is the same word
      return { kind: 'noun', n, key, g: item && item.g, plural: sentenceNorm(key) !== n || (same && /^(i|gli|le)$/.test(prev || '')), item };
    }
    return { kind: k, n, key };
  }
  // The noun an adjective agrees with, or a verb's subject: the nearest noun before, then after
  function sentNearestNoun(infos, j) {
    for (let k = j - 1; k >= 0; k--) if (infos[k].kind === 'noun') return k;
    for (let k = j + 1; k < infos.length; k++) if (infos[k].kind === 'noun') return k;
    return -1;
  }
  const SENT_POSSESSIVE = new Set(['mio', 'mia', 'miei', 'mie', 'tuo', 'tua', 'tuoi', 'tue', 'suo', 'sua', 'suoi', 'sue', 'nostro', 'nostra', 'nostri', 'nostre', 'vostro', 'vostra', 'vostri', 'vostre']);
  function sentNounPhrase(words, infos, k) {
    let s = k;
    while (s > 0 && k - s < 2 && (['art', 'join', 'det'].includes(infos[s - 1].kind) || SENT_POSSESSIVE.has(sentenceNorm(words[s - 1])))) s--;
    return words.slice(s, k + 1).map((x, i, a) => (i < a.length - 1 && !/'$/.test(x) ? `${x} ` : x)).join('').replace(/[.?!,]$/, '').toLowerCase();
  }
  function sentenceWhy(raw, card, best = sentenceBest(raw, card), meta = null) {   // meta (Racconti, Nov 30): { kinds, tags } — each explained mismatch's pattern
    const g = best.g, w = best.w, tn = w.map(sentenceNorm), gn = g.map(sentenceNorm);
    const tInfo = w.map((x, j) => sentWordInfo(x, j > 0 ? tn[j - 1] : null));
    const gInfo = g.map((x, i) => sentWordInfo(x, i > 0 ? gn[i - 1] : null));
    // mi, ti, gli, le, ci, vi straight before a verb: the person, not an article
    const markPron = (infos, ns) => infos.forEach((x, k) => { if (SENT_IOBJ.has(ns[k]) && infos[k + 1] && infos[k + 1].kind === 'verb') infos[k] = { kind: 'pron', n: ns[k] }; });
    markPron(tInfo, tn); markPron(gInfo, gn);
    const person = card.sentPerson || null, like = card.type === 'piacere';
    const why = [];
    const add = (s, kind) => { if (meta && kind) meta.kinds.push(kind); if (why.length < 3 && !why.includes(s)) { why.push(s); if (meta) meta.tags.push(kind || null); } };
    // Runs of unmatched words between matched ones: substitutions, missing, extra
    const runs = [];
    let run = { ins: [], del: [] };
    for (let i = 0, j = 0; i < g.length || j < w.length;) {
      if (i < g.length && j < w.length && best.r.inA.has(i) && best.r.inB.has(j)) { runs.push(run); run = { ins: [], del: [] }; i++; j++; }
      else if (i < g.length && !best.r.inA.has(i)) { run.ins.push(i); i++; }
      else if (j < w.length && !best.r.inB.has(j)) { run.del.push(j); j++; }
      else { i += i < g.length ? 1 : 0; j += j < w.length ? 1 : 0; }
    }
    runs.push(run);
    // Same words, another order
    const sorted = a => [...a].sort().join(' ');
    if (sorted(gn) === sorted(tn) && gn.join(' ') !== tn.join(' ')) {
      const ni = gn.indexOf('non'), nt = tn.indexOf('non');
      if (nt >= 0 && ni >= 0 && gn[ni + 1] !== tn[nt + 1]) add(`${em('non')} goes straight before the verb: ${em(w.slice(nt, nt + 2).join(' '))}.`);
      else add(`The words are right — the order isn't. Italian says ${em(w.join(' ').replace(/' /g, "'"))}`);
    }
    let anchio = false;   // anch'io for anche a me: said once, not also as a spelling slip
    let swapSaid = false;   // Si dice così's rule: once, whether for the verb or for its little word
    // ...and when it explains the slip, it's the only word-by-word line: in ho freddo, freddo is a noun, not an adjective to agree
    const isSwap = (a, b, j) => !!card.swapRule && ((a.kind === 'verb' && b.kind === 'verb' && a.key !== b.key) || !!(card.swapKeys && card.swapKeys.includes(tn[j])));
    const swapAny = !!card.swapRule && runs.some(({ ins, del }) => ins.slice(0, del.length).some((i, k) => isSwap(gInfo[i], tInfo[del[k]], del[k])));
    if (like) {
      const tj = tn.join(' '), gj = gn.join(' ');   // accents are already gone: sì reads si
      if (/\banche a me\b/.test(tj) && /\banch' ?io\b|\banche io\b/.test(gj)) {
        anchio = true;
        add(`${em('anche a me')}, not ${em("anch'io")}: with ${em('piacere')} you aren't the subject — it's <em>to me too</em>.`, 'mi-piace');
      }
      for (const [yn, shown] of [['si', 'sì'], ['no', 'no']]) if (new RegExp(`\\ba me ${yn}\\b`).test(tj) && new RegExp(`\\bio ${yn}\\b`).test(gj)) add(`${em('a me ' + shown)}, not ${em('io ' + shown)}: the person is <em>to me</em>, not the subject.`, 'mi-piace');
    }
    for (const { ins, del } of runs) {
      // A preposition and article written apart that join into one word (su il → sul)
      for (const j of [...del]) {
        if (tInfo[j].kind !== 'join') continue;
        const [prep, art] = SENT_JOIN[tn[j]];
        const at = ins.findIndex((i, k) => gn[i] === prep && ins[k + 1] === i + 1 && gn[i + 1] === art);
        if (at >= 0) {
          add(`${em(w[j])} = ${em(prep)} + ${em(art)}: these prepositions join the article into one word.`, 'prep-art');
          ins.splice(at, 2); del.splice(del.indexOf(j), 1);
        }
      }
      const pairs = Math.min(ins.length, del.length);
      for (let k = 0; k < pairs; k++) {
        const i = ins[k], j = del[k], a = gInfo[i], b = tInfo[j], right = em(w[j].replace(/[.?!,]$/, '').toLowerCase()), wrong = em(g[i].replace(/[.?!,]$/, '').toLowerCase());
        // Si dice così: English's verb where Italian uses another (sono for ho, è for fa), or the topic's own little word (c', ci, mi) swapped
        if (isSwap(a, b, j)) {
          if (!swapSaid) add(`${right}, not ${wrong}: ${card.swapRule}`);
          swapSaid = true; continue;
        }
        if (swapAny) continue;
        if (/'$/.test(gn[i]) && gn[i].slice(0, -1) === tn[j]) {   // del'pane: an apostrophe Italian doesn't have
          add(`${right}, not ${wrong}: no apostrophe here — it stands for a dropped vowel, and only before another vowel: ${tn[j] === 'un' ? `${em("un'amica")}, but ${em('un amico')}` : `${em("dell'amico")}, but ${em('del pane')}`}.`, tn[j] === 'un' ? 'articolo' : 'prep-art');
          continue;
        }
        if (a.kind === 'poss' && b.kind === 'poss') {   // possessives: the owner's word, in the thing's form
          if (a.owner === b.owner && b.slot && b.owner !== 'loro') {
            const nk = tInfo[j + 1] && tInfo[j + 1].kind === 'noun' ? j + 1 : sentNearestNoun(tInfo, j);
            add(`${right}, not ${wrong}: it agrees with ${nk >= 0 ? em(sentNounPhrase(w, tInfo, nk)) : 'the thing owned'}, ${POSS_SLOT_EN[b.slot]} — not with the owner: ${emForms(POSS_OWNERS[b.owner], tn[j])}.`, 'possessivi');
          } else if (a.owner !== b.owner) add(`${right}, not ${wrong}: ${em(tn[j])} is <em>${POSS_OWNER_EN[b.owner]}</em>; ${em(gn[i])} is <em>${POSS_OWNER_EN[a.owner]}</em>.`, 'possessivi');
          continue;
        }
        if (b.kind === 'poss' && b.owner === 'loro' && /^lor/.test(gn[i])) { add(`${right}, not ${wrong}: ${em('loro')} never changes — the article shows the gender and number.`, 'possessivi'); continue; }
        if (a.kind === 'det' && b.kind === 'det') {   // Questo e quello (Dec 2026): another word, quello like the article, the noun's form
          const nx = tInfo[j + 1], nounNext = !!nx && nx.kind === 'noun', glue = (x, n) => (/'$/.test(x) ? x + n : `${x} ${n}`);
          const artNext = !!nx && nx.kind === 'art' && tInfo.slice(j + 2, j + 4).some(x => x.kind === 'noun');   // tutti i (miei) amici; not tutti lo sanno
          const few = ['qualche', 'alcuno'];
          if (a.word !== b.word && DET_EN[a.word] && DET_EN[b.word] && !(few.includes(a.word) && few.includes(b.word))) {
            add(`${right}, not ${wrong}: ${em(tn[j])} is <em>${DET_EN[b.word]}</em>; ${em(gn[i])} is <em>${DET_EN[a.word]}</em>.`); continue;
          }
          if (a.word === b.word && own(DET_LIKE_ART, tn[j]) && nounNext) {
            add(`${right}, not ${wrong}: before a noun ${em(b.word)} changes like ${b.word === 'quello' ? 'the article' : em('un')} — ${em(glue(DET_LIKE_ART[tn[j]], tn[j + 1]))}, so ${em(glue(tn[j], tn[j + 1]))}.`); continue;
          }
          if (b.word === 'quello' && a.word === 'quello' && !nounNext && own(DET_LIKE_ART, gn[i]) && !DET_WORDS.quello.includes(gn[i])) {
            add(`${right}, not ${wrong}: on its own it's ${emForms(DET_WORDS.quello, tn[j])} — ${em(gn[i])} only goes before a noun.`); continue;
          }
          if (b.word === 'tutto' && a.word === 'tutto' && !nounNext && !artNext) {
            add(`${right}, not ${wrong}: on its own ${em('tutti')} is everyone, with a plural verb, and ${em('tutto')} is everything.`); continue;
          }
          if (a.word === b.word && b.slot && ['molto', 'poco', 'tanto', 'troppo'].includes(b.word) && !nounNext) {
            if (nx && nx.kind === 'adj' && tn[j] === b.word) { add(`${right}, not ${wrong}: before an adjective ${em(b.word)} never changes.`); continue; }
          } else if (a.word === b.word && b.slot) {
            const nk = nounNext ? j + 1 : artNext ? tInfo.findIndex((x, k) => k > j + 1 && x.kind === 'noun') : sentNearestNoun(tInfo, j);
            if (nk >= 0) {
              const pointsTo = !nounNext && !artNext ? ', what it points to' : '';
              add(`${right}, not ${wrong}: it agrees with ${em(sentNounPhrase(w, tInfo, nk))}${pointsTo}, ${POSS_SLOT_EN[b.slot]} — ${emForms(DET_WORDS[b.word].filter(Boolean), tn[j])}.`); continue;
            }
          }
        }
        const pa = sentPrepOf(gn[i]), pb = sentPrepOf(tn[j]);
        if (card.rule && pa && pb && pa !== pb) { add(`${right}, not ${wrong}: ${card.rule}`); continue; }   // the wrong preposition
        if (card.ownRule && pa && pa === pb) { add(`${right}, not ${wrong}: ${card.ownRule}`); continue; }   // the right one, wrongly joined: this card's own lesson
        if (b.kind === 'verb' && a.kind === 'verb' && a.key === b.key && b.verb && b.n === sentenceNorm(b.verb.it)) {
          // mi piace leggere: the second verb, the activity, keeps its infinitive
          const before = j > 0 ? tInfo[j - 1] : null, pleases = like && before && before.kind === 'verb' && before.key === 'piacere';
          const doing = b.verb.en ? String(b.verb.en).replace(/^to /, '').split(/[,·/(]/)[0].trim() : '';
          add(`${right}, not ${wrong}: the activity stays in the infinitive — ${em(`${j > 0 ? tn[j - 1] : ''} ${tn[j]}`.trim())}${pleases && doing ? ` (<em>pleases to ${escapeHTML(doing)}</em>)` : ''}.`);
        } else if (like && b.kind === 'verb' && a.kind === 'verb' && a.key === b.key && own(SENT_LIKE, b.key)) {
          // The thing doing the pleasing is the subject; the verb agrees with it
          const gloss = b.key === 'fare' ? (tn[j + 1] === 'male' ? 'hurting' : 'doing') : SENT_LIKE[b.key];
          const asPerson = a.persons.filter(x => ['io', 'tu', 'noi', 'voi'].includes(x));
          const meant = asPerson.length && (person === 'cosa' || person === 'cose') ? ` (${wrong} would mean ${SENT_WHO[asPerson[0]]} doing the ${gloss}.)` : '';
          if (person === 'cosa' || person === 'cose') {
            const after = tInfo.findIndex((x, k) => k > j && x.kind === 'noun');
            const inf = tInfo.findIndex((x, k) => k > j && x.kind === 'verb' && x.verb && sentenceNorm(x.verb.it) === x.n);
            const nk = after >= 0 ? after : sentNearestNoun(tInfo, j);
            if (inf >= 0 && (after < 0 || inf < after)) add(`${right}, not ${wrong}: ${em(tn[inf])} — an activity — is doing the ${gloss}, and an activity counts as singular.${meant}`, 'mi-piace');
            else if (nk >= 0) {
              const pl = tInfo[nk].plural;
              add(`${right}, not ${wrong}: ${em(sentNounPhrase(w, tInfo, nk))} ${pl ? 'are' : 'is'} doing the ${gloss} — ${pl ? 'they are' : 'it is'} the subject, so the verb is ${pl ? 'plural' : 'singular'}.${meant}`, 'mi-piace');
            } else add(`${right}, not ${wrong}: the thing doing the ${gloss} is the subject, so the verb is ${person === 'cose' ? 'plural' : 'singular'}.${meant}`, 'mi-piace');
          } else {
            add(`${right}, not ${wrong}: the subject is ${em(person)} — ${SENT_WHO[person]} doing the ${gloss} — so the verb takes the ${SENT_PERSON[person]} form.`, 'mi-piace');
          }
        } else if (b.kind === 'pron' && (a.kind === 'pron' || SENT_PRONOUN.has(gn[i]))) {
          const toWhom = tn[j] === 'le' && /\(formal\)/.test(card.english || card.en || '') ? 'to you (formal)' : SENT_IOBJ_EN[tn[j]];   // Le, formally
          if (a.kind === 'pron') add(`${right}, not ${wrong}: ${em(tn[j])} is <em>${toWhom}</em> — the person goes in the pronoun: ${emForms(['mi', 'ti', 'gli', 'le', 'ci', 'vi'], tn[j])}.`, 'mi-piace');
          else add(`${right}, not ${wrong}: the person isn't the subject here — it's <em>${toWhom}</em>, ${em(tn[j])}.`, 'mi-piace');
        } else if (b.kind === 'adj' && a.kind === 'adj' && a.key === b.key && b.slot) {
          const nk = sentNearestNoun(tInfo, j);
          const list = emForms(b.forms, tn[j]);
          if (nk >= 0) {
            const nounSays = b.adj.type === '2' ? (tInfo[nk].plural ? 'plural' : 'singular') : `${tInfo[nk].g === 'f' ? 'feminine' : 'masculine'} ${tInfo[nk].plural ? 'plural' : 'singular'}`;
            add(`${right}, not ${wrong}: it agrees with ${em(sentNounPhrase(w, tInfo, nk))}, which is ${nounSays} — ${list}.`, 'accordo-agg');
          } else if (person) {
            add(`${right}, not ${wrong}: the subject is ${em(person)}, so ${SLOT_SAYS[b.slot].replace(/^(masculine|feminine) /, '')} — ${list}.`, 'accordo-agg');
          }
        } else if (b.kind === 'verb' && a.kind === 'verb' && a.key === b.key) {
          const pp = person === 'cosa' ? 'lui' : person === 'cose' ? 'loro' : person;
          const p = b.persons.includes(pp) ? pp : (pp === 'lei' && b.persons.includes('lui') ? 'lui' : b.persons[0]);
          const vk = sentNearestNoun(tInfo, j), pro = j > 0 && SENT_PRONOUN.has(tn[j - 1]) ? w[j - 1] : null;
          const subject = pro || ((!person || ['lui', 'lei', 'loro'].includes(person)) && vk >= 0 ? sentNounPhrase(w, tInfo, vk) : person || p);   // a story's sentence has no person given: its noun, or the form's own person
          const was = a.persons.length ? ` (${wrong} is the ${a.persons.map(x => SENT_PERSON[x]).join(' / ')} form)` : '';
          if (p && SENT_PERSON[p]) add(`${right}, not ${wrong}: the subject is ${em(subject)}, so the verb takes the ${SENT_PERSON[p]} form${was}. ${em(b.verb.it)}: ${emForms(personOrder.map(x => b.verb.conj[x]), tn[j])}.`, 'persona-verbo');
        } else if (b.kind === 'art' && a.kind === 'art') {
          const next = tInfo[j + 1] && tInfo[j + 1].kind === 'noun' ? tInfo[j + 1] : null, noun = next ? em(sentNounPhrase(w, tInfo, j + 1)) : '';
          const wrongGender = next && next.g && SENT_ART[gn[i]][0] && SENT_ART[gn[i]][0] !== next.g;
          const rule = { "l'": 'goes before a vowel', lo: 'goes with masculine nouns starting with s + consonant, z, gn or ps', gli: 'goes with masculine plurals starting with a vowel, s + consonant or z',
                         il: 'goes with masculine nouns starting with a consonant', i: 'goes with masculine plurals starting with a consonant', la: 'goes with feminine nouns', le: 'goes with feminine plurals',
                         un: 'goes with masculine nouns', uno: 'goes with masculine nouns starting with s + consonant or z', una: 'goes with feminine nouns', "un'": 'goes with feminine nouns starting with a vowel' }[tn[j]];
          if (wrongGender) add(`${right}, not ${wrong}: ${em(next.key)} is ${next.g === 'f' ? 'feminine' : 'masculine'}${noun ? ` — ${noun}` : ''}.`, 'articolo');
          else add(`${right}, not ${wrong}: ${em(tn[j])} ${rule}${noun ? ` — ${noun}` : ''}.`, 'articolo');
        } else if (['a', 'di', 'da', 'in', 'su'].includes(tn[j]) && own(SENT_JOIN, gn[i]) && SENT_JOIN[gn[i]][0] === tn[j]) {
          const next = tInfo[j + 1] && tInfo[j + 1].kind === 'noun' ? em(sentNounPhrase(w, tInfo, j + 1)) : '';
          add(`${right}, not ${wrong}: no article here — just ${em(tn[j])}${next ? `: ${em(tn[j])} ${next}` : ''}.`, 'prep-art');
        } else if (b.kind === 'join' && (a.kind === 'join' || own(SENT_JOIN, gn[i]) || ['a', 'di', 'da', 'in', 'su'].includes(gn[i]))) {
          const [prep, art] = SENT_JOIN[tn[j]], next = tInfo[j + 1] && tInfo[j + 1].kind === 'noun' ? tInfo[j + 1] : null;
          // The article's own reason: a vowel for l', the noun's own start for lo / gli (amici: a vowel, not s + consonant), else gender and number
          const sound = next && ['lo', 'gli'].includes(art) ? LO_SOUNDS.find(([re]) => re.test(next.n)) : null;
          const reason = !next ? '' : art === "l'" ? ` — ${em(next.key)} starts with a vowel`
            : sound ? ` — ${em(next.n)} is masculine${art === 'gli' ? ' plural' : ''} and starts with ${sound[1]}`   // the gender too: le isole starts with a vowel as well
            : next.g ? ` — ${em(next.key)} is ${next.g === 'f' ? 'feminine' : 'masculine'}${next.plural ? ' plural' : ''}` : '';
          add(`${right}, not ${wrong}: ${em(tn[j])} = ${em(prep)} + ${em(art)}${reason}.`, 'prep-art');
        } else if (b.kind === 'noun' && a.kind === 'noun' && a.key === b.key && !b.plural && a.plural && j > 0 && ['ogni', 'qualche', 'nessun', "nessun'", 'nessuno', 'nessuna'].includes(tn[j - 1])) {
          add(`${right}, not ${wrong}: after ${em(tn[j - 1])} the noun stays singular${tn[j - 1] === 'qualche' ? ', though it means a few' : ''}.`);   // Questo e quello (Dec 2026)
        } else if (b.kind === 'noun' && a.kind === 'noun' && a.key === b.key && a.plural !== b.plural) {
          add(`${right}, not ${wrong}: ${b.plural ? 'plural' : 'singular'} here — ${em(b.item ? b.item.it : b.key)}${b.plural ? `, plural ${right}` : ''}.`);
        } else if (b.kind === 'join' && SENT_JOIN[tn[j]][1] === gn[i]) {
          // just the article, where Italian joins a preposition to it: ai bambini = a + i
          const [prep, art] = SENT_JOIN[tn[j]];
          add(`${right}, not ${wrong}: ${em(tn[j])} = ${em(prep)} + ${em(art)}${like && prep === 'a' ? ' — the person takes <em>a</em> (to)' : ''}.`, 'prep-art');
        } else if (gn[i].length > 2 && !(anchio && /^anch/.test(gn[i])) && sentEdit(gn[i], tn[j]) <= (tn[j].length > 5 ? 2 : 1)) {
          add(`Spelling: ${right}.`);
        }
      }
      // A preposition Italian doesn't use here (aspetto per l'autobus)
      for (const i of ins.slice(pairs)) if (card.rule && sentPrepOf(gn[i])) add(`${em(g[i].toLowerCase())} isn't needed here: ${card.rule}`);
      // An article before one family member (la mia sorella): the possessive, with no article in front of it in the answer
      for (const i of ins.slice(pairs)) {
        if (gInfo[i].kind !== 'art' || !gInfo[i + 1] || gInfo[i + 1].kind !== 'poss') continue;
        const j = tn.indexOf(gn[i + 1]);
        if (j >= 0 && (j === 0 || tInfo[j - 1].kind !== 'art')) add(`No article with one family member: ${em(w.slice(j, j + 2).join(' ').replace(/[.?!,]$/, '').toLowerCase())} — it comes back in the plural (${em('le mie sorelle')}), with ${em('loro')} (${em('il loro figlio')}), and with ${em('mamma')} or ${em('papà')}.`, 'possessivi');
      }
      // A missing article, or a missing non
      const sentJoin = ws => ws.map((x, i, a) => (i < a.length - 1 && !/'$/.test(x) ? `${x} ` : x)).join('').replace(/[.?!,]$/, '').toLowerCase();
      for (const j of del.slice(pairs)) {
        const nk = tInfo.findIndex((x, k) => k > j && x.kind === 'noun');
        if (tInfo[j].kind === 'art' && j > 0 && tInfo[j - 1].kind === 'det' && tInfo[j - 1].word === 'tutto' && nk > j)
          add(`Don't drop the article: ${em(sentJoin(w.slice(j - 1, nk + 1)))} — ${em('tutto')} takes the article after it.`, 'articolo');
        else if (tInfo[j].kind === 'art' && tInfo[j + 1] && tInfo[j + 1].kind === 'noun') add(`Don't drop the article: ${em(sentNounPhrase(w, tInfo, j + 1))}.`, 'articolo');
        else if (tInfo[j].kind === 'art' && tInfo[j + 1] && tInfo[j + 1].kind === 'adj' && tInfo[j + 2] && tInfo[j + 2].kind === 'noun')
          add(`Don't drop the article: ${em(w.slice(j, j + 3).join(' ').replace(/[.?!,]$/, '').toLowerCase())}.`, 'articolo');
        else if (tInfo[j].kind === 'art' && tn[j + 1] && SENT_POSSESSIVE.has(tn[j + 1]) && tInfo[j + 2] && tInfo[j + 2].kind === 'noun')
          add(`Don't drop the article: ${em(sentNounPhrase(w, tInfo, j + 2))} — possessives take the article in Italian (only a single family member goes without: ${em('mia madre')}).`, 'possessivi');
        else if (tInfo[j].kind === 'art' && tn[j + 1] === 'loro')
          add(`Don't drop the article: ${em(w.slice(j, j + 3).join(' ').replace(/[.?!,]$/, '').toLowerCase())} — ${em('loro')} always takes it, even for family (${em('il loro padre')}).`, 'possessivi');
        else if (card.rule && sentPrepOf(tn[j])) add(`Missing ${em(w[j].replace(/[.?!,]$/, '').toLowerCase())}: ${card.rule}`);
        else if (card.swapRule && card.swapKeys && card.swapKeys.includes(tn[j]) && !swapSaid) { add(`Missing ${em(w[j].replace(/[.?!,]$/, '').toLowerCase())}: ${card.swapRule}`); swapSaid = true; }
        else if (tn[j] === 'non' && tn.slice(j + 1).some(x => DET_NEG.has(x)))   // non vedo niente: both
          add(`Don't drop ${em('non')}: with ${em(tn.slice(j + 1).find(x => DET_NEG.has(x)))} after the verb, Italian keeps ${em('non')} as well — ${em(sentJoin(w.slice(j)))}.`);
        else if (tn[j] === 'non') add(`${em('non')}, right before the verb, makes it negative.`);
        else if (like && (tn[j] === 'a' || (own(SENT_JOIN, tn[j]) && SENT_JOIN[tn[j]][0] === 'a'))) {
          let k = j + 1;
          while (k < w.length && tInfo[k].kind !== 'noun' && !['me', 'te', 'lui', 'lei', 'noi', 'voi', 'loro'].includes(tn[k]) && k - j < 3) k++;
          add(`The person takes ${em('a')} (<em>to</em>): ${em(w.slice(j, k + 1).join(' ').replace(/[.?!,]$/, '').toLowerCase())}.`, 'mi-piace');
        }
      }
    }
    return why;
  }
  function sentEdit(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  // Verbs that sentences use but that aren't drilled as cards: bastare and importare come
  // up as verbs like piacere (mi basta, non mi importa); as conjugation cards they'd mean
  // "I am enough" or "I import". The sentence engine knows their forms all the same.
  const SENT_EXTRA_VERBS = [
    { it: 'bastare', en: 'to be enough', conj: { io: 'basto', tu: 'basti', lui: 'basta', noi: 'bastiamo', voi: 'bastate', loro: 'bastano' } },
    { it: 'importare', en: 'to matter', conj: { io: 'importo', tu: 'importi', lui: 'importa', noi: 'importiamo', voi: 'importate', loro: 'importano' } },
    { it: 'succedere', en: 'to happen', conj: { io: 'succedo', tu: 'succedi', lui: 'succede', noi: 'succediamo', voi: 'succedete', loro: 'succedono' } },
    { it: 'capitare', en: 'to happen', conj: { io: 'capito', tu: 'capiti', lui: 'capita', noi: 'capitiamo', voi: 'capitate', loro: 'capitano' } },
    { it: 'occorrere', en: 'to be needed', conj: { io: 'occorro', tu: 'occorri', lui: 'occorre', noi: 'occorriamo', voi: 'occorrete', loro: 'occorrono' } },
    { it: 'spettare', en: 'to be up to', conj: { io: 'spetto', tu: 'spetti', lui: 'spetta', noi: 'spettiamo', voi: 'spettate', loro: 'spettano' } }
  ];
  const SENT_EXTRA_FORMS = new Map(SENT_EXTRA_VERBS.flatMap(v => [v.it, ...Object.values(v.conj)].map(f => [f, v])));
  function sentenceSegments(text) {
    const idx = storyIndex();
    return storySegments(SENTENCE_CH, text).map(sg => {
      if (!sg.unknown) return sg;
      const lower = sg.text.toLowerCase();
      if (SENT_EXTRA_FORMS.has(lower)) return { text: sg.text, ref: `extra:${SENT_EXTRA_FORMS.get(lower).it}` };
      const ref = sentencePluralNoun(lower, idx);
      return ref ? { text: sg.text, ref } : sg;
    });
  }

  // ===== Where a word comes from: origin marks on the card's back (Dec 2026) =====
  // Chosen with Nassim on the canvas "Il Mazzo — where the word comes from" (41f4d113-fac9-4adc-9ee1-f5546293b51d):
  // a coloured drawing in a small round seal for each language, at most two (where the word began → the
  // language that brought it to Italian; Latin is never a route), sitting on the rule above the note, with a
  // label in mono capitals. A word that goes back to Latin also shows "From the same Latin, in English": up to
  // three English relatives that its note names, each tagged direct (straight from Latin) or via French,
  // Italian…. No icon for that line (Nassim). The data was read from each word's own note (Dec 2026); a word
  // whose note names no language has no line here and shows no marks.
  const ORIGIN_NAMES = { latin: 'Latin', greek: 'Greek', french: 'French', germanic: 'Germanic', arabic: 'Arabic', english: 'English',
    spanish: 'Spanish', persian: 'Persian', celtic: 'Celtic', americas: 'The Americas', turkish: 'Turkish', chinese: 'Chinese',
    far: 'Farther afield', unknown: 'Nobody knows', named: 'Named after', sound: 'A sound', roundtrip: 'Round trip', dutch: 'Dutch' };
  // → data.js: ORIGIN_ICONS
  const ORIGIN_KIND = { nouns: 'n', verbs: 'v', irregular: 'v', presente: 'v', adjectives: 'a', avverbi: 'd' };
  const ORIGIN_SECTIONS = { n: ['nouns'], v: ['verbs', 'irregular'], a: ['adjectives'], d: ['avverbi'] };
  // → data.js: ORIGINS_TEXT
  const ORIGINS = (() => {
    const o = { n: new Map(), v: new Map(), a: new Map(), d: new Map() };
    for (const line of ORIGINS_TEXT.split('\n')) {
      if (!line.trim()) continue;
      const [kind, key, marks = '', label = '', en = '', word = '', routeWord = ''] = line.split('|');
      o[kind].set(key, { marks: marks ? marks.split(' ') : [], label, word, routeWord,
                         en: en ? en.split(',').map(x => { const [w, r = ''] = x.split(':'); return [w, r]; }) : [] });
    }
    return o;
  })();
  function originOf(card) {
    const kind = card && ORIGIN_KIND[card.subject || subject];
    return kind && card.noun != null ? ORIGINS[kind].get(String(card.noun)) || null : null;
  }
  function originLabel(o) { return o.label || o.marks.map(m => ORIGIN_NAMES[m]).join(' · via '); }
  function originSealHTML(m, extra = '') {
    return `<span class="origin-seal${extra}" title="${ORIGIN_NAMES[m]}"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">${ORIGIN_ICONS[m]}</svg></span>`;
  }
  const ROUTE_SEAL = { german: 'germanic', norse: 'germanic' };   // routes with no seal of their own wear their family's
  // A relative's way in (Dec 11 2026, Nassim chose B3 of the canvas "Il Mazzo — naming the language on the English chips",
  // 16oPg5ZxP4qHhFfBybED8t: the seal alone was too small to tell, and German shares the Germanic helmet): the seal, then a
  // small VIA stacked over the language's name, the two lines no taller than the seal; "via" on every chip, the source's
  // own included (Nassim: "just say via for all of them"). A route with no seal of its own (Portuguese) has the words alone.
  function originWayHTML(code, name) {
    const seal = ORIGIN_ICONS[code] ? `<span class="origin-chip-seal"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">${ORIGIN_ICONS[code]}</svg></span>` : '';
    return `${seal}<span class="origin-way"><span class="origin-way-via"> via</span> <span class="origin-way-lang">${escapeHTML(name)}</span></span>`;
  }
  function originRouteHTML(route) { return originWayHTML(ROUTE_SEAL[String(route).toLowerCase()] || String(route).toLowerCase(), route); }
  // The word's journey (Dec 11 2026, Nassim chose G1 of the canvas "Il Mazzo — the route's word on the fork",
  // U4L1BL3AJcQguak3UKkmFd, after B3's fork and F's stop on both roads): one road, left to right — where the word began (a large
  // seal, its language, the word), the language it came through when it took one (the same seal size, its name, its word),
  // then ITALIAN over the word. Under a dashed rule, the English words from the same source, each with the seal of the way it
  // came: the route's (French, Italian, Dutch…), or the source's own when it came straight from it. Every card has the road;
  // the English line only when there are relatives. The Italian names the dictionary word (the infinitive, the adjective's own form).
  const ORIGIN_ARROW = '<svg class="origin-arrow" viewBox="0 0 34 12" fill="none" aria-hidden="true" focusable="false"><path d="M2 6H31M26 2l5 4-5 4"></path></svg>';
  function originStopHTML(mark, lbl, sub, word, route) {
    return `<div class="origin-stop${route ? ' is-route' : ''}">${originSealHTML(mark)}<span class="origin-lbl">${escapeHTML(lbl)}</span>${
      sub ? `<span class="origin-sub">${escapeHTML(sub)}</span>` : ''}${word ? `<span class="origin-word${route ? ' is-route' : ''}">${escapeHTML(word)}</span>` : ''}</div>`;
  }
  function originHTML(card) {
    const o = originOf(card);
    if (!o || !o.marks.length) return '';
    const [src, route] = o.marks;
    // the label's first part names the source; the rest names the route (via Provençal, via Hindi and English) or, alone, adds a word on it (perhaps Arabic)
    const full = originLabel(o), cut = full.indexOf(' · ');
    const srcLbl = cut > 0 ? full.slice(0, cut) : full, rest = cut > 0 ? full.slice(cut + 3) : '';
    const kind = ORIGIN_KIND[card.subject || subject];
    const word = kind === 'v' || kind === 'a' ? String(card.noun) : String(card.italian || card.noun);
    const road = originStopHTML(src, srcLbl, route ? '' : rest, o.word) + ORIGIN_ARROW
      + (route ? originStopHTML(route, rest ? rest.replace('via ', '') : ORIGIN_NAMES[route], '', o.routeWord, true) + ORIGIN_ARROW : '')
      + `<div class="origin-it"><span class="origin-lbl">Italian</span><i lang="it">${escapeHTML(word).replace(/^([^\s&]+(?:&#39;|'))/, '$1<wbr>')}</i></div>`;   // l'albicocca may break after l'
    // a relative straight from the source wears the source's seal and its name as the road gives it (via Latin, via Frankish,
    // via Greek + Latin); one named after someone or somewhere names them (via Italy, via the Angles). A source that is no
    // language (unknown, sound, roundtrip) routes every relative: validateOrigins checks.
    const srcName = src === 'named' ? o.word || 'the name' : srcLbl.replace(/^(probably|perhaps) /i, '').split(',')[0];
    const chips = o.en.map(([w, r]) => `<span class="origin-chip" lang="en"><em>${escapeHTML(w)}</em><span class="origin-tag ${r ? 'via' : 'direct'}">${
      r ? originRouteHTML(r) : originWayHTML(src, srcName)}</span></span>`).join('');
    const english = o.en.length ? `<div class="origin-en"><span class="origin-en-lbl">English</span><span class="origin-chips">${chips}</span></div>` : '';
    return `<div class="origin journey"><div class="origin-road">${road}</div>${english}${synonymsHTML(card)}</div>`;
  }
  // Synonyms (Dec 2026, Nassim chose B of the canvas "Il Mazzo — exact synonyms on the card's back",
  // DYefixMUGoaw16XRxqmtCz, without its speaker): under the journey, after a dashed rule as the English has, SAME AS
  // and a chip for each word that means the same in the card's sense. A chip names the word as the Italian stop does
  // (a noun with its article, the infinitive, the adjective's own form): the deck's own synonyms first, read both
  // ways, then those outside the deck. Which words count: see SYNONYMS.
  // → data.js: SYNONYMS, SYNONYMS_ELSEWHERE
  const SYNONYM_OF = (() => {
    const m = { n: new Map(), v: new Map(), a: new Map(), d: new Map() };
    const add = (kind, key, x) => { if (!m[kind].has(key)) m[kind].set(key, []); m[kind].get(key).push(x); };
    for (const [kind, groups] of Object.entries(SYNONYMS)) for (const g of groups) for (const k of g) for (const x of g) if (x !== k) add(kind, k, { deck: x });
    for (const line of SYNONYMS_ELSEWHERE.split('\n')) {
      const [kind, key, ...words] = line.trim().split('|');
      if (key && m[kind]) for (const w of words) add(kind, key, w);
    }
    return m;
  })();
  // Each chip carries its English (Dec 2026, Nassim: hover a synonym for the translation the app already uses), shown
  // by the gloss slip (data-gloss="own"): a deck card's word, its card's English; a word outside the deck means
  // what this card means, so this card's English.
  function synonymsOf(card) {   // [{ word, en }]: the words as the chips name them, and their English
    const kind = card && ORIGIN_KIND[card.subject || subject];
    if (!kind || card.noun == null) return [];
    const here = synonymEnglish(kind, String(card.noun));
    return (SYNONYM_OF[kind].get(String(card.noun)) || []).map(x => {
      if (typeof x !== 'string') return { word: synonymWord(kind, x.deck), en: synonymEnglish(kind, x.deck) };
      const key = synonymKeyOf(kind, x);
      return { word: x, en: key != null ? synonymEnglish(kind, key) : here };
    });
  }
  function synonymWord(kind, key) {
    if (kind === 'n') { const n = NOUN_ITEMS.find(x => x.noun === key); return n ? n.it : key; }
    if (kind === 'd') { const p = AVV_BY_KEY.get(key); return p ? p.it : key; }
    return key;
  }
  function synonymEnglish(kind, key) {   // the deck's English for a card
    const x = kind === 'n' ? NOUN_ITEMS.find(n => n.noun === key) : kind === 'v' ? verbData.find(v => v.it === key) || irregularVerbData.find(v => v.it === key)
      : kind === 'a' ? adjData.find(a => a.it === key) : AVV_BY_KEY.get(key);
    return x ? x.en : '';
  }
  let synonymKeys = null;   // kind|word as a chip shows it → the deck card's key
  function synonymKeyOf(kind, word) {
    if (!synonymKeys) {
      synonymKeys = new Map();
      const put = (k, w, key) => { if (!synonymKeys.has(`${k}|${w}`)) synonymKeys.set(`${k}|${w}`, key); };
      for (const n of NOUN_ITEMS) put('n', n.it, n.noun);
      for (const v of verbData.concat(irregularVerbData)) put('v', v.it, v.it);
      for (const a of adjData) put('a', a.it, a.it);
      for (const p of AVV_DATA) put('d', p.it, p.key);
    }
    return synonymKeys.get(`${kind}|${word}`);
  }
  function synonymsHTML(card) {
    const words = synonymsOf(card);
    if (!words.length) return '';
    const chips = words.map(w => `<span class="origin-chip origin-same-chip" lang="it" data-gloss="own" data-gloss-en="${escapeHTML(w.en)}"><em>${escapeHTML(w.word)}</em></span>`).join('');
    return `<div class="origin-same"><span class="origin-same-lbl">Also</span><span class="origin-chips">${chips}</span></div>`;
  }
  // The note with its origin above it: used by every reveal (typed, I was right)
  function noteBlockHTML(card) {
    const origin = originHTML(card);
    return origin + (card.note ? `<div class="feedback-note${origin ? ' after-origin' : ''}">${card.note}</div>` : '');
  }

  (function validateSubjects() {
    // Its findings are kept on the window (MAZZO_DATA_FINDINGS, each console.warn's arguments). The tests boot the app
    // hundreds of times with the same data, so their harness hands each later window the first one's findings to
    // report again instead of checking afresh (Dec 2026: 4% of all test time); a real page always checks
    const given = window.MAZZO_DATA_FINDINGS;
    if (Array.isArray(given)) { for (const a of given) window.console.warn(...a); return; }
    const findings = window.MAZZO_DATA_FINDINGS = [];
    const console = { warn: (...a) => { findings.push(a); window.console.warn(...a); } };   // every finding below, kept as it's said
    function check(name, items, themes, order) {
      const keys = new Set(items.map(n => n.noun));
      const themed = new Set();
      const dupes = [];
      for (const th of themes) {
        const seen = new Set();
        for (const k of th.nouns) {
          if (seen.has(k)) dupes.push(`${th.key}: ${k}`);
          seen.add(k);
          themed.add(k);
        }
      }
      const missing = [...keys].filter(k => !themed.has(k));
      const extra = [...themed].filter(k => !keys.has(k));
      if (missing.length) console.warn(`[${name}] uncategorised:`, missing);
      if (extra.length) console.warn(`[${name}] unknown keys in themes:`, extra);
      if (dupes.length) console.warn(`[${name}] duplicates within a theme:`, dupes);
      const ranked = new Set(order);
      const unranked = [...keys].filter(k => !ranked.has(k));
      const stray = order.filter(k => !keys.has(k));
      if (unranked.length) console.warn(`[${name}] without a frequency rank:`, unranked);
      if (stray.length) console.warn(`[${name}] ranked keys not in the data:`, stray);
    }
    check('nouns', NOUN_ITEMS, NOUN_THEMES, NOUN_FREQUENCY_ORDER);
    check('verbs', VERB_ITEMS, VERB_THEMES, VERB_FREQUENCY_ORDER);
    check('irregular', IRREG_ITEMS, IRREG_THEMES, IRREG_FREQUENCY_ORDER);
    // Participi: every verb in the deck once, its English prompt its own; the merged order holds every verb
    check('participi', PP_ITEMS, PP_THEMES, PP_ORDER);
    { const infs = [...verbData, ...irregularVerbData].map(v => v.it), have = new Set(PP_ITEMS.map(n => n.inf));
      const without = infs.filter(i => !have.has(i)), unordered = infs.filter(i => !VERB_ALL_ORDER.includes(i));
      if (without.length) console.warn('[participi] verbs without a participle card:', without);
      if (unordered.length || VERB_ALL_ORDER.length !== infs.length) console.warn('[participi] VERB_ALL_ORDER is out of step with the verbs:', unordered);
      const en = PP_ITEMS.map(n => n.phrase.en);
      if (new Set(en).size !== en.length) console.warn('[participi] an English prompt twice:', en.filter((x, i) => en.indexOf(x) !== i));
      // The patterns: every essere card in one, each verb in one only, every example a verb of its own pattern with its [helper + participle]
      const patVerbs = PP_PATTERNS.flatMap(p => p.verbs), noPattern = PP_ITEMS.filter(n => n.pp.essere && !PP_PATTERN_OF[n.inf]).map(n => n.inf);
      if (noPattern.length) console.warn('[participi] essere cards without a pattern:', noPattern);
      if (new Set(patVerbs).size !== patVerbs.length) console.warn('[participi] a verb in two patterns:', patVerbs.filter((v, i) => patVerbs.indexOf(v) !== i));
      const strays = patVerbs.filter(v => !have.has(v)), badEg = PP_PATTERNS.flatMap(p => p.eg.filter(([v, it]) => !p.verbs.includes(v) || !/\[[^\]]+\]/.test(it)).map(e => `${p.key}: ${e[1]}`));
      if (strays.length) console.warn('[participi] pattern verbs without a card:', strays);
      if (badEg.length) console.warn('[participi] pattern examples off their verbs:', badEg); }
    check('adjectives', ADJ_ITEMS, ADJ_THEMES, ADJ_FREQUENCY_ORDER);
    check('phrases', PHRASE_ITEMS, PHRASE_THEMES, PHRASE_ORDER);
    check('prepositions', PREP_ITEMS, PREP_THEMES, PREP_ORDER);
    for (const n of PREP_ITEMS) {
      const unknown = [n.it, ...(n.pl ? [n.pl.it] : [])].flatMap(x => sentenceSegments(x).filter(sg => sg.unknown).map(sg => sg.text));
      if (unknown.length) console.warn(`[prepositions] "${n.it}": words not in the deck:`, unknown);
    }
    if (new Set(PREP_ITEMS.map(n => n.noun)).size !== PREP_ITEMS.length) console.warn('[prepositions] two cards share a key');
    // Noun notes: each for a real noun, and none clashing with a note a noun already has
    for (const k of Object.keys(NOUN_NOTES)) {
      const n = NOUN_ITEMS.find(x => x.noun === k);
      if (!n) console.warn(`[nouns] a note for "${k}", which isn't a noun in the deck`);
      else if (n.note !== NOUN_NOTES[k]) console.warn(`[nouns] "${k}" has a note of its own already`);
    }
    check('avverbi', AVV_ITEMS, AVV_THEMES, AVV_ORDER);
    if (new Set(AVV_ITEMS.map(n => n.en)).size !== AVV_ITEMS.length) console.warn('[avverbi] an English prompt twice');
    if (new Set(AVV_ITEMS.map(n => n.it)).size !== AVV_ITEMS.length) console.warn('[avverbi] an Italian word twice');
    // Possessivi: every word of every accepted answer in the deck; no phrase, and no English prompt, twice
    check('possessives', POSS_ITEMS, POSS_THEMES, POSS_ORDER);
    for (const n of POSS_ITEMS) {
      const unknown = [n.it, ...n.phrase.itAlts, ...(n.pl ? [n.pl.it, ...n.pl.itAlts] : [])].flatMap(x => sentenceSegments(x).filter(sg => sg.unknown).map(sg => sg.text));
      if (unknown.length) console.warn(`[possessives] "${n.it}": words not in the deck:`, unknown);
    }
    const possEn = POSS_ITEMS.flatMap(n => [n.en, ...(n.pl ? [n.pl.en] : [])]);
    if (new Set(POSS_ITEMS.map(n => n.noun)).size !== POSS_ITEMS.length) console.warn('[possessives] two cards share a key');
    if (new Set(possEn).size !== possEn.length) console.warn('[possessives] an English prompt twice:', possEn.filter((x, i) => possEn.indexOf(x) !== i));
    // Questo e quello: every word of every accepted answer in the deck; no phrase, and no English prompt, twice
    check('determinanti', DET_ITEMS, DET_THEMES, DET_ORDER);
    for (const n of DET_ITEMS) {
      const unknown = [n.it, ...n.phrase.itAlts, ...(n.pl ? [n.pl.it, ...n.pl.itAlts] : [])].flatMap(x => sentenceSegments(x).filter(sg => sg.unknown).map(sg => sg.text));
      if (unknown.length) console.warn(`[determinanti] "${n.it}": words not in the deck:`, unknown);
    }
    const detEn = DET_ITEMS.flatMap(n => [n.en, ...(n.pl ? [n.pl.en] : [])]);
    if (new Set(DET_ITEMS.map(n => n.noun)).size !== DET_ITEMS.length) console.warn('[determinanti] two cards share a key');
    if (new Set(detEn).size !== detEn.length) console.warn('[determinanti] an English prompt twice:', detEn.filter((x, i) => detEn.indexOf(x) !== i));
    const detBare = DET_THEME_DEFS.filter(([k]) => !DET_TOPIC_NOTES[k]).map(([k]) => k);
    if (detBare.length) console.warn('[determinanti] topics without a note:', detBare);
    // Si dice così: no card, and no English prompt, twice; each topic has its note and its Why line
    check('sidice', SIDICE_ITEMS, SIDICE_THEMES, SIDICE_ORDER);
    if (new Set(SIDICE_ITEMS.map(n => n.noun)).size !== SIDICE_ITEMS.length) console.warn('[sidice] two cards share a key');
    const sdEn = SIDICE_ITEMS.map(n => n.en);
    if (new Set(sdEn).size !== sdEn.length) console.warn('[sidice] an English prompt twice:', sdEn.filter((x, i) => sdEn.indexOf(x) !== i));
    const sdBare = SIDICE_THEME_DEFS.filter(([k]) => !SIDICE_TOPICS[k] || !SIDICE_TOPICS[k].note || !SIDICE_TOPICS[k].swap).map(([k]) => k);
    if (sdBare.length) console.warn('[sidice] topics without a note or a Why line:', sdBare);
    // Mi piace: every word of every accepted answer in the deck; no sentence or English prompt twice
    check('mipiace', MIPIACE_ITEMS, MIPIACE_THEMES, MIPIACE_ORDER);
    for (const n of MIPIACE_ITEMS) {
      const unknown = [n.it, ...n.phrase.itAlts].flatMap(s => sentenceSegments(s).filter(sg => sg.unknown).map(sg => sg.text));
      if (unknown.length) console.warn(`[mipiace] "${n.it}": words not in the deck:`, unknown);
    }
    if (new Set(MIPIACE_ITEMS.map(n => n.en.toLowerCase())).size !== MIPIACE_ITEMS.length) console.warn('[mipiace] two sentences share an English prompt');
    const noLevel = RACCONTI.filter(s => !RACCONTI_LEVELS.some(([level]) => level === s.level)).map(s => s.id);
    if (noLevel.length) console.warn('[racconti] no section for their level, so not on the contents:', noLevel);
    for (const s of RACCONTI) {   // every word of every story reads as something: a deck item, a small word, a name, or the story's own
      const unknown = [];
      for (const para of s.paragraphs) if (para !== '---') for (const sg of storySegments(s, para)) if (sg.unknown) unknown.push(sg.text);
      if (unknown.length) console.warn(`[racconti] ${s.id}: words with no reading:`, unknown);
      const bad = [...Object.values(s.senses), ...Object.values(s.glossary).map(k => `story:${k}`)].filter(ref => { const [k, key] = splitRef(ref); return k !== 'name' && !raccontoInfo(s, ref, key); });
      if (bad.length) console.warn(`[racconti] ${s.id}: readings pointing nowhere:`, bad);
    }
    const phraseNoNote = PHRASE_ITEMS.filter(n => !n.note).map(n => n.noun);
    if (phraseNoNote.length) console.warn('[phrases] without a note:', phraseNoNote);
    const badKeys = phraseData.filter(p => !/^[a-z-]+$/.test(p.key)).map(p => p.key);
    if (badKeys.length) console.warn('[phrases] keys must be plain a-z and hyphens:', badKeys);
    const badForms = adjData.filter(a => !ADJ_FORMS[a.it] || ADJ_FORMS[a.it].length !== ({ '4': 4, '2': 2, inv: 1 })[a.type] || ADJ_FORMS[a.it][0] !== a.it).map(a => a.it);
    if (badForms.length) console.warn('[adjectives] forms missing or inconsistent:', badForms);
    const noNote = ADJ_ITEMS.filter(n => !n.note).map(n => n.noun);
    if (noNote.length) console.warn('[adjectives] without a note:', noNote);
    const strayNotes = Object.keys(VERB_NOTES).filter(k => !verbData.some(v => v.it === k));
    if (strayNotes.length) console.warn('[verbs] notes for unknown verbs:', strayNotes);
    const strayIrr = Object.keys(IRREG_NOTES).filter(k => !irregularVerbData.some(v => v.it === k));
    if (strayIrr.length) console.warn('[irregular] notes for unknown verbs:', strayIrr);
    const overlap = irregularVerbData.filter(v => verbData.some(r => r.it === v.it)).map(v => v.it);
    if (overlap.length) console.warn('[irregular] also in the regular deck:', overlap);
  })();

  // ===== Il Mazzo — Italian flip cards. Subjects (nouns or verbs) are chosen
  // at the top of the setup screen =====
  // Switching swaps the engine's data (items, themes, ranking) and its saved
  // progress and associations. Each subject keeps its own selection, subset
  // settings and direction while the page is open.
  // ===== Frequency bands (Nov 2026) =====
  // Adjectives, the small words and both verb sections are grouped by how common they are — the 50 most
  // common, the next 50, and so on (the irregular verbs, only 50 in all, 25 at a time) — by the same
  // frequency order the "most common" deck size uses. Their topic lists (ADJ_THEMES, AVV_THEMES,
  // VERB_THEMES, IRREG_THEMES) stay as data. Any word without a rank goes in the last band.
  function frequencyBands(items, order, size = 50) {
    const keys = new Set(items.map(n => n.noun)), ranked = order.filter(k => keys.has(k)), seen = new Set(ranked);
    const all = [...ranked, ...items.map(n => n.noun).filter(k => !seen.has(k))], bands = [];
    for (let i = 0; i < all.length; i += size) {
      const end = all.length - (i + size) < size / 5 ? all.length : i + size;   // a tail of a few joins the band before (Dec 2026: Avverbi's 303 end 251–303)
      const nouns = all.slice(i, end), last = end >= all.length;
      bands.push({ key: `freq${bands.length + 1}`, label: `${i + 1}–${i + nouns.length}`, nouns, band: true,
                   en: i === 0 ? `the ${nouns.length} most common` : last && nouns.length < size ? `the last ${nouns.length}` : `the next ${nouns.length}` });
      if (last) break;
    }
    return bands;
  }
  const ADJ_BANDS = frequencyBands(ADJ_ITEMS, ADJ_FREQUENCY_ORDER);
  const AVV_BANDS = frequencyBands(AVV_ITEMS, AVV_ORDER);
  const VERB_BANDS = frequencyBands(VERB_ITEMS, VERB_FREQUENCY_ORDER);
  const IRREG_BANDS = frequencyBands(IRREG_ITEMS, IRREG_FREQUENCY_ORDER, 25);
  // Presente (Dec 2026): both verb lists in one section, under two headings — each keeping its own bands (a hand card
  // says which: handEn) — the most common of the 250 first (VERB_ALL_ORDER)
  const PRESENTE_ITEMS = [...VERB_ITEMS, ...IRREG_ITEMS];
  const PRESENTE_THEMES = [
    ...VERB_BANDS.map(b => ({ ...b, group: 'regolari', handEn: `regular · ${b.en}` })),
    ...IRREG_BANDS.map(b => ({ ...b, key: b.key.replace('freq', 'irr'), group: 'irregolari', handEn: `irregular · ${b.en}` }))
  ];
  const PRONOUN_GROUPS = [...PRON_GROUPS.slice(0, 2), ['contrario', 'Al contrario', 'backwards verbs'], ...PRON_GROUPS.slice(2)];
  // Three phrases are in both lists (come stai?, come sta?, come ti chiami?): one card each, taking either list's answers
  const EXPRESSION_ITEMS = (() => {
    const phrase = new Map(PHRASE_ITEMS.map(n => [n.noun, n])), both = new Set(SIDICE_ITEMS.map(n => n.noun)), join = (a, b) => [...new Set([...a, ...b])];
    return [...SIDICE_ITEMS.map(n => {
      const o = phrase.get(n.noun);
      return !o ? n : { ...n, phrase: { ...n.phrase, reg: o.phrase.reg, itAlts: join(n.phrase.itAlts, o.phrase.itAlts), enAlts: join(n.phrase.enAlts, [...o.phrase.en.split(' / '), ...o.phrase.enAlts]) } };
    }), ...PHRASE_ITEMS.filter(n => !both.has(n.noun))];
  })();
  const SUBJECTS = {
    nouns: {
      kind: 'noun', panel: 'plurale', map: true,   // Le regole: Il plurale (Dec 2026)
      switchLabel: 'Nouns', title: 'Nouns', subtitle: 'Il Mazzo · Articolo Determinativo',
      setupTitle: 'Choose your nouns',
      setupSub: 'Pick from the map below — tap a topic for its nouns, weakest first, and put any of them in your deck — or use the quick picks. Each noun adds 1 card. The answer must include the article — <em>la stazione</em>, not just <em>stazione</em>.',
      itemWord: 'noun', itemWords: 'nouns',
      items: NOUN_ITEMS, themes: NOUN_THEMES, frequency: NOUN_FREQUENCY_ORDER,
      statsKeys: { 'en-it': 'sostantivi-stats-v1', 'it-en': 'sostantivi-stats-iten-v1', listen: 'sostantivi-stats-listen-v1' }, statsFormat: 'noun',
      assocKey: 'sostantivi-assoc-v1'
    },
    verbs: {
      kind: 'verb', panel: 'endings', map: true, doneWord: 'regulars', chipOrder: 'frequency',
      switchLabel: 'Regular verbs', title: 'Regular verbs', subtitle: 'Il Mazzo · Presente Indicativo',
      setupTitle: 'Choose your regular verbs',
      setupSub: 'Verbs that follow the -are, -ere and -ire patterns in the present tense (a few, like <em>vivere</em> and <em>correre</em>, turn irregular in other tenses). Pick a practice mode — full conjugations or just the infinitive — then tap verbs, choose a group, or use the quick picks.',
      itemWord: 'verb', itemWords: 'verbs',
      items: VERB_ITEMS, themes: VERB_BANDS, frequency: VERB_FREQUENCY_ORDER,
      // 'verbi-regolari-stats' is the verb game's original key and format, so its
      // history carries over (the verb game stored both directions there)
      statsKeys: { 'en-it': 'verbi-regolari-stats', 'it-en': 'verbi-regolari-stats-iten', listen: 'verbi-regolari-stats-listen' }, statsFormat: 'verb',
      assocKey: 'verbi-regolari-assoc-v1'
    },
    irregular: {
      kind: 'verb', panel: 'irregular', map: true, doneWord: 'irregulars', chipOrder: 'frequency', conjPopout: true,
      switchLabel: 'Irregular verbs', title: 'Irregular verbs', subtitle: 'Il Mazzo · Presente Indicativo',
      setupTitle: 'Choose your irregular verbs',
      setupSub: 'The 50 most common verbs whose present tense breaks the regular patterns. Pick a practice mode — full conjugations or just the infinitive — then tap verbs, choose a pattern or topic, or use the quick picks.',
      itemWord: 'verb', itemWords: 'verbs',
      items: IRREG_ITEMS, themes: IRREG_BANDS, frequency: IRREG_FREQUENCY_ORDER,
      statsKeys: { 'en-it': 'verbi-irregolari-stats', 'it-en': 'verbi-irregolari-stats-iten', listen: 'verbi-irregolari-stats-listen' }, statsFormat: 'verb',
      assocKey: 'verbi-irregolari-assoc-v1'
    },
    // Dec 2026: the present tense, regular and irregular together. Their history stays in verbs' and irregular's
    // stores (parts): those two stay sections, for their data and for Ripasso cards saved before, but leave the menus
    presente: {
      kind: 'verb', panel: 'presente', map: true, doneWord: 'verbs', chipOrder: 'frequency', conjPopout: true, parts: ['verbs', 'irregular'],
      themeGroups: [['regolari', 'Regolari', '-are, -ere, -ire'], ['irregolari', 'Irregolari', 'essere, avere, fare…']],
      switchLabel: 'Present tense', title: 'Present tense', subtitle: 'Il Mazzo · Presente Indicativo',
      setupTitle: 'Choose your verbs',
      setupSub: 'The present tense: the regular verbs, which follow <em>-are</em>, <em>-ere</em> and <em>-ire</em>, and the irregular ones. Pick a practice mode — full conjugations or just the infinitive — then add verbs from the map.',
      itemWord: 'verb', itemWords: 'verbs',
      items: PRESENTE_ITEMS, themes: PRESENTE_THEMES, frequency: VERB_ALL_ORDER
    },
    // Dec 2026: the past participle with its helper (ho preso, sono andato) — the passato prossimo's first step
    participi: {
      kind: 'phrase', panel: 'participi', map: true, participi: true, doneWord: 'participles', chipOrder: 'frequency', themeGroups: PP_GROUPS,
      switchLabel: 'Past participles', title: 'Past participles', subtitle: 'Il Mazzo · Passato Prossimo',
      setupTitle: 'Choose your verbs',
      setupSub: "The past participle with its helper: <em>I've taken</em> is <em>ho preso</em>, <em>I've gone</em> is <em>sono andato</em>. The map groups the verbs by how the participle is made — the regular endings, the irregular families — and the ones that take <em>essere</em>.",
      itemWord: 'verb', itemWords: 'verbs',
      items: PP_ITEMS, themes: PP_THEMES, frequency: PP_ORDER,
      statsKeys: { 'en-it': 'participi-stats-v1', 'it-en': 'participi-stats-iten-v1', listen: 'participi-stats-listen-v1' }, statsFormat: 'noun',
      assocKey: 'participi-assoc-v1'
    },
    // Verbs like piacere, drilled: natural English in, the Italian turned round out (the
    // word for word after); Why explains a slip. Sentence cards, like Scrittura's.
    mipiace: {
      kind: 'phrase', sentences: true, panel: 'mipiace', map: true, doneWord: 'sentences', chipOrder: 'level',
      switchLabel: 'Backwards verbs', title: 'Backwards verbs', subtitle: 'Il Mazzo · Verbs that work backwards',
      setupTitle: 'Choose your sentences',
      setupSub: 'In English the person does the verb — <em>I like coffee</em>. With these verbs the thing does it, and the person goes in the pronoun: <em>mi piace il caffè</em>, the coffee pleases me. Each card gives the natural English; you write the Italian the other way round. The word for word shows after you answer, and <em>Why</em> explains any slip.',
      itemWord: 'sentence', itemWords: 'sentences',
      items: MIPIACE_ITEMS, themes: MIPIACE_THEMES, frequency: MIPIACE_ORDER,
      statsKeys: { 'en-it': 'mipiace-stats-v1', 'it-en': 'mipiace-stats-iten-v1', listen: 'mipiace-stats-listen-v1' }, statsFormat: 'noun',
      assocKey: 'mipiace-assoc-v1'
    },
    adjectives: {
      kind: 'adjective', panel: 'agreement', map: true, doneWord: 'adjectives',
      switchLabel: 'Adjectives', title: 'Adjectives', subtitle: 'Il Mazzo · Genere e Numero',
      setupTitle: 'Choose your adjectives',
      setupSub: 'Tap any adjective to toggle it — or click and drag to paint a selection. In <em>Dictionary form</em>, type the masculine <em>or</em> feminine singular (<em>piccolo</em> and <em>piccola</em> both count); <em>All forms</em> asks for every gender and number.',
      itemWord: 'adjective', itemWords: 'adjectives',
      items: ADJ_ITEMS, themes: ADJ_BANDS, frequency: ADJ_FREQUENCY_ORDER,
      // 'aggettivi-stats-v1' is the original game's key and format, so its history carries over
      statsKeys: { 'en-it': 'aggettivi-stats-v1', 'it-en': 'aggettivi-stats-iten-v1', listen: 'aggettivi-stats-listen-v1' }, statsFormat: 'noun',
      assocKey: 'aggettivi-assoc-v1'
    },
    numeri: {
      kind: 'phrase', panel: 'numeri', map: true, numeri: true, doneWord: 'numbers', chipOrder: 'frequency',
      switchLabel: 'Numbers', title: 'Numbers', subtitle: 'Il Mazzo · Da zero a un milione',
      setupTitle: 'Choose your numbers',
      setupSub: 'Counting: every number to a hundred, every hundred to ten thousand, every ten thousand to a million. <em>In lettere</em>: see the digits, write the Italian. <em>In cifre</em>: the other way. <em>A orecchio</em>: hear it, type the digits. Accents and spaces don\'t count; the card always shows the right spelling, and the number in its parts.',
      itemWord: 'number', itemWords: 'numbers',
      items: NUMERI_ITEMS, themes: NUMERI_THEMES, frequency: NUMERI_ITEMS.map(n => n.noun),
      statsKeys: { 'en-it': 'numeri-stats-v1', 'it-en': 'numeri-stats-iten-v1', listen: 'numeri-stats-listen-v1' }, statsFormat: 'noun',
      assocKey: 'numeri-assoc-v1'
    },
    avverbi: {
      kind: 'phrase', panel: 'avverbi', map: true, doneWord: 'words', chipOrder: 'frequency',
      switchLabel: 'Adverbs and conjunctions', title: 'Adverbs and conjunctions', subtitle: 'Il Mazzo · Le Parole Piccole',
      setupTitle: 'Choose your little words',
      setupSub: 'The small words in every sentence — when, where, how much, yes and no, and the ones that join two thoughts together. Type the Italian: accents and punctuation don\'t count, and where two words mean the same (<em>adesso</em> or <em>ora</em>) either is right. After each answer, a note: where the word comes from, and an example.',
      itemWord: 'word', itemWords: 'words',
      items: AVV_ITEMS, themes: AVV_BANDS, frequency: AVV_ORDER,
      statsKeys: { 'en-it': 'avverbi-stats-v1', 'it-en': 'avverbi-stats-iten-v1', listen: 'avverbi-stats-listen-v1' }, statsFormat: 'noun',
      assocKey: 'avverbi-assoc-v1'
    },
    possessives: {
      kind: 'phrase', sentences: true, panel: 'possessives', map: true, numberSwitch: true, doneWord: 'phrases', chipOrder: 'level', themeGroups: POSS_GROUPS, keepPairs: true,   // chosen like the other sections (Nov 2026): La mappa, one Practise switch
      numberKey: 'possessivi',
      switchLabel: 'Possessives', title: 'Possessives', subtitle: 'Il Mazzo · I Possessivi',
      setupTitle: 'Choose your possessives',
      setupSub: 'In Italian the possessive agrees with the thing owned, not with the owner — <em>la sua casa</em> is his house or her house — and it takes the article: <em>il mio libro</em>, <em>la tua borsa</em>. One family member goes without (<em>mia madre</em>), and <em>loro</em> never changes. Each card gives the English; write the Italian. <em>Why</em> explains any slip.',
      itemWord: 'phrase', itemWords: 'phrases',
      items: POSS_ITEMS, themes: POSS_THEMES, frequency: POSS_ORDER,
      statsKeys: { 'en-it': 'possessivi-stats-v1', 'it-en': 'possessivi-stats-iten-v1', listen: 'possessivi-stats-listen-v1' }, statsFormat: 'noun',
      assocKey: 'possessivi-assoc-v1'
    },
    determinanti: {
      kind: 'phrase', sentences: true, panel: 'determinanti', map: true, numberSwitch: true, doneWord: 'phrases', chipOrder: 'level', themeGroups: DET_GROUPS, keepPairs: true,   // Dec 2026: built like Possessivi
      numberKey: 'determinanti',
      switchLabel: 'This and that', title: 'This and that', subtitle: 'Il Mazzo · Dimostrativi e indefiniti',
      setupTitle: 'Choose your words',
      setupSub: 'This, that, all, every, some, none. <em>Quello</em> changes like the article (<em>quel libro</em>, <em>quello zaino</em>), <em>ogni</em> and <em>qualche</em> take a singular noun, and after the verb <em>niente</em> and <em>nessuno</em> keep <em>non</em>. Each card gives the English; write the Italian. <em>Why</em> explains any slip.',
      itemWord: 'phrase', itemWords: 'phrases',
      items: DET_ITEMS, themes: DET_THEMES, frequency: DET_ORDER,
      statsKeys: { 'en-it': 'determinanti-stats-v1', 'it-en': 'determinanti-stats-iten-v1', listen: 'determinanti-stats-listen-v1' }, statsFormat: 'noun',
      assocKey: 'determinanti-assoc-v1'
    },
    pronomi: {
      kind: 'phrase', sentences: true, panel: 'pronomi', map: true, pronomi: true, doneWord: 'phrases', chipOrder: 'level', themeGroups: PRON_GROUPS,   // Nov 2026: two ways to play on the switch
      switchLabel: 'Pronouns', title: 'Pronouns', subtitle: 'Il Mazzo · I Pronomi',
      setupTitle: 'Choose your pronouns',
      setupSub: "Me, him, there, some: <em>lo vedo</em>, <em>gli scrivo</em>, <em>ci vado</em>, <em>ne voglio due</em>. <b>From the English</b>: see the English, write the Italian. <b>In place of the noun</b>: put a pronoun in place of the underlined words.",
      itemWord: 'phrase', itemWords: 'phrases',
      items: PRON_ITEMS, themes: PRON_THEMES, frequency: PRON_ORDER,
      statsKeys: { 'en-it': 'pronomi-stats-v1', 'it-en': 'pronomi-stats-sub-v1', listen: 'pronomi-stats-listen-v1' }, statsFormat: 'noun',
      assocKey: 'pronomi-assoc-v1'
    },
    prepositions: {
      kind: 'phrase', sentences: true, panel: 'prepositions', map: true, doneWord: 'phrases', chipOrder: 'level', themeGroups: PREP_GROUPS, keepPairs: true,   // chosen like Possessivi (Nov 30): La mappa; no Practise switch (Dec 2026): each articolata's plural is its own item and square
      switchLabel: 'Prepositions', title: 'Prepositions', subtitle: 'Il Mazzo · Le Preposizioni',
      setupTitle: 'Choose your prepositions',
      setupSub: 'Italian prepositions rarely map onto one English word — <em>a</em> alone can be to, at or in. The fusion drills come in pairs, each with one easy verb: <em>I talk about the book</em> — the preposition joined to the article (<em>parlo del libro</em>) — then straight after, its plural (<em>parlo dei libri</em>). Everywhere else you write the Italian for the English, and after each answer you see it word for word. Every noun is from your deck; where Italian has more than one good way, any of them counts.',
      itemWord: 'phrase', itemWords: 'phrases',
      items: PREP_ITEMS, themes: PREP_THEMES, frequency: PREP_ORDER,
      statsKeys: { 'en-it': 'preposizioni-stats-v1', 'it-en': 'preposizioni-stats-iten-v1', listen: 'preposizioni-stats-listen-v1' }, statsFormat: 'noun',
      assocKey: 'preposizioni-assoc-v1'
    },
    // Dec 2026: where Italian uses another verb than English — ho fame, fa caldo, sto bene. A map section like Pronomi
    sidice: {
      kind: 'phrase', sentences: true, panel: 'sidice', map: true, doneWord: 'phrases', chipOrder: 'level', themeGroups: SIDICE_GROUPS,
      switchLabel: 'Set expressions', title: 'Set expressions', subtitle: 'Il Mazzo · Avere, fare, stare',
      setupTitle: 'Choose your phrases',
      setupSub: "Where English and Italian pick a different verb: <em>I'm hungry</em> is <em>ho fame</em>, I have hunger; <em>it's hot</em> is <em>fa caldo</em>, it makes heat. Each card gives the natural English; write the Italian. The word for word shows after you answer, and <em>Why</em> explains any slip.",
      itemWord: 'phrase', itemWords: 'phrases',
      items: SIDICE_ITEMS, themes: SIDICE_THEMES, frequency: SIDICE_ORDER,
      statsKeys: { 'en-it': 'sidice-stats-v1', 'it-en': 'sidice-stats-iten-v1', listen: 'sidice-stats-listen-v1' }, statsFormat: 'noun',
      assocKey: 'sidice-assoc-v1'
    },
    phrases: {
      kind: 'phrase', panel: 'phrases', map: true, doneWord: 'phrases', chipOrder: 'frequency',
      switchLabel: 'Phrases', title: 'Phrases', subtitle: 'Il Mazzo · Frasi di Tutti i Giorni',
      setupTitle: 'Choose your phrases',
      setupSub: 'Fifty phrases Italians use every day, chosen by cross-checking native teachers\' and language publishers\' lists with research on spoken Italian. Type the Italian — punctuation and accents don\'t matter, and other correct Italian counts too.',
      itemWord: 'phrase', itemWords: 'phrases',
      items: PHRASE_ITEMS, themes: PHRASE_THEMES, frequency: PHRASE_ORDER,
      statsKeys: { 'en-it': 'frasi-stats-v1', 'it-en': 'frasi-stats-iten-v1', listen: 'frasi-stats-listen-v1' }, statsFormat: 'noun',
      assocKey: 'frasi-assoc-v1'
    },
    // Dec 22 2026 (Nassim: seven grammar sections were too many to keep track of; the canvas "Il Mazzo — four grammar
    // sections"): three pairs joined, as Presente joins the verb lists. Each part stays a section for its data, its stores
    // and rounds saved before, but leaves the menus (RETIRED)
    determiners: {
      kind: 'phrase', sentences: true, panel: 'determiners', map: true, numberSwitch: true, numberKey: 'determiners', doneWord: 'phrases', chipOrder: 'level', keepPairs: true,
      parts: ['possessives', 'determinanti'], themeGroups: [...POSS_GROUPS, ...DET_GROUPS],
      switchLabel: 'My, this, some', title: 'My, this, some', subtitle: 'Il Mazzo · Possessivi, dimostrativi, indefiniti',
      setupTitle: 'Choose your words',
      setupSub: 'The small words before a noun, which change to match it: <em>il mio libro</em>, <em>quel libro</em>, <em>ogni libro</em>. Each card gives the English; write the Italian. <em>Why</em> explains any slip.',
      itemWord: 'phrase', itemWords: 'phrases',
      items: [...POSS_ITEMS, ...DET_ITEMS], themes: [...POSS_THEMES, ...DET_THEMES], frequency: [...POSS_ORDER, ...DET_ORDER]
    },
    pronouns: {
      kind: 'phrase', sentences: true, panel: 'pronouns', map: true, pronomi: true, doneWord: 'phrases', chipOrder: 'level',
      parts: ['pronomi', 'mipiace'], partWays: { mipiace: 'en-it' }, headNote: 'Backwards verbs are always asked from the English.',
      themeGroups: PRONOUN_GROUPS,
      switchLabel: 'Pronouns', title: 'Pronouns', subtitle: 'Il Mazzo · I Pronomi',
      setupTitle: 'Choose your pronouns',
      setupSub: "Me, him, there, some, and the verbs built on them: <em>lo vedo</em>, <em>gli scrivo</em>, <em>ci vado</em>, <em>mi piace il caffè</em>. <b>From the English</b>: see the English, write the Italian. <b>In place of the noun</b>: put a pronoun in place of the underlined words.",
      itemWord: 'phrase', itemWords: 'phrases',
      items: [...PRON_ITEMS, ...MIPIACE_ITEMS], frequency: [...PRON_ORDER, ...MIPIACE_ORDER],
      themes: PRONOUN_GROUPS.flatMap(([g]) => [...PRON_THEMES, ...MIPIACE_THEMES].filter(t => t.group === g))
    },
    expressions: {
      kind: 'phrase', sentences: true, panel: 'expressions', map: true, doneWord: 'phrases', chipOrder: 'level',
      parts: ['sidice', 'phrases'], themeGroups: [...SIDICE_GROUPS, ['frasi', 'Frasi', 'everyday phrases']],
      switchLabel: 'Expressions', title: 'Expressions', subtitle: 'Il Mazzo · Si dice così',
      setupTitle: 'Choose your phrases',
      setupSub: 'What Italians say, where the English would lead you wrong: <em>ho fame</em>, <em>fa caldo</em>, <em>in bocca al lupo</em>. Each card gives the natural English; write the Italian.',
      itemWord: 'phrase', itemWords: 'phrases',
      items: EXPRESSION_ITEMS, themes: [...SIDICE_THEMES, ...PHRASE_THEMES.map(t => ({ ...t, group: 'frasi' }))], frequency: [...PHRASE_ORDER, ...SIDICE_ORDER.filter(k => !PHRASE_ORDER.includes(k))]
    },
    // The story: its setup screen is the map and the chapters; its items are the words
    // the story teaches, drilled like phrases in Ripasso and chapter practice
    racconti: {
      kind: 'phrase', racconti: true, panel: null, doneWord: 'words', chipOrder: 'frequency',
      switchLabel: 'Stories', title: 'Stories', subtitle: 'Il Mazzo · Racconti brevi',
      setupTitle: 'I racconti', setupSub: '',
      itemWord: 'word', itemWords: 'words',
      items: RACCONTI_ITEMS, themes: RACCONTI_THEMES, frequency: RACCONTI_ORDER,
      statsKeys: { 'en-it': 'racconti-stats-v1', 'it-en': 'racconti-stats-iten-v1', listen: 'racconti-stats-listen-v1' }, statsFormat: 'noun',
      assocKey: 'racconti-assoc-v1'
    }
  };
  // Each conjugation, a word of its own (Dec 2026, Nassim chose A of the canvas "Il Mazzo — scoring each conjugation",
  // GvBibVpGv4YqP65f7cKTqF): in Conjugations every form (parlo, parli…) has its own record — stats, schedule, history —
  // under the key `<verb>|<person>`, and the map, I progressi and the hand read those; the verb's own record is its
  // meaning, and only the infinitive card counts for it from now on (its history from before keeps the old mix). The
  // forms' stores are a section of their own that no menu shows (`forme`), so the stores, backups and syncing need
  // nothing new; the forms began fresh. Ripasso still schedules the verb (and asks one form): a form's answer, in any
  // round, counts for that form and moves the verb's review on without counting towards knowing the verb.
  const FORM_ITEMS = PRESENTE_ITEMS.flatMap(n => personOrder.map(p => ({ noun: `${n.noun}|${p}`, of: n.noun, fp: p })));
  SUBJECTS.forme = {
    kind: 'forms', map: true, hidden: true, title: 'Present tense', itemWord: 'form', itemWords: 'forms', items: FORM_ITEMS,
    statsKeys: { 'en-it': 'presente-forme-stats-v1', 'it-en': 'presente-forme-stats-iten-v1', listen: 'presente-forme-stats-listen-v1' }, statsFormat: 'noun'
  };
  const formsOn = (s = subject) => !!SUBJECTS[s] && SUBJECTS[s].kind === 'verb' && verbMode === 'conjugations';   // a verb section's map, in Conjugations
  const formKey = (verb, p) => `${verb}|${p}`;
  const formVerb = k => String(k).split('|')[0];
  const formPerson = k => String(k).split('|')[1];
  const isFormCard = c => !!(c && c.person && !c.gate && SUBJECTS[c.subject || subject] && SUBJECTS[c.subject || subject].kind === 'verb');
  let formWords = null;   // form key → { it, en }: the map's tooltips
  function formByKey() {
    if (!formWords) {
      formWords = new Map();
      for (const n of PRESENTE_ITEMS) for (const p of personOrder) formWords.set(formKey(n.noun, p), { it: n.verb.conj[p], en: n.verb.prompts[p] });
    }
    return formWords;
  }

  // Both verb sections share every verb behaviour (conjugation cards, pronouns,
  // pronunciation, modes); this is the one place that decides it
  function isVerbSubject() { return SUBJECTS[subject].kind === 'verb'; }
  function isAdjSubject() { return SUBJECTS[subject].kind === 'adjective'; }
  function isPhraseSubject() { return SUBJECTS[subject].kind === 'phrase'; }
  // The answer is the English side: IT → EN — and a number card heard (A orecchio), answered in digits
  const answersEnglish = card => (direction === 'it-en' && !(card && card.type === 'pron')) || (direction === 'listen' && !!(card && card.num));   // Pronomi: Italian both ways
  const SUBJECT_KEY = 'flipcards-subject';
  const subjectState = {
    nouns: { selected: new Set(), capValue: '', capMode: 'random', direction: 'en-it' },
    verbs: { selected: new Set(), capValue: '', capMode: 'random', direction: 'en-it' },
    irregular: { selected: new Set(), capValue: '', capMode: 'random', direction: 'en-it' },
    presente: { selected: new Set(), capValue: '', capMode: 'random', direction: 'en-it' },
    participi: { selected: new Set(), capValue: '', capMode: 'random', direction: 'en-it' },
    mipiace: { selected: new Set(), capValue: '', capMode: 'random', direction: 'en-it' },
    // Adjectives start empty like the rest (Nov 2026): the hand is shared, so all 200 would sit in it from every section
    adjectives: { selected: new Set(), capValue: '', capMode: 'random', direction: 'en-it' },
    numeri: { selected: new Set(), capValue: '', capMode: 'random', direction: 'en-it' },
    avverbi: { selected: new Set(), capValue: '', capMode: 'random', direction: 'en-it' },
    possessives: { selected: new Set(), capValue: '', capMode: 'random', direction: 'en-it' },
    determinanti: { selected: new Set(), capValue: '', capMode: 'random', direction: 'en-it' },
    pronomi: { selected: new Set(), capValue: '', capMode: 'random', direction: 'en-it' },
    prepositions: { selected: new Set(), capValue: '', capMode: 'random', direction: 'en-it' },
    sidice: { selected: new Set(), capValue: '', capMode: 'random', direction: 'en-it' },
    phrases: { selected: new Set(), capValue: '', capMode: 'random', direction: 'en-it' },
    determiners: { selected: new Set(), capValue: '', capMode: 'random', direction: 'en-it' },
    pronouns: { selected: new Set(), capValue: '', capMode: 'random', direction: 'en-it' },
    expressions: { selected: new Set(), capValue: '', capMode: 'random', direction: 'en-it' },
    racconti: { selected: new Set(), capValue: '', capMode: 'random', direction: 'en-it' }
  };
  let subject = null;
  // The origin data, checked once SUBJECTS exists (the marks themselves are defined with the other data, above)
  (function validateOrigins() {
    const problems = [];
    for (const [kind, map] of Object.entries(ORIGINS)) {
      const keys = new Set(ORIGIN_SECTIONS[kind].flatMap(s => SUBJECTS[s].items.map(n => String(n.noun))));
      for (const [key, o] of map) {
        if (!keys.has(key)) problems.push(`${kind}|${key}: not a word in ${ORIGIN_SECTIONS[kind].join('/')}`);
        if (!o.marks.length || o.marks.length > 2) problems.push(`${kind}|${key}: needs one or two marks`);
        if (o.marks.some(m => !ORIGIN_ICONS[m])) problems.push(`${kind}|${key}: unknown mark in ${o.marks.join(' ')}`);
        if (o.marks[1] === 'latin') problems.push(`${kind}|${key}: Latin is never a route`);
        if (o.marks.length === 2 && ['unknown', 'sound', 'roundtrip'].includes(o.marks[0])) problems.push(`${kind}|${key}: ${o.marks[0]} stands alone`);
        if (o.en.length > 3 || o.en.some(([w, r]) => !w || (r && !/^[A-Z][a-zç]+$/.test(r)))) problems.push(`${kind}|${key}: English relatives malformed`);
        // a relative straight from the source says "via" the source: it needs a language's name (or, named after, the name)
        if (o.en.some(([, r]) => !r) && (['unknown', 'sound', 'roundtrip'].includes(o.marks[0]) || (o.marks[0] === 'named' && !o.word) || (o.marks[0] === 'far' && !o.label)))
          problems.push(`${kind}|${key}: a relative straight from ${o.marks[0]} needs its route`);
        if (o.word && (o.word !== o.word.trim() || o.word.split(' + ').some(p => !p))) problems.push(`${kind}|${key}: the word ${o.word} is malformed`);
        if (o.routeWord && (o.marks.length !== 2 || o.routeWord !== o.routeWord.trim())) problems.push(`${kind}|${key}: a route word needs two marks`);
      }
    }
    if (problems.length) console.warn('[origins]', problems);
  })();
  let nounData = NOUN_ITEMS;            // the current subject's items (nouns or verbs)
  let THEMES = NOUN_THEMES;
  let FREQUENCY_ORDER = NOUN_FREQUENCY_ORDER;
  let frequencyRank = {};

  // ===== The sections, in three families (Nov 2026): the banner picks a family, then one of its sections =====
  const FAMILIES = [   // Nov 2026: words, grammar, and putting them to use — as Il mio italiano counts them
    { key: 'parole', name: 'Words', color: 'var(--olive)', sections: ['nouns', 'adjectives', 'presente', 'participi', 'avverbi', 'numeri'],
      folds: [{ key: 'verbi', name: 'Verbs', sections: ['presente', 'participi'] }] },   // Dec 2026: no group headings (Nassim: they read as arbitrary); the tenses fold under one Verbs row
    { key: 'grammatica', name: 'Grammar', color: 'var(--terracotta)', sections: ['determiners', 'pronouns', 'prepositions', 'expressions'] },
    { key: 'racconti', name: 'Stories', color: 'var(--ink-soft)', sections: ['racconti'] },   // Nov 2026: a family of its own — one section, opened straight from its name
  ];
  const SECTION_DESC = {   // a line on each section (Nov 2026): in the menus until Dec 9 2026 (names only now, Nassim); still the landing page's
    nouns: 'Nouns, with their articles', adjectives: 'Gender and number', numeri: 'Counting, from zero to a million', avverbi: 'The little words: adverbs, linking words',
    possessives: 'Mio, tuo, suo — with their articles', determinanti: 'Questo, quello, tutto, nessuno — this, that, all, none', pronomi: 'Me, him, there, some — lo, gli, ci, ne', prepositions: 'Di, a, da, in — and with the article',
    determiners: 'Il mio, questo, ogni — the small words before a noun', pronouns: 'Lo, gli, ci, ne — and mi piace, mi manca', expressions: 'Ho fame, fa caldo, in bocca al lupo',
    verbs: 'Regular verbs: -are, -ere, -ire', irregular: 'Essere, avere, fare, andare…',
    presente: 'Parlo, prendo, sono, faccio — regular and irregular', participi: 'Ho mangiato, sono andato — the past participle', mipiace: 'Mi piace, mi manca, mi serve…', sidice: 'Ho fame, fa caldo — not the English verb',
    phrases: 'Everyday phrases', sentences: 'Put whole sentences together', dialoghi: 'Scenes from daily life', racconti: "Short stories — tap the words you don't know",
  };
  // The sections' names are English everywhere since Dec 22 2026 (Nassim: the menus in English, and the pages with them);
  // `title` is the whole name, this the short one (the hand's cards, a phone's round, the landing page)
  const SECTION_SHORT = Object.fromEntries(Object.entries(SUBJECTS).filter(([, c]) => c.switchLabel).map(([s, c]) => [s, c.switchLabel]));
  SECTION_SHORT.avverbi = 'Adverbs';
  // Sections that have left the menus (Dec 2026) open their successor: the two verb lists are Presente now (their
  // data and stores stay: Presente reads them)
  // — and, since Dec 22 2026, six grammar sections are three
  const RETIRED = { verbs: 'presente', irregular: 'presente', possessives: 'determiners', determinanti: 'determiners', pronomi: 'pronouns', mipiace: 'pronouns', sidice: 'expressions', phrases: 'expressions' };
  for (const s of ['determiners', 'pronouns', 'expressions']) {   // the joined sections: every card of their parts, in a row; every row in a group, once
    const c = SUBJECTS[s], keys = c.themes.map(t => t.key), groups = new Set(c.themeGroups.map(g => g[0])), have = new Set(c.items.map(n => n.noun)), rows = new Set(c.themes.flatMap(t => t.nouns));
    const lost = c.parts.flatMap(p => SUBJECTS[p].items).map(n => n.noun).filter(k => !have.has(k) || !rows.has(k) || !c.frequency.includes(k));
    if (lost.length || have.size !== c.items.length || new Set(keys).size !== keys.length || c.themes.some(t => !groups.has(t.group))) console.warn(`[${s}] a card lost or twice, or a topic twice or in no group:`, lost);
  }
  const familyOf = s => FAMILIES.find(f => f.sections.includes(s));
  const navLabel = s => SUBJECTS[s].switchLabel;

  // ===== The app's own Italian, explained (Dec 2026, Nassim chose A of the canvas "Il Mazzo — the Italian, explained",
  // Q165Da5tywscZsKCM7ENAe) =====
  // The sections' names, the menus and the round's menu are English (Dec 22 2026), so they carry no slip.
  // The rest of the frame's Italian (Esci, La mia mano, the card's back labels…) stays Italian, marked [data-gloss] (no line
  // under it). Hover it with a mouse, or press and hold it on a touch screen, and a paper slip (#gloss-slip) gives
  // the word, its meaning and what it does here. Not on the round's own working parts (Dec 11 2026, Nassim): the card's
  // hint (+ articolo…), the check button (Controlla / Avanti / Riscrivi) and Salta carry none — the pointer rests on
  // them after a click, and the slip came up. Keys are the label's own words as glossKey() reads them (lower case, no
  // symbols, up to a ' · ' or ' — '): glossAttr(text) writes the attribute into a template only when there's an entry,
  // glossMark(el) does the same for an element whose words were just set, and data-gloss="auto" (buttons whose words
  // change: Racconti's Leggi / Continua / Rileggi) looks its words up when asked; data-gloss="own" (a synonym's chip)
  // carries its English itself, in data-gloss-en, and the slip shows its words and that. An entry is [English, what it does,
  // the word shown]; with no `does` the slip reads the element's title, if it has one. While the slip is up, the title
  // is set aside (data-gloss-title) so the browser's own tooltip doesn't show as well.
  const glossKey = t => String(t || '').split(' · ')[0].split(' — ')[0].replace(/’/g, "'").toLowerCase()
    .replace(/[^a-zàèéìíòóù' ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const GLOSS = {
    'da fare': ['to do', 'What’s waiting for you: the day’s review, and any deck you saved or left part-way.'],
    'ripasso del giorno': ['the day’s review', 'Up to 30 words a day, from every section, each brought back just before you’d forget it.'],
    'il mazzo salvato': ['the saved deck', 'A deck you kept with Save, waiting where you left it.'],
    "l'ultimo mazzo": ['the last deck', 'The deck you were last playing, kept by itself so you can go back to it.'],
    riprendi: ['pick it up again', 'Carry on from the card you’d reached.'],
    'le scene': ['the scenes', 'Pictures full of things to name. Click one and name it in Italian, with its article: each is a noun of your deck, and naming it counts as a review of its card.'],
    nomi: ['names', 'The tags on what you’ve named. Hide them to see the picture as it is, or to test yourself again.'],
    ricomincia: ['start again', 'Takes every tag off this picture so you can name it all again. Your cards keep their reviews.'],
    'al primo colpo': ['at the first go', 'Named right the first time.'],
    'da ripassare': ['to go over again', 'Named after a miss or Salta: those cards are back in tomorrow’s Ripasso.'],
    'il percorso': ['the path', 'Stages to take you from your first nouns to the irregular verbs, one after another. A stage is passed when you know every card in it, English → Italian, and that opens the next.'],
    'tappa': ['stage', 'One stop on the path, passed when every card in it is known English → Italian. It opens when the one before it is passed.'],
    'la lezione': ['the lesson', 'A few short steps that explain the stage before its cards. Read it again any time.'],
    'i nomi': ['the nouns', 'A goal of fifty nouns, in order of how often Italians use them.'],
    'la cucina': ['the kitchen', 'Le scene’s first picture, Tappa 2: name every thing in it. Each is a noun of Tappa 1.'],
    'gli infiniti': ['the infinitives', 'The form a verb is listed by, meaning to do it: parlare, to speak. This goal asks what each one means.'],
    'i verbi in': ['the verbs in', 'Every present-tense form of the stage’s verbs with this ending.'],
    'i verbi': ['the verbs', 'Every present-tense form of five of the stage’s verbs.'],
    'altre tappe': ['more stages', 'The path goes on from here: more stages are on the way.'],
    'i primi nomi': ['the first 200 nouns', 'Every thing in La cucina, Tappa 2’s picture, and the commonest other nouns: 200, with their articles.'],
    'il presente regolare': ['the regular present', 'The present tense of 50 common regular verbs: 30 in -are, 10 in -ere and 10 in -ire.'],
    'il presente irregolare': ['the irregular present', 'The present tense of the 25 commonest irregular verbs: essere, avere, fare and the rest.'],
    'il mio italiano': ['my Italian', 'How much you know so far: the words you know English → Italian and Italian → English, how much of everyday Italian they cover, and this week. Each tile opens the details.'],
    'le regole': ['the rules', 'How this section’s words work, in tables and short notes.'],
    'la mia mano': ['my hand', 'The topics you’ve picked, held as cards. Start plays them together, from any section.'],
    'a spasso': ['out for a walk', 'Il Mazzo reads your hand aloud, the Italian then the English, on a loop. Nothing to type: for a walk or the washing-up.'],
    esci: ['go out, leave', 'Back to your cards.'],
    ripetizioni: ['repeats', 'How many times each card is said, the Italian then the English. Tap for one more; after 10, back to 1.'],
    mescola: ['shuffle', 'Deal this deck again, in a new order.'],
    parla: ['speak', 'Say the answer in Italian instead of typing it (⇧ Enter).'],
    corretto: ['correct', 'Your answer was right.'],
    infinito: ['the infinitive', 'Each verb’s infinitive first, not scored, then kept above its forms.'],
    'ascolta di nuovo': ['listen again', 'Hear the Italian again.'],
    'in lettere': ['in letters', 'Write the number out in words: ventitré, not 23.'],
    'in cifre': ['in figures', 'Write the number in digits: 23.'],
    'a orecchio': ['by ear', 'Hear the number, then type it in digits.'],
    "dall'inglese": ['from the English', 'See the English, write the Italian pronoun.'],
    'al posto del nome': ['in place of the noun', 'The underlined words are to be said with a pronoun instead.'],
    participio: ['the participle', 'One card a verb: ho mangiato, sono andato.'],
    coniugazioni: ['conjugations', 'Every person: ho mangiato, hai mangiato, ha mangiato…'],
    singolare: ['singular', 'One of each: la mia casa.'],
    'singolare e plurale': ['singular and plural', 'One and more than one: la mia casa, le mie case.'],
    'perché': ['why', 'Why your answer wasn’t right.'],
    associazione: ['association', 'Your own way to remember the word: a picture, a sound, a story.'],
    parti: ['parts', 'The pieces the answer is built from.'],
    esempio: ['example', 'The word in a sentence.'],
    nota: ['note', 'Where the word comes from, English words that share it, and tips.'],
    ripassa: ['review it'],
    'i progressi': ['progress', 'How your words in this section are growing, over time.'],
    segna: ['mark it', 'Keep this word: it becomes a card in Stories, to practise.'],
    togli: ['take it out', 'Unmark this word.'],
    leggi: ['read', 'Open the story.'],
    continua: ['carry on', 'Back to where you stopped reading.'],
    rileggi: ['read it again', 'The story again, from the start.'],
    "scrivi dall'inglese": ['write it from the English', 'The story in English, a paragraph at a time: you write the Italian back.'],
    riprendi: ['pick it up again', 'Back to the paragraph you were writing.'],
    'le mie parole': ['my words', 'The words you’ve marked in this story.'],
  };
  const glossAttr = text => { const k = glossKey(text); return GLOSS[k] ? ` data-gloss="${escapeHTML(k)}"` : ''; };
  // The section's name in the header, and the short one a phone's round shows beside the round's circle (Dec 2026, F3 of the
  // canvas "Il Mazzo — where the round's menu button goes": Adverbs and conjunctions → Adverbs; La mia mano stays whole)
  const TITLE_SHORT = { 'Ripasso del giorno': 'Ripasso' };
  function shortTitle(t) {
    const sect = Object.keys(SUBJECTS).find(k => SUBJECTS[k].title === t && SECTION_SHORT[k]);
    return sect ? SECTION_SHORT[sect] : (TITLE_SHORT[t] || t);
  }
  function setAppTitle(t) {
    const el = document.getElementById('app-title'), short = document.getElementById('app-title-short');
    el.textContent = t;
    glossMark(el);
    if (short) { short.textContent = shortTitle(t); glossMark(short); }
  }
  function glossMark(el) {
    if (!el) return;
    const k = glossKey(el.textContent);
    if (GLOSS[k]) el.dataset.gloss = k; else el.removeAttribute('data-gloss');
  }
  const glossTitled = el => [el, el.closest('button')].filter((x, i, a) => x && a.indexOf(x) === i);
  function glossEntry(el) {
    if (el.dataset.gloss === 'own') return el.dataset.glossEn ? { it: el.textContent.trim().replace(/'/g, '’'), en: el.dataset.glossEn, does: '' } : null;
    const k = el.dataset.gloss === 'auto' ? glossKey(el.textContent) : el.dataset.gloss, g = GLOSS[k];
    if (!g) return null;
    const titled = glossTitled(el).find(x => x.hasAttribute('title') || x.dataset.glossTitle);
    const title = titled ? titled.getAttribute('title') || titled.dataset.glossTitle || '' : '';
    return { it: g[2] || k.replace(/'/g, '’'), en: g[0], does: g[1] || title };
  }
  const GLOSS_HOVER_MS = 400, GLOSS_HOLD_MS = 480;
  let glossSlip = null, glossOver = null, glossTimer = 0, glossPress = null, glossSwallow = 0;
  function glossSetTitlesAside(el) {
    for (const x of glossTitled(el)) if (x.hasAttribute('title')) { x.dataset.glossTitle = x.getAttribute('title'); x.removeAttribute('title'); }
  }
  function glossPutTitlesBack() {   // a title the page set meanwhile is the newer one: it stays
    document.querySelectorAll('[data-gloss-title]').forEach(x => {
      if (!x.hasAttribute('title')) x.setAttribute('title', x.dataset.glossTitle);
      x.removeAttribute('data-gloss-title');
    });
  }
  function showGloss(el) {
    const g = el.isConnected && glossEntry(el);
    if (!g) return;
    if (!glossSlip) {
      glossSlip = document.createElement('div');
      glossSlip.className = 'gloss-slip';
      glossSlip.id = 'gloss-slip';
      glossSlip.setAttribute('role', 'tooltip');
      document.body.append(glossSlip);
    }
    glossSlip.innerHTML = `<div class="gloss-head"><span class="gloss-it" lang="it">${escapeHTML(g.it)}</span><span class="gloss-en">${escapeHTML(g.en)}</span></div>`
      + (g.does ? `<div class="gloss-does">${escapeHTML(g.does)}</div>` : '');
    glossSlip.hidden = false;
    const r = el.getBoundingClientRect(), vw = document.documentElement.clientWidth || window.innerWidth;
    const w = glossSlip.offsetWidth, h = glossSlip.offsetHeight, cx = r.left + r.width / 2;
    const left = Math.max(8, Math.min(cx - w / 2, vw - w - 8)), below = r.top - h - 12 < 8;   // above it, unless there's no room
    glossSlip.classList.toggle('below', below);
    glossSlip.style.left = `${Math.round(left)}px`;
    glossSlip.style.top = `${Math.round(below ? r.bottom + 12 : r.top - h - 12)}px`;
    glossSlip.style.setProperty('--gloss-x', `${Math.round(Math.max(14, Math.min(cx - left, w - 14)))}px`);
  }
  function hideGloss() {
    clearTimeout(glossTimer);
    glossTimer = 0;
    glossOver = null;
    if (glossSlip) glossSlip.hidden = true;
    glossPutTitlesBack();
  }
  const glossTarget = e => (e.target && e.target.closest ? e.target.closest('[data-gloss]') : null);
  // A mouse: the slip after a short rest on the word; leaving it, a press or a key puts it away. A finger or a pen: a
  // press held still for GLOSS_HOLD_MS shows it until the next touch, and the click that ends that press is let go
  // (a long press never presses the button). Other pointer events (the tests' plain ones) are left alone.
  document.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse') return;
    const t = glossTarget(e);
    if (t === glossOver) return;
    hideGloss();
    if (!t || !glossEntry(t)) return;
    glossOver = t;
    glossSetTitlesAside(t);
    glossTimer = setTimeout(() => showGloss(t), GLOSS_HOVER_MS);
  });
  document.addEventListener('pointerout', e => { if (e.pointerType === 'mouse' && !e.relatedTarget) hideGloss(); });
  document.addEventListener('pointerdown', e => {
    hideGloss();
    glossPress = null;
    glossSwallow = 0;
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
    const t = glossTarget(e);
    if (!t || !glossEntry(t)) return;
    const press = glossPress = { id: e.pointerId, x: e.clientX, y: e.clientY };
    glossTimer = setTimeout(() => {
      if (glossPress !== press) return;
      glossPress = null;
      glossSwallow = Date.now();
      glossSetTitlesAside(t);
      showGloss(t);
    }, GLOSS_HOLD_MS);
  }, true);
  document.addEventListener('pointermove', e => {
    if (glossPress && e.pointerId === glossPress.id && Math.hypot(e.clientX - glossPress.x, e.clientY - glossPress.y) > 10) { glossPress = null; clearTimeout(glossTimer); }
  }, true);
  const glossLetGo = () => { if (glossPress) { glossPress = null; clearTimeout(glossTimer); } };
  document.addEventListener('pointerup', glossLetGo, true);
  document.addEventListener('pointercancel', glossLetGo, true);
  document.addEventListener('click', e => {
    glossLetGo();
    if (glossSwallow && Date.now() - glossSwallow < 2000) { e.preventDefault(); e.stopPropagation(); }
    glossSwallow = 0;
  }, true);
  document.addEventListener('contextmenu', e => { if (glossSwallow || glossPress) e.preventDefault(); }, true);
  document.addEventListener('keydown', () => { if (glossTimer || (glossSlip && !glossSlip.hidden)) hideGloss(); }, true);
  window.addEventListener('scroll', () => { if (glossSlip && !glossSlip.hidden) hideGloss(); }, { capture: true, passive: true });
  // A fold (Dec 2026, H of the canvas "Il Mazzo — a clearer menu"): one row that opens in place onto its sections —
  // open when you're in one of them. Not a .mode-option: it chooses nothing, and the menus' section lists skip it.
  function foldHTML(g, item) {
    const open = g.sections.includes(subject);
    return `<button type="button" class="family-fold" data-fold="${g.key}" aria-expanded="${open}" aria-controls="fold-${g.key}"><span class="fold-name">${g.name}</span>`
      + `<svg class="fold-chev" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></button>`
      + `<div class="fold-list" id="fold-${g.key}" role="group" aria-label="${g.name}"${open ? '' : ' hidden'}>${g.sections.map(item).join('')}</div>`;
  }
  // A family's menu (Nov 2026): its sections in order, by name only, a fold in place of the sections it holds (no
  // headings or descriptions since Dec 2026) — the one you're on with the green dot
  function familyMenuHTML(f, fam) {
    const item = key => { const on = key === subject && !sceneOn; return `<button type="button" class="mode-option${on ? ' active' : ''}" data-subject="${key}" aria-pressed="${on}"${on ? ' aria-current="true"' : ''}>`
      + `<span class="section-name">${on ? '<span class="pill-dot" aria-hidden="true"></span>' : ''}${navLabel(key)}</span></button>`; };
    const nameHTML = f.short ? `${f.short}<span class="family-more">${f.name.slice(f.short.length)}</span>` : f.name;
    if (f.sections.length === 1) return `<div class="family-menu family-solo" data-family-menu="${f.key}"><button type="button" class="family family-go${f === fam ? ' active' : ''}" data-family="${f.key}" data-go="${f.sections[0]}"><span class="family-name">${nameHTML}</span></button></div>`;
    return `<div class="family-menu" data-family-menu="${f.key}">`
      + `<button type="button" class="family${f === fam ? ' active' : ''}" data-family="${f.key}" aria-haspopup="true" aria-expanded="false" aria-controls="family-list-${f.key}"><span class="family-name">${nameHTML}</span><svg class="family-chev" aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></button>`
      + `<div class="family-list" id="family-list-${f.key}" role="group" aria-label="${f.name}" hidden>`
      + f.sections.map(s => { const g = (f.folds || []).find(x => x.sections.includes(s)); return (!g ? item(s) : s === g.sections[0] ? foldHTML(g, item) : ''); }).join('')
      + `</div></div>`;
  }
  const FAMILY_LAST_KEY = 'mazzo-family-last', TABLE_TAB_KEY = 'mazzo-table-tab';
  function applySubject(s) {
    if (subject) {
      const keep = subjectState[subject].hidden || [];   // selected, but of a kind switched off
      Object.assign(subjectState[subject], { selected: keep.length ? new Set([...selectedNouns, ...keep]) : selectedNouns, topics: deckTopics, capValue, capMode, direction });
    }
    subject = s;
    const cfg = SUBJECTS[s], st = subjectState[s];
    nounData = cfg.items;
    THEMES = cfg.themes;
    FREQUENCY_ORDER = cfg.frequency;
    selectedNouns = st.selected;
    deckTopics = st.topics === undefined ? null : st.topics;
    st.hidden = [];
    frequencyRank = Object.fromEntries(FREQUENCY_ORDER.map((n, i) => [n, i + 1]));
    capValue = st.capValue;
    capMode = st.capMode;
    st.direction = direction;   // one direction for the whole hand (Nov 2026): every section follows it
    stats = loadStats();
    associations = loadAssociations();
    container.dataset.subject = s;
    container.dataset.kind = cfg.kind;
    container.dataset.side = cfg.panel && !cfg.map ? '1' : '0';   // sections with a side panel get the wide setup
    container.dataset.map = cfg.map ? '1' : '0';   // the word sections: the map, with its panel beside it
    mapOpen = null;   // topics are per section
    setAppTitle(cfg.title);
    document.getElementById('app-subtitle').textContent = cfg.subtitle;
    document.title = `Il Mazzo · ${cfg.title}`;
    totalEl.textContent = nounData.length;
    try { localStorage.setItem(SUBJECT_KEY, s); } catch (e) { /* storage unavailable */ }
    try {   // the banner opens each family at the section you last used in it
      const f = familyOf(s);
      if (f) { const m = JSON.parse(localStorage.getItem(FAMILY_LAST_KEY) || '{}') || {}; m[f.key] = s; localStorage.setItem(FAMILY_LAST_KEY, JSON.stringify(m)); }
    } catch (e) { /* storage unavailable */ }
  }

  // ===== Ripasso del giorno =====
  const RIPASSO_DIR_KEY = 'mazzo-ripasso-dir';
  const REVIEW_START = 30;   // cards in play at the start; Deck size reaches the rest
  const REVIEW_LABEL = { nouns: 'noun', verbs: 'regular verb', irregular: 'irregular verb', presente: 'verb', participi: 'participle', adjectives: 'adjective', numeri: 'number', avverbi: 'small word', possessives: 'possessive', pronomi: 'pronoun', prepositions: 'preposition', sidice: 'expression', phrases: 'phrase', racconti: 'story word' };   // every RIPASSO_SECTIONS entry needs one (tests/ripasso.test.js)
  let ripassoDir = 'en-it';
  try { const d = localStorage.getItem(RIPASSO_DIR_KEY); if (DIR_LABELS[d] && d !== 'it-en') ripassoDir = d; } catch (e) { /* default */ }   // both ways (Dec 2026): no Italian → English Ripasso

  // Point the game at one section's items, progress and associations without
  // touching the setup screen — used card by card in the mixed review
  function setCardContext(subj) {
    if (subject === subj) return;
    subject = subj;
    const cfg = SUBJECTS[subj];
    nounData = cfg.items;
    THEMES = cfg.themes;
    FREQUENCY_ORDER = cfg.frequency;
    frequencyRank = Object.fromEntries(FREQUENCY_ORDER.map((n, i) => [n, i + 1]));
    stats = loadStats();
    associations = loadAssociations();
    container.dataset.kind = cfg.kind;
    updateChartBtn();   // Ripasso: this card's own chart, if its section has one
  }

  // Italian → English in a round (Dec 2026): chosen, it plays only the words whose topic is open (openKeys: 80% known
  // English → Italian); the rest play English → Italian, the card's corner saying why. render() points the game's one
  // direction at each card (setCardDir), as setCardContext points it at the card's section; flipBase keeps the round's
  // own direction meanwhile, and unflip() puts it back (setup, the end, a new round). English → Italian never turns round.
  let flipBase = null, flipsOff = false;   // flipsOff: a Ripasso round
  function cardDir(card) {
    const base = flipBase || direction;
    if (!card || base !== 'it-en') return base;
    const sj = card.subject || subject;
    if (isFormCard(card)) return openForms(sj).has(formKey(card.noun, card.person)) ? 'it-en' : 'en-it';
    return openKeys(sj).has(card.noun) ? 'it-en' : 'en-it';
  }
  function setCardDir(card) {
    const want = cardDir(card), base = flipBase || direction;
    if (want === direction) return;
    direction = want;
    flipBase = want === base ? null : base;
    stats = loadStats();
  }
  function unflip() {
    if (!flipBase) return;
    direction = flipBase;
    flipBase = null;
    stats = loadStats();
  }

  function startRipassoMore() {   // today's dose done: the next ones on the schedule, one dose more
    startMixedSession(nextOnSchedule(ripassoDir, RIPASSO_DOSE), { title: 'Ripasso del giorno', subtitle: 'Il Mazzo · A few more', doc: 'Il Mazzo · Ripasso del giorno' });
  }
  function startRipasso() {
    startMixedSession(dueList(ripassoDir), { title: 'Ripasso del giorno', subtitle: 'Il Mazzo · Ripasso Quotidiano', doc: 'Il Mazzo · Ripasso del giorno' });
  }
  function enterMixed(dir) {   // remember the section we came from, with its setup, to return to afterwards
    unflip();
    flipsOff = false;
    Object.assign(subjectState[subject], { selected: selectedNouns, topics: deckTopics, capValue, capMode, direction });
    reviewReturn = subject;
    reviewMode = true;
    savedLive = false;
    direction = dir;
  }
  function beginMixedRound(cards, labels, inPlay) {
    detour = null;
    newRoundId();
    sessionPool = cards;
    sessionMaxDeck = cards.slice(0, inPlay);
    sessionPickMode = 'random';
    sessionFocused = false;
    sessionIsReview = false;
    deck = sessionMaxDeck.slice();
    setAppTitle(labels.title);
    document.getElementById('app-subtitle').textContent = labels.subtitle;
    document.title = labels.doc;
    startGame();   // the session is set, so this shuffles these cards and starts
  }
  function startMixedSession(list, labels) {
    if (!list.length) return;
    enterMixed(ripassoDir);
    flipsOff = true;   // Ripasso reviews what's due English → Italian: nothing turns round
    // One card per due item: a noun, a phrase, an adjective's dictionary form, or one
    // conjugation of a verb (a different person each time)
    const keepVerbMode = verbMode, keepAdjMode = adjMode, keepPpMode = ppMode;
    verbMode = 'conjugations';
    ppMode = 'coniugazioni';
    adjMode = 'dictionary';
    const cards = list.flatMap(({ subj, n }) => {
      setCardContext(subj);
      const options = cardsForItem(n);
      const picked = SUBJECTS[subj].keepPairs ? options : [options[Math.floor(Math.random() * options.length)]];
      return picked.map(c => ({ ...c, key: `${subj}:${c.key}`, subject: subj }));
    });
    verbMode = keepVerbMode;
    adjMode = keepAdjMode;
    ppMode = keepPpMode;
    beginMixedRound(cards, labels, REVIEW_START);   // everything due; most overdue first in play
  }

  function renderRipasso() {
    renderSavedDeck();   // the saved deck sits just below
    const el = document.getElementById('ripasso');
    if (!el) { renderTableTabs(); return; }   // the bell's list stands in for the old panel
    el.title = 'A word counts as reviewed whichever deck you practise it in — Ripasso just gathers what\'s due, in the direction chosen here';
    const list = dueList(ripassoDir);
    const counts = {};
    for (const { subj } of list) counts[subj] = (counts[subj] || 0) + 1;
    const parts = RIPASSO_SECTIONS.filter(s => counts[s]).map(s => `${counts[s]} ${REVIEW_LABEL[s]}${counts[s] === 1 ? '' : 's'}`);
    const anyHistory = RIPASSO_SECTIONS.some(s => Object.keys(loadSrs(s, ripassoDir)).length);
    let text;
    if (list.length) {
      text = `<strong>${list.length}</strong> due today <span class="ripasso-parts">${parts.join(' · ')}</span>`;
    } else if (anyHistory) {
      const tomorrow = dueOnDay(ripassoDir, today() + 1);
      text = `All done for today ✓${tomorrow ? ` <span class="ripasso-parts">${tomorrow} due tomorrow</span>` : ''}`;
    } else {
      text = `<span class="ripasso-parts">Practise some nouns, verbs or adjectives and they'll come back here just before you'd forget them.</span>`;
    }
    el.innerHTML = `
      <div class="hand-fan" id="ripasso-fan"></div>
      <div class="hand-side">
        <div class="hand-head"><h2 class="hand-title">Ripasso del giorno</h2><div class="hand-sub">Every section — just before you'd forget</div></div>
        ${list.length ? `<div class="deck-readout hand-count"><strong class="hand-big">${list.length}</strong> <span class="hand-unit">due today</span></div><p class="table-deck-line ripasso-parts">${parts.join(' · ')}</p>`
          : `<p class="table-deck-line ripasso-text">${text}</p>`}
        <div class="setup-options"><div class="opt"><span class="opt-label">Direction</span><div class="mode-toggle" role="group" aria-label="Review direction">
          ${Object.entries(DIR_LABELS).map(([d, l]) => `<button type="button" class="mode-option${d === ripassoDir ? ' active' : ''}" data-ripasso-dir="${d}" aria-pressed="${d === ripassoDir}">${d === 'listen' ? '🔊' : l.short}</button>`).join('')}
        </div></div></div>
        ${list.length ? `<button type="button" class="submit start-btn" id="ripasso-start">▶ Start${list.length > REVIEW_START ? ` · ${REVIEW_START} of ${list.length}` : ''}</button>` : ''}
      </div>
    `;
    drawFan(document.getElementById('ripasso-fan'),
      RIPASSO_SECTIONS.filter(sec => counts[sec]).map(sec => ({ s: sec, label: SECTION_SHORT[sec] || SUBJECTS[sec].title, en: `${REVIEW_LABEL[sec]}s`, n: counts[sec], foot: ' due', attrs: ` data-ripasso-section="${sec}"` })).sort((a, b) => a.n - b.n),
      list.length ? null : (anyHistory ? 'All done for today ✓' : 'Nothing to review yet'));
    ripassoDue = list.length;
    renderTableTabs();
    el.querySelectorAll('[data-ripasso-dir]').forEach(b => b.addEventListener('click', () => {
      ripassoDir = b.dataset.ripassoDir;
      try { localStorage.setItem(RIPASSO_DIR_KEY, ripassoDir); } catch (e) { /* ignore */ }
      renderRipasso();
    }));
    const start = document.getElementById('ripasso-start');
    if (start) start.addEventListener('click', startRipasso);
  }

  // Returns 'full' | 'partial' | 'empty' for a given theme based on current selection
  function themeState(theme) {
    let selected = 0;
    for (const n of theme.nouns) if (selectedNouns.has(n)) selected++;
    if (selected === 0) return 'empty';
    if (selected === theme.nouns.length) return 'full';
    return 'partial';
  }

  // Return up to `count` noun keys ordered weakest first.
  // Weakness = error rate (with seen-count tie-break). Cards with zero
  // wrong answers don't count as weak; if we don't have enough, we pad
  // with random unseen ones so the button always returns something useful.
  // Shared "weakest first" ordering for the Focus list (takes noun keys).
  // Ranks by error rate (wrong ÷ seen), highest first. Unseen cards count as
  // 100% — nothing learned yet — and land just after cards you've got wrong
  // every single time. Ties: more wrong answers first (stronger evidence), then A–Z.
  function compareWeakness(a, b) {
    const sa = stats[a] || { seen: 0, wrong: 0 };
    const sb = stats[b] || { seen: 0, wrong: 0 };
    const ra = sa.seen > 0 ? sa.wrong / sa.seen : 1;
    const rb = sb.seen > 0 ? sb.wrong / sb.seen : 1;
    if (ra !== rb) return rb - ra;
    if (sa.wrong !== sb.wrong) return sb.wrong - sa.wrong;
    return a.localeCompare(b);
  }

  function weakestNouns(count) {
    if (isVerbSubject()) {
      // Ported from the verb game: wrongs / (attempts + 2). The +2 smoothing damps
      // small samples so a 1/1 miss doesn't outrank a well-attested 15/20 struggle.
      const scored = nounData.map(n => {
        const s = stats[n.noun] || { seen: 0, wrong: 0 };
        return { noun: n.noun, score: s.wrong / (s.seen + 2), wrong: s.wrong };
      });
      scored.sort((a, b) => (b.score - a.score) || (b.wrong - a.wrong) || (Math.random() - 0.5));
      let chosen = scored.filter(s => s.wrong > 0).slice(0, count).map(s => s.noun);
      if (chosen.length < count) {
        const chosenSet = new Set(chosen);
        const rest = shuffle(nounData.map(n => n.noun).filter(k => !chosenSet.has(k)));
        chosen = chosen.concat(rest.slice(0, count - chosen.length));
      }
      return chosen;
    }
    const scored = nounData.map(n => {
      const s = stats[n.noun] || { seen: 0, wrong: 0 };
      const rate = s.seen > 0 ? s.wrong / s.seen : 0;
      return { noun: n.noun, rate, wrong: s.wrong, seen: s.seen };
    });
    scored.sort((a, b) => {
      if (b.rate !== a.rate) return b.rate - a.rate;
      return b.wrong - a.wrong;
    });
    const weak = scored.filter(s => s.wrong > 0).slice(0, count);
    if (weak.length < count) {
      const have = new Set(weak.map(w => w.noun));
      const padPool = shuffle(nounData.filter(n => !have.has(n.noun)));
      for (const n of padPool) {
        if (weak.length >= count) break;
        weak.push({ noun: n.noun });
      }
    }
    return weak.map(w => w.noun);
  }

  // ===== DOM refs =====
  const container = document.getElementById('container');
  const gameArea = document.getElementById('game-area');
  const controlsEl = document.getElementById('controls');
  const scoreEl = document.getElementById('score');
  const currentEl = document.getElementById('current');
  const totalEl = document.getElementById('total');
  const dotsEl = document.getElementById('round-dots');

  // ===== Setup view =====
  // ===== Verbs: which persons to practise =====
  function renderPersonPicker() {
    const on = activePersons();
    const infFirst = document.getElementById('inf-first');
    if (infFirst) { const v = infinitiveFirst(); infFirst.classList.toggle('active', v); infFirst.setAttribute('aria-pressed', String(v)); }
    document.querySelectorAll('#person-picker .person-chip').forEach(b => {
      const active = on.includes(b.dataset.person);
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    document.querySelectorAll('#person-picker [data-set]').forEach(b => {
      const set = PERSON_SETS[b.dataset.set];
      b.classList.toggle('active', set.length === on.length && set.every(p => on.includes(p)));
    });
  }
  function wirePersonPicker() {
    const picker = document.getElementById('person-picker');
    if (!picker) return;
    renderPersonPicker();
    picker.addEventListener('click', e => {
      if (e.target.closest('#inf-first')) { saveInfinitiveFirst(!infinitiveFirst()); renderPersonPicker(); return; }   // infinito: one more word on the line (Dec 2026)
      const chip = e.target.closest('.person-chip'), set = e.target.closest('[data-set]');
      const hint = document.getElementById('person-hint');
      let next;
      if (chip) {
        const cur = activePersons(), p = chip.dataset.person;
        next = cur.includes(p) ? cur.filter(x => x !== p) : [...cur, p];
        if (!next.length) { hint.textContent = 'Keep at least one person.'; return; }
      } else if (set) next = PERSON_SETS[set.dataset.set];
      else return;
      hint.textContent = '';
      saveVerbPersons(subject, next);
      renderPersonPicker();
      updateReadout();
    });
  }

  // ===== Each section's chart: on its setup screen, and on demand in a round =====
  // The setup's one line: what to do, and the one rule that matters (the longer story is in Settings & more)
  const SETUP_LINES = {
    nouns: 'Add whole topics from the map to your hand. Answer with the article: <em>la stazione</em>.',
    verbs: 'Add the 50 most common from the map to your hand, then the next 50 — every person, or just the infinitive.',
    irregular: 'Add the 25 most common from the map to your hand, then the next 25 — every person, or just the infinitive.',
    determiners: 'Add whole groups below to your hand.',
    pronouns: 'Add whole groups below to your hand.',
    expressions: 'Add whole groups below to your hand.',
    mipiace: 'Add whole groups below to your hand.',
    adjectives: 'Add the 50 most common from the map to your hand, then the next 50 — the dictionary form, or all four forms.',
    avverbi: 'Add the 50 most common from the map to your hand, then the next 50. Accents don\'t count.',
    possessives: 'Add whole groups below to your hand.',
    determinanti: 'Add whole groups below to your hand.',
    pronomi: 'Add whole groups below to your hand.',
    prepositions: 'Add whole groups below to your hand.',
    sidice: 'Add whole groups below to your hand.',
    phrases: 'Add whole groups below to your hand.',
    sentences: 'Add whole groups of sentences below to your hand.'
  };
  // ===== Il mazzo in mano (Nov 2026): the deck as a hand of cards, one per whole topic =====
  // Newest on top; words picked one by one share a card of their own (Parole scelte); past
  // seven topics the oldest fold into a +N card; an empty slot says what to do next.
  // ===== The topics in your deck (Nov 2026) =====
  // The deck is a set of words, but the topics you add are remembered too, oldest first. Taking a
  // topic out removes its words except those another topic still in the deck has — so taking one
  // out never takes another with it — and a topic doesn't join your hand just because others
  // happen to cover its words. A topic wholly inside one you've added (-iare inside -are) is part
  // of it: it goes out with it, and taking it out on its own makes a hole in the bigger one. Picks
  // that aren't topics (Weakest 20, All, Da ripassare) replace the words; whatever whole topics
  // they cover then count as added. Each section keeps its own (subjectState).
  let deckTopics = null;   // topic keys, oldest first; null = work them out from the words
  const HAND_MAX = 7;
  const themeByKey = k => (THEMES || []).find(th => th.key === k);
  const topicWithin = (a, b) => a !== b && a.nouns.every(n => b.nouns.includes(n));   // a wholly inside b
  const topicComplete = th => th.nouns.every(n => selectedNouns.has(n));
  function coveredTopics() {   // whole topics among the words, minus those inside a bigger one
    const all = (THEMES || []).filter(th => th.nouns.length && topicComplete(th));
    return all.filter(th => !all.some(o => o.nouns.length > th.nouns.length && topicWithin(th, o)));
  }
  function syncDeckTopics() {   // worked out once from the words; a topic with none of its words left drops out
    if (deckTopics === null) {
      deckTopics = coveredTopics().map(th => th.key);
      // newly in the hand, so newest in the fan (Dec 2026: a verb chosen in Al contrario went to the back of the fan)
      for (const k of deckTopics) { const at = `${subject}:${k}`; if (!handSeq.includes(at)) handSeq.push(at); }
    }
    deckTopics = deckTopics.filter(k => { const th = themeByKey(k); return th && th.nouns.some(n => selectedNouns.has(n)); });
    return deckTopics;
  }
  function topicInHand(th) {   // added — or wholly inside a topic that was
    return syncDeckTopics().some(k => { const o = themeByKey(k); return o && (o === th || topicWithin(th, o)); });
  }
  function topicsIn(keys) {
    syncDeckTopics();
    for (const k of keys) {
      const th = themeByKey(k);
      if (!th) continue;
      th.nouns.forEach(n => selectedNouns.add(n));
      deckTopics = deckTopics.filter(x => x !== k).concat(k);
      handSeq = handSeq.filter(x => x !== `${subject}:${k}`).concat(`${subject}:${k}`);
    }
  }
  function topicsOut(keys) {
    syncDeckTopics();
    const out = keys.map(themeByKey).filter(Boolean), goes = o => out.some(x => x === o || topicWithin(o, x));   // these, and what's inside them
    deckTopics = deckTopics.filter(k => { const th = themeByKey(k); return th && !goes(th); });
    for (const th of out) {   // a word stays if a topic you added (still in) has it — unless that topic holds all of this one
      const keep = new Set(deckTopics.map(themeByKey).filter(o => o && !topicWithin(th, o)).flatMap(o => o.nouns));
      th.nouns.forEach(n => { if (!keep.has(n)) selectedNouns.delete(n); });
    }
  }
  function syncChipsToDeck() {
    gameArea.querySelectorAll('.verb-chip').forEach(c => c.classList.toggle('unselected', !selectedNouns.has(c.dataset.noun)));
  }
  // ===== La mia mano across sections (Nov 2026) =====
  // The hand gathers every section's deck (each keeps its own, in subjectState); inSection reads or
  // changes another section's without opening it. Start and A spasso play one section as before, and
  // several as one mixed round — each section's cards built as its own Start would build them.
  let otherSection = false, handSeq = [], tableTab = 'hand', ripassoDue = null;
  try { const tt = localStorage.getItem(TABLE_TAB_KEY); if (['hand', 'ripasso', 'saved'].includes(tt)) tableTab = tt; } catch (e) { /* default */ }
  function inSection(s, fn) {
    if (s === subject) return fn();
    const keep = { subject, nounData, THEMES, FREQUENCY_ORDER, frequencyRank, stats, associations, selectedNouns, deckTopics, capValue, capMode, otherSection, kind: container.dataset.kind };
    const st = subjectState[s], cfg = SUBJECTS[s];
    subject = s;
    nounData = cfg.items;
    THEMES = cfg.themes;
    FREQUENCY_ORDER = cfg.frequency;
    frequencyRank = Object.fromEntries(FREQUENCY_ORDER.map((n, i) => [n, i + 1]));
    stats = loadStats();
    associations = loadAssociations();
    selectedNouns = st.selected;
    deckTopics = st.topics === undefined ? null : st.topics;
    capValue = st.capValue;
    capMode = st.capMode;
    otherSection = true;
    container.dataset.kind = cfg.kind;
    try { return fn(); } finally {
      st.topics = deckTopics;   // whatever changed there stays with that section
      ({ subject, nounData, THEMES, FREQUENCY_ORDER, frequencyRank, stats, associations, selectedNouns, deckTopics, capValue, capMode, otherSection } = keep);
      container.dataset.kind = keep.kind;
    }
  }
  function handSections() {   // the sections with something in the hand, in the banner's order
    return FAMILIES.flatMap(f => f.sections).filter(s => SUBJECTS[s]
      && (s === subject ? selectedNouns.size > 0 : !!(subjectState[s] && subjectState[s].selected && subjectState[s].selected.size))
      && inSection(s, () => nounData.some(n => selectedNouns.has(n.noun))));
  }
  function handTotals() {
    const sections = handSections();
    let words = 0, cards = 0, pool = 0, frequent = false;
    for (const s of sections) inSection(s, () => {
      words += nounData.filter(n => selectedNouns.has(n.noun)).length;
      const p = poolCardCount(), c = effectiveDeckSize();
      pool += p; cards += c;
      frequent = frequent || (c < p && capMode === 'frequent');
    });
    return { sections, words, cards, pool, frequent };
  }
  // IT → EN, locked till 80% (Dec 2026, Nassim chose B of the canvas "Il Mazzo — locking Italian → English",
  // DqSE8gPacLHvn32nrzyhqJ): Italian → English can be chosen only when every word in play goes that way (openKeys: a
  // topic of its at 80%). Till then the button is locked — a padlock, and a bar filling as the topic furthest from 80%
  // nears it; a tap nudges it and the dock's line says how far. No more rounds half one way, half the other.
  // lockHolding: for each shut word the nearest of its topics (the hand's own first); each of those once, furthest from
  // 80% first (Dec 2026, Nassim: the pop-out names every topic holding it, not just the weakest).
  function lockHolding(s, shut, prefer) {
    const cfg = SUBJECTS[s], themes = cfg.themes || [], parents = new Set(themes.map(t => t.sub).filter(Boolean));
    const srs = loadSrs(s, 'en-it'), st = readStats(s, 'en-it'), known = new Set(), score = new Map();
    for (const n of cfg.items) if (knowState(srs[n.noun], st[n.noun]).known) known.add(n.noun);
    const of = t => {
      if (!score.has(t.key)) { const k = t.nouns.filter(x => known.has(x)).length, need = unlockNeed(t.nouns.length); score.set(t.key, { id: `${s}:${t.key}`, label: t.label, known: k, n: t.nouns.length, need, fill: need ? Math.min(1, k / need) : 1 }); }
      return score.get(t.key);
    };
    const usable = themes.filter(t => !parents.has(t.key) && t.nouns && t.nouns.length), held = new Map();
    for (const w of shut) {
      const mine = usable.filter(t => t.nouns.includes(w)), pref = mine.filter(t => prefer.has(t.key));
      const best = (pref.length ? pref : mine).map(of).sort((a, b) => b.fill - a.fill)[0] || { id: `${s}:`, label: cfg.title, known: 0, n: 1, need: 1, fill: 0 };
      held.set(best.id, best);
    }
    return [...held.values()];
  }
  const lockOf = held => {   // { locked, weak: the furthest from 80%, held: every topic holding it, furthest first, fill }
    if (!held.length) return LOCK_OPEN;
    held.sort((a, b) => a.fill - b.fill);
    return { locked: true, weak: held[0], held, fill: held[0].fill };
  };
  const LOCK_OPEN = { locked: false, weak: null, held: [], fill: 1 };
  function handLock() {   // lockOf the hand's shut words (an empty hand: locked, weak null)
    if (window.MAZZO_IT_EN_OPEN) return LOCK_OPEN;   // the test harness: every topic open
    const parts = handSections();
    if (!parts.length) return { locked: true, weak: null, held: [], fill: 0 };   // nothing in the hand: nothing at 80% yet
    const held = [];
    for (const s of parts) if (bothWays(s)) inSection(s, () => {
      const keys = openKeys(s), play = playableKeys(), shut = nounData.filter(n => play.has(n.noun) && !keys.has(n.noun)).map(n => n.noun);
      if (!shut.length) return;
      const hand = new Set(syncDeckTopics());
      (THEMES || []).forEach(t => { if (t.sub && hand.has(t.sub)) hand.add(t.key); });   // a topic with rows inside: its rows
      held.push(...lockHolding(s, shut, hand));
    });
    return lockOf(held);
  }
  function lockWhy(L) {   // a locked button's why, in words (its aria-label; under the option in a phone's list)
    const w = L.weak;
    if (!w) return 'Opens when every topic in your hand is at 80%';
    const more = Math.max(1, w.need - w.known);
    const others = (L.held || []).length - 1;
    return `Opens at 80% · ${w.label}: ${more} more word${more === 1 ? '' : 's'}` + (others > 0 ? ` · ${others} more topic${others === 1 ? '' : 's'} under 80%` : '');
  }

  const LOCK_INNER = label => '<svg class="lock-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="10.5" width="15" height="10.5" rx="2"/><path class="lock-shackle" d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg>'
    + `<span class="lock-label">${label}</span><span class="lock-bar" aria-hidden="true"><i></i></span>`;
  const SPASSO_ICO = '<svg class="spasso-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1v-6h3z"/><path d="M3 19a2 2 0 0 0 2 2h1v-6H3z"/></svg>';
  function paintLock(btn, L) {   // a locked IT → EN: no choosing it, the bar at how far, the why in its title
    if (!btn) return;
    const locked = !!(L && L.locked) && !btn.classList.contains('active');
    btn.classList.toggle('locked', locked);
    if (locked) {
      btn.setAttribute('aria-disabled', 'true');
      btn.style.setProperty('--lock-fill', String(L.fill));
      btn.dataset.why = L.weak ? `${L.weak.label} · ${Math.max(1, L.weak.need - L.weak.known)} more to 80%` : 'every topic at 80%';   // short: a phone's list shows it under the option
      btn.setAttribute('aria-label', `IT → EN, locked: ${lockWhy(L)}`);
      btn.removeAttribute('title');   // the pop-out says it
      btn._lock = L;
    } else {
      btn.removeAttribute('aria-disabled');
      btn.removeAttribute('aria-label');
      btn.style.removeProperty('--lock-fill');
      delete btn.dataset.why;
      btn._lock = null;
      btn.title = L ? 'Italian → English: every topic in your hand is 80% known English → Italian' : '';
    }
  }
  function lockNudge(btn) {   // a tap on the lock: a small shake, nothing chosen
    btn.classList.remove('nudge');
    void btn.offsetWidth;   // restart the animation
    btn.classList.add('nudge');
    setTimeout(() => btn.classList.remove('nudge'), 450);
  }
  // Why it's locked, in a pop-out over the button (Nassim, Dec 2026: nothing may move or reshape the dock) — position:
  // fixed, on the body, so neither the dock nor the round menu's drawer changes shape or clips it. A tap shows it for a
  // few seconds (and nudges the button); a mouse over the button shows it while there; a click elsewhere, Escape, a
  // scroll or a new view hides it. In a phone's direction list the why is under the option itself (data-why).
  let handLockWas = null, lockPopTimer = 0, lockPopFor = null;
  const LOCK_POP_MAX = 6;   // topics listed; the rest as a count
  const LP_ICO = '<svg class="lp-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="10.5" width="15" height="10.5" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg>';
  function lockPopHTML(L) {
    const w = L && L.weak, head = `<div class="lp-head">${LP_ICO}Italian → English opens at 80%</div>`;
    if (!w) return `${head}<p class="lp-sub">Every topic in your hand needs to be 80% known English → Italian first.</p>`;
    const held = L.held && L.held.length ? L.held : [w], rest = held.length - LOCK_POP_MAX;
    const rows = held.slice(0, rest > 1 ? LOCK_POP_MAX : held.length).map(t => {
      const more = Math.max(1, t.need - t.known), pct = Math.round(t.known / t.n * 100);
      return `<div class="lp-row"><div class="lp-topic"><span class="lp-name">${escapeHTML(t.label)}</span><span class="lp-n">${pct}% · ${more} more word${more === 1 ? '' : 's'}</span></div>`
        + `<div class="lp-bar" aria-hidden="true"><i style="width: ${Math.min(100, pct)}%"></i><b></b></div></div>`;
    }).join('');
    return `${head}<p class="lp-sub">Every topic in your hand needs 80% known English → Italian first.</p>${rows}`
      + (rest > 1 ? `<p class="lp-more">+ ${rest} more topics under 80%</p>` : '');
  }
  function showLockPop(btn, how) {
    const L = btn && btn._lock;
    if (!L) return;
    const pop = lockPopEl();
    pop.innerHTML = lockPopHTML(L);
    pop.hidden = false;
    popOver(pop, btn);
    lockPopFor = { btn, how };
    clearTimeout(lockPopTimer);
    if (how === 'tap') lockPopTimer = setTimeout(hideLockPop, 3600);
  }
  function lockPopEl(cls = '') {   // the one pop-out: a locked button's, or a locked stage's (Il percorso)
    let pop = document.getElementById('lock-pop');
    if (!pop) { pop = document.createElement('div'); pop.id = 'lock-pop'; pop.setAttribute('role', 'status'); document.body.appendChild(pop); }
    pop.className = `lock-pop${cls}`;
    return pop;
  }
  function popOver(pop, btn) {   // a pop-out over its button, centred on it, kept 10px inside the window, its arrow on the button
    const r = btn.getBoundingClientRect(), half = pop.offsetWidth / 2, winW = window.innerWidth || 0;
    pop.style.left = `${Math.round(winW && half ? Math.min(Math.max(r.left + r.width / 2, half + 10), winW - half - 10) : r.left + r.width / 2)}px`;
    pop.style.top = `${Math.round(r.top)}px`;
    pop.style.setProperty('--arrow-x', `${Math.round(r.left + r.width / 2 - (parseFloat(pop.style.left) - half))}px`);
    pop.style.setProperty('--pop-room', `${Math.round(r.top)}px`);   // the height above the button
  }
  function hideLockPop() {
    clearTimeout(lockPopTimer);
    lockPopFor = null;
    const pop = document.getElementById('lock-pop');
    if (pop) pop.hidden = true;
  }
  document.addEventListener('click', e => { if (lockPopFor && !(e.target.closest && e.target.closest('.locked, .pc-stop-locked, #lock-pop'))) hideLockPop(); }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && lockPopFor) hideLockPop(); });
  window.addEventListener('scroll', () => { if (lockPopFor) hideLockPop(); });   // the page's own scroll (a panel's redraw scrolls inside itself)
  window.addEventListener('resize', () => { if (lockPopFor) hideLockPop(); });
  function wireLockPop(btn) {   // a mouse over a locked button: the pop-out while it's there
    if (!btn) return;
    btn.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && btn.classList.contains('locked') && !btn.closest('.dir-open')) showLockPop(btn, 'hover'); });
    btn.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && lockPopFor && lockPopFor.btn === btn && lockPopFor.how === 'hover') hideLockPop(); });
  }
  function tapLock(btn) {   // a tap on the lock: a small shake, nothing chosen, and why
    lockNudge(btn);
    if (!btn.closest('.dir-open')) showLockPop(btn, 'tap');   // a phone's list says it under the option
  }
  function syncHandLock(L) {
    const btn = document.querySelector('#direction-toggle [data-direction="it-en"]');
    paintLock(btn, L);
    if (btn && L && handLockWas === true && !L.locked && !btn.classList.contains('active')) {   // it opened since last time: the bar fills green, the lock springs
      btn.classList.add('just-opened');
      setTimeout(() => btn.classList.remove('just-opened'), 2400);
    }
    if (L) handLockWas = L.locked;
    if (lockPopFor && lockPopFor.btn === btn) { if (btn && btn.classList.contains('locked')) showLockPop(btn, lockPopFor.how); else hideLockPop(); }
  }
  function handDirection(dir) {   // the hand's one direction: every section follows (the switch, and the lock's fallback)
    direction = dir;
    Object.values(subjectState).forEach(st => { st.direction = direction; });
    document.querySelectorAll('#direction-toggle .mode-option').forEach(b => b.classList.toggle('active', b.dataset.direction === direction));
    if (SUBJECTS[subject].numeri || SUBJECTS[subject].pronomi) document.querySelectorAll('#mode-toggle .mode-option').forEach(b => { b.classList.toggle('active', b.dataset.mode === direction); b.setAttribute('aria-pressed', String(b.dataset.mode === direction)); });
    stats = loadStats();   // each direction keeps its own progress
    if (document.getElementById('setup-meta')) renderSetupMeta();
  }

  function handCards() {   // every section's part, built as that section's own Start would build it
    return handSections().flatMap(s => inSection(s, () => passiveDeck().map(c => ({ ...c, key: `${s}:${c.key}`, subject: s }))));
  }
  function handLabels(parts) {
    return { title: 'La mia mano', subtitle: `Il Mazzo · ${parts.map(s => SECTION_SHORT[s] || SUBJECTS[s].title).join(' · ')}`, doc: 'Il Mazzo · La mia mano' };
  }
  function startHand() {
    const parts = handSections();
    if (!parts.length) return;
    if (parts.length === 1 && parts[0] === subject) { startGame(); return; }   // just this section: a round as before
    const cards = handCards();
    if (!cards.length) return;
    enterMixed(direction);
    beginMixedRound(cards, handLabels(parts), cards.length);
  }
  function startPassiveHand() {
    const parts = handSections();
    if (!parts.length) return;
    if (parts.length === 1 && parts[0] === subject) { startPassive(); return; }
    startPassive(inPlayOrder(passiveCut(shuffleDeck(handCards()))));   // at most PASSIVE_MAX, from every section at random
  }
  // A spasso, chosen (Dec 2026, Nassim: the headphones open a pop-out, like the lock's, to pick the words): #spasso-pop,
  // fixed on the body over the button. A row per word of the hand (a verb's forms are one word, costing its cards), up to
  // PASSIVE_MAX cards in all; it opens with nothing chosen (Dec 2026, Nassim: I always choose the words myself). ▶ plays them.
  let spassoPop = null;   // the open pop-out's { words, sel }
  const ARTICLE_RE = /^(?:il|lo|la|i|gli|le|un|uno|una)\s+|^(?:l|un|dell|all|nell|sull)['’]\s*/i;
  function spassoWords() {   // the hand's words, a section at a time (in the hand's order), each A to Z (Numeri by value)
    const groups = new Map(), order = handSections();
    for (const c of handCards()) {
      const id = `${c.subject}:${c.noun}`;
      if (!groups.has(id)) groups.set(id, { id, s: c.subject, cards: [] });
      groups.get(id).cards.push(c);
    }
    const words = [...groups.values()].map(g => {
      const one = g.cards.length === 1 && g.cards[0], item = (SUBJECTS[g.s].items || []).find(n => n.noun === g.cards[0].noun) || {};
      return { ...g, label: String(one ? one.italian : (item.display || item.it || item.noun)), en: String(one ? one.english : (item.en || g.cards[0].english || '')) };
    });
    const bare = w => w.label.replace(ARTICLE_RE, '').toLowerCase();
    return words.sort((a, b) => (order.indexOf(a.s) - order.indexOf(b.s))
      || (a.cards[0].num != null && b.cards[0].num != null ? a.cards[0].num - b.cards[0].num : bare(a).localeCompare(bare(b), 'it')));
  }
  const spassoCount = (words, sel) => words.reduce((n, w) => n + (sel.has(w.id) ? w.cards.length : 0), 0);
  function spassoFill(words, sel, from) {   // add words from `from` while they fit
    let n = spassoCount(words, sel);
    from.forEach(w => { if (!sel.has(w.id) && n + w.cards.length <= PASSIVE_MAX) { sel.add(w.id); n += w.cards.length; } });
    return sel;
  }
  function spassoPopHTML() {
    const { words, sel } = spassoPop, n = spassoCount(words, sel), multi = new Set(words.map(w => w.s)).size > 1;
    let sect = '';
    const rows = words.map(w => {
      const on = sel.has(w.id), off = !on && n + w.cards.length > PASSIVE_MAX;
      const head = multi && w.s !== sect ? `<div class="sp-sect">${escapeHTML(SECTION_SHORT[w.s] || SUBJECTS[w.s].title)}</div>` : '';
      sect = w.s;
      return `${head}<button type="button" class="sp-word${on ? ' on' : ''}" data-sp-word="${escapeHTML(w.id)}" aria-pressed="${on}"${off ? ' aria-disabled="true"' : ''}>`
        + `<span class="sp-box" aria-hidden="true"></span><span class="sp-it" lang="it">${escapeHTML(w.label)}</span>`
        + `<span class="sp-en">${escapeHTML(w.en)}${w.cards.length > 1 ? ` · ${w.cards.length} forms` : ''}</span></button>`;
    }).join('');
    return `<div class="lp-head sp-head">${SPASSO_ICO}A spasso</div>`
      + `<p class="lp-sub">Choose up to ${PASSIVE_MAX} cards to hear, each the Italian then the English.</p>`
      + `<div class="sp-tools"><span class="sp-n" aria-live="polite">${n} of ${PASSIVE_MAX}</span>`
      + `<button type="button" class="sp-link" data-sp="random">Random</button><button type="button" class="sp-link" data-sp="none">Clear</button></div>`
      + `<div class="sp-list">${rows}</div>`
      + `<button type="button" class="submit sp-play" data-sp="play"${n ? '' : ' disabled'}>▶ Play ${n} card${n === 1 ? '' : 's'}</button>`;
  }
  function drawSpassoPop(focusSel) {   // focusSel: a word's id or a tool's data-sp
    const pop = document.getElementById('spasso-pop'), list = pop.querySelector('.sp-list'), top = list ? list.scrollTop : 0;
    pop.innerHTML = spassoPopHTML();
    pop.querySelector('.sp-list').scrollTop = top;
    const f = focusSel && [...pop.querySelectorAll('[data-sp-word], [data-sp]')].find(b => (b.dataset.spWord || b.dataset.sp) === focusSel);
    if (f) f.focus({ preventScroll: true });   // the button pressed, drawn afresh
  }
  function showSpassoPop() {
    const btn = document.getElementById('spasso-btn');
    if (!btn || btn.getAttribute('aria-disabled') === 'true') return;
    const words = spassoWords();
    if (!words.length) return;
    hideLockPop();
    spassoPop = { words, sel: new Set() };
    let pop = document.getElementById('spasso-pop');
    if (!pop) {
      pop = document.createElement('div');
      pop.id = 'spasso-pop'; pop.className = 'lock-pop spasso-pop';
      pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'A spasso: choose the cards to hear');
      pop.addEventListener('click', spassoPopClick);
      document.body.appendChild(pop);
    }
    pop.hidden = false;
    drawSpassoPop();
    popOver(pop, btn);
    btn.setAttribute('aria-expanded', 'true');
    const first = pop.querySelector('[data-sp-word]');
    if (first) first.focus({ preventScroll: true });   // nothing chosen yet: start at the first word
  }
  function hideSpassoPop(focusBtn) {
    if (!spassoPop) return;
    spassoPop = null;
    const pop = document.getElementById('spasso-pop'), btn = document.getElementById('spasso-btn');
    if (pop) pop.hidden = true;
    if (btn) { btn.setAttribute('aria-expanded', 'false'); if (focusBtn) btn.focus({ preventScroll: true }); }
  }
  function spassoPopClick(e) {
    const t = e.target.closest('[data-sp-word], [data-sp]');
    if (!t || !spassoPop) return;
    const { words, sel } = spassoPop;
    if (t.dataset.spWord) {
      const w = words.find(x => x.id === t.dataset.spWord);
      if (!w) return;
      if (sel.has(w.id)) sel.delete(w.id);
      else if (spassoCount(words, sel) + w.cards.length <= PASSIVE_MAX) sel.add(w.id);
      else return;   // no room: take one out first
      drawSpassoPop(w.id);
      return;
    }
    if (t.dataset.sp === 'play') {
      const cards = words.filter(w => sel.has(w.id)).flatMap(w => w.cards);
      hideSpassoPop();
      if (cards.length) startPassive(inPlayOrder(shuffleDeck(cards)));
      return;
    }
    spassoPop.sel = t.dataset.sp === 'random' ? spassoFill(words, new Set(), shuffle(words)) : new Set();
    drawSpassoPop(t.dataset.sp);
  }
  document.addEventListener('click', e => { if (spassoPop && !(e.target.closest && e.target.closest('#spasso-pop, #spasso-btn'))) hideSpassoPop(); }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && spassoPop) { e.preventDefault(); hideSpassoPop(true); } });
  window.addEventListener('resize', () => { if (spassoPop) hideSpassoPop(); });
  function clearHand() {   // the whole hand: every section's deck
    for (const s of Object.keys(SUBJECTS)) {
      const st = subjectState[s];
      if (s === subject || !st || !st.selected) continue;
      st.selected.clear();
      st.topics = [];
      st.hidden = [];
    }
    selectedNouns.clear();
    deckTopics = [];
    handSeq = [];
    syncChipsToDeck();
    updateReadout();
  }
  // Your hand, kept on this device (Dec 2026, Nassim: it emptied on every reload): each section's words and the topics
  // you added, and the fan's order. saveHand() runs from updateReadout, which every change to the
  // hand goes through — mapPractise's and Racconti's one-round picks included, so their put-back is saved too — never
  // while another section is swapped in (inSection) or in a mixed round, whose cards set the section card by card.
  // loadHand() runs once at start-up and after a restore. Per device, not synced; in backups.
  const HAND_KEY = 'mazzo-hand-v1';
  let handWritten = null;   // the last thing written, so an unchanged hand isn't written again
  function handSnapshot() {
    const sections = {};
    for (const s of Object.keys(SUBJECTS)) {
      const st = subjectState[s], sel = s === subject ? selectedNouns : st && st.selected;
      if (!sel || !sel.size) continue;
      const top = s === subject ? deckTopics : st.topics;
      sections[s] = { w: [...sel], t: Array.isArray(top) ? top : null };
    }
    return Object.keys(sections).length ? { sections, seq: handSeq } : null;
  }
  function saveHand() {
    if (otherSection || reviewMode || !subject) return;
    const snap = handSnapshot(), raw = snap ? JSON.stringify(snap) : null;
    if (raw === handWritten) return;
    handWritten = raw;
    try { if (raw) localStorage.setItem(HAND_KEY, raw); else localStorage.removeItem(HAND_KEY); } catch (e) { /* storage unavailable */ }
  }
  function loadHand() {
    let v = null;
    try { v = JSON.parse(localStorage.getItem(HAND_KEY) || 'null'); } catch (e) { /* unreadable: the hand starts empty */ }
    if (!v || typeof v !== 'object' || !v.sections || typeof v.sections !== 'object') { handWritten = null; return; }   // none saved (a backup without one): what's in hand is written at the next change
    const was = v.sections;   // a hand kept before two sections were joined: its cards go to the section they're in now
    for (const [from, to] of Object.entries(RETIRED)) {
      const a = was[from], b = was[to] || { w: [], t: [] };
      if (!a || !Array.isArray(a.w)) continue;
      const keep = Array.isArray(a.t) && Array.isArray(b.t) && a.t.every(k => SUBJECTS[to].themes.some(th => th.key === k));   // a topic that's gone (dispiacere): worked out from the words
      was[to] = { w: [...(Array.isArray(b.w) ? b.w : []), ...a.w], t: keep ? [...b.t, ...a.t] : null };
      delete was[from];
    }
    if (Array.isArray(v.seq)) v.seq = v.seq.map(at => { const i = String(at).indexOf(':'), to = i > 0 && RETIRED[String(at).slice(0, i)]; return to ? to + String(at).slice(i) : at; });
    for (const [s, st] of Object.entries(subjectState)) {
      const x = v.sections[s], cfg = SUBJECTS[s];
      const own = cfg && x && Array.isArray(x.w) ? new Map(cfg.items.map(n => [String(n.noun), n.noun])) : new Map();   // words still in the deck
      st.selected = new Set((x && Array.isArray(x.w) ? x.w : []).filter(k => own.has(String(k))).map(k => own.get(String(k))));
      const themes = new Set((cfg && cfg.themes || []).map(th => th.key));
      st.topics = x && Array.isArray(x.t) ? x.t.filter(k => themes.has(k)) : null;
      st.hidden = [];
    }
    handSeq = (Array.isArray(v.seq) ? v.seq : []).filter(at => {
      const i = typeof at === 'string' ? at.indexOf(':') : -1, s = i > 0 ? at.slice(0, i) : '';
      return !!SUBJECTS[s] && (SUBJECTS[s].themes || []).some(th => th.key === at.slice(i + 1));
    });
    if (subject) { selectedNouns = subjectState[subject].selected; deckTopics = subjectState[subject].topics; }
    handWritten = JSON.stringify(v);
  }
  // The fan fits its room (Nov 2026): if the usual overlap would spill the cards past the fan's edge or under
  // + Add, they share the room evenly instead — on any screen, with any number of cards. The first card's tilt
  // sits in the fan's left padding; the last one's in + Add's margin.
  function fitHandFan(fan) {
    const cards = [...fan.querySelectorAll('.hand-card:not(.hand-slot)')];
    cards.forEach(c => { c.style.marginLeft = ''; c.style.marginRight = ''; });
    if (cards.length < 2 || !fan.clientWidth) return;
    const cs = getComputedStyle(fan), slot = fan.querySelector('.hand-slot');
    const slotRoom = slot && slot.offsetWidth ? slot.offsetWidth + parseFloat(getComputedStyle(slot).marginLeft) : 0;
    const w = cards[0].offsetWidth, mid = getComputedStyle(cards[1]);
    const tilt = slotRoom ? 0 : Math.ceil(cards[0].offsetHeight * 0.11);   // the last card's tilted corner (13°), when no + Add margin takes it
    const room = fan.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - slotRoom - tilt;
    const usual = w + parseFloat(mid.marginLeft) + parseFloat(mid.marginRight);   // each card's step along the row, as the stylesheet has it
    const share = (room - w) / (cards.length - 1);   // the step that just fills the room
    if (usual > 0 && usual <= share) return;          // the usual fan fits: leave it be
    const step = Math.max(8, usual > 0 ? Math.min(usual, share) : share);   // never backwards (a big overlap on small cards), never past the room
    const m = `${(step - w) / 2}px`;
    cards.forEach((c, i) => { if (i > 0) c.style.marginLeft = m; if (i < cards.length - 1) c.style.marginRight = m; });
  }
  let handFitTimer = 0;
  window.addEventListener('resize', () => { clearTimeout(handFitTimer); handFitTimer = setTimeout(() => { const f = document.getElementById('hand-fan'); if (f) fitHandFan(f); }, 120); });
  function renderHand() {
    const fan = document.getElementById('hand-fan');
    if (!fan) return;
    const cfg = SUBJECTS[subject], items = [];
    for (const s of handSections()) inSection(s, () => {
      const inHand = syncDeckTopics().map(themeByKey).filter(Boolean);
      const shown = inHand.filter(th => !inHand.some(o => o.nouns.length > th.nouns.length && topicWithin(th, o)));   // -iare is part of -are's card
      const covered = new Set(inHand.flatMap(th => th.nouns));
      const loose = nounData.filter(n => selectedNouns.has(n.noun) && !covered.has(n.noun)).length;
      const sc = mapScope(s);   // Presente in Conjugations: its forms
      for (const th of shown) { const x = scopeTopic(sc, th); items.push({ s, key: th.key, label: th.label, en: th.handEn || th.en, n: th.nouns.length, have: th.nouns.filter(n => selectedNouns.has(n)).length, pct: x.pct, ways: x.ways, done: x.done, till: x.freshTill, at: handSeq.indexOf(`${s}:${th.key}`) }); }
      if (loose) items.push({ s, loose, at: 1e9 });
    });
    items.sort((a, b) => a.at - b.at);   // in the order added; words picked one by one last
    // the hand sits at the window's foot (Dec 2026): what it's built from is above it. An empty hand is a card you
    // can press (The empty hand, Dec 2026): its label short, the longer hint its tooltip; handAddTap goes up there
    const slotText = { add: true,
      label: cfg.map ? 'Add a topic' : cfg.racconti ? 'Add a story' : cfg.themes && cfg.themes.length ? 'Add a group' : 'Add a topic',
      hint: cfg.map ? (mapPrefs().hidden ? 'Show the map above to add a topic' : 'Tap ＋ Add on a topic above') : cfg.racconti ? 'Tap ＋ Add in a story’s Le mie parole' : (cfg.themes && cfg.themes.length ? 'Tap a group above to add it' : 'Add topics in any section') };
    drawFan(fan, items.map(it => it.loose
      ? { s: it.s, loose: true, label: 'Parole scelte', en: 'picked one by one', n: it.loose, foot: ` ${escapeHTML(it.loose === 1 ? SUBJECTS[it.s].itemWord : SUBJECTS[it.s].itemWords)}`, remove: '__loose', removeLabel: `Take the single ${SUBJECTS[it.s].itemWords} out`, attrs: ` data-section="${it.s}"` }
      : { s: it.s, label: it.label, en: it.en, n: it.have < it.n ? `${it.have}/${it.n}` : it.n, pct: it.pct, cls: it.done ? 'hand-done' : '', stamp: it.done ? stampSVG(it.till, 'hand-stamp') : '',
          foot: it.done ? ' · completo' : ` · ${it.pct}% known${it.ways === 'open' ? ' · ⇄' : ''}`, remove: it.key, removeLabel: `Take ${it.label} out of your hand`, attrs: ` data-topic="${it.key}" data-section="${it.s}"` }), slotText);
  }
  // ===== The table's fans (Nov 2026): La mia mano, Ripasso del giorno and Il mazzo salvato, all as cards =====
  // items: { s (section), label, en, n (the number on the card), foot, pct (a known bar), stamp (completo's postmark) | loose | remove (✕) | attrs }
  // Past seven the oldest fold into a +N card; single-word cards go last; a slot card, if given, after them.
  function fanTag(s) {
    const f = familyOf(s);
    return `<span class="hand-sect"><i style="background: ${f ? f.color : 'var(--ink-faded)'}"></i>${escapeHTML(SECTION_SHORT[s] || (SUBJECTS[s] ? SUBJECTS[s].title : s))}</span>`;
  }
  function drawFan(fan, items, slotText) {
    if (!fan) return;
    const main = items.filter(it => !it.loose), loosies = items.filter(it => it.loose);
    const shown = main.slice(-HAND_MAX), folded = main.length - shown.length;
    const all = [...(folded ? [{ more: folded }] : []), ...shown, ...loosies, ...(slotText ? [{ slot: slotText }] : [])];
    // Only the cards fan out (Nov 2026): the + Add slot stands upright after a gap, never under a card; the
    // stacking order is a variable (--z), so a card hovered or focused can come to the top
    const cards = all.filter(it => !it.slot);
    const count = cards.length, spread = Math.min(26, 7 * (count - 1)), step = count > 1 ? spread / (count - 1) : 0;
    const overlap = count <= 4 ? 18 : Math.min(58, 18 + (count - 4) * 10);
    fan.innerHTML = all.map(it => {
      const ci = cards.indexOf(it);
      const rot = it.slot || count < 2 ? 0 : -spread / 2 + step * ci, lift = Math.round(Math.abs(rot) * 1.6);
      const pos = `style="--rot: ${rot.toFixed(1)}deg; --lift: ${lift}px; --ov: ${overlap}px; --z: ${it.slot ? 0 : ci + 1}"`;
      if (it.slot && it.slot.add) return `<div class="hand-card hand-slot hand-empty" ${pos}><span class="hand-ghost" aria-hidden="true"></span><span class="hand-ghost" aria-hidden="true"></span>`
        + `<button type="button" class="hand-add" data-hand-add title="${escapeHTML(it.slot.hint)}"><span class="hand-plus" aria-hidden="true">＋</span><span>${escapeHTML(it.slot.label)}</span></button></div>`;
      if (it.slot) return `<div class="hand-card hand-slot" ${pos}><span class="hand-plus" aria-hidden="true">＋</span><span>${it.slot}</span></div>`;
      if (it.more) return `<div class="hand-card hand-more" ${pos}><div class="hand-mid"><span class="hand-name">+${it.more}</span><span class="hand-en">more topic${it.more === 1 ? '' : 's'}</span></div></div>`;
      const x = it.remove ? `<button type="button" class="hand-x" data-hand-remove="${it.remove}" data-section="${it.s}" aria-label="${escapeHTML(it.removeLabel || 'Take it out')}">✕</button>` : '';
      const size = it.label.length > 13 ? ' longer' : it.label.length > 9 ? ' long' : '';
      return `<div class="hand-card${it.loose ? ' hand-loose' : ''}${it.cls ? ` ${it.cls}` : ''}" ${pos}${it.attrs || ''}><div class="hand-top">${fanTag(it.s)}${x}</div>`
        + `<div class="hand-mid"><span class="hand-name${size}">${escapeHTML(it.label)}</span><span class="hand-en">${escapeHTML(it.en || '')}</span></div>`
        + `<div class="hand-known">${it.pct != null ? `<span class="hand-bar"><i style="width: ${it.pct}%"></i></span>` : ''}<span><span class="hand-n">${it.n}</span>${it.foot || ''}</span></div>${it.stamp || ''}</div>`;
    }).join('');
    fitHandFan(fan);
  }
  // The saved deck, gathered back into the topics it came from: in each section, the topic holding most
  // of what's left, then the next — words in no topic of two or more share a Parole scelte card
  function savedDeckItems(sv) {
    const byKey = new Map((sv.cards || []).map(c => [c.key, c])), per = new Map();
    for (const k of sv.deck || []) {
      const c = byKey.get(k);
      const sec = c && (c.subject || sv.subject);
      if (!c || !sec || !SUBJECTS[sec]) continue;
      if (!per.has(sec)) per.set(sec, new Map());
      const m = per.get(sec);
      m.set(c.noun, (m.get(c.noun) || 0) + 1);
    }
    const items = [], cardsOf = (m, keys) => keys.reduce((a, x) => a + m.get(x), 0);
    for (const [sec, m] of per) {
      const left = new Set(m.keys()), themes = SUBJECTS[sec].themes || [];
      for (;;) {
        let best = null, bestN = 0;
        for (const th of themes) {
          const k = th.nouns.reduce((a, x) => a + (left.has(x) ? 1 : 0), 0);
          if (k > bestN || (k === bestN && k > 0 && best && th.nouns.length < best.nouns.length)) { best = th; bestN = k; }
        }
        if (!best || bestN < 2) break;
        const inIt = best.nouns.filter(x => left.has(x)), n = cardsOf(m, inIt);
        inIt.forEach(x => left.delete(x));
        items.push({ s: sec, label: best.label, en: best.en, n, foot: ` card${n === 1 ? '' : 's'}`, attrs: ` data-saved-topic="${best.key}" data-section="${sec}"` });
      }
      if (left.size) {
        const n = cardsOf(m, [...left]);
        items.push({ s: sec, loose: true, label: 'Parole scelte', en: 'picked one by one', n, foot: ` card${n === 1 ? '' : 's'}`, attrs: ` data-section="${sec}"` });
      }
    }
    return items.sort((a, b) => a.n - b.n);   // the biggest on top
  }
  // What the bell says about Ripasso (Dec 2026, kept while your schedules are the same: it was worked out on every tap):
  // how many are due and from where, and — with none due — whether there's any history, tomorrow's count, and more to do
  var ripassoBellKept = null;
  function ripassoBell(dir) {
    if (!ripassoBellKept) ripassoBellKept = keptWhileSame(d => {
      const list = dueList(d), counts = {};
      for (const { subj } of list) counts[subj] = (counts[subj] || 0) + 1;
      const out = { due: list.length, counts, anyHistory: false, tomorrow: 0, more: false };
      if (!list.length) {
        out.anyHistory = RIPASSO_SECTIONS.some(x => Object.keys(loadSrs(x, d)).length);
        out.tomorrow = out.anyHistory ? dueOnDay(d, today() + 1) : 0;
        out.more = out.anyHistory && nextOnSchedule(d, 1).length > 0;
      }
      return out;
    }, d => `${d}|${RACCONTI_ITEMS.map(n => n.noun).join(',')}`);   // a story's marked words come and go from Ripasso with their marks
    return ripassoBellKept(dir);
  }
  function renderTableTabs() {   // the bell (Nov 2026): what's waiting — Ripasso del giorno and Il mazzo salvato — in Da fare
    const items = document.getElementById('todo-items');
    if (!items) return;
    const rDir = direction === 'it-en' ? 'en-it' : direction;   // both ways (Dec 2026): Ripasso reviews English → Italian, even from Numeri's In cifre
    if (ripassoDir !== rDir && DIR_LABELS[rDir]) {   // Ripasso follows the hand's direction: one switch for everything
      ripassoDir = rDir;
      try { localStorage.setItem(RIPASSO_DIR_KEY, ripassoDir); } catch (e) { /* ignore */ }
    }
    const rip = ripassoBell(ripassoDir), counts = rip.counts;
    ripassoDue = rip.due;
    const parts = RIPASSO_SECTIONS.filter(x => counts[x]).map(x => `${counts[x]} ${REVIEW_LABEL[x]}${counts[x] === 1 ? '' : 's'}`);
    const go = word => `<span class="todo-go"${glossAttr(word)}>${word}<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>`;
    const rows = [];
    if (rip.due) {
      rows.push(`<div class="todo-item"><button type="button" class="todo-main" id="ripasso-start">`
        + `<span class="todo-icon review" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg></span>`
        + `<span class="todo-text"><span class="todo-name" data-gloss="ripasso del giorno">Ripasso del giorno</span><span class="todo-line">${rip.due} due today${parts.length ? ` — ${parts.join(' · ')}` : ''}</span></span>${go('Start')}</button></div>`);
    }
    const deckWhat = d => (d.review ? (d.labels && d.labels.title) || 'Ripasso del giorno' : SUBJECTS[d.subject] ? SUBJECTS[d.subject].title : d.subject);
    const deckWhere = d => (d.done ? `finished · ${d.score} of ${d.deck.length} right` : d.index ? `card ${d.index + 1} of ${d.deck.length} · ${d.score} right so far` : `${d.deck.length} cards, not started`);
    let waiting = rows.length;
    const sv = savedDeck();
    if (sv) {
      const what = deckWhat(sv), where = deckWhere(sv);
      waiting++;
      rows.push(`<div class="todo-item"><button type="button" class="todo-main" id="saved-resume">`
        + `<span class="todo-icon saved" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12v18l-6-4-6 4z"/></svg></span>`
        + `<span class="todo-text"><span class="todo-name" data-gloss="il mazzo salvato">Il mazzo salvato</span><span class="todo-line">${escapeHTML(what)} · ${where}</span></span>${go(sv.done ? 'Play it again' : 'Riprendi')}</button>`
        + `<div class="todo-more">${sv.done || !sv.index ? '' : '<button type="button" class="ghost" id="saved-restart">from the start</button>'}<button type="button" class="ghost" id="saved-forget">forget it</button></div></div>`);
    }
    const last = lastDeck();   // L'ultimo mazzo: the round you played last, saved as you went (not when it is the saved deck)
    if (last && !(sv && last.id && sv.id === last.id)) {
      if (last.index && !last.done) waiting++;   // left mid-round: waiting; finished or never begun: just there to go back to
      rows.push(`<div class="todo-item"><button type="button" class="todo-main" id="last-resume">`
        + `<span class="todo-icon last" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="3" width="12" height="15" rx="2"/><path d="M5 7v12a2 2 0 0 0 2 2h9"/></svg></span>`
        + `<span class="todo-text"><span class="todo-name" data-gloss="l'ultimo mazzo">L’ultimo mazzo</span><span class="todo-line">${escapeHTML(deckWhat(last))} · ${deckWhere(last)}</span></span>${go(last.done ? 'Play it again' : 'Riprendi')}</button>`
        + `<div class="todo-more">${last.done || !last.index ? '' : '<button type="button" class="ghost" id="last-restart">from the start</button>'}<button type="button" class="ghost" id="last-forget">forget it</button></div></div>`);
    }
    let note = '';
    if (!rip.due) {   // nothing due: all done for today, or nothing to review yet
      const { anyHistory, tomorrow, more } = rip;
      note = anyHistory ? `<p class="todo-empty">Ripasso del giorno. All done for today ✓${tomorrow ? ` — ${tomorrow} due tomorrow` : ''}${more ? ` <button type="button" class="ghost" id="ripasso-more">${RIPASSO_DOSE} more</button>` : ''}</p>`
        : `<p class="todo-empty">Nothing waiting yet. Practise some words and they'll come back here just before you'd forget them${sv ? '' : '; a deck you save mid-round waits here too'}.</p>`;
    }
    items.innerHTML = rows.join('') + note + accountLineHTML();
    const badge = document.getElementById('bell-count'), bell = document.getElementById('bell');
    if (badge) { badge.hidden = !waiting; badge.textContent = String(waiting); }
    if (bell) bell.setAttribute('aria-label', waiting ? `Da fare: ${waiting} waiting` : 'Da fare: nothing waiting');
    const on = (id, fn) => { const b = document.getElementById(id); if (b) b.addEventListener('click', fn); };
    on('ripasso-start', () => { closeTodo(); startRipasso(); });
    on('ripasso-more', () => { closeTodo(); startRipassoMore(); });
    on('saved-resume', () => { closeTodo(); resumeSavedDeck(false); });
    on('saved-restart', () => { closeTodo(); resumeSavedDeck(true); });
    on('saved-forget', () => { forgetSavedDeck(); renderTableTabs(); });
    on('last-resume', () => { closeTodo(); resumeLastDeck(false); });
    on('last-restart', () => { closeTodo(); resumeLastDeck(true); });
    on('last-forget', () => { forgetLastDeck(); renderTableTabs(); });
    on('signout-here', () => syncSignOut(false));
    on('signout-everywhere', () => syncSignOut(true));
  }
  // The empty hand's card (Dec 2026, Nassim chose B of the canvas "Il Mazzo — the empty hand"): a tap goes up to
  // where this section's topics come from — scrolling only if the first ＋ Add is under the band or the dock — puts
  // the focus on it, and makes each one not yet in the deck glow once (.glow-once)
  let handGlowTimer = 0;
  function handAddTap() {
    const area = document.getElementById('game-area'), cfg = SUBJECTS[subject];
    if (!area || !cfg) return;
    if (cfg.racconti) {   // a story's ＋ Add is in Le mie parole, folded: open a story that has words to add
      const s = [raccontoById(raccontiOpen), ...RACCONTI].find(x => x && raccontoTheme(x.id).nouns.length && !topicComplete(raccontoTheme(x.id)));
      if (s) { raccontiOpen = s.id; raccontiWordsOpen = true; renderRaccontiHome(); syncRoute(); }
    }
    const sel = cfg.map ? '[data-map-toggle]:not(.in)' : cfg.racconti ? '[data-rc-toggle]:not(.in)' : '#theme-chips [data-theme]';
    const adds = [...area.querySelectorAll(sel)].filter(b => !b.closest('[hidden]'));
    const first = adds[0];
    if (!first) return;
    const r = first.getBoundingClientRect(), still = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if ((r.top < bandCover() || r.bottom > window.innerHeight - dockCover()) && first.scrollIntoView) first.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
    first.focus({ preventScroll: true });
    clearTimeout(handGlowTimer);
    adds.forEach(b => { b.classList.remove('glow-once'); void b.offsetWidth; b.classList.add('glow-once'); });   // again from the start on a second tap
    handGlowTimer = setTimeout(() => adds.forEach(b => b.classList.remove('glow-once')), 1800);
  }
  function wireTable() {
    if (!document.getElementById('hand')) return;
    document.getElementById('hand').addEventListener('click', e => {
      if (e.target.closest('[data-deck-clear]')) { clearHand(); return; }
      if (e.target.closest('[data-hand-add]')) { handAddTap(); return; }
      const rm = e.target.closest('[data-hand-remove]');
      if (!rm) return;
      const s = rm.dataset.section || subject, which = rm.dataset.handRemove;
      inSection(s, () => {
        if (which === '__loose') {   // the words picked one by one: out; the topics stay
          const inTopics = new Set(syncDeckTopics().map(themeByKey).filter(Boolean).flatMap(th => th.nouns));
          [...selectedNouns].forEach(k => { if (!inTopics.has(k)) selectedNouns.delete(k); });
        } else topicsOut([which]);
      });
      if (s === subject) syncChipsToDeck();
      updateReadout();
    });
    const dirChip = document.getElementById('dir-chip');
    if (dirChip) dirChip.addEventListener('click', () => setDirChip(dirChip.getAttribute('aria-expanded') !== 'true'));
    document.querySelectorAll('#direction-toggle .mode-option').forEach(btn => btn.addEventListener('click', () => {
      if (btn.classList.contains('locked')) { tapLock(btn); return; }   // IT → EN under 80%: a nudge and the why, nothing chosen
      const dir = btn.dataset.direction, fromChip = btn.parentElement.classList.contains('dir-open');
      setDirChip(false);
      if (fromChip && dirChip) dirChip.focus();
      if (dir === direction) return;
      handDirection(dir);
      updateReadout();
      const mapBox = document.getElementById('noun-map');
      if (mapBox) drawNounMap(mapBox);   // at once, not on the next tick
    }));
    document.getElementById('start-btn').addEventListener('click', () => startHand());
    document.getElementById('spasso-btn').addEventListener('click', () => { if (spassoPop) hideSpassoPop(); else showSpassoPop(); });   // A spasso, its own button: choose the cards (Dec 2026)
    wireLockPop(document.querySelector('#direction-toggle [data-direction="it-en"]'));
    updateReadout();
  }
  const SECTION_CHARTS = {
    determiners: v => SECTION_CHARTS.possessives(v) + SECTION_CHARTS.determinanti(v),
    pronouns: v => SECTION_CHARTS.pronomi(v) + SECTION_CHARTS.mipiace(v),
    expressions: v => SECTION_CHARTS.sidice(v) + SECTION_CHARTS.phrases(v),
    presente: v => SECTION_CHARTS.endings(v) + SECTION_CHARTS.irregular(v),   // Dec 2026: both verb lists' charts
    participi: () => `
      <aside class="endings phrases-panel" aria-label="The past participle">
        <h3 class="endings-title">Il participio</h3>
        <div class="endings-sub">passato prossimo · <em>ho</em> or <em>sono</em>, then the participle</div>
        <div class="endings-note"><div class="en-label">Regular · from the infinitive's ending</div>
          ${[['-are → -ato', 'parlare → parlato'], ['-ere → -uto', 'credere → creduto'], ['-ire → -ito', 'dormire → dormito']].map(([e, x]) => `
          <div class="mpv-row"><span class="mpv-it">${e}</span><span class="mpv-lit"><em>${x}</em></span></div>`).join('')}
        </div>
        <div class="endings-note"><div class="en-label">Irregular · learn them as families</div>
          ${PP_FAMILIES.map(f => `
          <div class="mpv-row"><span class="mpv-it">${f[1]}</span><span class="mpv-lit"><em>${f[4].join(', ')}</em></span></div>`).join('')}
          <div class="mpv-row"><span class="mpv-it">altri</span><span class="mpv-lit"><em>stato, nato, vissuto, venuto, bevuto</em></span></div>
        </div>
        <div class="endings-note"><div class="en-label">Avere or essere</div>
          <p><em>Avere</em> for most verbs: <em>ho mangiato, ho visto, ho fatto</em>. With <em>essere</em> the ending agrees: <em>andato, andata, andati, andate</em>.</p>
        </div>
        <div class="chart-group">The patterns English gets wrong</div>
        ${PP_PATTERNS.map(pat => `
        <div class="endings-note pp-chart-pattern" data-pattern="${pat.key}"><div class="en-label">${pat.name[0].toUpperCase() + pat.name.slice(1)}</div>${ppPatternRowsHTML(pat)}</div>`).join('')}
      </aside>`,
    numeri: () => `
      <aside class="endings numeri-panel" aria-label="Come si costruiscono">
        <h3 class="endings-title">Come si costruiscono</h3>
        <div class="endings-sub">Type any number · see it built</div>
        <section class="numeri-builder" aria-label="Build a number">
          <div class="nb-row"><label class="nb-field"><span class="vh">A number</span><input type="text" id="numeri-build" inputmode="numeric" autocomplete="off" value="1987"></label>
            <button type="button" class="nb-say" id="numeri-say" aria-label="Hear it">🔊</button></div>
          <div class="nb-out" id="numeri-out" aria-live="polite">${numeriBuildHTML('1987')}</div>
        </section>
        <div class="endings-note"><div class="en-label">The rules</div>
          ${NUMERI_RULES.map(([a, b]) => `
          <div class="mpv-row"><span class="mpv-en">${a}</span><span class="mpv-lit"><em>${b}</em></span></div>`).join('')}
        </div>
      </aside>`,
    avverbi: () => `
      <aside class="endings avverbi-panel" aria-label="The little words: where they go, and the traps">
        <h3 class="endings-title">Le parole piccole</h3>
        <div class="endings-sub">Where they go · the traps</div>
        <div class="endings-note">
          <div class="en-label">Non comes first</div>
          <p><em>Non</em> goes straight before the verb, and Italian happily says no twice:</p>
          ${[['non… mai', 'never'], ['non… più', 'no longer'], ['non… ancora', 'not yet'], ['non… affatto', 'not at all'], ['non… neanche', 'not even']].map(([it, en]) => `
          <div class="mpv-row"><span class="mpv-it">${it}</span> — <span class="mpv-en">${en}</span></div>`).join('')}
          <span class="en-eg">Non mangio mai la carne.</span>
        </div>
        <div class="endings-note">
          <div class="en-label">Where the others go</div>
          <div class="mpv-row"><span class="mpv-en">Most come after the verb</span><span class="mpv-lit"><em>parli bene · vado spesso al mare</em></span></div>
          <div class="mpv-row"><span class="mpv-en">Words of amount go before the word they qualify</span><span class="mpv-lit"><em>molto bello · troppo caro</em></span></div>
          <div class="mpv-row"><span class="mpv-en"><em>Anche</em> goes before the word it's about</span><span class="mpv-lit"><em>anch'io</em>, me too</span></div>
        </div>
        <div class="endings-note">
          <div class="en-label">Molto, tanto, troppo, poco</div>
          <p>As adverbs they never change: <em>molto bella</em>, <em>lavoro troppo</em>. Before a noun they're adjectives and agree: <em>molte case</em>, <em>troppi soldi</em>, <em>poca acqua</em>.</p>
        </div>
        <div class="endings-note">
          <div class="en-label">Making the -ly words</div>
          <p>Take the feminine adjective and add <em>-mente</em>: <em>lenta → lentamente</em>, <em>veloce → velocemente</em>. Adjectives ending in <em>-le</em> or <em>-re</em> usually drop the <em>e</em>: <em>facile → facilmente</em>, <em>regolare → regolarmente</em>. 'Well' and 'badly' are their own words: <em>bene</em>, <em>male</em>.</p>
        </div>
        <div class="endings-note">
          <div class="en-label">An accent changes the word</div>
          ${[['sì · si', 'yes · oneself'], ['là, lì · la, li', 'there · the, them'], ['né · ne', 'nor · of it'], ['sé · se', 'oneself · if']].map(([it, en]) => `
          <div class="mpv-row"><span class="mpv-it">${it}</span> — <span class="mpv-en">${en}</span></div>`).join('')}
          <p>The cards forgive a missing accent; written Italian doesn't.</p>
        </div>
        <div class="endings-note">
          <div class="en-label">E becomes ed</div>
          <p>Before a vowel — mostly another <em>e</em> — <em>e</em> often becomes <em>ed</em>: <em>io ed Elena</em>, <em>ed è vero</em>.</p>
        </div>
      </aside>`,
    // Sostantivi (Dec 2026, Nassim): how a noun becomes plural — the four endings, the article,
    // what never changes, the spelling traps and the few irregulars; every example a deck noun
    plurale: () => {
      const end = (w, e) => `${w}<span class="eg-isc">${e}</span>`;   // the ending, in gold
      const rows = list => list.map(([en, eg]) => `
          <div class="mpv-row"><span class="mpv-en">${en}</span><span class="mpv-lit"><em>${eg}</em></span></div>`).join('');
      return `
      <aside class="endings plural-panel" aria-label="Nouns: the plural">
        <h3 class="endings-title">Il plurale</h3>
        <div class="endings-sub">change the last vowel — and the article</div>
        <div class="eg eg-plur">
          <div></div><div class="eg-class">singolare</div><div class="eg-class">plurale</div>
          <div class="eg-person">-o</div><div class="eg-cell"><span class="eg-txt">il ${end('libr', 'o')}</span></div><div class="eg-cell"><span class="eg-txt">i ${end('libr', 'i')}</span></div>
          <div class="eg-person">-a f.</div><div class="eg-cell"><span class="eg-txt">la ${end('cas', 'a')}</span></div><div class="eg-cell"><span class="eg-txt">le ${end('cas', 'e')}</span></div>
          <div class="eg-person eg-rows2">-e</div><div class="eg-cell"><span class="eg-txt">il ${end('can', 'e')}</span></div><div class="eg-cell"><span class="eg-txt">i ${end('can', 'i')}</span></div>
          <div class="eg-cell"><span class="eg-txt">la ${end('chiav', 'e')}</span></div><div class="eg-cell"><span class="eg-txt">le ${end('chiav', 'i')}</span></div>
          <div class="eg-person">-a m.</div><div class="eg-cell"><span class="eg-txt">il ${end('problem', 'a')}</span></div><div class="eg-cell"><span class="eg-txt">i ${end('problem', 'i')}</span></div>
        </div>
        <div class="endings-note">
          <div class="en-label">The rule of thumb</div>
          <p>Almost every plural ends in <em>-i</em>. Only a feminine <em>-a</em> becomes <em>-e</em>.</p>
        </div>
        <div class="endings-note plural-articles">
          <div class="en-label">The article changes too</div>
          ${[['il → i', 'il libro → i libri'], ['lo → gli', 'lo zaino → gli zaini'], ["l' → gli (m.)", "l'albero → gli alberi"], ['la → le', 'la casa → le case'], ["l' → le (f.)", "l'amica → le amiche"]].map(([a, eg]) => `
          <div class="mpv-row"><span class="mpv-it">${a}</span><span class="mpv-lit"><em>${eg}</em></span></div>`).join('')}
          <p>When the noun can't change, the article alone shows the plural: <em>la città → le città</em>.</p>
        </div>
        <div class="endings-note plural-same">
          <div class="en-label">No change</div>${rows([
            ['An accent on the last vowel', 'la città → le città · il caffè → i caffè'],
            ['A consonant at the end, mostly borrowed words', 'il film → i film · lo sport → gli sport'],
            ['A shortened word', 'la foto → le foto · la moto → le moto · il cinema → i cinema'],
            ['One syllable', 'il re → i re'],
            ['Ending in -i or -ie', 'la crisi → le crisi · la serie → le serie']])}
        </div>
        <div class="endings-note">
          <div class="en-label">Masculine in -a</div>
          <p>Many end in <em>-ma</em> and come from Greek; they take <em>-i</em>: <em>il problema → i problemi, il sistema → i sistemi, il programma → i programmi</em>.</p>
          <p>Words in <em>-ista</em> can be either: <em>il turista → i turisti</em>, <em>la turista → le turiste</em>.</p>
        </div>
        <div class="endings-note plural-hard">
          <div class="en-label">Keeping c and g hard</div>${rows([
            ['-ca, -ga (f.) → -che, -ghe', "l'amica → le amiche"],
            ['-co, -go → -chi, -ghi, with the stress on the second-to-last syllable', 'il parco → i parchi · il lago → i laghi'],
            ['-co → -ci, usually, when the stress falls earlier', 'il mèdico → i mèdici']])}
          <p>Two everyday exceptions: <em>l'amico → gli amici</em>, <em>il nemico → i nemici</em>.</p>
        </div>
        <div class="endings-note plural-i">
          <div class="en-label">Where the i goes: -cia, -gia, -io</div>${rows([
            ['-cia, -gia after a consonant: the i goes', "la spiaggia → le spiagge · l'arancia → le arance"],
            ['-cia, -gia after a vowel: it stays', 'la valigia → le valigie · la camicia → le camicie'],
            ['A stressed i always stays', 'la farmacìa → le farmacìe'],
            ['-io: one i', "lo studio → gli studi · l'occhio → gli occhi"],
            ['-ìo, the i stressed: two', 'lo zìo → gli zìi']])}
        </div>
        <div class="endings-note plural-odd">
          <div class="en-label">Irregular</div>${rows([
            ['A plural of its own', "l'uomo → gli uomini"],
            ['Feminine, though it ends in -o', 'la mano → le mani'],
            ['Drops its e, unlike other -ie words', 'la moglie → le mogli']])}
          <p>A few masculine nouns, mostly parts of the body, turn feminine in <em>-a</em>: <em>il braccio → le braccia, il dito → le dita, il labbro → le labbra, l'uovo → le uova, il paio → le paia</em>.</p>
        </div>
      </aside>`;
    },
    endings: () => `
      <aside class="endings" aria-label="Regular verb endings, present tense">
        <h3 class="endings-title">Le desinenze</h3>
        <div class="endings-sub">Regular endings · presente</div>

        <div class="eg">
          <div></div>
          <div class="eg-class">-are</div>
          <div class="eg-class">-ere</div>
          <div class="eg-class eg-s2">-ire</div>

          <div></div>
          <div class="eg-model">parlare</div>
          <div class="eg-model">vendere</div>
          <div class="eg-model">dormire</div>
          <div class="eg-model">capire</div>

          <div class="eg-person">io</div>
          <div class="eg-cell eg-s3"><span class="eg-txt"><span class="eg-dash">-</span>o</span></div>
          <div class="eg-cell"><span class="eg-txt"><span class="eg-dash">-</span><span class="eg-isc">isc</span>o</span></div>

          <div class="eg-person">tu</div>
          <div class="eg-cell eg-s3"><span class="eg-txt"><span class="eg-dash">-</span>i</span></div>
          <div class="eg-cell"><span class="eg-txt"><span class="eg-dash">-</span><span class="eg-isc">isc</span>i</span></div>

          <div class="eg-person">lui/lei</div>
          <div class="eg-cell"><span class="eg-txt"><span class="eg-dash">-</span>a</span></div>
          <div class="eg-cell eg-s2"><span class="eg-txt"><span class="eg-dash">-</span>e</span></div>
          <div class="eg-cell"><span class="eg-txt"><span class="eg-dash">-</span><span class="eg-isc">isc</span>e</span></div>

          <div class="eg-person">noi</div>
          <div class="eg-cell eg-s4"><span class="eg-txt"><span class="eg-dash">-</span>iamo</span></div>

          <div class="eg-person">voi</div>
          <div class="eg-cell"><span class="eg-txt"><span class="eg-dash">-</span>ate</span></div>
          <div class="eg-cell"><span class="eg-txt"><span class="eg-dash">-</span>ete</span></div>
          <div class="eg-cell eg-s2"><span class="eg-txt"><span class="eg-dash">-</span>ite</span></div>

          <div class="eg-person">loro</div>
          <div class="eg-cell"><span class="eg-txt"><span class="eg-dash">-</span>ano</span></div>
          <div class="eg-cell eg-s2"><span class="eg-txt"><span class="eg-dash">-</span>ono</span></div>
          <div class="eg-cell"><span class="eg-txt"><span class="eg-dash">-</span><span class="eg-isc">isc</span>ono</span></div>

          <!-- Faint dotted guides between the -are | -ere | -ire sections, and a lighter one
               for the dormire | capire split. They run over the boxes; each ending's
               text knocks out the dots behind it so no line crosses a letter. -->
          <div class="eg-rule" style="grid-column: 3; grid-row: 1 / 9" aria-hidden="true"></div>
          <div class="eg-rule" style="grid-column: 4; grid-row: 1 / 9" aria-hidden="true"></div>
          <div class="eg-rule eg-rule-sub" style="grid-column: 5; grid-row: 2 / 9" aria-hidden="true"></div>
        </div>

        <div class="endings-note">
          <div class="en-label">Stress</div>
          <p>Falls on the stem for io, tu, lui and loro — the same four forms that take <span class="eg-isc">-isc-</span>. Noi and voi stress the ending.</p>
          <div class="en-eg">pàr·lo · pàr·la·no · par·lià·mo</div>
        </div>

        <div class="endings-note">
          <div class="en-label">-care · -gare</div>
          <p>Add an <i>h</i> before <i>i</i> to keep the hard sound.</p>
          <div class="en-eg">giochi, giochiamo · paghi, paghiamo</div>
        </div>

        <div class="endings-note">
          <div class="en-label">-iare</div>
          <p>The stem's <i>i</i> merges with the ending's <i>i</i>.</p>
          <div class="en-eg">mangi, mangiamo · studi, studiamo</div>
        </div>
      </aside>
      `,
    irregular: () => `
      <aside class="endings irregular-panel" aria-label="Irregular verbs, present tense: essentials and patterns">
        <h3 class="endings-title">Gli irregolari</h3>
        <div class="endings-sub">Four essentials · presente</div>

        <div class="eg eg-words">
          <div></div>
          <div class="eg-class">essere</div>
          <div class="eg-class">avere</div>
          <div class="eg-class">fare</div>
          <div class="eg-class">andare</div>
          <div class="eg-person">io</div>
          <div class="eg-cell"><span class="eg-txt">sono</span></div>
          <div class="eg-cell"><span class="eg-txt"><span class="eg-dash">h</span>o</span></div>
          <div class="eg-cell"><span class="eg-txt">faccio</span></div>
          <div class="eg-cell"><span class="eg-txt">vado</span></div>
          <div class="eg-person">tu</div>
          <div class="eg-cell"><span class="eg-txt">sei</span></div>
          <div class="eg-cell"><span class="eg-txt"><span class="eg-dash">h</span>ai</span></div>
          <div class="eg-cell"><span class="eg-txt">fai</span></div>
          <div class="eg-cell"><span class="eg-txt">vai</span></div>
          <div class="eg-person">lui/lei</div>
          <div class="eg-cell"><span class="eg-txt">è</span></div>
          <div class="eg-cell"><span class="eg-txt"><span class="eg-dash">h</span>a</span></div>
          <div class="eg-cell"><span class="eg-txt">fa</span></div>
          <div class="eg-cell"><span class="eg-txt">va</span></div>
          <div class="eg-person">noi</div>
          <div class="eg-cell"><span class="eg-txt">siamo</span></div>
          <div class="eg-cell"><span class="eg-txt">abbiamo</span></div>
          <div class="eg-cell"><span class="eg-txt">facciamo</span></div>
          <div class="eg-cell"><span class="eg-txt">andiamo</span></div>
          <div class="eg-person">voi</div>
          <div class="eg-cell"><span class="eg-txt">siete</span></div>
          <div class="eg-cell"><span class="eg-txt">avete</span></div>
          <div class="eg-cell"><span class="eg-txt">fate</span></div>
          <div class="eg-cell"><span class="eg-txt">andate</span></div>
          <div class="eg-person">loro</div>
          <div class="eg-cell"><span class="eg-txt">sono</span></div>
          <div class="eg-cell"><span class="eg-txt"><span class="eg-dash">h</span>anno</span></div>
          <div class="eg-cell"><span class="eg-txt">fanno</span></div>
          <div class="eg-cell"><span class="eg-txt">vanno</span></div>
        </div>

        <div class="endings-note">
          <div class="en-label">The noi and voi forms</div>
          <p>Noi always ends in <em>-iamo</em>, even here: <em>siamo, abbiamo, facciamo</em>. Voi is usually built from the infinitive (<em>avete, potete, venite</em>), except <em>siete, fate, dite</em> and the <em>-rre</em> verbs, which use their Latin stem (<em>ponete, traducete</em>).</p>
        </div>

        <div class="endings-note">
          <div class="en-label">-go</div>
          <p>Io and loro add a <em>g</em>:</p>
          <span class="en-eg">vengo · vengono · tengo · rimango · salgo · pongo</span>
          <p>Verbs in <em>-gliere</em> swap it round: <em>scelgo, tolgo, colgo</em>.</p>
        </div>

        <div class="endings-note">
          <div class="en-label">uo · ie</div>
          <p>A stressed <em>o</em> or <em>e</em> often splits in two, the change that turned Latin <em>ovum</em> into <em>uovo</em>:</p>
          <span class="en-eg">può · vuole · muore · vieni · tiene · siede</span>
          <p>Unstressed, it stays put: <em>potete, volete, morite, venite</em>.</p>
        </div>

        <div class="endings-note">
          <div class="en-label">Latin stems</div>
          <p>Short infinitives hide a longer Latin stem that the present brings back:</p>
          <span class="en-eg">fare → faccio · dire → dico · bere → bevo · porre → pongo · tradurre → traduco</span>
        </div>

        <div class="endings-note">
          <div class="en-label">Silent h &amp; accents</div>
          <p>The <em>h</em> in <em>ho, hai, ha, hanno</em> is never said: it only tells them from <em>o</em> (or), <em>ai</em> (to the), <em>a</em> (to) and <em>anno</em> (year). <em>Dà</em> and <em>è</em> are accented to tell them from <em>da</em> (from) and <em>e</em> (and); <em>può</em>, like <em>più</em>, always is.</p>
        </div>
      </aside>
      `,
    agreement: () => `
      <aside class="endings agreement-panel" aria-label="Adjective agreement">
        <h3 class="endings-title">Le concordanze</h3>
        <div class="endings-sub">Gender &amp; number · agreement</div>

        <div class="eg eg-agree">
          <div></div>
          <div class="eg-class">4 forme</div>
          <div class="eg-class">2 forme</div>
          <div class="eg-class">invariabili</div>
          <div></div>
          <div class="eg-model">piccolo</div>
          <div class="eg-model">grande</div>
          <div class="eg-model">blu</div>
          <div class="eg-person">m. sing.</div>
          <div class="eg-cell"><span class="eg-txt"><span class="eg-dash">-</span>o</span></div>
          <div class="eg-cell eg-rows2"><span class="eg-txt"><span class="eg-dash">-</span>e</span></div>
          <div class="eg-cell eg-rows4"><span class="eg-txt">blu<br>rosa<br>viola</span></div>
          <div class="eg-person">f. sing.</div>
          <div class="eg-cell"><span class="eg-txt"><span class="eg-dash">-</span>a</span></div>
          <div class="eg-person">m. plur.</div>
          <div class="eg-cell"><span class="eg-txt"><span class="eg-dash">-</span>i</span></div>
          <div class="eg-cell eg-rows2"><span class="eg-txt"><span class="eg-dash">-</span>i</span></div>
          <div class="eg-person">f. plur.</div>
          <div class="eg-cell"><span class="eg-txt"><span class="eg-dash">-</span>e</span></div>
        </div>

        <div class="endings-note">
          <div class="en-label">-co · -go</div>
          <p>Most keep the hard sound in the plural with an <em>h</em>:</p>
          <span class="en-eg">bianco → bianchi · lungo → lunghi · tedesco → tedeschi</span>
          <p>Stressed earlier, <em>-co</em> usually softens: <em>sim·pà·ti·co → simpatici</em>. The feminine always stays hard: <em>simpatiche</em>.</p>
        </div>

        <div class="endings-note">
          <div class="en-label">-io</div>
          <p>Drop the <em>i</em> in the plural:</p>
          <span class="en-eg">vecchio → vecchi · serio → seri · grigio → grigi</span>
        </div>

        <div class="endings-note">
          <div class="en-label">Nationalities</div>
          <p>Those in <em>-o</em> have four forms (<em>italiano, italiana…</em>); those in <em>-ese</em> have two (<em>francese, francesi</em>). Both take a small letter.</p>
        </div>

        <div class="endings-note">
          <div class="en-label">Before the noun</div>
          <p><em>Bello</em> and <em>buono</em> change before a noun, much like the articles:</p>
          <span class="en-eg">bel ragazzo · begli occhi · bell'amico · buon giorno · buon'amica</span>
        </div>

        <div class="endings-note">
          <div class="en-label">Invariable</div>
          <p>Colours named after things never change: <em>blu</em>, <em>rosa</em> (rose), <em>viola</em> (violet). <em>Marrone</em> (chestnut) often behaves the same way.</p>
        </div>
      </aside>
      `,
    pronomi: () => `
      <aside class="endings prep-panel pron-panel" aria-label="Pronouns">
        <h3 class="endings-title">I pronomi</h3>
        <div class="endings-sub">me, him, her — there, some</div>
        <div class="eg eg-pron">
          <div></div><div class="eg-class">diretti · him</div><div class="eg-class">indiretti · to him</div>
          ${PRON_TABLE.map(([who, d, i]) => `<div class="eg-person">${who}</div><div class="eg-cell"><span class="eg-txt">${d}</span></div><div class="eg-cell"><span class="eg-txt">${i}</span></div>`).join('')}
        </div>
        <div class="endings-note"><div class="en-label">Before the verb</div><p><em>Lo vedo</em>, I see him. A <em>non</em> comes first: <em>non lo so</em>, I don't know.</p></div>
        <div class="endings-note"><div class="en-label">Joined to an infinitive</div><p><em>Voglio vederlo</em> — <em>vedere</em> drops its <em>e</em>. After <em>volere, potere, dovere, sapere</em> it can go first too: <em>lo voglio vedere</em>.</p></div>
        <div class="endings-note"><div class="en-label">Gli, le — to him, to her</div><p><em>Gli scrivo</em>, <em>le telefono</em>. In everyday Italian <em>gli</em> is ‘to them’ too: <em>gli mando una cartolina</em>.</p></div>
        <div class="endings-note"><div class="en-label">No «a» in Italian</div><p><em>Aspettare, cercare, ascoltare, guardare, pagare</em> take <em>lo, la</em>: <em>la aspetto</em>, I'm waiting for her.</p></div>
        <div class="endings-note"><div class="en-label">«A» in Italian</div><p><em>Telefonare, rispondere, chiedere, dire</em> take <em>gli, le</em>: <em>le telefono</em>, I'm phoning her.</p></div>
        <div class="endings-note"><div class="en-label">Ci and ne</div><p><em>Ci</em>, there: <em>ci vado domani</em>. <em>Ne</em>, of it, of them, some: <em>ne voglio due</em>, I want two.</p></div>
      </aside>`,
    sidice: () => `
      <aside class="endings phrases-panel" aria-label="Where Italian uses another verb">
        <h3 class="endings-title">Si dice così</h3>
        <div class="endings-sub">not the verb English uses</div>
        <div class="endings-note mp-verb-table">
          <div class="en-label">English says · Italian uses</div>
          ${SIDICE_TABLE.map(([en, verb, eg]) => `
          <div class="mpv-row"><span class="mpv-en">${en}</span> → <span class="mpv-it">${verb}</span><span class="mpv-lit"><em>${eg}</em></span></div>`).join('')}
        </div>
        <div class="endings-note"><div class="en-label">Three kinds of hot</div><p>The weather <em>does</em> it: <em>fa caldo</em>. You <em>have</em> it: <em>ho caldo</em>. A thing <em>is</em> it: <em>il caffè è caldo</em>. Cold works the same way.</p></div>
        <div class="endings-note"><div class="en-label">Stare or essere</div><p>How you are is <em>stare</em>: <em>sto bene</em>. What you are — tired, Italian, thirty — is <em>essere</em> or, for age, <em>avere</em>: <em>sono stanco</em>, <em>ho trent'anni</em>.</p></div>
        <div class="endings-note"><div class="en-label">Fare or prendere</div><p>An activity you <em>do</em>: <em>faccio colazione</em>, <em>faccio la doccia</em>. A thing you <em>take</em> or order: <em>prendo un caffè</em>, <em>prendo il treno</em>.</p></div>
        <div class="endings-note"><div class="en-label">Ci</div><p>‘There’: <em>c'è</em>, <em>ci sono</em>, there is, there are — and <em>ci vuole un'ora</em>, it takes an hour, ‘there wants an hour’.</p></div>
      </aside>`,
    possessives: () => `
      <aside class="endings prep-panel poss-panel" aria-label="Possessives">
        <h3 class="endings-title">I possessivi</h3>
        <div class="endings-sub">my, your, his, her… with the article</div>
        <div class="eg eg-poss">
          <div></div>${['m. sing.', 'f. sing.', 'm. plur.', 'f. plur.'].map(x => `<div class="eg-class">${x}</div>`).join('')}
          ${Object.entries(POSS_OWNERS).map(([o, f]) => `<div class="eg-person">${POSS_OWNER_WHO[o]}</div>${f.map((x, k) => `<div class="eg-cell"><span class="eg-txt">${['il', 'la', 'i', 'le'][k]} ${x}</span></div>`).join('')}`).join('')}
        </div>
        <div class="endings-note">
          <div class="en-label">It agrees with the thing</div>
          <p>The possessive takes the gender and number of the thing owned, not the owner: <em>la sua casa</em> is his house or her house, <em>il suo libro</em> her book or his.</p>
        </div>
        <div class="endings-note">
          <div class="en-label">With the article</div>
          <p><em>il mio libro, la tua borsa, i nostri amici</em> — and with a preposition, the article joins it as usual: <em>nella mia borsa</em>. In a few set phrases it comes after the noun, with no article: <em>a casa mia, è colpa mia</em>.</p>
        </div>
        <div class="endings-note">
          <div class="en-label">Family</div>
          <p>One family member goes without the article: <em>mia madre, tuo fratello, sua zia</em>. It comes back in the plural (<em>i miei fratelli</em>), with <em>loro</em>, and with <em>mamma</em>, <em>papà</em> or something added (<em>la mia sorellina</em>).</p>
        </div>
        <div class="endings-note">
          <div class="en-label">Loro never changes</div>
          <p><em>il loro, la loro, i loro, le loro</em> — always with the article, even for family: <em>il loro padre</em>.</p>
        </div>
        <div class="endings-note">
          <div class="en-label">Your, formally</div>
          <p>The formal <em>Lei</em> uses <em>suo</em>, often with a capital: <em>il Suo biglietto, la Sua camera</em>.</p>
        </div>
        <div class="endings-note">
          <div class="en-label">Mine, yours</div>
          <p>The same words: <em>il libro è mio</em> (or <em>è il mio</em>), <em>la casa è loro</em>.</p>
        </div>
      </aside>
      `,
    determinanti: () => `
      <aside class="endings prep-panel det-panel" aria-label="This, that, all, some, none">
        <h3 class="endings-title">Questo e quello</h3>
        <div class="endings-sub">this, that, all, some, none — before a noun</div>
        <div class="eg eg-det">
          <div></div>${['m. sing.', 'f. sing.', 'm. plur.', 'f. plur.'].map(x => `<div class="eg-class">${x}</div>`).join('')}
          ${[['questo', ['questo', 'questa', 'questi', 'queste']], ['tutto', ['tutto il', 'tutta la', 'tutti i', 'tutte le']], ['molto', DET_WORDS.molto], ['poco', DET_WORDS.poco],
             ['alcuni', ['—', '—', 'alcuni', 'alcune']]].map(([w, f]) => `<div class="eg-person">${w}</div>${f.map(x => `<div class="eg-cell"><span class="eg-txt">${x}</span></div>`).join('')}`).join('')}
        </div>
        <div class="endings-note">
          <div class="en-label">Quello is like the article</div>
          <div class="eg eg-det-art">
            ${[[['il', 'quel'], ['lo', 'quello'], ["l'", "quell'"], ['la', 'quella']], [['i', 'quei'], ['gli', 'quegli'], ['gli', 'quegli'], ['le', 'quelle']]]
              .map(row => `${row.map(([a]) => `<div class="eg-class">${a}</div>`).join('')}${row.map(([, f]) => `<div class="eg-cell"><span class="eg-txt">${f}</span></div>`).join('')}`).join('')}
          </div>
          <p><em>quel libro, quello zaino, quell'albero, quei libri, quegli zaini</em>. On its own it's <em>quello, quella, quelli, quelle</em>: <em>voglio quello</em>.</p>
        </div>
        <div class="endings-note">
          <div class="en-label">Nessun is like un</div>
          <p><em>nessun problema, nessuno studente, nessuna città</em> — and the noun stays singular.</p>
        </div>
        <div class="endings-note">
          <div class="en-label">Ogni and qualche never change</div>
          <p>The noun after them is singular: <em>ogni giorno</em>, <em>qualche amico</em> (a few friends). <em>Alcuni</em> + a plural says the same.</p>
        </div>
        <div class="endings-note">
          <div class="en-label">Non… niente, non… nessuno</div>
          <p>After the verb they keep <em>non</em>: <em>non vedo niente</em>, <em>non c'è nessuno</em>. At the start, no <em>non</em>: <em>nessuno lo sa</em>.</p>
        </div>
        <div class="endings-note">
          <div class="en-label">Tutti, tutto</div>
          <p><em>Tutto</em> takes the article after it: <em>tutto il giorno</em>. On its own <em>tutti</em> is everyone, with a plural verb (<em>tutti lo sanno</em>), and <em>tutto</em> is everything.</p>
        </div>
      </aside>
      `,
    prepositions: () => `
      <aside class="endings prep-panel" aria-label="Prepositions joined to the article">
        <h3 class="endings-title">Le articolate</h3>
        <div class="endings-sub">preposition + the article = one word</div>
        <div class="eg eg-prep">
          <div></div>${['di', 'a', 'da', 'in', 'su'].map(x => `<div class="eg-class">${x}</div>`).join('')}
          ${PREP_TABLE.map(([art, forms]) => `<div class="eg-person">${art}</div>${forms.map(f => `<div class="eg-cell"><span class="eg-txt">${f}</span></div>`).join('')}`).join('')}
        </div>
        <div class="endings-note prep-meanings">
          <div class="en-label">What they mean</div>
          ${PREP_MEANINGS.map(([p, en, hook]) => `
          <div class="mpv-row" data-prep="${p}"><span class="mpv-it">${p}</span> — <span class="mpv-en">${en}</span>${hook ? `<span class="mpv-lit">${hook}</span>` : ''}</div>`).join('')}
          <p class="prep-mean-foot"><em>Di</em> or <em>da</em>? <em>Di</em> is who it belongs to (Di's); <em>da</em> is where it departs from. With the article each just adds ‘the’: <em>del</em>, of the · <em>dal</em>, from the · <em>al</em>, to the · <em>nel</em>, in the · <em>sul</em>, on the.</p>
        </div>
        <div class="endings-note">
          <div class="en-label">Which article?</div>
          <p><em>lo</em> before <em>s</em> + consonant, <em>z</em>, <em>gn</em>, <em>ps</em> (<em>lo zaino → nello zaino</em>); <em>l'</em> before a vowel; <em>gli</em> for their plurals; <em>la</em>, <em>le</em> for feminine nouns.</p>
        </div>
        <div class="endings-note">
          <div class="en-label">To, at, in</div>
          ${[['a', 'a city', 'a Roma'], ['in', 'a country', 'in Italia'], ['da', 'a person', 'da Marco']].map(([p, en, eg]) => `
          <div class="mpv-row"><span class="mpv-it">${p}</span> + <span class="mpv-en">${en}</span><span class="mpv-lit"><em>${eg}</em></span></div>`).join('')}
        </div>
        <div class="endings-note prep-places">
          <div class="en-label">Places: a, in or al?</div>${prepPlacesHTML()}
        </div>
        <div class="endings-note prep-person">
          <div class="en-label">At someone's place: da or dal?</div>${prepPersonHTML()}
        </div>
        <div class="endings-note prep-transport">
          <div class="en-label">Getting about: in or a?</div>${prepTransportHTML()}
        </div>
        <div class="endings-note prep-position">
          <div class="en-label">Where things are: a, da, di or nothing?</div>${prepPositionHTML()}
        </div>
        <div class="endings-note">
          <div class="en-label">The uses of di</div>
          ${[['Of', 'il libro di Marco'], ["Where you're from", 'sono di Roma'], ["What it's made of", 'una casa di pietra'], ['With the article, some', 'del pane']].map(([en, eg]) => `
          <div class="mpv-row"><span class="mpv-en">${en}</span><span class="mpv-lit"><em>${eg}</em></span></div>`).join('')}
        </div>
        <div class="endings-note">
          <div class="en-label">The uses of da</div>
          ${[['From', 'vengo da Napoli'], ["At or to someone's place", 'dal medico'], ['For or since, with the present tense', 'abito qui da tre anni'], ["What something's for", 'qualcosa da bere']].map(([en, eg]) => `
          <div class="mpv-row"><span class="mpv-en">${en}</span><span class="mpv-lit"><em>${eg}</em></span></div>`).join('')}
        </div>
        <div class="endings-note">
          <div class="en-label">Stay apart</div>
          <p><em>con, per, tra, fra</em> don't join: <em>con il latte, per la nonna, tra i libri</em> (<em>col</em> and <em>coi</em> are old-fashioned).</p>
        </div>
      </aside>
      `,
    mipiace: () => `
      <aside class="endings phrases-panel" aria-label="Verbs like piacere">
        <h3 class="endings-title">Come piacere</h3>
        <div class="endings-sub">Verbs that work backwards</div>

        <div class="endings-note mp-verb-table">
          <div class="en-label">I verbi al contrario · the backwards verbs</div>
          <p>In English the person does the verb (<em>I like</em>); with these, the thing does it, and the person goes in the pronoun.</p>
          ${MP_BACKWARDS.map(([v, means, says, eg]) => `
          <div class="mpv-row"><span class="mpv-it">${v}</span> — <span class="mpv-en">${means}</span><span class="mpv-lit">literally, ${says} · <em>${eg}</em></span></div>`).join('')}
        </div>

        <div class="eg eg-tulei">
          <div class="eg-class">stressed</div>
          <div class="eg-class">short</div>
          ${[['a me', 'mi'], ['a te', 'ti'], ['a lui', 'gli'], ['a lei', 'le'], ['a Lei', 'Le'], ['a noi', 'ci'], ['a voi', 'vi'], ['a loro', 'gli']]
            .map(([a, b]) => `<div class="eg-cell"><span class="eg-txt">${a}</span></div><div class="eg-cell"><span class="eg-txt">${b}</span></div>`).join('')}
        </div>

        <div class="endings-note">
          <div class="en-label">The thing is the subject</div>
          <p>In <em>mi piace il caffè</em> the coffee does the pleasing, so the verb agrees with it: one thing, or an activity, takes <em>piace</em>; more than one takes <em>piacciono</em>. The person who likes it goes in the pronoun.</p>
          <span class="en-eg">mi piace il mare · mi piacciono i libri · mi piace leggere e scrivere</span>
        </div>

        <div class="endings-note">
          <div class="en-label">Short or stressed</div>
          <p>The short pronoun is the everyday one. The stressed one is for a contrast, and for answering on its own.</p>
          <span class="en-eg">mi piace · a me piace, a lui no · anche a me · neanche a me</span>
        </div>

        <div class="endings-note">
          <div class="en-label">A person by name</div>
          <p><em>A</em> and the person — and <em>a</em> joins the article.</p>
          <span class="en-eg">a Marco piace · ai bambini · alla nonna · agli studenti</span>
        </div>

        <div class="endings-note">
          <div class="en-label">People as the subject</div>
          <p>When a person is liked or missed, the verb agrees with them.</p>
          <span class="en-eg">mi piaci · ti piaccio · gli piacciamo · mi mancate</span>
        </div>
      </aside>
    `,
    phrases: () => `
      <aside class="endings phrases-panel" aria-label="Using everyday phrases">
        <h3 class="endings-title">In pratica</h3>
        <div class="endings-sub">Tu o Lei · when to say what</div>

        <div class="eg eg-tulei">
          <div class="eg-class">tu</div>
          <div class="eg-class">Lei</div>
          <div class="eg-cell"><span class="eg-txt">come stai?</span></div>
          <div class="eg-cell"><span class="eg-txt">come sta?</span></div>
          <div class="eg-cell"><span class="eg-txt">come ti chiami?</span></div>
          <div class="eg-cell"><span class="eg-txt">come si chiama?</span></div>
          <div class="eg-cell"><span class="eg-txt">di dove sei?</span></div>
          <div class="eg-cell"><span class="eg-txt">di dov'è?</span></div>
          <div class="eg-cell"><span class="eg-txt">scusa</span></div>
          <div class="eg-cell"><span class="eg-txt">mi scusi</span></div>
          <div class="eg-cell"><span class="eg-txt">figurati</span></div>
          <div class="eg-cell"><span class="eg-txt">si figuri</span></div>
          <div class="eg-cell"><span class="eg-txt">non ti preoccupare</span></div>
          <div class="eg-cell"><span class="eg-txt">non si preoccupi</span></div>
        </div>

        <div class="endings-note">
          <div class="en-label">Formal or informal you</div>
          <p><em>Tu</em> for friends, family and young people; <em>Lei</em> — which takes the third person — for strangers, shop staff and anyone older. When in doubt, start with <em>Lei</em>: Italians will invite you to switch (<em>dammi del tu!</em>).</p>
        </div>

        <div class="endings-note">
          <div class="en-label">Time of day</div>
          <p><em>Buongiorno</em> until mid-afternoon, then <em>buonasera</em> — the switch varies by region. <em>Buonanotte</em> only at bedtime. <em>Ciao</em> is hello and goodbye among friends; <em>salve</em> sits in between.</p>
        </div>

        <div class="endings-note">
          <div class="en-label">The many uses of prego</div>
          <p>Not just 'you're welcome':</p>
          <span class="en-eg">please, go ahead · come in · here you are · can I help you?</span>
        </div>

        <div class="endings-note">
          <div class="en-label">Answering</div>
          <div class="mpv-row"><span class="mpv-en">To thanks</span><span class="mpv-lit"><em>prego · di niente · figurati</em></span></div>
          <div class="mpv-row"><span class="mpv-en">To an apology</span><span class="mpv-lit"><em>non fa niente · non ti preoccupare</em></span></div>
          <div class="mpv-row"><span class="mpv-en">To <em>in bocca al lupo</em></span><span class="mpv-lit"><em>crepi!</em></span></div>
        </div>

        <div class="endings-note">
          <div class="en-label">Saying how you are</div>
          <p>Textbooks teach it for 'so-so', but Italians rarely say it: they prefer <em>non c'è male</em> (not bad) or <em>potrebbe andare meglio</em> (could be better).</p>
        </div>
      </aside>
      `
  };
  const CHART_TITLES = {   // the round's menu row (English, Dec 22 2026) and the sheet's label; the chart keeps its Italian heading
    plurale: 'The plural', presente: 'The present', participi: 'The participle', numeri: 'How they’re built', pronomi: 'The pronouns', endings: 'The endings', irregular: 'The irregulars',
    agreement: 'Agreement', avverbi: 'The little words', possessives: 'The possessives', determinanti: 'This and that', prepositions: 'Joined with the article', sidice: 'Set expressions',
    phrases: 'In practice', mipiace: 'Verbs like piacere', determiners: 'My, this, some', pronouns: 'The pronouns', expressions: 'Expressions' };
  // The chart for the card on screen (in Ripasso, the card's own section)
  document.getElementById('rules-btn').addEventListener('click', openRules);
  // The heading's ⓘ (the whole key): a click anywhere else or Escape folds it away again
  document.addEventListener('click', e => {
    const more = document.querySelector('#head-key .head-more[open]');
    if (more && !more.contains(e.target)) more.open = false;
  });
  document.addEventListener('keydown', e => {
    const more = e.key === 'Escape' && document.querySelector('#head-key .head-more[open]');
    if (more) { more.open = false; more.querySelector('summary').focus(); }
  });
  function chartKey() {
    const cfg = SUBJECTS[subject];
    let k = cfg && cfg.panel;
    if (cfg && cfg.parts && container.dataset.view === 'game' && deck[index]) k = SUBJECTS[partOf(subject, deck[index].noun)].panel;   // Presente: the card's own chart
    return k && own(SECTION_CHARTS, k) ? k : null;
  }
  function updateChartBtn() {
    const btn = document.getElementById('chart-btn');
    if (!btn) return;
    const k = chartKey();
    btn.hidden = !k;
    if (k) btn.innerHTML = `<span class="chart-glyph" aria-hidden="true">▦</span><span class="band-name">${CHART_TITLES[k]}</span><span class="band-line">This card’s chart</span>`;   // a row of the round's menu, as its others
    syncPinnedChart();
  }
  // Pinned (Nov 2026): the drawer stays open beside the round instead of over it — no
  // dimming, and typing, Enter and the microphone carry on. It follows the card's section,
  // steps aside outside a round (the setup shows the chart already), and comes back in the
  // next round. On a narrow screen there's no room beside the card, so it sits below the
  // round. Remembered on this device; × closes it and unpins it.
  const CHART_PIN_KEY = 'mazzo-chart-pinned-v1';
  let chartPinned = (() => { try { return localStorage.getItem(CHART_PIN_KEY) === '1'; } catch (e) { return false; } })();
  function chartOverlay() {
    let ov = document.getElementById('chart-overlay');
    if (!ov) {
      ov = document.createElement('div');
      ov.className = 'chart-overlay';
      ov.id = 'chart-overlay';
      ov.hidden = true;
      ov.innerHTML = `<div class="chart-sheet" role="dialog" aria-modal="true">`
        + `<button type="button" class="chart-pin" id="chart-pin" aria-pressed="false" title="Keep the chart open beside the round">📌 Pin</button>`
        + `<button type="button" class="chart-close" id="chart-close" aria-label="Close the chart">×</button><div class="chart-body" id="chart-body"></div></div>`;
      document.body.appendChild(ov);
      ov.addEventListener('click', e => {
        if (e.target.closest('#chart-pin')) setChartPinned(!chartPinned);
        else if (e.target === ov || e.target.closest('#chart-close')) closeChart();
      });
    }
    return ov;
  }
  function fillChart(ov, k, variant) {   // variant 'setup': the chart as a section's page wants it (Al contrario's leaves out the verbs the page lists)
    const id = variant ? `${k}|${variant}` : k;
    if (ov.dataset.chart !== id) {   // only when the section changes (Ripasso), so a pinned chart doesn't jump
      document.getElementById('chart-body').innerHTML = SECTION_CHARTS[k](variant);
      ov.dataset.chart = id;
    }
    ov.querySelector('.chart-sheet').setAttribute('aria-label', CHART_TITLES[k]);
  }
  function showPinnedState(ov) {
    const sheet = ov.querySelector('.chart-sheet'), pin = document.getElementById('chart-pin');
    ov.classList.toggle('pinned', chartPinned);
    sheet.setAttribute('role', chartPinned ? 'complementary' : 'dialog');
    if (chartPinned) sheet.removeAttribute('aria-modal'); else sheet.setAttribute('aria-modal', 'true');
    pin.setAttribute('aria-pressed', String(chartPinned));
    pin.textContent = chartPinned ? '📌 Pinned' : '📌 Pin';
    pin.title = chartPinned ? 'Unpin: the chart opens over the round again' : 'Keep the chart open beside the round';
    document.body.classList.toggle('chart-docked', chartPinned && !ov.hidden);
  }
  // Le regole (Nov 2026): a section's reference panel opens from the button by its title, in the round's
  // chart sheet — from the right on a computer, a sheet from the bottom on a phone. No pin here (that's for
  // rounds), and closing it goes back to the button, leaving the round's pin setting alone.
  function openRules() {
    const k = chartKey();
    if (!k) return;
    const ov = chartOverlay();
    fillChart(ov, k, 'setup');
    ov.classList.add('from-setup');
    ov.classList.remove('pinned');
    document.body.classList.remove('chart-docked');
    const sheet = ov.querySelector('.chart-sheet');
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    ov.hidden = false;
    document.getElementById('chart-close').focus();
    syncRoute();
  }
  function openChart() {
    const k = chartKey();
    if (!k) return;
    stopListening();
    const ov = chartOverlay();
    fillChart(ov, k);
    ov.classList.remove('from-setup');
    ov.hidden = false;
    showPinnedState(ov);
    if (chartPinned) backToCard();
    else document.getElementById('chart-close').focus();
  }
  function backToCard() {
    const input = document.getElementById('answer'), submit = document.getElementById('submit');
    if (input && !input.disabled) input.focus();
    else if (submit) submit.focus();
  }
  function setChartPinned(on) {
    chartPinned = on;
    try { localStorage.setItem(CHART_PIN_KEY, on ? '1' : '0'); } catch (e) { /* private mode */ }
    const ov = chartOverlay();
    showPinnedState(ov);
    if (on) backToCard();   // keep going: the chart stays beside the card
    else document.getElementById('chart-close').focus();
  }
  // A pinned chart shows in a round whose section has one, and steps aside anywhere else
  function syncPinnedChart() {
    if (!chartPinned) return;
    const container = document.querySelector('.container'), k = chartKey();
    const show = !!(k && container && container.dataset.view === 'game');
    const ov = show ? chartOverlay() : document.getElementById('chart-overlay');
    if (!ov) return;
    if (show) fillChart(ov, k);
    ov.hidden = !show;
    showPinnedState(ov);
  }
  // Back to the card, with whatever was typed still there. The ×, Escape or a click outside
  // close it; leaving the round only hides it (closeChart({ keepPin: true })), so a pinned
  // chart comes back in the next round
  function closeChart(opts) {
    const ov = document.getElementById('chart-overlay');
    if (!ov || ov.hidden) return;
    if (ov.classList.contains('from-setup')) {   // Le regole, from a section's page: just closed, back to its button
      ov.hidden = true;
      ov.classList.remove('from-setup');
      const rb = document.getElementById('rules-btn');
      if (rb && !rb.hidden) rb.focus();
      syncRoute();
      return;
    }
    ov.hidden = true;
    if (chartPinned && !(opts && opts.keepPin)) setChartPinned(false);   // × on a pinned chart: closed, and unpinned
    showPinnedState(ov);
    if (!(opts && opts.keepPin)) backToCard();
  }

  // ===== Section switch =====
  // The header (Nov 2026): each family opens its own menu of sections — on hover where there's a mouse, on a tap or
  // a key everywhere; Esc or a click elsewhere closes it. The bell opens Da fare: Ripasso del giorno, Il mazzo salvato.
  function setFamilyMenu(menu, on) {
    const btn = menu.querySelector('.family'), list = menu.querySelector('.family-list');
    menu.classList.toggle('open', on);
    if (btn) btn.setAttribute('aria-expanded', String(on));
    if (list) list.hidden = !on;
  }
  function closeFamilyMenus(except) { document.querySelectorAll('.family-menu.open').forEach(m => { if (m !== except) setFamilyMenu(m, false); }); }
  // The section pill (Nov 2026): at rest it shows your section; tapped, it opens into the full bar of families,
  // your family's menu open; choosing a section, ×, Esc or a click elsewhere closes it back to the pill.
  const sectionBarOpen = () => { const bar = document.getElementById('section-bar'); return !!bar && !bar.hidden; };
  // Nov 23: nothing in the bar follows the mouse — a family's sections show when you click it, and stay till you
  // click another. (Menus that switched on hover moved what you were aiming at, and a click on the empty space
  // they left closed the bar.) While the bar or Da fare is open, nothing redraws the page under you: see redrawSetup.
  function openSectionBar(focusCurrent) {
    const bar = document.getElementById('section-bar'), pill = document.getElementById('section-pill');
    if (!bar) return;
    closeTodo();
    bar.hidden = false;
    bar.closest('.sections').classList.add('open');
    if (pill) pill.setAttribute('aria-expanded', 'true');
    const fam = familyOf(subject) || FAMILIES[0], menu = document.querySelector(`.family-menu[data-family-menu="${fam.key}"]`);
    closeFamilyMenus(menu);
    if (menu) setFamilyMenu(menu, true);
    const cur = menu && menu.querySelector('.mode-option.active');   // your section
    if (focusCurrent && cur) cur.focus();
  }
  function closeSectionBar(focusPill) {
    const bar = document.getElementById('section-bar'), pill = document.getElementById('section-pill');
    closeFamilyMenus();
    if (!bar || bar.hidden) return;
    bar.hidden = true;
    bar.closest('.sections').classList.remove('open');
    if (pill) { pill.setAttribute('aria-expanded', 'false'); if (focusPill) pill.focus(); }
    redrawSetupLater();
  }
  function openTodo() {
    const todo = document.getElementById('todo'), bell = document.getElementById('bell');
    if (!todo || !bell) return;
    closeSectionBar();
    renderTableTabs();
    todo.hidden = false;
    bell.setAttribute('aria-expanded', 'true');
  }
  function closeTodo(focusBell) {
    const todo = document.getElementById('todo'), bell = document.getElementById('bell');
    if (!todo || todo.hidden) return;
    todo.hidden = true;
    if (bell) { bell.setAttribute('aria-expanded', 'false'); if (focusBell) bell.focus(); }
    redrawSetupLater();
  }
  document.addEventListener('click', e => {
    if (!e.target.closest || !e.target.isConnected) return;
    if (!e.target.closest('.sections')) closeSectionBar();
    if (!e.target.closest('.bell-wrap')) closeTodo();
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (sectionBarOpen()) { closeSectionBar(true); return; }
    const todo = document.getElementById('todo');
    if (todo && !todo.hidden) closeTodo(true);
  });
  function wireSubjectToggle() {
    const pill = document.getElementById('section-pill'), barClose = document.getElementById('section-bar-close');
    if (pill) pill.addEventListener('click', e => {
      if (e.detail > 1) return;   // the second click of a double-click: the bar is already open
      if (sectionBarOpen()) closeSectionBar(true); else openSectionBar(e.detail === 0);   // from a key, straight to your section in the list
    });
    const bar = document.getElementById('section-bar');
    // The bar opens where the pill was, under the pointer: the second click of a double-click lands on whatever is
    // there now (a family, or ×) — it's ignored, so a double-click opens the bar and leaves it open
    if (bar) bar.addEventListener('click', e => { if (e.detail > 1 && !e.target.closest('.mode-option')) e.stopPropagation(); }, true);
    if (barClose) barClose.addEventListener('click', () => closeSectionBar(true));
    document.querySelectorAll('.family-menu').forEach(menu => {
      const btn = menu.querySelector('.family');
      if (btn.dataset.go) {   // a family of one section (Racconti): its name opens it
        btn.addEventListener('click', () => {
          closeSectionBar();
          if (btn.dataset.go !== subject || percorsoLesson || sceneOn) { raccontoStopSpeaking(); leavePercorso(); leaveScenes(); applySubject(btn.dataset.go); showSetup(); }
          const p = document.getElementById('section-pill');
          if (p) p.focus();
        });
        return;
      }
      btn.addEventListener('click', () => {
        if (!sectionBarOpen()) openSectionBar();
        closeTodo();
        closeFamilyMenus(menu);
        setFamilyMenu(menu, true);   // a click shows that family's sections — never hides them
      });
      btn.addEventListener('keydown', e => {
        if (e.key !== 'ArrowDown') return;
        e.preventDefault();
        closeFamilyMenus(menu);
        setFamilyMenu(menu, true);
        const first = menu.querySelector('.family-list .mode-option');
        if (first) first.focus();
      });
    });
    document.querySelectorAll('#subject-toggle .family-fold').forEach(btn => btn.addEventListener('click', () => {
      const on = btn.getAttribute('aria-expanded') !== 'true', list = document.getElementById(btn.getAttribute('aria-controls'));
      btn.setAttribute('aria-expanded', String(on));
      if (list) list.hidden = !on;
    }));
    document.querySelectorAll('#subject-toggle .mode-option').forEach(btn => {
      btn.addEventListener('click', () => {
        closeSectionBar();
        if (btn.dataset.subject !== subject || percorsoLesson || sceneOn) {
          raccontoStopSpeaking();
          leavePercorso();
          leaveScenes();
          applySubject(btn.dataset.subject);
          showSetup();
        }
        const p = document.getElementById('section-pill');   // back to the pill, now on the section chosen
        if (p) p.focus();
      });
    });
    const bell = document.getElementById('bell');
    if (bell) bell.addEventListener('click', e => { e.stopPropagation(); const todo = document.getElementById('todo'); if (todo && todo.hidden) openTodo(); else closeTodo(); });
    const close = document.getElementById('todo-close');
    if (close) close.addEventListener('click', () => closeTodo(true));
  }

  // ===== Il mio italiano (Nov 2026): progress across every section, counted in words, not cards =====
  // → data.js: IT_WEIGHTS
  const IT_EVERYDAY = 446735.1;
  const IT_NUMBER_WORDS = {"zero":0,"uno":1,"due":2,"tre":3,"quattro":4,"cinque":5,"sei":6,"sette":7,"otto":8,"nove":9,"dieci":10,"undici":11,"dodici":12,"tredici":13,"quattordici":14,"quindici":15,"sedici":16,"diciassette":17,"diciotto":18,"diciannove":19,"venti":20,"trenta":30,"quaranta":40,"cinquanta":50,"sessanta":60,"settanta":70,"ottanta":80,"novanta":90,"cento":100,"mille":1000,"milione":1000000};
  const IT_DIRS = ['en-it', 'it-en', 'listen'];
  const IT_WORD_SECTIONS = { nouns: 'nouns', adjectives: 'adjectives', avverbi: 'adverbs', verbs: 'verbs', irregular: 'verbs' };   // the stories' marked words are read in other decks' terms, not counted again
  const IT_KINDS = [['nouns', '#5a6b3a'], ['verbs', '#a23e2c'], ['adjectives', '#c9a35a'], ['adverbs', '#8a9a5b'], ['number words', '#3d3329']];
  let itWordsCache = null;
  function italianoWords() {   // every word once: { id, kind, refs: [{ subj, keys, need }] }
    if (itWordsCache) return itWordsCache;
    const byId = new Map();
    const add = (id, kind, subj, keys, need = 1) => {
      let w = byId.get(id);
      if (!w) byId.set(id, w = { id, kind, refs: [] });
      w.refs.push({ subj, keys, need });
    };
    for (const [s, kind] of Object.entries(IT_WORD_SECTIONS)) for (const n of SUBJECTS[s].items) add(n.noun, kind, s, [n.noun]);
    const lemmas = {};
    for (const n of SUBJECTS.mipiace.items) (lemmas[n.lemma] = lemmas[n.lemma] || []).push(n.noun);
    for (const [l, keys] of Object.entries(lemmas)) add(l, 'verbs', 'mipiace', keys, Math.ceil(keys.length / 2));
    for (const [w, v] of Object.entries(IT_NUMBER_WORDS)) add(w, 'number words', 'numeri', [`n${v}`]);
    return (itWordsCache = [...byId.values()]);
  }
  function italianoReader() {   // each section's records, read once per count
    const cache = {};
    return (subj, dir) => {
      const id = `${subj}|${dir}`;
      if (!cache[id]) {
        const srs = loadSrs(subj, dir), st = readStats(subj, dir);
        cache[id] = { known: k => knowState(srs[k], st[k]).known, seen: k => !!(st[k] && st[k].seen > 0) };
      }
      return cache[id];
    };
  }
  function italianoPatterns(read) {
    const S = SUBJECTS, list = [];
    const add = (group, label, subj, keys) => { if (keys.length) list.push({ group, label, subj, keys }); };
    for (const [end, label] of [['are', 'Verbi in -are'], ['ere', 'Verbi in -ere'], ['ire', 'Verbi in -ire']]) add('Verbs', label, 'verbs', S.verbs.items.filter(n => n.noun.endsWith(end)).map(n => n.noun));
    add('Verbs', 'Irregolari', 'irregular', S.irregular.items.map(n => n.noun));
    for (const [ty, label] of [['4', 'In -o, -a, -i, -e'], ['2', 'In -e, -i'], ['inv', 'Invariabili']]) add('Adjectives', label, 'adjectives', S.adjectives.items.filter(n => n.adj && n.adj.type === ty).map(n => n.noun));
    for (const th of S.possessives.themes) add('My, this, some', th.label, 'possessives', th.nouns);
    for (const th of S.determinanti.themes) add('My, this, some', th.label, 'determinanti', th.nouns);
    for (const th of S.pronomi.themes) add('Pronouns', th.label, 'pronomi', th.nouns);
    add('Pronouns', 'Backwards verbs', 'mipiace', S.mipiace.items.map(n => n.noun));
    for (const th of S.sidice.themes) add('Expressions', th.label, 'sidice', th.nouns);
    for (const [g, label] of PREP_GROUPS) add('Prepositions', label, 'prepositions', [...new Set(S.prepositions.themes.filter(th => th.group === g).flatMap(th => th.nouns))]);   // once each: da + persona's rows sit inside it
    for (const th of S.numeri.themes) add('Numbers', th.label, 'numeri', th.nouns);
    return list.map(pt => {
      const r = read(pt.subj, 'en-it'), known = pt.keys.filter(r.known).length;
      return { ...pt, known, total: pt.keys.length, state: known / pt.keys.length >= 0.8 ? 'solid' : known || pt.keys.some(r.seen) ? 'learning' : 'new' };
    });
  }
  function italianoUsed(read) {   // words met in sentences you've got right
    const index = new Map(), add = (form, id) => { const f = String(form).toLowerCase(); if (!index.has(f)) index.set(f, new Set()); index.get(f).add(id); };
    for (const n of SUBJECTS.nouns.items) add(n.noun, n.noun);
    for (const n of SUBJECTS.adjectives.items) { const w = n.noun, ty = n.adj && n.adj.type, st = w.slice(0, -1); (ty === '4' ? [`${st}o`, `${st}a`, `${st}i`, `${st}e`] : ty === '2' ? [w, `${st}i`] : [w]).forEach(f => add(f, w)); }
    for (const n of SUBJECTS.avverbi.items) if (!/\s/.test(n.it)) add(n.it, n.noun);
    for (const n of [...SUBJECTS.verbs.items, ...SUBJECTS.irregular.items]) [n.noun, ...Object.values(n.verb.conj)].forEach(f => add(f, n.noun));
    for (const w of Object.keys(IT_NUMBER_WORDS)) add(w, w);
    const used = new Set();
    for (const subj of ['phrases', 'mipiace', 'possessives', 'determinanti', 'pronomi', 'prepositions', 'sidice']) {
      for (const n of SUBJECTS[subj].items) {
        if (!IT_DIRS.some(d => read(subj, d).known(n.noun))) continue;
        for (const tok of String(n.it).toLowerCase().split(/[^a-zàèéìòù]+/)) { const ids = index.get(tok); if (ids) ids.forEach(id => used.add(id)); }
      }
    }
    return used.size;
  }
  // The trend, from each word section's day-by-day history (known per section and direction): understood ≈ the
  // sum over sections of the best direction, s = English → Italian, ie = Italian → English. Days are today()'s day numbers.
  function italianoSeries(days) {
    const secs = ['nouns', 'adjectives', 'avverbi', 'verbs', 'irregular'], hs = {};
    let first = null;
    for (const s of secs) for (const d of IT_DIRS) {
      hs[`${s}|${d}`] = Object.entries(loadHist(s, d)).map(([k, e]) => [Number(k), e && e.k || 0]).sort((a, b) => a[0] - b[0]);
      const f = hs[`${s}|${d}`][0];
      if (f && (first === null || f[0] < first)) first = f[0];
    }
    const at = (s, d, day) => { let k = 0; for (const [t, v] of hs[`${s}|${d}`]) { if (t > day) break; k = v; } return k; };
    return { first, points: days.map(day => {
      const by = {};   // each section's understood that day (This week's view splits the week's gain by kind)
      for (const s of secs) by[s] = Math.max(...IT_DIRS.map(d => at(s, d, day)));
      const dir = d => secs.reduce((a, s) => a + at(s, d, day), 0);
      return { day, by, u: secs.reduce((a, s) => a + by[s], 0), s: dir('en-it'), ie: dir('it-en') };
    }) };
  }
  function itWordFace(w) {   // a word's Italian and English, from a section that teaches it — the verb before its noun (potere)
    const ref = w.refs.find(r => r.subj === 'verbs' || r.subj === 'irregular') || w.refs[0];
    if (ref.subj === 'mipiace') { const b = MP_BACKWARDS.find(x => x[0] === w.id); return { it: w.id, en: b ? b[1] : '' }; }
    const n = SUBJECTS[ref.subj].items.find(x => x.noun === ref.keys[0]);
    return { it: n ? n.it : w.id, en: n ? n.en : '' };
  }
  var italianoKept = null;
  function italianoStats() { return (italianoKept || (italianoKept = keptWhileSame(italianoFigures)))(); }   // kept while your progress is the same
  function italianoFigures() {
    const read = italianoReader(), words = italianoWords();
    const ok = (ref, dirs) => ref.keys.filter(k => dirs.some(d => read(ref.subj, d).known(k))).length >= ref.need;
    const und = words.filter(w => w.refs.some(r => ok(r, IT_DIRS))), say = words.filter(w => w.refs.some(r => ok(r, ['en-it'])));
    const itEn = words.filter(w => w.refs.some(r => ok(r, ['it-en']))), saySet = new Set(say.map(w => w.id)), itEnSet = new Set(itEn.map(w => w.id));
    const weight = w => IT_WEIGHTS[w.id] || 0, undSet = new Set(und.map(w => w.id));
    const ranked = [...words].sort((a, b) => weight(b) - weight(a) || a.id.localeCompare(b.id));
    const now = today(), weeks = n => Array.from({ length: n }, (_, i) => now - 7 * (n - 1 - i));
    const trend = italianoSeries(weeks(12)), pts = trend.points;
    const patterns = italianoPatterns(read);
    return {
      understood: und.length, say: say.length, itEn: itEn.length, total: words.length,
      onlyEnIt: say.filter(w => !itEnSet.has(w.id)).length, onlyItEn: itEn.filter(w => !saySet.has(w.id)).length,   // known one way, not yet the other
      cover: und.reduce((a, w) => a + weight(w), 0) / IT_EVERYDAY, ceiling: words.reduce((a, w) => a + weight(w), 0) / IT_EVERYDAY,
      milestones: [500, 1000, 2000].map(n => ({ n, known: ranked.slice(0, n).filter(w => undSet.has(w.id)).length })),
      kinds: IT_KINDS.map(([k, color]) => ({ k, color, n: und.filter(w => w.kind === k).length, say: say.filter(w => w.kind === k).length, itEn: itEn.filter(w => w.kind === k).length, total: words.filter(w => w.kind === k).length })),
      next: ranked.filter(w => !undSet.has(w.id) && weight(w) > 0).slice(0, 10).map(w => ({ ...itWordFace(w), share: weight(w) / IT_EVERYDAY })),   // the commonest words not yet understood
      used: italianoUsed(read), patterns, solid: patterns.filter(x => x.state === 'solid').length,
      trend: pts, first: trend.first, week: pts[11].u - pts[10].u, month: pts[11].u - pts[7].u, weekSay: pts[11].s - pts[10].s,
      weekKinds: IT_KINDS.filter(([k]) => Object.values(IT_WORD_SECTIONS).includes(k)).map(([k, color]) => ({ k, color,
        n: Object.keys(pts[11].by).filter(sec => IT_WORD_SECTIONS[sec] === k).reduce((a, sec) => a + pts[11].by[sec] - pts[10].by[sec], 0) }))
    };
  }
  const itFmt = n => n.toLocaleString('en-GB'), itPct = x => `${Math.round(x * 100)}%`;
  function itSpark(values, w, h) {   // a little line through the values, scaled to w × h
    const max = Math.max(1, ...values), min = Math.min(...values), span = Math.max(1, max - min);
    return values.map((v, i) => `${i ? 'L' : 'M'}${(2 + i * (w - 4) / Math.max(1, values.length - 1)).toFixed(1)} ${(h - 2 - (v - min) / span * (h - 4)).toFixed(1)}`).join(' ');
  }
  function renderItalianoStrip() {
    const el = document.getElementById('italiano-strip');
    if (!el) return;
    const s = italianoStats();
    const fresh = !s.understood && !s.patterns.some(x => x.state !== 'new');
    const spark = s.trend.slice(4).map(x => x.u);
    // The two totals carry their own line too (Dec 2026, Nassim: like This week's, in its olive): each total over the
    // twelve weeks of the panel's chart. Its width gives way to the number (no room, no line).
    const total = (n, key) => `<span class="it-fig"><span class="it-num">${itFmt(n)}</span> words</span><svg class="it-spark" width="64" height="24" viewBox="0 0 64 24" preserveAspectRatio="none" aria-hidden="true"><path d="${itSpark(s.trend.map(x => x[key]), 64, 24)}" fill="none" stroke="var(--olive)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path></svg>`;
    // Tiles (Dec 2026, B of the canvas "Il Mazzo — polishing the heading"): a caption over one number each, the
    // figure's own small picture beside it; the grammar dots run solid, learning, not yet.
    // Each tile is a door to its own part of the full view (Dec 2026, A of the canvas "Il Mazzo — where Details goes").
    // A phone shows the lower row's captions short (.it-cap-more hides the rest; Dec 2026, A of "the figures on a phone").
    const tile = (cls, door, cap, val, title = '') => `<button type="button" class="it-tile it-door ${cls}" data-it-tile="${door}" aria-haspopup="dialog"${title ? ` title="${title}"` : ''}><span class="it-cap">${cap}</span><span class="it-val">${val}</span></button>`;
    const states = ['solid', 'learning', 'new'], count = st => s.patterns.filter(x => x.state === st).length;
    const dots = states.map(st => `<i class="${st}"></i>`.repeat(count(st))).join('');
    el.innerHTML = `<div class="it-tile it-lead"><span class="it-label" data-gloss="il mio italiano">Il mio italiano</span></div>` + (fresh
      ? `<span class="it-empty">Your words will gather here as you practise — every section, each word counted once.</span>`
      // The two totals are the two directions (Dec 17 2026, Nassim): English → Italian, then Italian → English; a
      // phone's caption reads EN → IT, as the direction switch does.
      : tile(`it-words${s.say >= 1000 ? ' it-long' : ''}`, 'en-it', 'En<span class="it-cap-more">glish</span> → It<span class="it-cap-more">alian</span>', total(s.say, 's'))
        + tile(`it-words${s.itEn >= 1000 ? ' it-long' : ''}`, 'it-en', 'It<span class="it-cap-more">alian</span> → En<span class="it-cap-more">glish</span>', total(s.itEn, 'ie'))
        + tile('it-cover', 'cover', 'Everyday<span class="it-cap-more"> Italian</span>', `<span class="it-num">${itPct(s.cover)}</span><span class="it-bar" aria-hidden="true"><span style="width: ${(s.cover * 100).toFixed(1)}%"></span><i style="left: ${(s.ceiling * 100).toFixed(1)}%"></i></span>`,
          `Every word in Il Mazzo would take you to ${itPct(s.ceiling)}`)
        + tile('it-week', 'week', 'This week', `<span class="it-num it-up">${s.week >= 0 ? '+' : ''}${s.week}</span><svg class="it-spark" width="64" height="24" viewBox="0 0 64 24" aria-hidden="true"><path d="${itSpark(spark, 64, 24)}" fill="none" stroke="var(--olive)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path></svg>`)
        + tile('it-gram', 'gram', 'Grammar<span class="it-cap-more"> patterns</span>', `<span class="it-num">${s.solid}<span class="it-of">/${s.patterns.length}</span></span><span class="it-dots" aria-hidden="true">${dots}</span>`,
          `${count('solid')} solid · ${count('learning')} learning · ${count('new')} not yet`));
    el.querySelectorAll('[data-it-tile]').forEach(b => b.addEventListener('click', () => openItaliano(b.dataset.itTile)));
  }
  // Each tile opens its own view (Dec 2026, Nassim: every tile opened the same page): the sheet's tabs carry the
  // tiles' captions, it opens on the tile you tapped, and each view tells that one figure in full.
  const IT_VIEWS = [['en-it', 'English → Italian'], ['it-en', 'Italian → English'], ['cover', 'Everyday Italian'], ['week', 'This week'], ['gram', 'Grammar patterns']];
  let italianoFrom = null;   // the tile that opened the full view: focus goes back to it
  // A row: its name, a bar (frac of it filled, in color), the count; track < 1 draws the bar that much of the column's width
  const itRow = (label, frac, count, { cls = '', color = '', title = '', track = 1 } = {}) => `<div class="it-row${cls ? ` ${cls}` : ''}"${title ? ` title="${title}"` : ''}><span class="it-row-name">${label}</span><span class="it-bar" aria-hidden="true"${track < 1 ? ` style="width: ${(Math.max(0, track) * 100).toFixed(1)}%"` : ''}><span style="width: ${(Math.max(0, Math.min(1, frac)) * 100).toFixed(1)}%${color ? `; background: ${color}` : ''}"></span></span><span class="it-count">${count}</span></div>`;
  // By kind, to one scale (Dec 2026, Nassim: a share each made 434 nouns look smaller than 155 verbs): each bar is
  // as long as its kind is big in Il Mazzo, filled by the words known, so lengths compare across the rows.
  const itKindRows = (kinds, key) => {
    const most = Math.max(1, ...kinds.map(k => k.total));
    return kinds.map(k => itRow(k.k, k[key] / k.total, `${itFmt(k[key])} of ${itFmt(k.total)}`, { color: k.color, track: k.total / most })).join('');
  };
  const itSigned = n => `${n >= 0 ? '+' : ''}${itFmt(n)}`;
  const itShare = x => `${(x * 100).toFixed(x >= 0.01 ? 1 : 2)}%`;
  const IT_VIEW_HTML = {
    'en-it': s => `
      <div class="it-big"><span class="it-num">${itFmt(s.say)}</span><span>words you know English → Italian, of ${itFmt(s.total)} in Il Mazzo</span></div>
      <p class="it-line">Given the English, you bring the Italian yourself — the harder way round. A word counts once, however many sections teach it.</p>
      <h3>By kind</h3>
      <div class="it-rows">${itKindRows(s.kinds, 'say')}</div>
      <p class="it-line">${s.onlyItEn ? `<span class="it-strong">${itFmt(s.onlyItEn)}</span> more you know Italian → English but not yet this way — practise them English → Italian.` : 'Every word you know Italian → English, you know this way too.'}</p>
      <p class="it-line"><span class="it-strong">${itFmt(s.used)}</span> used in a sentence you got right.</p>`,
    'it-en': s => `
      <div class="it-big"><span class="it-num">${itFmt(s.itEn)}</span><span>words you know Italian → English, of ${itFmt(s.total)} in Il Mazzo</span></div>
      <p class="it-line">Given the Italian, you know what it means: the words you'd understand when you meet them. A word counts once, however many sections teach it.</p>
      <h3>By kind</h3>
      <div class="it-rows">${itKindRows(s.kinds, 'itEn')}</div>
      <p class="it-line">${s.onlyEnIt ? `<span class="it-strong">${itFmt(s.onlyEnIt)}</span> more you know English → Italian but not yet this way — practise them Italian → English.` : 'Every word you know English → Italian, you know this way too.'}</p>`,
    cover: s => `
      <div class="it-big"><span class="it-num">${itPct(s.cover)}</span><span>of everyday Italian</span></div>
      <span class="it-bar it-cover-bar" aria-hidden="true"><span style="width: ${(s.cover * 100).toFixed(1)}%"></span><i style="left: ${(s.ceiling * 100).toFixed(1)}%"></i></span>
      <p class="it-line">The words you understand, weighted by how often Italians use them — <em>essere</em> counts for far more than <em>pangrattato</em>. Little words like <em>il</em>, <em>di</em> and <em>che</em> belong to grammar, so they're left out, and so are phrases like <em>anche se</em>, as word counts can't say how often a phrase is used. Every word in Il Mazzo would take you to ${itPct(s.ceiling)} (the tick).</p>
      <h3>The most common words</h3>
      <div class="it-rows">${s.milestones.map(m => itRow(`The ${itFmt(m.n)} most common`, m.known / m.n, `${itFmt(m.known)} of ${itFmt(m.n)}`)).join('')}</div>
      ${s.next.length ? `<h3>Worth learning next</h3>
      <ol class="it-next">${s.next.map(w => `<li><span class="it-next-it">${escapeHTML(w.it)}</span><span class="it-next-en">${escapeHTML(w.en)}</span><span class="it-count" title="of everyday Italian">+${itShare(w.share)}</span></li>`).join('')}</ol>
      <p class="it-line">The commonest words you don't know yet, and how much of everyday Italian each would add.</p>` : ''}`,
    week: s => {
      const max = Math.max(10, ...s.trend.map(x => x.u)), X = i => 44 + i * 46, Y = v => 170 - v / max * 150;
      const line = key => s.trend.map((x, i) => `${i ? 'L' : 'M'}${X(i)} ${Y(x[key]).toFixed(1)}`).join(' ');
      const most = Math.max(1, ...s.weekKinds.map(k => k.n));
      return `
      <div class="it-big"><span class="it-num it-up">${itSigned(s.week)}</span><span>words understood this week</span></div>
      <p class="it-line"><span class="it-up">${itSigned(s.weekSay)}</span> you can say · <span class="it-up">${itSigned(s.month)}</span> understood in four weeks${s.first === null ? ' — your history starts as you practise' : ''}</p>
      <h3>This week, by kind</h3>
      <div class="it-rows">${s.weekKinds.map(k => itRow(k.k, k.n / most, itSigned(k.n), { color: k.color })).join('')}</div>
      <h3>Twelve weeks</h3>
      <svg class="it-chart" viewBox="0 0 560 196" role="img" aria-label="Words understood and words you can say, week by week for twelve weeks: now ${s.trend[11].u} and ${s.trend[11].s}">
        <g stroke="rgba(28, 22, 17, 0.1)">${[20, 95, 170].map(y => `<path d="M40 ${y} H550"></path>`).join('')}</g>
        <g font-family="JetBrains Mono, monospace" font-size="10" fill="var(--ink-soft)"><text x="0" y="24">${itFmt(max)}</text><text x="0" y="99">${itFmt(Math.round(max / 2))}</text><text x="30" y="174">0</text><text x="40" y="192">12 weeks ago</text><text x="526" y="192">now</text></g>
        <path d="${line('u')}" fill="none" stroke="var(--olive)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"></path>
        <path d="${line('s')}" fill="none" stroke="var(--terracotta)" stroke-width="2.5" stroke-dasharray="6 5" stroke-linecap="round" stroke-linejoin="round"></path>
      </svg>
      <div class="it-legend"><span><i style="background: var(--olive)"></i>understood</span><span><i style="background: var(--terracotta)"></i>can say</span></div>`;
    },
    gram: s => {
      const groups = [...new Set(s.patterns.map(x => x.group))], count = st => s.patterns.filter(x => x.state === st).length;
      const color = { solid: 'var(--olive)', learning: 'var(--gold)', new: '' };
      return `
      <div class="it-big"><span class="it-num">${s.solid}<span class="it-of">/${s.patterns.length}</span></span><span>grammar patterns solid</span></div>
      <p class="it-line">Solid once at least 80% of it is known English → Italian · <span class="it-strong">${count('learning')}</span> learning · <span class="it-strong">${count('new')}</span> not yet</p>
      <div class="it-pgroups">${groups.map(g => `<div class="it-pgroup"><h3>${g}</h3><div class="it-rows">${s.patterns.filter(x => x.group === g).map(x =>
        itRow(escapeHTML(x.label), x.known / x.total, `${x.known}/${x.total}`, { cls: `it-prow ${x.state}`, color: color[x.state], title: x.state === 'solid' ? 'solid' : x.state === 'learning' ? 'learning' : 'not yet' })).join('')}</div></div>`).join('')}</div>`;
    }
  };
  function italianoPanelHTML() {
    return `
      <div class="it-head"><h2 id="it-title">Il mio italiano</h2><span class="it-sub">Every section · each word counted once</span>
        <button type="button" class="it-close" id="it-close" aria-label="Close"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"></path></svg></button></div>
      <div class="it-tabs" role="tablist" aria-label="Il mio italiano">${IT_VIEWS.map(([v, name]) => `<button type="button" class="it-tab" role="tab" id="it-tab-${v}" data-it-view="${v}" aria-controls="it-view" aria-selected="false" tabindex="-1">${name}</button>`).join('')}</div>
      <section class="it-block" id="it-view" role="tabpanel"></section>`;
  }
  function showItalianoView(view, focus) {
    const ov = document.getElementById('italiano-panel');
    if (!ov || !IT_VIEW_HTML[view]) return;
    const row = ov.querySelector('.it-tabs');
    ov.querySelectorAll('[data-it-view]').forEach(t => {
      const on = t.dataset.itView === view;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus({ preventScroll: true });
      // a phone's row of tabs scrolls sideways: bring the chosen one into it
      if (on && (t.offsetLeft < row.scrollLeft || t.offsetLeft + t.offsetWidth > row.scrollLeft + row.clientWidth)) row.scrollLeft = Math.max(0, t.offsetLeft - 16);
    });
    const body = ov.querySelector('#it-view');
    body.setAttribute('aria-labelledby', `it-tab-${view}`);
    body.dataset.view = view;
    body.innerHTML = IT_VIEW_HTML[view](italianoStats());
    const sheet = ov.querySelector('.it-sheet');
    if (sheet) sheet.scrollTop = 0;   // a phone's sheet scrolls itself
    ov.scrollTop = 0;
    syncRoute();
  }
  function openItaliano(from) {
    closeItaliano();
    italianoFrom = typeof from === 'string' ? from : null;
    const ov = document.createElement('div');
    ov.className = 'it-overlay';
    ov.id = 'italiano-panel';
    ov.innerHTML = `<div class="it-sheet" role="dialog" aria-modal="true" aria-labelledby="it-title">${italianoPanelHTML()}</div>`;
    document.body.appendChild(ov);
    ov.addEventListener('click', e => { if (e.target === ov) closeItaliano(); });
    ov.querySelector('#it-close').addEventListener('click', closeItaliano);
    const tabs = ov.querySelector('.it-tabs');
    tabs.addEventListener('click', e => { const t = e.target.closest('[data-it-view]'); if (t) showItalianoView(t.dataset.itView); });
    tabs.addEventListener('keydown', e => {   // the arrows, Home and End move along the tabs
      const all = IT_VIEWS.map(([v]) => v), at = all.indexOf((e.target.closest('[data-it-view]') || {}).dataset?.itView);
      const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: all.length - 1 }[e.key];
      if (at < 0 || to === undefined) return;
      e.preventDefault();
      showItalianoView(all[(to + all.length) % all.length], true);
    });
    // Escape closes it wherever the focus is: a click on the sheet's text drops the focus to the page (Dec 2026)
    document.addEventListener('keydown', italianoEsc, true);
    showItalianoView(IT_VIEW_HTML[italianoFrom] ? italianoFrom : IT_VIEWS[0][0]);
    ov.querySelector('#it-close').focus({ preventScroll: true });
  }
  function italianoEsc(e) {
    if (e.key !== 'Escape' || !document.getElementById('italiano-panel')) return;
    e.stopPropagation();
    e.preventDefault();
    closeItaliano();
  }
  function closeItaliano() {
    document.removeEventListener('keydown', italianoEsc, true);
    const ov = document.getElementById('italiano-panel');
    if (!ov) return;
    ov.remove();
    const back = italianoFrom && document.querySelector(`#italiano-strip [data-it-tile="${italianoFrom}"]`);
    if (back) back.focus();
    syncRoute();
  }
  // ===== Il percorso (Dec 2026, Nassim chose 1a, A tappe, of the canvas "Il Mazzo — a learning path that never locks",
  // 6GLQ8HuzX2gj9AgybExnEz, then set its first three stages himself) =====
  // A page of its own, in place of the section's, chosen from the section menu (the pill then reads Il percorso): a line
  // of stages, each passed only when every card in it is known English → Italian (knowState, as the map counts it).
  // Tappa 1 200 nouns, every thing in La cucina and the commonest others; Tappa 2 La cucina itself, Le scene's picture,
  // every thing in it named; Tappa 3 50 common regular verbs (30 -are, 10 -ere, 5 -ire, 5 -isc-), each infinitive and all
  // six present forms, after a lesson; Tappa 4 the same for the 25 commonest irregulars (Dec 13: round numbers throughout,
  // but for the picture's 133). As the design draws it, the stage you're on unfolds
  // into its goals (a ring each), a passed one folds to a single stop, and a later one shows a small ring per goal;
  // beside the line a card for the stage, its goals and Fill the gaps, and under it the goal's own words. On a phone the
  // card's words go under the line and Fill the gaps sits in the goal picked. A verb stage's lesson is a page of its own.
  // Nothing is stored of its own: every figure is read from the sections' own records, so practice anywhere counts and
  // there is nothing new to back up or sync. Since Dec 13 (Nassim chose B, Dietro il vetro, of the canvas "Il Mazzo — the
  // path down the side") a stage opens only when the one before it is passed, and then every goal in it is open; the
  // sections themselves never lock.
  // Addresses #/percorso, #/percorso/<stage>, #/percorso/<stage>/lezione. Tests: tests/percorso.test.js.
  const PC_DIR = 'en-it';
  const PC_SCENE = 'cucina';   // Tappa 2's picture (SCENES is data, so it's here before the scene code)
  const PC_NOUNS = (() => {   // Tappa 1: every noun the picture asks for, then the commonest others, to 200; in order of use
    const want = new Set(SCENES.find(x => x.id === PC_SCENE).things.map(t => t.noun));
    for (const k of NOUN_FREQUENCY_ORDER) { if (want.size >= 200) break; want.add(k); }
    return NOUN_FREQUENCY_ORDER.filter(k => want.has(k));
  })();
  const PC_THINGS = SCENES.find(x => x.id === PC_SCENE).things.map(t => t.noun).sort((a, b) => NOUN_FREQUENCY_ORDER.indexOf(a) - NOUN_FREQUENCY_ORDER.indexOf(b));
  const pcVerbGroup = n => n.verb.conj.io.endsWith('isco') ? 'isc' : n.noun.slice(-3);   // are, ere, ire, isc (capire)
  const PC_VERB = new Map([...VERB_ITEMS, ...IRREG_ITEMS].map(n => [n.noun, n]));
  const PC_REG = (() => {   // 50 regular verbs in round numbers by pattern, the commonest of each: 30 -are, 10 -ere, 5 -ire, 5 -ire with -isc-
    const left = { are: 30, ere: 10, ire: 5, isc: 5 };
    return VERB_FREQUENCY_ORDER.filter(k => VERB_ITEMS.some(n => n.noun === k)).filter(k => left[pcVerbGroup(PC_VERB.get(k))]-- > 0);
  })();
  const PC_IRR = IRREG_FREQUENCY_ORDER.slice(0, 25);
  const PC_GROUPS = [['are', '-are', 'parlare'], ['ere', '-ere', 'prendere'], ['ire', '-ire', 'sentire'], ['isc', '-isc-', 'capire']];
  const PC_STAGES = [
    { key: 'nomi', name: 'I primi 200 nomi', what: 'nouns' },
    { key: PC_SCENE, name: 'La cucina', what: 'scene' },
    { key: 'regolari', name: 'Il presente regolare', what: 'cards' },
    { key: 'irregolari', name: 'Il presente irregolare', what: 'cards' },
  ];
  const pcChunks = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));
  const pcVerbs = stage => stage === 'regolari' ? PC_REG : PC_IRR;
  const pcPart = stage => stage === 'regolari' ? 'verbs' : 'irregular';   // where a verb's meaning is kept (Presente reads both)
  const pcForms = v => personOrder.map(p => formKey(v, p));
  const pcFormCards = verbs => verbs.flatMap(v => pcForms(v).map(f => ['forme', f]));
  function pcCards(stage) {   // what a stage asks you to know, as [section, key]
    if (stage === 'nomi') return PC_NOUNS.map(k => ['nouns', k]);
    if (stage === PC_SCENE) return PC_THINGS.map(k => ['scene', k]);
    const verbs = pcVerbs(stage);
    return [...verbs.map(v => [pcPart(stage), v]), ...pcFormCards(verbs)];
  }
  // A stage's goals: the nouns in fifties; the picture whole; a verb stage's infinitives, then its forms by pattern (regular) or in fives
  function pcGoals(stage) {
    if (stage === 'nomi') return pcChunks(PC_NOUNS, 50).map((b, i) => ({ key: `b${i}`, gloss: 'i nomi', label: 'I nomi', range: `${i * 50 + 1}–${i * 50 + b.length}`,
      en: `${b.slice(0, 4).join(', ')}…`, cards: b.map(k => ['nouns', k]), play: `nomi:b:${i}`, nouns: b }));
    if (stage === PC_SCENE) return [{ key: 'all', gloss: 'la cucina', label: 'La cucina', range: '', en: `Every thing in the picture named`, cards: PC_THINGS.map(k => ['scene', k]), play: `${PC_SCENE}:scene`, scene: true }];
    const verbs = pcVerbs(stage), part = pcPart(stage);
    const inf = { key: 'inf', gloss: 'gli infiniti', label: 'Gli infiniti', range: '', en: `What each of the ${verbs.length} verbs means`, cards: verbs.map(v => [part, v]), play: `${stage}:inf`, verbs, infs: true };
    if (stage === 'regolari') return [inf, ...PC_GROUPS.map(([g, end, model]) => {
      const vs = verbs.filter(v => pcVerbGroup(PC_VERB.get(v)) === g), c = PC_VERB.get(model).verb.conj;
      return vs.length ? { key: g, gloss: 'i verbi in', label: 'I verbi in', range: end, en: `${vs.length} verb${vs.length === 1 ? '' : 's'}, every form · ${c.io}, ${c.tu}, ${c.lui}…`, cards: pcFormCards(vs), play: `regolari:g:${g}`, verbs: vs, squares: true } : null;
    }).filter(Boolean)];
    return [inf, ...pcChunks(verbs, 5).map((b, i) => ({ key: `b${i}`, gloss: 'i verbi', label: 'I verbi', range: `${i * 5 + 1}–${i * 5 + b.length}`,
      en: b.join(', '), cards: pcFormCards(b), play: `irregolari:b:${i}`, verbs: b, chips: true }))];
  }
  function pcReader() {   // each card's state, the records read once per draw; a thing in the picture is known once it's named
    const read = italianoReader();
    let named = null;
    return (subj, key) => subj === 'scene' ? ((named || (named = sceneNamed(PC_SCENE)))[key] ? 'known' : 'new')
      : read(subj, PC_DIR).known(key) ? 'known' : read(subj, PC_DIR).seen(key) ? 'learning' : 'new';
  }
  function pcStates(mark = pcReader()) {
    const states = PC_STAGES.map((s, i) => {
      const goals = pcGoals(s.key).map(g => {
        const marks = g.cards.map(([subj, k]) => mark(subj, k)), known = marks.filter(m => m === 'known').length;
        return { ...g, known, total: marks.length, done: known === marks.length, started: marks.some(m => m !== 'new') };
      });
      const known = goals.reduce((a, g) => a + g.known, 0), total = goals.reduce((a, g) => a + g.total, 0);
      return { ...s, n: i + 1, goals, known, total, passed: known === total, started: goals.some(g => g.started) };
    });
    const here = states.findIndex(s => !s.passed);   // every stage after the one you're on is locked, whatever you know of it
    states.forEach((s, i) => { s.locked = here >= 0 && i > here; });
    return states;
  }
  const pcLocked = key => !!(pcStates().find(s => s.key === key) || {}).locked;
  let percorsoLesson = null, percorsoView = null, percorsoShown = null;   // the stage whose lesson is in the section's place; the stage open in the deck (null: where you are), and the one shown
  let pcSheet = false, pcTucked = false, pcDrawer = false, pcWords = false, pcAltre = false, pcBack = null, sceneFromPath = false;   // the sheet open; the deck tucked away (with room for it); the deck open over the page (without); the picked goal's words open; Altre tappe's note; where a round started here goes back to
  const pcGoalAt = {}, pcLessonAt = {}, pcLessonSeen = {};   // in memory only: the path stores nothing
  const pcPct = (k, t) => (k > 0 && k < t ? Math.max(1, Math.min(99, Math.round(100 * k / t))) : Math.round(100 * k / t));   // never 0% with one known, nor 100% with one to go
  const PC_KEY = `<div class="pc-key" aria-hidden="true"><span><i class="pc-sq pc-known"></i>known</span><span><i class="pc-sq pc-learning"></i>learning</span><span><i class="pc-sq pc-new"></i>not yet</span></div>`;
  const pcTappa = s => `<span data-gloss="tappa">Tappa</span> ${s.n} · <span data-gloss="${glossKey(s.name)}">${s.name}</span>`;
  const pcGoalName = g => `<span data-gloss="${g.gloss}">${g.label}</span>${g.range ? ` ${g.range}` : ''}`;
  const pcGoalText = g => `${g.label}${g.range ? ` ${g.range}` : ''}`;
  function pcGoalOf(s) {   // the goal picked in a stage: the first not yet known, until you pick another
    return s.goals.find(g => g.key === pcGoalAt[s.key]) || s.goals.find(g => !g.done) || s.goals[0];
  }
  function pcCta(s, g) {   // the dark button: a verb stage begins with its lesson; then a round of the goal's gaps; the picture opens
    if (PC_LESSONS[s.key] && !s.started && !pcLessonSeen[s.key]) return `<button type="button" class="pc-cta" data-pc-lesson="${s.key}">Begin with the lesson</button>`;
    if (g.scene) return `<button type="button" class="pc-cta" data-pc-play="${g.play}">${g.started && !g.done ? `Name the rest · ${g.total - g.known} left` : 'Open the picture'}</button>`;
    return `<button type="button" class="pc-cta" data-pc-play="${g.play}">${g.done ? 'Practise again' : g.started ? `Fill the gaps · ${g.total - g.known} left` : `Start · ${pcGoalText(g)}`}</button>`;
  }
  // ===== Il percorso down the side: Il mazzo (Dec 2026, Nassim chose 2, Il mazzo, of the canvas "Il Mazzo — the path
  // down the side", YPXBEqv19LZMEWYwUsDiQs) =====
  // No longer a page: the path is a stack of cards beside every section's page (#pc-root, drawn by renderPathDeck on
  // every showSetup). The stage open lies face up: its ring, its goals (a verb stage's lesson first) and the dark
  // button. A passed stage, or the one you're on when another is open, folds to a slim card; a later one lies face down.
  // A goal tapped opens its words in a card beside the deck (tapped again, they close). The lesson takes the section's
  // place, with the deck still beside it. From 1360px (PC_WIDE) the deck is a column at the window's left and ‹ tucks
  // it into a spine; narrower, a ring in the corner opens it as a sheet from the foot, where a goal opens its words under
  // it. Never in a round: only the setup view shows it. Addresses: #/percorso while the sheet is open (#/percorso/<stage>
  // for a stage other than yours), #/percorso/<stage>/lezione for a lesson. A round started here comes back to the page
  // it was started from (pcBack).
  const PC_WIDE = '(min-width: 1360px)';
  const PC_ROOM = '(min-width: 1744px)';   // the 264px deck fits in the margin beside the centred 1180px page; narrower, it opens over it
  const pcRoom = () => typeof window.matchMedia !== 'function' || window.matchMedia(PC_ROOM).matches;
  const pcWide = () => typeof window.matchMedia === 'function' && window.matchMedia(PC_WIDE).matches;
  const pcDial = (p, cls, inner = '') => `<span class="pc-dial ${cls}" style="--p:${p}%" aria-hidden="true"><span>${inner}</span></span>`;
  function pcWordsBody(s, g, mark) {   // the goal's own words, coloured by how well you know them
    if (g.nouns) return `<div class="pc-chips">${g.nouns.map(k => { const n = sceneNoun(k); return `<span class="pc-wchip pc-${mark('nouns', k)}" lang="it" title="${escapeHTML(n.en)}">${escapeHTML(n.it)}</span>`; }).join('')}</div>`;
    if (g.infs) return `<div class="pc-chips">${g.verbs.map(v => `<span class="pc-wchip pc-${mark(pcPart(s.key), v)}" lang="it" title="${escapeHTML(PC_VERB.get(v).verb.en)}">${v}</span>`).join('')}</div>`;
    return `<ul class="pc-vrows">${g.verbs.map(v => { const verb = PC_VERB.get(v).verb; return `<li class="pc-vrow"><span class="pc-vrow-it" lang="it" title="${escapeHTML(verb.en)}">${v}</span>`
      + `<span class="pc-sqs">${personOrder.map(p => `<i class="pc-sq pc-${mark('forme', formKey(v, p))}" title="${escapeHTML(`${personLabel[p]} ${verb.conj[p]}`)}"></i>`).join('')}</span></li>`; }).join('')}</ul>`;
  }
  function pcTopHTML(s, cur, where, mark) {   // the stage open, face up
    const pct = pcPct(s.known, s.total), g = pcGoalOf(s), lesson = PC_LESSONS[s.key], read = !!lesson && !!pcLessonSeen[s.key];   // opened since the page loaded
    const note = s.passed ? (s.key === 'nomi' ? `Passed: all ${PC_NOUNS.length} known English → Italian. Practise any fifty again.` : s.what === 'scene' ? 'Passed: every thing in the picture named. Ricomincia, in the picture, plays it afresh.' : 'Passed: every card known English → Italian. Practise any goal again.')
      : '';
    const rows = [];
    if (lesson) {
      const on = percorsoLesson === s.key;
      rows.push(`<button type="button" class="pc-g pc-g-lesson${on ? ' on' : ''}${read ? ' done' : ''}" data-pc-lesson="${s.key}"${on ? ' aria-current="page"' : ''}>${pcDial(read ? 100 : 0, 'pc-dial-g')}`
        + `<span class="pc-g-name" data-gloss="la lezione">La lezione</span><span class="pc-g-r">${read ? 'read' : `${lesson.steps.length} steps`}</span></button>`);
    }
    if (s.what === 'scene') {   // the picture is the goal: a still of it, which opens it
      const img = sceneThumb(sceneById(PC_SCENE));
      rows.push(`<button type="button" class="pc-scene" data-pc-play="${g.play}" aria-label="Open La cucina: ${s.known} of ${s.total} named">${img ? `<img src="${img}" alt="" width="1600" height="1000">` : ''}`
        + `<span class="pc-scene-cap">Name all ${s.total} things in the picture. Each is a noun of Tappa 1.</span></button>`);
    }
    else s.goals.forEach(x => {
      const on = x === g && percorsoLesson !== s.key, open = on && pcWords, gp = pcPct(x.known, x.total);
      rows.push(`<button type="button" class="pc-g${on ? ' on' : ''}${x.done ? ' done' : ''}" data-pc-goal="${x.key}" aria-expanded="${open}">${pcDial(x.done ? 100 : gp, 'pc-dial-g')}`
        + `<span class="pc-g-name">${pcGoalName(x)}</span><span class="pc-g-r">${x.done ? '✓' : on ? `${x.total - x.known} left` : `${gp}%`}</span></button>`
        + (open && where === 'sheet' ? `<div class="pc-inwords">${pcWordsBody(s, x, mark)}</div>` : ''));
    });
    return `<section class="pc-top ${s.passed ? 'pc-passed' : 'pc-here'}" aria-label="Tappa ${s.n}, ${s.name}">
      <div class="pc-top-head">${s.passed ? '<span class="pc-dial pc-dial-big pc-dial-solid" aria-hidden="true">✓</span>' : pcDial(pct, 'pc-dial-big', `${pct}%`)}`
      + `<span class="pc-top-txt"><span class="pc-top-k"><span data-gloss="tappa">Tappa</span> ${s.n} · ${s.known}/${s.total}</span><span class="pc-top-t" data-gloss="${glossKey(s.name)}">${s.name}</span></span></div>
      ${note ? `<p class="pc-note">${note}</p>` : ''}
      <div class="pc-goals">${rows.join('')}</div>
      ${pcCta(s, g)}
    </section>`;
  }
  const pcLock = size => `<svg class="pc-lock" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="5" y="11" width="14" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg>`;
  // A stage still locked, behind glass (B, Dietro il vetro): the next one laid open, the ones after it small. Its head
  // (Tappa n, its name) is sharp like every card's; only what's inside is blurred. Its lock is its station on the line
  // (Dec 14, B of "Every card the same"), not in the card. Nothing in them plays.
  function pcGlassHTML(s, states) {
    const before = states[s.n - 2];
    const label = `data-pc-locked="${s.key}" aria-label="Tappa ${s.n}, ${s.name}: locked until Tappa ${before.n} is passed"`;
    const goals = [...(PC_LESSONS[s.key] ? [{ text: 'La lezione', p: 0 }] : []), ...s.goals.map(g => ({ text: pcGoalText(g), p: pcPct(g.known, g.total) }))];
    const head = cls => `<span class="pc-card-head"><span class="pc-top-k">Tappa ${s.n}</span><span class="${cls}">${s.name}</span></span>`;
    if (before.locked) return `<div class="pc-glass pc-glass-sm" role="group" ${label}>${head('pc-glass-name')}`
      + `<div class="pc-glass-goals" aria-hidden="true">${goals.slice(0, 4).map(g => `<span>${g.text}</span>`).join('')}</div></div>`;
    const img = s.what === 'scene' && sceneThumb(sceneById(PC_SCENE));
    const body = s.what === 'scene' ? `${img ? `<img src="${img}" alt="" width="1600" height="1000">` : ''}<span class="pc-scene-cap">Name all ${s.total} things in the picture.</span>`
      : `<span class="pc-glass-rows">${goals.slice(0, 5).map(g => `<span class="pc-glass-row">${pcDial(g.p, 'pc-dial-g')}<span>${g.text}</span></span>`).join('')}</span>`;
    return `<div class="pc-glass pc-glass-next" role="group" ${label}>${head('pc-glass-t')}<div class="pc-glass-under" aria-hidden="true">${body}</div></div>`;
  }
  // A locked stage's why (Dec 14, Nassim: the browser's tooltip was too plain; "in line with the other hover overs"):
  // the IT → EN lock's pop-out, at the stage's lock on the line. Its name and English as the gloss slip has them, when it
  // opens, and each stage before it still to pass, with what's left of it. A mouse over the card or its station shows it
  // while there; a tap shows it a few seconds; a click elsewhere, Escape, a scroll or a redraw puts it away.
  function pcLockPopHTML(s, states) {
    const g = GLOSS[glossKey(s.name)], before = states[s.n - 2];
    const rows = states.slice(0, s.n - 1).filter(x => !x.passed).map(x => {
      const p = pcPct(x.known, x.total);
      return `<div class="lp-row"><div class="lp-topic"><span class="lp-name" lang="it">${x.name}</span><span class="lp-n">${p}% · ${x.total - x.known} to go</span></div>`
        + `<div class="lp-bar" aria-hidden="true"><i style="width: ${p}%"></i></div></div>`;
    }).join('');
    return `<div class="gloss-head"><span class="gloss-it" lang="it">${s.name}</span>${g ? `<span class="gloss-en">${escapeHTML(g[0])}</span>` : ''}</div>`
      + `<div class="lp-head">${LP_ICO}Opens when Tappa ${before.n} is passed</div>${rows}`;
  }
  function showPcLockPop(stop, how) {   // stop: the locked stage's place on the line, its card and its station
    const card = stop.querySelector('[data-pc-locked]'), states = pcStates(), s = card && states.find(x => x.key === card.dataset.pcLocked);
    if (!s || !s.locked) return;
    hideGloss();
    const pop = lockPopEl(' pc-lock-pop');
    pop.innerHTML = pcLockPopHTML(s, states);
    pop.hidden = false;
    const at = stop.querySelector(':scope > .pc-node') || card, r = at.getBoundingClientRect();
    popOver(pop, at);
    if (r.top - pop.offsetHeight - 12 < 8) { pop.classList.add('below'); pop.style.top = `${Math.round(r.bottom)}px`; }   // no room above: under the lock
    lockPopFor = { btn: stop, how, pc: true };
    clearTimeout(lockPopTimer);
    if (how === 'tap') lockPopTimer = setTimeout(hideLockPop, 3600);
  }
  // The path as a line (Dec 14, Nassim chose D2, La metro, of the canvas "Il Mazzo — the path down the side"): every
  // card a station on a line down the deck's margin, level with the card's middle: ✓ passed, ringed where you are,
  // a black lock while locked (B of "Every card the same": the cards carry no badge of their own), dashed at Altre
  // tappe. The line is olive down to the station you're on (your % stays in its ring).
  const pcStop = (kind, i, here, card) => `<div class="pc-stop pc-stop-${kind}${i && i <= here ? ' pc-in' : ''}${i < here ? ' pc-out' : ''}">`
    + `<span class="pc-node" aria-hidden="true">${kind === 'locked' ? pcLock(10) : ''}</span>${card}</div>`;
  function pcStackHTML(states, open, cur, where, mark) {   // the deck: every stage a card, then the ones to come
    const here = cur ? states.indexOf(cur) : states.length;
    return states.map((s, i) => pcStop(s.passed ? 'passed' : s === cur ? 'here' : s.locked ? 'locked' : 'ahead', i, here, (() => {
      if (s.locked) return pcGlassHTML(s, states);
      if (s === open) return pcTopHTML(s, cur, where, mark);
      const pct = pcPct(s.known, s.total), name = `<span data-gloss="${glossKey(s.name)}">${s.name}</span>`;   // folded: Tappa n, its name, as every card's head
      return `<button type="button" class="pc-slim${s.passed ? ' pc-passed' : ''}" data-pc-stage="${s.key}" aria-label="Tappa ${s.n}, ${s.name}: ${s.passed ? 'passed' : `${pct}%, where you are`}">`
        + `<span class="pc-top-k"><span data-gloss="tappa">Tappa</span> ${s.n} · ${s.passed ? 'passed' : `${s.known}/${s.total} · here`}</span><span class="pc-slim-name">${name}</span></button>`;
    })())).join('')
      + pcStop('altre', states.length, here, `<button type="button" class="pc-altre" data-pc-altre aria-expanded="${pcAltre}"><span data-gloss="altre tappe">Altre tappe</span></button>`)
      + (pcAltre ? '<p class="pc-altre-note">More stages will be dealt here when they’re written.</p>' : '');
  }
  function pcFlyHTML(s, g, mark) {   // beside the deck: the goal's words
    const verbs = !g.nouns && !g.infs;
    return `<div class="pc-fly${pcAnim === 'fly' ? ' pc-rise' : ''}" id="pc-fly" role="dialog" aria-label="${escapeHTML(pcGoalText(g))}">
      <span class="pc-fly-arrow" aria-hidden="true"></span>
      <div class="pc-fly-head"><span class="pc-fly-k"><span data-gloss="tappa">Tappa</span> ${s.n} · the goal’s words</span><button type="button" class="pc-x" data-pc-words-close aria-label="Close the words">×</button></div>
      <div class="pc-fly-title"><span class="pc-fly-t">${pcGoalName(g)}</span><span class="pc-fly-n">${g.known} / ${g.total}</span></div>
      ${PC_KEY}
      ${pcWordsBody(s, g, mark)}
      <p class="pc-fly-foot">${verbs ? 'Six squares a verb: io, tu, lui/lei, noi, voi, loro.' : 'Known means right English → Italian, recently and more than once.'}</p>
      ${pcCta(s, g)}
    </div>`;
  }
  // A winding path from a start to a flag, beside the deck's name (Dec 14, Nassim: "some sort of path icon")
  const PC_PATH_ICON = '<svg class="pc-path-ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'
    + '<circle cx="5" cy="19" r="2"></circle><path d="M7 19h9.5a3 3 0 0 0 0-6h-9a3 3 0 0 1 0-6h8"></path><path d="M18.5 9V2l3.5 1.6-3.5 1.6"></path></svg>';
  function pcHead(close) {
    return `<div class="pc-deck-head"><span class="pc-deck-k">${PC_PATH_ICON}<span data-gloss="il percorso">Il percorso</span></span>${close}</div>`;
  }
  let pcAnim = null;   // what rises as it's drawn: the sheet or the words, only when they open
  function renderPathDeck() {
    const root = document.getElementById('pc-root');
    if (!root) return;
    const mark = pcReader(), states = pcStates(mark), cur = states.find(s => !s.passed);
    if (!states.some(s => s.key === percorsoView && !s.locked) || (cur && percorsoView === cur.key)) percorsoView = null;   // the stage you're on needs no asking: it moves on when passed; a locked one can't be opened
    const open = states.find(s => s.key === percorsoView) || cur || states[states.length - 1], ring = cur || states[states.length - 1], rp = pcPct(ring.known, ring.total);
    percorsoShown = open.key;
    const keep = [...root.querySelectorAll('.pc-deck, .pc-sheet')].map(el => [el.className.split(' ')[0], el.scrollTop]);
    const room = pcRoom(), shown = room ? !pcTucked : pcDrawer;
    root.innerHTML = (!shown
      ? `<button type="button" class="pc-spine" data-pc-tuck="out" aria-label="Show Il percorso: Tappa ${ring.n}, ${rp}%"><span class="pc-spine-chev" aria-hidden="true">›</span>${pcDial(rp, 'pc-dial-spine', ring.n)}`
        + `<span class="pc-spine-t" aria-hidden="true">Il percorso · ${rp}%</span><span class="pc-spine-bars" aria-hidden="true">${states.map(s => `<i class="${s.passed ? 'pc-passed' : s === cur ? 'pc-here' : ''}"></i>`).join('')}</span></button>`
      : `<aside class="pc-deck${room ? '' : ' pc-over'}${pcAnim === 'drawer' ? ' pc-slide' : ''}" id="pc-deck" aria-label="Il percorso">${pcHead('<button type="button" class="pc-tuck" data-pc-tuck="in" aria-label="Hide Il percorso">‹</button>')}${pcStackHTML(states, open, cur, 'side', mark)}</aside>`)
      + (pcWords && shown && !pcSheet ? pcFlyHTML(open, pcGoalOf(open), mark) : '')
      + `<button type="button" class="pc-ring-btn" data-pc-sheet="open" aria-haspopup="dialog" aria-expanded="${pcSheet}" aria-label="Il percorso: Tappa ${ring.n}, ${rp}%">${pcDial(rp, 'pc-dial-ring', `<b>${ring.n}</b><small>${rp}%</small>`)}</button>`
      + (pcSheet ? `<div class="pc-scrim" data-pc-sheet="close" aria-hidden="true"></div><div class="pc-sheet${pcAnim === 'sheet' ? ' pc-rise' : ''}" id="pc-sheet" role="dialog" aria-modal="true" aria-label="Il percorso">`
        + `<span class="pc-handle" aria-hidden="true"></span>${pcHead('<button type="button" class="pc-x" data-pc-sheet="close" aria-label="Close Il percorso">×</button>')}${pcStackHTML(states, open, cur, 'sheet', mark)}</div>` : '');
    pcAnim = null;
    keep.forEach(([cls, y]) => { const el = root.querySelector(`.${cls}`); if (el && y) el.scrollTop = y; });
    const d = !shown ? 'spine' : room ? 'side' : 'over';
    if (container.dataset.deck !== d) container.dataset.deck = d;   // the page never moves for it: it stays centred
    if (lockPopFor && lockPopFor.pc && !lockPopFor.btn.isConnected) hideLockPop();
    pcPlaceFly();
  }
  function pcPlaceFly() {   // the words' card level with the goal tapped, its arrow at the row
    const fly = document.getElementById('pc-fly'), row = document.querySelector('#pc-deck .pc-g[aria-expanded="true"]');
    if (!fly || !row || !fly.offsetHeight) return;   // not shown (jsdom, or a narrow window)
    const r = row.getBoundingClientRect(), mid = r.top + r.height / 2;
    const top = Math.max(12, Math.min(mid - 34, window.innerHeight - fly.offsetHeight - 12));
    fly.style.top = `${Math.round(top)}px`;
    fly.style.setProperty('--arrow', `${Math.round(mid - top - 7)}px`);
  }
  // A draw after a tap: the same deck, the focus back where it was (in the sheet while it's open: nothing else can be tapped)
  function pcRedraw(sel) {
    renderPathDeck();
    syncRoute();
    const root = document.getElementById('pc-root'), el = sel && root && root.querySelector(pcSheet ? `#pc-sheet ${sel}` : sel);
    if (el) el.focus({ preventScroll: true });
  }
  function openPathSheet(view) {   // the ring: the deck as a sheet from the foot
    if (view !== undefined) percorsoView = view;
    pcSheet = true;
    pcWords = false;
    pcAnim = 'sheet';
    renderPathDeck();
    syncRoute();
    const t = document.querySelector('#pc-sheet .pc-top .pc-g.on, #pc-sheet .pc-top .pc-cta');
    if (t) t.focus({ preventScroll: true });
  }
  function closePathSheet(sync = true) {
    if (!pcSheet) return;
    pcSheet = false;
    pcWords = false;
    renderPathDeck();
    if (sync) syncRoute();
    const ring = document.querySelector('#pc-root .pc-ring-btn');
    if (ring && sync) ring.focus({ preventScroll: true });
  }
  function openPathLesson(stage) {   // a stage's lesson, in the section's place
    if (!PC_LESSONS[stage] || pcLocked(stage)) return;
    percorsoLesson = stage;
    percorsoView = stage;
    pcLessonSeen[stage] = true;
    pcSheet = false;
    pcWords = false;
    pcDrawer = false;   // over the page, the deck would hide the lesson
    showSetup();
    window.scrollTo(0, 0);
    const n = gameArea.querySelector('.pc-lesson-nav .pc-cta');
    if (n) n.focus({ preventScroll: true });
  }
  function closePathLesson() {
    const was = percorsoLesson;
    percorsoLesson = null;
    showSetup();
    window.scrollTo(0, 0);
    const r = document.querySelector(`#pc-deck [data-pc-lesson="${was}"]`);
    if (r && r.offsetParent !== null) r.focus({ preventScroll: true });
  }
  function leavePercorso() { percorsoLesson = null; pcSheet = false; pcWords = false; pcDrawer = false; }   // a section or a page chosen, the landing page: the lesson and the sheet close
  function pcDeckClick(e) {
    const locked = e.target.closest('.pc-stop-locked');   // a locked card, or its lock on the line
    if (locked) { if (!(lockPopFor && lockPopFor.btn === locked)) showPcLockPop(locked, 'tap'); return; }
    const b = e.target.closest('button, [data-pc-sheet]');
    if (!b || b.disabled) return;
    const d = b.dataset;
    if (d.pcPlay) percorsoPlay(d.pcPlay);
    else if (d.pcLesson) openPathLesson(d.pcLesson);
    else if (d.pcGoal) {
      const closing = b.classList.contains('on') && pcWords;   // the goal whose words are open: tapped again, they close
      pcGoalAt[percorsoShown] = d.pcGoal;
      pcWords = !closing;
      if (pcWords) pcAnim = 'fly';
      pcRedraw(`.pc-g[data-pc-goal="${d.pcGoal}"]`);
    }
    else if (d.pcStage) { percorsoView = d.pcStage; pcWords = false; pcRedraw('.pc-top .pc-g.on, .pc-top .pc-cta'); }
    else if (d.pcSheet === 'open') openPathSheet();
    else if (d.pcSheet === 'close') closePathSheet();
    else if (d.pcTuck === 'in') { if (pcRoom()) pcTucked = true; else pcDrawer = false; pcWords = false; pcRedraw('.pc-spine'); }
    else if (d.pcTuck === 'out') { if (pcRoom()) pcTucked = false; else { pcDrawer = true; pcAnim = 'drawer'; } pcRedraw('.pc-top .pc-g.on, .pc-top .pc-cta, .pc-tuck'); }
    else if (b.hasAttribute('data-pc-words-close')) { pcWords = false; pcRedraw('.pc-top .pc-g.on'); }
    else if (b.hasAttribute('data-pc-altre')) { pcAltre = !pcAltre; pcRedraw('.pc-altre'); }
  }
  (function wirePathDeck() {
    const root = document.getElementById('pc-root');
    if (!root) return;
    root.addEventListener('click', pcDeckClick);
    root.addEventListener('scroll', () => { if (pcWords) pcPlaceFly(); if (lockPopFor && lockPopFor.pc) hideLockPop(); }, true);   // the deck scrolled: the words' card follows its row
    root.addEventListener('pointerover', e => {   // a mouse over a locked card or its lock: why, while it's there
      const c = e.pointerType === 'mouse' && e.target.closest('.pc-stop-locked');
      if (c && !(lockPopFor && lockPopFor.btn === c)) showPcLockPop(c, 'hover');
    });
    root.addEventListener('pointerout', e => {
      const c = e.pointerType === 'mouse' && lockPopFor && lockPopFor.pc && lockPopFor.how === 'hover' && lockPopFor.btn;
      if (c && !(e.relatedTarget && c.contains(e.relatedTarget))) hideLockPop();
    });
    window.addEventListener('resize', pcPlaceFly);
    if (typeof window.matchMedia === 'function') {   // room for the deck comes or goes: it's drawn for the new width
      const mq = window.matchMedia(PC_ROOM), redraw = () => { pcDrawer = false; pcWords = false; if (container.dataset.view === 'setup') renderPathDeck(); };
      if (mq.addEventListener) mq.addEventListener('change', redraw); else if (mq.addListener) mq.addListener(redraw);
    }
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || container.dataset.view !== 'setup') return;
      if (pcSheet) closePathSheet();
      else if (pcWords && document.getElementById('pc-fly')) { pcWords = false; pcRedraw('.pc-top .pc-g.on'); }
      else if (pcDrawer && !pcRoom()) { pcDrawer = false; pcRedraw('.pc-spine'); }
    });
    document.addEventListener('click', e => {   // a click anywhere else puts the words away, and the deck open over the page
      const t = e.target;
      if (pcSheet || !(pcWords || (pcDrawer && !pcRoom())) || !t || !t.closest || !t.isConnected || t.closest('#pc-root')) return;   // (a click the deck redrew is its own)
      pcWords = false;
      if (!pcRoom()) pcDrawer = false;
      renderPathDeck();
    });
  })();
  // A verb's six forms, the ending picked out where the stem stays whole (the lesson's models)
  function pcConjHTML(inf, opts = {}) {
    const n = PC_VERB.get(inf), v = n.verb, stem = opts.irregular ? '' : inf.slice(0, -3);
    const form = f => stem && f.startsWith(stem) && f.length > stem.length ? `${stem}<b>${f.slice(stem.length)}</b>` : f;
    return `<div class="pc-conj"><div class="pc-conj-head"><span class="pc-conj-inf" lang="it">${inf}</span><span class="pc-conj-en">${escapeHTML(v.en)}</span></div>
      ${personOrder.map(p => `<div class="pc-conj-row"><span class="pc-conj-p">${personLabel[p]}</span>${opts.reveal
        ? `<button type="button" class="pc-reveal" data-pc-reveal aria-label="${personLabel[p]}: show the form"><span class="pc-reveal-q">?</span><span class="pc-reveal-a" lang="it">${v.conj[p]}</span></button>`
        : `<span class="pc-conj-f" lang="it">${form(v.conj[p])}</span>`}</div>`).join('')}</div>`;
  }
  const pcInf = (inf, end) => `<div class="pc-inf-eg"><span lang="it">${inf.slice(0, -end.length)}<b>${end}</b></span><span>${escapeHTML(PC_VERB.get(inf).verb.en)}</span></div>`;
  const PC_LESSONS = {
    regolari: { topic: 'Il presente', steps: [
      { t: 'The infinitive', h: () => `
        <p>Every Italian verb is listed by its infinitive, the form that means <b>to</b> do something. It ends in <em>-are</em>, <em>-ere</em> or <em>-ire</em>, and that ending says how the verb changes.</p>
        <div class="pc-infs">${pcInf('parlare', 'are')}${pcInf('prendere', 'ere')}${pcInf('sentire', 'ire')}${pcInf('capire', 'ire')}</div>
        <p>Take the ending off and you have the stem: <em>parl-</em>, <em>prend-</em>, <em>sent-</em>, <em>cap-</em>. In the present tense the stem stays, and a new ending says who is doing it.</p>` },
      { t: 'Who is doing it', h: () => `
        <div class="pc-persons">${[['io', 'I'], ['tu', 'you, to one person you know well'], ['lui / lei', 'he / she, and <em>Lei</em>, the polite you'], ['noi', 'we'], ['voi', 'you, to more than one person'], ['loro', 'they']].map(([it, en]) => `<div class="pc-person"><span lang="it">${it}</span><span>${en}</span></div>`).join('')}</div>
        <p>Italian usually leaves the pronoun out, because the ending already says who. <em>Parlo</em> is <b>I speak</b>, <em>parliamo</em> is <b>we speak</b>.</p>` },
      { t: 'The endings', h: () => `
        <p>Each pattern has its own six endings, but they share a lot: <em>io</em> always ends in <em>-o</em>, <em>tu</em> in <em>-i</em>, and <em>noi</em> in <em>-iamo</em>.</p>
        <div class="pc-chart">${SECTION_CHARTS.endings()}</div>` },
      { t: 'Four models', h: () => `
        <div class="pc-conjs">${['parlare', 'prendere', 'sentire', 'capire'].map(v => pcConjHTML(v)).join('')}</div>
        <p><em>Capire</em> adds <em>-isc-</em> for io, tu, lui and loro, and so does <em>finire</em>. <em>Sentire</em> doesn't, and nor do <em>partire</em>, <em>servire</em> and <em>seguire</em>. Nothing in the infinitive tells them apart, so learn it with the verb.</p>` },
      { t: 'Your turn', h: () => `
        <p>Two verbs you haven't seen conjugated. Say each form to yourself, then tap it to check.</p>
        <div class="pc-conjs">${pcConjHTML('lavorare', { reveal: true })}${pcConjHTML('scrivere', { reveal: true })}</div>
        <p>That's the whole pattern. The cards start with the infinitives, what each verb means, then every form of each.</p>` },
    ] },
    irregolari: { topic: 'I verbi irregolari', steps: [
      { t: 'Why irregular', h: () => `
        <p>The verbs used most have been worn down by use, so their forms don't follow the regular patterns. These 25 are the commonest.</p>
        <p>Some things still hold. <em>Tu</em> always ends in <em>-i</em>: <em>sei, hai, fai, vai</em>. <em>Noi</em> always ends in <em>-iamo</em>: <em>siamo, abbiamo, facciamo, andiamo</em>. And <em>voi</em> is usually built from the infinitive: <em>avete, potete, volete</em>.</p>` },
      { t: 'Four essentials', h: () => `<div class="pc-chart">${SECTION_CHARTS.irregular()}</div>` },
      { t: 'Can, want, must', h: () => `
        <div class="pc-conjs">${['potere', 'volere', 'dovere'].map(v => pcConjHTML(v, { irregular: true })).join('')}</div>
        <p>All three are followed by an infinitive: <em>posso venire</em>, <b>I can come</b>; <em>voglio mangiare</em>, <b>I want to eat</b>; <em>devo andare</em>, <b>I have to go</b>.</p>` },
      { t: 'Your turn', h: () => `
        <p>Say each form to yourself, then tap it to check.</p>
        <div class="pc-conjs">${pcConjHTML('stare', { reveal: true, irregular: true })}${pcConjHTML('dare', { reveal: true, irregular: true })}</div>
        <p>The cards start with the infinitives, what each verb means, then every form of each.</p>` },
    ] },
  };
  function pcLessonPageHTML(s) {
    const lesson = PC_LESSONS[s.key], steps = lesson.steps, at = Math.min(pcLessonAt[s.key] || 0, steps.length - 1), step = steps[at], last = at === steps.length - 1;
    return `<div class="pc-page pc-lesson-page" id="percorso-page">
      <button type="button" class="pc-back" data-pc-lesson-close>← Back to ${escapeHTML(sceneOn ? 'Le scene' : navLabel(subject))}</button>
      <section class="pc-lesson" aria-labelledby="pc-lesson-title">
        <div class="pc-eyebrow">${pcTappa(s)} · <span data-gloss="la lezione">La lezione</span></div>
        <div class="pc-lesson-steps"><span class="pc-steps" aria-hidden="true">${steps.map((x, i) => `<i class="${i === at ? 'on' : i < at ? 'past' : ''}"></i>`).join('')}</span><span class="pc-step-n">${at + 1} of ${steps.length}</span></div>
        <h2 id="pc-lesson-title">${step.t}</h2>
        <div class="pc-lesson-body">${step.h()}</div>
        <div class="pc-lesson-nav">
          <button type="button" class="pc-mini" data-pc-step="${at - 1}"${at === 0 ? ' disabled' : ''}>← Back</button>
          ${last ? `<button type="button" class="pc-cta" data-pc-play="${s.key}:inf">Start with the infinitives</button>` : `<button type="button" class="pc-cta" data-pc-step="${at + 1}">Next →</button>`}
        </div>
      </section>
    </div>`;
  }
  // The lesson, drawn into the section's place (showSetup calls it while percorsoLesson); keep: stay where you were scrolled
  function renderPathLesson(keep) {
    const y = window.scrollY || 0, i = PC_STAGES.findIndex(s => s.key === percorsoLesson);
    gameArea.innerHTML = pcLessonPageHTML({ ...PC_STAGES[i], n: i + 1 });
    gameArea.querySelector('#percorso-page').addEventListener('click', pcLessonClick);
    document.title = 'Il Mazzo · La lezione';
    if (keep) window.scrollTo(0, y);
  }
  // What a button plays: the stage's cards not yet known, a batch at a time (all of a batch once it's known)
  function pcPick(what) {
    const mark = pcReader(), [stage, kind, arg] = String(what).split(':');
    const unknown = (subj, keys) => keys.filter(k => mark(subj, k) !== 'known');
    if (stage === 'nomi') {   // a round is at most 25 of the goal's 50: what's not known yet first, in order of use
      const bands = pcChunks(PC_NOUNS, 50);
      const band = kind === 'b' ? bands[+arg] : bands.find(b => unknown('nouns', b).length);
      if (!band) return { subj: 'nouns', keys: shuffle(PC_NOUNS).slice(0, 25) };
      const left = unknown('nouns', band);
      return { subj: 'nouns', keys: left.length ? left.slice(0, 25) : shuffle(band).slice(0, 25) };
    }
    if (stage === PC_SCENE) return { scene: PC_SCENE, keys: [PC_SCENE] };
    if (!PC_LESSONS[stage]) return null;
    const verbs = pcVerbs(stage);
    if (kind === 'inf') { const left = unknown(pcPart(stage), verbs); return { subj: 'presente', mode: 'infinitives', keys: left.length ? left.slice(0, 10) : shuffle(verbs).slice(0, 10) }; }
    const pool = kind === 'g' ? verbs.filter(v => pcVerbGroup(PC_VERB.get(v)) === arg) : kind === 'b' ? pcChunks(verbs, 5)[+arg] || [] : verbs;
    const todo = pool.filter(v => unknown('forme', pcForms(v)).length);
    const take = (todo.length ? todo : shuffle(pool)).slice(0, 5);
    const forms = take.flatMap(v => { const left = unknown('forme', pcForms(v)); return left.length ? left : pcForms(v); });
    return { subj: 'presente', mode: 'conjugations', keys: take, forms };
  }
  // The picture, played over the page you're on: Esci (or Back) comes back to it, not to Le scene's page (sceneFromPath)
  function pcOpenScene(id) {
    const over = pcSheet || !!percorsoLesson, lesson = !!percorsoLesson;
    pcSheet = false;
    pcWords = false;
    pcDrawer = false;
    percorsoLesson = null;
    if (over) syncRoute();   // the sheet or the lesson steps back first, so the picture's address follows the page's
    if (lesson) { routeQuiet++; try { showSetup(); } finally { routeQuiet--; } }
    sceneFromPath = !sceneOn;   // from Le scene's own page, Esci goes back there as ever
    openScene(id);
    if (over) routeBackWait();
  }
  // A round of exactly those cards, in their own section, English → Italian; your hand stays as it was for afterwards,
  // and leaving the round (Esci, the end screen, Back) comes back to the page it was started from, as it was (pcBack)
  function pcRestore(b) {
    direction = b.direction;
    verbMode = b.verbMode;
    if (subject !== b.subject) applySubject(b.subject); else stats = loadStats();
  }
  function percorsoPlay(what) {
    if (pcLocked(String(what).split(':')[0])) return;
    const pick = pcPick(what);
    if (!pick || !pick.keys.length) return;
    if (pick.scene) { pcOpenScene(pick.scene); return; }
    const back = { subject, direction, verbMode }, over = pcSheet || !!percorsoLesson;
    pcSheet = false;
    pcWords = false;
    percorsoLesson = null;
    if (over) syncRoute();   // the sheet or the lesson steps back first, so the round's address follows the page's
    routeQuiet++;   // the section's page is only a step on the way: the round is the next address
    try {
      direction = PC_DIR;
      if (pick.mode) verbMode = pick.mode;
      if (subject !== pick.subj) applySubject(pick.subj); else stats = loadStats();
      showSetup();
    } finally { routeQuiet--; }
    const keepWords = [...selectedNouns], keepTopics = (syncDeckTopics() || []).slice(), keepCap = capValue;   // as Racconti's practise does
    deckTopics = null;
    selectedNouns.clear();
    pick.keys.forEach(k => selectedNouns.add(k));
    capValue = '';   // every card picked is in play
    if (pick.forms) formPick = new Set(pick.forms);
    try { startGame(); } finally {
      formPick = null;
      selectedNouns.clear();
      keepWords.forEach(k => selectedNouns.add(k));
      deckTopics = keepTopics;
      capValue = keepCap;
      syncChipsToDeck();
      updateReadout();
      if (container.dataset.view === 'setup') { pcRestore(back); showSetup(); }   // no round after all: where you were
      else pcBack = back;
      if (over) routeBackWait();   // the sheet's or the lesson's step back is still to come
    }
  }
  function pcLessonClick(e) {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.hasAttribute('data-pc-reveal')) b.classList.add('shown');
    else if (b.dataset.pcPlay) percorsoPlay(b.dataset.pcPlay);
    else if (b.hasAttribute('data-pc-lesson-close')) closePathLesson();
    else if (b.dataset.pcStep !== undefined) {
      pcLessonAt[percorsoLesson] = Math.max(0, +b.dataset.pcStep);
      renderPathLesson(true);
      const sec = gameArea.querySelector('.pc-lesson');   // the step's title in view
      if (sec && sec.scrollIntoView && sec.getBoundingClientRect().top < 0) sec.scrollIntoView({ block: 'start' });
      const n = gameArea.querySelector('.pc-lesson-nav .pc-cta');
      if (n) n.focus({ preventScroll: true });
    }
  }
  // ===== Le scene (Dec 2026, Nassim chose A, Cartellini, of the canvas "Il Mazzo — Le scene, name everything in the
  // picture", LLPeKLng2ui6qdRhnNd8pT) =====
  // A picture full of things (SCENES, in scenes.js, built by tools/scenes/build.js): click one and name it in Italian, with
  // its article; named, it keeps a little tag, so a finished picture reads like a picture dictionary. Every thing is a noun
  // of the deck, and naming it is a review of its card (Sostantivi, English → Italian; sceneReview): right first time
  // counts as right, a miss or Salta as wrong, and then the word is typed before the card closes and its tag is
  // terracotta, back in tomorrow's Ripasso. Lenient as the deck is (accents, capitals) and strict on the article — but a
  // missing article is a hint (+ articolo), not a miss, as on the canvas; the picture's other names (il muro for la
  // parete) and its plurals, where it shows several, are right too. Le scene is a page in a section's place, like Il
  // percorso (sceneOn); a picture is played over it (view 'scena'). The address: #/scene, #/scene/<picture>.
  // → scenes.js: SCENES
  const SCENE_KEY = 'mazzo-scene-v1';   // { <picture>: { r: when it was last started afresh, n: { <noun>: [1 right first time, or 2 after a miss, when] } } }
  const SCENE_W = 1600, SCENE_H = 1000, SCENE_CARD_W = 292;
  let sceneOn = false, scenePlay = null;   // the page; the picture being played
  const scEsc = k => String(k).replace(/["\\]/g, '\\$&');   // a noun, in an attribute selector
  const sceneById = id => SCENES.find(s => s.id === id) || null;
  let sceneNouns = null;
  const sceneNoun = k => (sceneNouns || (sceneNouns = new Map(NOUN_ITEMS.map(n => [n.noun, n])))).get(k) || null;
  const sceneIt = t => (sceneNoun(t.noun) || {}).it || t.noun;
  const sceneFamily = () => familyOf('nouns');   // Parole: the family Le scene's page (#/scene) sits in
  function sceneStore() {
    try { const o = JSON.parse(localStorage.getItem(SCENE_KEY) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; }
    catch (e) { return {}; }
  }
  // What's named in a picture, { noun: 1 | 2 }: only what was named since it was last started afresh
  function sceneNamed(id) {
    const x = sceneStore()[id], out = {};
    if (!x || typeof x !== 'object') return out;
    const r = +x.r || 0;
    for (const [k, v] of Object.entries(x.n && typeof x.n === 'object' ? x.n : {})) if (Array.isArray(v) && (v[0] === 1 || v[0] === 2) && (+v[1] || 0) > r) out[k] = v[0];
    return out;
  }
  function sceneSave(id, change) {
    const all = sceneStore(), was = all[id] && typeof all[id] === 'object' ? all[id] : {};
    const x = { r: +was.r || 0, n: { ...(was.n && typeof was.n === 'object' ? was.n : {}) } };
    change(x);
    all[id] = x;
    try { localStorage.setItem(SCENE_KEY, JSON.stringify(all)); } catch (e) { /* storage full */ }
    syncTouched();
  }
  // Two devices' pictures together: the later fresh start of each picture stands, and everything named since on either
  // device is kept, each thing as it was first named
  function syncMergeScenes(base, local, remote) {
    local = syncObj(local); remote = syncObj(remote);
    const out = {};
    for (const id of new Set([...Object.keys(local), ...Object.keys(remote)])) {
      const L = syncObj(local[id]), R = syncObj(remote[id]), r = Math.max(+L.r || 0, +R.r || 0), n = {};
      for (const side of [syncObj(L.n), syncObj(R.n)]) for (const [k, v] of Object.entries(side)) {
        if (!Array.isArray(v) || !((+v[1] || 0) > r)) continue;
        if (!n[k] || (+v[1] || 0) < (+n[k][1] || 0)) n[k] = v;
      }
      out[id] = { r, n };
    }
    return out;
  }
  // A thing named: a review of its noun's card, English → Italian, as an answer in a round would be
  function sceneReview(noun, correct) {
    const dir = 'en-it';
    srsAnswer('nouns', dir, noun, correct);
    srsAnswerTwins('nouns', dir, noun, correct);
    const st = readStats('nouns', dir), s = st[noun] || { seen: 0, wrong: 0 };
    s.seen += 1;
    if (!correct) s.wrong += 1;
    st[noun] = s;
    writeStats('nouns', dir, st);
    histRecord('nouns', dir, correct);
    if (subject === 'nouns' && direction === dir) stats = loadStats();   // Sostantivi's copy in memory, kept in step
  }
  // An answer for a thing: { ok, kind: 'main' | 'alt' | 'pl' } or { ok: false, reason: 'missing' (no article) | 'article' | null }
  function sceneCheck(raw, t) {
    const n = sceneNoun(t.noun);
    if (!n || !String(raw || '').trim()) return { ok: false, reason: null };
    let reason = null;
    for (const [kind, list] of [['main', [n.it, ...(n.alts || [])]], ['alt', t.alts || []], ['pl', t.pl || []]]) {
      for (const it of list) {
        const r = checkAnswer(raw, { italian: it });
        if (r.correct) return { ok: true, kind };
        if (r.reason === 'missing-article') reason = 'missing';
        else if (r.reason === 'wrong-article' && reason !== 'missing') reason = 'article';
      }
    }
    return { ok: false, reason };
  }
  const sceneCount = (s, named) => {
    let ok = 0, miss = 0;
    for (const t of s.things) { if (named[t.noun] === 1) ok++; else if (named[t.noun] === 2) miss++; }
    return { ok, miss, done: ok + miss, total: s.things.length };
  };
  const sceneSvgText = s => `<defs>${s.defs}</defs>`;
  // The picture as an image, for the page of pictures: a still copy, light on the page (no element a thing)
  const sceneThumbs = {};
  function sceneThumb(s) {
    if (sceneThumbs[s.id] !== undefined) return sceneThumbs[s.id];
    let url = '';
    try {
      if (typeof URL.createObjectURL === 'function' && typeof Blob === 'function') {
        url = URL.createObjectURL(new Blob([`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SCENE_W} ${SCENE_H}">${sceneSvgText(s)}${s.art.join('')}</svg>`], { type: 'image/svg+xml' }));
      }
    } catch (e) { url = ''; }
    return (sceneThumbs[s.id] = url);
  }

  // ---- The page of pictures, in a section's place (showSetup draws it while sceneOn) ----
  function renderSceneHome() {
    const cards = SCENES.map(s => {
      const c = sceneCount(s, sceneNamed(s.id)), pct = Math.round(100 * c.done / c.total), img = sceneThumb(s);
      return `<button type="button" class="sc-pick" data-scene-open="${escapeHTML(s.id)}" aria-label="${escapeHTML(`${s.title}, ${s.en.toLowerCase()}: ${c.done} of ${c.total} named`)}">
          <span class="sc-pick-pic">${img ? `<img src="${img}" alt="" width="${SCENE_W}" height="${SCENE_H}">` : ''}</span>
          <span class="sc-pick-meta">
            <span class="sc-pick-name"><span class="sc-pick-title" lang="it">${escapeHTML(s.title)}</span><span class="sc-pick-en">${escapeHTML(s.en)}</span></span>
            <span class="sc-pick-score"><span class="sc-pick-count"><strong>${c.done}</strong> / ${c.total}</span><span class="sc-bar" aria-hidden="true"><span style="width: ${pct}%"></span></span></span>
            ${c.miss ? `<span class="sc-pick-line"><span>${c.ok}</span> <span lang="it" data-gloss="al primo colpo">al primo colpo</span> · <span>${c.miss}</span> <span lang="it" data-gloss="da ripassare">da ripassare</span></span>` : ''}
          </span>
        </button>`;
    }).join('');
    gameArea.innerHTML = `
      <div class="sc-home" id="scene-home">
        <div class="sc-home-head">
          <h2 class="sc-home-title" lang="it" data-gloss="le scene">Le scene</h2>
          <p class="sc-home-tip">A picture full of things. Click one and name it in Italian, with its article. Every thing is a noun of your deck, and naming it counts as a review of its card.</p>
        </div>
        <div class="sc-picks">${cards}</div>
      </div>`;
    gameArea.querySelectorAll('[data-scene-open]').forEach(b => b.addEventListener('click', () => { sceneFromPath = false; openScene(b.dataset.sceneOpen); }));
    document.title = 'Il Mazzo · Le scene';
  }
  function leaveScenes() { sceneOn = false; sceneFromPath = false; }

  // ---- A picture, played ----
  const sceneFloatQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(min-width: 761px)') : null;
  const sceneFloats = () => !ownKb() && (!sceneFloatQuery || sceneFloatQuery.matches);   // the card beside the thing; else a sheet below
  function sceneTagSVG(t, mark) {
    const [tx, ty, tw] = t.tag, h = 20, x0 = tx - tw / 2, y0 = ty - h / 2, [ax, ay] = t.at;
    const inside = ax > x0 - 2 && ax < x0 + tw + 2 && ay > y0 - 2 && ay < y0 + h + 2;
    const line = inside ? '' : `<line class="sc-tag-line" x1="${ax}" y1="${ay}" x2="${Math.min(x0 + tw - 6, Math.max(x0 + 6, ax))}" y2="${ay > ty ? y0 + h : y0}"/>`;
    return `<g class="sc-tag${mark === 2 ? ' is-miss' : ''}" data-tag="${escapeHTML(t.noun)}">${line}<circle class="sc-tag-pin" cx="${ax}" cy="${ay}" r="3.6"/>`
      + `<rect class="sc-tag-box" x="${x0}" y="${y0}" width="${tw}" height="${h}" rx="4"/><text class="sc-tag-text" x="${tx}" y="${ty + 5}" lang="it">${escapeHTML(sceneIt(t).replace(/'/g, '’'))}</text></g>`;
  }
  function sceneArtHTML(s) {   // each thing's first group answers to the keyboard, by the English (its card's prompt)
    const seen = new Set();
    return s.art.map(a => a.replace(/^<g data-thing="([^"]+)">/, (m, k) => {
      if (seen.has(k)) return m;
      seen.add(k);
      const t = s.things.find(x => x.noun === k);
      return `<g data-thing="${k}" tabindex="0" role="button" aria-label="${escapeHTML(t ? t.en : k)}">`;
    })).join('');
  }
  function openScene(id) {
    const s = sceneById(id);
    if (!s) return;
    raccontoStopSpeaking();
    sceneDetach();
    sceneOn = true;
    container.dataset.view = 'scena'; syncPinnedChart();
    delete container.dataset.scCard;
    scenePlay = { s, things: new Map(s.things.map(t => [t.noun, t])), sel: null, phase: 'ask', why: '', missed: new Set(), hover: null, tags: true, toastTimer: null };
    const named = sceneNamed(s.id);
    gameArea.innerHTML = `
      <div class="sc-play" id="sc-play" data-scene="${escapeHTML(s.id)}">
        <div class="sc-head">
          <div class="sc-titles">
            <div class="sc-eyebrow"><span lang="it" data-gloss="le scene">Le scene</span></div>
            <h2 class="sc-title" lang="it">${escapeHTML(s.title)}</h2>
            <p class="sc-tip">Click anything in the picture and name it, with its article.</p>
          </div>
          <div class="sc-score" aria-live="polite">
            <div class="sc-count"><strong id="sc-done">0</strong><span class="sc-of">/ ${s.things.length}</span></div>
            <span class="sc-bar" aria-hidden="true"><span id="sc-bar"></span></span>
            <div class="sc-line"><span id="sc-ok">0</span> <span lang="it" data-gloss="al primo colpo">al primo colpo</span> · <span id="sc-miss">0</span> <span lang="it" data-gloss="da ripassare">da ripassare</span></div>
          </div>
          <div class="sc-tools">
            <button type="button" class="sc-pill" id="sc-tags" aria-pressed="true"><span lang="it" data-gloss="nomi">Nomi</span><span class="sc-pill-on">: sì</span><span class="sc-pill-off">: no</span></button>
            <button type="button" class="sc-pill" id="sc-restart" lang="it" data-gloss="ricomincia">Ricomincia</button>
            <button type="button" class="exit-btn sc-exit" id="sc-exit" data-gloss="esci" title="${escapeHTML(sceneFromPath ? `Back to ${navLabel(subject)}` : 'Back to Le scene')}"><svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M9 16l-4-4 4-4M5 12h11"/></svg><span>Esci</span></button>
          </div>
        </div>
        <div class="sc-frame" id="sc-frame">
          <div class="sc-stage" id="sc-stage">
            <div class="sc-board" id="sc-board">
              <svg class="sc-svg" id="sc-svg" viewBox="0 0 ${SCENE_W} ${SCENE_H}" role="group" aria-label="${escapeHTML(`${s.title}: ${s.things.length} things to name`)}">${sceneSvgText(s)}<g class="sc-art">${sceneArtHTML(s)}</g><g class="sc-tags" id="sc-tag-layer"></g></svg>
            </div>
          </div>
          <div class="sc-toast" id="sc-toast" role="status" aria-live="polite" hidden></div>
        </div>
        <div class="sc-card" id="sc-card" role="dialog" aria-labelledby="sc-card-label" hidden>
          <div class="sc-card-top"><span class="sc-card-label" id="sc-card-label" lang="it">Che cos’è?</span><button type="button" class="sc-card-close" id="sc-close" aria-label="Close">×</button></div>
          <div class="sc-card-answer" id="sc-card-answer" hidden><span class="sc-card-it" id="sc-card-it" lang="it"></span><span class="sc-card-en" id="sc-card-en"></span></div>
          <input type="text" class="sc-input" id="sc-answer" lang="it" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" placeholder="il… la… lo… l’…" aria-label="Its name in Italian, with its article">
          <div class="sc-hint" id="sc-hint" aria-live="polite"></div>
          <div class="sc-card-keys">${['à', 'è', 'é', 'ì', 'ò', 'ù'].map(ch => `<button type="button" class="sc-key" data-sc-key="${ch}" tabindex="-1">${ch}</button>`).join('')}</div>
          <div class="sc-card-foot"><button type="button" class="sc-skip" id="sc-skip">Salta</button><span class="sc-retype-note">Type it to go on</span><button type="button" class="submit sc-go" id="sc-go">Controlla ↵</button></div>
        </div>
        <div class="sc-foot">
          <span class="sc-key-row"><i class="sc-dot"></i>Named first time</span>
          <span class="sc-key-row"><i class="sc-dot is-miss"></i>Named after a miss or <span lang="it">Salta</span>: back in tomorrow’s Ripasso</span>
          <span>Each thing is a noun of your deck: naming it counts as a review of its card.</span>
        </div>
      </div>`;
    sceneDrawNamed(named);
    sceneWire();
    try { window.scrollTo(0, 0); } catch (e) { /* jsdom */ }
    const stage = document.getElementById('sc-stage');   // a phone: the middle of the picture in view
    if (stage && stage.scrollWidth > stage.clientWidth) stage.scrollLeft = (stage.scrollWidth - stage.clientWidth) / 2;
    document.title = `Il Mazzo · ${s.title}`;
    syncRoute();
  }
  // The named things' tags and the score, from what's saved (another device's names come in the same way)
  function sceneDrawNamed(named = sceneNamed(scenePlay.s.id)) {
    const s = scenePlay.s, layer = document.getElementById('sc-tag-layer');
    if (!layer) return;
    layer.innerHTML = s.things.filter(t => named[t.noun]).map(t => sceneTagSVG(t, named[t.noun])).join('');
    gameArea.querySelectorAll('[data-thing]').forEach(g => g.classList.toggle('is-named', !!named[g.dataset.thing]));
    const c = sceneCount(s, named);
    document.getElementById('sc-done').textContent = c.done;
    document.getElementById('sc-ok').textContent = c.ok;
    document.getElementById('sc-miss').textContent = c.miss;
    document.getElementById('sc-bar').style.width = `${Math.round(100 * c.done / c.total)}%`;
    sceneHover(scenePlay.hover);
  }
  function sceneRefresh() { if (scenePlay && container.dataset.view === 'scena') sceneDrawNamed(); }
  function sceneHover(k) {
    if (!scenePlay) return;
    scenePlay.hover = k || null;
    gameArea.querySelectorAll('.sc-art .is-hover, .sc-tags .is-hover').forEach(g => g.classList.remove('is-hover'));
    if (!k) return;
    gameArea.querySelectorAll(`[data-thing="${scEsc(k)}"], [data-tag="${scEsc(k)}"]`).forEach(g => g.classList.add('is-hover'));
  }
  function sceneMarkSel() {
    gameArea.querySelectorAll('.sc-art .is-sel').forEach(g => g.classList.remove('is-sel'));
    if (scenePlay.sel) gameArea.querySelectorAll(`[data-thing="${scEsc(scenePlay.sel)}"]`).forEach(g => g.classList.add('is-sel'));
  }
  function sceneWire() {
    const svg = document.getElementById('sc-svg'), input = document.getElementById('sc-answer');
    svg.addEventListener('click', e => { const g = e.target.closest && e.target.closest('[data-thing]'); if (g) scenePick(g.dataset.thing); });
    svg.addEventListener('keydown', e => {
      const g = e.target.closest && e.target.closest('[data-thing]');
      if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); scenePick(g.dataset.thing, true); }
    });
    svg.addEventListener('pointerover', e => { const g = e.target.closest && e.target.closest('[data-thing]'); sceneHover(g ? g.dataset.thing : null); });
    svg.addEventListener('pointerleave', () => sceneHover(null));
    svg.addEventListener('focusin', e => { const g = e.target.closest && e.target.closest('[data-thing]'); if (g) sceneHover(g.dataset.thing); });
    svg.addEventListener('focusout', () => sceneHover(null));
    document.getElementById('sc-go').addEventListener('click', () => sceneSubmit());
    document.getElementById('sc-skip').addEventListener('click', () => sceneSkip());
    document.getElementById('sc-close').addEventListener('click', () => sceneClose(true));
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); sceneSubmit(); }
      else if (e.key === 'Escape') { e.preventDefault(); sceneClose(true); }
    });
    input.addEventListener('input', () => { if (scenePlay.phase === 'ask') sceneHint(''); });
    syncOwnKeyboard();   // a phone: Il Mazzo's own keyboard, as in a round
    gameArea.querySelectorAll('[data-sc-key]').forEach(b => {
      b.addEventListener('mousedown', e => e.preventDefault());   // the answer keeps the focus
      b.addEventListener('click', () => sceneType(b.dataset.scKey));
    });
    document.getElementById('sc-tags').addEventListener('click', () => {
      scenePlay.tags = !scenePlay.tags;
      document.getElementById('sc-tags').setAttribute('aria-pressed', String(scenePlay.tags));
      svg.classList.toggle('tags-off', !scenePlay.tags);
    });
    document.getElementById('sc-restart').addEventListener('click', () => sceneRestart());
    document.getElementById('sc-exit').addEventListener('click', () => sceneExit());
    scenePlay.onKey = e => { if (e.key === 'Escape' && scenePlay && scenePlay.sel && !e.defaultPrevented) sceneClose(true); };
    scenePlay.onResize = () => { if (scenePlay && scenePlay.sel) scenePlace(); };
    document.addEventListener('keydown', scenePlay.onKey);
    window.addEventListener('resize', scenePlay.onResize);
  }
  function sceneOwnKb(on) {   // a phone: Il Mazzo's own keyboard types into the answer, so the phone's never opens
    const a = document.getElementById('sc-answer');
    if (!a) return;
    if (on) { a.setAttribute('readonly', ''); a.setAttribute('inputmode', 'none'); a.setAttribute('tabindex', '-1'); if (document.activeElement === a) a.blur(); }
    else { a.removeAttribute('readonly'); a.removeAttribute('inputmode'); a.removeAttribute('tabindex'); }
  }
  function sceneDetach() {   // leaving a picture: its listeners go with it
    if (!scenePlay) return;
    document.removeEventListener('keydown', scenePlay.onKey);
    window.removeEventListener('resize', scenePlay.onResize);
    clearTimeout(scenePlay.toastTimer);
    scenePlay = null;
    delete container.dataset.scCard;
  }
  function sceneExit() {   // Esci: back to the page of pictures, or to the page Il percorso opened it from
    const fromPath = sceneFromPath;
    sceneDetach();
    if (fromPath) leaveScenes();
    showSetup();
    window.scrollTo(0, 0);
  }
  function sceneRestart() {
    const s = scenePlay.s, c = sceneCount(s, sceneNamed(s.id));
    if (c.done && typeof window.confirm === 'function' && !window.confirm(`Start ${s.title} afresh? The ${c.done} names go; your cards keep their reviews.`)) return;
    sceneSave(s.id, x => { x.r = Date.now(); x.n = {}; });
    scenePlay.missed.clear();
    sceneClose(false);
    sceneDrawNamed({});
    sceneToast(null);
  }
  function scenePick(k, fromKey) {
    const t = scenePlay.things.get(k);
    if (!t) return;
    const named = sceneNamed(scenePlay.s.id);
    if (named[k]) {   // named already: its name, again
      if (scenePlay.sel) sceneClose(false);
      sceneToast({ mark: named[k] === 2 ? '↻' : '✓', miss: named[k] === 2, it: sceneIt(t), en: t.en, extra: named[k] === 2 ? 'named after a miss' : 'named' });
      return;
    }
    scenePlay.sel = k;
    scenePlay.phase = 'ask';
    scenePlay.why = '';
    scenePlay.fromKey = !!fromKey;
    sceneToast(null);
    sceneShowCard();
  }
  function sceneShowCard() {
    const card = document.getElementById('sc-card'), input = document.getElementById('sc-answer'), t = scenePlay.things.get(scenePlay.sel);
    const retype = scenePlay.phase === 'retype';
    card.hidden = false;
    card.classList.toggle('is-retype', retype);
    container.dataset.scCard = '1';
    document.getElementById('sc-card-label').textContent = retype ? 'È…' : 'Che cos’è?';
    document.getElementById('sc-card-answer').hidden = !retype;
    document.getElementById('sc-card-it').textContent = retype ? sceneIt(t).replace(/'/g, '’') : '';
    document.getElementById('sc-card-en').textContent = retype ? `${t.en}${scenePlay.why ? ` · ${scenePlay.why}` : ''}` : '';
    input.value = '';
    input.placeholder = retype ? `Type ${sceneIt(t).replace(/'/g, '’')}` : 'il… la… lo… l’…';
    input.classList.toggle('retype', retype);
    sceneHint('');
    sceneMarkSel();
    scenePlace();
    if (!ownKb()) { try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); } }
  }
  // The card beside its thing (a wide screen), turned to whichever side has room; a sheet below the picture otherwise
  function scenePlace() {
    const card = document.getElementById('sc-card'), board = document.getElementById('sc-board'), play = document.getElementById('sc-play');
    if (!card || !board || !play || !scenePlay || !scenePlay.sel) return;
    const t = scenePlay.things.get(scenePlay.sel);
    if (!sceneFloats()) {   // a sheet at the foot (over Il Mazzo's keyboard on a phone): the thing kept in sight above it
      card.style.left = ''; card.style.top = ''; card.classList.remove('is-left');
      const kb = document.getElementById('mz-kb'), kbH = ownKb() && kb ? kb.offsetHeight : 0;
      card.style.bottom = kbH ? `${kbH}px` : '';
      const g = gameArea.querySelector(`[data-thing="${scEsc(t.noun)}"]`), r = g && g.getBoundingClientRect ? g.getBoundingClientRect() : null;
      const room = window.innerHeight - kbH - card.offsetHeight;
      if (r && r.height && room > 80 && (r.top < 8 || r.bottom > room - 8)) {
        try { window.scrollBy({ top: (r.top + r.bottom) / 2 - room / 2, behavior: 'smooth' }); } catch (e) { window.scrollBy(0, (r.top + r.bottom) / 2 - room / 2); }
      }
      return;
    }
    card.style.bottom = '';
    const b = board.getBoundingClientRect(), p = play.getBoundingClientRect();
    if (!b.width) return;   // not laid out (jsdom)
    const k = b.width / SCENE_W, x = b.left - p.left + t.at[0] * k, y = b.top - p.top + t.at[1] * k;
    const right = x + 26 + SCENE_CARD_W <= b.right - p.left - 8;
    const left = right ? x + 26 : Math.max(b.left - p.left + 8, x - 26 - SCENE_CARD_W);
    const h = card.offsetHeight || 240;
    const top = Math.max(b.top - p.top + 8, Math.min(b.bottom - p.top - h - 8, y - 46));
    card.style.left = `${Math.round(left)}px`;
    card.style.top = `${Math.round(top)}px`;
    card.classList.toggle('is-left', !right);
  }
  function sceneClose(refocus) {
    if (!scenePlay) return;
    const was = scenePlay.sel;
    scenePlay.sel = null;
    scenePlay.phase = 'ask';
    const card = document.getElementById('sc-card');
    if (card) card.hidden = true;
    delete container.dataset.scCard;
    sceneMarkSel();
    if (refocus && was && scenePlay.fromKey) {   // from the keyboard: back to the thing
      const g = gameArea.querySelector(`[data-thing="${scEsc(was)}"][tabindex]`);
      if (g) try { g.focus({ preventScroll: true }); } catch (e) { g.focus(); }
    }
  }
  function sceneHint(text) { const h = document.getElementById('sc-hint'); if (h) h.textContent = text; }
  function sceneType(ch) {   // the accent keys, and Il Mazzo's own keyboard on a phone
    const a = document.getElementById('sc-answer');
    if (!a || !scenePlay || !scenePlay.sel) return;
    a.value = ch === 'del' ? a.value.slice(0, -1) : a.value + ch;
    a.dispatchEvent(new Event('input', { bubbles: true }));
    if (!ownKb()) { try { a.focus({ preventScroll: true }); } catch (e) { a.focus(); } }
  }
  function sceneName(k, mark) {
    sceneSave(scenePlay.s.id, x => { x.n[k] = [mark, Date.now()]; });
    sceneDrawNamed();
  }
  function sceneSubmit() {
    if (!scenePlay || !scenePlay.sel) return;
    const a = document.getElementById('sc-answer'), raw = a.value, k = scenePlay.sel, t = scenePlay.things.get(k);
    if (!raw.trim()) return;   // an empty answer is never checked
    const res = sceneCheck(raw, t);
    if (scenePlay.phase === 'retype') {
      if (res.ok) {
        sceneName(k, 2);
        sceneClose(true);
        sceneToast({ mark: '↻', miss: true, it: sceneIt(t), en: t.en, extra: 'back in tomorrow’s Ripasso' });
      } else {
        a.value = '';
        sceneHint(`Type it as above: ${sceneIt(t).replace(/'/g, '’')}`);
      }
      return;
    }
    if (res.ok) {
      const after = scenePlay.missed.has(k);   // missed earlier, then the card was closed: still a miss
      if (!after) sceneReview(k, true);
      sceneName(k, after ? 2 : 1);
      sceneClose(true);
      sceneToast({ mark: after ? '↻' : '✓', miss: after, it: sceneIt(t), en: t.en,
        extra: res.kind === 'alt' ? `yes, and here it’s ${sceneIt(t).replace(/'/g, '’')}` : after ? 'back in tomorrow’s Ripasso' : 'a review for its card' });
      return;
    }
    if (res.reason === 'missing') { sceneHint('+ articolo: il, lo, la or l’?'); return; }
    sceneMiss(k, res.reason === 'article' ? 'mind the article' : '');
  }
  function sceneSkip() { if (scenePlay && scenePlay.sel && scenePlay.phase === 'ask') sceneMiss(scenePlay.sel, ''); }
  function sceneMiss(k, why) {   // a wrong answer or Salta: a wrong review (once a visit), and the word to type
    if (!scenePlay.missed.has(k)) { sceneReview(k, false); scenePlay.missed.add(k); }
    scenePlay.phase = 'retype';
    scenePlay.why = why;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') { try { navigator.vibrate(35); } catch (e) { /* not allowed */ } }
    sceneShowCard();
  }
  function sceneToast(x) {
    const el = document.getElementById('sc-toast');
    if (!el || !scenePlay) return;
    clearTimeout(scenePlay.toastTimer);
    if (!x) { el.hidden = true; return; }
    el.innerHTML = `<span class="sc-toast-mark${x.miss ? ' is-miss' : ''}" aria-hidden="true">${x.mark}</span><span class="sc-toast-it" lang="it">${escapeHTML(x.it.replace(/'/g, '’'))}</span><span class="sc-toast-en">${escapeHTML(x.en)}</span><span class="sc-toast-extra">${escapeHTML(x.extra)}</span>`;
    el.hidden = false;
    scenePlay.toastTimer = setTimeout(() => { if (el.isConnected) el.hidden = true; }, 5000);
  }
  // A redraw that isn't yours — progress arriving from another device — waits while the section bar or Da fare is
  // open (it would close them under your mouse), and happens as soon as they close, keeping the pill's focus.
  let setupDraws = 0, setupRedrawWaiting = false;
  function setupMenuOpen() { const todo = document.getElementById('todo'); return sectionBarOpen() || !!(todo && !todo.hidden); }
  function redrawSetup() {
    if (container.dataset.view !== 'setup') return;
    if (setupMenuOpen()) { setupRedrawWaiting = true; return; }
    const pillFocused = !!(document.activeElement && document.activeElement.id === 'section-pill');
    applySubject(subject);
    showSetup();
    const pill = document.getElementById('section-pill');
    if (pillFocused && pill) pill.focus();
  }
  function redrawSetupLater() {   // once a menu closes: unless the page has been drawn again meanwhile (a section chosen)
    if (!setupRedrawWaiting) return;
    const at = setupDraws;
    setTimeout(() => {
      if (setupDraws !== at) { setupRedrawWaiting = false; return; }
      if (setupRedrawWaiting && !setupMenuOpen()) { setupRedrawWaiting = false; redrawSetup(); }
    }, 0);
  }

  // ===== The address (Dec 2026, Nassim: a link to something specific, and the browser's Back button) =====
  // The hash says where you are, so a link opens there and Back goes back:
  //   #/sostantivi                 a section's page          #/sostantivi/in-citta    with that topic open on the map
  //   #/racconti/lista             Racconti, a story open    #/racconti/lista/leggi · /scrivi   reading it, writing it back
  //   #/sostantivi/in-citta/regole Le regole over the page   #/italiano/week          Il mio italiano, at one tile's view
  //   #/sostantivi/giro · /a-spasso   a round, A spasso: on top of the page they started from
  // A hash, not a path: GitHub Pages serves static files (a path like /il-mazzo/sostantivi would be a 404). The app's state is the
  // truth: syncRoute() writes it into the address after each change (showSetup, startGame, showComplete, startPassive,
  // the reader, Le regole, Il mio italiano, a topic or story chosen); applyRoute() puts the app where an address says,
  // through the app's own functions (Back, Forward, a link, a hash typed in). Opening a page over another, or going to
  // another section, is a step in the history; choosing a topic, a story, a tab or the reader's language only rewrites
  // the address. Closing a page goes back the step that opened it (history.back()), so Back never walks you in circles.
  // A round or A spasso can't be rebuilt from an address: opened from a link, Forward or a reload, you get the page
  // under it. Tests: tests/routing.test.js.
  const ROUTE_SLUG = { nouns: 'sostantivi', adjectives: 'aggettivi', presente: 'presente', participi: 'participi', avverbi: 'avverbi', numeri: 'numeri',
    possessives: 'possessivi', determinanti: 'questo-e-quello', determiners: 'mio-questo-alcuni', pronouns: 'pronomi', expressions: 'espressioni', prepositions: 'preposizioni', mipiace: 'al-contrario', sidice: 'si-dice-cosi', phrases: 'frasi', racconti: 'racconti' };
  const ROUTE_SECTION = Object.fromEntries(Object.entries(ROUTE_SLUG).map(([s, slug]) => [slug, s]));
  const ROUTE_PAGES = ['giro', 'a-spasso', 'regole', 'leggi', 'scrivi'];   // never a topic's key or a story's id (the routing suite checks)
  let routeReady = false, routeQuiet = 0, routeSeen = null, routeBack = null, routeBackTimer = null;
  const routeKind = r => !r ? 'none' : r.page === 'leggi' || r.page === 'scrivi' ? 'read' : r.page === 'scene' && r.view ? 'scena' : r.page || 'setup';
  function routeHash(r) {
    if (r.page === 'italiano') return `#/italiano${r.view ? `/${r.view}` : ''}`;
    if (r.page === 'percorso') return `#/percorso${r.view ? `/${r.view}${r.lesson ? '/lezione' : ''}` : ''}`;
    if (r.page === 'scene') return `#/scene${r.view ? `/${encodeURIComponent(r.view)}` : ''}`;
    return '#/' + [ROUTE_SLUG[r.s] || r.s, r.item, r.page].filter(Boolean).map(encodeURIComponent).join('/');
  }
  function parseRoute(hash) {   // null: no address, or one that names nothing here
    const parts = String(hash || '').replace(/^#\/?/, '').split('/').filter(Boolean).map(p => { try { return decodeURIComponent(p); } catch (e) { return p; } });
    if (!parts.length) return null;
    if (parts[0] === 'italiano') return { page: 'italiano', view: IT_VIEW_HTML[parts[1]] ? parts[1] : null };
    if (parts[0] === 'scene') return { page: 'scene', view: sceneById(parts[1]) ? parts[1] : null };
    if (parts[0] === 'percorso') { const view = PC_STAGES.some(s => s.key === parts[1]) ? parts[1] : null; return { page: 'percorso', view, lesson: !!(view && PC_LESSONS[view] && parts[2] === 'lezione') }; }
    let s = ROUTE_SECTION[parts[0].toLowerCase()] || (SUBJECTS[parts[0]] ? parts[0] : null);
    if (!s) return null;
    if (RETIRED[s]) s = RETIRED[s];
    const cfg = SUBJECTS[s];
    let at = 1, item = null, page = null;
    if (parts[at] && !ROUTE_PAGES.includes(parts[at])) item = parts[at++];
    if (ROUTE_PAGES.includes(parts[at])) page = parts[at];
    const reading = page === 'leggi' || page === 'scrivi';
    if (item && !(cfg.racconti ? raccontoById(item) : cfg.map && cfg.themes.some(t => t.key === item))) item = null;   // only what this section has
    if (reading && !(cfg.racconti && item && (page === 'leggi' || raccontoById(item).english))) page = null;
    return { s, item, page };
  }
  function routeOfState() {   // where the app is now, as an address
    if (document.getElementById('italiano-panel')) { const v = document.getElementById('it-view'); return { page: 'italiano', view: (v && v.dataset.view) || null }; }
    const view = container.dataset.view;
    if (view === 'setup' && percorsoLesson) return { page: 'percorso', view: percorsoLesson, lesson: true };   // a lesson in the section's place
    if (view === 'setup' && pcSheet) return { page: 'percorso', view: percorsoView };   // the deck's sheet, over the page
    if (sceneOn && (view === 'setup' || (view === 'scena' && scenePlay))) return { page: 'scene', view: view === 'scena' ? scenePlay.s.id : null };
    if (view === 'racconto' && raccontoState) return { s: 'racconti', item: raccontoState.s.id, page: raccontoState.mode === 'en' ? 'scrivi' : 'leggi' };
    const s = (reviewMode && reviewReturn) || subject, cfg = SUBJECTS[s];
    if (!cfg) return null;
    const item = cfg.racconti ? raccontiOpen || null : cfg.map ? mapOpen : null;
    const rules = document.getElementById('chart-overlay');
    const page = view === 'game' || view === 'complete' ? 'giro' : view === 'passive' ? 'a-spasso'
      : view === 'setup' && rules && !rules.hidden && rules.classList.contains('from-setup') ? 'regole' : null;
    return { s, item, page };
  }
  function routeWrite(how, hash, parent) {
    try { history[how === 'push' ? 'pushState' : 'replaceState'](parent ? { mazzoParent: parent } : null, '', hash); }
    catch (e) { /* not allowed here (a sandboxed frame): the address just stays as it was */ }
    routeSeen = location.hash;
  }
  function routeBackWait() {   // if our step back never arrives, the address is written instead; armed again after slow work (a round
    clearTimeout(routeBackTimer);   // started as a page closes), so the step, queued meanwhile, isn't taken for the browser's Back
    if (routeBack !== null) routeBackTimer = setTimeout(() => { if (routeBack === null) return; routeBack = null; const r = routeOfState(); if (r) routeWrite('replace', routeHash(r)); }, 1000);
  }
  function syncRoute() {
    if (!routeReady || routeQuiet || routeBack !== null) return;   // a step back on its way: its popstate syncs
    const want = routeOfState();
    if (!want) return;
    const to = routeHash(want), from = location.hash;
    if (to === from) return;
    const was = parseRoute(from), kw = routeKind(want), kc = routeKind(was);
    const parentHash = (history.state && history.state.mazzoParent) || null, parent = parseRoute(parentHash);
    if (kw !== kc && parent && routeKind(parent) === kw && parent.s === want.s) {   // closing a page: back to the one that opened it
      routeBack = parentHash;
      routeBackWait();
      try { history.back(); } catch (e) { routeBack = null; routeWrite('replace', to); }
      return;
    }
    if (kw !== kc && kw !== 'setup') routeWrite('push', to, from);   // a page over this one: a round, the reader, Le regole…
    else if (kw === 'setup' && kc === 'setup' && want.s !== was.s) routeWrite('push', to);   // another section
    else routeWrite('replace', to, kw === kc && kw !== 'setup' ? parentHash : null);   // a topic, a story, a tab; a round's end
  }
  function applyRoute(r) {   // Back, Forward, a link or a typed hash: the app goes there, by its own ways in
    const view = container.dataset.view;
    routeQuiet++;
    try {
      if (r.page === 'giro' && (view === 'game' || view === 'complete')) return;   // still in it
      if (r.page === 'a-spasso' && view === 'passive') return;
      if (r.page === 'scene' && r.view && view === 'scena' && scenePlay && scenePlay.s.id === r.view) return;   // on that picture already
      if (r.page !== 'italiano') closeItaliano();
      const hadLesson = !!percorsoLesson, leavePath = r.page !== 'percorso' && (hadLesson || pcSheet), leaveScene = r.page !== 'scene' && sceneOn;
      if (leavePath) leavePercorso();
      if (leaveScene) leaveScenes();
      const reading = routeKind(r) === 'read';
      if (reading && view === 'racconto' && raccontoState && raccontoState.s.id === r.item) { raccontoSetMode(r.page === 'scrivi' ? 'en' : 'it'); return; }
      if (r.page !== 'regole') closeChart({ keepPin: true });   // Le regole, from the page (a round's chart goes with the round)
      if (view !== 'setup') { closeFocusModal(); showSetup(); }   // out of a round, A spasso or the reader, as Esci does (a mixed round's own section comes back)
      const s = r.s || subject;
      let draw = false;
      if (s !== subject) { applySubject(s); draw = true; }
      const cfg = SUBJECTS[subject];
      if (cfg.racconti) { if ((r.item || null) !== (raccontiOpen || null)) { raccontiOpen = r.item || null; draw = true; } }
      else if (cfg.map && (r.item || null) !== mapOpen) { mapOpen = r.item || null; draw = true; }
      if (draw || (leavePath && hadLesson) || leaveScene) showSetup();
      else if (leavePath) renderPathDeck();   // only the sheet was open
      if (reading) openRacconto(r.item, r.page === 'leggi' ? raccontoPlace(r.item) : 0, null, r.page === 'scrivi' ? 'en' : 'it');
      else if (r.page === 'regole') { const ov = document.getElementById('chart-overlay'); if (!ov || ov.hidden) openRules(); }
      else if (r.page === 'scene' && !document.getElementById('signin-gate')) {   // never over the landing page
        if (!sceneOn) { leavePercorso(); sceneOn = true; showSetup(); }
        if (r.view && container.dataset.view !== 'scena') openScene(r.view);
      }
      else if (r.page === 'percorso' && !document.getElementById('signin-gate')) {   // never over the landing page
        const locked = !!r.view && pcLocked(r.view);   // a link to a stage still locked: the deck, where you are
        percorsoView = locked ? null : r.view || null;
        if (r.lesson && !locked) {
          if (percorsoLesson !== r.view) { percorsoLesson = r.view; pcLessonSeen[r.view] = true; pcSheet = false; pcWords = false; showSetup(); }
        } else {
          percorsoLesson = null;
          if (pcWide()) { if (pcRoom()) pcTucked = false; else pcDrawer = true; pcSheet = false; } else pcSheet = true;   // the deck in view: beside the page, over it, or its sheet
          if (hadLesson) showSetup(); else renderPathDeck();
        }
      }
      else if (r.page === 'italiano' && !document.getElementById('signin-gate')) {   // never over the landing page
        const v = document.getElementById('it-view');
        if (!v) openItaliano(r.view || IT_VIEWS[0][0]);
        else if (r.view && v.dataset.view !== r.view) showItalianoView(r.view);
      }
    } finally {
      routeQuiet--;
    }
  }
  function routeOnPop() {
    if (!routeReady || location.hash === routeSeen) return;   // seen already (a popstate and its hashchange)
    routeSeen = location.hash;
    if (routeBack !== null) {   // our own step back (a page closed): the app is already where it should be
      routeBack = null;
      clearTimeout(routeBackTimer);
      syncRoute();
      return;
    }
    const r = parseRoute(location.hash);
    if (r) { applyRoute(r); syncRoute(); return; }   // then the address as the app took it (a round can't be rebuilt: its page instead)
    const now = routeOfState();   // an address that names nothing here: you stay where you are, and the address says so
    if (now) routeWrite('replace', routeHash(now), history.state && history.state.mazzoParent);
  }
  // At start-up, after the hand is loaded: the page the address asks for (or the last section's), in place of showSetup().
  // A link straight to a page over another (the reader, Le regole, Il mio italiano) gets the page under it as the step
  // before, so Back stays in the app.
  function routeStart(r) {
    routeQuiet++;
    try {
      if (r && r.s) { const cfg = SUBJECTS[r.s]; if (cfg.racconti) raccontiOpen = r.item || null; else if (cfg.map) mapOpen = r.item || null; }
      if (r && r.page === 'scene') sceneOn = true;   // a picture's link: the page of pictures under it, as the step back
      showSetup();
    } finally { routeQuiet--; }
    routeReady = true;
    if (r && routeKind(r) !== 'setup' && r.page !== 'giro' && r.page !== 'a-spasso') {
      const known = history.state && history.state.mazzoParent;   // a reload: its step back is still there
      if (!known) routeWrite('replace', routeHash(routeOfState()));
      routeQuiet++;
      try { applyRoute(r); } finally { routeQuiet--; }
      const now = routeOfState(), hash = now && routeHash(now);
      if (hash) { if (known) routeWrite('replace', hash, known); else if (hash !== routeSeen) routeWrite('push', hash, routeSeen); }
      return;
    }
    const now = routeOfState();
    if (now) routeWrite('replace', routeHash(now));
  }
  window.addEventListener('popstate', routeOnPop);
  window.addEventListener('hashchange', routeOnPop);   // where a typed hash brings no popstate
  // The section's heading (Dec 2026, Nassim chose D2 of the canvas "Il Mazzo — a quieter section heading",
  // Pke29ZFqrf31c5aUGgAaBA): in the setup view the header is the map's column heads — the name (and Le regole, a book
  // beside it), under it the Practise switch as words (or a short description where there's no switch), the key's
  // four samples on a line of their own under those (the rest behind its ⓘ). No "La mappa ·" line, no "Il Mazzo ·".
  // No "known" over the % either (Dec 19 2026, Nassim: it's plain what the % is).
  function renderSectionHead(cfg, modeOptions, currentMode) {
    const sub = document.getElementById('head-sub'), key = document.getElementById('head-key');
    if (!sub) return;
    // the Practise switch under the name; a section without one has nothing there (Dec 2026, Nassim: the short
    // descriptions added nothing), so its name and the book sit on one line
    sub.innerHTML = modeOptions
      ? `<div class="head-switch" id="mode-toggle" role="group" aria-label="Practise">${modeOptions.map(([k, label]) => `<button type="button" class="mode-option${currentMode === k ? ' active' : ''}" data-mode="${k}" aria-pressed="${currentMode === k}"${glossAttr(label)}>${label}</button>`).join('')}</div>${cfg.headNote ? `<p class="head-note">${cfg.headNote}</p>` : ''}`
      : '';
    sub.hidden = !modeOptions;
    const keyed = !!cfg.map;
    key.innerHTML = keyed ? headKeyHTML(subject) : '';
    key.hidden = !keyed;
  }
  function headKeyHTML(s) {
    return `<span class="hk-samples">`
      + `<span class="hk"><i class="mk-cell mk-known" style="--c: ${mapColor(0)}"></i>known</span>`
      + `<span class="hk"><i class="mk-cell mk-new"></i>not tried</span>`
      + `<span class="hk"><i class="mk-cell mk-in" style="--c: ${mapColor(0.25)}"></i>in deck</span>`
      + `<span class="hk">few <span class="hk-bar" style="background: linear-gradient(90deg, ${mapColor(0)}, ${mapColor(0.25)}, ${mapColor(0.5)})"></span> many mistakes</span>`
      + `</span><details class="head-more"><summary title="The whole key, and how it's scored" aria-label="The whole key, and how it's scored">`
      + `<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg><span class="hk-word">key</span></summary>`
      + `<div class="head-more-panel">${mapFullKeyHTML(s)}</div></details>`;
  }
  function showSetup() {
    if (lastDeckLive()) saveLastDeck();   // leaving a round: L'ultimo mazzo, an answered card counted as done
    setupDraws++;
    closeRoundMenu();
    hideLockPop();
    hideSpassoPop();
    unflip();   // a round left on a card that came Italian → English: the round's own direction back
    flipsOff = false;
    if (scrollObserver) { scrollObserver.disconnect(); scrollWatched = null; }
    delete container.dataset.round;
    hideConjPop();
    if (passive) { passiveStopTimers(); spassoStop(); passive = null; passiveWake(false); }
    raccontoStopSpeaking();
    raccontoDetach();
    stopListening();
    closeChart({ keepPin: true });   // out of the way; a pinned one comes back in the next round
    if (reviewMode) {
      reviewMode = false;
      const back = reviewReturn;
      if (subjectState[back] && subjectState[back].direction) direction = subjectState[back].direction;   // the hand's direction, not the round's
      subject = null;   // don't save review state into a section
      applySubject(back);
    }
    if (pcBack && container.dataset.view !== 'setup') { const b = pcBack; pcBack = null; pcRestore(b); }   // a round from Il percorso: the page it was started from
    if (RETIRED[subject]) applySubject(RETIRED[subject]);   // a section no longer in the menus: its successor's page
    const wasAway = container.dataset.page === 'percorso' || container.dataset.view === 'scena';   // a lesson, or a picture
    container.dataset.view = 'setup'; syncPinnedChart();
    sceneDetach();   // a picture left (Esci, the Back button, the menu)
    if (percorsoLesson && !PC_LESSONS[percorsoLesson]) percorsoLesson = null;
    if (percorsoLesson) container.dataset.page = 'percorso'; else if (sceneOn) container.dataset.page = 'scene'; else delete container.dataset.page;   // a lesson or Le scene, in the section's place
    if (wasAway && !percorsoLesson && !sceneOn) document.title = `Il Mazzo · ${SUBJECTS[subject].title}`;   // a lesson or a picture closed: the page's own title back (Le scene's page sets its own)
    sessionPool = null;    // returning to setup resets the session layers
    sessionMaxDeck = null;
    sessionIsReview = false;
    detour = null;
    missedFixed = new Set();
    const cfg = SUBJECTS[subject];
    const isVerbs = isVerbSubject();
    document.getElementById('rules-btn').hidden = !chartKey();   // Le regole, by the title: sections with a chart
    const modeOptions = isVerbs ? [['infinitives', 'Infinitives only'], ['conjugations', 'Conjugations']]
      : cfg.participi ? [['participio', 'Participio'], ['coniugazioni', 'Coniugazioni']]
      : isAdjSubject() ? [['dictionary', 'Dictionary form'], ['forms', 'All forms']]
      : cfg.numeri ? [['en-it', 'In lettere'], ['it-en', 'In cifre'], ['listen', 'A orecchio']]
      : cfg.pronomi ? Object.entries(PRON_SHORT)
      : cfg.numberSwitch ? [['both', 'Singular and plural'], ['sg', 'Singular']] : null;
    if (cfg.numberSwitch && !activeNumbers().includes('sg')) saveNumbers(['sg', 'pl']);   // the old toggle's plural-only: both, now
    const currentMode = isVerbs ? verbMode : cfg.participi ? ppMode : cfg.numeri || cfg.pronomi ? direction : cfg.numberSwitch ? (activeNumbers().includes('pl') ? 'both' : 'sg') : adjMode;
    renderSectionHead(cfg, modeOptions, currentMode);   // the heading as the map's column heads (Dec 2026, D2)
    const fam = familyOf(subject) || FAMILIES[0];
    document.getElementById('setup-top').innerHTML = `
      <div class="setup-top-inner">
        <header class="masthead">
          <div class="mast-brand"><div class="mast-title">Il Mazzo</div><div class="mast-sub">italiano, una carta alla volta</div></div>
          <div class="mast-tools">
            <nav class="sections" aria-label="Sections">
              <button type="button" class="section-pill" id="section-pill" aria-haspopup="true" aria-expanded="false" aria-controls="section-bar" aria-label="Section: ${sceneOn ? 'Scenes' : navLabel(subject)} — open the sections"><span class="pill-dot" aria-hidden="true"></span><span class="pill-name">${sceneOn ? 'Scenes' : navLabel(subject)}</span><svg class="family-chev" aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></button>
              <div class="section-bar" id="section-bar" hidden>
                <div class="family-row" id="subject-toggle" role="group" aria-label="Families">${FAMILIES.map(f => familyMenuHTML(f, sceneOn ? sceneFamily() : fam)).join('')}</div>
                <button type="button" class="bar-close" id="section-bar-close" aria-label="Close the sections"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
              </div>
            </nav>
            <div class="bell-wrap">
              <button type="button" class="bell" id="bell" aria-haspopup="dialog" aria-expanded="false" aria-controls="todo" aria-label="Da fare" data-gloss="da fare"><svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg><span class="bell-count" id="bell-count" hidden></span></button>
              <div class="todo" id="todo" role="dialog" aria-label="Da fare" hidden>
                <div class="todo-head"><span class="todo-title" data-gloss="da fare">Da fare</span><button type="button" class="todo-close" id="todo-close" aria-label="Close"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
                <div class="todo-items" id="todo-items"></div>
              </div>
            </div>
          </div>
        </header>
        <div class="it-strip" id="italiano-strip" role="region" aria-label="Il mio italiano"></div>
        <section class="table" id="table" aria-label="La mia mano — my hand">
          <div class="table-panel" id="table-hand">
            <section class="hand" id="hand" aria-label="La mia mano — my hand">
              <div class="hand-fan" id="hand-fan"></div>
              <div class="hand-side">
                <div class="deck-readout hand-count"><h2 class="hand-title" data-gloss="la mia mano">La mia mano</h2><strong class="hand-big" id="selected-count">0</strong> <span class="hand-unit"><span id="hand-words">${cfg.itemWords || 'words'}</span><span class="hand-cards"> · <strong id="card-count">0</strong> <span id="card-unit">cards</span><span id="readout-scope"></span></span></span> <button type="button" class="ghost deck-clear" data-deck-clear>clear</button><span class="count-room" id="count-room" aria-hidden="true"><strong class="hand-big" data-room=""></strong><span class="hand-unit" data-room=""><span class="hand-cards" data-room=""></span></span></span></div>
                <div class="setup-options">
                  <div class="opt"><span class="opt-label">Direction</span><div class="mode-toggle" id="direction-toggle">
                    <button type="button" class="mode-option${direction === 'en-it' ? ' active' : ''}" data-direction="en-it">EN → IT</button>
                    <button type="button" class="mode-option${direction === 'it-en' ? ' active' : ''}" data-direction="it-en">${bothWays(subject) ? LOCK_INNER('IT → EN') : 'IT → EN'}</button>
                  </div><button type="button" class="dir-chip" id="dir-chip" aria-haspopup="true" aria-expanded="false" aria-controls="direction-toggle"></button></div>
                </div>
                <button type="button" class="submit start-btn" id="start-btn">▶ Start</button>
                <button type="button" class="spasso-btn" id="spasso-btn" aria-label="A spasso" data-gloss="a spasso" aria-haspopup="dialog" aria-expanded="false" title="A spasso — out and about: choose up to ${PASSIVE_MAX} of your cards, each read the Italian then the English, ${passivePrefs.reps} times over, on a loop — nothing to type">${SPASSO_ICO}</button>
                <p class="passive-msg passive-msg-setup" id="passive-msg" aria-live="polite"></p>
              </div>
            </section>
          </div>
        </section>
      </div>
    `;
    renderItalianoStrip();   // Il mio italiano, just under the masthead (Dec 2026)
    if (direction === 'listen' && !cfg.racconti && !cfg.numeri) {   // the old typed Listen has left the setup: back to EN → IT
      direction = 'en-it';
      Object.values(subjectState).forEach(st => { if (st.direction === 'listen') st.direction = 'en-it'; });
      stats = loadStats();
    }
    syncOnSetup();
    renderPathDeck();   // Il percorso, down the side of every page (Dec 2026)
    if (percorsoLesson) {   // a stage's lesson, where the section's page would be
      wireSubjectToggle();
      wireTable();
      renderRipasso();
      renderPathLesson();
      syncRoute();
      return;
    }
    if (sceneOn) {   // Le scene (Dec 2026): the page of pictures, the same way
      wireSubjectToggle();
      wireTable();
      renderRipasso();
      renderSceneHome();
      syncRoute();
      return;
    }
    if (cfg.racconti) {
      wireSubjectToggle();
      wireTable();
      renderRipasso();
      renderRaccontiHome();
      syncRoute();
      return;
    }
    const mapM = cfg.map ? nounMapParts() : null, mapHTML = mapM ? mapM.html : '';
    gameArea.innerHTML = `
      <div class="section-tools">
      ${isVerbs || cfg.participi ? `<div class="person-picker head-persons" id="person-picker" role="group" aria-label="What to practise of each verb"${(isVerbs ? verbMode === 'conjugations' : ppMode === 'coniugazioni') ? '' : ' hidden'}>
        ${isVerbs ? `<button type="button" class="inf-word" id="inf-first" data-gloss="infinito" aria-pressed="${infinitiveFirst()}" title="Prima l'infinito: each verb's infinitive first (not scored), then kept above its forms">infinito</button>` : ''}
        ${personOrder.map(p => `<button type="button" class="person-chip" data-person="${p}">${personLabel[p]}</button>`).join('')}
        <span class="head-vr" aria-hidden="true"></span>
        <span class="person-quick">${Object.entries({ sing: 'singular', plur: 'plural' }).map(([k, l]) => `<button type="button" class="ghost" data-set="${k}">${l}</button>`).join('')}</span>
        <span class="person-hint" id="person-hint" aria-live="polite"></span>
      </div>` : ''}
      </div>
      <div class="setup-body">
      <div class="setup-main">

      <div class="theme-row" id="theme-row"${cfg.map ? ' hidden' : ''}>
        <div class="theme-eyebrow">↳ Pick by theme</div>
        <div class="theme-chips${cfg.themeGroups ? ' grouped' : ''}" id="theme-chips">
          ${cfg.themeGroups ? cfg.themeGroups.map(([g, label, en]) => `
            <div class="theme-group">
              <button type="button" class="theme-group-btn" data-group="${g}" title="${en}">${label}</button>
              <div class="theme-group-chips">${THEMES.filter(t => t.group === g).map(themeChipHTML).join('')}</div>
            </div>`).join('') : THEMES.map(themeChipHTML).join('')}
        </div>
      </div>

      ${cfg.map ? `<section class="noun-map" id="noun-map" aria-label="La mappa: your ${cfg.itemWords} by topic">${mapHTML}</section>
      <details class="grid-fold" id="grid-fold" hidden><summary>Every ${cfg.itemWord}, one by one <span>(${gridItems().length})</span></summary>` : ''}

      <div class="noun-grid-head">
        <div class="theme-eyebrow">↳ Or pick individual ${cfg.itemWords} — tap, or click and drag${cfg.chipOrder === 'frequency' ? ' · most common first' : ''}</div>
        ${shadeKeyHTML()}
      </div>
      <div class="verb-grid" id="verb-grid"${cfg.map ? ' data-lazy="1"' : ''}>${cfg.map ? '' : gridChipsHTML()}</div>${cfg.map ? '</details>' : ''}
      </div>
      </div>
      <footer class="setup-foot" aria-label="Your progress and the voice" hidden>
        <div class="setup-meta" id="setup-meta"></div>
        <div class="audio-row" id="audio-row"></div>
      </footer>
    `;

    wireSubjectToggle();

    if (isVerbs || cfg.participi) wirePersonPicker();

    // ===== Verbs: practice mode and direction (as in the verb game's setup) =====
    if (modeOptions) {
      const modeBtns = () => document.querySelectorAll('#mode-toggle .mode-option');
      const markMode = m => modeBtns().forEach(b => { b.classList.toggle('active', b.dataset.mode === m); b.setAttribute('aria-pressed', String(b.dataset.mode === m)); });
      modeBtns().forEach(btn => {
        btn.addEventListener('click', () => {
          if (cfg.numeri || cfg.pronomi) { numeriSetMode(btn.dataset.mode); return; }
          if (cfg.numberSwitch) {   // Possessivi: one card a phrase, or each with its plural straight after
            saveNumbers(btn.dataset.mode === 'both' ? ['sg', 'pl'] : ['sg']);
            markMode(btn.dataset.mode);
            updateReadout();
            return;
          }
          if (isVerbs) verbMode = btn.dataset.mode; else if (cfg.participi) ppMode = btn.dataset.mode; else adjMode = btn.dataset.mode;
          markMode(btn.dataset.mode);
          const picker = document.getElementById('person-picker');
          if (picker) picker.hidden = cfg.participi ? ppMode !== 'coniugazioni' : verbMode !== 'conjugations';
          updateReadout();
        });
      });
    }

    // ===== Theme picker — clicking a theme fills or clears all its nouns =====
    document.getElementById('theme-chips').addEventListener('click', (e) => {
      const group = e.target.closest('.theme-group-btn');
      if (group) {   // a group heading: all of its themes, in or out together
        const ths = THEMES.filter(t => t.group === group.dataset.group), done = th => topicInHand(th) && topicComplete(th);
        if (ths.every(done)) topicsOut(ths.map(th => th.key)); else topicsIn(ths.filter(th => !done(th)).map(th => th.key));
        syncChipsToDeck();
        updateReadout();
        return;
      }
      const btn = e.target.closest('.theme-chip');
      if (!btn) return;
      const theme = THEMES.find(t => t.key === btn.dataset.theme);
      if (!theme) return;
      if (topicInHand(theme) && topicComplete(theme)) topicsOut([theme.key]);   // in your deck → out (its shared words stay with the topics that have them)
      else topicsIn([theme.key]);                                               // not, or only partly → in, whole
      // Sync noun chip visuals
      gameArea.querySelectorAll('.verb-chip').forEach(c => {
        if (selectedNouns.has(c.dataset.noun)) c.classList.remove('unselected');
        else c.classList.add('unselected');
      });
      updateReadout();
    });

    // ===== Chip selection: click to toggle, click-and-drag to paint =====
    // Strategy: mousedown sets a "paint mode" based on the starting chip's
    // current state (selected → drag deselects, unselected → drag selects),
    // then mouseover on neighbouring chips applies that mode. Single clicks
    // still toggle because mousedown alone is enough to flip the start chip.
    const grid = document.getElementById('verb-grid');

    function setChipState(chipEl, selected) {
      const n = chipEl.dataset.noun;
      if (selected) {
        selectedNouns.add(n);
        chipEl.classList.remove('unselected');
      } else {
        selectedNouns.delete(n);
        chipEl.classList.add('unselected');
      }
    }

    if (cfg.conjPopout) wireConjPop(grid);
    document.getElementById('grid-fold')?.addEventListener('toggle', e => { if (e.target.open) fillGrid(); });

    grid.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return; // ignore right/middle clicks
      if (Date.now() - conjPopTouchAt < 800) return;   // the release of a long press that opened the forms
      const chip = e.target.closest('.verb-chip');
      if (!chip) return;
      e.preventDefault(); // suppress text-selection caret during drag
      const wasSelected = !chip.classList.contains('unselected');
      dragMode = !wasSelected;
      setChipState(chip, dragMode);
      updateReadout();
    });

    grid.addEventListener('mouseover', (e) => {
      if (dragMode === null) return;
      const chip = e.target.closest('.verb-chip');
      if (!chip) return;
      const isSelected = !chip.classList.contains('unselected');
      if (isSelected !== dragMode) {
        setChipState(chip, dragMode);
        updateReadout();
      }
    });

    // Keyboard accessibility: Enter/Space on a focused chip toggles it
    grid.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const chip = e.target.closest('.verb-chip');
      if (!chip) return;
      e.preventDefault();
      const wasSelected = !chip.classList.contains('unselected');
      setChipState(chip, !wasSelected);
      updateReadout();
    });

    if (mapM) mapDrawn = { box: document.getElementById('noun-map'), html: mapM.html, frame: mapM.frame, parts: new Map(mapM.parts) };   // a redraw puts in only what changes
    wireNounMap(applyPick);   // La mappa's buttons pick the same way as the ones above the grid
    document.getElementById('select-all')?.addEventListener('click', () => {
      nounData.forEach(n => selectedNouns.add(n.noun));
      deckTopics = null;   // every topic, then
      gameArea.querySelectorAll('.verb-chip').forEach(c => c.classList.remove('unselected'));
      updateReadout();
    });

    document.getElementById('clear-all')?.addEventListener('click', () => {
      selectedNouns.clear();
      deckTopics = [];
      gameArea.querySelectorAll('.verb-chip').forEach(c => c.classList.add('unselected'));
      updateReadout();
    });

    document.getElementById('random-20')?.addEventListener('click', () => randomPick(20));
    document.getElementById('random-50')?.addEventListener('click', () => randomPick(50));
    document.getElementById('weakest-10')?.addEventListener('click', () => weakestPick(10));
    document.getElementById('weakest-20')?.addEventListener('click', () => weakestPick(20));

    function randomPick(count) {
      const picks = shuffle(nounData).slice(0, Math.min(count, nounData.length)).map(n => n.noun);
      applyPick(picks);
    }

    function weakestPick(count) {
      const picks = weakestNouns(Math.min(count, nounData.length));
      applyPick(picks);
    }

    function applyPick(nounKeys) {   // a whole new set of words; whole topics among them count as added
      deckTopics = null;
      selectedNouns.clear();
      nounKeys.forEach(k => selectedNouns.add(k));
      gameArea.querySelectorAll('.verb-chip').forEach(c => {
        if (selectedNouns.has(c.dataset.noun)) c.classList.remove('unselected');
        else c.classList.add('unselected');
      });
      updateReadout();
    }

    const capEl = document.getElementById('deck-cap');   // gone from the page (Nov 2026): the round's own slider sizes a deck now
    if (capEl) { capEl.value = capValue; capEl.addEventListener('input', () => { capValue = capEl.value; updateReadout(); }); }
    const capModeEl = document.getElementById('deck-cap-mode');
    if (capModeEl) { capModeEl.value = capMode; capModeEl.addEventListener('change', () => { capMode = capModeEl.value; updateReadout(); }); }

    // Hand-pick button opens the module-scope focus modal in 'setup' mode
    document.getElementById('hand-pick')?.addEventListener('click', () => openFocusModal('setup'));

    wireTable();
    renderSetupMeta();
    watchTable();
    syncRoute();   // the address: this section's page (Dec 2026)
  }

  function updateReadout() {
    saveHand();   // kept on this device (Dec 2026)
    renderHand();
    updateThemeChips();
    scheduleMapRefresh();   // the map shows what's in the deck
    const countEl = document.getElementById('selected-count');
    if (!countEl) return; // not in setup view — nothing to update
    const cfg = SUBJECTS[subject], h = handTotals(), one = h.sections.length === 1 ? SUBJECTS[h.sections[0]] : null;
    countEl.textContent = h.words;
    document.getElementById('card-count').textContent = h.cards;
    const cardUnit = document.getElementById('card-unit');
    if (cardUnit) cardUnit.textContent = h.cards === 1 ? 'card' : 'cards';   // 1 card, not 1 cards
    document.getElementById('hand-words').textContent = one ? (h.words === 1 ? one.itemWord : one.itemWords) : h.sections.length ? 'words' : (cfg.itemWords || 'words');
    document.getElementById('readout-scope').textContent = h.sections.length > 1 ? ` · ${h.sections.length} sections` : '';
    // The dock keeps its place as the hand grows (Dec 2026, Nassim): unseen digits make up the count to three (and a
    // plural's s), so the direction, Start and A spasso don't step right at 10 or 100. Drawn by CSS, so no textContent.
    const room = document.getElementById('count-room'), pad = n => '0'.repeat(Math.max(0, 3 - String(n).length));
    if (room) {
      room.querySelector('.hand-big').dataset.room = pad(h.words);
      room.querySelector('.hand-unit').dataset.room = h.words === 1 ? '0' : '';
      room.querySelector('.hand-cards').dataset.room = pad(h.cards) + (h.cards === 1 ? '0' : '');
    }
    // IT → EN, locked till 80% (Dec 2026): a hand not all at 80% can't have it — chosen before, it goes back to EN → IT
    const lock = bothWays(subject) ? handLock() : null;   // Numeri, Pronomi: IT → EN is a mode of theirs, never locked
    if (lock && lock.locked && direction === 'it-en') handDirection('en-it');
    syncHandLock(lock);
    const start = document.getElementById('start-btn');
    start.disabled = h.cards === 0;
    start.innerHTML = h.cards === 0   // the count in its own span: the dock on a narrow screen says just Start (Dec 2026)
      ? escapeHTML(`Add some ${cfg.itemWords || 'words'} to start`)
      : `▶ Start<span class="start-n"> · ${h.cards}${h.sections.length === 1 && h.frequent ? ' most common' : ''} card${h.cards === 1 ? '' : 's'}</span>`;
    // Start as wide as its label with three of the widest digit, so it doesn't grow as the count does (::after)
    start.dataset.size = h.cards === 0 ? ''
      : `▶ Start · ${'0'.repeat(Math.max(3, String(h.cards).length))}${h.sections.length === 1 && h.frequent ? ' most common' : ''} cards`;
    const spasso = document.getElementById('spasso-btn');
    if (spasso) {   // beside Start, always there (Dec 2026, Nassim); with nothing to hear, faded and a tap does nothing
      const none = h.cards === 0;
      if (none) { spasso.setAttribute('aria-disabled', 'true'); hideSpassoPop(); } else spasso.removeAttribute('aria-disabled');
      spasso.setAttribute('aria-label', none ? 'A spasso · add some cards to hear them' : h.cards > PASSIVE_MAX ? `A spasso · choose up to ${PASSIVE_MAX} of your ${h.cards} cards to hear, nothing to type`
        : `A spasso · ${h.cards} card${h.cards === 1 ? '' : 's'}: hear them, nothing to type`);
    }
    syncDirChip();
    renderTableTabs();
    renderHandBar();
    syncDockRoom();
  }

  // Reads the cap input and returns the effective deck size (min of cap
  // and selection). Empty / invalid / larger-than-selection cap = no cap.
  // The subset box's number, or 0 when it's empty, invalid or not on screen
  function capNumber() {
    const el = document.getElementById('deck-cap');
    const v = parseInt(otherSection || !el ? capValue : el.value, 10);   // in inSection: that section's own number
    return Number.isFinite(v) && v > 0 ? v : 0;
  }

  // With nothing selected, a number in the subset box draws from the whole deck
  function usingWholeDeck() {
    return selectedNouns.size === 0 && capNumber() > 0;
  }

  // The nouns a fresh game is built from: the selection, or everything
  function playableKeys() {
    return usingWholeDeck() ? new Set(nounData.map(n => n.noun)) : selectedNouns;
  }

  // How many cards a fresh game starts with (the subset number caps the pool)
  // Cards a fresh game would draw from (items × cards per item)
  function poolCardCount() {
    // Items can give different numbers of cards (an adjective has 1, 2 or 4 forms), so count them
    const keys = playableKeys();
    let total = 0;
    for (const n of nounData) if (keys.has(n.noun)) total += cardsForItem(n).length;
    return total;
  }

  function effectiveDeckSize() {
    const n = poolCardCount();
    const cap = capNumber();
    return cap > 0 && cap < n ? cap : n;
  }

  // Sync the visual state of each theme chip (empty / partial / full)
  // No-op if the setup view isn't showing.
  const themeChipHTML = t => `
            <button type="button" class="theme-chip" data-theme="${t.key}">
              ${t.label}<span class="theme-chip-count">${t.nouns.length}</span>
            </button>`;
  function updateThemeChips() {
    const chips = document.getElementById('theme-chips');
    if (!chips) return;
    chips.querySelectorAll('.theme-group-btn').forEach(btn => {
      const ths = THEMES.filter(t => t.group === btn.dataset.group), on = ths.flatMap(t => t.nouns).filter(n => selectedNouns.has(n)).length;
      const full = ths.length > 0 && ths.every(th => topicInHand(th) && topicComplete(th));
      btn.classList.toggle('full', full);
      btn.classList.toggle('partial', !full && on > 0);
    });
    chips.querySelectorAll('.theme-chip').forEach(btn => {
      const theme = THEMES.find(t => t.key === btn.dataset.theme);
      if (!theme) return;
      btn.classList.remove('partial', 'full');
      const state = topicInHand(theme) && topicComplete(theme) ? 'full' : theme.nouns.some(n => selectedNouns.has(n)) ? 'partial' : 'empty';
      if (state === 'partial') btn.classList.add('partial');
      else if (state === 'full') btn.classList.add('full');
    });
  }

  function renderSetupMeta() {
    const el = document.getElementById('setup-meta');
    if (!el) return;
    renderRipasso();
    renderAudioRow();
    const entries = Object.values(stats);
    const practised = entries.filter(s => s.seen > 0).length;
    const weakCount = entries.filter(s => s.wrong > 0).length;
    // Always shown: back up / restore matter most when a file starts empty
    // (e.g. after renaming it in a browser that keeps each file's storage apart)
    el.classList.remove('empty');
    const dir = direction === 'en-it' ? '' : `${DIR_LABELS[direction].short} · `;
    const summary = practised === 0
      ? `↳ ${dir}No ${SUBJECTS[subject].itemWord} progress logged yet`
      : `↳ ${dir}<strong>${practised}</strong>/${nounData.length} practised &nbsp;·&nbsp; <strong>${weakCount}</strong> with errors logged`;
    el.innerHTML = `
      <span>${summary}</span>
      <span class="meta-actions">
        <button type="button" class="ghost" id="backup-progress" title="Save all progress and associations, for nouns and verbs, to a file">back up</button>
        <span class="meta-sep">·</span>
        <button type="button" class="ghost" id="restore-progress" title="Load progress and associations from a backup file">restore</button>
        ${practised ? '<span class="meta-sep">·</span><button type="button" class="ghost" id="reset-stats">reset progress</button>' : ''}
      </span>
    `;
    document.getElementById('backup-progress').addEventListener('click', backupProgress);
    document.getElementById('restore-progress').addEventListener('click', pickBackupFile);
    if (!practised) return;
    document.getElementById('reset-stats').addEventListener('click', () => {
      const which = DIR_LABELS[direction].long;
      if (confirm(`Reset all ${which} ${SUBJECTS[subject].itemWord} practice history? This cannot be undone.`)) {
        stats = {};
        const parts = storeParts(subject).filter(sp => partDir(subject, sp, direction) === direction);   // Al posto del nome: not the backwards verbs' record
        parts.forEach(sp => writeStats(sp, direction, {}));
        try { parts.forEach(sp => { localStorage.removeItem(srsKey(sp, direction)); localStorage.removeItem(histKey(sp, direction)); }); } catch (e) { /* ignore */ }
        syncMarkReset(parts.flatMap(sp => [SUBJECTS[sp].statsKeys[direction], srsKey(sp, direction), ...(SUBJECTS[sp].map ? [histKey(sp, direction)] : [])]));
        renderSetupMeta();
      }
    });
  }

  // ===== "Da ripassare": the current 10 weakest verbs, under the reference panel =====
  // ===== The grid, shaded by your record (Oct 2026) =====
  // Each tile takes a colour from its error rate in the current direction, continuously:
  // olive (rarely wrong) through gold to terracotta (wrong half the time or more). The
  // colour is faint while a word has had few tries and full from five, so one slip
  // doesn't paint a tile red; untried words stay plain. Hovering gives the numbers.
  const SHADE_STOPS = [[90, 107, 58], [176, 133, 64], [162, 62, 44]];   // --olive, --gold, --terracotta
  const SHADE_PAPER = [251, 246, 234];                                    // --paper
  function shadeColor(t, sure) {
    const [a, b, u] = t < 0.5 ? [SHADE_STOPS[0], SHADE_STOPS[1], t * 2] : [SHADE_STOPS[1], SHADE_STOPS[2], (t - 0.5) * 2];
    const mix = sure * (0.16 + 0.22 * t);   // the colour's share over the paper: the bad end stands out more than the good
    return `rgb(${a.map((x, i) => Math.round(SHADE_PAPER[i] + (x + (b[i] - x) * u - SHADE_PAPER[i]) * mix)).join(', ')})`;
  }
  function errorShade(s) {
    if (!s || !(s.seen > 0)) return null;
    const rate = Math.min(1, Math.max(0, s.wrong / s.seen));
    const t = Math.min(1, rate / 0.5);                          // wrong half the time or more: full terracotta
    const sure = 0.4 + 0.6 * Math.min(1, (s.seen - 1) / 4);    // one try: faint; five or more: full strength
    return { color: shadeColor(t, sure), rate, sure };
  }
  function shadeTitle(s) {
    const dir = DIR_LABELS[direction].long;
    if (!s || !(s.seen > 0)) return `Not practised yet (${dir})`;
    return `Wrong ${s.wrong} of ${s.seen} time${s.seen === 1 ? '' : 's'} — ${Math.round(s.wrong / s.seen * 100)}% (${dir})`;
  }
  function chipShadeAttrs(key) {
    const s = stats[key], sh = errorShade(s);
    return { cls: sh ? ' shaded' : '', attrs: `${sh ? ` style="--shade: ${sh.color}"` : ''} title="${escapeHTML(shadeTitle(s))}"` };
  }
  function shadeKeyHTML() {
    if (!gridItems().some(n => stats[n.noun] && stats[n.noun].seen > 0)) return '';
    return `<div class="shade-key" id="shade-key">
        <span class="shade-key-end">rarely wrong</span>
        <span class="shade-key-bar" style="background: linear-gradient(90deg, ${shadeColor(0, 1)}, ${shadeColor(0.5, 1)}, ${shadeColor(1, 1)})"></span>
        <span class="shade-key-end">often wrong</span>
        <span class="shade-key-note">fainter: only a few tries · plain: not tried yet · ${DIR_LABELS[direction].long}</span>
      </div>`;
  }

  // ===== La mappa (Nov 2026): every noun topic at a glance =====
  // One line per topic: a square per noun, strongest first, in the grid's own colours —
  // olive rarely wrong, gold, terracotta often wrong — blended more strongly so a small
  // square still shows them; plain if not tried yet. On
  // the right, how often you're right in the topic. Tap a topic for its nouns by name,
  // weakest first, with buttons that put them in the deck. Follows the setup's direction.
  const MAP_KEY = 'mazzo-noun-map-v1';
  const mapPrefs = () => { try { return JSON.parse(localStorage.getItem(MAP_KEY) || '{}') || {}; } catch (e) { return {}; } };
  const saveMapPrefs = p => { try { localStorage.setItem(MAP_KEY, JSON.stringify({ ...mapPrefs(), ...p })); } catch (e) { /* private mode */ } };
  let mapOpen = null;   // the topic opened, this visit
  // Through rose (Dec 9 2026, Nassim chose E of "Olive to terracotta, better middles" on the canvas "Il Mazzo — the
  // fading, redrawn"): olive lightens into a dusty rose by wrong a quarter of the time, then deepens into terracotta.
  // No gold (Nassim: not a fan of the orangey middle), and not a straight blend, which went dark and muddy halfway.
  // Full strength however few the tries (Nassim: the paler few-tries shading made it too hard to read).
  // The green (same day, Nassim chose C of "Which olive?": the deep olive was too dark): a lighter, yellower olive,
  // for known words and the never-wrong end.
  const MAP_OLIVE = [128, 130, 70], MAP_ROSE = [196, 128, 108];
  function mapColor(rate) {
    const t = Math.min(1, rate / 0.5), m = (a, b, u) => a.map((x, i) => x + (b[i] - x) * u);
    const terra = m(SHADE_PAPER, SHADE_STOPS[2], 0.92);   // bolder than the grid's: a small square has to carry it alone
    const c = t < 0.5 ? m(m(MAP_OLIVE, SHADE_PAPER, 0.24 * t), MAP_ROSE, t * 2) : m(MAP_ROSE, terra, (t - 0.5) * 2);
    return `rgb(${c.map(Math.round).join(', ')})`;
  }
  // Fading (Nov 25, Nassim): a known word's square fades when you haven't got it right for a while — fresh for a
  // week, faint (never gone) by three weeks — so a finished topic shows when it wants a visit. Learning words don't
  // fade: a pale square there already means few answers. Answering a word anywhere (any deck, Ripasso, its twin)
  // refreshes it. Per direction, as known is. Redrawn Dec 9 (Nassim chose A of the canvas "Il Mazzo — the fading,
  // redrawn", 4y59frVnujvpkuGgCkht1r, with a stronger fade): a known word is one green whatever its record — its
  // accuracy colour comes back only if it stops being known — and that green washes into the paper, its cream dot
  // unchanged (it used to take the square's colour).
  const MAP_FRESH = 7, MAP_FADED = 21, MAP_FLOOR = 0.1;
  const mapFade = age => Math.max(0, Math.min(1, (age - MAP_FRESH) / (MAP_FADED - MAP_FRESH)));
  function mapLastRight(r) {   // the last day it was answered right (r.rl); older records: its last answer, or the day its review was set from
    if (!r) return null;
    if (typeof r.rl === 'number') return r.rl;
    if (typeof r.l === 'number') return r.l;
    if (typeof r.d === 'number' && typeof r.b === 'number') return r.d - (SRS_INTERVALS[Math.min(r.b, SRS_MAX_BOX)] || 0);
    return null;
  }
  const MAP_KNOWN = mapColor(0);   // every known word's square
  function mapFadeColor(f) {   // the known green washed into the paper: f 0 fresh, 1 three weeks
    return `rgb(${MAP_KNOWN.match(/\d+/g).map((x, i) => Math.round(+x + (SHADE_PAPER[i] - x) * (1 - MAP_FLOOR) * f)).join(', ')})`;
  }
  const mapCellStyle = c => `--c: ${c.known ? mapFadeColor(c.fade || 0) : mapColor(c.rate)}`;
  // Italian → English, earned (Dec 2026, from the canvas "Il Mazzo — Italian to English, earned"): a
  // section's % is English → Italian only. Italian → English is a choice on the hand's switch, never the default and never
  // dealt by itself (Nassim, Dec 6): chosen, it plays the words of the topics 80% known English → Italian that way and
  // leaves the rest English → Italian (cardDir). Those answers keep a word fresh (fading reads the last right answer either
  // way) without counting for the %. Numeri and Pronomi: their directions are modes (In cifre, Al posto del nome), as before.
  const UNLOCK_AT = 0.8;
  const unlockNeed = n => Math.ceil(n * UNLOCK_AT);
  const bothWays = s => !!(SUBJECTS[s] && !SUBJECTS[s].numeri && !SUBJECTS[s].pronomi);
  const mapDir = (s, dir = direction) => bothWays(s) && dir === 'it-en' ? 'en-it' : dir;   // the direction a section's % reads
  // its Italian → English schedule and stats: for fading, and for completo (Dec 2026, Nassim: completo means known both ways)
  const mapBack = (s, dir = mapDir(s)) => bothWays(s) && dir === 'en-it' ? { srs: loadSrs(s, 'it-en'), st: readStats(s, 'it-en') } : null;
  const lastRightOf = (srs, back, k) => { const a = mapLastRight(srs[k]), b = back ? mapLastRight(back.srs[k]) : null; return a === null ? b : b === null ? a : Math.max(a, b); };
  const ALL_KEYS = { has: () => true };
  function openKeys(s) {   // the words Italian → English plays that way: every word of a topic 80% known English → Italian
    const cfg = SUBJECTS[s];
    if (!bothWays(s)) { const w = SUBJECTS[s].partWays; return w ? { has: k => !w[partOf(s, k)] } : ALL_KEYS; }   // Pronouns: its switch turns the pronouns only
    if (window.MAZZO_IT_EN_OPEN) return ALL_KEYS;   // the test harness: suites that drill Italian → English answers find every topic open
    if (!cfg.themes) return new Set();
    const srs = loadSrs(s, 'en-it'), st = readStats(s, 'en-it'), known = new Set();
    for (const n of cfg.items) if (knowState(srs[n.noun], st[n.noun]).known) known.add(n.noun);
    const parents = new Set(cfg.themes.map(t => t.sub).filter(Boolean)), out = new Set();   // a topic with rows inside (da + persona): its rows decide
    for (const t of cfg.themes) {
      if (parents.has(t.key) || !t.nouns || !t.nouns.length) continue;
      if (t.nouns.filter(x => known.has(x)).length >= unlockNeed(t.nouns.length)) t.nouns.forEach(x => out.add(x));
    }
    return out;
  }
  // What a section's map reads (Dec 2026): its words — or, a verb section in Conjugations, each form of the persons you
  // practise (forme's records); scopeTopic is mapTopic over either. x.t stays the topic itself, its nouns the verbs.
  function mapScope(s = subject) {
    const dir = mapDir(s);
    if (formsOn(s)) {
      const pick = activePersons(s);
      return { forms: true, s, byKey: formByKey(), srs: loadSrs('forme', dir), st: readStats('forme', dir), back: mapBack('forme'), s0: 'forme',
               keys: t => t.nouns.flatMap(v => pick.map(p => formKey(v, p))) };
    }
    return { forms: false, s, byKey: new Map(SUBJECTS[s].items.map(n => [n.noun, n])), srs: loadSrs(s, dir), st: readStats(s, dir), back: mapBack(s), s0: s, keys: t => t.nouns };
  }
  const scopeTopic = (sc, t) => mapTopic(t, sc.byKey, sc.srs, sc.st, sc.back, sc.s0, sc.keys(t));
  function formVerbGroups(x) {   // a band's form squares, verb by verb: each verb's forms in person order; most forms known first
    const by = new Map(x.t.nouns.map(v => [v, []])), at = Object.fromEntries(personOrder.map((p, i) => [p, i]));
    for (const c of x.cells) { const g = by.get(formVerb(c.key)); if (g) g.push(c); }
    return [...by].map(([v, cells]) => {
      cells.sort((a, b) => at[formPerson(a.key)] - at[formPerson(b.key)]);
      const kn = cells.filter(c => c.known).length, learning = cells.filter(c => c.seen && !c.known);
      const avg = learning.length ? learning.reduce((a, c) => a + c.rate, 0) / learning.length : cells.some(c => c.seen) ? 0 : 9;
      return { v, cells, kn, avg };
    }).sort((a, b) => (b.kn - a.kn) || (a.avg - b.avg) || a.v.localeCompare(b.v));
  }
  function formVerbCells(x) {   // the band's verbs, for its panel's tiles (a verb is what goes in your deck): known once every form you practise is
    const items = new Map(PRESENTE_ITEMS.map(n => [n.noun, n]));
    return formVerbGroups(x).map(({ v, cells, kn }) => {
      const seen = cells.reduce((a, c) => a + c.seen, 0), wrong = cells.reduce((a, c) => a + c.wrong, 0), n = items.get(v);
      return { key: v, it: n ? n.it : v, en: n ? n.en : '', seen, wrong, rate: seen ? wrong / seen : null, known: cells.length > 0 && kn === cells.length,
               why: `${kn} of ${cells.length} form${cells.length === 1 ? '' : 's'} known` };
    });
  }
  function openForms(s) {   // Conjugations: every form of a band 80% known English → Italian (the persons you practise)
    if (window.MAZZO_IT_EN_OPEN) return ALL_KEYS;
    const pick = activePersons(s), srs = loadSrs('forme', 'en-it'), st = readStats('forme', 'en-it'), out = new Set();
    for (const t of SUBJECTS[s].themes || []) {
      const keys = t.nouns.flatMap(v => pick.map(p => formKey(v, p)));
      if (keys.filter(k => knowState(srs[k], st[k]).known).length >= unlockNeed(keys.length)) keys.forEach(k => out.add(k));
    }
    return out;
  }
  // A topic's nouns, strongest first (then the most tried), the untried at the end
  // A topic's percentage is how much of it you know (knowState: your track record on each noun,
  // in this direction — English → Italian wherever both ways apply). Untried nouns count as not known.
  // ways: 'open' (80% known: half the known words come Italian → English), 'locked', or null (Numeri, Pronomi);
  // done: every word known — both ways where both apply (backKnown: how many Italian → English) — and none fading:
  // completo, per ora, till freshTill (the day the first would start to fade).
  function mapTopic(t, byKey, srs = loadSrs(subject, mapDir(subject)), st = readStats(subject, mapDir(subject)), back = mapBack(subject), s0 = subject, keys = t.nouns) {
    const now = today();
    const cells = keys.map(k => {
      const n = byKey.get(k), s = st[k], seen = s && s.seen > 0 ? s.seen : 0, wrong = seen ? Math.min(s.wrong || 0, seen) : 0;
      const ks = knowState(srs[k], s), last = lastRightOf(srs, back, k), age = last === null ? 0 : Math.max(0, now - last);
      return { key: k, it: n ? n.it : k, en: n ? n.en : '', seen, wrong, rate: seen ? wrong / seen : null, kpct: ks.pct, known: ks.known, why: ks.why,
               knownBack: back ? knowState(back.srs[k], back.st[k]).known : null, triedBack: back ? !!(back.st[k] && back.st[k].seen > 0) : null,
               last, age, fade: ks.known && seen ? mapFade(age) : 0 };
    });
    // The known first — fresh, then fading, the least faded first (Dec 2026) — then the rest green to red (Nov 2026).
    const fadeDays = c => (c.known && c.fade ? c.age : 0);
    const tried = cells.filter(c => c.seen || c.known)
      .sort((a, b) => (b.known - a.known) || fadeDays(a) - fadeDays(b) || ((a.rate || 0) - (b.rate || 0)) || b.seen - a.seen || a.key.localeCompare(b.key));
    const fresh = cells.filter(c => !c.seen && !c.known);
    const seen = tried.reduce((x, c) => x + c.seen, 0), wrong = tried.reduce((x, c) => x + c.wrong, 0);
    const known = cells.filter(c => c.known).length, fading = cells.filter(c => c.fade > 0);
    const backKnown = back ? cells.filter(c => c.knownBack).length : null, backTried = back ? cells.filter(c => c.triedBack && !c.knownBack).length : null;
    const need = unlockNeed(cells.length), done = cells.length > 0 && known === cells.length && (!back || backKnown === cells.length) && !fading.length;
    const lasts = cells.map(c => c.last).filter(x => x !== null);
    return { t, cells: [...tried, ...fresh], tried, fresh, seen, wrong, rate: seen ? wrong / seen : null,
             known, backKnown, backTried, pct: cells.length ? Math.round(known / cells.length * 100) : 0,
             need, ways: bothWays(s0) ? (known >= need ? 'open' : 'locked') : null, toGo: Math.max(0, need - known),
             done, freshTill: done && lasts.length ? Math.min(...lasts) + MAP_FRESH : null,
             fading, ripassa: fading.length >= Math.max(5, Math.ceil(known / 4)),   // a quarter of what you know (at least 5 words) is fading: Ripassa takes the row's button
             fadeAvg: known ? cells.reduce((s, c) => s + c.fade, 0) / known : 0,
             often: tried.filter(c => c.rate >= 0.4).length, shaky: tried.filter(c => c.rate >= 0.15 && c.rate < 0.4).length };
  }
  const mapCellTitle = c => `${c.it} — ${c.en}: ${c.seen ? `right ${c.seen - c.wrong} of ${c.seen} · ${c.known ? (c.fade ? `known — fading: last right ${c.age} days ago` : 'known') : c.why}` : 'not tried yet'}`;
  const mapTopicPct = x => `${x.pct}%`;
  const mapPctColor = x => mapColor((100 - x.pct) / 200);   // 100% known: olive · none: terracotta
  const mapPctShade = x => {   // the row's % underline fades with its known words (Nov 25)
    if (!x.fadeAvg) return mapPctColor(x);
    const base = mapPctColor(x).match(/\d+/g).map(Number), u = (1 - MAP_FLOOR) * x.fadeAvg;
    return `rgb(${base.map((v, i) => Math.round(v + (SHADE_PAPER[i] - v) * u)).join(', ')})`;
  };
  // Completo, per ora (Dec 2026): every word known — both ways, where a section has both (Nassim: 100% English → Italian
  // alone isn't it) — and none fading. Il timbro (Dec 2026, Nassim chose B of the canvas "Il Mazzo — a new mark for
  // completo", 7vQhL5pE1tJLNbyaBasWDi, over the laurel): a postmark in gold-brown ink takes the %'s place — COMPLETO · PER
  // ORA round its ring, the day it lasts till (freshTill) in the middle, its rim worn in places, faint cancel waves over
  // the row's last squares; the hand's card wears it on its corner. The first fading word takes it away. The score and
  // the row's button sit in columns of a fixed width, so the postmark, a % and every button line up from row to row (Nassim).
  const STAMP_MONTHS = ['GEN', 'FEB', 'MAR', 'APR', 'MAG', 'GIU', 'LUG', 'AGO', 'SET', 'OTT', 'NOV', 'DIC'];
  function stampSVG(till, cls) {   // the letters placed one by one round the ring (no textPath: no ids to clash between rows)
    const ring = 'COMPLETO · PER ORA · ', step = 360 / ring.length;
    const letters = [...ring].map((ch, i) => {
      if (ch === ' ') return '';
      const a = 180 + step * (i + 0.5), r = a * Math.PI / 180, x = (25 + 17 * Math.cos(r)).toFixed(2), y = (25 + 17 * Math.sin(r)).toFixed(2);
      return `<text x="${x}" y="${y}" transform="rotate(${(a + 90).toFixed(1)} ${x} ${y})">${ch}</text>`;
    }).join('');
    const d = till === null || till === undefined ? null : new Date(till * 86400000);
    const mid = d ? `<text class="stamp-day" x="25" y="26">${d.getUTCDate()}</text><text class="stamp-mon" x="25" y="32.5">${STAMP_MONTHS[d.getUTCMonth()]}</text>`
      : '<text class="stamp-day" x="25" y="29">100</text>';
    return `<svg class="stamp${cls ? ` ${cls}` : ''}" viewBox="0 0 50 50" aria-hidden="true"><circle class="stamp-ink" cx="25" cy="25" r="23" stroke-width="1.7" stroke-dasharray="31 2 15 1.6 44 2.4 30 1"/>`
      + `<circle class="stamp-ink" cx="25" cy="25" r="11.5" stroke-width="1"/><g class="stamp-ring">${letters}</g>${mid}</svg>`;
  }
  const STAMP_WAVES = '<svg class="stamp-waves" viewBox="0 0 40 22" aria-hidden="true">' + [5, 11, 17].map(y => `<path d="M0 ${y} q5 -3 10 0 t10 0 t10 0 t10 0" fill="none" stroke="currentColor" stroke-width="1.3"/>`).join('') + '</svg>';
  const mapDayLabel = d => new Date(d * 86400000).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  const mapBothWords = x => x.backKnown !== null ? ' both ways' : '';
  const mapDoneTitle = x => `Completo, per ora: all ${x.cells.length} known${mapBothWords(x)}, none fading${x.freshTill !== null ? ` — till about ${mapDayLabel(x.freshTill)}, unless you practise them` : ''}`;
  function mapScoreHTML(x) {
    if (x.done) return `<span class="map-score map-done" title="${escapeHTML(mapDoneTitle(x))}">${STAMP_WAVES}${stampSVG(x.freshTill)}</span>`;
    return `<span class="map-score${x.tried.length ? '' : ' untried'}"${x.tried.length ? ` style="--c: ${mapPctShade(x)}"` : ''} title="${x.known} of ${x.cells.length} known${x.backKnown !== null ? ` · ${x.backKnown} Italian → English` : ''}">${mapTopicPct(x)}</span>`;
  }
  // under a topic's name: only completo (Dec 2026, Nassim: the ⇄ / fading line added nothing — the squares, the panel and Ripassa say it)
  function mapNotesHTML(x) { return x.done ? '<span class="map-notes map-done-note">completo · per ora</span>' : ''; }
  // Italian → English under the squares (Dec 18 2026, Nassim chose C, a second line made quieter, of the canvas
  // "Il Mazzo — Italian → English, how far along", 4e58935d-f74b-4d39-a605-d7dfee0c93ee): a bare line, no words —
  // known, to work on (tried, not yet known), not tried — its numbers on hover. Only once a topic is open; a locked one
  // keeps the line's space empty, so every row of a both-ways map is one height. English → Italian is untouched.
  const mapBackTitle = x => `Italian → English: ${x.backKnown} known · ${x.backTried} to work on · ${x.cells.length - x.backKnown - x.backTried} not tried`;
  function mapBackLineHTML(x) {
    if (!x.ways || x.backKnown === null || !x.cells.length) return '';
    if (x.ways !== 'open') return '<span class="map-back-line"></span>';
    const n = x.cells.length, k = x.backKnown / n * 100, w = (x.backKnown + x.backTried) / n * 100, f = v => `${+v.toFixed(2)}%`;
    return `<span class="map-back-line open" style="--k: ${f(k)}; --w: ${f(w)}" title="${escapeHTML(mapBackTitle(x))}"></span>`;
  }
  const mapRipassaHTML = (x, label) => `<button type="button" class="map-add map-ripassa" data-gloss="ripassa" data-map-ripassa="${x.t.key}" title="Practise the ${x.fading.length} fading words of ${escapeHTML(label)} — your deck stays as it is"><span class="map-card" data-n="${x.fading.length}" aria-hidden="true"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 21v-5h5"/></svg></span><span class="vh">Ripassa · ${x.fading.length}</span></button>`;
  const mapNotKnown = x => x.cells.filter(c => !c.known);
  function mapWaysBoxHTML(x) {   // the topic's panel: completo with its date, or Italian → English open
    if (x.done) return `<div class="map-ways-box done"><span class="map-score map-done" aria-hidden="true">${stampSVG(x.freshTill)}</span><div><div class="mwb-head">Completo, per ora</div>`
      + `<p>All ${x.cells.length} known${mapBothWords(x)}${x.freshTill !== null ? ` · till about <strong>${mapDayLabel(x.freshTill)}</strong>` : ''}</p></div></div>`;
    if (!x.ways || (SUBJECTS[subject].themes || []).some(o => o.sub === x.t.key)) return '';   // a topic with rows inside: its rows decide
    // one line each (Dec 2026, Nassim: the panel was wordy); How it's scored and the lock's pop-out explain the rest
    if (x.ways === 'open') return `<div class="map-ways-box open"><div class="mwb-head">⇄ IT → EN open${x.backKnown !== null ? ` · ${x.backKnown} of ${x.cells.length} known that way` : ''}</div></div>`;
    return '';   // locked: nothing (Dec 19 2026, Nassim: “opens with N more known” wasn't needed — the key and How it's scored say 80%)
  }
  const mapKeyMoreHTML = s => `${bothWays(s) ? '<span class="mk mk-ways"><span class="mk-line" aria-hidden="true"></span>IT → EN opens at 80%</span>' : ''}<span class="mk"><span class="mk-stamp">${stampSVG(null)}</span>completo, per ora</span>`;
  // How it's scored as two tables (Dec 17 2026, Nassim: the paragraphs were wordy and unclear): what known needs, then the map's marks
  const howTable = rows => `<table class="how-table"><tbody>${rows.filter(Boolean).map(([k, v]) => `<tr><th scope="row">${k}</th><td>${v}</td></tr>`).join('')}</tbody></table>`;
  const mapHowHTML = s => {
    const both = bothWays(s), verbs = SUBJECTS[s] && SUBJECTS[s].kind === 'verb';
    return `
          <p class="how-lead">Known (the dotted square) needs all five</p>
          ${howTable([
            ['Right answers', '5 or more'],
            ['Days', 'right on 3 different days'],
            ['Last 10 answers', 'no more than 3 wrong'],
            ['Last 20 answers', 'no more than 1 in 3 wrong (6 of 20)'],
            ['In a row', 'never 3 wrong, unless 3 right since'],
          ])}
          <p>Right answers and days never go down, so once a word is known only the last three can undo it. Hover a square for why.</p>
          <p class="how-lead">On the map</p>
          ${howTable([
            ['Colour', 'your record, olive if rarely wrong, terracotta if often · plain olive while known'],
            ['%', `how much of the topic is known${both ? ', English → Italian' : ''}`],
            ['Fading', `known, but not right for a week${both ? ' either way round' : ''} · faint after three · any right answer makes it fresh`],
            ['↻ Ripassa', 'shows when a quarter of a topic’s known words are fading · a round of just those'],
            both && ['⇄ IT → EN', 'opens for a topic at 80% known English → Italian · your hand’s switch unlocks when every topic in it is open · those answers keep words fresh, not the % · the line under an open topic’s squares: known that way, to work on, not tried'],
            ['Postmark', `every word known${both ? ' both ways' : ''}, none fading · dated till the first would fade`],
            verbs && ['Verbs', 'Infinitives only scores the verb, a square each · Conjugations scores every form on its own (<em>parlo</em>, <em>parli</em>…), not counted for the verb'],
          ])}`;
  };
  // A topic's nouns, in the site's own pieces: the side panel's title and labels, the grid's
  // tiles (shaded by your record; dashed and faded when not in the deck, the gold mark when
  // they are), and the setup's text links for whole-topic picks
  function mapDetailHTML(x, inPanel, forms = false) {   // forms: a band in Conjugations — its tiles are verbs, its counts and rounds forms
    const words = forms ? formVerbCells(x) : x.cells, unit = forms ? ' forms' : '';
    const inDeck = words.filter(c => selectedNouns.has(c.key)).length, allIn = inDeck === words.length && topicInHand(x.t);
    const work = words.filter(c => c.seen && !c.known).sort((a, b) => b.rate - a.rate || b.seen - a.seen), good = words.filter(c => c.known), fresh = words.filter(c => !c.seen && !c.known);
    const unknown = mapNotKnown(x), knownN = x.cells.filter(c => c.known).length;
    const tile = c => {
      const on = selectedNouns.has(c.key), sh = c.seen ? errorShade(c) : null;
      return `<button type="button" class="map-tile${on ? '' : ' unselected'}${sh ? ' shaded' : ''}" data-map-noun="${c.key}" aria-pressed="${on}"${sh ? ` style="--shade: ${sh.color}"` : ''}`
        + ` title="${escapeHTML(c.seen ? `Right ${c.seen - c.wrong} of ${c.seen} · ${c.known ? 'known' : c.why}` : 'Not practised yet')}${on ? ' — in your deck' : ''}">`
        + `<div class="verb-chip-mark">●</div><div class="verb-chip-italian">${escapeHTML(c.it)}</div><div class="verb-chip-english">${escapeHTML(c.en)}</div></button>`;
    };
    // The actions, as the game's buttons: the dark one starts a round, the outlined ones fill the deck
    const more = [   // Nov 2026: the words you know, to keep them fresh — in place of adding the untried ones
      knownN ? `<button type="button" class="submit secondary map-practise" data-map-pick="known">▶ Practise the ${knownN}${unit} you know</button>` : ''
    ].filter(Boolean);
    const group = (label, list) => list.length ? `<div class="endings-note"><div class="en-label">${label}</div><div class="map-tiles">${list.map(tile).join('')}</div></div>` : '';
    return `
      ${inPanel ? `<button type="button" class="map-close" data-map-close aria-label="Close ${escapeHTML(x.t.label)}">×</button>` : ''}
      <h3 class="endings-title">${x.t.label}</h3>
      <div class="endings-sub">${x.t.en} · <span class="map-sum"><strong>${x.known}</strong> of ${x.cells.length}${unit} known</span></div>
      ${x.t.intro ? `<div class="endings-note map-intro">${x.t.intro}</div>` : ''}
      ${mapWaysBoxHTML(x)}
      <div class="map-actions">
        <button type="button" class="submit map-addall${allIn ? ' in' : ''}" data-map-pick="${allIn ? 'none' : 'all'}">${allIn ? '✓ In your deck — take out' : `＋ Add all ${words.length}${forms ? ' verbs' : ''}`}</button>
        <div class="map-actions-more">${unknown.length ? `<button type="button" class="submit secondary map-practise" data-map-pick="unknown">▶ Practise the ${unknown.length}${unit} not yet known</button>` : ''}${more.join('')}</div>
      </div>
      ${group('To work on', work)}${group('Known', good)}${group('Not tried yet', fresh)}`;
  }
  // ===== I progressi (Nov 2026): analytics in the map's panel, in place of I temi =====
  // A day-by-day record for each word section and direction — answers (n), right (r), and, at the
  // end of the day, how many of the section's words you knew (k) and had practised (p) — written on
  // every answer and synced (answers add up across devices; k and p take the larger). The app kept
  // no daily record before Nov 2026, so the lines over time start then.
  const histKey = (subj, dir) => `${SUBJECTS[subj].statsKeys[dir]}:hist`;
  function loadHist(subj, dir) {
    if (SUBJECTS[subj].parts) return sumHist(SUBJECTS[subj].parts.map(p => loadHist(p, partDir(subj, p, dir))));
    try { const o = JSON.parse(lsGet(histKey(subj, dir)) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; }
  }
  function sumHist(hs) {   // the parts' days added up: that day's answers, and each part's known and practised as it last stood
    const days = [...new Set(hs.flatMap(h => Object.keys(h).map(Number)))].sort((a, b) => a - b), last = hs.map(() => ({ k: 0, p: 0 })), out = {};
    for (const d of days) {
      const e = { n: 0, r: 0, k: 0, p: 0 };
      hs.forEach((h, i) => {
        const x = h[d];
        if (x) { e.n += x.n || 0; e.r += x.r || 0; if (typeof x.k === 'number') last[i].k = x.k; if (typeof x.p === 'number') last[i].p = x.p; }
        e.k += last[i].k; e.p += last[i].p;
      });
      out[d] = e;
    }
    return out;
  }
  function saveHist(subj, dir, h) { try { localStorage.setItem(histKey(subj, dir), JSON.stringify(h)); syncTouched(); } catch (e) { /* storage full */ } }
  function knowCounts(subj, dir) {   // { k: known, p: practised }
    const srs = loadSrs(subj, dir), st = readStats(subj, dir);
    let k = 0, p = 0;
    const up = RETIRED[subj];
    for (const n of SUBJECTS[subj].items) {
      if (up && partOf(up, n.noun) !== subj) continue;   // a card two parts share counts once, for the first
      if (st[n.noun] && st[n.noun].seen > 0) p++;
      if (knowState(srs[n.noun], st[n.noun]).known) k++;
    }
    return { k, p };
  }
  function histRecord(subj, dir, correct) {   // after an answer
    if (!SUBJECTS[subj] || !SUBJECTS[subj].map) return;
    const h = loadHist(subj, dir), t = today(), e = h[t] || { n: 0, r: 0 };
    e.n = (e.n || 0) + 1;
    if (correct) e.r = (e.r || 0) + 1;
    Object.assign(e, knowCounts(subj, dir));
    h[t] = e;
    saveHist(subj, dir, h);
  }
  function histRight(subj, dir) {   // "I was right": today's wrong answer becomes a right one
    if (!SUBJECTS[subj] || !SUBJECTS[subj].map) return;
    const h = loadHist(subj, dir), e = h[today()];
    if (!e) return;
    if ((e.r || 0) < (e.n || 0)) e.r = (e.r || 0) + 1;
    Object.assign(e, knowCounts(subj, dir));
    saveHist(subj, dir, h);
  }
  function syncMergeHistory(base, local, remote) {
    const nr = o => Object.fromEntries(Object.entries(syncObj(o)).filter(([, v]) => syncIsObj(v)).map(([d, v]) => [d, { n: +v.n || 0, r: +v.r || 0 }]));
    const counts = syncMergeCounters(syncIsObj(base) ? nr(base) : base, nr(local), nr(remote));
    local = syncObj(local); remote = syncObj(remote);
    const out = {}, big = (d, f) => Math.max(+(local[d] && local[d][f]) || 0, +(remote[d] && remote[d][f]) || 0);
    for (const d of new Set([...Object.keys(local), ...Object.keys(remote)])) {
      const c = counts[d] || { n: 0, r: 0 };
      out[d] = { n: c.n || 0, r: c.r || 0, k: big(d, 'k'), p: big(d, 'p') };
    }
    return out;
  }

  // One formatter per style and each day's words kept (Dec 2026): toLocaleDateString built a new formatter on every call,
  // and the charts ask for hundreds of dates — a fifth of a map redraw.
  const progDateFormats = new Map(), progDateSeen = new Map();
  const progDate = (day, opts = { weekday: 'short', day: 'numeric', month: 'short' }) => {
    const style = `${opts.weekday || ''}|${opts.day || ''}|${opts.month || ''}`, at = `${style}|${day}`;
    let s = progDateSeen.get(at);
    if (s !== undefined) return s;
    let f = progDateFormats.get(style);
    if (!f) progDateFormats.set(style, f = new Intl.DateTimeFormat('en-GB', { ...opts, timeZone: 'UTC' }));
    s = f.format(new Date(day * 86400000));
    if (progDateSeen.size > 5000) progDateSeen.clear();
    progDateSeen.set(at, s);
    return s;
  };
  const progShort = d => progDate(d, { day: 'numeric', month: 'short' });
  const progTip = s => escapeHTML(s).replace(/"/g, '&quot;');
  // The known / learning / not tried bar splits known in two by Ripasso's gap (box 4 = 8 days): its key says which is which (Dec 2026, one item a line)
  const PROG_WELL = 'Ripasso waits 8+ days between reviews', PROG_NEWLY = 'Ripasso brings it back within a week';
  const progTicks = n => (n <= 1 ? [0] : n <= 16 ? [0, Math.floor((n - 1) / 2), n - 1] : [0, Math.round((n - 1) / 3), Math.round(2 * (n - 1) / 3), n - 1]);
  const PROG_W = 316;
  // A chart: hit areas carry each point's tooltip; one dashed crosshair, moved on hover.
  // kind 'lines': series of numbers (null = no data); 'acc': {pct, n} per bucket — % right as a line,
  // the number of answers as faint bars behind; 'due': plain bars.
  function progChartHTML(kind, points, opts) {
    const H = opts.h, pad = { l: 28, r: 6, t: 8, b: 16 }, w = PROG_W - pad.l - pad.r, h = H - pad.t - pad.b;
    const n = points.length, step = w / Math.max(1, n), x = i => pad.l + step * i + step / 2;
    let max;
    if (kind === 'acc') max = 100;
    else {
      const all = kind === 'lines' ? opts.series.flatMap(s => s.vals) : points.map(p => p.v);
      max = Math.max(opts.min || 1, ...all.filter(v => typeof v === 'number'));
      const unit = max <= 10 ? 5 : max <= 50 ? 10 : max <= 200 ? 50 : max <= 1000 ? 100 : 500;
      max = Math.ceil(max / unit) * unit;
    }
    const y = v => pad.t + h - (v / max) * h;
    let body = '';
    for (const g of [0, max / 2, max]) body += `<line class="prog-grid" x1="${pad.l}" x2="${PROG_W - pad.r}" y1="${y(g)}" y2="${y(g)}"/><text class="prog-axis" x="${pad.l - 5}" y="${y(g) + 3}" text-anchor="end">${g}${kind === 'acc' ? '%' : ''}</text>`;
    const bw = Math.max(1.5, Math.min(14, step * 0.66));
    const path = (vals, cls, area) => {
      const pts = vals.map((v, i) => (typeof v === 'number' ? [x(i), y(v)] : null));
      let out = '', run = [];
      const flush = () => {
        if (!run.length) return;
        if (area) out += `<path class="prog-area" d="M${run[0][0]},${pad.t + h} ${run.map(p => `L${p[0]},${p[1]}`).join(' ')} L${run[run.length - 1][0]},${pad.t + h} Z"/>`;
        out += run.length > 1 ? `<path class="${cls}" d="${run.map((p, i) => `${i ? 'L' : 'M'}${p[0]},${p[1]}`).join(' ')}"/>` : `<circle class="${cls}-pt" cx="${run[0][0]}" cy="${run[0][1]}" r="2.6"/>`;
        run = [];
      };
      for (const p of pts) { if (p) run.push(p); else if (!opts.bridge) flush(); }
      flush();
      return out;
    };
    if (kind === 'lines') for (const s of opts.series) body += path(s.vals, s.cls, s.area);
    else if (kind === 'acc') {
      const nmax = Math.max(1, ...points.map(p => p.n || 0));
      points.forEach((p, i) => { if (p.n) body += `<rect class="prog-vol" x="${x(i) - bw / 2}" y="${pad.t + h - (p.n / nmax) * h * 0.55}" width="${bw}" height="${(p.n / nmax) * h * 0.55}" rx="1"/>`; });
      // One line, no breaks (Nov 2026): solid from one day of practice to the next, dashed and fainter across
      // days without any — no dot there, so a missing day still reads as missing
      const practised = points.map((p, i) => (p.n ? i : -1)).filter(i => i >= 0);
      for (let k = 1; k < practised.length; k++) {
        const a = practised[k - 1], b = practised[k];
        body += `<line class="${b - a > 1 ? 'prog-line-skip' : 'prog-line'}" x1="${x(a)}" y1="${y(points[a].pct)}" x2="${x(b)}" y2="${y(points[b].pct)}"/>`;
      }
      points.forEach((p, i) => { if (p.n) body += `<circle class="prog-line-pt" cx="${x(i)}" cy="${y(p.pct)}" r="2"/>`; });
    } else points.forEach((p, i) => { if (p.v) body += `<rect class="prog-bar-due${i === 0 ? ' now' : ''}" x="${x(i) - bw / 2}" y="${y(p.v)}" width="${bw}" height="${pad.t + h - y(p.v)}" rx="1"/>`; });
    for (const i of opts.ticks(n)) body += `<text class="prog-axis" x="${x(i)}" y="${H - 3}" text-anchor="middle">${escapeHTML(points[i].label)}</text>`;
    body += `<line class="prog-cross" x1="0" x2="0" y1="${pad.t}" y2="${pad.t + h}" visibility="hidden"/>`;
    points.forEach((p, i) => { body += `<rect class="prog-hit" x="${pad.l + step * i}" y="${pad.t}" width="${step}" height="${h}" data-x="${x(i)}" data-tip="${progTip(p.tip)}"/>`; });
    return `<div class="prog-chart"><svg viewBox="0 0 ${PROG_W} ${H}" role="img" aria-label="${progTip(opts.aria)}">${body}</svg><div class="prog-tip" hidden></div></div>`;
  }

  // I progressi's three numbers are buttons (Dec 2026, design A of the canvas "Il Mazzo — practise from I progressi"):
  // each plays its words — every word known, every word being learnt, or the ones gained lately. Hover lifts the
  // tile and shows a ▶ (always shown on touch screens); a tile with nothing behind it is plain.
  function progTileHTML(kind, n, what, sub, tip, big = n) {
    const inner = `<span class="prog-big">${big}</span><span class="prog-what">${what}</span><span class="prog-sub">${sub}</span>`;
    if (!(n > 0)) return `<div class="prog-tile">${inner}</div>`;
    return `<button type="button" class="prog-tile" data-prog-play="${kind}" title="${progTip(tip)}" aria-label="${progTip(`${tip} — ${big} ${what}, ${sub}`)}"><span class="prog-play" aria-hidden="true"><svg viewBox="0 0 9 10" width="9" height="10"><path d="M1.5 1l7 4-7 4z" fill="currentColor"/></svg></span>${inner}</button>`;
  }
  // One range for the whole panel (Dec 2026, Nassim: one way to choose, near the top): all (the default), the
  // last month, the last week — Gained and both charts follow it. Kept in mapPrefs().progRange; older values
  // ('90', '14') read as all.
  const PROG_RANGES = [['all', 'all'], ['30', 'last month'], ['7', 'last week']];
  const progRange = () => { const p = mapPrefs().progRange; return PROG_RANGES.some(([k]) => k === p) ? p : 'all'; };
  // Gained: known now, less known at the end of the day before the window, or since the history began
  function progGain(hist, known, t) {
    const range = progRange();
    const ds = Object.keys(hist).map(Number).filter(d => hist[d] && typeof hist[d].k === 'number').sort((a, b) => a - b);
    if (!ds.length) return { range, gained: 0, sub: 'since today — it grows as you go' };
    const start = ds[0], before = range === 'all' ? start - 1 : t - Number(range);
    const baseDay = ds.filter(d => d <= before).pop(), gained = known - hist[baseDay === undefined ? start : baseDay].k;
    let sub;
    if (Object.keys(hist).length < 3) sub = 'since today — it grows as you go';
    else if (baseDay !== undefined) sub = `since ${progShort(before + 1)}`;
    else {
      const perWeek = gained / Math.max(1, (t - start) / 7);
      sub = `since you started${gained > 0 ? ` · ${perWeek >= 1 ? Math.round(perWeek) : perWeek.toFixed(1)} a week` : ''}`;
    }
    return { range, gained, sub };
  }
  // The words behind a tile: 'known', 'learning' (practised, not yet known) or 'gained' — the most recently known,
  // as many as Gained says: by the day each turned known (r.kd, noted from Dec 2026), then words known before
  // that, those nearest their third day right first
  // Conjugations (Dec 2026): I progressi counts the forms of the persons you practise — known, learning, gained (by the
  // day each turned known: the forms began fresh) — with each person's share and the verbs whose every form is known
  function formProgress() {
    const dir = mapDir(subject), srs = seedSrs('forme', dir), st = readStats('forme', dir), pick = activePersons(), verbs = SUBJECTS[subject].items;
    const known = [], learning = [], per = Object.fromEntries(pick.map(p => [p, { known: 0, learning: 0 }]));
    let firm = 0, full = 0, part = 0;
    for (const n of verbs) {
      let kn = 0;
      for (const p of pick) {
        const k = formKey(n.noun, p), s = st[k];
        if (knowState(srs[k], s).known) { known.push(k); kn++; per[p].known++; if (srs[k] && srs[k].b >= 4) firm++; }
        else if (s && s.seen > 0) { learning.push(k); per[p].learning++; }
      }
      if (kn === pick.length) full++; else if (kn) part++;
    }
    return { dir, srs, pick, known, learning, per, firm, full, part, verbs: verbs.length, total: verbs.length * pick.length };
  }
  function formGain(fp, hist, t) {
    const range = progRange(), days = Object.keys(hist).length;
    if (range !== 'all') {
      const from = t - Number(range), keys = fp.known.filter(k => fp.srs[k] && typeof fp.srs[k].kd === 'number' && fp.srs[k].kd > from);
      return { gained: keys.length, keys, sub: `since ${progShort(from + 1)}` };
    }
    const gained = fp.known.length, start = Math.min(t, ...Object.keys(hist).map(Number)), perWeek = gained / Math.max(1, (t - start) / 7);
    return { gained, keys: fp.known, sub: days < 3 ? 'since today — it grows as you go' : `since you started${gained > 0 ? ` · ${perWeek >= 1 ? Math.round(perWeek) : perWeek.toFixed(1)} a week` : ''}` };
  }
  function formPersonsHTML(fp) {
    const counts = fp.pick.map(p => fp.per[p].known), low = Math.min(...counts), high = Math.max(...counts);
    const rows = fp.pick.map(p => {
      const x = fp.per[p], label = personLabel[p], pct = Math.round(x.known / fp.verbs * 100);
      const cls = `prog-person${low < high && x.known === low ? ' weakest' : ''}`;
      const inner = `<span class="pp-name">${label}</span><span class="pp-bar" aria-hidden="true"><i class="k" style="flex: ${x.known}"></i><i class="l" style="flex: ${x.learning}"></i><i class="n" style="flex: ${fp.verbs - x.known - x.learning}"></i></span><span class="pp-n">${x.known} · ${pct}%</span>`;
      return `<li>${x.learning
        ? `<button type="button" class="${cls}" data-prog-person="${p}" title="${progTip(`Play the ${x.learning} ${label} forms you’re learning`)}" aria-label="${progTip(`${label}: ${x.known} of ${fp.verbs} known — play the ${x.learning} you’re learning`)}">${inner}</button>`
        : `<div class="${cls}">${inner}</div>`}</li>`;
    }).join('');
    const all = fp.pick.length === personOrder.length;
    return `
      <div class="prog-head"><span class="en-label">By person</span><span class="prog-key">known, of ${fp.verbs} verbs</span></div>
      <ul class="prog-persons">${rows}</ul>
      <div class="prog-full"><span class="prog-big">${fp.full}</span><span class="prog-full-text"><span class="prog-what">verbs fully conjugated</span><span class="prog-sub">${all ? 'all six forms known' : 'every form you practise known'} · ${fp.part} partly</span></span></div>`;
  }
  function progWords(kind) {
    if (formsOn()) {   // Conjugations: the forms
      const fp = formProgress();
      return kind === 'known' ? fp.known : kind === 'learning' ? fp.learning : formGain(fp, loadHist('forme', fp.dir), today()).keys;
    }
    const dir = mapDir(subject), srs = seedSrs(subject, dir), st = readStats(subject, dir), known = [], learning = [];
    for (const n of SUBJECTS[subject].items) {
      const s = st[n.noun];
      if (knowState(srs[n.noun], s).known) known.push(n.noun);
      else if (s && s.seen > 0) learning.push(n.noun);
    }
    if (kind === 'known') return known;
    if (kind === 'learning') return learning;
    const rank = r => (r && typeof r.kd === 'number' ? [1, r.kd, 0] : [0, -((r && r.rd) || 0), (r && (r.rl || r.l)) || 0]);
    const n = progGain(loadHist(subject, dir), known.length, today()).gained;
    return known.map(k => [k, rank(srs[k])]).sort(([, a], [, b]) => (b[0] - a[0]) || (b[1] - a[1]) || (b[2] - a[2])).slice(0, Math.max(0, n)).map(([k]) => k);
  }
  function mapProgressHTML() {
    const cfg = SUBJECTS[subject], t = today(), dir = mapDir(subject);   // English → Italian where Italian → English is earned
    const fp = formsOn() ? formProgress() : null, store = fp ? 'forme' : subject, word = fp ? 'forms' : cfg.itemWords;   // Conjugations: the forms
    let known = 0, learning = 0, firm = 0, total = cfg.items.length;
    if (fp) { known = fp.known.length; learning = fp.learning.length; firm = fp.firm; total = fp.total; }
    else {
      const srs = seedSrs(subject, dir), st = readStats(subject, dir);
      for (const n of cfg.items) {   // as progWords counts them, so a tile's number is the round it plays
        const s = st[n.noun];
        if (knowState(srs[n.noun], s).known) { known++; if (srs[n.noun] && srs[n.noun].b >= 4) firm++; }
        else if (s && s.seen > 0) learning++;
      }
    }
    const tried = known + learning, pctOf = v => (total ? Math.round(v / total * 100) : 0);
    // Today's counts; a first visit starts the history. The forms' record counts every person (the chart's key too): with only some chosen, the chart says so
    let now = { k: known, p: tried };
    for (const sp of storeParts(store)) {   // Presente: each part keeps its own record
      const way = fp ? dir : partDir(subject, sp, dir), h = loadHist(sp, way), c = cfg.parts || fp ? knowCounts(sp, way) : now;
      if (fp) now = c;
      if (!Object.keys(h).length || (h[t] && (h[t].k !== c.k || h[t].p !== c.p))) {
        h[t] = { n: 0, r: 0, ...(h[t] || {}), ...c };
        saveHist(sp, way, h);
      }
    }
    const someForms = fp && fp.pick.length < personOrder.length;
    const hist = loadHist(store, dir);
    const dayKeys = Object.keys(hist).map(Number).sort((a, b) => a - b), start = dayKeys[0];
    const range = progRange();
    const span = range === 'all' ? Math.max(14, t - start + 1) : +range;
    const days = Array.from({ length: span }, (_, i) => t - span + 1 + i);
    let lastK = null, lastP = null;
    const kAt = [], pAt = [];
    for (const d of days) {
      if (hist[d]) { lastK = hist[d].k; if (typeof hist[d].p === 'number') lastP = hist[d].p; }
      kAt.push(d < start ? null : lastK);
      pAt.push(d < start ? null : lastP);
    }
    const gain = fp ? formGain(fp, hist, t) : progGain(hist, known, t);
    // Getting it right: % right per day over a week or a month, per week over all of it
    const bucket = range === 'all' ? 7 : 1, nb = Math.ceil(span / bucket), acc = [];
    for (let b = 0; b < nb; b++) {
      const to = t - (nb - 1 - b) * bucket, from = to - bucket + 1;
      let an = 0, ar = 0;
      for (let d = from; d <= to; d++) if (hist[d]) { an += hist[d].n || 0; ar += hist[d].r || 0; }
      const pct = an ? Math.round(ar / an * 100) : null;
      acc.push({ n: an, pct, label: progShort(to), tip: an ? `${bucket === 1 ? progDate(to) : `Week to ${progShort(to)}`} · ${pct}% right · ${an} answers` : `${bucket === 1 ? progDate(to) : `Week to ${progShort(to)}`} · no practice` });
    }
    const withAns = acc.filter(a => a.n), nowAcc = withAns[withAns.length - 1];   // the latest figure: in the chart's label, and its tooltips
    const seg = (cls, v, label) => (v ? `<span class="prog-seg ${cls}" style="flex: ${v}" title="${progTip(`${label}: ${v} (${pctOf(v)}%)`)}"></span>` : '');
    const ranges = PROG_RANGES.map(([k, l]) => `<button type="button" class="ghost${range === k ? ' active' : ''}" data-prog-range="${k}" aria-pressed="${range === k}">${l}</button>`).join('<span class="meta-sep">·</span>');
    const early = dayKeys.length < 3;
    const Word = word[0].toUpperCase() + word.slice(1);
    // A key like the bar's: a swatch, a name and today's count, one a line
    const keyHTML = rows => `<ul class="prog-legend prog-split-key">${rows.map(([c, l, v, tip]) => `<li${tip ? ` title="${progTip(tip)}"` : ''}><i class="${c}"></i><span>${l}</span><b>${v}</b></li>`).join('')}</ul>`;
    return `
      <h3 class="endings-title" data-gloss="i progressi">I progressi</h3>
      <div class="prog-subrow">
        <div class="endings-sub">${escapeHTML(cfg.title)} · ${dirShort()}</div>
        <span class="person-quick prog-range" role="group" aria-label="Period">${ranges}</span>
      </div>
      <div class="prog-tiles">
        ${progTileHTML('known', known, 'known', `of ${total}${fp ? ' forms' : ''} · ${pctOf(known)}%`, `Play all ${known} known`)}
        ${progTileHTML('learning', learning, 'learning', 'practised, not yet known', `Play all ${learning} you’re learning`)}
        ${progTileHTML('gained', gain.gained, 'gained', gain.sub, `Play the ${gain.gained} you learnt most recently`, gain.gained > 0 ? `+${gain.gained}` : gain.gained)}
      </div>
      <div class="prog-split" role="img" aria-label="${progTip(`${firm} well known, ${known - firm} newly known, ${learning} learning, ${total - tried} not tried`)}">${seg('k', firm, `Well known: ${PROG_WELL}`)}${seg('k2', known - firm, `Newly known: ${PROG_NEWLY}`)}${seg('l', learning, 'Still learning')}${seg('n', total - tried, 'Not tried yet')}</div>
      ${keyHTML([['s-k', 'well known', firm, PROG_WELL], ['s-k2', 'newly known', known - firm, PROG_NEWLY], ['s-l', 'learning', learning, ''], ['s-n', 'not tried', total - tried, '']])}
      ${fp && fp.pick.length > 1 ? formPersonsHTML(fp) : ''}
      <div class="prog-head"><span class="en-label">${Word} over time</span>${someForms ? '<span class="prog-key">all six persons</span>' : ''}</div>
      ${progChartHTML('lines', days.map((d, i) => ({ label: progShort(d), tip: kAt[i] === null ? `${progDate(d)} · before your history began` : `${progDate(d)} · ${kAt[i]} known${pAt[i] !== null ? ` · ${pAt[i]} practised` : ''}` })),
          { h: 112, min: 10, bridge: true, ticks: progTicks, series: [{ cls: 'prog-line2', vals: pAt }, { cls: 'prog-line', area: true, vals: kAt }], aria: `${word} known over time: ${now.k} known, ${now.p} practised` })}
      ${keyHTML([['s-k', 'known', now.k, ''], ['s-p', 'practised', now.p, '']])}
      ${early ? `<p class="prog-cap">Your daily history starts ${progDate(start, { day: 'numeric', month: 'long' })} — the lines grow as you practise.</p>` : ''}
      <div class="prog-head"><span class="en-label">Getting it right</span><span class="prog-key">${bucket === 1 ? 'by day' : 'by week'}</span></div>
      ${progChartHTML('acc', acc, { h: 86, ticks: progTicks, aria: `share of answers right${nowAcc ? `: ${nowAcc.pct}% lately` : ''}` })}
      ${nowAcc ? '' : `<p class="prog-cap">No answers yet in this period.</p>`}
`;   // the section's chart opens from Le regole, by its title (Nov 2026)
  }
  // Hover or tap a day: the crosshair, and its numbers
  function progShowTip(chart, hit) {
    const tip = chart.querySelector('.prog-tip'), cross = chart.querySelector('.prog-cross'), svg = chart.querySelector('svg');
    if (!tip || !svg) return;
    const x = +hit.dataset.x;
    cross.setAttribute('x1', x); cross.setAttribute('x2', x); cross.setAttribute('visibility', 'visible');
    tip.textContent = hit.dataset.tip;
    tip.hidden = false;
    const scale = (svg.getBoundingClientRect().width || PROG_W) / PROG_W;
    tip.style.left = `${Math.round(x * scale)}px`;
    tip.classList.toggle('flip', x > PROG_W * 0.62);
    tip.classList.toggle('flip-l', x < PROG_W * 0.3);
  }
  function progHideTip(chart) {
    const tip = chart.querySelector('.prog-tip'), cross = chart.querySelector('.prog-cross');
    if (tip) tip.hidden = true;
    if (cross) cross.setAttribute('visibility', 'hidden');
  }
  // The whole key (and How it's scored): behind the heading's ⓘ since Dec 2026 (renderSectionHead); four of its samples show in the heading
  function mapFullKeyHTML(s) {
    return `
      <div class="shade-key map-key">
        <span class="mk mk-scale"><span class="shade-key-end">rarely wrong</span><span class="shade-key-bar" style="background: linear-gradient(90deg, ${mapColor(0)}, ${mapColor(0.25)}, ${mapColor(0.5)})"></span><span class="shade-key-end">often wrong</span></span>
        <span class="mk"><i class="mk-cell mk-known" style="--c: ${mapColor(0)}"></i>known</span>
        <span class="mk"><i class="mk-cell mk-new"></i>not tried</span>
        <span class="mk"><i class="mk-cell mk-in" style="--c: ${mapColor(0.25)}"></i>in your deck</span>
        <span class="mk"><span class="mk-fade"><i class="mk-cell mk-known" style="--c: ${mapColor(0)}"></i><i class="mk-cell mk-known" style="--c: ${mapFadeColor(0.5)}"></i><i class="mk-cell mk-known" style="--c: ${mapFadeColor(1)}"></i></span>fresh → 3 weeks unpractised</span>
        ${mapKeyMoreHTML(s)}
        <details class="map-how"><summary>How it's scored</summary>
          ${mapHowHTML(s)}
        </details>
      </div>`;
  }
  // The map in parts (Dec 2026, quicker setup pages): each row, and the panel, apart from the frame around them, so a
  // redraw can put in just the rows that changed (drawNounMap) — a tap on ＋ Add rebuilt and laid out all ~3,000 squares.
  // nounMapInner is the whole of it, as one piece of HTML. Each part is trimmed: put in by outerHTML, its spaces would pile up.
  function nounMapInner() { return nounMapParts().html; }
  function nounMapParts() {
    { const mp = mapPrefs(); if (mp.hidden || mp.sortBy !== 'known') saveMapPrefs(Object.assign({}, mp, { hidden: false, sortBy: 'known' })); }   // most known first, always shown (Nov 2026)
    const p = mapPrefs(), dir = DIR_LABELS[mapDir(subject)].long;
    if (p.hidden) { const html = `<div class="theme-eyebrow map-eyebrow">↳ La mappa · every topic at a glance <button type="button" class="ghost" id="map-show">show</button></div>`; return { html, frame: html, parts: [] }; }
    const cfg = SUBJECTS[subject], sc = mapScope(subject), unit = sc.forms ? ' forms' : '';   // Conjugations: a square a form
    const inOrder = cfg.themes.map(t => scopeTopic(sc, t));
    const topics = p.sortBy === 'order' ? inOrder   // the most known at the top, unless you ask for the topics' own order
      : inOrder.map((x, i) => [x, i]).sort(([a, i], [b, j]) => b.pct - a.pct || i - j).map(([x]) => x);
    const open = topics.find(x => x.t.key === mapOpen) || null;
    const sq = c => `<i class="map-cell${c.seen ? '' : ' new'}${c.known ? ' known' : ''}${c.fade ? ' fading' : ''}${selectedNouns.has(sc.forms ? formVerb(c.key) : c.key) ? ' in' : ''}"${c.seen ? ` style="${mapCellStyle(c)}"` : ''} title="${escapeHTML(mapCellTitle(c))}"></i>`;
    const grouped = sc.forms && activePersons().length > 1;   // each verb's forms side by side (one person: a square a verb, as ever)
    const strip = x => grouped ? formVerbGroups(x).map(g => `<span class="map-verb">${g.cells.map(sq).join('')}</span>`).join('') : x.cells.map(sq).join('');
    const row = x => {
      const isOpen = open === x, inDeck = x.t.nouns.filter(k => selectedNouns.has(k)).length, added = inDeck === x.t.nouns.length && topicInHand(x.t);
      const subs = cfg.themes.filter(o => o.sub === x.t.key).length;   // a topic with rows inside it (da + persona): they show the squares, it adds them all
      return `
        <div class="map-row${isOpen ? ' open' : ''}${subs ? ' map-parent' : ''}${x.t.sub ? ' map-sub' : ''}${x.done ? ' done' : ''}" data-topic="${x.t.key}"${x.t.group ? ` data-group="${x.t.group}"` : ''}${x.t.sub ? ` data-sub="${x.t.sub}"` : ''}>
          <div class="map-line">
          <button type="button" class="map-head" aria-expanded="${isOpen}" aria-label="${escapeHTML(`${x.t.label}, ${x.t.en}: ${x.known} of ${x.cells.length}${unit} known (${mapTopicPct(x)})${x.done ? ', completo per ora' : ''}, ${x.tried.length} practised${x.fading.length ? `, ${x.fading.length} fading` : ''}${!subs && x.ways === 'open' ? `, Italian → English open${x.backKnown !== null ? `, ${x.backKnown} known that way` : ''}` : ''}${inDeck ? `, ${inDeck} in your deck` : ''}`)}">
            <span class="map-name"><span class="map-it">${x.t.label}</span><span class="map-en">${x.t.en}<span class="map-n"> · ${x.cells.length}${unit}</span></span>${mapNotesHTML(x)}${inDeck ? `<span class="map-indeck">● ${inDeck} in your deck</span>` : ''}</span>
            ${subs ? `<span class="map-strip map-subs-note" aria-hidden="true">${['', 'one', 'two', 'three', 'four', 'five', 'six'][subs] || subs} patterns ↓</span>` : `<span class="map-strip${grouped ? ' map-forms' : ''}" aria-hidden="true">${strip(x)}${mapBackLineHTML(x)}</span>`}
            ${mapScoreHTML(x)}
          </button>
          ${x.ripassa ? mapRipassaHTML(x, x.t.label) : ''}<button type="button" class="map-add${added ? ' in' : ''}" data-map-toggle="${x.t.key}" aria-pressed="${added}" title="${added ? `Take ${escapeHTML(x.t.label)} out of your deck` : `Put all ${x.t.nouns.length} of ${escapeHTML(x.t.label)} in your deck`}"><span class="map-card" data-n="${x.t.nouns.length}" aria-hidden="true"></span><span class="vh">${added ? '✓ In deck' : subs ? '＋ Add all' : '＋ Add'}</span></button>
          </div>
          ${isOpen ? `<div class="endings map-inline">${mapDetailHTML(x, false, sc.forms)}</div>` : ''}
        </div>`;
    };
    const parts = [], part = (id, html) => { parts.push([id, html.trim()]); return `<!--part:${id}-->`; }, rowPart = x => part(`row:${x.t.key}`, row(x));
    const frame = `
      <p class="vh map-dir">La mappa · ${SUBJECTS[subject].numeri ? (NUMERI_MODES[direction] || NUMERI_MODES['en-it']) : SUBJECTS[subject].pronomi ? (PRON_MODES[direction] || PRON_MODES['en-it']) : dir}</p>
      <div class="map-layout">
        <div class="map-rows${topics.some(x => x.ripassa) ? ' has-ripassa' : ''}">${cfg.themeGroups   // Possessivi (Nov 2026): Di chi? then Casi speciali, in teaching order — mio before loro
          ? cfg.themeGroups.map(([g, label, en]) => `<div class="map-group" data-group="${g}" data-label="${escapeHTML(label)}"><span class="map-group-name">${label}</span><span class="map-group-en">${en}</span></div>`
              + inOrder.filter(x => x.t.group === g).map(rowPart).join('')).join('')
          : topics.map(rowPart).join('')}${cfg.pronomi ? `<div class="map-group map-later"><span class="map-group-name">Più avanti</span><span class="map-group-en">later</span></div><p class="map-later-note"><em>Me lo, glielo</em> — the doubled forms come with the past tense: <em>gliel'ho detto</em>, I told him.</p>` : ''}</div>
        ${part('panel', `<aside class="endings map-panel" id="map-panel" data-panel-of="${open ? escapeHTML(open.t.key) : ''}" aria-label="${open ? escapeHTML(open.t.label) : 'The topic you open'}">${open ? mapDetailHTML(open, true, sc.forms) : mapProgressHTML()}</aside>`)}
      </div>`;
    const byId = new Map(parts);
    return { html: frame.replace(/<!--part:([^>]*?)-->/g, (m, id) => byId.get(id)), frame, parts };
  }
  // Since Dec 2026 the wide panel is fixed and scrolls inside itself (before, it stuck and moved with the page): a redraw
  // keeps its place while it shows the same topic (or story, or I progressi: data-panel-of, as drawn — the click handlers
  // change mapOpen before they redraw); one newly opened starts at its top.
  function keepPanelScroll(draw) {
    const was = document.getElementById('map-panel'), at = was ? was.scrollTop : 0, open = was ? was.dataset.panelOf : null;
    draw();
    const now = document.getElementById('map-panel');
    if (now && at && now.dataset.panelOf === open) now.scrollTop = at;
  }
  // The map, drawn (Dec 2026, quicker setup pages): drawNounMap draws it now, and does any redraw already asked for —
  // a tap on ＋ Add used to draw the whole map twice, in the tap and again on the next frame. What hasn't changed stays:
  // the same map is left be; with the same frame (rows in the same order), only the rows and the panel that changed are
  // put in, so the page lays out a row or two, not every square — and a button that had the focus keeps it.
  let mapRedraw = null;   // the redraw asked for: { id, raf }
  let mapDrawn = { box: null, html: '', frame: '', parts: new Map() };   // the map last drawn, and what it was drawn from
  function cancelMapRedraw() {
    if (!mapRedraw) return;
    if (mapRedraw.raf) cancelAnimationFrame(mapRedraw.id); else clearTimeout(mapRedraw.id);
    mapRedraw = null;
  }
  function drawNounMap(box = document.getElementById('noun-map')) {
    cancelMapRedraw();
    if (!box) return;
    const m = nounMapParts(), here = mapDrawn.box === box && !!box.firstChild;
    if (here && mapDrawn.html === m.html) return;
    if (!(here && mapDrawn.frame === m.frame && mapPatch(box, m.parts))) keepPanelScroll(() => { box.innerHTML = m.html; });
    mapDrawn = { box, html: m.html, frame: m.frame, parts: new Map(m.parts) };
    applyDockReach();
  }
  function mapPatch(box, parts) {   // the parts that changed, put in place of the old ones; false if one can't be found
    const changed = parts.filter(([id, html]) => mapDrawn.parts.get(id) !== html);
    const rows = box.querySelector('.map-rows'), live = new Map();
    if (rows) for (const el of rows.children) if (el.dataset && el.dataset.topic) live.set(`row:${el.dataset.topic}`, el);
    const panel = box.querySelector('#map-panel');
    if (panel) live.set('panel', panel);
    if (changed.some(([id]) => !live.has(id))) return false;
    const had = document.activeElement, keep = had && box.contains(had) ? mapFocusKey(had) : null;
    for (const [id, html] of changed) {
      if (id === 'panel') keepPanelScroll(() => { live.get(id).outerHTML = html; });
      else live.get(id).outerHTML = html;
    }
    if (keep && !box.contains(had)) { const back = box.querySelector(keep); if (back) back.focus({ preventScroll: true }); }
    return true;
  }
  function mapFocusKey(el) {   // the button the focus was on, found again in the redrawn row
    const q = (attr, v) => `[${attr}="${String(v).replace(/["\\]/g, m => `\\${m}`)}"]`;
    const b = el.closest('[data-map-toggle], [data-map-ripassa], [data-map-noun], [data-map-pick], [data-prog-play], [data-prog-person], [data-prog-range], [data-map-close]');
    if (b) for (const a of ['data-map-toggle', 'data-map-ripassa', 'data-map-noun', 'data-map-pick', 'data-prog-play', 'data-prog-person', 'data-prog-range']) if (b.hasAttribute(a)) return q(a, b.getAttribute(a));
    if (b) return '[data-map-close]';
    const row = el.closest('.map-head') && el.closest('.map-row');
    return row ? `.map-row${q('data-topic', row.dataset.topic)} .map-head` : null;
  }
  // The deck changed (a tap here, a pick button, the grid): redraw once, on the next frame
  function scheduleMapRefresh() {
    if (mapRedraw || !document.getElementById('noun-map')) return;
    const go = () => { mapRedraw = null; drawNounMap(); };
    const raf = typeof requestAnimationFrame === 'function' && typeof cancelAnimationFrame === 'function';
    mapRedraw = { raf, id: raf ? requestAnimationFrame(go) : setTimeout(go, 0) };
  }
  function wireNounMap(applyPick) {
    const box = document.getElementById('noun-map');
    if (!box) return;
    const refresh = () => drawNounMap(box);
    const setWords = keys => {   // words in or out, one by one: the topics in the deck stay as they are
      selectedNouns.clear();
      keys.forEach(k => selectedNouns.add(k));
      syncChipsToDeck();
      updateReadout();
      refresh();
    };
    const topicEdit = change => { change(); syncChipsToDeck(); updateReadout(); refresh(); };
    const mapPractise = keys => {   // a round of these words, and off you go — your deck stays as it was for afterwards
      const keepWords = [...selectedNouns], keepTopics = syncDeckTopics().slice();
      const forms = formsOn() && keys.some(k => String(k).includes('|'));   // Conjugations: these forms, of their verbs
      if (forms) formPick = new Set(keys);
      try {
        applyPick(forms ? [...new Set(keys.map(formVerb))] : keys);
        startGame();   // just these words — not the rest of the hand from other sections (Dec 2026)
      } finally { formPick = null; }
      selectedNouns.clear();
      keepWords.forEach(k => selectedNouns.add(k));
      deckTopics = keepTopics;
      syncChipsToDeck();
      updateReadout();
    };
    box.addEventListener('pointerover', e => {
      const hit = e.target.closest && e.target.closest('.prog-hit');
      if (hit) progShowTip(hit.closest('.prog-chart'), hit);
    });
    box.addEventListener('pointerout', e => {
      const chart = e.target.closest && e.target.closest('.prog-chart');
      if (chart && !chart.contains(e.relatedTarget)) progHideTip(chart);
    });
    box.addEventListener('click', e => {
      const rip = e.target.closest('[data-map-ripassa]');
      if (rip) {   // a topic's fading words (Nov 25)
        const th = themeByKey(rip.dataset.mapRipassa);
        if (th) mapPractise(scopeTopic(mapScope(), th).fading.map(c => c.key));
        return;
      }
      const tog = e.target.closest('[data-map-toggle]');
      if (tog) {   // a whole topic, in or out
        const th = themeByKey(tog.dataset.mapToggle);
        if (!th) return;
        topicEdit(() => (topicInHand(th) && topicComplete(th) ? topicsOut([th.key]) : topicsIn([th.key])));
        return;
      }
      const pr = e.target.closest('[data-prog-range]');
      if (pr) { saveMapPrefs({ progRange: pr.dataset.progRange }); refresh(); return; }
      const play = e.target.closest('[data-prog-play]');
      if (play) {   // I progressi's numbers: a round of those words
        const keys = progWords(play.dataset.progPlay);
        if (keys.length) mapPractise(keys);
        return;
      }
      const person = e.target.closest('[data-prog-person]');
      if (person) {   // Conjugations: a person's forms you're learning
        const keys = progWords('learning').filter(k => formPerson(k) === person.dataset.progPerson);
        if (keys.length) mapPractise(keys);
        return;
      }
      const head = e.target.closest('.map-head'), sort = e.target.closest('[data-map-sort]'), pick = e.target.closest('[data-map-pick]');
      const noun = e.target.closest('[data-map-noun]'), jump = e.target.closest('[data-map-open]');
      if (e.target.closest('#map-hide')) { saveMapPrefs({ hidden: true }); refresh(); renderHand(); return; }
      if (e.target.closest('#map-show')) { saveMapPrefs({ hidden: false }); refresh(); renderHand(); return; }
      if (sort) { saveMapPrefs({ sortBy: sort.dataset.mapSort }); refresh(); return; }
      if (e.target.closest('[data-map-close]')) { mapOpen = null; refresh(); syncRoute(); return; }
      if (head || jump) {
        const key = jump ? jump.dataset.mapOpen : head.closest('.map-row').dataset.topic;
        mapOpen = mapOpen === key && head ? null : key;
        refresh();
        syncRoute();
        const panel = document.getElementById('map-panel'), row = box.querySelector(`.map-row[data-topic="${mapOpen}"]`);
        const wide = panel && panel.offsetParent !== null && getComputedStyle(panel).display !== 'none';
        if (row && !wide && row.scrollIntoView) row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        return;
      }
      if (noun) {   // one noun in or out of the deck
        const k = noun.dataset.mapNoun, keys = new Set(selectedNouns);
        if (keys.has(k)) keys.delete(k); else keys.add(k);
        setWords([...keys]);
        return;
      }
      if (pick) {
        const t = SUBJECTS[subject].themes.find(x => x.key === mapOpen);
        if (!t) return;
        const x = scopeTopic(mapScope(), t);
        const what = pick.dataset.mapPick;
        if (what === 'unknown' || what === 'known') {   // the ones not yet known, or the ones you know, and off you go — your deck stays as it was for afterwards
          mapPractise((what === 'known' ? x.cells.filter(c => c.known) : mapNotKnown(x)).map(c => c.key));
          return;
        }
        if (what === 'all') topicEdit(() => topicsIn([t.key]));
        else if (what === 'none') topicEdit(() => topicsOut([t.key]));
      }
    });
  }

  // Same ranking as the verb sections' Weakest 10 button — mistakes ÷ (attempts + 2),
  // so one early slip doesn't outrank a long-running struggle — but only verbs with
  // mistakes, and ties broken A–Z so the list is stable. Follows the current direction.
  function weakestRanked(limit) {
    // Verbs smooth by attempts; nouns and adjectives rank by plain error rate — each
    // matching its section's Weakest 10 button
    const score = isVerbSubject() ? (s => s.wrong / (s.seen + 2)) : (s => s.wrong / s.seen);
    return nounData
      .map(n => ({ n, s: stats[n.noun] || { seen: 0, wrong: 0 } }))
      .filter(x => x.s.wrong > 0)
      .sort((a, b) => (score(b.s) - score(a.s)) || (b.s.wrong - a.s.wrong) || a.n.noun.localeCompare(b.n.noun))
      .slice(0, limit);
  }

  // The side column sticks while you scroll the verb grid. When it's taller than
  // the window, it sticks by its bottom edge instead, so the lower box is never hidden.
  function fitSidebar() {
    const side = document.querySelector('.setup-side');
    if (!side) return;
    const top = 20 + bandCover();   // clear of the heading above and the hand's dock and cards below (Dec 2026)
    side.style.top = `${Math.min(top, window.innerHeight - dockReach() - side.offsetHeight - 20)}px`;
  }
  window.addEventListener('resize', fitSidebar);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitSidebar);

  // ===== Audio: Italian text-to-speech, using the browser's own voices =====
  // Speech must start straight from a click or keypress (Safari and iOS insist),
  // so every speak() call below happens synchronously inside an event handler.
  const AUDIO_KEY = 'mazzo-audio-v1';
  const audioPrefs = { auto: true, voiceURI: null, rate: 0.9 };
  try { Object.assign(audioPrefs, JSON.parse(localStorage.getItem(AUDIO_KEY) || '{}')); } catch (e) { /* defaults */ }
  function saveAudioPrefs() {
    try { localStorage.setItem(AUDIO_KEY, JSON.stringify(audioPrefs)); } catch (e) { /* ignore */ }
  }
  function speechAvailable() {
    return typeof window.speechSynthesis !== 'undefined' && typeof window.SpeechSynthesisUtterance !== 'undefined';
  }
  function italianVoices() {
    if (!speechAvailable()) return [];
    try { return window.speechSynthesis.getVoices().filter(v => /^it([-_]|$)/i.test(v.lang || '')); } catch (e) { return []; }
  }
  // Prefer the higher-quality voices (macOS Enhanced/Premium, Google's), then it-IT
  function voiceScore(v) {
    return (/premium|enhanced|natural|neural/i.test(v.name) ? 4 : 0) + (/google/i.test(v.name) ? 2 : 0)
      + (/^it[-_]IT$/i.test(v.lang) ? 1 : 0) + (v.localService ? 0.5 : 0);
  }
  function chosenVoice() {
    const vs = italianVoices();
    if (!vs.length) return null;
    return vs.find(v => v.voiceURI === audioPrefs.voiceURI) || vs.slice().sort((a, b) => voiceScore(b) - voiceScore(a))[0];
  }
  function speak(text) {
    const v = chosenVoice();
    if (!v || !text) return false;
    try {
      window.speechSynthesis.cancel();   // never queue up behind an earlier card
      const u = new window.SpeechSynthesisUtterance(text);
      u.voice = v;
      u.lang = v.lang;
      u.rate = audioPrefs.rate;
      window.speechSynthesis.speak(u);
      return true;
    } catch (e) { return false; }
  }
  // Several pieces read one after the other — one cancel, then each in turn (Nov 2026: a word, then its example)
  function speakSeq(texts) {
    const v = chosenVoice(), list = texts.filter(Boolean);
    if (!v || !list.length) return false;
    try {
      window.speechSynthesis.cancel();
      for (const text of list) {
        const u = new window.SpeechSynthesisUtterance(text);
        u.voice = v;
        u.lang = v.lang;
        u.rate = audioPrefs.rate;
        window.speechSynthesis.speak(u);
      }
      return true;
    } catch (e) { return false; }
  }
  // What a card says once its answer shows: the word — and, for a story's word, the sentence you met
  // it in. Avverbi's examples are shown, not read (Dec 2026, Nassim: the word only, like everywhere else)
  function speakCard(card) { return speakSeq([sayText(card), card.example && (card.subject || subject) !== 'avverbi' ? card.example[0] : '']); }
  // The example, shown with the answer: the sentence with the word in bold, its English beneath
  function exampleHTML(card) {
    if (!card.example) return '';
    const [it, en] = card.example, word = String(card.exampleWord || card.italian).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const marked = escapeHTML(it).replace(new RegExp(`(^|[^\\p{L}])(${word})(?![\\p{L}])`, 'giu'), '$1<strong>$2</strong>');
    return `<div class="feedback-example"><span class="ex-it" lang="it">${marked}</span>${en ? ` <span class="ex-en">${escapeHTML(en)}</span>` : ''}</div>`;
  }
  // What a card says aloud: the Italian answer, with the pronoun for a conjugation
  function sayText(card) {
    const base = (isVerbSubject() && card.person) ? `${card.pronounLabel.split(' / ')[0]} ${card.italian}` : card.italian;
    return String(base).replace(/…/g, '').trim();
  }
  // ===== A spasso: out and about — listen only (Oct 2026) =====
  // Each card is read aloud, the Italian and then the English, five times over (the
  // number is a setting), then the next card; at the end of the deck it goes round
  // again, reshuffled, for as long as it's left on. Nothing to type or say, and nothing
  // is counted. Phones stop the browser's voice when the screen locks, so with the phone's
  // voice this keeps the screen awake; signed in, it plays recordings instead (see *A spasso,
  // recorded*, below). The screen is the card's back (see renderPassive).
  const PASSIVE_KEY = 'mazzo-passive-v1';   // { reps, slow } — this device only
  const passivePrefs = { reps: 5 };
  try { Object.assign(passivePrefs, JSON.parse(localStorage.getItem(PASSIVE_KEY) || '{}')); } catch (e) { /* defaults */ }
  delete passivePrefs.slow;   // Lento went in Dec 2026 (Nassim): one speed, so a deck's lines are made once
  function savePassivePrefs() {
    try { localStorage.setItem(PASSIVE_KEY, JSON.stringify(passivePrefs)); } catch (e) { /* ignore */ }
  }
  // The pauses (ms): Italian → English, before the next repeat, before the next card;
  // how long a line may take before we stop waiting for it
  const PASSIVE_GAPS = { itEn: 700, again: 1100, next: 1900, watchdogBase: 3500, watchdogPerChar: 160 };
  const PASSIVE_REPS_MAX = 10;   // the loop counts 1, 2 … 10, then back to 1
  let passive = null, passiveWakeLock = null;

  // An English voice for the English: British first, then the better-quality voices
  function englishVoice() {
    if (!speechAvailable()) return null;
    let vs = [];
    try { vs = window.speechSynthesis.getVoices().filter(v => /^en([-_]|$)/i.test(v.lang || '')); } catch (e) { /* none */ }
    if (!vs.length) return null;
    const score = v => (/^en[-_]GB$/i.test(v.lang) ? 3 : 0) + (/premium|enhanced|natural|neural/i.test(v.name) ? 4 : 0) + (/google/i.test(v.name) ? 1 : 0) + (v.localService ? 0.5 : 0);
    return vs.slice().sort((a, b) => score(b) - score(a))[0];
  }
  // A card's English, made to be read aloud: no slashes, dots or abbreviations
  // (Brackets aren't read out: "you (pl)" becomes "you all", and any other note in
  // brackets — (facts, how to), (formal), (f.), (of a room) — is left out)
  function spokenEnglish(text) {
    return String(text || '')
      .replace(/\byou \(pl\)/gi, 'you all')
      .replace(/\s*\([^)]*\)/g, '')
      .replace(/\b(he|she)\/(she|he)\b/gi, '$1 or $2')
      .replace(/\s+\/\s+/g, ', or ').replace(/\//g, ' or ')
      .replace(/\s*·\s*/g, ', ').replace(/…/g, '')
      .replace(/\s+([.,!?;:])/g, '$1')
      .replace(/\s{2,}/g, ' ').trim();
  }
  // The same cards a round would deal: the selection, the number, at random or most common first.
  // With max (A spasso), no more than that many, never splitting a verb's forms or a pair.
  function passiveDeck(max) {
    if (playableKeys().size === 0) return [];
    const pool = buildDeck(), cap = Math.min(effectiveDeckSize(), max || Infinity), take = max ? passiveCut : takeCards;
    if (capMode === 'frequent' && cap < pool.length) return inPlayOrder(shuffleDeck(take([...pool].sort((a, b) => compareFrequency(a.noun, b.noun)), cap)));
    return inPlayOrder(take(shuffleDeck(pool), cap));
  }
  // A spasso plays a small deck (Dec 2026, Nassim: it works better that way): at most
  // PASSIVE_MAX cards of the hand, at random — the first n, cut back to the end of a verb's
  // forms or a pair rather than through one (unless that would leave nothing)
  const PASSIVE_MAX = 10;
  function passiveCut(cards, n = PASSIVE_MAX) {
    const group = c => conjPerson(c) ? `v|${c.subject || subject}|${c.noun}` : (SUBJECTS[c.subject || subject] || {}).keepPairs ? `p|${pairOf(c)}` : null;
    const most = Math.min(n, cards.length);
    let k = most;
    while (k > 0 && k < cards.length && group(cards[k]) && group(cards[k]) === group(cards[k - 1])) k--;
    return cards.slice(0, k || most);
  }

  // ===== A spasso, recorded (Dec 2026) =====
  // Phones stop the browser's voice when the screen locks, but play real audio on. So when
  // you're signed in and the sync server can make recordings (Google Cloud Text-to-Speech),
  // each line is fetched once as MP3 — kept on this device too (Cache Storage) — and the round
  // is joined into one continuous track, pauses and all: a locked iPhone won't start a new
  // track, so there's never a next one to start. The track holds whole rounds (reshuffled)
  // until SPASSO.min seconds, never more than SPASSO.max, then loops. The lock screen shows the
  // card, with play, pause, previous and next (Media Session). Without recordings — signed
  // out, no key on the server, offline with lines never fetched — the phone's own voice, as
  // before; the tap primes it, so it can take over without another.
  const SPEECH_CACHE = 'mazzo-speech-v1';   // the lines, filed by language, speed and words (bump to fetch them afresh, say after a voice change)
  const SPASSO = { min: 45 * 60, max: 60 * 60, atOnce: 6, look: 8, enRate: 0.95, waits: 30, waitMs: 5000, repsWait: 900 };   // repsWait: after the last tap on the loop, the wait before the track is made again (taps from 4 to 7 make it once)   // waits: how often to wait out Google's per-minute limit (429) for one line, waitMs apart — 2½ minutes, past a whole minute's window even at a low limit
  const speechMem = new Map();   // this page's copies of the lines
  let speechOff = false;   // the server has no recordings (or refused): this page uses the phone's voice
  let speechBusy = 0, spassoAudio = null, spassoPrimeURL = null;
  const speechQueue = [];
  function speechReady() {
    return !speechOff && !!syncMeta().session && typeof window.fetch === 'function' && typeof window.Blob === 'function'
      && !!(window.URL && URL.createObjectURL) && typeof window.HTMLMediaElement === 'function';
  }
  const speechSlot = () => new Promise(r => { if (speechBusy < SPASSO.atOnce) { speechBusy++; r(); } else speechQueue.push(r); });
  const speechFree = () => { const next = speechQueue.shift(); if (next) next(); else speechBusy--; };
  // One line as MP3 bytes: this page's copy, the device's, or the server's (asked twice if it
  // stumbles; over Google's per-minute limit, asked again after a wait, up to SPASSO.waits
  // times); null for a line the server won't say (the track goes on without it)
  async function speechClip(lang, text, rate) {
    const key = `${lang}|${rate}|${text}`;
    if (speechMem.has(key)) return speechMem.get(key);
    const url = `${SYNC_URL}/v1/speech/${lang}/${rate}/${encodeURIComponent(text)}`;   // the cache's own address for the line
    let store = null;
    try { store = window.caches ? await window.caches.open(SPEECH_CACHE) : null; } catch (e) { store = null; }
    if (store) {
      try {
        const hit = await store.match(url);
        if (hit) { const b = new Uint8Array(await hit.arrayBuffer()); if (mp3Frames(b).frames.length) { speechMem.set(key, b); return b; } }
      } catch (e) { /* not kept */ }
    }
    if (speechOff) throw new Error('no-speech');
    let res = null;
    for (let fails = 0, waits = 0; ;) {
      let err = null;
      await speechSlot();
      try {
        const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
        const timer = ctrl ? setTimeout(() => ctrl.abort(), 20000) : null;
        try {
          res = await window.fetch(`${SYNC_URL}/v1/speech`, {
            method: 'POST', cache: 'no-store', signal: ctrl ? ctrl.signal : undefined,
            headers: { Authorization: `Bearer ${syncMeta().session}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ lang, text, rate })
          });
        } finally { if (timer) clearTimeout(timer); }
      } catch (e) { err = e; res = null; }
      finally { speechFree(); }
      if (res && res.status === 429 && waits++ < SPASSO.waits) { await new Promise(r => setTimeout(r, SPASSO.waitMs)); continue; }   // the slot is free meanwhile
      if ((err || res.status >= 500) && ++fails < 2) continue;
      if (err) throw err;
      break;
    }
    if ([401, 403, 404, 503].includes(res.status)) { speechOff = true; throw new Error('no-speech'); }
    if (res.status === 400) return null;
    if (!res.ok) throw new Error(`speech ${res.status}`);
    const b = new Uint8Array(await res.arrayBuffer());
    if (!mp3Frames(b).frames.length) throw new Error('speech: not MP3');
    speechMem.set(key, b);
    if (store) { try { await store.put(url, new Response(b, { headers: { 'Content-Type': 'audio/mpeg' } })); } catch (e) { /* storage full: this page keeps it */ } }
    return b;
  }

  // MP3, frame by frame (MPEG audio Layer III): enough to join lines into one track, time
  // them, and make silence to match. A tag in front (ID3) and an encoder's info frame
  // (Xing / Info / VBRI — it would tell a player the whole track is one line long) are left out.
  const MP3_KBPS = { 1: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], 2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160] };
  const MP3_HZ = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };
  function mp3Header(b, i) {
    if (i + 4 > b.length || b[i] !== 0xFF || (b[i + 1] & 0xE0) !== 0xE0) return null;
    const ver = (b[i + 1] >> 3) & 3, layer = (b[i + 1] >> 1) & 3, kbi = b[i + 2] >> 4, hzi = (b[i + 2] >> 2) & 3;
    if (ver === 1 || layer !== 1 || kbi === 0 || kbi === 15 || hzi === 3) return null;
    const mpeg1 = ver === 3, kbps = MP3_KBPS[mpeg1 ? 1 : 2][kbi], hz = MP3_HZ[ver][hzi], mono = (b[i + 3] >> 6) === 3;
    return { len: Math.floor((mpeg1 ? 144000 : 72000) * kbps / hz) + ((b[i + 2] >> 1) & 1), samples: mpeg1 ? 1152 : 576, hz,
             side: mpeg1 ? (mono ? 17 : 32) : (mono ? 9 : 17), crc: !(b[i + 1] & 1) };
  }
  function mp3Frames(b) {
    let i = 0, seen = 0, hz = 0, samples = 0;
    if (b.length > 10 && b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) i = 10 + ((b[6] & 127) << 21 | (b[7] & 127) << 14 | (b[8] & 127) << 7 | (b[9] & 127)) + (b[5] & 0x10 ? 10 : 0);   // ID3v2
    const frames = [], tag = (at, n) => String.fromCharCode(...b.subarray(at, at + n));
    while (i < b.length) {
      const h = mp3Header(b, i);
      if (!h || i + h.len > b.length) { if (frames.length) break; i++; continue; }   // junk before the first frame skipped; anything after the last (an ID3v1 tag) dropped
      const info = seen++ === 0 && (['Xing', 'Info'].includes(tag(i + 4 + (h.crc ? 2 : 0) + h.side, 4)) || tag(i + 36, 4) === 'VBRI');
      if (!info) { frames.push({ at: i, len: h.len }); samples += h.samples; hz = hz || h.hz; }
      i += h.len;
    }
    return { frames, hz, secs: hz ? samples / hz : 0, head: frames.length ? b.slice(frames[0].at, frames[0].at + 4) : null };
  }
  // A line ready for the track: its frames in one piece, and how long they play
  function mp3Line(b) {
    if (!b) return null;
    const m = mp3Frames(b), f = m.frames;
    if (!f.length) return null;
    const last = f[f.length - 1];
    return { bytes: b.subarray(f[0].at, last.at + last.len), secs: m.secs, head: m.head };
  }
  // Silence as frames like the line's (no data: a decoder plays zeros), to the nearest frame
  function mp3Silence(head, secs) {
    const b = Uint8Array.from(head);
    b[1] |= 1;   // no checksum
    b[2] &= ~2;   // no padding
    const h = mp3Header(b, 0), n = Math.max(0, Math.round(secs * h.hz / h.samples)), out = new Uint8Array(h.len * n);
    for (let k = 0; k < n; k++) out.set(b, k * h.len);
    return { bytes: out, secs: n * h.samples / h.hz };
  }
  const MP3_QUIET_HEAD = Uint8Array.of(0xFF, 0xF3, 0x44, 0xC4);   // MPEG-2 Layer III, 32 kbps, 24 kHz, mono

  // The audio element (one, kept): the track, and the lock screen's controls through it
  function spassoEl() {
    if (spassoAudio) return spassoAudio;
    const a = spassoAudio = document.createElement('audio');
    a.preload = 'auto';
    a.setAttribute('playsinline', '');
    const mine = () => passive && passive.mode === 'rec' && passive.track && a.src === passive.track.url ? passive : null;
    a.addEventListener('timeupdate', () => {
      const p = mine();
      if (!p) return;
      const t = a.currentTime;
      if (t + 1 < p.lastT) p.loops++;   // round to the start again
      p.lastT = t;
      spassoAt(t);
    });
    a.addEventListener('play', () => { const p = mine(); if (p && !p.playing) { p.playing = true; passiveShow(); } });
    a.addEventListener('pause', () => { const p = mine(); if (p && p.playing && !p.swapping) { p.playing = false; passiveShow(); } });
    a.addEventListener('error', () => { const p = mine(); if (p) { p.playing = false; passiveShow('The recording stopped — tap ▶ to carry on.'); } });
    return a;
  }
  function spassoPlay() {
    const p = passive, a = spassoEl(), src = a.src;
    let r;
    try { r = a.play(); } catch (e) { r = null; }
    if (r && r.catch) r.catch(e => {
      if (passive !== p || p.mode !== 'rec' || !p.track || src !== p.track.url || a.src !== src || (e && e.name === 'AbortError')) return;   // the prime's silence, or a track since replaced
      p.playing = false;
      passiveShow('Tap ▶ to start.');   // the browser wants a tap first
    });
  }
  // From the tap itself: the audio element plays (a moment of silence), so it may play the
  // track later; and the phone's voice says nothing, so it may take over without a tap
  function spassoPrime() {
    const a = spassoEl();
    a.loop = false;
    try {
      if (!spassoPrimeURL) spassoPrimeURL = URL.createObjectURL(new Blob([mp3Silence(MP3_QUIET_HEAD, 0.1).bytes], { type: 'audio/mpeg' }));
      a.src = spassoPrimeURL;
    } catch (e) { /* no blob */ }
    spassoPlay();
    if (chosenVoice()) {
      try { const u = new window.SpeechSynthesisUtterance(' '); u.volume = 0; window.speechSynthesis.speak(u); } catch (e) { /* no speech */ }
    }
  }
  // Lock screen: what's playing, and its buttons
  function spassoMedia(on) {
    const ms = navigator.mediaSession;
    if (!ms) return;
    const set = (action, fn) => { try { ms.setActionHandler(action, fn); } catch (e) { /* not this one */ } };
    set('play', on ? () => passiveResume() : null);
    set('pause', on ? () => passivePause() : null);
    set('previoustrack', on ? () => passiveSkip(-1) : null);
    set('nexttrack', on ? () => passiveSkip(1) : null);
    set('seekbackward', null);
    set('seekforward', null);
    if (!on) { try { ms.metadata = null; } catch (e) { /* ignore */ } }
  }
  function spassoMeta(card) {
    const ms = navigator.mediaSession;
    if (!ms || typeof window.MediaMetadata !== 'function' || !passive || passive.metaOf === card) return;
    passive.metaOf = card;
    try {
      ms.metadata = new window.MediaMetadata({ title: sayText(card), artist: card.english, album: 'A spasso · Il Mazzo',
        artwork: [{ src: new URL('icons/icon-512.png', location.href).href, sizes: '512x512', type: 'image/png' }] });
    } catch (e) { /* no lock-screen card */ }
  }

  // The track, from the card on screen: each card's lines and pauses as A spasso says them,
  // round after round (each reshuffled) until SPASSO.min, never past SPASSO.max
  async function spassoTrack(p, token) {
    const live = () => passive === p && p.build === token;
    const reps = passivePrefs.reps, itRate = audioPrefs.rate;
    const plan = [], pass0 = p.pass;
    let deck = p.cards, pass = pass0;
    const addPass = from => { deck.slice(from).forEach((card, k) => plan.push({ card, deck, i: from + k, pass })); };
    addPass(p.index);
    const lines = new Map(), clips = new Map(), first = p.cards[p.index];
    const linesOf = card => {
      if (!lines.has(card)) { if (card.subject) setCardContext(card.subject); lines.set(card, { it: sayText(card), en: spokenEnglish(card.english) }); }
      return lines.get(card);
    };
    const clip = (lang, text, rate) => {
      if (!text) return Promise.resolve(null);
      const k = `${lang}|${rate}|${text}`;
      if (!clips.has(k)) { const got = speechClip(lang, text, rate).then(mp3Line); got.catch(() => {}); clips.set(k, got); }
      return clips.get(k);
    };
    const want = e => { const l = linesOf(e.card); return [clip('it', l.it, itRate), clip('en', l.en, SPASSO.enRate)]; };
    const parts = [], marks = [], heard = new Set();
    let t = 0, gaps = null, passStart = 0;
    try {
      for (let j = 0; ; j++) {
        if (j >= plan.length) {   // the end of a round: another, reshuffled, until there's enough
          if (t >= SPASSO.min || t === passStart || pass - pass0 > 200) break;
          passStart = t; pass += 1; deck = inPlayOrder(shuffleDeck(deck)); addPass(0);
        }
        for (let k = j + 1; k < Math.min(plan.length, j + 1 + SPASSO.look); k++) want(plan[k]);   // the next few on their way
        const e = plan[j], [it, en] = await Promise.all(want(e));
        if (!live()) return null;
        heard.add(e.card);
        if (it) {
          if (!gaps) gaps = { itEn: mp3Silence(it.head, PASSIVE_GAPS.itEn / 1000), again: mp3Silence(it.head, PASSIVE_GAPS.again / 1000), next: mp3Silence(it.head, PASSIVE_GAPS.next / 1000) };
          for (let r = 0; r < reps; r++) {
            const at = { card: e.card, deck: e.deck, i: e.i, pass: e.pass, rep: r };
            marks.push({ ...at, t, phase: 'it' }); parts.push(it.bytes); t += it.secs;
            if (en) { parts.push(gaps.itEn.bytes); t += gaps.itEn.secs; marks.push({ ...at, t, phase: 'en' }); parts.push(en.bytes); t += en.secs; }
            const g = r < reps - 1 ? gaps.again : gaps.next;
            parts.push(g.bytes); t += g.secs;
          }
        }
        p.prepMsg = `Preparing the audio · ${Math.min(99, Math.floor(100 * Math.max(t / SPASSO.min, heard.size / p.cards.length)))}%`;
        if (p.preparing) passiveShow();
        if (t >= SPASSO.max) break;
      }
    } finally { if (first && first.subject) setCardContext(first.subject); }
    if (!marks.length) return null;
    return { url: URL.createObjectURL(new Blob(parts, { type: 'audio/mpeg' })), marks, secs: t, passes: pass - pass0 + 1 };
  }
  // Make the track (again, after a change of repeats or speed) and play it from its start
  async function spassoBuild() {
    const p = passive, token = ++p.build;
    p.preparing = true;
    p.prepMsg = 'Preparing the audio…';
    passiveShow();
    let track = null;
    try { track = await spassoTrack(p, token); } catch (e) { track = null; }
    if (passive !== p || p.build !== token) { if (track) URL.revokeObjectURL(track.url); return; }
    p.preparing = false;
    if (!track) { spassoFallback(); return; }
    const a = spassoEl(), old = p.track, playing = p.playing;
    p.swapping = true;
    p.track = track; p.loops = 0; p.lastT = 0; p.metaOf = null;
    a.loop = true;
    a.src = track.url;
    try { a.currentTime = 0; } catch (e) { /* not yet */ }
    if (old) URL.revokeObjectURL(old.url);
    p.playing = playing;
    p.swapping = false;
    spassoMedia(true);
    spassoAt(0, true);
    if (playing) spassoPlay();
    passiveWake(false);   // a recording plays on with the screen off
  }
  // No recordings: the phone's own voice, from the same card
  function spassoFallback() {
    const p = passive;
    spassoMedia(false);
    if (spassoAudio) { try { spassoAudio.pause(); spassoAudio.removeAttribute('src'); } catch (e) { /* ignore */ } }
    if (p.track) URL.revokeObjectURL(p.track.url);
    p.mode = 'voice'; p.track = null; p.phase = 'it'; p.rep = 0;
    if (!chosenVoice()) { p.playing = false; passiveShow('There’s no Italian voice on this device yet — see the note on voices below.'); return; }
    passiveWake(true);
    if (p.playing) passiveStep(); else passiveShow();
  }
  function spassoStop() {
    const p = passive;
    if (!p) return;
    p.build++;
    clearTimeout(p.repsTimer);
    spassoMedia(false);
    if (spassoAudio) { try { spassoAudio.pause(); spassoAudio.removeAttribute('src'); spassoAudio.load(); } catch (e) { /* ignore */ } }
    if (p.track) { URL.revokeObjectURL(p.track.url); p.track = null; }
  }
  // Where the track is: the card, the repeat and the line on screen and on the lock screen
  function spassoAt(t, force) {
    const p = passive;
    if (!p || !p.track) return;
    const m = p.track.marks;
    let lo = 0, hi = m.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (m[mid].t <= t + 1e-6) lo = mid; else hi = mid - 1; }
    const x = m[lo], pass = x.pass + p.loops * p.track.passes;
    const changed = force || p.cards !== x.deck || p.index !== x.i || p.rep !== x.rep || p.phase !== x.phase || p.pass !== pass;
    p.at = lo;
    p.cards = x.deck; p.index = x.i; p.rep = x.rep; p.phase = x.phase; p.pass = pass;
    if (x.card.subject) setCardContext(x.card.subject);
    if (changed) passiveShow();
    spassoMeta(x.card);
  }
  // ⏮ / ⏭: the start of the card before or after (round to the other end of the track)
  function spassoSkip(step) {
    const p = passive, m = p.track.marks, start = k => m[k].rep === 0 && m[k].phase === 'it';
    let k = p.at || 0;
    while (k > 0 && !start(k)) k--;
    if (step > 0) { k++; while (k < m.length && !start(k)) k++; if (k >= m.length) k = 0; }
    else { k--; if (k < 0) k = m.length - 1; while (k > 0 && !start(k)) k--; }
    const a = spassoEl();
    try { a.currentTime = m[k].t; } catch (e) { /* not ready */ }
    p.lastT = m[k].t;
    spassoAt(m[k].t);
  }

  async function passiveWake(on) {
    try {
      if (on && !passiveWakeLock && navigator.wakeLock && document.visibilityState === 'visible') {
        const lock = await navigator.wakeLock.request('screen');
        if (!passive || (passive.mode === 'rec' && !passive.preparing)) { lock.release(); return; }   // gone, or the recording already plays
        passiveWakeLock = lock;
        if (lock.addEventListener) lock.addEventListener('release', () => { if (passiveWakeLock === lock) passiveWakeLock = null; });
      } else if (!on && passiveWakeLock) {
        const lock = passiveWakeLock;
        passiveWakeLock = null;
        await lock.release();
      }
    } catch (e) { /* not allowed here, or not supported: the screen may sleep */ }
  }

  function startPassive(mixed) {
    const msg = document.getElementById('passive-msg'), rec = speechReady();
    if (!rec && !chosenVoice()) { if (msg) msg.textContent = 'There’s no Italian voice on this device yet — see the note on voices below.'; return; }
    const cards = Array.isArray(mixed) ? mixed : passiveDeck(PASSIVE_MAX);
    if (!cards.length) return;
    if (Array.isArray(mixed)) {   // the whole hand: back to this section afterwards, as after a mixed round
      Object.assign(subjectState[subject], { selected: selectedNouns, topics: deckTopics, capValue, capMode, direction });
      reviewReturn = subject;
      reviewMode = true;
    }
    stopListening();
    passive = { cards, index: 0, rep: 0, phase: 'it', playing: true, run: 0, pass: 1, timer: null, watchdog: null, current: null, hidden: false,
                mode: rec ? 'rec' : 'voice', build: 0, track: null, loops: 0, lastT: 0, at: 0 };
    container.dataset.view = 'passive'; syncPinnedChart(); syncRoute();
    renderPassive();
    passiveWake(true);   // while the recording is made (a page in the background may stall); let go once it plays
    try { window.speechSynthesis.cancel(); } catch (e) { /* no speech */ }
    if (rec) { spassoPrime(); spassoBuild(); return; }
    passiveStep();   // the first words start from the tap itself (iPhones insist)
  }
  function passiveStopTimers() {
    if (!passive) return;
    passive.run++;   // anything still on its way from the last line is ignored
    clearTimeout(passive.timer);
    clearTimeout(passive.watchdog);
    try { window.speechSynthesis.cancel(); } catch (e) { /* no speech */ }
  }
  function stopPassive() {
    if (!passive) return;
    passiveStopTimers();
    spassoStop();
    passive = null;
    passiveWake(false);
    showSetup();
  }

  // One line: the Italian or the English of the current card, in its own voice
  function passiveStep() {
    if (passive && passive.cards[passive.index] && passive.cards[passive.index].subject) setCardContext(passive.cards[passive.index].subject);   // a mixed hand: this card's section
    if (!passive || !passive.playing) return;
    clearTimeout(passive.timer);
    clearTimeout(passive.watchdog);
    const run = ++passive.run, card = passive.cards[passive.index], it = passive.phase === 'it';
    const text = it ? sayText(card) : spokenEnglish(card.english);
    const voice = it ? chosenVoice() : englishVoice();
    passiveShow();
    if (!voice || !text) { passiveAdvance(run); return; }   // no English voice: the Italian alone
    let began = false;
    try {
      const u = new window.SpeechSynthesisUtterance(text);
      u.voice = voice;
      u.lang = voice.lang;
      u.rate = it ? audioPrefs.rate : 0.95;
      u.onstart = () => { began = true; };
      const done = () => { if (passive && run === passive.run) { clearTimeout(passive.watchdog); passiveAdvance(run); } };
      u.onend = done;
      u.onerror = e => { if (!e || (e.error !== 'interrupted' && e.error !== 'canceled')) done(); };
      passive.current = u;   // held on to: some browsers drop the end of an utterance nobody references
      window.speechSynthesis.speak(u);
    } catch (e) { passivePause('The voice didn’t start — tap ▶ to carry on.'); return; }
    // A line that never says it ended: carry on if it was heard, pause if it never began
    passive.watchdog = setTimeout(() => {
      if (!passive || run !== passive.run) return;
      if (began) passiveAdvance(run);
      else passivePause('The voice didn’t start — tap ▶ to carry on.');
    }, PASSIVE_GAPS.watchdogBase + text.length * PASSIVE_GAPS.watchdogPerChar);
  }
  // After a line: the English, the next repeat, or the next card (at the end, round again)
  function passiveAdvance(run) {
    if (!passive || run !== passive.run || !passive.playing) return;
    let gap;
    if (passive.phase === 'it') { passive.phase = 'en'; gap = PASSIVE_GAPS.itEn; }
    else {
      passive.phase = 'it';
      passive.rep += 1;
      if (passive.rep < passivePrefs.reps) gap = PASSIVE_GAPS.again;
      else { passive.rep = 0; passiveMove(1); gap = PASSIVE_GAPS.next; }
    }
    passive.timer = setTimeout(passiveStep, gap);
  }
  function passiveMove(step) {
    let i = passive.index + step;
    if (i >= passive.cards.length) { i = 0; passive.pass += 1; passive.cards = inPlayOrder(shuffleDeck(passive.cards)); }   // round again, in a new order
    else if (i < 0) i = passive.cards.length - 1;
    passive.index = i;
  }
  function passivePause(msg) {
    if (!passive) return;
    if (passive.mode === 'rec') { passive.playing = false; if (spassoAudio) spassoAudio.pause(); passiveShow(msg); return; }
    passiveStopTimers();
    passive.playing = false;
    passive.phase = 'it';   // carry on from this card's Italian, at the same repeat
    passiveShow(msg);
  }
  function passiveResume() {
    if (!passive) return;
    passive.playing = true;
    if (passive.mode === 'rec') { if (passive.track) spassoPlay(); passiveShow(); return; }
    passiveStep();   // from the tap
  }
  function passiveSkip(step) {
    if (!passive) return;
    if (passive.mode === 'rec') { if (passive.track) spassoSkip(step); return; }
    passiveStopTimers();
    passive.rep = 0;
    passive.phase = 'it';
    passiveMove(step);
    if (passive.playing) passive.timer = setTimeout(passiveStep, 80);   // a moment after cancelling, or Chrome can drop the next line
    else passiveShow();
  }
  // The screen went off (or another app came up): the browser has stopped the voice; start
  // the card's Italian again when it's back
  document.addEventListener('visibilitychange', () => {
    if (!passive) return;
    if (passive.mode === 'rec') {   // a recording plays on; only while it's being made is the screen kept on
      if (document.visibilityState === 'hidden') passiveWakeLock = null;
      else if (passive.preparing) passiveWake(true);
      return;
    }
    if (document.visibilityState === 'hidden') {
      passiveWakeLock = null;   // the browser lets go of it when the page is hidden; ask again when it's back
      if (passive.playing) { passiveStopTimers(); passive.phase = 'it'; passive.hidden = true; }
    } else {
      passiveWake(true);
      if (passive.playing && passive.hidden) { passive.hidden = false; passiveStep(); }
    }
  });

  // The screen (Dec 2026, Nassim chose B2 of the canvas "Il Mazzo — A spasso as the card's back", TvC3ayGQdnA2VNbjkpMG12): the
  // card's back and nothing else — the English in its corner, the Italian large, the word's journey and its note, all with the
  // round's own styles (`.card .feedback`), in gold. Above the Italian, a dot for each repeat (filled as they're said) between
  // ⏮ and ⏭, quiet marks; play / pause a seal on the rule; the loop in the corner the number of repeats: each tap one more,
  // after 10 back to 1. No pocket lock and no note under it. The card number is a thin bar above (and read out, `.vh`).
  const PASSIVE_ICO = {
    prev: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 5v14"/><path d="M18 6l-8 6 8 6z"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M18 5v14"/><path d="M6 6l8 6-8 6z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 5.5v13a.8.8 0 0 0 1.2.7l10.4-6.5a.8.8 0 0 0 0-1.4L9.2 4.8A.8.8 0 0 0 8 5.5z"/></svg>',
    wait: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="6" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="18" cy="12" r="1.8"/></svg>',
    loop: '<svg viewBox="0 0 56 56" aria-hidden="true" focusable="false"><path d="M35.9 6.4A23 23 0 1 1 20.1 6.4"/><path d="M17.8 11.6L22 5.7L15 4"/></svg>',
    exit: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M9 16l-4-4 4-4M5 12h11"/></svg>'
  };
  function renderPassive() {
    if (passive && passive.cards[passive.index] && passive.cards[passive.index].subject) setCardContext(passive.cards[passive.index].subject);
    const cfg = SUBJECTS[subject];
    gameArea.innerHTML = `
      <div class="passive">
        <div class="passive-top">
          <div class="setup-eyebrow" data-gloss="a spasso">A spasso · ${escapeHTML(cfg.title)}</div>
          <button type="button" class="passive-end" id="passive-end" data-gloss="esci" title="Back to your cards">${PASSIVE_ICO.exit}<span>Esci</span></button>
        </div>
        <div class="passive-progress" aria-hidden="true"><span id="passive-progress"></span></div>
        <div class="card passive-card" id="passive-card">
          <div class="prompt passive-en" id="passive-en" lang="en"></div>
          <button type="button" class="passive-loop" id="passive-loop">
            <span class="passive-loop-ring">${PASSIVE_ICO.loop}<span class="passive-loop-n"><span aria-hidden="true">×</span><span id="passive-reps"></span></span></span>
            <span class="passive-loop-lbl" data-gloss="ripetizioni">ripetizioni</span>
          </button>
          <div class="feedback passive-back">
            <div class="feedback-body" id="passive-body">
              <div class="fb-head">
                <div class="passive-dots-row">
                  <button type="button" class="passive-skip" id="passive-prev" aria-label="Previous card" title="Previous card">${PASSIVE_ICO.prev}</button>
                  <span class="passive-dots" id="passive-dots" aria-hidden="true"></span>
                  <span class="vh" id="passive-rep"></span>
                  <button type="button" class="passive-skip" id="passive-next" aria-label="Next card" title="Next card">${PASSIVE_ICO.next}</button>
                </div>
                <div class="fb-word"><strong class="fb-answer passive-it" id="passive-it" lang="it"></strong></div>
                <button type="button" class="passive-play" id="passive-play"></button>
              </div>
            </div>
          </div>
        </div>
        <p class="vh" id="passive-where"></p>
        <p class="passive-msg" id="passive-msg" aria-live="polite"></p>
      </div>`;
    document.getElementById('passive-end').addEventListener('click', stopPassive);
    document.getElementById('passive-play').addEventListener('click', () => { if (passive.playing) passivePause(); else passiveResume(); });
    document.getElementById('passive-prev').addEventListener('click', () => passiveSkip(-1));
    document.getElementById('passive-next').addEventListener('click', () => passiveSkip(1));
    document.getElementById('passive-loop').addEventListener('click', passiveCycleReps);
    passive.shown = null;
    passiveShow();
  }
  // The loop: one more repeat a tap, and after the most, back to one. A recording is made again once the taps stop
  function passiveCycleReps() {
    const p = passive;
    if (!p) return;
    passivePrefs.reps = passivePrefs.reps >= PASSIVE_REPS_MAX ? 1 : Math.max(1, passivePrefs.reps + 1);
    savePassivePrefs();
    if (p.mode === 'rec') {
      clearTimeout(p.repsTimer);
      p.repsTimer = setTimeout(() => { if (passive === p && p.mode === 'rec') spassoBuild(); }, SPASSO.repsWait);   // the track made again, from this card
    } else if (p.rep >= passivePrefs.reps) p.rep = passivePrefs.reps - 1;
    passiveShow();
  }
  // Under the head: the word's journey, then its note with the example run on, as on a typed card's back (not folded: nothing to type)
  function passiveNotesHTML(card) {
    const line = (label, html) => html ? `<div class="fb-line ruled"><span class="fb-lbl" data-gloss="${label}">${label}</span>${html}</div>` : '';
    const lines = line('nota', card.note ? `<div class="feedback-note">${card.note} ${exampleHTML(card)}</div>` : exampleHTML(card));   // the example runs on (exampleRunOn)
    return originHTML(card) + (lines ? `<div class="fb-lines">${lines}</div>` : '');
  }
  // What's playing: the card, the repeat, where in the deck, and the play button
  function passiveShow(msg) {
    if (!passive) return;
    const card = passive.cards[passive.index], el = id => document.getElementById(id);
    if (!el('passive-it')) return;
    const it = sayText(card), en = card.english, itEl = el('passive-it');
    itEl.textContent = it;
    itEl.classList.toggle('fb-long', it.length > 16 && it.length <= 34);
    itEl.classList.toggle('fb-longer', it.length > 34);
    el('passive-en').textContent = en;
    itEl.classList.toggle('speaking', passive.playing && passive.phase === 'it');
    el('passive-en').classList.toggle('speaking', passive.playing && passive.phase === 'en');
    if (passive.shown !== card) {   // a new card: its journey and note
      passive.shown = card;
      const body = el('passive-body');
      [...body.children].slice(1).forEach(n => n.remove());
      body.insertAdjacentHTML('beforeend', passiveNotesHTML(card));
      el('passive-card').scrollTop = 0;
    }
    const reps = passivePrefs.reps, at = Math.min(passive.rep + 1, reps);
    el('passive-reps').textContent = reps;
    const loopLbl = `Repeats: ${reps}. Tap for ${reps >= PASSIVE_REPS_MAX ? 1 : reps + 1}`;
    el('passive-loop').setAttribute('aria-label', loopLbl);
    el('passive-loop').title = `Each card is said ${reps === 1 ? 'once' : `${reps} times`} — tap for one more (after ${PASSIVE_REPS_MAX}, back to 1)`;
    el('passive-dots').innerHTML = Array.from({ length: reps }, (_, i) => `<span class="passive-dot${i + 1 < at ? ' done' : i + 1 === at ? ' now' : ''}"></span>`).join('');
    el('passive-rep').textContent = `Ripetizione ${at} di ${reps}`;
    el('passive-where').textContent = `Carta ${passive.index + 1} di ${passive.cards.length} · giro ${passive.pass}`;
    el('passive-progress').style.width = `${(100 * (passive.index + 1)) / passive.cards.length}%`;
    const play = el('passive-play'), waiting = !!passive.preparing && !passive.track;
    const state = waiting ? 'wait' : passive.playing ? 'pause' : 'play';
    if (play.dataset.state !== state) {
      play.dataset.state = state;
      play.innerHTML = PASSIVE_ICO[state];
      const label = { wait: 'Preparing the audio', pause: 'Pause', play: 'Carry on' }[state];
      play.setAttribute('aria-label', label);
      play.title = label;
    }
    play.disabled = waiting;
    el('passive-msg').textContent = msg || (passive.preparing ? passive.prepMsg || '' : '');
  }

  const SPEAK_ICO = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6"/><path d="M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>';
  function speakBtnHTML() {
    return chosenVoice() ? `<button type="button" class="speak-btn" id="speak-btn" aria-label="Hear it again" title="Hear it again">${SPEAK_ICO}</button>` : '';
  }
  function wireSpeakBtn(card) {
    const b = document.getElementById('speak-btn');
    if (b) b.addEventListener('click', () => { speakCard(card); });
  }

  // Voice settings on the setup screen
  function renderAudioRow() {
    const el = document.getElementById('audio-row');
    if (!el) return;
    if (!speechAvailable()) {
      el.innerHTML = '<span>🔊 Spoken Italian isn\'t available in this browser.</span>';
      return;
    }
    const voices = italianVoices();
    if (!voices.length) {
      el.innerHTML = `<span>🔊 No Italian voice found on this device yet. On a Mac: System Settings → Accessibility → Spoken Content → click ⓘ next to System voice → Italiano, then download a Premium or Enhanced voice (older macOS: System voice menu → Manage Voices…). On an iPhone: Settings → Accessibility → Spoken Content → Voices → Italiano.</span>`;
      return;
    }
    const current = chosenVoice();
    el.innerHTML = `
      <label class="audio-auto"><input type="checkbox" id="audio-auto"${audioPrefs.auto ? ' checked' : ''}> 🔊 Read answers aloud</label>
      <span class="meta-sep">·</span>
      <label>Voice <select id="audio-voice">${voices.map(v => `<option value="${escapeHTML(v.voiceURI)}"${v === current ? ' selected' : ''}>${escapeHTML(v.name)}</option>`).join('')}</select></label>
      <span class="meta-sep">·</span>
      <label>Speed <select id="audio-rate">
        <option value="0.7"${audioPrefs.rate < 0.8 ? ' selected' : ''}>slow</option>
        <option value="0.9"${audioPrefs.rate >= 0.8 ? ' selected' : ''}>normal</option>
      </select></label>
      <button type="button" class="ghost" id="audio-test">▶ test</button>
    `;
    document.getElementById('audio-auto').addEventListener('change', e => { audioPrefs.auto = e.target.checked; saveAudioPrefs(); });
    document.getElementById('audio-voice').addEventListener('change', e => { audioPrefs.voiceURI = e.target.value; saveAudioPrefs(); speak('Ciao! Questa è la mia voce.'); });
    document.getElementById('audio-rate').addEventListener('change', e => { audioPrefs.rate = parseFloat(e.target.value); saveAudioPrefs(); speak('Piano, piano, si va lontano.'); });
    document.getElementById('audio-test').addEventListener('click', () => speak('Ciao! Questa è la mia voce.'));
  }
  // Some browsers (Chrome) load their voice list a moment after the page
  if (speechAvailable()) {
    try {
      window.speechSynthesis.getVoices();
      if (window.speechSynthesis.addEventListener) window.speechSynthesis.addEventListener('voiceschanged', renderAudioRow);
      else window.speechSynthesis.onvoiceschanged = renderAudioRow;
    } catch (e) { /* no voices */ }
  }

  // ===== Backup & restore =====
  // One JSON file holds every subject's progress (both directions), all word
  // associations and the last-used subject, so nothing is lost when the file is
  // renamed, moved or opened in another browser. Restoring replaces what's saved.
  const BACKUP_APP = 'il-mazzo';

  function storageKeys() {
    const keys = new Set([SUBJECT_KEY, AUDIO_KEY, RIPASSO_DIR_KEY, RACCONTI_WORDS_KEY, RACCONTI_READ_KEY, RACCONTI_WRITE_KEY, PATTERNS_KEY, VERB_PERSONS_KEY, LAST_DECK_KEY, HAND_KEY, FREE_LOOK_KEY, SCENE_KEY]);
    for (const s of Object.values(SUBJECTS)) {
      if (!s.statsKeys) continue;   // Presente: its parts' stores
      Object.values(s.statsKeys).forEach(k => { keys.add(k); keys.add(`${k}:srs`); if (s.map) keys.add(`${k}:hist`); });
      if (s.assocKey) keys.add(s.assocKey);   // the forms (forme) have none
    }
    return [...keys];
  }

  function buildBackup() {
    const data = {};
    for (const key of storageKeys()) {
      try {
        const v = localStorage.getItem(key);
        if (v !== null) data[key] = v;
      } catch (e) { /* storage unavailable */ }
    }
    return { app: BACKUP_APP, version: 1, savedAt: new Date().toISOString(), data };
  }

  function backupProgress() {
    const blob = new Blob([JSON.stringify(buildBackup(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `il-mazzo-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function pickBackupFile() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.addEventListener('change', () => {
      const file = input.files && input.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => restoreFromText(String(reader.result));
      reader.readAsText(file);
    });
    input.click();
  }

  // ===== Sync, part 1: what counts as progress, and how two copies of it merge =====
  // Each device keeps working from its own storage; syncing exchanges copies with a
  // small server. Merging is three-way: `base` is the copy both sides last agreed on,
  // so each side's changes since then can be told apart, and both kept:
  //  - Counters (seen/wrong, or the regular verbs' attempts/wrongs): new answers on
  //    both devices add up — casa seen 3 times, then twice more here and once there, is 6.
  //    With no shared starting point yet (a device's first sync) the larger count is
  //    kept instead: the same backup restored on two devices mustn't count twice.
  //  - Review schedules: per item, a change on one side wins; if both changed, the
  //    most recently answered wins (then the higher box).
  //  - Associations: per item, a change on one side wins; if both, this device's.
  //  - The story: a chapter read on either device counts; the best quiz score is kept.
  // A reset (or restoring a backup) can't be merged — it looks like data vanishing — so
  // it raises that key's epoch, and the copy with the higher epoch wins outright.
  //  - Which persons each verb section drills: per section, like associations.
  // Device settings (voice, speed, last section, review direction) don't sync.
  const SYNC_META_KEY = 'mazzo-sync-meta-v1';   // { epochs: { storage key: n } }
  const SYNC_BASE_KEY = 'mazzo-sync-base-v1';   // { storage key: { v, e } } as last agreed
  function syncedKeys() {
    const keys = new Map();
    for (const cfg of Object.values(SUBJECTS)) {
      if (!cfg.statsKeys) continue;
      for (const k of Object.values(cfg.statsKeys)) { keys.set(k, 'counters'); keys.set(`${k}:srs`, 'schedule'); if (cfg.map) keys.set(`${k}:hist`, 'history'); }
      if (cfg.assocKey) keys.set(cfg.assocKey, 'assoc');
    }
    keys.set(RACCONTI_WORDS_KEY, 'latest');   // the words you marked in the stories: each mark or unmark, the newer wins
    keys.set(RACCONTI_READ_KEY, 'latest');    // where you were in each story
    keys.set(RACCONTI_WRITE_KEY, 'write');    // each story written back from the English: every prova, paragraph by paragraph
    keys.set(PATTERNS_KEY, 'patterns');       // every pattern's tries, from every story
    keys.set(VERB_PERSONS_KEY, 'assoc');   // which persons each verb section drills
    keys.set(SAVED_DECK_KEY, 'latest');    // the saved deck: the newer snapshot wins
    keys.set(LAST_DECK_KEY, 'latest');     // L'ultimo mazzo: the round played last, on any device
    keys.set(FREE_LOOK_KEY, 'latest');     // the new words whose one free skip was taken, on any device
    keys.set(SCENE_KEY, 'scene');          // Le scene: what's named in each picture, since it was last started afresh
    return keys;
  }
  const syncIsObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const syncObj = v => (syncIsObj(v) ? v : {});
  // JSON with keys sorted: equal copies compare equal whatever order words were added in
  function syncStable(v) {
    if (Array.isArray(v)) return `[${v.map(syncStable).join(',')}]`;
    if (syncIsObj(v)) return `{${Object.keys(v).sort().map(k => `${JSON.stringify(k)}:${syncStable(v[k])}`).join(',')}}`;
    return JSON.stringify(v === undefined ? null : v);
  }
  const syncSame = (a, b) => syncStable(a) === syncStable(b);
  function syncMergeCounters(base, local, remote) {
    const shared = syncIsObj(base);
    base = syncObj(base); local = syncObj(local); remote = syncObj(remote);
    const out = {};
    for (const item of new Set([...Object.keys(local), ...Object.keys(remote)])) {
      const l = local[item], r = remote[item];
      if (!syncIsObj(l)) { if (syncIsObj(r)) out[item] = { ...r }; continue; }
      if (!syncIsObj(r)) { out[item] = { ...l }; continue; }
      const b = syncObj(base[item]), rec = {};
      for (const f of new Set([...Object.keys(l), ...Object.keys(r)])) {
        const lv = +l[f] || 0, rv = +r[f] || 0;
        rec[f] = shared ? rv + Math.max(0, lv - (+b[f] || 0)) : Math.max(lv, rv);
      }
      out[item] = rec;
    }
    return out;
  }
  // Per item: keep whichever side changed; when both did, `pick` decides
  function syncMergeItems(base, local, remote, pick) {
    base = syncObj(base); local = syncObj(local); remote = syncObj(remote);
    const out = {};
    for (const item of new Set([...Object.keys(base), ...Object.keys(local), ...Object.keys(remote)])) {
      const b = base[item], l = local[item], r = remote[item];
      const lChanged = !syncSame(l, b), rChanged = !syncSame(r, b);
      const v = !lChanged ? r : !rChanged ? l : pick(l, r);
      if (v !== undefined && v !== null) out[item] = v;
    }
    return out;
  }
  const syncNewerRecord = (l, r) => {
    if (!syncIsObj(l)) return r;
    if (!syncIsObj(r)) return l;
    const key = x => [x.l === null || x.l === undefined ? -1 : x.l, x.b || 0, x.d || 0];
    const [kl, kr] = [key(l), key(r)];
    for (let i = 0; i < 3; i++) if (kl[i] !== kr[i]) return kl[i] > kr[i] ? l : r;
    return l;
  };
  function syncMergeSchedule(base, local, remote) { return syncMergeItems(base, local, remote, syncNewerRecord); }
  function syncMergeAssoc(base, local, remote) { return syncMergeItems(base, local, remote, l => l); }
  const syncMergeLatest = (base, local, remote) => syncMergeItems(base, local, remote, (l, r) => ((syncObj(r).at || 0) > (syncObj(l).at || 0) ? r : l));
  // A story written back (Nov 30): every prova from either device is kept; within one, each paragraph keeps its first go (the
  // prova's score) and every go from both sides (its record); the prova's own fields (where you were, finished) come from
  // its newer copy — a finish on either side stays
  function syncMergeWrite(base, local, remote) {
    local = syncObj(local); remote = syncObj(remote);
    const out = {};
    for (const s of new Set([...Object.keys(local), ...Object.keys(remote)])) {
      const L = syncObj(local[s]), R = syncObj(remote[s]), lp = syncObj(L.prove), rp = syncObj(R.prove), prove = {};
      for (const id of new Set([...Object.keys(lp), ...Object.keys(rp)])) {
        const l = lp[id], r = rp[id];
        if (!syncIsObj(l) || !syncIsObj(r)) { prove[id] = syncIsObj(l) ? l : r; continue; }
        const newer = (+r.at || 0) > (+l.at || 0) ? r : l, a = syncObj(l.paras), b = syncObj(r.paras), paras = {};
        for (const p of new Set([...Object.keys(a), ...Object.keys(b)])) {
          const x = a[p], y = b[p];
          if (!syncIsObj(x) || !syncIsObj(y)) { paras[p] = syncIsObj(x) ? x : y; continue; }
          // the prova's score keeps the first go (the earlier, or the one edited since); every go from both is kept
          const first = (+x.at || 0) !== (+y.at || 0) ? ((+x.at || 0) < (+y.at || 0) ? x : y) : (+y.u || 0) > (+x.u || 0) ? y : x, goes = new Map();
          for (const g of [...(Array.isArray(x.goes) ? x.goes : [[x.at, x.ok ? 1 : 0]]), ...(Array.isArray(y.goes) ? y.goes : [[y.at, y.ok ? 1 : 0]])]) {
            if (Array.isArray(g)) goes.set(g[0], Math.max(goes.get(g[0]) || 0, g[1] ? 1 : 0));
          }
          paras[p] = { ...first, goes: [...goes].sort((m, n) => (+m[0] || 0) - (+n[0] || 0)) };
        }
        prove[id] = { ...newer, end: Math.max(+l.end || 0, +r.end || 0), paras };
      }
      const top = (+R.at || 0) > (+L.at || 0) ? R : L;
      out[s] = { ...top, prove };
    }
    return out;
  }
  // The patterns' tries: both devices' tries count, each once — tries are grouped by when and where they were made, and a
  // group on both sides keeps the copy with more right (a "mine was right too" since); the last 40 kept
  function syncMergePatterns(base, local, remote) {
    local = syncObj(local); remote = syncObj(remote);
    const out = {};
    for (const id of new Set([...Object.keys(local), ...Object.keys(remote)])) {
      const groups = new Map(), ex = new Map();
      for (const side of [syncObj(local[id]), syncObj(remote[id])]) {
        const mine = new Map();
        for (const t of Array.isArray(side.t) ? side.t : []) { const k = `${t[0]}|${t[2]}`; if (!mine.has(k)) mine.set(k, []); mine.get(k).push(t); }
        for (const [k, g] of mine) {
          const have = groups.get(k), right = x => x.filter(t => t[1]).length;
          if (!have || right(g) > right(have) || (right(g) === right(have) && g.length > have.length)) groups.set(k, g);
        }
        for (const x of Array.isArray(side.ex) ? side.ex : []) if (syncIsObj(x)) ex.set(`${x.at}|${x.w}`, x);
      }
      const t = [...groups.values()].flat().sort((a, b) => (+a[0] || 0) - (+b[0] || 0));
      out[id] = { t: t.slice(-40), ex: [...ex.values()].sort((a, b) => (+a.at || 0) - (+b.at || 0)).slice(-3) };
    }
    return out;
  }
  const SYNC_MERGERS = { counters: syncMergeCounters, schedule: syncMergeSchedule, assoc: syncMergeAssoc, latest: syncMergeLatest, history: (b, l, r) => syncMergeHistory(b, l, r), write: syncMergeWrite, patterns: syncMergePatterns, scene: syncMergeScenes };
  // Each side is { storage key: { v: value, e: epoch } }; returns the merged copy
  function syncMergeAll(base, local, remote) {
    base = syncObj(base); local = syncObj(local); remote = syncObj(remote);
    const out = {};
    for (const [key, kind] of syncedKeys()) {
      const L = local[key], R = remote[key], B = base[key];
      if (!L && !R) continue;
      const le = L ? +L.e || 0 : -1, re = R ? +R.e || 0 : -1;
      if (!L || !R || le !== re) { out[key] = le >= re ? L : R; continue; }
      const bv = B && (+B.e || 0) === le ? B.v : undefined;
      out[key] = { v: SYNC_MERGERS[kind](bv, L.v, R.v), e: le };
    }
    return out;
  }

  // The stores in a merged copy that differ from the server's — all a save needs to send
  function syncChanges(merged, remote) {
    const out = {};
    for (const [k, x] of Object.entries(syncObj(merged))) if (!syncIsObj(remote) || !remote[k] || !syncSame(x, remote[k])) out[k] = x;
    return out;
  }

  function syncReadJSON(k, fallback) {
    try { const o = JSON.parse(localStorage.getItem(k) || 'null'); return o === null ? fallback : o; } catch (e) { return fallback; }
  }
  function syncMeta() {
    const m = syncReadJSON(SYNC_META_KEY, {});
    return { ...syncObj(m), epochs: syncObj(syncObj(m).epochs) };
  }
  function syncSaveMeta(m) { try { localStorage.setItem(SYNC_META_KEY, JSON.stringify(m)); } catch (e) { /* storage full */ } }
  // This device's progress, ready to merge: every store with data, or with a raised epoch
  function syncLocalSnapshot() {
    const epochs = syncMeta().epochs, out = {};
    for (const key of syncedKeys().keys()) {
      const v = syncReadJSON(key, null), e = +epochs[key] || 0;
      if (v !== null || e > 0) out[key] = { v: v === null ? null : v, e };
    }
    return out;
  }
  // Write a merged copy back, then reload what the app holds in memory
  function syncApply(merged) {
    const meta = syncMeta();
    for (const [key, { v, e }] of Object.entries(syncObj(merged))) {
      if (!syncedKeys().has(key)) continue;
      try {
        if (v === null || v === undefined) localStorage.removeItem(key);
        else localStorage.setItem(key, JSON.stringify(v));
      } catch (err) { /* storage full */ }
      meta.epochs[key] = +e || 0;
    }
    syncSaveMeta(meta);
    raccontiRebuild();   // marks from another device: the stories' deck, rebuilt
    redrawSetup();
    sceneRefresh();   // a picture open: its names from the other device too
  }
  // A reset or restore here should win over other devices' copies at the next sync
  function syncMarkReset(keys) {
    const meta = syncMeta();
    for (const k of keys) if (syncedKeys().has(k)) meta.epochs[k] = (+meta.epochs[k] || 0) + 1;
    syncSaveMeta(meta);
    syncTouched();
  }

  // ===== Sync, part 2: recording to the server, signed in with Google =====
  // Invisible to the player once signed in — no status, no settings. Each device signs
  // in with Google once (the server checks the Google token and keeps a year-long
  // session); after that it syncs when the app opens, when the setup screen comes back
  // after practice, and when the tab is hidden — never in the middle of a round. Each
  // sync fetches the server's copy, merges (part 1), sends only what changed, and
  // retries if another device saved in between. Progress saved here while a sync was
  // in flight is layered on top of the merged copy, so no answer is lost or counted twice.
  const SYNC_URL = 'https://il-mazzo-sync.il-mazzo.workers.dev';
  // The built-in key used before sign-in existed: sent once at sign-in so the server
  // can move its progress to your account, after which it opens nothing
  const SYNC_LEGACY_KEY = 'lRdadfl9fkeJDf3Jz5LUlmAhwmSFphz6';
  const GIS_SRC = 'https://accounts.google.com/gsi/client';
  const syncState = { status: 'idle', detail: '', busy: false, pending: false, timer: null, legacy: false };
  let syncDirty = false;

  // A session — or, while the live server is still the one from before sign-in
  // existed, the old built-in key, so nothing stops syncing during the changeover
  function syncKey() { return syncMeta().session || (syncState.legacy ? SYNC_LEGACY_KEY : null); }
  async function syncRequest(method, path, key, body) {
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 12000) : null;
    try {
      const headers = {};
      if (key) headers.Authorization = `Bearer ${key}`;
      if (body) headers['Content-Type'] = 'application/json';
      const res = await fetch(SYNC_URL + path, {
        method, headers,
        body: body ? JSON.stringify(body) : undefined,
        cache: 'no-store',
        signal: ctrl ? ctrl.signal : undefined
      });
      let data = null;
      try { data = await res.json(); } catch (e) { /* no body */ }
      return { status: res.status, data };
    } finally { if (timer) clearTimeout(timer); }
  }
  // Called whenever progress is saved here
  function syncTouched() {
    syncDirty = true;
    if (container.dataset.view !== 'game') syncSoon(3000);
  }
  function syncSoon(delay = 800) {
    clearTimeout(syncState.timer);
    syncState.timer = setTimeout(() => { syncNow(); }, delay);
  }
  async function syncNow() {
    const key = syncKey();
    if (!key) return 'signed-out';
    if (container.dataset.view === 'game') { syncState.pending = true; return 'later'; }
    if (syncState.busy) { syncState.pending = true; return 'busy'; }
    syncState.busy = true;
    clearTimeout(syncState.timer);
    syncSetStatus('syncing');
    try {
      for (let attempt = 0; attempt < 5; attempt++) {
        const local = syncLocalSnapshot(), stamp = syncStable(local);
        const got = await syncRequest('GET', '/v1/progress', key);
        if (got.status === 404 && syncState.legacy && !syncMeta().session) {   // old server, nothing there yet
          const made = await syncRequest('POST', '/v1/space', key);
          if (made.status !== 201 && made.status !== 409) throw new Error(`create ${made.status}`);
          continue;
        }
        if (got.status === 401 || got.status === 404) { syncSignedOut(); return 'signed-out'; }
        if (got.status !== 200 || !got.data) throw new Error(`fetch ${got.status}`);
        const remote = got.data.items || {};
        const merged = syncMergeAll(syncReadJSON(SYNC_BASE_KEY, {}), local, remote);
        const changes = syncChanges(merged, remote);
        let version = got.data.version;
        if (Object.keys(changes).length) {
          const put = await syncRequest('PUT', '/v1/progress', key, { baseVersion: version, items: changes });
          if (put.status === 409) continue;   // another device saved first: merge again
          if (put.status === 401 || put.status === 404) { syncSignedOut(); return 'signed-out'; }
          if (put.status !== 200 || !put.data) throw new Error(`save ${put.status}`);
          version = put.data.version;
        }
        // The server now holds `merged`; anything saved here meanwhile goes on top of it
        const now = syncLocalSnapshot();
        const late = syncStable(now) !== stamp;
        const final = late ? syncMergeAll(local, now, merged) : merged;
        try { localStorage.setItem(SYNC_BASE_KEY, JSON.stringify(merged)); } catch (e) { /* storage full */ }
        if (!syncSame(final, now)) syncApply(final);
        syncSaveMeta({ ...syncMeta(), version, accountType: got.data.accountType, lastSync: Date.now(), ...(syncState.legacy ? { joined: true } : {}) });
        syncDirty = late;
        syncSetStatus('ok');
        return 'ok';
      }
      syncSetStatus('error', 'Another device kept saving at the same moment.');
      syncState.pending = true;
      return 'conflict';
    } catch (e) {
      syncSetStatus('offline');
      return 'offline';
    } finally {
      syncState.busy = false;
      if (syncState.pending && syncKey() && container.dataset.view !== 'game') { syncState.pending = false; syncSoon(1500); }
    }
  }
  // Sync when the setup screen comes back with something new, or now and then
  function syncOnSetup() {
    if (syncState.busy || !syncKey()) return;
    const last = syncMeta().lastSync || 0;
    if (syncDirty || syncState.pending || Date.now() - last > 60000) { syncState.pending = false; syncSoon(600); }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && syncDirty && syncKey() && container.dataset.view !== 'game') syncNow();
  });
  window.addEventListener('online', () => {
    if (!syncKey()) signinOffer();
    else if (syncDirty || syncState.status === 'offline') syncSoon(500);
  });
  // Nothing about syncing is ever shown: it just happens. The state is kept for the
  // tests, and for a look in the browser's console (`syncState`).
  function syncSetStatus(status, detail = '') {
    syncState.status = status;
    syncState.detail = detail;
  }
  function syncStart() {
    if (syncKey()) syncNow(); else signinOffer();
  }

  // ----- Signing in with Google: once per device -----
  // Shown only when the server can be reached and says which Google client to use;
  // offline, the app just works from this device's copy and offers sign-in later.
  async function signinOffer(message = '') {
    if (syncKey()) return;
    let r = null;
    try { r = await syncRequest('GET', '/v1/config'); } catch (e) { /* offline */ }
    if (r && r.status === 404 && !syncKey()) { syncLegacyStart(); return; }
    if (!r || r.status !== 200 || !r.data || !r.data.googleClientId || syncKey()) return;
    renderSigninGate(r.data.googleClientId, message);
  }
  // The live server predates sign-in: sync with the old built-in key, as before. A
  // device's first sync merges its progress in, ignoring resets made before joining.
  function syncLegacyStart() {
    syncState.legacy = true;
    const meta = syncMeta();
    if (!meta.joined) {
      syncSaveMeta({ ...meta, epochs: {} });
      try { localStorage.removeItem(SYNC_BASE_KEY); } catch (e) { /* ignore */ }
    }
    syncNow();
  }
  function syncSignedOut() {
    syncState.legacy = false;   // the server now expects a sign-in
    const meta = syncMeta();
    delete meta.session; delete meta.email; delete meta.accountType;
    syncSaveMeta(meta);
    syncSetStatus('signed-out');
    signinOffer('Please sign in again.');
  }
  // Account types (Dec 2026): the server says which this account is, at sign-in and at every sync; it's kept
  // with the session, so it holds offline. Anyone signed out, or of a type unknown here, is a 'user'.
  const ACCOUNT_TYPES = ['dev', 'user'];
  function accountType() {
    const type = syncMeta().accountType;
    return ACCOUNT_TYPES.includes(type) ? type : 'user';
  }
  // Who gets each restricted feature: { feature: [types] }. Ask canUse('feature') wherever it shows or starts;
  // one not listed here is for devs only. This only hides things (the code is public, and the type is in the
  // browser): what must really be kept from someone is refused by the Worker too.
  const FEATURE_ACCESS = {};
  function canUse(feature) {
    return (own(FEATURE_ACCESS, feature) ? FEATURE_ACCESS[feature] : ['dev']).includes(accountType());
  }
  // Your account (Nov 2026): one line at the foot of Da fare, once signed in — who, and signing out.
  function accountLineHTML() {
    const meta = syncMeta();
    if (!meta.session || !meta.email) return '';
    return `<div class="todo-account"><span>Signed in as <b>${escapeHTML(meta.email)}</b></span>
      <span class="todo-account-acts"><button type="button" class="ghost" id="signout-here">Sign out</button><button type="button" class="ghost" id="signout-everywhere">Sign out everywhere</button></span></div>`;
  }
  // Signing out: anything not yet in your account goes first (if it can't, you're asked), then the session
  // ends — on this device, or on every device — and this device's copy is cleared: it's safe in your account
  // and comes back when you sign in again, and the next person on this browser starts clean.
  function appReload() { try { location.reload(); } catch (e) { /* not in a browser */ } }
  async function syncSignOut(everywhere) {
    const token = syncMeta().session;
    if (!token) return;
    if (syncDirty || syncState.pending) { try { await syncNow(); } catch (e) { /* tried */ } }
    if ((syncDirty || syncState.pending) && !confirm("Some of your latest progress hasn't reached your account yet — there may be no connection. Sign out anyway? It will be lost on this device.")) return;
    try { await syncRequest('DELETE', everywhere ? '/v1/sessions' : '/v1/session', token); } catch (e) { /* no connection: the session lapses on its own; this device forgets it now */ }
    for (const k of syncedKeys().keys()) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }   // a Map: store → its kind
    [SYNC_META_KEY, SYNC_BASE_KEY].forEach(k => { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } });
    appReload();
  }
  function loadGoogleSignIn() {
    if (window.google && google.accounts && google.accounts.id) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = GIS_SRC;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('google sign-in'));
      document.head.appendChild(s);
    });
  }
  function signinMessage(text) {
    const el = document.getElementById('signin-msg');
    if (el) el.textContent = text;
  }
  // The landing page (Nov 2026): what someone who isn't signed in sees, instead of a sign-in card — direction A
  // of the canvas, "Il tavolo". Signing in is unchanged: Google's own button (under the headline and again in
  // the closing band), the allowed list, the same messages in #signin-msg. The sections and their counts come
  // from FAMILIES and each section's items, so the page stays true as words are added.
  const LANDING_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty'];
  function landingHTML() {
    const word = n => LANDING_WORDS[n] || String(n);
    const count = s => (SUBJECTS[s] && SUBJECTS[s].items ? SUBJECTS[s].items.length : 0).toLocaleString('en-GB');
    const COUNT = { numeri: '0 – 1,000,000', racconti: RACCONTI.length === 1 ? '1 story' : `${RACCONTI.length} stories` };
    const DESC = { adjectives: 'Gender and number, in all their forms', racconti: 'Short stories to read' };
    const label = s => SECTION_SHORT[s] || SUBJECTS[s].title;
    const sections = FAMILIES.reduce((n, f) => n + f.sections.length, 0);
    const families = FAMILIES.map(f => `
          <div class="landing-family">
            <div class="landing-family-head"><span class="landing-dot" style="background: ${f.color}"></span><div class="landing-family-name"><h3>${escapeHTML(f.name)}</h3></div></div>
            ${f.sections.map(s => `<div class="landing-row"><span class="landing-row-name">${escapeHTML(label(s))}</span><span class="landing-row-count">${COUNT[s] || count(s)}</span><span class="landing-row-desc">${escapeHTML(DESC[s] || SECTION_DESC[s] || '')}</span></div>`).join('')}
          </div>`).join('');
    const shade = ['var(--olive)', '#8a9a5b', '#c9a35a', 'var(--terracotta)'];
    const mapRow = (name, sub, parts) => {
      const sq = [];
      parts.forEach((n, i) => { for (let j = 0; j < n; j++) sq.push(`<span class="landing-sq" style="background: ${shade[i]}"></span>`); });
      while (sq.length < 50) sq.push('<span class="landing-sq untried"></span>');
      return `<div class="landing-map-row"><div><div class="landing-map-name">${name}</div><div class="landing-map-sub">${sub}</div></div><div class="landing-squares">${sq.join('')}</div></div>`;
    };
    const card = (rot, lift, z, dot, tag, word, en, bar, barColour, small) => `
            <div class="landing-card" style="transform: translateY(${lift}px) rotate(${rot}deg); z-index: ${z}">
              <div class="landing-card-tag"><span class="landing-dot" style="background: ${dot}"></span>${tag}</div>
              <div><div class="landing-card-word${small ? ' small' : ''}">${word}</div><div class="landing-card-en">${en}</div></div>
              <div class="landing-card-bar"><span style="width: ${bar}%; background: ${barColour}"></span></div>
            </div>`;
    const google = id => `<div class="landing-google" id="${id}"></div>`;
    return `
    <div class="landing-wrap landing-head">
      <div class="landing-brand"><span class="landing-wordmark">Il Mazzo</span><span class="landing-mono">Italian, one card at a time</span></div>
      <button type="button" class="landing-signin-top" data-landing-signin>Sign in</button>
    </div>
    <section class="landing-wrap landing-hero">
      <div class="landing-hero-text">
        <div class="landing-eyebrow">Italian flashcards</div>
        <h1 id="landing-title" tabindex="-1">Italian,<br>one card<br>at a time.</h1>
        <p class="landing-lede">Nouns with their articles, verbs in every person, numbers up to a million — and a daily review that brings each word back just before you’d forget it.</p>
        <div class="landing-cta">${google('signin-button')}<button type="button" class="landing-link" data-landing-how>See how it works</button></div>
        <p class="signin-msg" id="signin-msg" aria-live="polite"></p>
        <p class="landing-note">Private for now — sign in with an invited Google account.</p>
      </div>
      <div class="landing-fan" role="img" aria-label="A hand of five cards: la casa, parlare, bello, ventuno, Che ore sono?">${[
        card(-13, 21, 1, 'var(--olive)', 'Nouns', 'la casa', 'the house', 80, 'var(--olive)'),
        card(-6.5, 10, 2, 'var(--terracotta)', 'Verbs', 'parlare', 'io parlo · tu parli', 45, 'var(--gold)'),
        card(0, 0, 3, 'var(--olive)', 'Adjectives', 'bello', 'bella · belli · belle', 62, 'var(--olive)'),
        card(6.5, 10, 4, 'var(--olive)', 'Numbers', 'ventuno', '21', 30, 'var(--terracotta)'),
        card(13, 21, 5, 'var(--gold)', 'Phrases', 'Che ore sono?', 'what time is it?', 55, 'var(--gold)', true)].join('')}
      </div>
    </section>
    <div class="landing-band" id="landing-how">
      <section class="landing-wrap landing-section">
        <div class="landing-head-block"><div class="landing-eyebrow">How it works</div><h2>Pick, play, review.</h2></div>
        <div class="landing-steps">
          <div class="landing-step">
            <div class="landing-step-art" aria-hidden="true"><span class="landing-mini" style="transform: translateY(8px) rotate(-9deg)">il tempo</span><span class="landing-mini" style="z-index: 1">in famiglia</span><span class="landing-mini" style="z-index: 2; transform: translateY(8px) rotate(9deg)">0 – 100</span></div>
            <div class="landing-step-title"><span class="landing-step-num">01</span><h3>Pick your topics</h3></div>
            <p>Put whole topics in your hand — the weather, the family, numbers to a hundred — from any section, and play them together.</p>
          </div>
          <div class="landing-step">
            <div class="landing-step-art" aria-hidden="true">${['à', 'è', 'é', 'ì', 'ò', 'ù'].map(c => `<span class="landing-key${c === 'é' ? ' down' : ''}">${c}</span>`).join('')}</div>
            <div class="landing-step-title"><span class="landing-step-num">02</span><h3>Play a hand</h3></div>
            <p>Type the Italian with every accent one tap away, flip the card when you’d rather say it aloud, or listen and answer.</p>
          </div>
          <div class="landing-step">
            <div class="landing-step-art column" aria-hidden="true">
              <span class="landing-chip"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"></path><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"></path></svg><span class="landing-chip-name">Ripasso del giorno</span><span class="landing-chip-count">30</span></span>
              <span class="landing-squares row">${['var(--terracotta)', 'var(--terracotta)', '#c9a35a', '#c9a35a', '#c9a35a', '#8a9a5b', '#8a9a5b', 'var(--olive)', 'var(--olive)', 'var(--olive)'].map(c => `<span class="landing-sq big" style="background: ${c}"></span>`).join('')}</span>
            </div>
            <div class="landing-step-title"><span class="landing-step-num">03</span><h3>Review every day</h3></div>
            <p>Each day, Ripasso del giorno brings back up to thirty words — the ones you find hardest first — just before you’d forget them.</p>
          </div>
        </div>
      </section>
    </div>
    <section class="landing-wrap landing-section">
      <div class="landing-head-block"><div class="landing-eyebrow">What’s inside</div><h2>The whole deck.</h2><p class="landing-sub">${word(sections)} sections in ${word(FAMILIES.length).toLowerCase()} families — play one, or mix topics from all of them.</p></div>
      <div class="landing-families">${families}
      </div>
    </section>
    <div class="landing-band">
      <section class="landing-wrap landing-section landing-progress">
        <div class="landing-progress-text">
          <div class="landing-eyebrow">Your progress</div>
          <h2>Every word gets its own square.</h2>
          <p class="landing-sub">Every word you practise gets a square on its topic’s map, coloured from red to green by how often you get it right. A word only counts as known once you’ve got it right on three different days.</p>
          <div class="landing-legend"><span><span class="landing-sq" style="background: var(--olive)"></span>known</span><span><span class="landing-sq" style="background: #c9a35a"></span>learning</span><span><span class="landing-sq" style="background: var(--terracotta)"></span>often wrong</span><span><span class="landing-sq untried"></span>not tried</span></div>
        </div>
        <div class="landing-map" role="img" aria-label="An example map of the adjectives: the most common fifty mostly known, the next fifty half known, the next fifty barely started">
          <div class="landing-map-head"><span class="landing-map-title">Adjectives</span><span class="landing-mono">The map · English → Italian</span></div>
          ${mapRow('1–50', 'the 50 most common', [31, 8, 6, 2])}${mapRow('51–100', 'the next 50', [14, 9, 7, 4])}${mapRow('101–150', 'the next 50', [3, 4, 2, 1])}
        </div>
      </section>
    </div>
    <section class="landing-wrap landing-section">
      <div class="landing-head-block"><div class="landing-eyebrow">Wherever you are</div><h2>In your pocket, at your desk, on a walk.</h2></div>
      <div class="landing-features">
        <div class="landing-feature"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="13" height="9" rx="1.5"></rect><path d="M1 17.5h15"></path><rect x="17" y="8" width="6" height="12" rx="1.5"></rect><path d="M19.5 17.5h1"></path></svg><h3>Phone and computer</h3><p>Sign in once on each, and your progress follows you from one to the other.</p></div>
        <div class="landing-feature"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 2l20 20"></path><path d="M5.8 8.6A5.5 5.5 0 0 0 7 19.5h10.5"></path><path d="M10.4 5.1A5.5 5.5 0 0 1 17 9.5h.6a3.9 3.9 0 0 1 3.1 6.3"></path></svg><h3>No connection needed</h3><p>Once opened, Il Mazzo keeps working on the train or the plane, and catches up when you’re back online.</p></div>
        <div class="landing-feature"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 18v-6a9 9 0 0 1 18 0v6"></path><path d="M21 19a2 2 0 0 1-2 2h-1v-6h3z"></path><path d="M3 19a2 2 0 0 0 2 2h1v-6H3z"></path></svg><h3>Hands-free</h3><p>A spasso reads each card aloud, then its answer — for a walk, or the washing-up.</p></div>
      </div>
    </section>
    <div class="landing-end">
      <section class="landing-wrap landing-end-inner">
        <h2>Ready? Take a card.</h2>
        <p>Pick a topic and play your first hand. Your progress is kept in your Google account.</p>
        ${google('signin-button-end')}
        <p class="landing-note">Private for now — sign in with an invited Google account.</p>
      </section>
    </div>
    <div class="landing-wrap landing-foot"><span class="landing-mono">Il Mazzo · Italian, one card at a time</span><span>Your progress lives in your Google account. Signing out clears the device.</span></div>`;
  }
  function renderSigninGate(clientId, message = '') {
    let gate = document.getElementById('signin-gate');
    if (!gate) {
      gate = document.createElement('div');
      gate.id = 'signin-gate';
      gate.className = 'signin-gate landing';
      gate.setAttribute('role', 'dialog');
      gate.setAttribute('aria-modal', 'true');
      gate.setAttribute('aria-labelledby', 'landing-title');
      gate.innerHTML = landingHTML();
      closeItaliano();   // opened from a link: the landing page goes on top (Il mio italiano would sit over it)
      leavePercorso();   // and Il percorso
      document.body.appendChild(gate);
      document.documentElement.classList.add('landing-open');
      const app = document.getElementById('container');
      if (app) app.setAttribute('inert', '');   // the app behind waits: no tabbing or reading into it
      gate.querySelector('[data-landing-signin]').addEventListener('click', () => {   // Sign in, top right: Google's button, and its quick prompt
        const b = document.getElementById('signin-button');
        if (b && b.scrollIntoView) b.scrollIntoView({ behavior: 'smooth', block: 'center' });
        try { google.accounts.id.prompt(); } catch (e) { /* not loaded yet */ }
      });
      gate.querySelector('[data-landing-how]').addEventListener('click', () => {
        const how = document.getElementById('landing-how');
        if (how && how.scrollIntoView) how.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      try { document.getElementById('landing-title').focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    }
    signinMessage(message);
    loadGoogleSignIn().then(() => {
      google.accounts.id.initialize({ client_id: clientId, callback: signinWithGoogle, auto_select: true, cancel_on_tap_outside: false });
      for (const id of ['signin-button', 'signin-button-end']) {
        const el = document.getElementById(id);
        if (el) google.accounts.id.renderButton(el, { theme: 'outline', size: 'large', text: 'signin_with', shape: 'pill', width: 260 });
      }
      google.accounts.id.prompt();
    }).catch(() => signinMessage("Couldn't load Google sign-in — check your connection and reload."));
  }
  function closeSigninGate() {
    const gate = document.getElementById('signin-gate');
    if (gate) gate.remove();
    document.documentElement.classList.remove('landing-open');
    const app = document.getElementById('container');
    if (app) app.removeAttribute('inert');
  }
  async function signinWithGoogle(response) {
    signinMessage('Signing in…');
    let r = null;
    try { r = await syncRequest('POST', '/v1/session', null, { credential: response && response.credential, legacyKey: SYNC_LEGACY_KEY }); } catch (e) { /* offline */ }   // the old key, only for the one-time move: once moved, the server deletes that copy and the key opens nothing
    if (!r) { signinMessage("Couldn't reach the server — check your connection and try again."); return false; }
    if (r.status === 403) { signinMessage('This Il Mazzo is private.'); return false; }
    if (r.status !== 200 || !r.data || !r.data.token) { signinMessage("Sign-in didn't work — please try again."); return false; }
    // A first sign-in on this device: its progress is merged in (keeping the larger
    // counts, so a shared backup isn't counted twice), and earlier resets don't count
    const meta = syncMeta();
    delete meta.key; delete meta.joined;
    syncSaveMeta({ ...meta, session: r.data.token, email: r.data.email, accountType: r.data.accountType, epochs: {} });
    try { localStorage.removeItem(SYNC_BASE_KEY); } catch (e) { /* ignore */ }
    syncDirty = true;
    closeSigninGate();
    renderTableTabs();   // the account line, at the foot of Da fare
    await syncNow();
    return true;
  }

  // Validates the file, asks before overwriting, then reloads everything
  function restoreFromText(text) {
    let payload = null;
    try { payload = JSON.parse(text); } catch (e) { /* not JSON */ }
    if (!payload || payload.app !== BACKUP_APP || !payload.data || typeof payload.data !== 'object') {
      alert("That file isn't an Il Mazzo backup.");
      return false;
    }
    const known = new Set(storageKeys());
    const valid = (k, v) => {
      if (!known.has(k) || typeof v !== 'string') return false;
      if (k === SUBJECT_KEY) return !!SUBJECTS[v];
      if (k === RIPASSO_DIR_KEY) return !!DIR_LABELS[v];
      try { const o = JSON.parse(v); return !!o && typeof o === 'object'; } catch (e) { return false; }
    };
    const entries = Object.entries(payload.data).filter(([k, v]) => valid(k, v));
    if (!entries.length) {
      alert('That backup has nothing in it to restore.');
      return false;
    }
    const when = payload.savedAt ? new Date(payload.savedAt).toLocaleString() : 'an earlier session';
    if (!confirm(`Restore the progress and associations saved on ${when}? This replaces what's saved here now.`)) return false;
    try {
      for (const k of known) localStorage.removeItem(k);
      for (const [k, v] of entries) localStorage.setItem(k, v);
    } catch (e) {
      alert('Your browser blocked saving the restored data.');
      return false;
    }
    // A restore replaces everything, so it wins over other devices at the next sync
    syncMarkReset([...syncedKeys().keys()]);
    let saved = null;
    try { saved = localStorage.getItem(SUBJECT_KEY); } catch (e) { /* ignore */ }
    raccontiRebuild();
    loadHand();   // the backup's hand, if it has one
    applySubject(SUBJECTS[saved] ? saved : subject);
    showSetup();
    return true;
  }

  // ===== Game view =====
  const cardHTML = `
    <div class="card">
      <div class="card-corner streak-flag" id="streak-display"></div>
      <div class="card-corner right">№ <span id="cardnum">001</span></div>
      <button type="button" class="card-corner card-shuffle" id="reshuffle-btn" data-gloss="mescola"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 15.4-6.4L21 8M21 3v5h-5M21 12a9 9 0 0 1-15.4 6.4L3 16M3 21v-5h5"/></svg><span class="card-shuffle-word">Mescola</span></button>
      <div class="card-corner card-section" id="card-section"></div>
      <div class="card-new" id="card-new" hidden></div>
      <div class="verb-meta" id="verb-meta" style="display: none"></div>
      <div class="prompt" id="prompt"></div>
      <div class="natural-en" id="natural-en" hidden></div>
      <div class="pronoun-hint" id="pronoun-hint">+ articolo</div>
      <button type="button" class="card-speak" id="card-speak" aria-label="Hear the Italian" title="Hear the Italian" hidden>🔊</button>
      <span class="card-stamp" aria-hidden="true"></span>
      <div class="feedback hidden" id="feedback"></div>
    </div>
    <div class="input-row">
      <div class="answer-wrap" id="answer-wrap">
        <input type="text" class="answer" id="answer" placeholder="type the italian with article…" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" lang="it">
        <button type="button" class="mic-btn" id="mic-btn" data-gloss="parla" aria-pressed="false" aria-label="Parla — say the answer in Italian" title="Parla — say it in Italian (⇧ Enter)" hidden><svg class="mic-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></svg><span class="mic-label">Parla</span></button>
        <div class="kb-mirror" id="kb-mirror" aria-hidden="true"><span class="kb-line"></span></div>
      </div>
      <button type="button" class="submit" id="submit">Controlla</button>
    </div>
    <div class="answer-extras">
      <div class="accent-keys" role="group" aria-label="Accented letters"><button type="button" class="accent-key" data-ch="à" aria-label="Type à">à</button><button type="button" class="accent-key" data-ch="è" aria-label="Type è">è</button><button type="button" class="accent-key" data-ch="é" aria-label="Type é">é</button><button type="button" class="accent-key" data-ch="ì" aria-label="Type ì">ì</button><button type="button" class="accent-key" data-ch="ò" aria-label="Type ò">ò</button><button type="button" class="accent-key" data-ch="ù" aria-label="Type ù">ù</button><button type="button" class="accent-key" data-ch="'" aria-label="Type an apostrophe">’</button></div>
      <button type="button" class="ghost skip-btn" id="skip-btn">Salta</button>
    </div>
    <div class="speak-hint" id="speak-hint" aria-live="polite"></div>
  `;

  // ===== On a phone (Nov 2026) =====
  // The round's controls live behind ⋯ (a drawer; a sheet on a phone). Accent keys type into the
  // answer; taps on them, on Controlla and on Salta keep the keyboard up. With the keyboard up the
  // round gets compact (kb-open). The setup page's hand bar follows you once the table scrolls away.
  function lockAnswer(ans, on) {   // instead of disabled, which drops the focus — and with it a phone's keyboard
    if (!ans) return;
    ans.disabled = false;
    ans.classList.toggle('locked', !!on);
    ans.setAttribute('aria-readonly', on ? 'true' : 'false');
    if (on) ans.dataset.locked = '1'; else delete ans.dataset.locked;
  }
  // A long back scrolls inside the card: its foot fades (.scrolls) while there's more below — none when it all fits, none
  // once you've scrolled to the end (Dec 16 2026, Nassim: the fade says it scrolls). Checked as the card changes, as it
  // scrolls, as the window resizes and once the fonts are in. The card had a footer line repeating the retype hint until
  // Dec 2026 (Nassim: unnecessary — after a miss the box turns terracotta and the button says Riscrivi); the hint stays,
  // visually hidden, for screen readers
  const syncCardScroll = () => {
    const fb = document.getElementById('feedback');
    if (fb) { const more = !fb.classList.contains('hidden') && fb.scrollHeight - fb.scrollTop - fb.clientHeight > 2; if (fb.classList.contains('scrolls') !== more) fb.classList.toggle('scrolls', more); }
  };
  document.addEventListener('scroll', e => { if (e.target && e.target.id === 'feedback') syncCardScroll(); }, { capture: true, passive: true });
  window.addEventListener('resize', syncCardScroll);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(syncCardScroll, () => {});
  // Watching the whole game area also caught every redraw of the setup page, holding each old page until
  // the records were delivered — so it watches the round's card alone, and nothing on the setup page
  const scrollObserver = typeof MutationObserver === 'function' ? new MutationObserver(syncCardScroll) : null;
  let scrollWatched = null;
  function watchCardScroll() {
    if (!scrollObserver) return;
    // What's still waiting from the last card, dealt with now, as the observer would have (Dec 2026): a page that never
    // pauses between cards (the tests: 300 answers in one go) piled up thousands of records, each holding an old card
    if (scrollObserver.takeRecords().length) syncCardScroll();
    const card = container.dataset.view === 'game' ? gameArea.querySelector('.card:not(.card-ghost)') : null;
    if (card === scrollWatched) return;
    scrollObserver.disconnect();
    scrollWatched = card;
    if (card) scrollObserver.observe(card, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class'] });
  }
  // The band lies over the round (Dec 2026): it hangs from the header's rule and the veil dims everything below, so the card
  // never moves. Both read the header's place; each property is set on its own element, and only when it changes.
  const roundVeil = document.getElementById('round-veil');
  function placeRoundMenu() {
    const head = container.querySelector(':scope > header');
    if (!head) return;
    const set = (el, name, v) => { if (el.style.getPropertyValue(name) !== v) el.style.setProperty(name, v); };
    set(controlsEl, '--band-top', `${head.offsetTop + head.offsetHeight}px`);
    set(roundVeil, '--veil-top', `${Math.max(0, Math.round(head.getBoundingClientRect().bottom))}px`);
    const kb = container.classList.contains('own-kb') ? document.getElementById('mz-kb') : null;   // a phone's sheet covers the whole keyboard
    set(controlsEl, '--sheet-h', `${kb ? kb.offsetHeight : 0}px`);
  }
  function openRoundMenu() {   // typing carries on with it open: its buttons leave the answer box focused
    if (container.dataset.round !== '1' || container.dataset.view !== 'game') return;
    placeRoundMenu();
    container.classList.add('menu-open');
    document.getElementById('round-menu-btn').setAttribute('aria-expanded', 'true');
  }
  function closeRoundMenu() {
    if (!container.classList.contains('menu-open')) return;
    container.classList.remove('menu-open');
    document.getElementById('round-menu-btn').setAttribute('aria-expanded', 'false');
    const ans = document.getElementById('answer');
    if (container.dataset.view === 'game' && ans) ans.focus();   // straight back to typing
  }
  document.getElementById('round-menu-btn').addEventListener('click', () => (container.classList.contains('menu-open') ? closeRoundMenu() : openRoundMenu()));
  document.getElementById('change-btn').addEventListener('click', showSetup);   // Esci: back to your cards
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && container.classList.contains('menu-open')) { e.preventDefault(); closeRoundMenu(); } });
  roundVeil.addEventListener('click', closeRoundMenu);   // a tap on the dimmed round folds the band away
  const keepRoundMenuPlaced = () => { if (container.classList.contains('menu-open')) placeRoundMenu(); };
  window.addEventListener('resize', keepRoundMenuPlaced);
  window.addEventListener('scroll', keepRoundMenuPlaced, { passive: true });
  controlsEl.addEventListener('pointerdown', e => {   // a tap on the band's buttons leaves the answer box focused (the slider still takes it, to drag)
    if (document.activeElement && document.activeElement.id === 'answer' && e.target.closest('button')) e.preventDefault();
  });
  gameArea.addEventListener('pointerdown', e => {   // keep the keyboard up: taps in the round leave the answer box focused — only other text boxes take it
    if (!document.activeElement || document.activeElement.id !== 'answer') return;
    if (e.target.closest('input, textarea, select, a, [contenteditable="true"]')) return;
    e.preventDefault();
  });
  gameArea.addEventListener('beforeinput', e => { if (e.target && e.target.id === 'answer' && e.target.dataset.locked) e.preventDefault(); }, true);   // answered: no more typing till the next card
  gameArea.addEventListener('click', e => {
    const k = e.target.closest('.accent-key');
    if (!k) return;
    const a = document.getElementById('answer');
    if (!a || a.disabled || a.dataset.locked) return;
    const s = a.selectionStart == null ? a.value.length : a.selectionStart, en = a.selectionEnd == null ? a.value.length : a.selectionEnd;
    a.setRangeText(k.dataset.ch, s, en, 'end');
    a.dispatchEvent(new Event('input', { bubbles: true }));
    a.focus();
  });
  if (window.visualViewport) {   // the keyboard up: a compact round, the answer box in view
    const vv = window.visualViewport;
    vv.addEventListener('resize', () => {
      document.documentElement.style.setProperty('--vv-h', `${Math.round(vv.height)}px`);   // what's visible above the keyboard, for the card's height
      const open = container.dataset.view === 'game' && vv.height < window.innerHeight * 0.78;
      container.classList.toggle('kb-open', open);
      const a = document.getElementById('answer');
      if (open && a && document.activeElement === a && a.scrollIntoView) a.scrollIntoView({ block: 'nearest' });
    });
  }
  // ===== A newer version (Nov 2026) =====
  // A tab or a home-screen app can stay open for days, still running the version it loaded. Each release is
  // stamped (tools/stamp.sh) with the same mark here and in version.json, which the service worker never
  // caches; when they differ, a banner offers to reload. Checked a few seconds after opening, whenever the
  // page comes back into view, and every ten minutes while in view (where there's a service worker — a real
  // browser; the tests call checkForUpdate themselves).
  const BUILD = '2026-12-22T22:14Z';
  let updateDismissed = false;
  async function checkForUpdate() {
    if (updateDismissed || !/^https?:$/.test(location.protocol) || typeof fetch !== 'function') return;
    if (document.visibilityState && document.visibilityState !== 'visible') return;
    try {
      const r = await fetch(new URL('version.json', location.href).href, { cache: 'no-store' });
      if (!r.ok) return;
      const v = await r.json();
      const b = document.getElementById('update-banner');
      if (b && v && v.build && v.build !== BUILD) b.hidden = false;
    } catch (e) { /* offline, or no version file yet: nothing to say */ }
  }
  (() => {
    const b = document.getElementById('update-banner');
    if (b) {
      document.getElementById('update-reload').addEventListener('click', () => location.reload());
      document.getElementById('update-close').addEventListener('click', () => { updateDismissed = true; b.hidden = true; });
    }
    if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
    setTimeout(checkForUpdate, 4000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkForUpdate(); });
    setInterval(checkForUpdate, 10 * 60 * 1000);
  })();
  // ===== Il Mazzo's own keyboard on a phone (Nov 2026, canvas "its own keyboard", option A) =====
  // On a phone (≤600px, a touch screen) a typed round uses these keys instead of the phone's keyboard, so the
  // phone's keyboard — and iOS's ^ ˅ ✓ bar with it — never opens: the answer box only shows what's typed
  // (readonly, inputmode none, never focused). The keys write into it as typing would, nothing once it's
  // locked after an answer; the check key presses #submit (check, Avanti, Riscrivi).
  const ownKbQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(max-width: 600px) and (pointer: coarse)') : null;
  let ownKbForced = null;   // the tests: setOwnKeyboard(true)
  let kbMirrorWas = '';   // the answer box's text as last drawn (kbMirrorSync)
  function ownKb() { return ownKbForced !== null ? ownKbForced : !!(ownKbQuery && ownKbQuery.matches); }
  function syncOwnKeyboard() {
    const on = ownKb();
    container.classList.toggle('own-kb', on);
    sceneOwnKb(on);   // Le scene's answer box too
    const a = document.getElementById('answer');
    if (!a) return;
    wireAnswerBox(a);
    if (on) {
      a.setAttribute('readonly', ''); a.setAttribute('inputmode', 'none'); a.setAttribute('tabindex', '-1');
      if (!a.dataset.kbWired) { a.dataset.kbWired = '1'; a.addEventListener('focus', () => { if (ownKb()) a.blur(); }); }
      if (document.activeElement === a) a.blur();
    } else {
      a.removeAttribute('readonly'); a.removeAttribute('inputmode'); a.removeAttribute('tabindex');
    }
  }
  function setOwnKeyboard(on) { ownKbForced = on; syncOwnKeyboard(); syncBackFull(); }
  if (ownKbQuery && ownKbQuery.addEventListener) ownKbQuery.addEventListener('change', () => { syncOwnKeyboard(); syncBackFull(); });
  // ===== The card's back, the whole screen on a phone (Dec 2026, Nassim chose A, M2 and the swipe of the canvas
  // "Il Mazzo — the card's back on a phone", JCB1y5PkVnu9WekMjSPeQg) =====
  // Answered, with nothing left to type: the keys fold away but for the check key, which reads Avanti in the → key's place
  // (pulled in to the card's edge, clear of the screen's round corner), and the card takes the rest of the screen, its nota
  // open. After a miss the keys stay until the word is typed again; the moment it matches, the back opens (retypeDone).
  function setBackFull(on) {
    const was = container.classList.contains('back-full');
    if (on !== was) container.classList.toggle('back-full', on);
    if (on && !was) { const fb = document.getElementById('feedback'); if (fb) fb.querySelectorAll('.fb-line.fold').forEach(el => el.classList.add('open')); }   // the note shown whole
    document.querySelectorAll('#mz-kb .mz-go').forEach(b => { const l = on ? 'Avanti: the next card' : 'Check'; if (b.getAttribute('aria-label') !== l) b.setAttribute('aria-label', l); });
  }
  function syncBackFull() {
    const fb = document.getElementById('feedback');
    setBackFull(ownKb() && container.dataset.view === 'game' && answered && !mustRetype && !!fb && !fb.classList.contains('hidden'));
  }
  // The swipe: on the whole back, the card follows a sideways drag; let go far enough (or flicked) to the left and it's dealt
  // away, as Avanti does. Up and down still scroll the back; a drag to the right springs back.
  let swipe = null, swipedAt = 0, dealFrom = null;
  const swipeTransform = dx => { const x = dx > 0 ? dx * 0.35 : dx; return `translate(${Math.round(x)}px, ${Math.round(Math.abs(x) * 0.06)}px) rotate(${(x * 0.045).toFixed(2)}deg)`; };
  gameArea.addEventListener('pointerdown', e => {
    swipe = null;
    if (!container.classList.contains('back-full') || container.dataset.view !== 'game' || peekAt >= 0 || e.button > 0) return;
    const card = gameArea.querySelector('.card:not(.card-ghost):not(.card-peek)');
    if (!card || !card.contains(e.target) || e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    swipe = { card, id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, lt: e.timeStamp, dx: 0, v: 0, on: false };
  });
  gameArea.addEventListener('pointermove', e => {
    const s = swipe;
    if (!s || e.pointerId !== s.id) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (!s.on) {
      if (Math.abs(dy) > 12 && Math.abs(dy) >= Math.abs(dx)) { swipe = null; return; }   // reading down the back
      if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
      s.on = true;
      try { s.card.setPointerCapture(e.pointerId); } catch (err) { /* not a real pointer (the tests) */ }
    }
    const dt = e.timeStamp - s.lt;
    if (dt > 0) s.v = (e.clientX - s.lx) / dt;
    s.lx = e.clientX; s.lt = e.timeStamp; s.dx = dx;
    s.card.style.transform = swipeTransform(dx);
  });
  const endSwipe = (e, cancelled) => {
    const s = swipe;
    if (!s || e.pointerId !== s.id) return;
    swipe = null;
    if (!s.on) return;
    swipedAt = Date.now();   // the click that ends a drag is not a tap
    const from = s.card.style.transform;
    s.card.style.transform = '';
    const far = s.dx < -Math.max(70, (s.card.offsetWidth || 360) * 0.25), flicked = s.dx < -30 && s.v < -0.45;
    if (!cancelled && (far || flicked) && answered && !mustRetype && container.classList.contains('back-full')) {
      dealFrom = from;   // the dealt card leaves from where the finger let it go
      try { handleSubmit(); } finally { dealFrom = null; }
      return;
    }
    const still = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (from && !still && typeof s.card.animate === 'function') s.card.animate([{ transform: from }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
  };
  gameArea.addEventListener('pointerup', e => endSwipe(e, false));
  gameArea.addEventListener('pointercancel', e => endSwipe(e, true));
  gameArea.addEventListener('click', e => { if (Date.now() - swipedAt < 400) { e.stopPropagation(); e.preventDefault(); } }, true);
  // A tap you can see and feel (Nov 2026). The key sinks and, for a letter, pops up above the finger
  // (the finger hides it), held at least 80 ms so a quick tap still shows. And a light tick:
  // navigator.vibrate where there is one (Android); an iPhone's Safari ticks when a switch-style
  // checkbox flips (recent iOS), so a hidden one is flipped — not promised by Apple, so the look matters
  // most. A phone only buzzes for a real tap: on the first tap after a pause the tick waits for the lift.
  const hapticSwitch = (() => {
    const label = document.createElement('label');
    label.setAttribute('aria-hidden', 'true');
    label.className = 'haptic-switch';
    const input = document.createElement('input');
    input.type = 'checkbox'; input.setAttribute('switch', ''); input.tabIndex = -1;
    label.appendChild(input);
    document.body.appendChild(label);
    return label;
  })();
  let tickPending = false;
  function keyTick() {
    try {
      if (typeof navigator.vibrate === 'function' && navigator.vibrate(8)) return;
      hapticSwitch.click();
    } catch (e) { /* no tick: the look is enough */ }
  }
  function pressKey(b) {
    b.classList.add('down');
    b.dataset.downAt = String(Date.now());
    if (navigator.userActivation && !navigator.userActivation.isActive) tickPending = true;   // no tap yet to buzz for: tick on the lift
    else keyTick();
  }
  function releaseKey(b) {   // the key comes back up, held at least 120 ms so a quick tap still shows (Dec 2026, C: was 80)
    const held = Date.now() - Number(b.dataset.downAt || 0);
    setTimeout(() => b.classList.remove('down'), Math.max(0, 120 - held));
  }
  function kbType(ch) {
    if (container.dataset.view === 'racconto') { rcwKbType(ch); return; }   // writing a story back (Nov 30)
    if (container.dataset.view === 'scena') { sceneType(ch); return; }   // naming a thing in Le scene (Dec 2026)
    const a = document.getElementById('answer');
    if (!a || a.dataset.locked || a.disabled || container.dataset.view !== 'game') return;
    a.value = ch === 'del' ? a.value.slice(0, -1) : ch === 'delword' ? a.value.replace(/\S+\s*$|\s+$/, '') : a.value + ch;
    a.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function kbPress(k) {   // a key's work: the check key presses the view's own check button
    if (k === 'go') { const v = container.dataset.view, s = document.getElementById(v === 'racconto' ? 'rcw-go' : v === 'scena' ? 'sc-go' : 'submit'); if (s) s.click(); return; }
    kbType(k === 'space' ? ' ' : k);
  }
  // ===== The keys under your thumbs (Dec 2026, Nassim chose A2, C and F of the canvas "Il Mazzo — the keys under your
  // thumbs", 2t17bhWEkYjsVAYfX7rSMf) =====
  // Letters used to type on the click, so a tap that slid a few pixels as it lifted typed nothing, a second thumb landing
  // could cancel the first, and the gaps and edges (a fifth of the keyboard) caught nothing. Now (A2) a letter types when the
  // finger lifts, on the key it's on by then: the balloon follows a slide, so a near miss can be put right before it counts.
  // Every point belongs to the nearest key, each catching 4px lower than it's drawn (where a thumb lands). Each finger is
  // its own: a second one landing types the first at once. A slide moves only between letters (never onto ⌫, spazio or the
  // check key, which stay the key first touched); slid well off the keyboard, the lift types nothing. F: ⌫ works on the
  // touch and, held, keeps going: letters, then whole words. The click that follows a finger's lift is ignored; a click with
  // no finger (the tests, a hardware key) still presses.
  const KB_LEAN = 4, KB_HOLD = 420, KB_REPEAT = 75, KB_WORDS_AFTER = 8, KB_WORD_REPEAT = 220;
  let kbTouch = null, kbPointerAt = 0, kbRepeat = null;
  const kbIsLetter = b => !['del', 'space', 'go'].includes(b.dataset.k);
  function kbKeys() {   // the keys on show and their boxes; on the whole back only Avanti
    const backFull = container.classList.contains('back-full');
    return [...document.querySelectorAll('#mz-kb [data-k]')].filter(b => !backFull || b.classList.contains('mz-go'))
      .map(b => ({ b, r: b.getBoundingClientRect() })).filter(k => k.r.width > 0 && k.r.height > 0);
  }
  function kbNearest(keys, x, y) {
    let best = null, bd = Infinity;
    const py = y - KB_LEAN;
    for (const k of keys) {
      const dx = Math.max(k.r.left - x, 0, x - k.r.right), dy = Math.max(k.r.top - py, 0, py - k.r.bottom), dd = dx * dx + dy * dy;
      if (dd < bd) { bd = dd; best = k; }
    }
    return best && { b: best.b, d: Math.sqrt(bd) };
  }
  function kbStopRepeat() { if (kbRepeat) { clearTimeout(kbRepeat); kbRepeat = null; } }
  function kbStartRepeat(b) {
    kbStopRepeat();
    kbPress('del');
    let n = 0;
    const step = () => {
      if (!kbTouch || kbTouch.b !== b) { kbRepeat = null; return; }
      const words = ++n > KB_WORDS_AFTER && container.dataset.view === 'game';
      kbType(words ? 'delword' : 'del');
      kbRepeat = setTimeout(step, words ? KB_WORD_REPEAT : KB_REPEAT);
    };
    kbRepeat = setTimeout(step, KB_HOLD);
  }
  function kbCommit(t) {
    if (kbTouch === t) kbTouch = null;
    if (t.b) releaseKey(t.b);
    if (!t.b || t.off) return;
    if (t.b.dataset.k === 'del') { kbStopRepeat(); return; }   // ⌫ worked on the touch
    kbPress(t.b.dataset.k);
  }
  (() => {
    const kb = document.getElementById('mz-kb');
    if (!kb) return;
    const at = e => typeof e.clientX === 'number' && typeof e.clientY === 'number';
    kb.addEventListener('pointerdown', e => {
      if (e.button > 0) return;
      let b = null, keys = [];
      if (at(e)) keys = kbKeys();
      if (keys.length) {
        const n = kbNearest(keys, e.clientX, e.clientY);
        if (n && !(container.classList.contains('back-full') && n.d > 10)) b = n.b;   // the whole back: Avanti itself, nothing round it
      } else b = e.target.closest && e.target.closest('[data-k]');   // no boxes to measure (the tests): the key touched
      if (!b) return;
      e.preventDefault();   // no focus, no selection
      kbPointerAt = Date.now();
      if (kbTouch) kbCommit(kbTouch);   // a second finger: the first one's letter now
      kbTouch = { id: e.pointerId, b, letters: keys.filter(k => kbIsLetter(k.b)), box: kb.getBoundingClientRect() };
      pressKey(b);
      if (b.dataset.k === 'del') kbStartRepeat(b);
    });
    kb.addEventListener('pointermove', e => {
      const t = kbTouch;
      if (!t || e.pointerId !== t.id || !kbIsLetter(t.b) || !t.letters.length || !at(e)) return;
      const off = e.clientY < t.box.top - 28 || e.clientY > t.box.bottom + 28 || e.clientX < t.box.left - 28 || e.clientX > t.box.right + 28;
      const n = off ? null : kbNearest(t.letters, e.clientX, e.clientY);
      if (off !== !!t.off) { t.off = off; t.b.classList.toggle('down', !off); }   // slid away: no key, nothing on the lift
      if (n && n.b !== t.b) { t.b.classList.remove('down'); t.b = n.b; n.b.classList.add('down'); n.b.dataset.downAt = String(Date.now()); }
    });
    kb.addEventListener('pointerup', e => {
      const t = kbTouch;
      if (!t || e.pointerId !== t.id) return;
      kbPointerAt = Date.now();
      if (tickPending) { tickPending = false; keyTick(); }   // the lift is a tap a phone will buzz for
      kbCommit(t);
    });
    kb.addEventListener('pointercancel', e => {
      const t = kbTouch;
      if (!t || e.pointerId !== t.id) return;
      kbTouch = null; kbStopRepeat(); releaseKey(t.b);
    });
    kb.addEventListener('click', e => {
      const b = e.target.closest('[data-k]');
      if (!b || Date.now() - kbPointerAt < 800) return;   // a finger's press: done on the lift
      if (tickPending) { tickPending = false; keyTick(); }
      kbPress(b.dataset.k);
    });
  })();
  // C, and a box that looks live (Dec 2026, Nassim: make it obvious the answer box is selected, a flashing cursor). With Il
  // Mazzo's keys the answer box is never focused (so the phone's keyboard stays away), so it showed no cursor. #kb-mirror,
  // laid over it, shows what's typed: bigger, each new letter landing with a gold flash, a blinking cursor after it; the box
  // itself is outlined as a focused one is. The input keeps the value (its own text drawn clear). Every write to its value
  // redraws the mirror (a setter on the element), so nothing that sets it can leave the two apart. A round writes its
  // markup afresh, so each new answer box is wired by wireAnswerBox (from syncOwnKeyboard, which render calls).
  function kbMirrorSync(force) {
    const m = document.getElementById('kb-mirror'), a = document.getElementById('answer');
    if (!m || !a) return;
    const v = a.value, line = m.firstElementChild;
    if (v === kbMirrorWas && force !== true) return;   // unchanged (the input event after a write): keep the flash
    const grew = v.length === kbMirrorWas.length + 1 && v.startsWith(kbMirrorWas);
    kbMirrorWas = v;
    if (!line) return;
    line.innerHTML = (grew ? `${escapeHTML(v.slice(0, -1))}<span class="kb-new">${escapeHTML(v.slice(-1))}</span>` : escapeHTML(v)) + '<span class="kb-caret"></span>';
    if (line.scrollWidth > line.clientWidth) line.scrollLeft = line.scrollWidth;   // a long answer: its end in view, as an input keeps it
  }
  function wireAnswerBox(a) {
    if (a.dataset.mirrorWired) return;
    a.dataset.mirrorWired = '1';
    const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    if (d && d.set) Object.defineProperty(a, 'value', { configurable: true, get() { return d.get.call(this); }, set(v) { d.set.call(this, v); kbMirrorSync(); } });
    a.addEventListener('input', () => kbMirrorSync());
    kbMirrorWas = a.value;
    kbMirrorSync(true);
    // F: a swipe to the left along the answer box clears it
    const wrap = a.closest('.answer-wrap');
    if (!wrap) return;
    let s = null;
    wrap.addEventListener('pointerdown', e => {
      s = null;
      if (!ownKb() || container.dataset.view !== 'game' || e.button > 0 || (e.target.closest && e.target.closest('button'))) return;
      s = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    wrap.addEventListener('pointerup', e => {
      const t = s;
      s = null;
      if (!t || e.pointerId !== t.id) return;
      const dx = e.clientX - t.x, dy = e.clientY - t.y, a = document.getElementById('answer');
      if (!(dx < -40 && Math.abs(dx) > Math.abs(dy) * 1.5) || !a || a.dataset.locked || !a.value) return;
      a.value = '';
      a.dispatchEvent(new Event('input', { bubbles: true }));
    });
    wrap.addEventListener('pointercancel', () => { s = null; });
  }
  document.addEventListener('keydown', e => {   // a hardware keyboard on a phone still types into the answer box
    const view = container.dataset.view;
    if (!ownKb() || (view !== 'game' && !(view === 'scena' && container.dataset.scCard)) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target && e.target.matches && e.target.matches('textarea, input:not(#answer):not(#sc-answer), [contenteditable="true"]')) return;   // a word association, say
    if (view === 'scena' && e.key === 'Enter') { if (!e.defaultPrevented) { e.preventDefault(); sceneSubmit(); } }
    else if (e.key === 'Backspace') { e.preventDefault(); kbType('del'); }
    else if (e.key.length === 1 && /[\p{L}\p{N}' ’,:/.]/u.test(e.key)) { e.preventDefault(); kbType(e.key === '’' ? "'" : e.key); }
  });
  // ===== The next card (Nov 2026, "Nuova carta") =====
  // Moving on from an answered card, a copy of it — over the real card, which already holds the next
  // one — is swept off the table to the left. Not with "reduce motion" on, nor where there's no animate().
  let renderedIndex = -1;
  // ===== The round's dots =====
  // One dot a card in place of the progress line: done ones olive (right) or red (missed), the map squares'
  // colours, gold for a new word's free look; the card you're on a ring. A long round shows the stretch that
  // fits around where you are. A done dot whose card was left this round is a button: it shows that card's back
  // again, read-only, in the card's place, until the dot again, your card's ring, Esc, typing, or the next card.
  const DOT_OK = 'rgb(128, 130, 70)', DOT_MISS = 'rgb(169, 77, 59)';   // MAP_OLIVE and mapColor(0.5)
  function dotState(i) {
    if (i > index) return '';
    const e = roundLog[i], c = deck[i], logged = e && c && e.key === c.key;
    if (i === index && !(answered && logged)) return 'now';   // not answered yet (or only its infinitive)
    if (logged) return e.free ? 'free' : e.miss ? 'miss' : 'ok';
    return c && roundMissed.has(c.key) ? 'miss' : 'ok';   // a resumed round: only the missed are known
  }
  // On a phone (Dec 2026, Nassim: big enough to tap, and slide sideways): every card's dot, larger, in a row
  // you swipe; it follows the card you're on. A computer shows the stretch that fits.
  // When the round runs past the edge (Dec 2026, Nassim chose C of the canvas "Il Mazzo — the progress line as
  // dots", 83vvM3zSj5ar9ppWEi5fZs, over arrows alone, counts on the arrows and shrinking ends): a thin rail under
  // the dots holds the whole round, a sliver a card in the dots' colours (the card you're on in ink); click or
  // drag along it to move there (no box for the stretch shown: he dropped it). A computer adds an arrow at each end
  // (a page at a time). Browsing never moves you: the row goes back to your card with the next one, or when a look back closes.
  const dotsSlideQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(max-width: 600px)') : null;
  const dotsBar = document.getElementById('dots-bar'), dotsRail = document.getElementById('rd-rail');
  const dotsPrev = document.getElementById('rd-prev'), dotsNext = document.getElementById('rd-next');
  const DOT_SLOT = 18, DOT_ARROWS = 80;   // a computer's dot slot; both arrows with their gaps
  let dotsFrom = -1, dotsLast = [], dotsAt = '', dotsView = null, dotsSeen = -1, dotsFit = 0, dotsRailBg = '';
  let dotTip = null, dotTipAt = -1;   // the tag under a hovered dot, and whose (showDotTip)
  function dotsLayout(n, slide) {   // which dots to draw: [from, to), and whether the round runs past the edge
    if (slide) return { from: 0, to: n };
    const full = dotsBar ? dotsBar.clientWidth : 0;
    if (n <= (full ? Math.floor((full + 6) / DOT_SLOT) : 40)) return { from: 0, to: n, over: false };
    const fit = full ? Math.max(8, Math.floor((full - DOT_ARROWS + 6) / DOT_SLOT)) : 40;
    const from = Math.max(0, Math.min(dotsView === null ? index - Math.floor(fit * 0.6) : dotsView, n - fit));
    return { from, to: from + fit, over: true, fit };
  }
  function dotHTML(i, canPeek) {
    const words = { ok: 'right', miss: 'missed', free: 'seen' };
    const st = dotState(i), e = roundLog[i];
    const cls = `rd${st ? ` rd-${st}` : ''}${i === index && answered ? ' rd-here' : ''}${i === peekAt ? ' rd-peek' : ''}`;
    const tip = words[st] && deck[i] ? ` data-tip="${i}"` : '';   // a done card: its tag on hover (dotTipHTML)
    if (canPeek && i !== index && e && e.back && e.key === (deck[i] && deck[i].key)) {
      return `<button type="button" class="${cls}" data-dot="${i}"${tip} aria-pressed="${i === peekAt}" aria-label="Card ${i + 1}, ${words[st]}: see its answer again"></button>`;
    }
    if (canPeek && i === index && peekAt >= 0) return `<button type="button" class="${cls}" data-dot="${i}" aria-label="Back to card ${i + 1}, the one you're on"></button>`;   // looking back: your card's ring takes you home
    return `<span class="${cls}"${tip} aria-hidden="true"></span>`;
  }
  function drawDots() {
    if (!dotsEl) return;
    const n = deck.length, slide = !!(dotsSlideQuery && dotsSlideQuery.matches), canPeek = container.dataset.view === 'game';
    if (index !== dotsSeen) { dotsView = null; dotsSeen = index; }   // a new card: back to following it
    const L = dotsLayout(n, slide), moved = L.from !== dotsFrom;
    dotsEl.classList.toggle('slide', slide);
    if (dotsBar) dotsBar.classList.toggle('slide', slide);
    const next = [];
    for (let i = L.from; i < L.to; i++) next.push(dotHTML(i, canPeek));
    if (L.from !== dotsFrom || next.length !== dotsLast.length || dotsEl.children.length !== next.length) dotsEl.innerHTML = next.join('');
    else next.forEach((h, k) => { if (h !== dotsLast[k]) dotsEl.children[k].outerHTML = h; });   // a long round: only the dots that changed
    dotsFrom = L.from;
    dotsLast = next;
    dotsFit = L.fit || 0;
    if (dotsPrev) { dotsPrev.disabled = !L.over || L.from <= 0; dotsNext.disabled = !L.over || L.to >= n; }
    const at = `${index}/${n}/${slide}`;
    if (slide && at !== dotsAt) dotsToCurrent(dotsAt.startsWith(`${index - 1}/${n}/`));   // a new card: bring its dot into view (gliding from the last)
    dotsAt = at;
    drawRail(n, slide ? dotsEl.scrollWidth > dotsEl.clientWidth + 1 : !!L.over);
    if (dotTipAt >= 0) { if (moved) hideDotTip(); else showDotTip(dotTipAt); }   // the dot's tag follows a redraw; a paged row drops it
  }
  const RAIL_COLOUR = { ok: DOT_OK, miss: DOT_MISS, free: 'var(--gold)', now: 'var(--ink)', '': 'rgba(28, 22, 17, 0.14)' };
  function drawRail(n, over) {   // the whole round, a sliver a card
    if (!dotsBar || !dotsRail) return;
    dotsBar.classList.toggle('over', over);
    if (!over || !n) return;
    const stops = [];
    for (let i = 0, a = 0; i <= n; i++) {
      const c = i < n ? RAIL_COLOUR[dotState(i)] : null;
      if (i > a && (i === n || c !== RAIL_COLOUR[dotState(a)])) { stops.push(`${RAIL_COLOUR[dotState(a)]} ${(a / n * 100).toFixed(3)}% ${(i / n * 100).toFixed(3)}%`); a = i; }
    }
    const seg = dotsRail.clientWidth / n;   // a hairline between slivers while they're wide enough to tell apart
    const gaps = seg >= 3 ? `repeating-linear-gradient(to right, transparent 0 ${(seg - 1).toFixed(2)}px, var(--cream) ${(seg - 1).toFixed(2)}px ${seg.toFixed(2)}px), ` : '';
    const bg = `${gaps}linear-gradient(to right, ${stops.join(', ')})`;
    if (bg !== dotsRailBg) { dotsRail.firstElementChild.style.backgroundImage = bg; dotsRailBg = bg; }
  }
  function dotsGoTo(i, smooth) {   // the rail: the stretch around card i
    const n = deck.length;
    i = Math.max(0, Math.min(n - 1, i));
    if (dotsEl.classList.contains('slide')) {
      const d = dotsEl.children[i];
      if (!d) return;
      const left = Math.max(0, d.offsetLeft + d.offsetWidth / 2 - dotsEl.clientWidth / 2);
      if (typeof dotsEl.scrollTo === 'function') dotsEl.scrollTo({ left, behavior: smooth ? 'smooth' : 'auto' }); else dotsEl.scrollLeft = left;
      return;
    }
    if (!dotsFit) return;
    dotsView = Math.max(0, Math.min(n - dotsFit, i - Math.floor(dotsFit / 2)));
    drawDots();
  }
  function dotsToCurrent(smooth) {   // a sliding row: the card you're on, a little right of the middle
    if (!dotsEl.classList.contains('slide') || !dotsEl.clientWidth) return;
    const cur = dotsEl.children[Math.min(index, deck.length - 1)];
    if (!cur) return;
    const left = Math.max(0, cur.offsetLeft + cur.offsetWidth / 2 - dotsEl.clientWidth * 0.6);
    const still = !smooth || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (typeof dotsEl.scrollTo === 'function') dotsEl.scrollTo({ left, behavior: still ? 'auto' : 'smooth' }); else dotsEl.scrollLeft = left;
  }
  if (dotsBar) {
    const page = dir => { if (dotsFit) { dotsView = Math.max(0, Math.min(deck.length - dotsFit, dotsFrom + dir * Math.max(1, dotsFit - 4))); drawDots(); } };
    dotsPrev.addEventListener('click', () => page(-1));
    dotsNext.addEventListener('click', () => page(1));
    // A mouse or a finger on the arrows or the rail leaves the focus in the answer (and a phone's keyboard up)
    dotsBar.addEventListener('pointerdown', e => { if (e.target.closest && e.target.closest('.rd-arrow, .rd-rail') && document.activeElement && document.activeElement.id === 'answer') e.preventDefault(); });
    let railDrag = false;
    const railAt = (e, smooth) => { const r = dotsRail.getBoundingClientRect(); if (r.width) dotsGoTo(Math.floor((e.clientX - r.left) / r.width * deck.length), smooth); };
    dotsRail.addEventListener('pointerdown', e => { railDrag = true; if (dotsRail.setPointerCapture && e.pointerId !== undefined) dotsRail.setPointerCapture(e.pointerId); railAt(e, true); });
    dotsRail.addEventListener('pointermove', e => { if (railDrag) railAt(e, false); });
    const railEnd = () => { railDrag = false; };
    dotsRail.addEventListener('pointerup', railEnd);
    dotsRail.addEventListener('pointercancel', railEnd);
  }
  function keepBack(i, cardEl) {   // the card as it was left: its back, for its dot
    const e = roundLog[i];
    if (!e || !deck[i] || e.key !== deck[i].key) return;
    const back = cardEl.cloneNode(true);
    back.removeAttribute('id');
    back.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
    back.querySelectorAll('.fold').forEach(el => el.classList.add('open'));   // the note shown whole
    back.removeAttribute('style');
    e.back = back;
  }
  function openPeek(i) {
    const e = roundLog[i], live = gameArea.querySelector('.card:not(.card-ghost):not(.card-peek)');
    if (!e || !e.back || !live || container.dataset.view !== 'game') return;
    closePeek(false);
    const peek = e.back.cloneNode(true);
    peek.querySelectorAll('button, a, input, [tabindex]').forEach(el => {   // read-only, but still scrolls (inert wouldn't)
      if (el.classList.contains('speak-btn')) return;   // hearing it again still works
      el.tabIndex = -1;
      el.setAttribute('aria-hidden', 'true');
    });
    const say = peek.querySelector('.speak-btn'), card = deck[i];
    if (say && card) say.addEventListener('click', () => speakCard(card));
    peek.classList.add('card-peek');
    peek.setAttribute('role', 'region');
    peek.setAttribute('aria-label', `Card ${i + 1}, as you answered it`);
    live.after(peek);   // after it, so the round's own card is still the first .card
    container.classList.add('peeking');
    peekAt = i;
    drawDots();
  }
  function closePeek(refocus) {
    const peek = gameArea.querySelector('.card-peek');
    container.classList.remove('peeking');
    if (!peek && peekAt < 0) return;
    if (peek) peek.remove();
    peekAt = -1;
    dotsView = null;   // browsed along the row: back to your card
    drawDots();
    dotsToCurrent(true);   // swiped far back: the row comes home with you
    if (refocus) { const ans = document.getElementById('answer'); if (ans) ans.focus({ preventScroll: true }); }
  }
  if (dotsEl) dotsEl.addEventListener('click', e => {
    const dot = e.target.closest && e.target.closest('[data-dot]');
    if (!dot) return;
    const i = Number(dot.dataset.dot);
    if (i === peekAt || i === index) closePeek(true); else openPeek(i);
  });
  // Hovering over a done dot (Dec 21 2026, Nassim chose C of the canvas "Il Mazzo — hovering over the round's dots",
  // LyD5k18PiRDoMmFnzqw4Jm, over a plain tag, a small copy of the back, a line under the dots and a lens): a tag under
  // it with the answer and, smaller, the card's prompt; on a miss, what you typed struck through first (a skip says so);
  // a new word's free look says new. A mouse shows it, or a keyboard's focus; a finger taps as before. The card you're
  // on and those to come show nothing. What you typed lives in roundLog only, for the round: nothing is saved.
  function dotTipHTML(i) {
    const st = dotState(i), c = deck[i];
    if (!c || !st || st === 'now') return '';
    const e = roundLog[i], logged = !!(e && e.key === c.key);
    const dir = cardDir(c);   // a resumed round logged nothing: the way the card would ask
    const itEn = logged && e.itEn !== undefined ? e.itEn : (dir === 'it-en' && c.type !== 'pron') || (dir === 'listen' && !!c.num);
    const it = String(c.italian || ''), en = enWords(c.english).trim();
    const ans = itEn ? en : it, cue = itEn ? it : en, itAttr = ' lang="it"';
    let head = '', typed = '';
    if (st === 'miss' && logged && e.skip) head = 'skipped';
    else if (st === 'miss' && logged && e.typed) {
      head = 'you wrote';
      typed = `<s class="rd-tip-typed"${itEn ? '' : itAttr}>${escapeHTML(e.typed)}</s><span class="rd-tip-to">→</span>`;
    }
    const sj = SUBJECTS[c.subject || subject], fresh = st === 'free' ? `<span class="rd-tip-new">new ${escapeHTML((sj && SUBJECTS[partOf(c.subject || subject, c.noun)].itemWord) || 'word')}</span>` : '';
    return (head ? `<span class="rd-tip-head">${head}</span>` : '')
      + `<span class="rd-tip-line">${typed}<span class="rd-tip-ans"${itEn ? '' : itAttr}>${escapeHTML(ans)}</span>`
      + (cue ? `<span class="rd-tip-cue"${itEn ? itAttr : ''}>${escapeHTML(cue)}</span>` : '') + `${fresh}</span>`;
  }
  function showDotTip(i) {
    const html = dotsBar ? dotTipHTML(i) : '';
    const dot = html && dotsEl.querySelector(`[data-tip="${i}"]`);
    if (!dot) { hideDotTip(); return; }
    if (!dotTip) {
      dotTip = document.createElement('div');
      dotTip.className = 'rd-tip';
      dotTip.id = 'rd-tip';
      dotTip.setAttribute('aria-hidden', 'true');   // the dot's own label says right or missed
      dotsBar.append(dotTip);
    }
    if (dotTip.dataset.html !== html) { dotTip.innerHTML = html; dotTip.dataset.html = html; }
    dotTip.style.left = '0px';   // measured at full width, then placed under the dot, inside the bar
    dotTip.hidden = false;
    dotTipAt = i;
    const b = dotsBar.getBoundingClientRect(), r = dot.getBoundingClientRect(), w = dotTip.offsetWidth;
    const cx = r.left + r.width / 2 - b.left, left = Math.max(0, Math.min(cx - w / 2, b.width - w));
    dotTip.style.left = `${Math.round(left)}px`;
    dotTip.style.top = `${Math.round(r.bottom - b.top + 6)}px`;
    dotTip.style.setProperty('--tip-x', `${Math.round(cx - left)}px`);
  }
  function hideDotTip() {
    dotTipAt = -1;
    if (dotTip) dotTip.hidden = true;
  }
  if (dotsEl) {
    const tipOf = e => (e.target && e.target.closest ? e.target.closest('[data-tip]') : null);
    dotsEl.addEventListener('pointerover', e => {
      if (e.pointerType !== 'mouse') return;
      const t = tipOf(e);
      if (t) showDotTip(Number(t.dataset.tip)); else hideDotTip();
    });
    dotsEl.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hideDotTip(); });
    dotsEl.addEventListener('pointerdown', hideDotTip);   // a click opens the whole back; a finger never shows it
    dotsEl.addEventListener('focusin', e => {   // the keyboard's focus, not a click's or a tap's
      const t = tipOf(e);
      let keys = false;
      try { keys = !!t && t.matches(':focus-visible'); } catch (_) { /* an old browser: no tag */ }
      if (keys) showDotTip(Number(t.dataset.tip));
    });
    dotsEl.addEventListener('focusout', hideDotTip);
    dotsEl.addEventListener('scroll', hideDotTip, { passive: true });   // a phone's row slid away from it
  }
  gameArea.addEventListener('input', e => { if (peekAt >= 0 && e.target.id === 'answer') closePeek(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && peekAt >= 0) { e.preventDefault(); closePeek(true); } });
  window.addEventListener('resize', () => { if (container.dataset.view === 'game' || container.dataset.view === 'complete') drawDots(); });

  function dealAway(cardEl, dir = -1) {
    if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (typeof cardEl.animate !== 'function') return;   // no animations here: don't copy the card for nothing (Dec 2026: a tenth of a long round's tests)
    const ghost = cardEl.cloneNode(true);
    const from = dealFrom || 'translate(0px, 0px) rotate(0deg)';   // a swiped card goes on from where it was let go
    ghost.removeAttribute('id');
    ghost.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
    ghost.classList.add('card-ghost');
    ghost.setAttribute('aria-hidden', 'true');
    Object.assign(ghost.style, { position: 'absolute', left: `${cardEl.offsetLeft}px`, top: `${cardEl.offsetTop}px`, width: `${cardEl.offsetWidth}px`,
      height: `${cardEl.offsetHeight}px`, margin: '0', zIndex: '5', pointerEvents: 'none', transform: from, willChange: 'transform, opacity' });
    gameArea.appendChild(ghost);
    const go = () => {   // a flick: moving at once, gliding out, fading as it goes
      ghost.animate([
        { transform: from, opacity: 1 },
        { transform: `translate(${dir * 118}%, 22px) rotate(${dir * 8}deg)`, opacity: 1, offset: 0.62 },
        { transform: `translate(${dir * 150}%, 34px) rotate(${dir * 11}deg)`, opacity: 0 },
      ], { duration: 480, easing: 'cubic-bezier(0.3, 0.6, 0.35, 1)', fill: 'forwards' }).finished.then(() => ghost.remove(), () => ghost.remove());   // moving at once, a gentle top speed
      if (typeof cardEl.animate === 'function') {   // the next card rises into place beneath it
        cardEl.animate([{ transform: 'scale(0.975)', opacity: 0.6 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
      }
    };
    (window.requestAnimationFrame || (f => setTimeout(f, 16)))(go);   // after the next card is drawn: no dropped first frame
  }
  // Mescola, in the card's top-left corner (Dec 21 2026, F of the canvas "Il Mazzo — Mescola on the card screen", with the round
  // menu's circling arrows, which Nassim chose over five other marks): the same deck dealt again from card 1, as the band's Mescola
  // did. The round restarts at once (startGame); only the picture moves, a cut of the deck in a little over half a second: the
  // face you had slides off one way and under, the new first card the other way and back on top. None with reduced motion.
  function shuffleRound() {
    const old = gameArea.querySelector('.card:not(.card-ghost):not(.card-peek)');
    const still = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ghost = old && !still && typeof old.animate === 'function' ? old.cloneNode(true) : null;
    const at = ghost && { left: `${old.offsetLeft}px`, top: `${old.offsetTop}px`, width: `${old.offsetWidth}px`, height: `${old.offsetHeight}px` };
    startGame();
    const card = gameArea.querySelector('.card:not(.card-ghost):not(.card-peek)');
    if (!ghost || !card) return;
    ghost.removeAttribute('id');
    ghost.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
    ghost.classList.add('card-ghost');
    ghost.setAttribute('aria-hidden', 'true');
    ghost.inert = true;
    Object.assign(ghost.style, at, { position: 'absolute', margin: '0', zIndex: '3', pointerEvents: 'none', willChange: 'transform, opacity' });
    gameArea.appendChild(ghost);
    const timing = { duration: 560, easing: 'cubic-bezier(0.45, 0, 0.25, 1)' };
    ghost.animate([   // the old face: out to the left, then under the new card as they close, fading
      { transform: 'none', opacity: 1, zIndex: 3 },
      { transform: 'translate(-18%, 5px) rotate(-5deg)', opacity: 1, zIndex: 3, offset: 0.46 },
      { transform: 'translate(-17%, 5px) rotate(-4.5deg)', opacity: 1, zIndex: 1, offset: 0.5 },
      { transform: 'translate(0, 4px) rotate(-1deg)', opacity: 0, zIndex: 1 },
    ], { ...timing, fill: 'forwards' }).finished.then(() => ghost.remove(), () => ghost.remove());
    card.animate([   // the new first card: out to the right from under it, then back in on top
      { transform: 'none', zIndex: 2 },
      { transform: 'translate(18%, -3px) rotate(4deg)', zIndex: 2, offset: 0.46 },
      { transform: 'none', zIndex: 2 },
    ], timing);
  }
  gameArea.addEventListener('click', e => { if (e.target.closest && e.target.closest('#reshuffle-btn')) shuffleRound(); });
  document.addEventListener('click', e => {   // the header's Salta (phones)
    if (e.target.closest && e.target.closest('#skip-top')) {
      const s = document.getElementById('skip-btn');
      if (s && !s.hidden && !s.disabled && container.dataset.view === 'game') s.click();   // only when Salta is there to press
    }
  });
  document.addEventListener('pointerdown', e => {   // keep the answer box focused (and a phone's keyboard up) when Salta is tapped up top
    if (e.target.closest && e.target.closest('#skip-top') && document.activeElement && document.activeElement.id === 'answer') e.preventDefault();
  });
  // The installable app (Nov 2026): on the hosted site, a service worker keeps Il Mazzo working
  // offline (sw.js); opened from a file, there's none
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => { /* offline play unavailable */ }); });
  }
  let handBarWanted = false, handBarObserver = null;
  // A spasso (Dec 2026, option A of the mock-ups): its own round button beside Start, a line drawing of headphones
  // (the landing page's), not a third option of the direction switch — it isn't a direction, and the 🎧 emoji, a grey
  // picture, never took the button's colour. A tap plays the hand out and about (startPassiveHand); there is no mode
  // to leave on, so Start always types. (Nov 2026's mode kept 'mazzo-spasso-mode' in localStorage; nothing reads it.)
  function renderHandBar() {
    const bar = document.getElementById('hand-bar');
    if (!bar) return;
    const words = Number((document.getElementById('selected-count') || {}).textContent) || 0;
    if (!words || container.dataset.view !== 'setup') { bar.hidden = true; bar.innerHTML = ''; return; }
    const names = [...document.querySelectorAll('#hand-fan .hand-card:not(.hand-slot):not(.hand-more) .hand-name')].map(e => e.textContent).reverse();
    const label = names.slice(0, 3).join(' · ') + (names.length > 3 ? ` · +${names.length - 3}` : '');
    const cards = (document.getElementById('card-count') || {}).textContent || '0';
    const unit = (document.getElementById('hand-words') || {}).textContent || 'words', scope = (document.getElementById('readout-scope') || {}).textContent || '';
    bar.innerHTML = `<span class="hand-bar-fan" aria-hidden="true"><i></i><i></i><i></i></span>`
      + `<div class="hand-bar-text"><span class="hand-bar-title">La mia mano${label ? ` · ${escapeHTML(label)}` : ''}</span><span class="hand-bar-sub">${words} ${escapeHTML(unit)} · ${escapeHTML(cards)} cards${escapeHTML(scope)}</span></div>`
      + `<button type="button" class="submit hand-bar-start" data-bar="start">▶ Start<span class="hand-bar-n"> · ${escapeHTML(cards)} cards</span></button>`;
    bar.hidden = !handBarWanted;
  }
  document.getElementById('hand-bar').addEventListener('click', e => {
    const b = e.target.closest('[data-bar]');
    if (!b) return;
    if (b.dataset.bar === 'start') startHand();
  });
  // ===== The heading stays, your hand at the foot (Dec 2026, D1): what the two cover =====
  // In the setup view #setup-top sticks to the top and #table is fixed to the window's foot (CSS). bandCover() and
  // dockCover() measure them (0 in another view, or where they don't stick), for what else sticks — the map's panel,
  // the side column; syncDockRoom() puts both in --band-h / --dock-h, for the page's foot and scrolling into view, and
  // watches them for size. (With the table always in view, the hand bar below no longer shows.)
  // The height first: with none (jsdom, or hidden) the style is never read — in jsdom getComputedStyle takes a third of a
  // second, and this runs on every readout.
  function coverOf(el, pos) {
    const h = el && container.dataset.view === 'setup' ? el.offsetHeight : 0;
    if (!h) return 0;
    const cs = getComputedStyle(el);
    if (cs.position !== pos) return 0;
    return pos === 'sticky' ? h + (parseFloat(cs.top) || 0) : h;   // the floating heading sticks a little below the top (Dec 2026)
  }
  function bandCover() { return coverOf(document.getElementById('setup-top'), 'sticky'); }
  function dockCover() { return coverOf(document.getElementById('table'), 'fixed'); }
  // How far up from the window's foot the dock and the cards rising out of it reach (tilts included): from 900px the
  // cards sit on the right, under the panel and the side column, which stop short of them (Dec 2026).
  function dockReach(cover = dockCover()) {
    if (!cover) return 0;
    const tops = [...document.querySelectorAll('#hand-fan > *')].map(c => c.getBoundingClientRect()).filter(b => b.height).map(b => b.top);   // not a hidden + Add
    return Math.ceil(window.innerHeight - Math.min(window.innerHeight - cover, ...tops));
  }
  // How far the cards reach goes on its two readers, the dock (its fade) and the map's panel (its foot), not on the root:
  // it changes as cards come and go, and a new value on the root restyled the whole page on every tap (Dec 2026).
  // drawNounMap and renderRaccontiHome put it on the panel they draw.
  let dockReachPx = '';
  function applyDockReach() {
    if (!dockReachPx) return;
    for (const el of [document.getElementById('table'), document.getElementById('map-panel')]) {
      if (el && el.style.getPropertyValue('--dock-reach') !== dockReachPx) el.style.setProperty('--dock-reach', dockReachPx);
    }
  }
  function syncDockRoom() {
    // Written only when they change (Dec 2026): a new value on the root restyles every element on the page
    const root = document.documentElement.style, put = (name, v) => { if (root.getPropertyValue(name) !== v) root.setProperty(name, v); };
    const dock = dockCover();
    put('--band-h', `${bandCover()}px`);
    put('--dock-h', `${dock}px`);
    const fan = document.getElementById('hand-fan');
    if (fan) fitHandFan(fan);   // the count beside it may have grown: the cards share what room is left
    dockReachPx = `${dockReach(dock)}px`;
    applyDockReach();
    if (typeof ResizeObserver !== 'function') return;
    const w = syncDockRoom.w || (syncDockRoom.w = { ro: new ResizeObserver(() => { syncDockRoom(); fitSidebar(); }), band: null, table: null });
    const band = document.getElementById('setup-top'), table = document.getElementById('table');
    if (band && band !== w.band) { if (w.band) w.ro.unobserve(w.band); w.ro.observe(band); w.band = band; }
    if (table !== w.table) { if (w.table) w.ro.unobserve(w.table); if (table) w.ro.observe(table); w.table = table; }
  }
  window.addEventListener('resize', syncDockRoom);
  // The direction as one chip (Dec 2026, the dock on a narrow screen): it names the active choice and opens the three
  // above it; choosing one, a click elsewhere or Escape closes them. Wider screens show the three as ever.
  function syncDirChip() {
    const chip = document.getElementById('dir-chip'), on = document.querySelector('#direction-toggle .mode-option.active');
    if (!chip) return;
    const label = on ? on.textContent.trim() : '';
    chip.textContent = label;
    chip.setAttribute('aria-label', `Direction: ${label} — change it`);
  }
  function setDirChip(open) {
    const chip = document.getElementById('dir-chip'), group = document.getElementById('direction-toggle');
    if (!chip || !group) return;
    group.classList.toggle('dir-open', open);
    chip.setAttribute('aria-expanded', String(open));
    if (open) { const a = group.querySelector('.mode-option.active') || group.querySelector('.mode-option'); if (a) a.focus(); }
  }
  document.addEventListener('click', e => {
    const g = document.getElementById('direction-toggle');
    if (g && g.classList.contains('dir-open') && !(e.target.closest && e.target.closest('#direction-toggle, #dir-chip'))) setDirChip(false);
  });
  document.addEventListener('keydown', e => {
    const g = document.getElementById('direction-toggle');
    if (e.key !== 'Escape' || !g || !g.classList.contains('dir-open')) return;
    setDirChip(false);
    const chip = document.getElementById('dir-chip');
    if (chip) chip.focus();
  });
  function watchTable() {   // the bar shows once the table has scrolled out of view
    if (handBarObserver) { handBarObserver.disconnect(); handBarObserver = null; }
    handBarWanted = false;
    const table = document.getElementById('table');
    if (!table || typeof IntersectionObserver !== 'function') return;
    handBarObserver = new IntersectionObserver(entries => {
      handBarWanted = !entries[0].isIntersecting && entries[0].boundingClientRect.top < 0;
      const bar = document.getElementById('hand-bar');
      if (bar && bar.innerHTML) bar.hidden = !handBarWanted;
    });
    handBarObserver.observe(table);
  }
  // The round's band (Dec 2026, Nassim chose A·3·2 of the canvas "Il Mazzo — a simpler round menu", Yaf2dwGCmWqhnr8sycj6Xk):
  // under the header, opened by the sliders mark — how many cards, then the things to do. The way out is Esci, in the header.
  // A menu since Dec 19 2026 (D of the canvas "Il Mazzo — the round menu without the direction", 6dEHKLKRBDgVHhUN3REXzB):
  // no EN → IT switch (the way is chosen on the setup page), and each action a row with a line on what it does.
  // Mescola left it on Dec 21 2026 for the card's top-left corner (`shuffleRound`).
  const BAND_ICONS = {
    pick: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
    save: '<path d="M7 3h10v18l-5-4-5 4z"/>',
  };
  const SAVED_LINE = 'Kept for next time, on the home page';
  const bandIcon = k => `<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${BAND_ICONS[k]}</svg>`;
  function showGameControls() {
    hideLockPop();
    container.dataset.round = '1';
    controlsEl.innerHTML = `
      <div class="band-row"><div class="game-trim" id="game-trim"></div></div>
      <div class="band-acts">
        ${reviewMode ? '' : `<button type="button" class="band-btn" id="game-focus-btn">${bandIcon('pick')}<span class="band-name">Choose</span><span class="band-line">Pick which cards to practise</span></button>`}
        <button type="button" class="band-btn" id="save-deck-btn">${bandIcon('save')}<span class="band-name band-word">${savedLive ? '✓ Saved' : 'Save'}</span><span class="band-line">${savedLive ? SAVED_LINE : 'Keep this deck, on the home page next time'}</span></button>
        <button type="button" class="band-btn chart-btn" id="chart-btn" hidden></button>
      </div>
    `;
    document.getElementById('save-deck-btn').addEventListener('click', e => {
      const word = e.currentTarget.querySelector('.band-word'), line = e.currentTarget.querySelector('.band-line');
      if (!saveDeckNow()) { word.textContent = 'Couldn\'t save'; return; }
      savedLive = true;
      const last = lastDeck();
      if (last && roundId && last.id === roundId) forgetLastDeck();   // this round is Il mazzo salvato now: not twice in Da fare
      word.textContent = '✓ Saved';
      line.textContent = SAVED_LINE;
    });
    document.getElementById('chart-btn').addEventListener('click', openChart);
    updateChartBtn();
    const focusBtn = document.getElementById('game-focus-btn');
    if (focusBtn) focusBtn.addEventListener('click', () => openFocusModal('game'));
    refreshDeckSliders();
  }

  // Mid-game deck resize — reads the dropdown value. Can shrink (slice) or
  // grow up to the whole session pool. Growing pulls unused cards from the
  // focus set first, then from the rest of the setup selection. Preserves index
  // so the current card stays put. If we're already past the new end, wraps up.
  // ===== Deck size: sliders =====
  // One slider for the deck size, from 1 to the whole session pool. After "Practise
  // the ones I missed" (or a mid-game Focus) the deck has two groups — those cards and
  // the rest of the pool — so there are two sliders, one per group. Growing adds the
  // group's unplayed cards (the rest in the session's pick order: random, or the most
  // common next); shrinking trims from the end of the play order. With two sliders a
  // group can't drop below the cards already played from it, and the deck never empties.
  function trimFill(input) {
    const min = +input.min, max = +input.max, v = +input.value;
    input.style.setProperty('--fill', `${max > min ? ((v - min) / (max - min)) * 100 : 100}%`);
  }
  function trimSliderHTML(id, name, value, min, max, cls = '', step = 1) {
    return `<label class="trim-slider${cls}">
      <span class="trim-name">${name}</span>
      <input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${value}" aria-valuetext="${value} of ${max}">
      <output class="trim-value" id="${id}-value" for="${id}">${value} / ${max}</output>
    </label>`;
  }
  // Whole verbs (Dec 2026, Nassim): in a conjugation round where every verb brings the same forms — io and tu,
  // two a verb; all six, six — the deck size moves that many at a time. The infinitive card isn't one of the
  // deck's cards, so it doesn't count. Anything else (other cards, verbs cut short, a pick of single forms): 1.
  function verbStep(cards) {
    const per = new Map();
    for (const c of cards) {
      if (!conjPerson(c)) return 1;
      const k = `${c.subject || subject}|${c.noun}`;
      per.set(k, (per.get(k) || 0) + 1);
    }
    const sizes = new Set(per.values());
    return sizes.size === 1 ? [...sizes][0] : 1;
  }
  function refreshDeckSliders() {
    const box = document.getElementById('game-trim');
    if (!box || !sessionPool) return;
    const P = sessionPool.length;
    if (!sessionFocused) {
      const k = verbStep(sessionPool), step = k > 1 && verbStep(deck) === k ? k : 1;
      box.innerHTML = trimSliderHTML('game-trim-input', 'Deck size', deck.length, step, P, '', step);
    } else {
      const focusKeys = new Set(sessionMaxDeck.map(c => c.key));
      const F = sessionMaxDeck.length, R = P - F;
      const inFocus = deck.filter(c => focusKeys.has(c.key)).length;
      const at = container.dataset.view === 'complete' ? 0 : index;   // at the end of a round: sizing the next one, none of it played
      const playedFocus = deck.slice(0, at).filter(c => focusKeys.has(c.key)).length;
      const playedRest = Math.min(at, deck.length) - playedFocus;
      box.innerHTML = trimSliderHTML('game-trim-focus', sessionIsReview ? 'Missed' : 'Focus', inFocus, playedFocus, F, ' is-focus')
        + (R > 0 ? trimSliderHTML('game-trim-rest', 'The rest', deck.length - inFocus, playedRest, R) : '');
    }
    box.querySelectorAll('input[type="range"]').forEach(input => {
      trimFill(input);
      input.addEventListener('input', () => {
        trimFill(input);
        document.getElementById(`${input.id}-value`).textContent = `${input.value} / ${input.max}`;
        input.setAttribute('aria-valuetext', `${input.value} of ${input.max}`);
      });
      input.addEventListener('change', () => (input.id === 'game-trim-input' ? handleGameResize() : handleGameResizeParts(input)));
    });
  }
  function afterResize(currentKey) {
    if (container.dataset.view === 'complete') {   // the end of a round: the result stays; only the next round changes
      refreshDeckSliders();
      const again = document.getElementById('play-again');
      if (again) again.textContent = `↻ Play again · ${deck.length} card${deck.length === 1 ? '' : 's'}`;
      return;
    }
    totalEl.textContent = deck.length;
    drawDots();
    refreshDeckSliders();
    if (index >= deck.length) showComplete();
    else if (deck[index].key !== currentKey) render();   // the card on screen left the deck
  }

  function handleGameResize() {
    const input = document.getElementById('game-trim-input');
    if (!input || !sessionPool) return;
    if (container.dataset.view === 'complete') index = 0;   // the end of a round: sizing the next one, none of it played yet
    const step = +input.step || 1, newSize = Math.max(step, Math.round(parseInt(input.value, 10) / step) * step);   // whole verbs, whatever the browser sends
    if (!Number.isFinite(newSize) || newSize <= 0 || newSize === deck.length) return;
    const currentKey = deck[index] && deck[index].key;
    if (newSize < deck.length) {
      deck = deck.slice(0, newSize);
    } else if (newSize <= sessionPool.length) {
      const inDeck = new Set(deck.map(c => c.key));
      const inFocus = new Set(sessionMaxDeck.map(c => c.key));
      const focusLeftovers = verbsFirst(shuffle(sessionMaxDeck.filter(c => !inDeck.has(c.key))));
      const others = sessionPool.filter(c => !inDeck.has(c.key) && !inFocus.has(c.key));
      // In a 'most common' session, growing brings in the next most common cards
      const restOfPool = sessionPickMode === 'frequent'
        ? others.sort((a, b) => compareFrequency(a.noun, b.noun))
        : verbsFirst(shuffle(others));
      const toAdd = focusLeftovers.concat(restOfPool).slice(0, newSize - deck.length);
      deck = inPlayOrder(groupConjugations(deck.concat(shuffle(toAdd)), index + 1), index + 1); // new cards arrive in random play order (a verb's forms together; the numbers in order)
    } else {
      return; // beyond the pool
    }
    afterResize(currentKey);
  }

  // Two groups: the missed (or Focus) cards, and the rest of the pool
  function handleGameResizeParts(changed) {
    const focusEl = document.getElementById('game-trim-focus'), restEl = document.getElementById('game-trim-rest');
    if (!focusEl || !sessionPool) return;
    if (container.dataset.view === 'complete') index = 0;   // the end of a round: sizing the next one, none of it played yet
    let fWant = +focusEl.value, rWant = restEl ? +restEl.value : 0;
    if (fWant + rWant === 0) {   // never an empty deck: put back one card in the group just moved
      if (changed === restEl) rWant = 1; else fWant = 1;
    }
    resizeDeckParts(fWant, rWant);
  }
  function resizeDeckParts(fWant, rWant) {
    const focusKeys = new Set(sessionMaxDeck.map(c => c.key));
    const isFocus = c => focusKeys.has(c.key);
    const currentKey = deck[index] && deck[index].key;
    // Shrink each group from the end of the play order, never touching played cards
    const drop = new Set();
    for (const [want, inGroup] of [[fWant, isFocus], [rWant, c => !isFocus(c)]]) {
      const positions = deck.map((c, i) => i).filter(i => inGroup(deck[i]));
      for (let k = positions.length - 1; k >= Math.max(want, 0) && positions[k] >= index; k--) drop.add(positions[k]);
    }
    const kept = deck.filter((c, i) => !drop.has(i));
    // Grow each group from its unplayed cards
    const inDeck = new Set(kept.map(c => c.key));
    const haveF = kept.filter(isFocus).length, haveR = kept.length - haveF;
    const addF = verbsFirst(shuffle(sessionMaxDeck.filter(c => !inDeck.has(c.key)))).slice(0, Math.max(0, fWant - haveF));
    const others = sessionPool.filter(c => !inDeck.has(c.key) && !isFocus(c));
    const ordered = sessionPickMode === 'frequent' ? others.sort((a, b) => compareFrequency(a.noun, b.noun)) : verbsFirst(shuffle(others));
    const addR = ordered.slice(0, Math.max(0, rWant - haveR));
    deck = inPlayOrder(groupConjugations(kept.concat(shuffle(addF.concat(addR))), index + 1), index + 1);
    afterResize(currentKey);
  }

  // Shuffle a round's cards; in Preposizioni each item's cards stay together, in their
  // order (del libro, then dei libri), and a deck cut to size never splits a pair
  // Numbers in order (Nov 2026): wherever number cards fall in a round they come up smallest first, in the
  // slots they hold; every other card keeps its shuffled place. Applied once the cards are chosen (a deck size
  // still picks at random), and from `from` on mid-round, so cards already played stay where they were.
  const numeriValue = c => Number(String(c.noun || c.key || '').replace(/^n/, '')) || 0;
  // → data.js: AVV_TWINS
  const AVV_TWIN_OF = new Map(AVV_TWINS.flatMap((g, i) => g.map(k => [k, i])));
  const AVV_NEAR = new Set(['molto-avv|tanto-avv', 'molto-avv|parecchio', 'parecchio|tanto-avv', 'molto-avv|troppo-avv', 'tanto-avv|troppo-avv']);   // alike, with no meaning in common
  // Inside a group, the order matters too (Nov 24): words that show the same meaning on their cards sit next to each
  // other — però beside comunque ("however") and beside ma ("but") — so a word sharing nothing you can see with
  // either (tuttavia, "nevertheless") never comes between them. Every order of the group's cards is scored; one of
  // the best is picked at random, so it isn't always the same way round.
  const avvMeanings = key => {
    const p = AVV_BY_KEY.get(key), clean = s => s.replace(/\s*\(.*?\)\s*/g, ' ').trim().toLowerCase();
    const shown = p ? p.en.split(' / ').map(clean) : [];
    return { shown, all: shown.concat(p ? (p.enAlts || []).map(clean) : []) };
  };
  function twinScore(a, b) {
    const ma = avvMeanings(a.noun), mb = avvMeanings(b.noun);
    let s = ma.shown.some(x => mb.shown.includes(x)) ? 3 : ma.all.some(x => mb.all.includes(x)) ? 1 : 0;
    if (AVV_NEAR.has([a.noun, b.noun].sort().join('|'))) s += 1;
    return s;
  }
  function twinOrder(members) {   // a group's cards (at most five): the best way round, at random among equals
    if (members.length < 3) return shuffle(members);
    let best = [], top = -1;
    const visit = (done, left) => {
      if (!left.length) {
        let s = 0;
        for (let i = 1; i < done.length; i++) s += twinScore(done[i - 1], done[i]);
        if (s > top) { top = s; best = [done]; } else if (s === top) best.push(done);
        return;
      }
      left.forEach((c, i) => visit(done.concat([c]), left.filter((_, j) => j !== i)));
    };
    visit([], members);
    return best[Math.floor(Math.random() * best.length)];
  }
  function twinsTogether(cards, from = 0) {   // each group's cards from `from` on, gathered where its first one falls
    const group = c => (c && (c.subject || subject) === 'avverbi') ? AVV_TWIN_OF.get(c.noun) : undefined;
    const rest = cards.slice(from);
    if (!rest.some(c => group(c) !== undefined)) return cards;
    const out = [], placed = new Set();
    const gather = g => { const m = []; rest.forEach((d, j) => { if (!placed.has(j) && group(d) === g) { m.push(d); placed.add(j); } }); return m; };
    const anchor = from > 0 ? group(cards[from - 1]) : undefined;   // the card you're on: its group-mates still to come follow it at once
    if (anchor !== undefined) {
      const m = gather(anchor);
      if (m.length) {
        const order = twinOrder([cards[from - 1], ...m]);
        const at = order.indexOf(cards[from - 1]);
        out.push(...order.slice(at + 1), ...order.slice(0, at).reverse());
      }
    }
    rest.forEach((c, i) => {
      if (placed.has(i)) return;
      const g = group(c);
      if (g === undefined) { out.push(c); placed.add(i); return; }
      out.push(...twinOrder(gather(g)));
    });
    return cards.slice(0, from).concat(out);
  }
  // A round's order once its cards are chosen: numbers in their slots, near-synonym adverbs side by side
  function inPlayOrder(cards, from = 0) { return twinsTogether(numeriInOrder(cards, from), from); }
  function numeriInOrder(cards, from = 0) {
    const slots = [];
    for (let i = from; i < cards.length; i++) if (cards[i] && cards[i].num) slots.push(i);
    if (slots.length < 2) return cards;
    const sorted = slots.map(i => cards[i]).sort((a, b) => numeriValue(a) - numeriValue(b));
    slots.forEach((pos, k) => { cards[pos] = sorted[k]; });
    return cards;
  }
  // A pair's two cards: Possessivi's share an item (the plural is its second card), Preposizioni's
  // articolate are items of their own sharing `pair` (Dec 2026); either way they're dealt side by side
  const pairOf = c => `${c.subject || ''}|${c.pair || c.noun}`;
  function shuffleDeck(cards) {
    if (!SUBJECTS[subject].keepPairs) return groupConjugations(shuffle(cards));
    const groups = new Map();
    for (const c of cards) { const k = pairOf(c); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(c); }
    return shuffle([...groups.values()].map(g => g.sort((a, b) => (a.number === 'pl') - (b.number === 'pl')))).flat();   // the singular first
  }
  // A verb's conjugations play together, io to loro, where the verb first falls; the verbs
  // themselves stay in random order, and other cards keep their places. Cards before
  // `from` (played, or on screen) never move; if the verb on screen has more to come,
  // those come next, then any other verb already started, then the rest.
  const conjPerson = c => c && (c.person || c.ppPerson);   // a present-tense form, or a participle's person (Coniugazioni)
  function groupConjugations(cards, from = 0) {
    const keyOf = c => (conjPerson(c) ? `${c.subject || subject}|${c.noun}` : null);
    const first = new Map();
    cards.forEach((c, i) => { const k = keyOf(c); if (k && !first.has(k)) first.set(k, i); });
    if (!first.size) return cards;
    const onScreen = from > 0 ? keyOf(cards[from - 1]) : null;
    const anchor = (c, i) => { const k = keyOf(c); return !k ? i : k === onScreen ? -1 : first.get(k); };
    const rank = c => personOrder.indexOf(conjPerson(c));
    const tail = cards.slice(from).map((c, j) => ({ c, at: anchor(c, from + j), j }));
    tail.sort((a, b) => a.at - b.at || (keyOf(a.c) && keyOf(a.c) === keyOf(b.c) ? rank(a.c) - rank(b.c) : 0) || a.j - b.j);
    return cards.slice(0, from).concat(tail.map(x => x.c));
  }
  // Cards to bring into a round as it grows: whole verbs, io first, finishing the verbs
  // already in play before starting new ones (anything that isn't a conjugation as it was)
  function verbsFirst(cards) {
    const key = c => `${c.subject || subject}|${c.noun}`;
    const started = new Set(deck.filter(c => conjPerson(c)).map(key));
    const grouped = groupConjugations(cards), inPlay = c => !!conjPerson(c) && started.has(key(c));
    return [...grouped.filter(inPlay), ...grouped.filter(c => !inPlay(c))];
  }
  function takeCards(cards, n) {
    let k = Math.min(n, cards.length);
    if (SUBJECTS[subject].keepPairs) while (k > 0 && k < cards.length && pairOf(cards[k]) === pairOf(cards[k - 1])) k++;
    return cards.slice(0, k);
  }
  // ===== Il mazzo salvato (Nov 2026): save the deck you're playing, pick it up next visit =====
  // A snapshot of the round as it stands: its cards — each stored once, the after-answer
  // notes left out and every card rebuilt from today's data on the way back in — the pool and
  // focus behind the deck (so Deck size and Focus still work), where you were, the score,
  // the missed cards, the section, direction and modes. Once saved, the round keeps its
  // snapshot up to date as you play, so Riprendi picks up where you stopped. One saved
  // deck: saving another replaces it. Synced between devices, the newer one winning.
  const SAVED_DECK_KEY = 'mazzo-saved-deck-v1';
  let savedLive = false;   // this round is the saved one: keep its snapshot current
  function readDeck(key) {
    try { const v = JSON.parse(localStorage.getItem(key) || 'null'); return v && v.deck && Array.isArray(v.deck.cards) ? v.deck : null; } catch (e) { return null; }
  }
  function savedDeck() { return readDeck(SAVED_DECK_KEY); }
  // L'ultimo mazzo (Dec 2026, Nassim: the deck I'm playing saves itself, so I can always go back to it): the same
  // snapshot, kept as you go in a slot of its own — never the saved deck's. Every round writes it but the saved one
  // (so the last deck stays the one before it), Ripasso (`flipsOff`: it has its own row and comes back by itself)
  // and a quick round of the missed (the round it came from is the one to go back to). Each new deck gets a round
  // id: saving this round as Il mazzo salvato takes it out of here, so the two never show the same deck.
  const LAST_DECK_KEY = 'mazzo-last-deck-v1';
  let roundId = '';
  function newRoundId() { roundId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`; }
  function lastDeck() { return readDeck(LAST_DECK_KEY); }
  const lastDeckLive = () => !savedLive && !detour && !flipsOff && deck.length > 0 && container.dataset.view === 'game';
  function saveLastDeck(fresh) {
    try { localStorage.setItem(LAST_DECK_KEY, JSON.stringify({ deck: deckSnapshot(fresh) })); syncTouched(); return true; } catch (e) { return false; }   // storage full
  }
  function forgetLastDeck() {
    try { localStorage.removeItem(LAST_DECK_KEY); syncTouched(); } catch (e) { /* ignore */ }
  }
  function deckSnapshot(fresh) {   // fresh: the card at index is a new one, not yet answered
    const cards = new Map();
    for (const c of [...(sessionPool || []), ...(sessionMaxDeck || []), ...deck]) {
      if (!cards.has(c.key)) { const { note, ...rest } = c; cards.set(c.key, rest); }
    }
    const at = Math.min(deck.length, !fresh && (answered || mustRetype) ? index + 1 : index);   // an answered card counts as done
    return {
      v: 1, at: Date.now(), id: roundId,
      subject: reviewMode ? null : subject, review: reviewMode, ret: reviewMode ? reviewReturn : null,
      labels: reviewMode ? { title: document.getElementById('app-title').textContent, subtitle: document.getElementById('app-subtitle').textContent, doc: document.title } : null,
      direction: flipBase || direction, verbMode, adjMode, ppMode, noFlips: flipsOff,
      cards: [...cards.values()],
      pool: (sessionPool || []).map(c => c.key), max: (sessionMaxDeck || []).map(c => c.key), deck: deck.map(c => c.key),
      focused: sessionFocused, isReview: sessionIsReview, pickMode: sessionPickMode,
      index: at, score, streak, best: bestStreak, missed: [...roundMissed.keys()], done: at >= deck.length
    };
  }
  function saveDeckNow(fresh) {
    if (!deck.length) return false;
    try { localStorage.setItem(SAVED_DECK_KEY, JSON.stringify({ deck: deckSnapshot(fresh) })); syncTouched(); return true; } catch (e) { return false; }   // storage full
  }
  function forgetSavedDeck() {
    savedLive = false;
    try { localStorage.removeItem(SAVED_DECK_KEY); syncTouched(); } catch (e) { /* ignore */ }
  }
  // A card as the game has it now: its words and note from today's data, so a word reworded since the deck was
  // saved comes back reworded (Dec 2026: più kept its old prompt); the snapshot's key and section stay
  function savedCurrent(c, s) {
    const subj = c.subject || s.subject, cfg = SUBJECTS[subj];
    if (!cfg) return c;
    try {
      const n = cfg.items.find(x => x.noun === c.noun);
      if (!n) return c;
      if (c.subject) setCardContext(c.subject);
      const fresh = cardsForItem(n).find(x => (c.subject ? `${subj}:${x.key}` : x.key) === c.key);
      return fresh ? { ...c, ...fresh, key: c.key } : c;
    } catch (e) { return c; }
  }
  function resumeSavedDeck(fromStart) { resumeDeck(savedDeck(), fromStart, true); }
  function resumeLastDeck(fromStart) { resumeDeck(lastDeck(), fromStart, false); }
  function resumeDeck(s, fromStart, live) {   // live: the saved deck, which keeps its own snapshot current
    if (!s || !s.deck.length || (!s.review && !SUBJECTS[s.subject])) return;
    unflip();
    flipsOff = !!s.noFlips;
    if (s.review) {   // a Ripasso round: as Ripasso starts one, remembering where we were
      Object.assign(subjectState[subject], { selected: selectedNouns, topics: deckTopics, capValue, capMode, direction });
      reviewReturn = subject;   // leaving goes back to where you are now
      reviewMode = true;
    } else {   // a round kept before the grammar sections were joined goes on in the one it's in now; an old verb round, in its own
      const home = SUBJECTS[s.subject].kind === 'phrase' && RETIRED[s.subject] || s.subject;
      if (subject !== home) applySubject(home);
    }
    direction = s.direction || direction;
    verbMode = s.verbMode || verbMode;
    adjMode = s.adjMode || adjMode;
    ppMode = s.ppMode || ppMode;
    if (!s.review) stats = loadStats();
    const byKey = new Map(s.cards.filter(c => !c.subject || SUBJECTS[c.subject]).map(c => [c.key, savedCurrent(c, s)]));   // a section since deleted: its cards left out
    const pick = keys => (keys || []).map(k => byKey.get(k)).filter(Boolean);
    sessionPool = pick(s.pool);
    sessionMaxDeck = pick(s.max);
    deck = pick(s.deck);
    sessionFocused = !!s.focused;
    sessionIsReview = !!s.isReview;
    sessionPickMode = s.pickMode || 'random';
    if (s.review && s.labels) {
      setAppTitle(s.labels.title);
      document.getElementById('app-subtitle').textContent = s.labels.subtitle;
      document.title = s.labels.doc;
    }
    savedLive = live;
    if (s.id) roundId = s.id; else newRoundId();
    startGame({ resumeRound: true, index: fromStart || s.done ? 0 : s.index, score: fromStart || s.done ? 0 : s.score,
                streak: fromStart || s.done ? 0 : s.streak, best: fromStart || s.done ? 0 : s.best, missed: fromStart || s.done ? [] : pick(s.missed) });
  }
  function savedWhen(t) {
    const d = new Date(t), now = new Date(), hm = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (d.toDateString() === now.toDateString()) return `today at ${hm}`;
    const y = new Date(now); y.setDate(now.getDate() - 1);
    if (d.toDateString() === y.toDateString()) return `yesterday at ${hm}`;
    return d.toLocaleDateString([], { day: 'numeric', month: 'short' });
  }
  // On the home page (every section's setup), under Ripasso del giorno
  function renderSavedDeck() {
    const el = document.getElementById('saved-deck');
    if (!el) { renderTableTabs(); return; }
    const s = savedDeck();
    el.hidden = !s;
    if (!s) { el.innerHTML = ''; renderTableTabs(); return; }
    const what = s.review ? (s.labels && s.labels.title) || 'Ripasso del giorno' : SUBJECTS[s.subject] ? SUBJECTS[s.subject].title : s.subject;
    const n = s.deck.length;
    const where = s.done ? `finished · ${s.score} of ${n} right` : s.index ? `card ${s.index + 1} of ${n} · ${s.score} right so far` : `${n} cards, not started`;
    el.innerHTML = `
      <div class="hand-fan" id="saved-fan"></div>
      <div class="hand-side">
        <div class="hand-head"><h2 class="hand-title">Il mazzo salvato</h2><div class="hand-sub">${DIR_LABELS[s.direction] ? DIR_LABELS[s.direction].short : ''} · saved ${savedWhen(s.at)}</div></div>
        <div class="deck-readout hand-count"><strong class="hand-big">${n}</strong> <span class="hand-unit">card${n === 1 ? '' : 's'}</span></div>
        <p class="table-deck-line"><strong>${escapeHTML(what)}</strong> · ${where}</p>
        <button type="button" class="submit start-btn" id="saved-resume">▶ ${s.done ? 'Play it again' : 'Riprendi'}</button>
        <div class="saved-more">${s.done || !s.index ? '' : '<button type="button" class="ghost" id="saved-restart">from the start</button>'}<button type="button" class="ghost" id="saved-forget" title="Forget the saved deck">forget it</button></div>
      </div>`;
    drawFan(document.getElementById('saved-fan'), savedDeckItems(s), null);
    document.getElementById('saved-resume').addEventListener('click', () => resumeSavedDeck(false));
    const restart = document.getElementById('saved-restart');
    if (restart) restart.addEventListener('click', () => resumeSavedDeck(true));
    document.getElementById('saved-forget').addEventListener('click', () => { forgetSavedDeck(); renderSavedDeck(); });
    renderTableTabs();
  }
  // Leaving the page mid-round: the saved round keeps its place
  window.addEventListener('pagehide', () => { if (savedLive && container.dataset.view === 'game') saveDeckNow(); else if (lastDeckLive()) saveLastDeck(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'hidden') return; if (savedLive && container.dataset.view === 'game') saveDeckNow(); else if (lastDeckLive()) saveLastDeck(); });

  function startGame(resume) {
    closeRoundMenu();
    unflip();
    if (!(resume && resume.resumeRound)) resume = null;   // a click passes its event: only a saved round resumes
    hideConjPop();
    verbGate = null;
    gatedVerb = null;
    missedFixed = new Set();   // a new round: the last summary's ticks go (a quick round puts them back)
    if (resume) {
      detour = null;
      // Riprendi: the saved deck, in its own order — the cards still to come regrouped, near-synonyms side by side
      deck = inPlayOrder(deck, Math.min(deck.length, (resume.index || 0) + 1));
    } else if (sessionMaxDeck && sessionMaxDeck.length > 0) {
      // Play again / Reshuffle — replay the current active subset in new order (the numbers, in theirs)
      deck = inPlayOrder(shuffleDeck(deck));
    } else {
      detour = null;
      savedLive = false;   // a new deck: the saved one stays as it was
      // Fresh entry from setup — the pool is the selection (or the whole deck
      // when nothing is selected but a number is set); the number only decides
      // how many of those cards start in play
      if (playableKeys().size === 0) return;
      newRoundId();
      sessionPool = buildDeck();
      const cap = effectiveDeckSize();
      if (capMode === 'frequent' && cap < sessionPool.length) {
        // The N most common nouns of the selection, played in random order
        const byRank = [...sessionPool].sort((a, b) => compareFrequency(a.noun, b.noun));
        sessionMaxDeck = inPlayOrder(shuffleDeck(takeCards(byRank, cap)));
        sessionPickMode = 'frequent';
      } else {
        sessionMaxDeck = inPlayOrder(takeCards(shuffleDeck(sessionPool), cap));
        sessionPickMode = 'random';
      }
      sessionFocused = false;
      sessionIsReview = false;
      deck = [...sessionMaxDeck];
    }
    if (!detour) roundBefore = new Map();   // a new round; a quick round of the missed adds to its round's notes
    roundMissed = new Map();
    roundLog = [];
    closePeek(false);
    index = 0;
    score = 0;
    streak = 0;
    bestStreak = 0;
    if (resume) {   // where the saved round had got to
      roundMissed = new Map(resume.missed.map(c => [c.key, c]));
      index = Math.min(resume.index, deck.length);
      score = resume.score;
      streak = resume.streak;
      bestStreak = resume.best;
    }
    scoreEl.textContent = String(score);
    totalEl.textContent = deck.length;
    container.dataset.view = 'game'; syncPinnedChart(); syncRoute();
    gameArea.innerHTML = cardHTML;
    showGameControls();

    document.getElementById('submit').addEventListener('click', handleSubmit);
    document.getElementById('skip-btn').addEventListener('click', () => handleSubmit(true));
    document.getElementById('mic-btn').addEventListener('click', startListening);

    render();
  }

  function render() {
    closePeek();
    const leaving = gameArea.querySelector('.card:not(.card-ghost):not(.card-peek)'), fbNow = leaving && leaving.querySelector('#feedback');
    if (leaving && fbNow && !fbNow.classList.contains('hidden') && renderedIndex === index - 1) keepBack(renderedIndex, leaving);
    if (leaving && fbNow && !fbNow.classList.contains('hidden') && renderedIndex === index - 1 && index < deck.length && container.dataset.view === 'game') dealAway(leaving);
    setBackFull(false);   // a new card's face: the keys come back
    renderedIndex = index;
    if (index < deck.length) setCardDir(deck[index]); else unflip();   // this card's way round (both ways: some come Italian → English)
    watchCardScroll();
    syncOwnKeyboard();
    container.classList.toggle('kb-digits', !!(deck[index] && deck[index].num && answersEnglish(deck[index])));   // the number pad, when the answer is digits
    const answerBox = document.getElementById('answer');
    if (answerBox) { const english = direction === 'it-en'; answerBox.lang = english ? 'en' : 'it'; container.dataset.answerLang = english ? 'en' : 'it'; }
    if (savedLive) saveDeckNow(true);   // the saved round: its place, kept as you go (this card not yet answered)
    else if (lastDeckLive()) saveLastDeck(true);   // any other round: L'ultimo mazzo, kept the same way
    if (index >= deck.length) {
      stopListening();
      showComplete();
      return;
    }
    setTimeout(updateMicBtn, 0);   // once this card is drawn
    const natLine = document.getElementById('natural-en');
    if (natLine) { natLine.hidden = true; natLine.innerHTML = ''; }
    mustRetype = false;
    stopListening();
    speakHint('');
    const skipReset = document.getElementById('skip-btn');
    if (skipReset) skipReset.hidden = false;
    const ansReset = document.getElementById('answer');
    if (ansReset) {
      ansReset.classList.remove('retype', 'retype-miss');
      if (ansReset.dataset.normalPlaceholder) { ansReset.placeholder = ansReset.dataset.normalPlaceholder; delete ansReset.dataset.normalPlaceholder; }
    }
    let card = deck[index];
    if (card.subject) setCardContext(card.subject);   // mixed review: this card's section
    if (SUBJECTS[subject].parts) updateChartBtn();   // Presente: a regular verb's chart, or an irregular one's
    verbGate = wantsInfinitive(card) ? infinitiveCard(card) : null;
    if (verbGate) card = verbGate;   // the verb's infinitive first
    cardFresh = !verbGate && freshCard(card);   // never answered: says so, and its Salta is free
    const newTag = document.getElementById('card-new');
    if (newTag) { newTag.hidden = !cardFresh; newTag.textContent = cardFresh ? `new ${cardSection(card).itemWord}` : ''; }
    setSkipLabels(cardFresh);
    const itToEn = answersEnglish(deck[index]);
    const promptEl = document.getElementById('prompt');
    const sectionEl = document.getElementById('card-section');
    const held = flipBase === 'it-en' && direction === 'en-it';   // Italian → English chosen, this word's topic not yet at 80%
    if (sectionEl) sectionEl.textContent = [card.subject ? SUBJECTS[card.subject].title : '', held && bothWays(card.subject || subject) ? 'EN → IT · under 80%' : ''].filter(Boolean).join(' · ');
    if (sectionEl) sectionEl.title = held && bothWays(card.subject || subject) ? 'Its topic opens Italian → English at 80% known English → Italian' : '';
    const hintEl = document.getElementById('pronoun-hint');
    const setPrompt = text => { const h = !itToEn && enCardHTML(text); if (h) promptEl.innerHTML = h; else promptEl.textContent = text; };   // an English hint under its meaning
    const metaEl = document.getElementById('verb-meta');
    const ans = document.getElementById('answer');
    if (isVerbSubject()) {
      // As in the verb game: keep each meaning of a two-meaning prompt together,
      // show the verb's meaning and the person only for EN → IT conjugations
      const text = itToEn ? card.italian : card.english;
      promptEl.innerHTML = (!itToEn && enCardHTML(text)) || text.split(' / ').map(m => `<span class="meaning">${escapeHTML(m)}</span>`).join('&nbsp;/ ');
      promptEl.classList.toggle('long', enWords(text).length > 20);
      const showPerson = !!card.person && !itToEn;
      const pinned = showPerson && gatedVerb === card.noun && !card.subject;   // the infinitive, answered, stays above its forms
      metaEl.innerHTML = !showPerson ? '' : pinned ? `<span class="meta-inf">${escapeHTML(card.noun)}</span> · ${escapeHTML(card.verbMeaning)}` : escapeHTML(card.verbMeaning);
      metaEl.style.display = showPerson ? '' : 'none';
      hintEl.textContent = showPerson ? card.pronounLabel : card.gate ? "l'infinito" : '';
      hintEl.style.display = showPerson || card.gate ? '' : 'none';
      ans.placeholder = itToEn ? 'type the english meaning…'
        : (card.person ? 'type the italian conjugation…' : 'type the italian infinitive…');
    } else if (isPhraseSubject()) {
      const shown = itToEn ? card.italian : card.english;
      const inPlace = card.type === 'pron' && direction === 'it-en' && !!card.sub;   // Pronomi, Al posto del nome: the Italian, the words to replace underlined
      if (inPlace) promptEl.innerHTML = pronSubHTML(card.sub); else setPrompt(shown);
      promptEl.classList.toggle('long', (inPlace ? card.sub : enWords(shown)).length > 18);
      // A word-for-word sentence that reads oddly: its natural English underneath
      // (English → Italian only — the other ways round it would give the answer away)
      const natEl = document.getElementById('natural-en');
      const showNatural = !!card.natural && direction === 'en-it';
      natEl.hidden = !showNatural;
      natEl.innerHTML = showNatural ? `<span class="natural-label">in natural English</span> ${escapeHTML(card.natural)}` : '';
      metaEl.style.display = 'none';
      hintEl.style.display = '';
      hintEl.textContent = card.num ? (itToEn ? 'in cifre' : 'in lettere') : card.type === 'pron' ? (inPlace ? 'al posto del nome' : '+ pronome')
        : card.pp && !itToEn ? card.pp.inf   // Participi: the verb beneath the English
        : itToEn ? '→ in inglese' : (card.mech ? '+ preposizione articolata' : card.type === 'poss' ? '+ possessivo' : '+ frase');   // a fusion drill: join them
      ans.placeholder = card.num ? (itToEn ? 'type the digits…' : 'type it in words…') : card.type === 'pron' ? 'type the italian…' : card.pp && !itToEn ? 'ho or sono + the participle…' : itToEn ? 'type the english meaning…' : 'type the italian phrase…';
    } else if (isAdjSubject()) {
      // As in the adjectives game: the agreement type sits above the English, and
      // in All forms mode the hint names the gender and number to give
      setPrompt(itToEn ? card.italian : card.english);
      promptEl.classList.remove('long');
      metaEl.textContent = itToEn ? '' : typeLabel(card.type);
      metaEl.style.display = itToEn ? 'none' : '';
      hintEl.style.display = '';
      hintEl.textContent = itToEn ? '→ in inglese' : (card.cue || '+ aggettivo');
      ans.placeholder = itToEn ? 'type the english meaning…' : 'type the italian adjective…';
    } else {
      setPrompt(itToEn ? card.italian : card.english);
      promptEl.classList.remove('long');
      metaEl.style.display = 'none';
      hintEl.style.display = '';
      hintEl.textContent = itToEn ? '→ in inglese' : '+ articolo';
      ans.placeholder = itToEn ? 'type the english meaning…' : 'type the italian with article…';
    }
    document.getElementById('cardnum').textContent = String(index + 1).padStart(3, '0');

    // Hearing it: with an Italian prompt you can listen before answering; in
    // listening mode the Italian is only heard, never shown, until you answer
    const cardSpeak = document.getElementById('card-speak');
    cardSpeak.hidden = !(direction === 'it-en' && chosenVoice());
    cardSpeak.onclick = () => { speak(sayText(card)); ans.focus(); };
    if (direction === 'listen') {
      promptEl.classList.remove('long');
      promptEl.innerHTML = '<button type="button" class="listen-btn" id="listen-btn" aria-label="Play the Italian again"><span class="listen-icon">🔊</span><span class="listen-label" data-gloss="ascolta di nuovo">ascolta di nuovo</span></button>';
      metaEl.style.display = 'none';
      hintEl.style.display = '';
      hintEl.textContent = card.num ? 'type the number you hear, in digits' : 'type what you hear';
      ans.placeholder = card.num ? 'type the digits…' : 'type the italian you hear…';
      document.getElementById('listen-btn').addEventListener('click', () => { speak(sayText(card)); ans.focus(); });
      if (!speak(sayText(card))) hintEl.textContent = 'no Italian voice found on this device';
    }

    const sub = document.getElementById('submit');
    const fb = document.getElementById('feedback');
    ans.value = '';
    lockAnswer(ans, false);
    sub.textContent = 'Controlla';
    fb.className = 'feedback hidden';
    fb.innerHTML = '';
    answered = false;

    currentEl.textContent = index + 1;
    drawDots();

    document.getElementById('streak-display').textContent = streak >= 3 ? `🔥 streak ${streak}` : '';

    ans.focus({ preventScroll: true });   // at once, inside the tap or key that got here: a phone keeps its keyboard up
    setTimeout(() => ans.focus(), 30);
  }

  // ===== Parla: say the answer =====
  // Wherever the answer is Italian (English → Italian; Listen, where repeating what you
  // hear is shadowing), and for the retype after a miss. The recogniser returns several
  // guesses: if any is right, it's a right answer (checked as leniently as typing). If
  // none is, nothing is marked — what was heard stays in the box, to say again, fix, or
  // check. Only where the browser can listen (Chrome, Edge, Safari).
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  let rec = null, listening = false, micBlocked = false, saidAloud = false;
  function micAvailable() {
    return !!SpeechRec && !micBlocked && direction !== 'it-en' && container.dataset.view === 'game' && !!deck[index] && (!answered || mustRetype);
  }
  function updateMicBtn() {
    const b = document.getElementById('mic-btn');
    if (!b) return;
    b.hidden = !micAvailable();
    b.classList.toggle('listening', listening);
    b.setAttribute('aria-pressed', String(listening));
    b.setAttribute('aria-label', listening ? 'Listening — press to stop' : 'Parla — say the answer in Italian');
    const wrap = document.getElementById('answer-wrap');
    if (wrap) wrap.classList.toggle('has-mic', !b.hidden);
  }
  function speakHint(text) {
    const h = document.getElementById('speak-hint');
    if (h) h.textContent = text || '';
  }
  // While listening the page itself is Italian: a recogniser that ignores its own lang
  // falls back to the page's (the page is otherwise English)
  let pageLang = null;
  function italianPage(on) {
    const html = document.documentElement;
    if (on) { if (pageLang === null) pageLang = html.lang; html.lang = 'it-IT'; }
    else if (pageLang !== null) { html.lang = pageLang; pageLang = null; }
  }
  function stopListening() {
    italianPage(false);
    if (listening && /^Listening/.test((document.getElementById('speak-hint') || {}).textContent || '')) speakHint('');
    if (rec) {
      rec.onresult = rec.onerror = rec.onend = null;
      try { rec.abort(); } catch (e) { /* already stopped */ }
      rec = null;
    }
    listening = false;
    const ans = document.getElementById('answer');
    if (ans) ans.classList.remove('interim');
    updateMicBtn();
  }
  // Chrome can now recognise speech on the device, from downloaded language packs, and
  // left to choose it may use a pack in the wrong language (English). So where the
  // browser can say, Parla asks for Italian on the device; if Italian isn't installed
  // but can be, it starts the download and listens online, in Italian, meanwhile.
  let localItalian = null;   // null until asked: 'available' | 'downloadable' | 'downloading' | 'unavailable'
  async function askLocalItalian() {
    if (!SpeechRec || typeof SpeechRec.available !== 'function') return 'unavailable';
    try { return await SpeechRec.available({ langs: ['it-IT'], processLocally: true }); } catch (e) { return 'unavailable'; }
  }
  let askingLocal = false;
  async function startListening() {
    if (listening) { stopListening(); return; }   // pressed again: stop
    if (!micAvailable() || askingLocal) return;   // (a second press while the first is still asking)
    if (localItalian === null) {
      askingLocal = true;
      try { localItalian = await askLocalItalian(); } finally { askingLocal = false; }
      if (localItalian === 'downloadable' && typeof SpeechRec.install === 'function') {
        localItalian = 'downloading';   // a one-off, in the background; online until it's done
        SpeechRec.install({ langs: ['it-IT'], processLocally: true }).then(done => { localItalian = done ? 'available' : 'unavailable'; }, () => { localItalian = 'unavailable'; });
      }
      if (!micAvailable() || listening) return;   // the card moved on while we asked
    }
    listenNow(localItalian === 'available');
  }
  function listenNow(onDevice) {
    try { if (window.speechSynthesis && window.speechSynthesis.speaking) window.speechSynthesis.cancel(); } catch (e) { /* no speech */ }   // never hear itself
    const ans = document.getElementById('answer');
    const me = rec = new SpeechRec();   // each listening acts only on its own events (a late end can't stop the next)
    rec.lang = 'it-IT';
    if (onDevice && 'processLocally' in rec) rec.processLocally = true;   // Italian, on the device
    try { console.info(`[Parla] listening in it-IT, ${rec.processLocally === true ? 'on the device' : 'online'} (Italian on the device: ${localItalian})`); } catch (e) { /* no console */ }
    rec.interimResults = true;
    rec.maxAlternatives = 5;
    rec.continuous = false;
    listening = true;
    italianPage(true);
    speakHint('Listening — say it in Italian…');
    updateMicBtn();
    rec.onresult = e => {
      if (rec !== me) return;
      const res = e.results[e.results.length - 1];
      const alts = Array.from({ length: res.length }, (_, k) => String(res[k].transcript || '').trim()).filter(Boolean);
      if (!res.isFinal) { if (alts[0]) { ans.value = alts[0]; ans.classList.add('interim'); speakHint(''); } return; }
      ans.classList.remove('interim');
      rec = null;          // a final result ends this listening
      listening = false;
      italianPage(false);
      updateMicBtn();
      heard(alts);
    };
    rec.onerror = e => {
      if (rec !== me) return;
      rec = null;
      listening = false;
      italianPage(false);
      if (onDevice && (e.error === 'language-not-supported' || e.error === 'service-not-allowed')) {
        localItalian = 'unavailable';
        listenNow(false);
        return;
      }
      ans.classList.remove('interim');
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        micBlocked = true;
        speakHint('The microphone is blocked — allow it for this site to use Parla.');
      } else if (e.error === 'no-speech') speakHint("Didn't catch anything — press Parla and try again.");
      else if (e.error === 'network') speakHint('Listening needs an internet connection.');
      else if (e.error !== 'aborted') speakHint("Couldn't listen just now — try again.");
      updateMicBtn();
    };
    rec.onend = () => {
      if (rec !== me) return;
      rec = null;
      listening = false;
      italianPage(false);
      ans.classList.remove('interim');
      if (/^Listening/.test(document.getElementById('speak-hint').textContent)) speakHint('');
      updateMicBtn();
    };
    try { rec.start(); } catch (e) { listening = false; rec = null; italianPage(false); updateMicBtn(); }
  }
  function heard(alts) {
    const ans = document.getElementById('answer'), card = currentCard();
    if (!card) return;
    if (!alts.length) { speakHint("Didn't catch anything — press Parla and try again."); return; }
    const right = alts.find(a => checkCard(a, card, direction === 'it-en').correct);
    if (right) {
      ans.value = right;
      speakHint('');
      saidAloud = true;
      handleSubmit();   // a right answer (or, in a retype, on to the next card)
      saidAloud = false;
      return;
    }
    ans.value = alts[0];
    if (soundsEnglish(alts)) speakHint(`Heard “${alts[0]}” — that came back in English: your browser is listening in English, not Italian. ${isSafari()
      ? 'In Safari, add Italian under System Settings → Keyboard → Dictation → Languages, then reload.'
      : "In Chrome, add Italian under Settings → Languages (so Chrome can listen in Italian on your computer), then reload."}`);
    else speakHint(`Heard “${alts[0]}” — say it again, fix it, or press ${mustRetype ? 'Riscrivi' : 'Controlla'} to check it.`);
    ans.focus();
  }
  // Not one word the Italian deck knows, in any guess, and an everyday English word among
  // them: the recogniser is listening in English (heard "Young John" for il giorno)
  const ENGLISH_TELLS = new Set(['the', 'and', 'of', 'is', 'are', 'you', 'your', 'i', 'my', 'he', 'she', 'we', 'they', 'it', 'this', 'that', 'what', 'with', 'for', 'at', 'be',
    'was', 'have', 'has', 'do', 'does', 'not', 'young', 'john', 'girl', 'boy', 'go', 'yes', 'hello', 'hi', 'oh', 'okay', 'ok', 'all', 'can', 'just', 'like', 'know', 'me', 'him', 'her']);
  const isSafari = () => /Safari\//.test(navigator.userAgent) && !/Chrome|Chromium|CriOS|Edg|Android/.test(navigator.userAgent);
  function soundsEnglish(alts) {
    const words = alts.flatMap(a => a.toLowerCase().split(/[^a-zà-ÿ']+/).filter(Boolean));
    const italian = alts.some(a => sentenceSegments(a).some(sg => sg.ref));
    return !italian && words.some(w => ENGLISH_TELLS.has(w));
  }

  // The one checker, for an answer and for its retype (it records nothing)
  function checkCard(raw, card, itToEn) {
    return isVerbSubject() ? checkVerbAnswer(raw, card, itToEn)
      : isAdjSubject() ? checkAdjAnswer(raw, card, itToEn)
      : isPhraseSubject() ? checkPhraseAnswer(raw, card, itToEn)
      : (itToEn ? checkEnglish(raw, card) : checkAnswer(raw, card));
  }
  // After a miss, the right answer has to be typed before the next card — practice
  // only: it changes neither the score nor the card's history or review schedule
  let mustRetype = false;
  function retypeCheck() {
    const ans = document.getElementById('answer'), hint = document.getElementById('retype-hint');
    if (ans.value.trim() && checkCard(ans.value, currentCard(), answersEnglish(currentCard())).correct) {
      if (ownKb()) { retypeDone(); return; }   // a phone: the whole back first, then Avanti
      mustRetype = false;
      if (verbGate) { gatedVerb = verbGate.noun; verbGate = null; render(); return; }   // the infinitive, typed: on to its forms
      index++;
      render();
      return;
    }
    ans.classList.remove('retype-miss');
    void ans.offsetWidth;   // restart the shake
    ans.classList.add('retype-miss');
    if (hint) hint.textContent = ans.value.trim() ? 'Not quite — type it as shown, then Enter.' : 'Type the answer to go on.';
    ans.focus();
  }
  function endRetype() {   // the card turned out right (I was right — count it)
    mustRetype = false;
    const ans = document.getElementById('answer'), hint = document.getElementById('retype-hint');
    if (ans) { lockAnswer(ans, true); ans.classList.remove('retype', 'retype-miss'); }
    if (hint) hint.remove();
    document.getElementById('submit').textContent = 'Avanti →';
    updateMicBtn();
    syncBackFull();
  }
  // On a phone the retyped word opens the whole back the moment it matches, without the check key (Dec 2026, M2 of the
  // canvas "Il Mazzo — the card's back on a phone"); Avanti then moves on. It records nothing, as a retype never has.
  function retypeDone() {
    if (verbGate) gatedVerb = verbGate.noun;   // the infinitive, typed: Avanti starts its forms
    endRetype();
    const head = document.querySelector('#feedback .fb-head');
    if (head && !head.querySelector('.fb-retyped')) head.insertAdjacentHTML('beforeend', '<div class="fb-retyped">✓ Typed again</div>');
  }
  gameArea.addEventListener('input', e => {
    if (!e.target || e.target.id !== 'answer' || !answered || !mustRetype || !ownKb() || container.dataset.view !== 'game') return;
    if (e.target.value.trim() && checkCard(e.target.value, currentCard(), answersEnglish(currentCard())).correct) retypeDone();
  });

  // Nothing typed — most often an Enter by accident: the box shakes and asks for an
  // answer, and nothing is counted (an empty answer is never marked wrong)
  function askForAnswer(ans) {
    if (!ans.dataset.normalPlaceholder) ans.dataset.normalPlaceholder = ans.placeholder;
    ans.placeholder = 'type your answer first…';
    ans.classList.remove('retype-miss');
    void ans.offsetWidth;   // restart the shake
    ans.classList.add('retype-miss');
    ans.focus();
  }

  // ===== The infinitive first (Nov 2026) =====
  // In a conjugation round (English → Italian, or Listen), each verb starts with its
  // infinitive: it must be typed right before the forms begin, and it counts for nothing
  // — no score, no record, no review. Then it stays on the card, above each form, until
  // the next verb. Not in Ripasso's mixed rounds, where each verb comes as a single form.
  let verbGate = null, gatedVerb = null;
  function wantsInfinitive(card) {
    return !!(card && card.person && !card.subject && isVerbSubject() && verbMode === 'conjugations' && infinitiveFirst()
      && (direction === 'en-it' || direction === 'listen') && gatedVerb !== card.noun);
  }
  function infinitiveCard(card) {
    const v = SUBJECTS[subject].items.find(n => n.noun === card.noun).verb, isEre = v.it.endsWith('ere');
    const pron = (v.pronMap && v.pronMap.it) || pronounceForm(v.it, null, { isInfinitive: true, isSdrucciola: isEre && !v.piana });
    return { key: `${v.it}|inf`, noun: v.it, english: v.en, italian: v.it, person: null, pronounLabel: '', verbMeaning: v.en, pron, note: null, gate: true };
  }
  const currentCard = () => verbGate || deck[index];
  function infinitiveAnswered(skipped) {
    const ans = document.getElementById('answer'), sub = document.getElementById('submit'), fb = document.getElementById('feedback');
    const card = verbGate, result = skipped ? { correct: false } : checkCard(ans.value, card, false);
    const skipBtn = document.getElementById('skip-btn');
    if (skipBtn) skipBtn.hidden = true;
    answered = true;
    lockAnswer(ans, true);
    sub.textContent = 'Avanti →';
    const pron = ` <span class="pron">${card.pron}</span>`;
    fb.className = `feedback ${result.correct ? 'correct' : 'incorrect'}`;
    fb.innerHTML = `<div class="feedback-body">${result.correct ? `✓ Corretto — <strong>${card.italian}</strong>${pron}` : `${skipped ? 'Skipped' : '✗ Not quite'} — the infinitive is <strong>${card.italian}</strong>${pron}`}${speakBtnHTML()}`
      + `<div class="gate-note">The infinitive doesn't count towards your score${result.correct ? ' — now its forms, io to loro.' : '.'}</div></div>`;
    shapeBack(fb);
    if (!result.correct && !skipped) markAnswer(fb, ans.value);
    wireSpeakBtn(card);
    if (audioPrefs.auto) speak(sayText(card));
    if (result.correct) gatedVerb = card.noun;
    else {   // type it right before the forms begin
      mustRetype = true;
      lockAnswer(ans, false);
      ans.value = '';
      if (!ans.dataset.normalPlaceholder) ans.dataset.normalPlaceholder = ans.placeholder;
      ans.placeholder = 'now type the infinitive…';
      ans.classList.add('retype');
      sub.textContent = 'Riscrivi →';
      fb.querySelector('.feedback-body').insertAdjacentHTML('afterbegin', `<div class="retype-hint" id="retype-hint">Type it below to start its forms.</div>`);
      ans.focus({ preventScroll: true });   // at once, inside the tap or key that got here: a phone keeps its keyboard up
    setTimeout(() => ans.focus(), 30);
    }
    speakHint('');
    updateMicBtn();
    syncBackFull();
  }

  // What a skip shows, before the answer is typed out (`lead`: a new word's free look says New noun, New verb…)
  const cardSection = card => SUBJECTS[partOf(subject, card.noun)];   // the card's own part of a joined section (Phrases' cards aren't sentences)
  function skipMessage(card, itToEn, lead = 'Skipped') {
    if (itToEn) return `${lead} — <strong>${card.italian}</strong> means <strong>${enShown(card.english)}</strong>`;
    if (isVerbSubject()) return `${lead} — the answer is <strong>${card.italian}</strong> <span class="pron">${card.pron}</span>`;
    if (cardSection(card).sentences) return `${lead} — the ${cardSection(card).itemWord} is <strong>${card.italian}</strong>`;
    if (isPhraseSubject()) return `${lead} — the phrase is <strong>${card.italian}</strong>`;
    if (isAdjSubject()) return `${lead} — the answer is <strong>${card.italian}</strong>${card.cue ? ` (${card.cue})` : ''}`;
    return `${lead} — the answer is <strong>${card.italian}</strong>`;
  }

  // ===== A new word's first look (Dec 2026, Nassim: a word you've never answered should say so the first time, and you
  // can type it as usual or take one free skip) =====
  // A card whose word has no answer yet, in any direction, shows a quiet "new noun" (verb, phrase…) above its prompt, and
  // its Salta reads "Salta · free": the answer shows and is typed out as after any skip, but nothing is counted — no score,
  // the streak kept, no history, no review, not among the missed. Once per word: the free look is kept (FREE_LOOK_KEY,
  // synced, in backups), so the word's next card is an ordinary one, though the map shows it "not tried" until it's answered.
  // Typing an answer instead counts as it always has. Not the infinitive card (it counts for nothing anyway).
  const FREE_LOOK_KEY = 'mazzo-free-look-v1';   // { "<section>:<word key>": { at } } — Presente's words under their part (verbs, irregular)
  const newWordsOn = () => window.MAZZO_NEW_WORDS !== false;   // the test harness turns it off: its suites press Salta for a miss
  const freeLookId = (s, key) => `${partOf(s, key)}:${key}`;
  let cardFresh = false;   // the card on screen is a new word's, its free look not yet taken
  function freeLooks() {
    try { const o = JSON.parse(localStorage.getItem(FREE_LOOK_KEY) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; }
    catch (e) { return {}; }
  }
  function freshCard(card) {
    if (!card || card.gate || !newWordsOn()) return false;
    const s = card.subject || subject;
    if (!SUBJECTS[s] || freeLooks()[freeLookId(s, card.noun)]) return false;
    const verb = SUBJECTS[s].kind === 'verb';   // a verb is new until it, or any of its forms, has an answer: one free look a verb
    return ['en-it', 'it-en', 'listen'].every(dir => {
      if ((readStats(s, dir)[card.noun] || {}).seen > 0) return false;
      const fst = verb ? readStats('forme', dir) : null;
      return !fst || !personOrder.some(p => (fst[formKey(card.noun, p)] || {}).seen > 0);
    });
  }
  function takeFreeLook(card) {
    const all = freeLooks();
    all[freeLookId(card.subject || subject, card.noun)] = { at: Date.now() };
    try { localStorage.setItem(FREE_LOOK_KEY, JSON.stringify(all)); syncTouched(); } catch (e) { /* storage full */ }
  }
  function setSkipLabels(free) {   // no tooltip on Salta (Dec 11 2026, Nassim): its words say it
    for (const id of ['skip-btn', 'skip-top']) {
      const b = document.getElementById(id);
      if (!b) continue;
      b.textContent = free ? 'Salta · free' : 'Salta';
      b.classList.toggle('free', free);
    }
  }

  // skip === true only from Salta (as a click handler this gets the click event)
  function handleSubmit(skip) {
    const skipped = skip === true;
    if (skipped && answered) return;
    if (answered && mustRetype) { retypeCheck(); return; }
    if (answered) { if (verbGate) { verbGate = null; render(); return; } index++; render(); return; }   // after the infinitive: its first form
    if (!skipped && !document.getElementById('answer').value.trim()) { askForAnswer(document.getElementById('answer')); return; }
    if (verbGate) { infinitiveAnswered(skipped); return; }   // counts for nothing

    const ans = document.getElementById('answer');
    const sub = document.getElementById('submit');
    const fb = document.getElementById('feedback');
    const card = deck[index];
    const raw = skipped ? '' : ans.value;
    const itToEn = answersEnglish(deck[index]);
    const result = skipped ? { correct: false } : checkCard(raw, card, itToEn);
    const freeLook = skipped && cardFresh;   // a new word's one free skip
    const skipBtn = document.getElementById('skip-btn');
    if (skipBtn) skipBtn.hidden = true;   // until the next card
    const prevStreak = streak;

    answered = true;
    lockAnswer(ans, true);
    sub.textContent = 'Avanti →';

    // A typed answer or a skip (Salta) — both count; an empty Enter never gets here. A new word's free look counts for nothing.
    if (freeLook) { takeFreeLook(card); cardFresh = false; }
    else {
      noteRoundBefore(card);   // for the end card: was it known before this round?
      recordAnswer(card.noun, result.correct, card);
      if (result.correct) roundMissed.delete(card.key); else roundMissed.set(card.key, card);
    }
    // typed, skip and itEn are for the dot's tag (dotTipHTML): what you wrote, and which way the card asked
    roundLog[index] = { key: card.key, miss: !result.correct && !freeLook, free: freeLook, back: null, typed: raw.trim(), skip: skipped, itEn: itToEn };
    drawDots();

    // Teaching notes now show on every answer, right or wrong, so the history
    // behind a word isn't missed when it keeps being answered correctly
    const noteHTML = numeriPartsHTML(card) + exampleHTML(card) + noteBlockHTML(card);
    const assocHTML = `<div class="assoc assoc-foot" id="assoc-foot"></div>`;   // + Add, at the foot
    const hookHTML = assocHookHTML();   // a saved association, right under the answer
    // In listening mode the meaning is new information, so show it with the answer
    const meaningHTML = direction === 'listen' ? `<span class="fb-meaning">${enCardHTML(card.english) || escapeHTML(card.english)}</span>` : '';

    if (result.correct) {
      score++;
      streak++;
      bestStreak = Math.max(bestStreak, streak);
      scoreEl.textContent = score;
      fb.className = 'feedback correct';
      const pronHTML = isVerbSubject() ? ` <span class="pron">${card.pron}</span>` : '';
      // Adjectives keep their own "Bravo" and echo the form you typed (piccolo or piccola)
      const shown = isAdjSubject() && !itToEn ? result.match : (itToEn ? enShown(card.english) : card.italian);
      fb.innerHTML = `<div class="feedback-body">${isAdjSubject() ? '✓ Bravo' : '✓ Corretto'}<span class="fb-dash"> — </span><strong>${shown}</strong>${pronHTML}${speakBtnHTML()}${hookHTML}${meaningHTML}${noteHTML}${assocHTML}</div>`;
    } else {
      if (!freeLook) streak = 0;
      fb.className = freeLook ? 'feedback fresh' : 'feedback incorrect';
      let main, whyHTML = '';
      if (skipped) {
        main = skipMessage(card, itToEn, freeLook ? `New ${cardSection(card).itemWord}` : 'Skipped');
      } else if (isVerbSubject()) {
        const answer = itToEn ? enShown(card.english) : card.italian;
        const pron = ` <span class="pron">${card.pron}</span>`;
        if (result.reason === 'wrong-pronoun') main = `✗ Wrong pronoun — should be <strong>${card.pronounLabel} ${answer}</strong>${pron}`;
        else main = `✗ Not quite — the answer is <strong>${answer}</strong>${pron}`;
      } else if (card.pp && !itToEn) {   // Participi: the helper, a regular ending on an irregular verb, the agreement
        main = `✗ Not quite — the answer is <strong>${card.italian}</strong>`;
        const why = participioWhy(raw, card);
        if (why) whyHTML = `<div class="feedback-note pp-why">${why}</div>`;
      } else if (cardSection(card).sentences && !itToEn) {
        main = `✗ Not quite — the ${cardSection(card).itemWord} is <strong>${card.italian}</strong>${sentenceDiffHTML(raw, card)}`;
      } else if (isPhraseSubject() && !itToEn) {
        main = `✗ Not quite — the phrase is <strong>${card.italian}</strong>`;
      } else if (isAdjSubject() && !itToEn) {
        const cue = card.cue ? ` (${card.cue})` : '';
        main = `✗ Not quite — the answer is <strong>${card.italian}</strong>${cue}`;
      } else if (itToEn) {
        main = `✗ Not quite — <strong>${card.italian}</strong> means <strong>${enShown(card.english)}</strong>`;
      } else if (result.reason === 'missing-article') {
        main = `✗ Don't forget the article — <strong>${card.italian}</strong>`;
      } else if (result.reason === 'wrong-article') {
        const genderWord = card.gender === 'f' ? 'feminine' : 'masculine';
        main = `✗ Wrong article — <strong>${card.italian.replace(/^(?:(?:il|lo|la|i|gli|le)\s+|l['’])/, '')}</strong> is ${genderWord}: <strong>${card.italian}</strong>`;
      } else {
        main = `✗ Not quite — the answer is <strong>${card.italian}</strong>`;
      }
      // English has many near-synonyms (woods/forest), so in IT→EN mode a typed
      // answer can be overruled by the player
      const showOverride = itToEn && !skipped;   // a skip wasn't an answer to overrule
      const overrideHTML = showOverride
        ? `<button type="button" class="ghost override-btn" id="override-btn">✓ I was right — count it</button>`
        : '';
      const wroteHTML = !skipped && raw.trim() && !(cardSection(card).sentences && !itToEn) ? `<div class="fb-wrote">you wrote <s>${escapeHTML(raw.trim())}</s></div>` : '';
      fb.innerHTML = `<div class="feedback-body">${main}${speakBtnHTML()}${hookHTML}${meaningHTML}${wroteHTML}${overrideHTML}${whyHTML}${noteHTML}${assocHTML}</div>`;
      if (showOverride) {
        document.getElementById('override-btn').addEventListener('click', () => acceptOverride(card, prevStreak));
      }
    }
    shapeBack(fb);
    if (!result.correct && !skipped && raw.trim() && !itToEn && !cardSection(card).sentences) markAnswer(fb, raw);   // your letters, inside the answer
    renderAssociation(card);
    wireSpeakBtn(card);
    if (audioPrefs.auto) speakCard(card);
    if (result.correct && saidAloud) (fb.querySelector('.fb-status') || fb.querySelector('.feedback-body')).insertAdjacentHTML('beforeend', '<div class="said-aloud">🎙 Said aloud</div>');
    // Type it right before the next card — when the answer is Italian: the retype is there for the Italian spelling, so an
    // English (or digits) answer just shows, and Avanti moves on (Dec 19 2026, Nassim)
    if (!result.correct && !itToEn) {
      mustRetype = true;
      lockAnswer(ans, false);
      ans.value = '';
      if (!ans.dataset.normalPlaceholder) ans.dataset.normalPlaceholder = ans.placeholder;
      ans.placeholder = 'now type the right answer…';
      ans.classList.add('retype');
      sub.textContent = 'Riscrivi →';
      fb.querySelector('.feedback-body').insertAdjacentHTML('afterbegin', `<div class="retype-hint" id="retype-hint">${freeLook ? "A new word's first look is free — type it below to go on." : "Type it below to go on — it won't change your score."}</div>`);
      ans.focus({ preventScroll: true });   // at once, inside the tap or key that got here: a phone keeps its keyboard up
    setTimeout(() => ans.focus(), 30);
    }
    speakHint('');
    updateMicBtn();
    syncBackFull();   // a phone: right, the whole back with Avanti; wrong, the keys stay for the retype
  }

  // ===== The card's back, laid out (Dec 2026, Nassim chose B3a·1 of the canvas "Il Mazzo — the card's back, redesigned",
  // KYD4LK6SF4o21FhKa54Pou) =====
  // An index card: the verdict small in the margin beside the answer, large (a wrong typed answer marked inside it: your
  // letters olive where right, terracotta where not, what you typed small above); a rule; the word's journey (originHTML);
  // then labelled lines — the association on a gold band, the example, the note — each label quiet in the margin. The
  // reveals still write their words as before (screen readers and the tests read "✓ Corretto — X", "Not quite — the answer
  // is X"); shapeBack only moves the pieces into place. The verdict is the words before the first dash; what follows it is
  // read out but shown only where it says something (casa is feminine), not where it only leads in (the answer is).
  // A line may gather more than one piece (selectors joined by ' | ', in that order): since Dec 2026 (Nassim) the example
  // sits in the note's line, under the note, not on an *esempio* line of its own
  const FB_LINES = [['.pp-why', 'perché', ''], ['#assoc', 'associazione', 'fb-line-assoc'], ['.fb-parts', 'parti', 'ruled'],
    ['.feedback-note:not(.pp-why) | .feedback-example', 'nota', 'ruled fold'], ['#assoc-foot', 'associazione', 'fb-line-add']];
  const FB_SUB = '.fb-meaning, .fb-wrote, .override-btn, .gate-note, .sent-diff';
  const PENCIL_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 20h4L19 9l-4-4L4 16z"></path><path d="M14 6l4 4"></path></svg>';
  // The example runs on in the note's paragraph (Dec 16 2026, Nassim: the gap under the note wasted precious height):
  // moved to the note's end, it reads as one more sentence — its Italian as the note's Italian is, the word bold.
  function exampleRunOn(line) {
    const note = line.querySelector(':scope > .feedback-note:not(.pp-why)'), ex = line.querySelector(':scope > .feedback-example');
    if (note && ex) note.append(' ', ex);
  }
  function shapeBack(fb) {
    const body = fb && fb.querySelector('.feedback-body');
    if (!body || body.querySelector(':scope > .fb-head')) return;
    const el = (tag, cls) => { const e = document.createElement(tag); e.className = cls; return e; };
    const nodes = [...body.childNodes];
    const blockAt = nodes.findIndex(n => n.nodeType === 1 && (n.tagName === 'DIV' || n.matches('.override-btn, .fb-meaning')) && !n.matches('.retype-hint, .said-aloud'));
    const inHead = nodes.slice(0, blockAt < 0 ? nodes.length : blockAt).filter(n => !(n.nodeType === 1 && n.matches('.retype-hint, .said-aloud')));
    const answer = [...inHead].reverse().find(n => n.nodeType === 1 && n.tagName === 'STRONG');
    if (!answer) return;
    const head = el('div', 'fb-head'), status = el('div', 'fb-status'), verdict = el('span', 'fb-verdict'), rest = el('span', 'fb-rest');
    let into = verdict;
    for (const n of inHead.slice(0, inHead.indexOf(answer))) {
      if (into === verdict && n.nodeType === 1 && n.classList.contains('fb-dash')) into = rest;
      else if (into === verdict && n.nodeType === 3 && n.data.includes(' — ')) {
        const i = n.data.indexOf(' — ');
        const dash = el('span', 'fb-dash');
        dash.textContent = ' — ';
        verdict.append(n.data.slice(0, i));
        rest.append(dash, n.data.slice(i + 3));
        n.remove();
        into = rest;
        continue;
      }
      into.append(n);
    }
    const said = rest.textContent.replace(/^\s*—\s*/, '').trim();
    rest.classList.add(!said || /^(the \w+ is|should be)$/i.test(said) || /\bmeans$/.test(said) ? 'vh' : 'says');
    glossMark(verdict);   // ✓ Corretto explained (Not quite is English)
    status.append(verdict, rest);
    const word = el('div', 'fb-word');
    answer.classList.add('fb-answer');
    const len = answer.textContent.length - [...answer.querySelectorAll('.en-hint')].reduce((n, h) => n + h.textContent.length, 0);   // a hint sits under the words
    if (len > 34) answer.classList.add('fb-longer'); else if (len > 16) answer.classList.add('fb-long');
    const speakBtn = body.querySelector(':scope > .speak-btn');   // right after the answer, or later after a sentence's comparison: it joins the head
    word.append(answer, ...inHead.slice(inHead.indexOf(answer) + 1).filter(n => n !== speakBtn));
    const asked = fb.parentElement && fb.parentElement.querySelector(':scope > .prompt');   // what the card asked, last under the answer (Dec 22 2026): Mescola keeps its corner
    if (asked && asked.textContent.trim() && !asked.querySelector('.listen-btn')) { const q = el('div', 'fb-q'); q.innerHTML = asked.innerHTML; word.append(q); }   // listening asks no words: its meaning shows on its own
    head.append(status, word);
    const sub = [...body.children].filter(n => n.matches(FB_SUB));
    if (sub.length) { const s = el('div', 'fb-sub'); s.append(...sub); head.append(s); }
    if (speakBtn) head.append(speakBtn);   // a seal on the head's rule, under the word (CSS), not beside it
    const lines = el('div', 'fb-lines');
    for (const [sel, label, cls] of FB_LINES) {
      const items = sel.split(' | ').map(s => body.querySelector(`:scope > ${s}`)).filter(Boolean);
      if (!items.length) continue;
      const line = el('div', `fb-line ${cls}`.trim()), lbl = el('span', 'fb-lbl');
      lbl.textContent = label;
      lbl.dataset.gloss = label;
      line.append(lbl, ...items);
      exampleRunOn(line);
      lines.append(line);
    }
    const origin = body.querySelector(':scope > .origin');
    const left = [...body.children].filter(n => !n.matches('.retype-hint, .said-aloud, .origin'));   // anything else keeps its place, under the head
    body.append(head, ...left, ...(origin ? [origin] : []), lines);
  }
  // A typed answer that was nearly right, marked inside the answer itself. Words are lined up first (a swapped article or
  // helper is marked whole, your word above it), then the letters within each word. Accents, capitals and punctuation stay
  // forgiven, and so does a missing apostrophe; an answer too far off isn't marked (you wrote… shows instead). Your letters
  // live in data-typed and come from CSS, so the answer's words — what screen readers and the tests read — are unchanged.
  const lmFold = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’‘`´]/g, "'");
  const lmSoft = c => /[^\p{L}\p{N}\s']/u.test(c);
  function lmCharOps(right, typed) {
    const a = [...right], b = [...typed], n = a.length, m = b.length, same = (x, y) => lmFold(x) === lmFold(y);
    const D = Array.from({ length: n + 1 }, (_, i) => { const r = new Array(m + 1).fill(0); r[0] = i; return r; });
    for (let j = 0; j <= m; j++) D[0][j] = j;
    for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (same(a[i - 1], b[j - 1]) ? 0 : 1));
    const ops = [];
    for (let i = n, j = m; i > 0 || j > 0;) {
      if (i > 0 && j > 0 && D[i][j] === D[i - 1][j - 1] + (same(a[i - 1], b[j - 1]) ? 0 : 1)) { ops.push(same(a[i - 1], b[j - 1]) ? ['ok', a[i - 1]] : ['sub', a[i - 1], b[j - 1]]); i--; j--; }
      else if (i > 0 && D[i][j] === D[i - 1][j] + 1) { ops.push(['miss', a[i - 1]]); i--; }
      else { ops.push(['extra', b[j - 1]]); j--; }
    }
    return ops.reverse().flatMap(o => {   // punctuation is never marked; a missing apostrophe is forgiven
      if (o[0] !== 'extra' && (lmSoft(o[1]) || (o[0] === 'miss' && /['’]/.test(o[1])))) return [['ok', o[1]]];
      return o[0] === 'extra' && lmSoft(o[1]) ? [] : [o];
    });
  }
  const lmChanged = ops => ops.filter(o => o[0] !== 'ok').length;
  function letterMarksHTML(right, typed) {
    const R = String(right).trim().split(/\s+/), T = String(typed).trim().split(/\s+/).filter(Boolean);
    const PRON = /^(io|tu|lui|lei|noi|voi|loro)$/i;
    if (T.length > R.length && PRON.test(T[0]) && !PRON.test(R[0])) T.shift();   // a subject pronoun before a verb form shown bare
    if (!T.length) return '';
    const n = R.length, m = T.length, cost = (r, t) => lmChanged(lmCharOps(r, t)) / Math.max([...r].length, [...t].length, 1);
    const W = Array.from({ length: n + 1 }, (_, i) => { const r = new Array(m + 1).fill(0); r[0] = i; return r; });
    for (let j = 0; j <= m; j++) W[0][j] = j;
    for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) W[i][j] = Math.min(W[i - 1][j] + 1, W[i][j - 1] + 1, W[i - 1][j - 1] + cost(R[i - 1], T[j - 1]));
    const steps = [];
    for (let i = n, j = m; i > 0 || j > 0;) {
      if (i > 0 && j > 0 && Math.abs(W[i][j] - (W[i - 1][j - 1] + cost(R[i - 1], T[j - 1]))) < 1e-9) { steps.push(['pair', R[i - 1], T[j - 1]]); i--; j--; }
      else if (i > 0 && Math.abs(W[i][j] - (W[i - 1][j] + 1)) < 1e-9) { steps.push(['miss', R[i - 1]]); i--; }
      else { steps.push(['extra', T[j - 1]]); j--; }
    }
    steps.reverse();
    const esc = escapeHTML, typedAttr = t => ` data-typed="${esc(t)}"`;
    const words = [];
    let pending = '', changed = 0;   // a word typed in excess is marked against the next word shown (or the last)
    for (const [k, r, t] of steps) {
      if (k === 'extra') { pending += `<span class="lt extra"${typedAttr(r)}></span>`; changed += [...r].length; continue; }
      let html;
      if (k === 'miss') { html = `<span class="lt miss word">${esc(r)}</span>`; changed += [...r].length; }
      else {
        const ops = lmCharOps(r, t), c = lmChanged(ops);
        changed += c;
        if (!c) html = `<span class="lt ok">${esc(r)}</span>`;
        else if (c > Math.ceil([...r].length / 2)) html = `<span class="lt bad word"${typedAttr(t)}>${esc(r)}</span>`;
        else {
          html = '';
          let run = '';
          const flush = () => { if (run) html += `<span class="lt ok">${esc(run)}</span>`; run = ''; };
          for (const [o, ch, ty] of ops) {
            if (o === 'ok') { run += ch; continue; }
            flush();
            html += o === 'sub' ? `<span class="lt bad"${typedAttr(ty)}>${esc(ch)}</span>` : o === 'miss' ? `<span class="lt miss">${esc(ch)}</span>` : `<span class="lt extra"${typedAttr(ch)}></span>`;
          }
          flush();
        }
      }
      words.push(pending + html);
      pending = '';
    }
    if (pending) words.push((words.pop() || '') + pending);
    const letters = R.join('').length;
    if (!changed || changed > Math.max(2, Math.round(letters * 0.5))) return '';
    return words.join(' ');
  }
  function markAnswer(fb, typed) {
    const strong = fb && fb.querySelector('.fb-answer');
    if (!strong || strong.children.length) return false;
    const html = letterMarksHTML(strong.textContent, typed);
    if (!html) return false;
    strong.innerHTML = html;
    strong.classList.add('marked');
    const wrote = fb.querySelector('.fb-wrote');
    if (wrote) wrote.classList.add('vh');   // still read out: the marks are drawn, not words
    return true;
  }
  gameArea.addEventListener('click', e => {   // a phone folds the example and the note to a line each: a tap opens one
    const line = e.target.closest && e.target.closest('.fb-line.fold');
    if (!line || e.target.closest('button, a, input')) return;
    line.classList.toggle('open');
  });

  // ===== Association display & inline editor (inside the feedback box) =====
  let assocCard = null;

  // A saved association sits right under the answer, in its own box (Dec 2026, Nassim: it should stand out);
  // with none, '+ Add a word association' waits at the foot, and the new one moves up once saved
  function assocHookHTML() { return `<div class="assoc assoc-hook" id="assoc"></div>`; }
  function renderAssociation(card, editing = false) {
    const hook = document.getElementById('assoc'), foot = document.getElementById('assoc-foot');
    if (!hook) return;
    assocCard = card;
    const text = associations[card.noun] || '';
    const box = text || !foot ? hook : foot;
    const other = box === hook ? foot : hook;
    if (other) other.innerHTML = '';
    if (editing) {
      box.innerHTML = `
        <div class="assoc-edit-row">
          <input type="text" id="assoc-input" maxlength="200" autocomplete="off" spellcheck="false" placeholder="a word, image or phrase that helps you remember…">
          <button type="button" class="ghost" id="assoc-save">Save</button>
          <button type="button" class="ghost" id="assoc-cancel">Cancel</button>
        </div>`;
      const input = document.getElementById('assoc-input');
      input.value = text;
      document.getElementById('assoc-save').addEventListener('click', saveAssociation);
      document.getElementById('assoc-cancel').addEventListener('click', cancelAssociationEdit);
      setTimeout(() => { input.focus(); input.select(); }, 0);
    } else if (text) {
      box.innerHTML = `<span class="assoc-text">${escapeHTML(text)}</span><button type="button" class="ghost assoc-action assoc-pencil" id="assoc-edit" aria-label="Edit the association" title="Edit the association">${PENCIL_SVG}</button>`;
      document.getElementById('assoc-edit').addEventListener('click', () => renderAssociation(card, true));
    } else {
      box.innerHTML = `<button type="button" class="ghost assoc-action assoc-add" id="assoc-edit" aria-label="Add a word association">＋ Add one</button>`;
      document.getElementById('assoc-edit').addEventListener('click', () => renderAssociation(card, true));
    }
  }

  function saveAssociation() {
    const input = document.getElementById('assoc-input');
    if (!input || !assocCard) return;
    const text = input.value.trim();
    if (text) associations[assocCard.noun] = text;
    else delete associations[assocCard.noun]; // saving an empty box removes it
    saveAssociations();
    renderAssociation(assocCard);
    focusSubmit();
  }

  function cancelAssociationEdit() {
    if (assocCard) renderAssociation(assocCard);
    focusSubmit();
  }

  // After editing, put focus back on the submit button so Enter moves on
  function focusSubmit() {   // back to the answer box in a typing round (Enter moves on from there, and a phone keeps its keyboard)
    const ans = document.getElementById('answer');
    if (ans && container.dataset.view === 'game') { ans.focus(); return; }
    const sub = document.getElementById('submit');
    if (sub) sub.focus();
  }

  // Player overrules a wrong IT→EN verdict: undo the logged error, restore the
  // streak and score as if the answer had been accepted
  function acceptOverride(card, prevStreak) {
    roundMissed.delete(card.key);
    if (roundLog[index] && roundLog[index].key === card.key) { roundLog[index].miss = false; drawDots(); }
    if (isFormCard(card)) formRight(card);
    else {
      if (srsUndoLast(subject, direction, card.noun)) srsAnswer(subject, direction, card.noun, true);
      srsTwinsRight(subject, direction, card.noun);
      histRight(partOf(subject, card.noun), direction);
      const s = stats[card.noun];
      if (s && s.wrong > 0) { s.wrong -= 1; saveStats(); }
    }
    score++;
    streak = prevStreak + 1;
    bestStreak = Math.max(bestStreak, streak);
    scoreEl.textContent = score;
    const fb = document.getElementById('feedback');
    fb.className = 'feedback correct';
    const noteHTML = numeriPartsHTML(card) + exampleHTML(card) + noteBlockHTML(card);
    const pronHTML = isVerbSubject() ? ` <span class="pron">${card.pron}</span>` : '';
    fb.innerHTML = `<div class="feedback-body">✓ Counted as correct — <strong>${enShown(card.english)}</strong>${pronHTML}${speakBtnHTML()}${assocHookHTML()}${noteHTML}<div class="assoc assoc-foot" id="assoc-foot"></div></div>`;
    shapeBack(fb);
    renderAssociation(card);
    wireSpeakBtn(card);
    endRetype();
    focusSubmit(); // Enter now moves on
  }

  // Replay just the cards missed in the round that finished. Like a mid-game Focus,
  // it's a filter on the session: the pool stays the full original set (so Deck size
  // can grow back out and Focus lists everything, missed cards ticked), and the
  // missed cards become the set in play. Going back to setup ends it.
  function practiseMissed(cards) {
    if (!cards || !cards.length) return;
    sessionMaxDeck = cards.slice();   // these are the pool's own card objects
    sessionFocused = true;
    sessionIsReview = true;
    savedLive = false;   // the missed cards are a round of their own; the saved deck stays as it was
    newRoundId();        // a deck of its own: L'ultimo mazzo, from here
    deck = cards.slice();
    startGame();   // the session is set, so this shuffles these cards and starts
  }

  // A quick round of the missed cards still not right, then back to this round's summary, the deck untouched.
  // The finished round is set aside whole (its deck, score and session layers) and put back by showComplete.
  function quickRound(cards) {
    if (!cards || !cards.length) return;
    const back = { deck: deck.slice(), score, streak, bestStreak, missed: roundMissed, fixed: missedFixed, log: roundLog,
      maxDeck: sessionMaxDeck, focused: sessionFocused, isReview: sessionIsReview, live: savedLive };
    savedLive = false;   // the saved deck stays as it was
    if (!sessionMaxDeck || !sessionMaxDeck.length) sessionMaxDeck = cards.slice();   // so startGame replays these, not the setup
    deck = cards.slice();
    detour = back;   // before its first card: L'ultimo mazzo stays the round it came from (startGame's replay keeps it)
    startGame();
  }
  function endDetour() {
    const d = detour;
    detour = null;
    deck.forEach(c => { if (!d.missed.has(c.key) || roundMissed.has(c.key)) return; d.fixed.add(c.key); });   // right this time
    ({ deck, score, streak, bestStreak, missed: roundMissed, fixed: missedFixed, log: roundLog, maxDeck: sessionMaxDeck, focused: sessionFocused, isReview: sessionIsReview, live: savedLive } = d);
    index = deck.length;
    scoreEl.textContent = String(score);
    totalEl.textContent = deck.length;
  }

  // Switch translation direction: same deck, reshuffled, from card one
  // Numeri's switch (Nov 2026): the hand's one direction, in numbers' words — In lettere is EN → IT,
  // In cifre is IT → EN, and A orecchio is Listen, answered in digits. Each keeps its own progress.
  function numeriSetMode(dir) {
    direction = dir;
    Object.values(subjectState).forEach(st => { st.direction = direction; });
    document.querySelectorAll('#direction-toggle .mode-option').forEach(b => b.classList.toggle('active', b.dataset.direction === direction));
    document.querySelectorAll('#mode-toggle .mode-option').forEach(b => { b.classList.toggle('active', b.dataset.mode === direction); b.setAttribute('aria-pressed', String(b.dataset.mode === direction)); });
    stats = loadStats();
    if (document.getElementById('setup-meta')) renderSetupMeta();
    updateReadout();
    const mapBox = document.getElementById('noun-map');
    if (mapBox) drawNounMap(mapBox);
  }
  // The builder (Nov 2026): any number, spelled out in parts with the rule it uses
  const NUMERI_RULES = [
    ['Tens drop their vowel before <em>uno</em> and <em>otto</em>', 'ventuno · ventotto · centottanta'],
    ['<em>Tre</em> at the end takes an accent', 'ventitré · centotré · milletré'],
    ['<em>Cento</em> stays, <em>mille</em> becomes <em>mila</em>', 'duecento · duemila'],
    ['All one word, however long', 'duemilaventisei'],
    ['Millions are nouns: <em>di</em> before the thing', 'un milione di euro · due milioni']];
  function numeriBuildHTML(raw) {
    const s = String(raw).replace(/[.\s']/g, '');
    if (!/^\d{1,12}$/.test(s)) return `<p class="nb-hint">${s ? 'Whole numbers only — up to 999.999.999.999.' : 'Type a number to see it built.'}</p>`;
    const n = Number(s), w = numeriWords(n), parts = numeriParts(n);
    const rule = /(vent|trent|quarant|cinquant|sessant|settant|ottant|novant)(uno|otto)/.test(w) ? 'The tens drop their vowel before <em>uno</em> and <em>otto</em>.'
      : /centottant/.test(w) ? '<em>Cento</em> loses its o before <em>ottanta</em>.' : /tré$/.test(w) ? 'The final <em>tre</em> takes an accent.'
      : / /.test(w) ? '<em>Milione</em> and <em>miliardo</em> are written apart.' : n >= 2000 && n < 1e6 ? '<em>Mille</em> becomes <em>mila</em>, all one word.' : 'All one word.';
    return `<div class="nb-words">${escapeHTML(w)}</div>
      <div class="nb-parts">${parts.map(p => `<span class="nb-part"><span class="nb-pw">${escapeHTML(p.w)}</span><span class="nb-pv">${numeriDigits(p.v)}</span></span>`).join('')}</div>
      <p class="nb-why">${rule}</p>`;
  }
  document.addEventListener('input', e => {
    if (e.target && e.target.id === 'numeri-build') { const out = document.getElementById('numeri-out'); if (out) out.innerHTML = numeriBuildHTML(e.target.value); }
  });
  document.addEventListener('click', e => {
    if (!e.target.closest || !e.target.closest('#numeri-say')) return;
    const s = (document.getElementById('numeri-build') || {}).value || '', digits = String(s).replace(/[.\s']/g, '');
    if (/^\d{1,12}$/.test(digits)) speak(numeriWords(Number(digits)));
  });
  // A number's parts on the answer side: 1989 → mille · novecento · ottanta · nove (cardinals and years from 20)
  function numeriPartsHTML(card) {
    if (!card || !card.num || !/^[ny]\d+$/.test(card.noun || card.key || '')) return '';
    const n = Number(String(card.noun || card.key).slice(1));
    if (n < 20) return '';
    return `<div class="nb-parts fb-parts">${numeriParts(n).map(p => `<span class="nb-part"><span class="nb-pw">${escapeHTML(p.w)}</span><span class="nb-pv">${numeriDigits(p.v)}</span></span>`).join('')}</div>`;
  }
  const NUMERI_SHORT = { 'en-it': 'In lettere', 'it-en': 'In cifre', listen: 'A orecchio' };
  const dirShort = () => (SUBJECTS[subject].numeri ? NUMERI_SHORT[direction] || NUMERI_SHORT['en-it'] : SUBJECTS[subject].pronomi ? PRON_SHORT[direction] || PRON_SHORT['en-it'] : DIR_LABELS[mapDir(subject)].short);   // the map's and I progressi's: English → Italian where Italian → English is earned
  function setDirection(dir) {   // the round's direction, dealt again: the band's switch went (Dec 19 2026); the tests still turn a round with it
    unflip();
    if (dir === direction) return;
    direction = dir;
    stats = loadStats();
    startGame();
  }

  // ===== The round's topics, on its end card (Dec 2026, Nassim chose A of the canvas "Il Mazzo — the end of a round,
  // richer", JUZDNkNyUCwupYbWb9PqGd, without its La mappa link) =====
  // I temi del giro: each topic the round's words come from, drawn as La mappa draws its row — a square a word in the
  // map's colours and order — with the round's own words outlined, those that became known in it ringed in gold, and the
  // % before → now. Most played first; at most ROUND_TOPICS_MAX rows, the rest counted. A round across sections (the
  // hand, Ripasso) names each section over its rows. Nothing is saved: roundBefore holds the before, in memory.
  const ROUND_TOPICS_MAX = 6;
  function roundCell(card) {   // a card's square on its section's map: the section, and its key there (a form, in Conjugations)
    const s = (card && card.subject) || subject, cfg = SUBJECTS[s];
    if (!cfg || !cfg.map || !cfg.themes || !cfg.themes.length) return null;
    if (formsOn(s)) return isFormCard(card) ? { s, key: formKey(card.noun, card.person), store: 'forme' } : null;
    return { s, key: card.noun, store: s };
  }
  function noteRoundBefore(card) {
    const c = roundCell(card), id = c && `${c.s}|${c.key}`;
    if (!c || roundBefore.has(id)) return;
    const dir = mapDir(c.s);
    roundBefore.set(id, knowState(loadSrs(c.store, dir)[c.key], readStats(c.store, dir)[c.key]).known);
  }
  function roundTopicsHTML() {
    const played = new Map();   // section → the keys of its squares this round played
    for (const card of deck) {
      const c = roundCell(card);
      if (!c) continue;
      if (!played.has(c.s)) played.set(c.s, new Set());
      played.get(c.s).add(c.key);
    }
    const rows = [];
    for (const [s, keys] of played) {
      const themes = SUBJECTS[s].themes, sc = mapScope(s);
      themes.forEach((t, i) => {
        if (themes.some(o => o.sub === t.key)) return;   // a topic with rows inside: its rows show the squares
        const n = sc.keys(t).filter(k => keys.has(k)).length;
        if (n) rows.push({ s, sc, t, n, i });
      });
    }
    if (!rows.length) return '';
    const order = [...played.keys()];
    rows.sort((a, b) => b.n - a.n || order.indexOf(a.s) - order.indexOf(b.s) || a.i - b.i);
    const shown = rows.slice(0, ROUND_TOPICS_MAX), more = rows.length - shown.length, sections = order.filter(s => shown.some(r => r.s === s));
    // Cleaner (Dec 17 2026, Nassim, "A, cleaner" of the canvas "Il Mazzo — the end card, restructured"): no heading, no
    // key, no gold ring; every word the round played outlined; the % now on the right with what the round changed under it
    const row = r => {
      const x = scopeTopic(r.sc, r.t), keys = played.get(r.s), unit = r.sc.forms ? ' forms' : '';
      let up = 0, down = 0;
      const sq = c => {
        const id = `${r.s}|${c.key}`, was = roundBefore.has(id) ? roundBefore.get(id) : c.known;
        if (c.known && !was) up++; else if (was && !c.known) down++;
        return `<i class="map-cell${c.seen ? '' : ' new'}${c.known ? ' known' : ''}${c.fade ? ' fading' : ''}${keys.has(c.key) ? ' in' : ''}"${c.seen ? ` style="${mapCellStyle(c)}"` : ''} title="${escapeHTML(mapCellTitle(c))}"></i>`;
      };
      const grouped = r.sc.forms && activePersons(r.s).length > 1;   // each verb's forms side by side, as the map has them
      const strip = grouped ? formVerbGroups(x).map(g => `<span class="map-verb">${g.cells.map(sq).join('')}</span>`).join('') : x.cells.map(sq).join('');
      const opens = x.ways === 'open' && x.known - up + down < x.need;
      // a frequency band's English (the next 50) says nothing its numbers don't; Presente's say which list
      const en = !x.t.band ? x.t.en : x.t.group ? (x.t.handEn || '').split(' · ')[0] : '';
      const pct = x.done ? mapScoreHTML(x) : `<span class="rt-pct" title="${x.known} of ${x.cells.length} known">${x.pct}%</span>`;
      return `<div class="rt-row" data-topic="${escapeHTML(x.t.key)}">
            <span class="map-name rt-name"><span class="map-it">${x.t.label}</span>${en ? `<span class="map-en">${en}</span>` : ''}`
        + `${r.n < x.cells.length ? `<span class="rt-line">${r.n}${unit} this round</span>` : ''}`
        + `${opens ? '<span class="rt-opens">⇄ IT → EN now open</span>' : ''}</span>
            <span class="rt-strip${grouped ? ' map-forms' : ''}" aria-hidden="true">${strip}</span>
            <span class="rt-score">${pct}${up ? `<span class="rt-up">+${up} known</span>` : ''}${down ? `<span class="rt-down">−${down} known</span>` : ''}</span>
          </div>`;
    };
    const body = sections.map(s => `${sections.length > 1 ? `<div class="rt-sec">${escapeHTML(navLabel(s))}</div>` : ''}<div class="rt-rows">${shown.filter(r => r.s === s).map(row).join('')}</div>`).join('');
    return `
        <div class="round-topics">
          ${body}
          ${more ? `<div class="rt-more">+ ${more} more topic${more === 1 ? '' : 's'}</div>` : ''}
        </div>`;
  }

  function showComplete() {
    unflip();
    if (detour) endDetour();   // a quick round's end: back to the round it left
    drawDots();
    const pct = Math.round((score / deck.length) * 100);
    // The message (Dec 17 2026, Nassim: the encouraging line isn't needed): only a review's, which says what became of the cards
    let msg = '';

    // The cards missed this round, in the order they came up
    const missed = deck.filter(c => roundMissed.has(c.key));
    if (sessionIsReview && missed.length === 0) msg = 'Tutto giusto! Every card you missed is now right.';
    if (reviewMode && !sessionIsReview) {
      msg = missed.length === 0 ? 'Fatto! Every card in today\'s review was right — they\'ll be back in a few days.'
        : 'Fatto! The ones you missed will be back tomorrow; the rest are scheduled further out.';
    }
    const missedLabel = c => c.person ? `${c.pronounLabel.split(' / ')[0]} ${c.italian}` : c.italian;
    const MAX_SHOWN = 20;
    const left = missed.filter(c => !missedFixed.has(c.key)), nowRight = missed.length - left.length;   // after quick rounds
    // no heading over the missed (the buttons say what they are); each button says what it does, its title the rest
    const which = nowRight ? (left.length === 1 ? 'the one left' : `the ${left.length} left`) : left.length === 1 ? 'the one I missed' : `the ${left.length}`;
    const missedHTML = missed.length ? `
        <div class="missed" role="group" aria-label="Missed this round${nowRight ? ` · ${left.length ? `${nowRight} now right` : 'all now right'}` : ''}">
          <div class="missed-list">${missed.slice(0, MAX_SHOWN).map(c => `<span class="missed-item${missedFixed.has(c.key) ? ' fixed' : ''}">${escapeHTML(missedLabel(c))}</span>`).join('')}${missed.length > MAX_SHOWN ? `<span class="missed-more">+ ${missed.length - MAX_SHOWN} more</span>` : ''}</div>
          ${left.length ? `<div class="missed-actions">
            <button type="button" class="missed-quick" id="missed-quick" title="Then back to this summary">↻ Quick round of ${which}</button>
            <button type="button" class="missed-deck" id="practise-missed" title="Replaces your ${deck.length}">⇄ Make ${which} my deck</button>
          </div>` : ''}
        </div>` : '';
    const middle = [roundTopicsHTML(), missedHTML].filter(h => h.trim()).join('<hr class="complete-rule">');   // a rule under the topics too (Dec 17 2026)
    const back = pcBack ? `Back to ${sceneOn ? 'Le scene' : navLabel(pcBack.subject)}` : reviewMode ? 'Back to setup' : `Change ${SUBJECTS[subject].itemWords}`;

    container.dataset.view = 'complete'; syncPinnedChart(); syncRoute();
    // The end card (Dec 17 2026, Nassim chose "A, cleaner" of the canvas "Il Mazzo — the end card, restructured"): the
    // result; the round (its topics, the missed and their two buttons); the next round. Thin rules part them, no headings;
    // the way out is a × in the corner.
    gameArea.innerHTML = `
      <div class="card complete">
        <button type="button" class="complete-close" id="back-to-setup" aria-label="${escapeHTML(back)}" title="${escapeHTML(back)}">×</button>
        <div class="badge">${sessionIsReview || reviewMode ? 'FINE DEL RIPASSO' : 'FINE DELLA SESSIONE'}</div>
        <h2>${score}<span style="color: var(--ink-faded); font-weight: 400;">/${deck.length}</span></h2>
        <div class="pct">${pct}% &nbsp;·&nbsp; best streak ${bestStreak}</div>
        ${msg ? `<p class="msg">${msg}</p>` : ''}
        ${middle.trim() ? `<hr class="complete-rule">${middle}` : ''}
        <hr class="complete-rule">
        <div class="complete-actions">
          <div class="game-trim" id="game-trim"></div>
          <button type="button" class="submit" id="play-again">↻ Play again · ${deck.length} card${deck.length === 1 ? '' : 's'}</button>
        </div>
      </div>
    `;
    controlsEl.innerHTML = '';
    delete container.dataset.round;
    closeRoundMenu();
    refreshDeckSliders();   // the next round's size, on the end card (the round menu is empty now)
    if (left.length) {
      document.getElementById('practise-missed').addEventListener('click', () => practiseMissed(left));
      document.getElementById('missed-quick').addEventListener('click', () => quickRound(left));
    }
    document.getElementById('play-again').addEventListener('click', startGame);
    document.getElementById('back-to-setup').addEventListener('click', showSetup);
  }

  // Global Enter handler — works whether input is focused, disabled, or focus is elsewhere
  document.addEventListener('keydown', (e) => {
    // While typing an association, Enter saves it and Escape cancels —
    // neither should submit or advance the card
    if (e.target && e.target.id === 'assoc-input') {
      if (e.key === 'Enter') { e.preventDefault(); saveAssociation(); }
      else if (e.key === 'Escape') { e.preventDefault(); cancelAssociationEdit(); }
      return;
    }
    // While the focus modal is open it owns the keyboard: Escape closes it,
    // Enter in the top-N box applies it, and Enter never submits the card behind
    const modal = document.getElementById('focus-modal');
    if (modal && !modal.hidden) {
      if (e.key === 'Escape') modal.hidden = true;
      else if (e.key === 'Enter' && e.target && e.target.id === 'focus-top-input') {
        e.preventDefault();
        applyFocusTop();
      }
      return;
    }
    const chart = document.getElementById('chart-overlay');
    if (chart && !chart.hidden && !chart.classList.contains('pinned')) {
      if (e.key === 'Escape') { e.preventDefault(); closeChart(); }
      return;
    }
    if (container.dataset.view === 'passive') return;   // A spasso: nothing to submit
    if (e.key === 'Enter' && e.shiftKey && container.dataset.view === 'game' && (listening || micAvailable())) {   // ⇧ Enter: say it (again to stop)
      e.preventDefault();
      startListening();
      return;
    }
    if (e.key !== 'Enter') return;
    if (container.dataset.view === 'complete') {   // the summary: Enter plays the round again, like its main button
      if (e.target && e.target.closest && e.target.closest('button')) return;   // a focused button keeps its Enter
      e.preventDefault();
      const again = document.getElementById('play-again');
      if (again) again.click();
      return;
    }
    if (container.dataset.view !== 'game') return;
    // the band (the slider, its buttons) and the header's buttons keep their own Enter
    if (e.target && e.target.closest && e.target.closest('#controls, #round-menu-btn, #change-btn')) return;
    e.preventDefault();
    handleSubmit();
  });

  // ===== Hand-pick / focus modal — module-scope so both setup and mid-game can use it =====
  let focusChecked = new Set();
  let focusContext = 'setup'; // 'setup' | 'game'

  // Returns the source pool of noun keys for the focus modal, based on context
  function focusSourceKeys() {
    if (focusContext === 'setup') {
      // Nothing selected yet → offer the whole deck to pick from
      return selectedNouns.size ? selectedNouns : new Set(nounData.map(n => n.noun));
    }
    if (focusContext === 'game' && sessionPool) {
      // Mid-game the list offers the whole setup selection, not just the
      // cards currently in play — so you can bring excluded cards back in
      return new Set(sessionPool.map(c => c.noun));
    }
    return new Set();
  }

  function openFocusModal(context) {
    const modal = document.getElementById('focus-modal');
    if (!modal) return;
    focusContext = context;
    const source = focusSourceKeys();
    let defaultSort = 'weakness';
    if (context === 'game') {
      // Pre-check what's in play right now; everything else is available to add
      focusChecked = new Set(deck.map(c => c.noun));
      if (focusChecked.size < source.size) defaultSort = 'checked';
    } else {
      focusChecked = new Set(source); // setup: start with all cards checked
    }
    document.getElementById('focus-search').value = '';
    document.getElementById('focus-top-input').value = '';
    document.getElementById('focus-sort').value = defaultSort;
    populateFocusList();
    modal.hidden = false;
    setTimeout(() => document.getElementById('focus-search').focus(), 0);
  }

  function closeFocusModal() {
    const modal = document.getElementById('focus-modal');
    if (modal) modal.hidden = true;
  }

  function populateFocusList() {
    const list = document.getElementById('focus-list');
    if (!list) return;
    const search = document.getElementById('focus-search').value.toLowerCase().trim();
    const sortMode = document.getElementById('focus-sort').value;
    const source = focusSourceKeys();

    let items = nounData.filter(n => source.has(n.noun));

    if (search) {
      items = items.filter(n =>
        n.noun.toLowerCase().includes(search) ||
        n.en.toLowerCase().includes(search) ||
        n.it.toLowerCase().includes(search)
      );
    }

    items.sort((a, b) => {
      if (sortMode === 'alpha') return a.noun.localeCompare(b.noun);
      if (sortMode === 'frequency') return compareFrequency(a.noun, b.noun);
      if (sortMode === 'checked') {
        // Checked cards first, then weakest within each group
        const ca = focusChecked.has(a.noun) ? 0 : 1;
        const cb = focusChecked.has(b.noun) ? 0 : 1;
        if (ca !== cb) return ca - cb;
        return compareWeakness(a.noun, b.noun);
      }
      if (sortMode === 'weakness') return compareWeakness(a.noun, b.noun);
      if (sortMode === 'unseen') {
        const sa = stats[a.noun]?.seen ?? 0;
        const sb = stats[b.noun]?.seen ?? 0;
        if (sa !== sb) return sa - sb;
        return a.noun.localeCompare(b.noun);
      }
      return 0;
    });

    if (items.length === 0) {
      const msg = source.size === 0
        ? (focusContext === 'setup'
            ? 'Nothing selected yet. Close this and pick a theme or click Select all first.'
            : 'No cards available in this game.')
        : `No matches for "${search}".`;
      list.innerHTML = `<div class="focus-empty">${msg}</div>`;
    } else {
      list.innerHTML = items.map(n => {
        const stat = stats[n.noun] || { seen: 0, wrong: 0 };
        let statText;
        if (stat.seen === 0) statText = 'mai visto';
        else if (stat.wrong === 0) statText = `${stat.seen} ✓`;
        else statText = `${stat.wrong}/${stat.seen} err · ${Math.round(stat.wrong / stat.seen * 100)}%`;
        const checked = focusChecked.has(n.noun) ? ' checked' : '';
        return `<label class="focus-item"><input type="checkbox" data-noun="${n.noun}"${checked}/><span class="focus-en">${n.en}</span><span class="focus-it">${n.it}</span><span class="focus-rank" title="Frequency rank among the deck's nouns">#${Number.isFinite(rankOf(n.noun)) ? rankOf(n.noun) : '–'}</span><span class="focus-stat">${statText}</span></label>`;
      }).join('');
    }

    updateFocusCount();
  }

  // Check exactly the N most common cards in the modal's pool (selection in
  // setup, session pool in game) and show them in frequency order
  function applyFocusTop() {
    const n = parseInt(document.getElementById('focus-top-input').value, 10);
    if (!Number.isFinite(n) || n <= 0) return;
    const ranked = [...focusSourceKeys()].sort(compareFrequency);
    focusChecked = new Set(ranked.slice(0, n));
    document.getElementById('focus-search').value = '';
    document.getElementById('focus-sort').value = 'frequency';
    populateFocusList();
  }

  function updateFocusCount() {
    const source = focusSourceKeys();
    document.getElementById('focus-count').textContent = focusChecked.size;
    document.getElementById('focus-total').textContent = source.size;
  }

  function applyFocus() {
    if (focusChecked.size === 0) {
      // Refuse to apply an empty selection — that would leave nothing to play
      return;
    }
    if (focusContext === 'setup') {
      selectedNouns = new Set(focusChecked);
      gameArea.querySelectorAll('.verb-chip').forEach(chip => {
        if (selectedNouns.has(chip.dataset.noun)) chip.classList.remove('unselected');
        else chip.classList.add('unselected');
      });
      updateReadout();
    } else if (focusContext === 'game') {
      // Rebuild the game around the picked cards. The pool is left untouched,
      // so excluded cards stay available to Focus and Deck size later.
      // sessionPool already holds render-ready card objects (english/italian/…).
      const pickedCards = sessionPool.filter(c => focusChecked.has(c.noun));
      sessionMaxDeck = pickedCards;
      sessionFocused = true;
      sessionIsReview = false;   // your own pick, no longer just the missed cards
      unflip();
      deck = inPlayOrder(shuffleDeck(pickedCards));
      roundLog = [];
      closePeek();
      index = 0;
      score = 0;
      streak = 0;
      bestStreak = 0;
      scoreEl.textContent = '0';
      totalEl.textContent = deck.length;
      // Reset the input, feedback, and render the first card
      gameArea.innerHTML = cardHTML;
      showGameControls();
      document.getElementById('submit').addEventListener('click', handleSubmit);
    document.getElementById('skip-btn').addEventListener('click', () => handleSubmit(true));
    document.getElementById('mic-btn').addEventListener('click', startListening);
      render();
    }
    closeFocusModal();
  }

  // Inject modal HTML into container once, wire listeners once
  container.insertAdjacentHTML('beforeend', `
    <div class="focus-modal" id="focus-modal" hidden>
      <div class="focus-panel" role="dialog" aria-label="Focus on specific cards">
        <div class="focus-header">
          <h3>Focus on specific cards</h3>
          <button type="button" class="focus-close" id="focus-close" aria-label="Close">✕</button>
        </div>
        <div class="focus-toolbar">
          <input type="search" id="focus-search" placeholder="Search…" autocomplete="off" />
          <select id="focus-sort">
            <option value="checked">Checked first</option>
            <option value="weakness">Weakest first</option>
            <option value="alpha">A–Z</option>
            <option value="unseen">Unseen first</option>
            <option value="frequency">Most common first</option>
          </select>
          <button type="button" class="ghost" id="focus-all-btn">Check all shown</button>
          <button type="button" class="ghost" id="focus-none-btn">Uncheck all shown</button>
          <div class="focus-top">
            ↳ Check only the
            <input type="number" id="focus-top-input" min="1" placeholder="20" inputmode="numeric" autocomplete="off" />
            most common
            <button type="button" class="ghost" id="focus-top-btn">Check</button>
          </div>
        </div>
        <div class="focus-list" id="focus-list"></div>
        <div class="focus-footer">
          <span class="focus-count-label"><strong id="focus-count">0</strong> selected of <span id="focus-total">0</span></span>
          <div class="focus-actions">
            <button type="button" class="ghost" id="focus-cancel">Cancel</button>
            <button type="button" class="submit focus-apply-btn" id="focus-apply">Apply</button>
          </div>
        </div>
      </div>
    </div>
  `);

  document.getElementById('focus-close').addEventListener('click', closeFocusModal);
  document.getElementById('focus-top-btn').addEventListener('click', applyFocusTop);
  document.getElementById('focus-cancel').addEventListener('click', closeFocusModal);
  document.getElementById('focus-apply').addEventListener('click', applyFocus);
  document.getElementById('focus-search').addEventListener('input', populateFocusList);
  document.getElementById('focus-sort').addEventListener('change', populateFocusList);
  document.getElementById('focus-all-btn').addEventListener('click', () => {
    document.querySelectorAll('#focus-list input[type=checkbox]').forEach(cb => {
      focusChecked.add(cb.dataset.noun);
      cb.checked = true;
    });
    updateFocusCount();
  });
  document.getElementById('focus-none-btn').addEventListener('click', () => {
    document.querySelectorAll('#focus-list input[type=checkbox]').forEach(cb => {
      focusChecked.delete(cb.dataset.noun);
      cb.checked = false;
    });
    updateFocusCount();
  });
  document.getElementById('focus-list').addEventListener('change', (e) => {
    const cb = e.target;
    if (cb.type !== 'checkbox' || !cb.dataset.noun) return;
    if (cb.checked) focusChecked.add(cb.dataset.noun);
    else focusChecked.delete(cb.dataset.noun);
    updateFocusCount();
  });
  document.getElementById('focus-modal').addEventListener('click', (e) => {
    if (e.target.id === 'focus-modal') closeFocusModal();
  });

  // Initial mount: reopen whichever subject was used last
  let initialSubject = 'nouns';
  try {
    const saved = localStorage.getItem(SUBJECT_KEY);
    if (SUBJECTS[saved]) initialSubject = saved;
  } catch (e) { /* storage unavailable */ }
  const startRoute = parseRoute(location.hash);   // a link to somewhere (Dec 2026): its section wins
  if (startRoute && startRoute.s) initialSubject = startRoute.s;
  applySubject(initialSubject);
  raccontiRebuild();   // the stories' deck, from the marks saved on this device
  loadHand();   // your hand as you left it (Dec 2026)
  routeStart(startRoute);   // showSetup(), then the page the address asks for
  syncStart();
