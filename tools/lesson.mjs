/* ── Lessons: one textbook scene, taught in order ──
   (Matthew, 2026-11-20, "the app sucks", with a plan for why: the app was a spaced-repetition
   system wearing a lesson's clothes. Reviews keep what you know; nothing TAUGHT. A word went
   from untouched straight to being quizzed, which is where the trouble words came from.)

   A lesson is one scene (7-1, 7-2, …), about ten minutes, and it ends. Its ladder:
     meet    the scene's lines with their new words: heard, read, glossed, never graded
     match   six of those words to their meanings, a fast near-certain warm-up
     build   an English line rebuilt from Japanese word tiles, with a distractor or two
     listen  hear a word, type it
     perform the scene out loud (src/tabs/Perform.jsx)
   The hard rule: nothing is tested that the lesson didn't teach. lessonPlan() refuses to put
   a word into match or listen unless a meet line introduced it.

   The content (data/private/lessons.json) is built from the textbook's dialogue, so it is
   private and only reaches the app as /lessons.json. Pure; tested in tools/test-lesson.mjs. */
import { parseJa } from "./ja-markup.mjs";
import { cleanWord } from "./wordform.mjs";

export const MATCH_PAIRS = 6;
export const TARGET = 0.85;     // the success rate a lesson is tuned for

/* A finder for the deck's card behind a lesson's word. Lessons name words exactly as the
   textbook glossary writes them; the bare form is a fallback for a glossary edit. */
const bareWord = (term) => cleanWord(term).replace(/[（(][^）)]*[）)]/g, "").trim();
export function cardFinder(cards = []) {
  const exact = new Map(), bare = new Map();
  for (const c of cards) {
    if (!c || !c.term) continue;
    if (!exact.has(c.term)) exact.set(c.term, c);
    const b = bareWord(c.term);
    if (b && !bare.has(b)) bare.set(b, c);
  }
  return (term) => exact.get(term) || bare.get(bareWord(term)) || null;
}

const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
function shuffled(list, rng) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/* The exercises, in order. Words the deck doesn't have are taught (shown) but never tested. */
export function lessonPlan(lesson, find, seed = 1) {
  const rng = seeded(seed);
  const taught = [];
  const meet = lesson.lines.map((line) => {
    const words = (line.teach || []).map(find).filter(Boolean);
    for (const c of words) if (!taught.some((t) => t.id === c.id)) taught.push(c);
    return { type: "meet", line, words };
  });
  const isTaught = (c) => !!c && taught.some((t) => t.id === c.id);
  const steps = [...meet];
  const pairs = shuffled(taught.filter((c) => c.meaning), rng).slice(0, MATCH_PAIRS);
  if (pairs.length >= 3) steps.push({ type: "match", cards: pairs });
  for (const item of lesson.build || []) steps.push({ type: "build", item, tiles: tilesFor(item, rng) });
  for (const term of lesson.listen || []) {
    const c = find(term);
    if (isTaught(c) && c.reading) steps.push({ type: "listen", card: c });
  }
  steps.push({ type: "perform" });
  return steps;
}

/* Build tiles: the answer's pieces plus the distractors, shuffled, each remembering whether
   it belongs and where. Never shuffled into the answer's own order. */
export function tilesFor(item, rng = Math.random) {
  const all = [...item.tiles.map((t, i) => ({ t, at: i })), ...(item.extra || []).map((t) => ({ t, at: -1 }))]
    .map((x, k) => ({ ...x, key: k }));
  let out = shuffled(all, rng);
  for (let tries = 0; tries < 5 && out.filter((x) => x.at >= 0).every((x, i, arr) => i === 0 || arr[i - 1].at < x.at); tries++) out = shuffled(all, rng);
  return out;
}

/* Right when the chosen tiles spell the answer exactly: every piece, in order, no extras.
   Compared by text, so two identical tiles (が and が) are interchangeable. */
export function buildCorrect(item, chosen) {
  return chosen.length === item.tiles.length && chosen.every((tile, i) => tile.t === item.tiles[i]);
}

/* The sentence as plain text, for the voice and for showing the answer. */
export const plain = (src) => parseJa(src).map((t) => t.word || t.text).join("");

/* A lesson's scene, shaped for Perform: lines of tokens with readings. */
export function sceneForPerform(lesson) {
  return {
    id: "lesson-" + lesson.scene, name: lesson.scene, act: parseInt(lesson.scene, 10),
    lines: lesson.lines.map((l) => ({ speaker: l.who, en: l.en, tokens: parseJa(l.j).map((t) => (t.word ? { t: t.word, r: t.reading || undefined } : { t: t.text })) })),
  };
}

/* First-try accuracy over everything graded. Meet and perform aren't graded. */
export function lessonScore(results = []) {
  const graded = results.filter((r) => r && typeof r.ok === "boolean");
  return { right: graded.filter((r) => r.ok).length, total: graded.length,
           rate: graded.length ? graded.filter((r) => r.ok).length / graded.length : null };
}

/* Which lesson is next: the first not yet done, in book order, from the act he is on. */
export function nextLesson(lessons = [], done = {}, fromAct = 0) {
  const order = lessons.slice().sort((a, b) => a.scene.localeCompare(b.scene, "en", { numeric: true }));
  return order.find((l) => parseInt(l.scene, 10) >= fromAct && !done[l.scene]) || null;
}
