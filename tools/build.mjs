// tangocho build pipeline.
//
// index.html is the single deployed artifact: one self-contained file with the whole
// React app inlined in a <script> tag (Netlify runs no build step). This script is the
// only supported way to regenerate it — bundle JpnFlashcards.jsx with esbuild, then
// splice the result into index.html between the body's <script> ... </script>.
//
// This used to live in a Windows temp folder and kept getting wiped by disk cleanup,
// which is how a build once shipped without its ReactDOM mount call and produced a
// blank page. It lives in the repo now, and it hard-fails on the sanity checks below
// rather than writing an index.html that loads but renders nothing.
//
//   node build.mjs
//
import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

// fileURLToPath, not url.pathname — the project path contains a space ("Jpn App"),
// which pathname leaves percent-encoded and esbuild then can't resolve.
// This file lives in tools/, so the project root is one level up. The build tooling is
// deliberately NOT at the repo root: a root package.json would make Netlify start
// auto-detecting a build step, and this project ships a pre-built index.html with
// "No build steps found" on Netlify's side. Keep it that way.
const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(TOOLS, "..");
/* main.jsx, not JpnFlashcards.jsx. The app file no longer mounts anything — that moved to
   the entry so the app can be imported in Node without a DOM (TODO-212). The mount checks
   below are unchanged and still meaningful: they now prove main.jsx survived bundling. */
const SRC = path.join(ROOT, "main.jsx");
const HTML = path.join(ROOT, "index.html");

// ── build stamp ───────────────────────────────────────────────────────────────
// The version pill used to be a hand-edited string ("b59"), which drifted the moment
// anyone forgot to bump it — a version number that can silently lie is worse than none.
// The commit count is monotonic, needs no bookkeeping, and answers the only question the
// pill exists to answer: "is the app in front of me the latest deploy?"
// A dirty tree stamps count+1 — the number of the commit this build is about to land in.
// That one prediction is what makes the artifact reproducible: the committed index.html
// then matches a clean rebuild at its own HEAD byte for byte, so deploying right after a
// commit does not re-dirty the tree and a future CI drift check needs no stamp carve-out.
// (A dirty build that never gets committed wears a number the next real commit will take
// over — the normal flow here always commits, so that stays theoretical.)
import { execFileSync } from "node:child_process";
let STAMP;
/* TANGOCHO_STAMP pins the stamp. CI's drift check uses it to rebuild with the stamp the
   committed file already carries: a merge commit (any merged pull request) adds one to the
   count without touching the source, and without the pin that read as drift and blocked the
   deploy. */
