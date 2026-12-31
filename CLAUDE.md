# Memento Vocabula — guide for Claude Code

Italian flashcards for one learner (Nassim), served by GitHub Pages at https://nassim55.github.io/il-mazzo/. Read `README.md` for what the app does. It was **Il Mazzo** until Dec 31 2026: older notes, comments and canvases say so, and so do the repository, the address, the server and the saved data (see *The name* in `docs/decisions.md`).

**The design log is `docs/decisions.md`.** It holds how every feature works and why: what Nassim chose (and from which canvas), what was tried and dropped, the traps. Search it for the feature before changing anything, and add a dated entry there for each design decision (not here). This file keeps only the rules.

## Files

| File | What's in it |
|---|---|
| `index.html` | The markup only (~9 KB): the CSP, the static shell, then `app.css`, `data.js`, `scenes.js`, `app.js`, each as `?v=<BUILD>` |
| `app.css` | Every style. Later rules override earlier ones; many "CSS at the end of the stylesheet" blocks are a design's own layer |
| `data.js` | Self-contained data: word lists, notes, `ORIGINS_TEXT`, stories, frequency orders, `IT_WEIGHTS`. Runs first |
| `scenes.js` | The Scenes pictures (`SCENES`): plain data, built by `node tools/scenes/build.js` from the drawings in `tools/scenes/` — edit those, never this file |
| `scenes/` | The Scenes paintings (`strada.jpg`). A changed one needs `node tools/scenes/trace.js strada`, then `build.js`, and `CACHE` bumped in `sw.js` |
| `app.js` | All the code. A `→ data.js: NAME` line marks where each data block sat |
| `sw.js`, `manifest.webmanifest`, `icons/` | The installable app, offline |
| `version.json`, `tools/stamp.sh` | The release stamp |
| `worker/` | The sync server (Cloudflare Worker + D1) |
| `tools/billing-kill-switch/` | A Cloud Run function that unlinks the Text-to-Speech project's billing at its budget; Nassim deploys it from the console (its README). Not published |
| `audio/` | The Racconti's recordings, two a story (`<id>.m4a`, and `<id>-slow.m4a` for the player's Slow), made by `node tools/narrate/record.js` with `RACCONTI_AUDIO` in `data.js` — never edit either by hand |
| `audio/cards/` | What Hands-free says of every card, and a round reads aloud, an MP3 a line, made by `node tools/narrate/cards.js` with `CARD_AUDIO` in `data.js` — never by hand either. All the app has to play: nothing asks Google while it runs |
| `tools/narrate/` | `record.js` records the stories (and, with `words.js`, times each word: no key needed for that part), `cards.js` the cards' lines, `audition.js` a story's opening in other voices; Nassim runs them (they ask for his key). Not published |
| `tests/` | jsdom suites; `tests/harness.js` boots the page |
| `native/` | The iPhone app (trial): the site's files in a Capacitor shell, its own `package.json`; see `native/README.md`. Not published or tested by CI |

`data.js`, `scenes.js` and `app.js` are classic scripts sharing one global scope. **`data.js` and `scenes.js` may hold only plain data** — arrays, objects, strings; no functions, no name from `app.js` (it runs first). Data that needs a helper to build stays in `app.js`. `tests/split.test.js` checks this. A new file the page, `sw.js` or the manifest needs goes in `site-files.txt` (the deploy publishes exactly that list) and, if it should work offline, in `sw.js`'s `SHELL` with `CACHE` bumped.

## Workflow for every change

