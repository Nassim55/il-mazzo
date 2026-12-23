// Where each word of a recording is said (Dec 23 2026), for the Racconti's reader to follow. The Mac's own Italian voices
// (voice.swift) read the same paragraph and say where each of their words falls; laying their reading against the recording
// (the two sounds, a hundredth of a second at a time, by dynamic time warping) carries those places over to it. Three
// voices are asked, and the middle answer kept: one alone puts about 3 words in 100 off by over 0.3 s, the middle one 1 or 2
// (against a fourth voice, over half of Pronto, pizzeria?). record.js uses it; nothing here goes on the internet.
const fs = require('fs'), os = require('os'), path = require('path'), { execFile, execFileSync } = require('child_process');

const VOICES = ['Alice', 'Reed', 'Flo'], PACE = 0.35;   // every Mac has these; PACE is a little under their usual speed
const HUSH = 3.6;   // a quiet moment against one where something's said
const HOP = 0.01, WIN = 0.025, FFT = 1024, BANDS = 24, CEPS = 12;
const tokens = text => [...text.matchAll(/\S+/g)].map(m => m.index);   // a word is what stands between two spaces: the app counts them the same way (tapeWords)

const cosT = Float64Array.from({ length: FFT / 2 }, (_, i) => Math.cos(2 * Math.PI * i / FFT)), sinT = Float64Array.from({ length: FFT / 2 }, (_, i) => -Math.sin(2 * Math.PI * i / FFT));
const flip = Uint16Array.from({ length: FFT }, (_, i) => { let r = 0; for (let b = 1, k = FFT >> 1; k; b <<= 1, k >>= 1) if (i & b) r |= k; return r; });
function fft(re, im) {
  for (let i = 0; i < FFT; i++) { const j = flip[i]; if (j > i) { const a = re[i], b = im[i]; re[i] = re[j]; im[i] = im[j]; re[j] = a; im[j] = b; } }
  for (let size = 2; size <= FFT; size *= 2) {
    const half = size / 2, by = FFT / size;
    for (let i = 0; i < FFT; i += size) for (let j = 0, k = 0; j < half; j++, k += by) {
      const p = i + j, q = p + half, x = re[q] * cosT[k] - im[q] * sinT[k], y = re[q] * sinT[k] + im[q] * cosT[k];
      re[q] = re[p] - x; im[q] = im[p] - y; re[p] += x; im[p] += y;
    }
  }
}
// What a stretch of sound is like, every hundredth of a second: its cepstrum (the shape of the sound, whoever's voice it
// is), evened out over the stretch, and whether anything is being said at all
function features(pcm, hz) {
  const n = Math.max(1, Math.floor(pcm.length / 2 / hz / HOP)), win = Math.round(WIN * hz), f = new Float32Array(n * CEPS), loud = new Float32Array(n);
  const mel = x => 2595 * Math.log10(1 + x / 700), back = m => 700 * (10 ** (m / 2595) - 1), lo = mel(100), hi = mel(7600);
  const edge = Array.from({ length: BANDS + 2 }, (_, i) => back(lo + (hi - lo) * i / (BANDS + 1)) * FFT / hz);
  const hann = Float64Array.from({ length: win }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (win - 1)));
  const re = new Float64Array(FFT), im = new Float64Array(FFT), band = new Float64Array(BANDS), total = pcm.length / 2;
  for (let t = 0; t < n; t++) {
    const from = Math.round(t * HOP * hz);
    let e = 0, last = 0;
    re.fill(0); im.fill(0);
    for (let i = 0; i < win && from + i < total; i++) { const v = pcm.readInt16LE((from + i) * 2); e += v * v; re[i] = (v - 0.97 * last) * hann[i]; last = v; }
    loud[t] = 10 * Math.log10(e / win + 1);
    fft(re, im);
    for (let b = 0; b < BANDS; b++) {
      let s = 0;
      for (let k = Math.ceil(edge[b]); k < edge[b + 2]; k++) s += (re[k] * re[k] + im[k] * im[k]) * (k < edge[b + 1] ? (k - edge[b]) / (edge[b + 1] - edge[b]) : (edge[b + 2] - k) / (edge[b + 2] - edge[b + 1]));
      band[b] = Math.log(s + 1);
    }
    for (let c = 0; c < CEPS; c++) { let s = 0; for (let b = 0; b < BANDS; b++) s += band[b] * Math.cos(Math.PI * (c + 1) * (b + 0.5) / BANDS); f[t * CEPS + c] = s; }
  }
  const top = Float32Array.from(loud).sort()[Math.floor(n * 0.95)], said = loud.map(x => +(x > top - 32));
  for (let c = 0; c < CEPS; c++) {
    let m = 0, v = 0, k = 0;
    for (let t = 0; t < n; t++) if (said[t]) { m += f[t * CEPS + c]; k++; }
    m /= k || 1;
    for (let t = 0; t < n; t++) if (said[t]) v += (f[t * CEPS + c] - m) ** 2;
    v = Math.sqrt(v / (k || 1)) || 1;
    for (let t = 0; t < n; t++) f[t * CEPS + c] = (f[t * CEPS + c] - m) / v;
  }
  return { f, said, n };
}
// The cheapest way to go through both readings together: for each moment of the first, the moment of the second. Only the
// ways that keep within a third of the paragraph of an even pace are tried. rest: what a quiet moment of the second costs
// at each moment of the first — nothing where a comma or a full stop is, little between two words, a lot inside one
function warp(a, b, rest) {
  const n = a.n, m = b.n, half = Math.ceil(Math.max(m / 3, 150)), wide = 2 * half + 1, back = new Uint8Array(n * wide);
  const STEP = 1.1;   // one reading going on while the other waits costs a little more
  let prev = new Float32Array(m + 1).fill(Infinity), cur = new Float32Array(m + 1).fill(Infinity);   // [j + 1]: up to moment j of the second
  const low = i => Math.max(0, Math.round(i * m / n) - half);
  for (let i = 0; i < n; i++) {
    const from = low(i), to = Math.min(m, Math.round(i * m / n) + half + 1), x = i * CEPS, sx = a.said[i];
    cur.fill(Infinity);
    for (let j = from; j < to; j++) {
      let d = 0;
      if (!sx || !b.said[j]) d = sx === b.said[j] ? 0 : sx ? rest[i] : HUSH;
      else { for (let c = 0, y = j * CEPS; c < CEPS; c++, y++) { const z = a.f[x + c] - b.f[y]; d += z * z; } d = Math.sqrt(d); }
      let best = i || j ? prev[j] + d : d, by = 0;
      const up = prev[j + 1] + d * STEP, left = cur[j] + d * STEP;
      if (up < best) { best = up; by = 1; }
      if (left < best) { best = left; by = 2; }
      cur[j + 1] = best;
      back[i * wide + j - from] = by;
    }
    [prev, cur] = [cur, prev];
  }
  const at = new Int32Array(n);
  for (let i = n - 1, j = m - 1; i >= 0 && j >= 0;) { at[i] = j; const by = back[i * wide + j - low(i)]; if (by !== 2) i--; if (by !== 1) j--; }
  return at;
}
// One paragraph: where each of its words starts, in seconds from the start of `pcm`. read: the Mac's reading of it, { pcm, hz, at: [[letter, sample]…] }
function wordStarts(text, pcm, hz, read) {
  const starts = tokens(text), a = features(read.pcm, read.hz), b = features(pcm, hz), rest = new Float32Array(a.n).fill(HUSH), out = [];
  const frame = sample => Math.min(a.n - 1, Math.round(sample / read.hz / HOP));
  for (const [letter, sample] of read.at) {
    const cost = /[^\p{L}\p{N}\s’']\s*$/u.test(text.slice(0, letter)) ? 0 : 1;
    for (let i = frame(sample) - 3; i <= frame(sample) + 1; i++) if (i >= 0 && i < a.n) rest[i] = Math.min(rest[i], cost);
  }
  const to = warp(a, b, rest), place = read.at.map(([letter, sample]) => [letter, to[frame(sample)]]);
  starts.forEach((s, k) => {
    const end = k + 1 < starts.length ? starts[k + 1] : text.length, hit = place.find(([letter]) => letter >= s && letter < end);
    let t = hit ? hit[1] : null;
    if (t !== null) {
      if (!b.said[t]) while (t < b.said.length - 1 && !b.said[t]) t++;   // it lights when it's heard, not in the quiet before it
      if (t >= b.said.length - 1) t = hit[1];
    }
    out.push(t);
  });
  out.forEach((t, k) => {   // one the Mac didn't count (a number, a dash): between its neighbours
    if (t !== null) return;
    const p = k ? out[k - 1] : 0, q = out.slice(k).findIndex(x => x !== null), to2 = q < 0 ? b.n : out[k + q];
    out[k] = p + (to2 - p) / ((q < 0 ? out.length - k : q) + 1);
  });
  for (let k = 1; k < out.length; k++) out[k] = Math.max(out[k], out[k - 1]);
  return out.map(t => Math.round(t * HOP * 100) / 100);
}
// The Mac's voices reading every paragraph, side by side: one list of readings a voice
async function macReads(texts) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mazzo-words-')), tool = path.join(dir, 'voice');
  try {
    execFileSync('/usr/bin/swiftc', ['-O', path.join(__dirname, 'voice.swift'), '-o', tool], { stdio: ['ignore', 'ignore', 'inherit'] });
    return await Promise.all(VOICES.map(voice => new Promise((done, fail) => {
      const out = path.join(dir, voice);
      fs.mkdirSync(out);
      const going = execFile(tool, [voice, String(PACE), out], (e, said, wrong) => {
        if (e) { fail(new Error(`The Mac’s voice ${voice} couldn’t read the story: ${(wrong || e.message).trim()}`)); return; }
        done(JSON.parse(fs.readFileSync(path.join(out, 'words.json'), 'utf8')).map((r, n) => ({ ...r, pcm: fs.readFileSync(path.join(out, `${n}.raw`)) })));
      });
      going.stdin.end(JSON.stringify(texts));
    })));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
// A whole story: for each paragraph, where its words start, in hundredths of a second, each counted from the one before
// (the first from the paragraph's own mark). A scene break has none
async function storyWords(paragraphs, marks, pcm, hz, read = macReads) {
  const said = paragraphs.map((p, i) => i).filter(i => paragraphs[i] !== '---'), voices = await read(said.map(i => paragraphs[i])), out = paragraphs.map(() => []);
  said.forEach((i, n) => {
    const next = marks.slice(i + 1).find(m => m > marks[i]), sound = pcm.subarray(Math.round(marks[i] * hz) * 2, next === undefined ? pcm.length : Math.round(next * hz) * 2);
    const each = voices.map(v => wordStarts(paragraphs[i], sound, hz, v[n]));
    let was = 0;
    out[i] = tokens(paragraphs[i]).map((_, k) => {
      const mid = each.map(w => w[k]).sort((a, b) => a - b)[each.length >> 1], at = Math.max(was, Math.round(mid * 100)), by = at - was;
      was = at;
      return by;
    });
  });
  return out;
}
module.exports = { storyWords, wordStarts, tokens };
