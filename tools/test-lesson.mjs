// Tests for tools/lesson.mjs, and for the lesson content when it is present.
// The content is private (built from the textbook), so CI checks the engine on a made-up
// lesson and only checks the real content on a machine that has data/private.
//
//   node tools/test-lesson.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { cardFinder, lessonPlan, tilesFor, buildCorrect, plain, sceneForPerform, lessonScore, nextLesson, MATCH_PAIRS } from "./lesson.mjs";
import { parseJa } from "./ja-markup.mjs";
import { performTurns } from "./perform.mjs";
import { SEED } from "../src/data/seed.js";

let fail = 0, run = 0;
const t = (name, fn) => {
  run++;
  try { fn(); console.log("  PASS  " + name); }
  catch (e) { fail++; console.log("  FAIL  " + name + "\n        " + e.message); }
};
const ok = (a, m) => { if (!a) throw new Error(m || "expected truthy"); };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m || ""} expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`); };

const card = (id, term, reading, meaning) => ({ id, term, reading, meaning });
const CARDS = [
  card("a", "広い", "ひろい", "wide"), card("b", "便利（な）", "べんり", "convenient"), card("c", "寒さ", "さむさ", "the cold"),
  card("d", "暗い", "くらい", "dark"), card("e", "慣れる", "なれる", "get used to"), card("f", "きつい", "きつい", "tough"),
  card("g", "試験", "しけん", "test"),
];
const LESSON = {
  scene: "7-1", about: "x",
  lines: [
    { who: "A", j: "{広い|ひろい}です。", en: "It's wide.", teach: ["広い", "便利（な）"] },
    { who: "B", j: "{寒さ|さむさ}に{慣れました|なれました}。", en: "I got used to the cold.", teach: ["寒さ", "慣れる", "まだない"] },
    { who: "A", j: "{暗い|くらい}。きつい！", en: "Dark. Rough!", teach: ["暗い", "きつい"] },
  ],
  build: [{ en: "It's wide.", tiles: ["{広い|ひろい}", "です"], extra: ["が"], note: "n" }],
  listen: ["広い", "試験", "便利"],
};

t("the ladder runs meet, match, build, listen, perform, in that order", () => {
  const steps = lessonPlan(LESSON, cardFinder(CARDS));
  const kinds = steps.map((s) => s.type);
  eq([...new Set(kinds)], ["meet", "match", "build", "listen", "perform"]);
  eq(kinds.filter((k) => k === "meet").length, 3);
});
t("nothing is tested that the lesson didn't teach", () => {
  const steps = lessonPlan(LESSON, cardFinder(CARDS));
  const taught = new Set(steps.filter((s) => s.type === "meet").flatMap((s) => s.words.map((c) => c.id)));
  for (const s of steps) {
    if (s.type === "match") for (const c of s.cards) ok(taught.has(c.id), "match " + c.term);
    if (s.type === "listen") ok(taught.has(s.card.id), "listen " + s.card.term);
  }
  ok(!steps.some((s) => s.type === "listen" && s.card.term === "試験"), "試験 was never met, so it is not asked");
});
t("a word the deck doesn't have is shown nowhere and breaks nothing", () => {
  const meet = lessonPlan(LESSON, cardFinder(CARDS)).filter((s) => s.type === "meet");
  eq(meet[1].words.map((c) => c.term), ["寒さ", "慣れる"]);
});
t("the finder matches the glossary's spelling, then the bare word", () => {
  const find = cardFinder(CARDS);
  eq(find("便利（な）").id, "b"); eq(find("便利").id, "b"); eq(find("nothing"), null);
});
t("match takes at most six, and only words with a meaning", () => {
  const many = Array.from({ length: 10 }, (_, i) => card("m" + i, "語" + i, "ご", "w" + i));
  const L = { scene: "1-1", lines: [{ who: "A", j: "x", en: "x", teach: many.map((c) => c.term) }] };
  eq(lessonPlan(L, cardFinder(many)).find((s) => s.type === "match").cards.length, MATCH_PAIRS);
});
t("build: tiles include the distractor, are never already in order, and grading wants the exact order", () => {
  const item = { tiles: ["バス", "が", "ある", "から"], extra: ["けど"] };
  for (let s = 1; s < 30; s++) {
    let x = s; const rng = () => { x = (x * 1103515245 + 12345) >>> 0; return x / 4294967296; };
    const tiles = tilesFor(item, rng);
    eq(tiles.length, 5);
    const answer = tiles.filter((y) => y.at >= 0);
    ok(!answer.every((y, i) => y.at === i), "shuffled");
  }
  const tiles = tilesFor(item);
  const byAt = (n) => tiles.find((y) => y.at === n);
  ok(buildCorrect(item, [0, 1, 2, 3].map(byAt)));
  ok(!buildCorrect(item, [0, 2, 1, 3].map(byAt)));
  ok(!buildCorrect(item, [byAt(0), byAt(1), byAt(2), tiles.find((y) => y.at === -1)]));
});
t("plain text and the scene for Perform", () => {
  eq(plain("{寒さ|さむさ}に{慣れました|なれました}。"), "寒さに慣れました。");
  const scene = sceneForPerform(LESSON);
  eq(scene.name, "7-1"); eq(scene.lines[0].tokens[0], { t: "広い", r: "ひろい" });
  ok(performTurns(scene, "A").length > 0, "Perform can run it");
});
t("score is first-try accuracy over what was graded", () => {
  eq(lessonScore([{ ok: true }, { ok: false }, { ok: true }, { ok: true }, {}]), { right: 3, total: 4, rate: 0.75 });
  eq(lessonScore([]).rate, null);
});
t("the next lesson is the first undone one in book order, from the act he's on", () => {
  const L = [{ scene: "7-10" }, { scene: "7-2" }, { scene: "7-1" }, { scene: "8-1" }];
  eq(nextLesson(L, {}).scene, "7-1");
  eq(nextLesson(L, { "7-1": 1 }).scene, "7-2");
  eq(nextLesson(L, { "7-1": 1, "7-2": 1 }).scene, "7-10");
  eq(nextLesson(L, {}, 8).scene, "8-1");
  eq(nextLesson(L, { "7-1": 1, "7-2": 1, "7-10": 1, "8-1": 1 }), null);
});

/* ── the real content, where it exists ── */
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PRIVATE = path.join(ROOT, "data", "private", "lessons.json");
if (fs.existsSync(PRIVATE)) {
  const lessons = JSON.parse(fs.readFileSync(PRIVATE, "utf8"));
  const deck = (Array.isArray(SEED) ? SEED : Object.values(SEED).flat()).filter((c) => c && c.term).map((c, i) => ({ id: "s" + i, ...c }));
  const find = cardFinder(deck);
  for (const L of lessons) {
    t(`lesson ${L.scene}: every word it teaches is in the deck, and every kanji has a reading`, () => {
      ok(L.about && L.lines.length >= 3, "about and lines");
      for (const line of L.lines) {
        ok(line.who && line.j && line.en, "a whole line");
        for (const term of line.teach || []) ok(find(term), `${L.scene}: no card for ${term}`);
        for (const p of parseJa(line.j)) if (p.text) ok(!/[一-鿿]/.test(p.text), `${L.scene}: kanji without a reading in ${line.j}`);
      }
      for (const b of L.build) {
        ok(b.en && b.note && b.tiles.length >= 3 && (b.extra || []).length >= 1, `${L.scene}: build "${b.en}" needs English, a note, 3+ tiles and a distractor`);
        for (const tile of [...b.tiles, ...b.extra]) for (const p of parseJa(tile)) if (p.text) ok(!/[一-鿿]/.test(p.text), `${L.scene}: kanji without a reading in tile ${tile}`);
        ok(!b.extra.some((x) => b.tiles.includes(x)), "a distractor can't also be in the answer");
      }
    });
    t(`lesson ${L.scene}: a full lesson, 15 to 25 exercises, with a match and listening drawn only from what it met`, () => {
      const steps = lessonPlan(L, find);
      ok(steps.length >= 15 && steps.length <= 25, steps.length + " exercises");
      const m = steps.find((s) => s.type === "match");
      ok(m && m.cards.length >= 5, "a match of at least five");
      eq(steps.filter((s) => s.type === "listen").length, L.listen.length, "every listening word was taught");
    });
  }
} else {
  console.log("  (no data/private/lessons.json here: content checks skipped)");
}

console.log(`\n${run - fail}/${run} passed`);
if (fail) process.exit(1);