1. Make the change (markup in `index.html`, styles in `app.css`, data in `data.js`, code in `app.js`).
2. Add or update tests in `tests/` for any new behaviour.
3. Run `tools/stamp.sh` (writes the same UTC mark into `app.js`'s `BUILD`, the four `?v=` in `index.html` and `version.json`).
4. Run `npm test` — **every suite must pass**. One suite: `node tests/<name>.test.js`; a subset: `npm test -- hand`.
5. Commit with a descriptive message and push:
   - **On a laptop**: push to `main`. GitHub Actions re-tests it and publishes the site.
   - **In Claude Code on the web**: push your `claude/…` branch; Actions tests it and, if every suite passes, merges it into `main` and publishes.

If a suite fails, fix the cause; never weaken a test to make it pass unless the behaviour change was requested (then update the test and say why in the commit). Design choices: Nassim usually picks from mock-ups on a canvas; build what he chose, and record it in `docs/decisions.md`.

## Rules that protect the user's data

- **Never rename saved-data keys.** Progress lives in each browser's localStorage under keys such as `sostantivi-stats-v1`, `mazzo-scene-v1` (Scenes), `verbi-regolari-stats` (old `{attempts, wrongs}` format — keep it), `aggettivi-stats-v1`, `frasi-stats-v1`, their `-iten` / `-listen` variants, the `:srs` review schedules, the `:hist` histories, the `*-assoc-v1` association keys, the Racconti's `racconti-stats-*` and `mazzo-racconti-*` keys, Participi's `participi-*`, `flipcards-subject`, `mazzo-audio-v1` and `mazzo-ripasso-dir`. Renaming any of them silently wipes the user's history. Presente has no stores of its own: it routes to `verbs`' and `irregular`'s (`partOf`), as `determiners`, `pronouns` and `expressions` do to the six grammar sections they joined; its conjugations' own records are `presente-forme-*` (the hidden `forme` section).
- `BACKUP_APP` (`il-mazzo`) and the `il-mazzo-` in front of `CACHE` keep the app's old name: with a new one, old backups wouldn't restore and old offline copies wouldn't be cleared.
- Keys are slugs of the Italian for sentence cards (`sentenceKey`): editing a sentence's Italian starts its history afresh.
- New saved data goes in new keys, and must be added to `storageKeys()` so backups include it. New *progress* data must also be added to `syncedKeys()` with a merge rule (and a test in `sync-merge`). Any code that saves progress calls `syncTouched()` after writing. A new store or field also needs its rule in `CLEAN` (`cleanKind`), which must pass everything the app has ever written there: what fails it is deleted (`saved-data`).
- `mazzo-sync-meta-v1` and `mazzo-sync-base-v1` are per-device sync bookkeeping: never in backups, never synced.
- `tests/fixtures/original-*.html` are the user's original standalone games, used to prove the ports haven't drifted. Never edit them.

## Conventions

- No regressions: existing features keep working exactly as before unless the user asks otherwise.
- British English in UI text and notes ("practise" as the verb, "colour"). UI labels are in English (`english-labels` suite); Italian is what's being learnt, the names of topics, their groups, the pictures and the stories, and the app's own name is Latin (`APP_NAME` in `app.js`; `index.html` and the manifest have their own, and `app-name` checks they agree). A label with a slip carries `data-gloss` and needs a `GLOSS` entry giving its Italian (`gloss` suite). `docs/decisions.md` before Dec 30 2026 uses the old Italian names.
- Answers are lenient where it doesn't matter (accents, punctuation, capitals) and strict where it does (articles for nouns, *tu*/*Lei* in phrases, pronouns for verbs). A word in the card's *Also* row is right (`judge`); one with a card of its own is asked again, uncounted. A new verb there with no card needs its line in `SYNONYM_FORMS` (`synonyms` suite).
- Card notes: one to three short plain sentences — Italian and source words in `<em>`, English words cited as words in `<b>`, no quote marks, no colons inside sentences, no `<br>` (the sentences run on, the tip too); never repeat what the origin line shows. Facts only: the origin where established, *probably*/*perhaps* where disputed, false friends flagged, never folk etymology. Every noun has a note and an `ORIGINS_TEXT` line (`notes-style`, `noun-notes`, `origins` suites).
- New nouns: note, `ORIGINS_TEXT` line, a place in `NOUN_FREQUENCY_ORDER` by the same score, exactly one topic (the one its English meaning suits best; the start-up check warns otherwise), an `IT_WEIGHTS` entry; English prompts unique (bracket to disambiguate). Adding words can change how story and sentence words resolve: compare every resolution before and after, and pin senses where needed.
- Adding or changing a card's Italian or English: ask Nassim to run `node tools/narrate/cards.js` (it needs his Google key, and records only what's new) and commit the recordings with the change: `narrate-cards` fails on any line without one, so nothing is published unrecorded. The app and the Worker never ask Google for speech (it costs money; `spasso-recorded` checks). What a card says aloud is `sayText` and `spokenEnglish`: changing either can change thousands of lines (`--list` counts them).
- Verb pronunciations: the syllabifier marks stress by rule; verbs with early or unusual stress need a `pronMap` entry.
- Frequency rankings blend written (wordfreq) and spoken (OpenSubtitles) counts, weighted by part-of-speech share in the Italian UD treebanks; method notes sit beside each data block. The adjectives' first 100 are the user's original game: keep them first and unchanged.
- Layout must work from desktop down to 320px phones with no sideways scroll.
- Syncing is invisible by the user's choice: no status, panel or wording about it in the UI (`sync-client` checks).
- Security policy: scripts come only from the site's own files and Google's sign-in. Never add an inline `<script>` or an `on…=` handler (`csp` checks). Saved data, backups, links and the server's copy are outside input: escape them on the way to the page.

## Traps worth knowing

- A card with a `person` field is a verb card everywhere. Never put `person` on other cards (a sentence's subject is `sentPerson`; Participi's is `ppPerson`).
- Never `ans.disabled = true` in a round: use `lockAnswer(ans, on)` (disabled drops the focus, and a phone its keyboard).
- Syncing never runs while `container.dataset.view === 'game'`.
- An empty answer is never checked; skipping is `handleSubmit(true)` (strictly `true`: as a click handler it gets the event).
- After a miss, the right answer must be retyped before the next card: tests that simulate a miss must type it.
- Setting `direction` without `stats = loadStats()` after it saves one direction's counts over the other's (Dec 30 2026).
- The map draws in parts (`drawNounMap`, `mapPatch` against `mapDrawn`): never change a map row's markup from outside without redrawing. Figures kept by `keptWhileSame` must read their stores through `lsGet`.
- `getComputedStyle` in jsdom re-matches the whole stylesheet (`:has()` rules scan subtrees): code that runs often must check layout first (`offsetHeight`, as `coverOf` does).
- A custom property set on the root restyles every element: set it on the element that needs it, and only when it changes.

## The sentence engine and the stories

- Every word of a sentence card (Al contrario, Possessivi, Preposizioni, Racconti's writing) must be in the deck or a small word in `STORY_FN`; plurals resolve to their singular (`sentencePluralNoun`); give a word a sense in `SENTENCE_CH.senses` when it could be read two ways. The start-up check warns otherwise, and the tests fail.
- The subject pronoun is optional automatically (`sentenceAccepted`); list other genuinely correct Italian as alternatives. `sentenceWhy` explains wrong answers from the deck data — a wrong rule is worse than none; every new rule needs a case in the `sentences` tests.
- Stories (`RACCONTI` in `data.js`): present tense until Nassim says he's ready for others; invented characters; natural, correct Italian over squeezing in vocabulary; an accurate English line per paragraph. Boot the app after adding one: the data check warns about every word with no reading — give it a sense or a glossary entry, and read through every resolution (*sei* = six, not 'you are') before committing. Then ask Nassim to record it (`node tools/narrate/record.js <id>`); changing a recorded story's Italian needs the same, or `narrate-record` fails.

## Sync

- The app does all merging (`syncMergeAll` and the per-kind rules); the Worker in `worker/` only stores copies and enforces the version check. Keep it that way.
- The Worker's API and `worker/migrations/` change together with `tests/sync-worker.test.js`. Never edit an applied migration; add a new numbered one.
- Sign-in is Google only; the Worker verifies the token's signature, `aud`, issuer, expiry, `email_verified` and `ALLOWED_EMAILS`. Never weaken these checks.
- Account types: `dev` (an email in the Worker's `DEV_EMAILS` secret) or `user`. Restrict a feature with `FEATURE_ACCESS` + `canUse('feature')`; that only hides it, so anything that must really be kept from someone also needs a check in the Worker (`s.accountType`).
- Deployment is the `deploy-sync` job; it needs the Cloudflare secrets and `D1_DATABASE_ID` and skips quietly without them.

## Code landmarks (search for these in `app.js` / `data.js`)

- `SUBJECTS`, `FAMILIES`, `RETIRED` — the sections, the menu, retired section keys.
- `cardsForItem`, `render`, `handleSubmit`, `shapeBack` — card building, display, checking, the card's back; checkers `checkAnswer` (nouns), `checkVerbAnswer`, `checkAdjAnswer`, `checkPhraseAnswer`; `judge` adds the synonyms (`synonymTyped`, `askOther`).
- `startGame`, `sessionPool`, `shuffleDeck`, `inPlayOrder` — rounds and deck order; `handCards`, `beginMixedRound` — the hand across sections.
- `showComplete`, `fitEndCard`, `syncEndCard` — the end of a round: the result, the topics, and at the card's foot the missed words over their buttons (`end-card` suite).
- `srsAnswer`, `knowState`, `WORD_SECTIONS`, `wordTwins` — each word's schedule and what counts as known.
- `palest`, `mostMissed`, `wordsRound`, `paleCardHTML` — your palest words and your most missed (in Ripasso del giorno's place): the lists, their rounds, the card.
- `nounMapParts`, `mapTopic` — the map and the column beside it: the palest card, the tiles, the section's progress, or the topic you open.
- `tilesHTML`, `storyNow`, `DO` — Last hand, Saved hand, Learn and Read, and what every button of those cards and Settings does (`data-do` on the computer, `data-ph` on the phone).
- `progCardHTML`, `sectionProgressHTML`, `allProgressHTML`, `progShow` — the progress card, the section's or every section's, and what its charts say when pointed at.
- `SECTION_CHARTS`, `CHART_TITLES` — The rules.
- `startPassive`, `spassoTrack`, `speechClip` — Hands-free. `say`, `clipsAhead` — a card read aloud: its recording, or the device's voice (`speak`) when it can't be had.
- `renderRaccontiHome`, `rcwCheckPara` — Stories, read and written back.
- `syncMergeAll`, `syncedKeys`, `storageKeys`, `buildBackup` — sync and backup.
- `renderPhone`, `phoneOn`, `PH_DO`, `phDrawOver` — the phone's Home: its tabs, pages and sheets. The setup page's phone version is all here (the computer's header, dock and map aren't drawn on one), so a change to that page needs its counterpart (`phone-home` suite).
- `parseRoute`, `routeOfState`, `syncRoute`, `applyRoute`, `routeStart` — the address (`#/sostantivi/in-citta`) and the Back button. A new view or full-screen sheet calls `syncRoute()` when it opens and closes, and gets a route (`routing` suite).
- `validateSubjects` — the start-up data check; the tests fail on any warning it prints.
- `openScene`, `sceneCheck`, `sceneReview`, `syncMergeScenes` — Scenes: a picture played (on a round's own screen: `sceneSay` is its words, `scenePlay.phase` its state), an answer checked, the card's review, two devices merged. A scene's thing must be a deck noun, or in a picture of `verbs` a deck verb (`build.js` refuses otherwise).

## Tests and CI

- `tests/run-all.js` runs the suites in parallel (one per core; `TEST_JOBS=n`), slowest first, each job a worker (`tests/worker.js`) running suite after suite in one process: it closes a suite's windows, clears its Node timers and puts back what it changed on the global object. A suite that loads an ES module (`import(`) or doesn't end with `done()` gets a process of its own; `TEST_SHARE=0` gives every suite one (to rule the sharing out). Every suite calls `done()` last; nothing after it runs, and it leaves nothing running.
- The harness reads `index.html`, writes `app.css` into it and runs `data.js` and `app.js` (compiled once per process) where their tags are; `pageInline()` gives the whole page as one document. It sets `MAZZO_INFINITIVE_FIRST = false`, `MAZZO_VERB_MODE = 'conjugations'`, `MAZZO_NEW_WORDS = false`, `MAZZO_CARRY_ON = false` (Start deals a new round, never the one left part-way) and `MAZZO_IT_EN_OPEN = true`; a suite that tests the real default deletes its flag in setup. It leans on jsdom 24.1.3's internals: check them when upgrading jsdom.
- Timing in suites: wait for a state, not a fixed few ms (suites run in parallel).
- A test that hops between sections empties the hand (`clearHand()`); a test that reads a map section's grid tiles calls `fillGrid()` first.
- `.github/workflows/tests.yml`: tests on every push (newer pushes cancel older runs), publishes `site-files.txt` from `main`, deploys the Worker.