if (process.env.TANGOCHO_STAMP) STAMP = process.env.TANGOCHO_STAMP;
else try {
  /* execFileSync with an argv array, not execSync with a string: this also runs on the
     Windows machine, where cmd.exe would not honour single-quoted pathspecs. */
  const git = (...args) => execFileSync("git", args, { cwd: ROOT, stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  /* Count only commits that can change this artifact. A CI or docs commit must NOT bump
     the stamp: it does not rebuild index.html, so a plain count would leave the committed
     artifact one number behind and the drift check red on every such commit — which is
     exactly how the first CI run failed. Same pathspec for the dirty check, so a
     docs-only edit does not predict a version bump either. */
  const SCOPE = ["--", ".", ":(exclude).github", ":(exclude)docs", ":(exclude,glob)**/*.md"];
  const n = Number(git("rev-list", "--count", "HEAD", ...SCOPE));
  STAMP = "b" + (git("status", "--porcelain", ...SCOPE) ? n + 1 : n);
} catch (e) {
  STAMP = "b-" + new Date().toISOString().slice(0, 10);   // no git (tarball checkout): date beats lying
}

const result = await build({
  entryPoints: [SRC],
  bundle: true,
  minify: true,
  format: "iife",
  jsx: "automatic",
  loader: { ".jsx": "jsx" },
  // The source sits in the project root but node_modules lives here in tools/, and
  // esbuild resolves bare imports relative to the importing file. Point it at ours.
  nodePaths: [path.join(TOOLS, "node_modules")],
  define: { __BUILD__: JSON.stringify(STAMP) },
  write: false,
  logLevel: "warning",
});
const code = result.outputFiles[0].text;

// ── sanity checks on the bundle ────────────────────────────────────────────────
const must = [
  ["ReactDOM mount call", /createRoot\(/],
  ["#root target", /getElementById\("root"\)|getElementById\('root'\)/],
];
for (const [what, re] of must) {
  if (!re.test(code)) {
    console.error(`BUILD ABORTED — bundle is missing its ${what}.`);
    console.error("main.jsx must call ReactDOM.createRoot(document.getElementById(\"root\")).render(...).");
    process.exit(1);
  }
}

// The browser must never call api.anthropic.com directly — no safe place for a key in a
// client bundle, and this repo already had one key-in-source incident. AI features route
// through the session-gated Worker endpoint (/api/ai) or stay off (AI_ENABLED = false).
const mustNot = [["a direct Anthropic API call (use the Worker /api/ai route)", /api\.anthropic\.com/]];
for (const [what, re] of mustNot) {
  if (re.test(code)) {
    console.error(`BUILD ABORTED — bundle contains ${what}.`);
    process.exit(1);
  }
}

// The feed source list is split across the app and the Worker for good reasons (see
// check-feeds.mjs); a mismatch fails quietly at runtime, so catch it at build time.
await import("./check-feeds.mjs");

// A SEED key collision silently collapses two distinct cards into one on the next
// seed-merge (see applySeed in tools/merge.mjs) — catch it before it ships.
await import("./check-seed.mjs");
await import("./check-readings.mjs");

// The Oral tab is rehearsed out loud by someone who cannot read kanji yet, so a stray
// character there is not a cosmetic problem — it is a line he cannot practise.
await import("./check-oral-kana.mjs");

/* The counter and date readings are exam material. A wrong one would be drilled into him
   as confidently as a right one, so the tables are checked against a hand-written copy on
   every build rather than only when someone remembers to run the tests. */
for (const suite of ["test-counters.mjs", "test-romaji.mjs"]) {
  const r = spawnSync(process.execPath, [path.join(ROOT, "tools", suite)], { encoding: "utf8" });
  /* Node 24.7 on macOS intermittently SIGSEGVs during exit teardown — AFTER the suite has
     printed "N passed, 0 failed" and called process.exit(0). That crash carries no
     information about the readings; refusing to build on it just makes deploys flaky.
     So: a signal death is tolerated IFF the suite's own summary says nothing failed.
     A real assertion failure still exits 1 with "N failed" and still refuses to build. */
  const crashedCleanly = r.signal === "SIGSEGV" && /\b0 failed\b/.test(r.stdout || "");
  if (r.status !== 0 && !crashedCleanly) {
    console.error(`\n${suite} FAILED — refusing to build\n${r.stdout || ""}${r.stderr || ""}`);
    process.exit(1);
  }
  if (crashedCleanly) console.warn(`    (${suite} passed, then hit the Node teardown segfault — tolerated)`);
  console.log(`    ${suite.replace(/^test-|\.mjs$/g, "")} ${(r.stdout.match(/(\d+) passed/) || [])[1]} readings verified`);
}

// ── splice into index.html ────────────────────────────────────────────────────
// The <head> has an attributed <script src="…gsi/client" …> tag; matching the exact
// string "<script>" skips it, and lastIndexOf("</script>") lands on the body one.
const orig = fs.readFileSync(HTML, "utf8");
const open = orig.indexOf("<script>");
const close = orig.lastIndexOf("</script>");
if (open === -1 || close === -1 || close <= open) {
  console.error("BUILD ABORTED — could not find the inline <script> boundaries in index.html.");
  process.exit(1);
}
const head = orig.slice(0, open + "<script>".length);
const tail = orig.slice(close);
if (!/<div id="root"><\/div>\s*<script>$/.test(head)) {
  console.error("BUILD ABORTED — <script> boundary is not the one right after <div id=\"root\">.");
  console.error("head ends with: " + JSON.stringify(head.slice(-60)));
  process.exit(1);
}

/* The document language is the UI's language, and this UI is English. It shipped as
   lang="ja" — presumably because the app teaches Japanese — which tells a screen reader to
   pronounce "Reveal answer" with a Japanese voice, invites Chrome to offer to translate the
   English interface, and applies CJK line-breaking to English text. The Japanese content is
   marked lang="ja" element by element in the app instead, which is where it belongs.

   Rewritten here rather than edited into index.html by hand: index.html is a build output,
   and an attribute that has to be corrected manually after every regeneration is one that
   will eventually be regenerated wrong. */
const LANG_RE = /(<html\b[^>]*\blang=)"[^"]*"/i;
if (!LANG_RE.test(head)) {
  console.error("BUILD ABORTED — no <html lang=\"…\"> to set in index.html.");
  process.exit(1);
}
const out = head.replace(LANG_RE, '$1"en"') + code + tail;
fs.writeFileSync(HTML, out, "utf8");

// Cloudflare Worker serves its static assets from cf/public, so mirror the same single
// artifact there. One build, both hosts — which is what makes the cutover reversible.
const CF_PUBLIC = path.join(ROOT, "cf", "public");
fs.mkdirSync(CF_PUBLIC, { recursive: true });
fs.writeFileSync(path.join(CF_PUBLIC, "index.html"), out, "utf8");

// The video index ships as a separate asset rather than inside the bundle: it's ~140KB of
// data that changes on a completely different schedule from the code, and keeping it out
// means the app still starts instantly if it fails to load.
// data assets that ship alongside the bundle
/* Textbook scripts, when they have been generated. Optional by design: the file is
   gitignored (it is book content and this repo is public), so a fresh clone builds fine
   without it and the app simply falls back to the hand-entered Vol 1 scenes. */
/* ── book assets, and why this reaches over the network ──
   These files are gitignored on purpose: they are book content and the repo is public. The
   consequence was not obvious and cost the deployed app both of them. `wrangler deploy`
   uploads whatever cf/public holds, CI builds from a clean checkout that by definition has
   no data/private/, so every push to dev rebuilt cf/public WITHOUT the assets and deployed
   that — silently deleting the scripts and the quizzes from the live site. Worse, the
   Worker answers a missing file with the SPA fallback, so both came back HTTP 200 serving
   index.html and the app just saw invalid JSON and showed an empty tab.

   So when the local copy is missing, the deployed copy is fetched and passed through. A
   machine that has the books rebuilds them from source; CI carries forward what is already
   live and cannot quietly drop it. If neither is available the build refuses to write an
   asset at all rather than shipping an empty one. */
const LIVE = process.env.TANGOCHO_ORIGIN || "https://tangocho.deskbuddies.workers.dev";

for (const [file, label] of [["scripts-books.json", "textbook scenes"], ["quizzes.json", "activity-book quizzes"], ["lessons.json", "scene lessons"]]) {
  const priv = path.join(ROOT, "data", "private", file);
  let raw = null, from = "";

  if (fs.existsSync(priv)) { raw = fs.readFileSync(priv, "utf8"); from = "data/private"; }
  else {
    try {
      const res = await fetch(`${LIVE}/${file}`);
      const text = res.ok ? await res.text() : "";
      // A miss returns index.html with a 200, so "did it parse as an array" is the only
      // honest test of whether an asset actually came back.
      const parsed = text && text.trim().startsWith("[") ? JSON.parse(text) : null;
      if (Array.isArray(parsed) && parsed.length) { raw = text; from = "live site"; }
    } catch (e) { /* offline, or the site has never had it — handled below */ }
  }

  if (raw == null) {
    console.log(`    ${file.replace(/\.json$/, "").padEnd(14)} absent locally and not live — skipped`);
    continue;
  }
  try {
    let parsed = JSON.parse(raw);
    let dropped = 0;

    /* ── exercises the app cannot honestly present ──
       The activity book has matching tasks whose answer key is a bare reference into the
       printed page: "a", "b", "(7)". The Quizzes tab builds its options from the distinct
       answers in the exercise, so those arrived on screen as a choice between "a", "b" and
       "c" with nothing to say what any of them meant — the options themselves are printed
       in the book and were never extracted.

       That is not a rendering bug to paper over. The exercise genuinely cannot be answered
       without the page in front of you, so it is dropped here rather than shipped: an
       exercise the app cannot present honestly should not be presented. Reported rather
       than silent, because a jump in this number means the extractor changed. */
    if (file === "quizzes.json" && Array.isArray(parsed)) {
      const isReference = (a) => {
        const s = String(a == null ? "" : a).trim();
        return s === "" || /^[a-z]$/i.test(s) || /^\(\s*\d+\s*\)$/.test(s) || /^\d+$/.test(s);
      };
      const before = parsed.length;
      parsed = parsed.filter((q) => {
        const items = (q && q.items) || [];
        if (!items.length) return false;
        // Judge the exercise, not the item: one stray reference among real answers is a
        // gap in the extraction, but an exercise answered ENTIRELY in references is a
        // matching task that lives on paper.
        return !items.every((it) => isReference(it.answer));
      });
      dropped = before - parsed.length;
      raw = JSON.stringify(parsed);
    }

    const n = parsed.length;
    fs.writeFileSync(path.join(CF_PUBLIC, file), raw, "utf8");
    console.log(`    ${file.replace(/\.json$/, "").padEnd(14)} ${n} ${label} -> cf/public (from ${from}, not committed)`
      + (dropped ? `  [${dropped} unanswerable without the book, dropped]` : ""));
  } catch (e) {
    console.error(`BUILD ABORTED — ${file} is not valid JSON.`);
    process.exit(1);
  }
}

for (const asset of ["kanji.json", "freq.json"]) {
  const src = path.join(ROOT, "data", asset);
  if (fs.existsSync(src)) fs.writeFileSync(path.join(CF_PUBLIC, asset), fs.readFileSync(src, "utf8"), "utf8");
}
const VIDEOS = path.join(ROOT, "data", "videos.json");
let videoCount = 0;
if (fs.existsSync(VIDEOS)) {
  const json = fs.readFileSync(VIDEOS, "utf8");
  try { videoCount = (JSON.parse(json).videos || []).length; } catch (e) {
    console.error("BUILD ABORTED — data/videos.json is not valid JSON.");
    process.exit(1);
  }
  fs.writeFileSync(path.join(CF_PUBLIC, "videos.json"), json, "utf8");
}

const kb = (n) => (n / 1024).toFixed(1) + "kb";
console.log(`ok  ${STAMP}  bundle ${kb(code.length)}  ->  index.html ${kb(out.length)}  (+ cf/public`
  + (videoCount ? `, ${videoCount} videos` : ", NO video index") + ")");
