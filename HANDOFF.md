# Handoff — 2026-09-22

Written for a session on another machine picking this up cold.
**Read `CLAUDE.md` first** — it has the build, deploy and multi-machine rules. This file is
only what `CLAUDE.md` cannot know: where things stand *right now* and what to do next.

Branch `dev`. `dev` is what's deployed (CI deploys every push once the Cloudflare token
secret is set). The last handoff was written 2026-08-27; everything below replaces it.

---

## Improvement agent (2026-12-01)

A cloud scheduled task, "Tangocho improvement agent", runs **Mondays and Thursdays at 9am Denver** (16:00 UTC)
on Claude Sonnet 5.5 with no connectors. Each run reads `FEEDBACK.md` (Matthew's own verdicts; add to it whenever
he reacts to something), makes ONE focused improvement (Smart Review first, then the game, then the rest), and
opens a PR from `claude/improve-*` against `dev`. It never pushes dev or main, merges or deploys, so nothing goes
live until he merges. If its last PR is still open, it does nothing. It can't see `data/private`, so lesson content
for Acts 8–12 still needs a session on his machine. Manage it, run it or turn it off at
claude.ai/code/routines/trig_01AS64WwtiX8PnFF7RYAmZi9. If he says yes or no to one of its PRs in a session,
merge or close it for him and write his reason into FEEDBACK.md.

## Lessons (2026-11-20) — read this first

Matthew: "the app sucks", with a plan: the app was spaced repetition wearing a lesson's
clothes, so it kept words and never taught them. Untouched words went straight to being
quizzed, which is where the trouble words came from. So now a **lesson** is one textbook scene
(7-1, 7-2…), about ten minutes, and it **ends**:

1. **Meet**: the scene's own lines, each with the words it introduces (reading and meaning),
   with audio. Nothing is graded.
2. **Match**: six of those words to their meanings.
3. **Build**: an English line rebuilt from Japanese word tiles, with a distractor. A miss shows
   the answer plus one line of why (`note`).
4. **Listen**: hear a word, type it.
5. **Perform**: the scene out loud, using `Perform.jsx` (which now takes `initialScene`).

Hard rule, enforced in `lessonPlan()` and tested: **nothing is tested that the lesson didn't
teach.** Target 85% first-try; the end screen says when a lesson was steep. Engine:
`tools/lesson.mjs`, test `tools/test-lesson.mjs`, screen `src/tabs/Lesson.jsx`, progress
`jpn101:lessons`.

- **Content is private.** `data/private/lessons.json` is written from the textbook's dialogue
  (English, furigana, tiles, notes, the words each line teaches, linked to deck terms). The build
  copies it to `/lessons.json` or, on a machine without it, fetches the live copy, like
  `scripts-books.json`. Never commit it. **Only Act 7 (6 scenes) is written so far.** Acts 8–12
  are the next job, one file entry per scene; the test checks each against the deck.
- **Review is separate.** With lessons present, Study's session button is "🔁 Review · N due",
  holding due words only (`bookSession` with `newBudget: 0`). New words come through lessons.
  Without lessons.json the home screen is what it was.
- Match records recognition; listening records production with the strongest cue. Both go
  through the same `recordResult` as Study, so a missed word comes due first. Build is scored
  for the lesson only.
- **Not built yet, from his plan:** step 4, filling a slot in the scene's grammar pattern (needs
  per-act grammar data), and step 6, free production graded by an AI with a one-line why.
  Step 6 needs a paid API (Claude) or the Gemini free tier, and he has said he won't pay for
  more than his Gemini subscription. Ask him before choosing.
- Glossary words that never appear in a scene's dialogue aren't in any lesson yet, so they
  aren't introduced anywhere new. That's an open gap.
- Part of the same request: the Study card's faces now share a grid cell instead of being
  absolutely positioned in a fixed-height box. The card grows to fit, with no inner scrollbar
  and no hint under the caption.

## Book order (2026-11-03) — read this first

Matthew: "my app sucks i dont learn anything and its not fun". His synced record said why:
since September he studied ~once a week; 3 answers in 4 were "pick the meaning from four";
415 of 682 studied words were overdue; of 1,346 textbook words he could PRODUCE 15. His
goal: ace JPN 102 at BYU (winter semester, NihonGO NOW! Volume 2 = Acts 7–12), and long
term fluency (he'd like to work somewhere like The Pokémon Company International).

So Study now defaults to **Book order** (`plan.book`, `tools/bookorder.mjs`):
- New words from ONE act, in book order, from `plan.bookFrom` (default: the first act of the
  newest volume in `VOLUME_ACTS`, i.e. 7). ~10 new a day; a word he already reads costs half.
- Every card asks for the Japanese (`productionFirstIntervention` in learner.mjs): a word
  never met is shown once, then English → Japanese with か＿＿び hints that thin out.
- Reviews are due *production* memories only, capped at 15. The recognition backlog, the
  10k list, kanji/grammar decks are untouched — the options panel's "Smart Mix" switch
  brings the old session back exactly as it was.
- Home screen: "Act N — X of Y words you can say" (production stability ≥ 7 days) and a
  bar per act. "Done for today" once a session is finished (`jpn101:bookDone`).
- The composer's variety pass is skipped for these sessions (`keepOrder`) — it used to
  move a word's question ahead of its first showing.

The plan agreed with him: Acts 7→ before class starts in January, 10–15 min a day, and
playing Pokémon in Japanese for fun.

**Quest tab — Kotoba Quest (rebuilt 2026-11-04).** A fast action game. Third attempt, and the
history matters: type-a-word-to-attack ("THE GAME SUCKS"), then a mystery RPG of Japanese dialogue
("boring ah game", "the reading is boring"; it is in git before this change if ever wanted).
**So: no typing, no quizzes, no walls of text.** It must stay original.
- Monsters swarm you, your partner fires by itself, you only move. Every few seconds Kotodama
  shouts one short order (「暗い所へ！」) in voice and text, and you have about 3 seconds. Obey and
  you blast what's near you; miss and you lose 30% health and see the English. Understanding
  is what keeps you alive, and `tools/test-run-game.mjs` holds that true by playing whole runs
  with a bot that understands against one that doesn't.
- A run is a few minutes. Words climb with time (`from` in `src/data/run-orders.js`), from colours
  and directions into Act 7's. The results screen lists the words that got you. Bosses come
  every minute; beat one and it becomes a partner, whose `kind` changes your shots.
- Rules: `tools/run-game.mjs` (pure, no React). Drawing and input: `src/tabs/Quest.jsx`. Save:
  `jpn101:run` (best score, partners). **It does not feed Study's memory.**
- Art is drawn in code: creatures in `tools/sprite-designs.mjs`, arenas and the hero in
  `tools/world-art.mjs`, painter `tools/pixel-art.mjs`; `node tools/make-sprites.mjs` regenerates
  the modules, and `tools/test-sprites.mjs` fails if they drift. Gemini's API has no free image
  tier, and he won't pay beyond his subscription.

## Calm mode (2026-10-13)

Matthew: "I hate the app and the smart review … so clunky, not helpful, nonsensical." The
answer was a strip-down, behind one switch: `const CALM = true` in `JpnFlashcards.jsx`.

- *Revised the same day:* the first calm mode cut every card to a flip or a typed answer;
  Matthew then asked for "a variety of exercises … to engrain it". Calm now KEEPS the
  variety (recognition rotates choice / sentence / picture; production climbs order → word
  bank → typing) and drops only the filler: no grid without a recorded confusion, at most
  one per eight cards (`activityFor` with `calm: true`).
- New words: Volume 2 first (55%, book order), the 10,000-word list alongside (30%, most
  common first), strands 15% — `tools/intake.mjs`. The frequency list is filtered to words
  with trustworthy glosses (`src/lib/freq.js::learnable`; its top rows were particles
  glossed from the wrong dictionary entry) and deduplicated against the deck.
- No XP, combos, rescue/memory-check banners, badges, "Why this one?", rōmaji/pitch pills.
- A right answer advances by itself after ~0.75s; a wrong one shows the answer and waits.
- A miss comes back once, four cards later — no multi-rung recovery ladder.
- The end screen is: right first time, the words to look at again, tomorrow's count.
- Tab bar is Study · Tutor · Plan · More; everything else is in the More menu.
- Cards are shown without the glossary's conjugation notes (通う, not 通う(-u; 通った));
  `tools/wordform.mjs`. Stored terms are unchanged — merge keys depend on them.

**Flagged cards (2026-10-14).** Matthew taps ⚑ on a card that is wrong; it lands in
`jpn101:flags` (tools/flags.mjs), which syncs inside his record in the SYNC KV namespace
(key `g:<google sub>`). To read them: `cd cf && npx wrangler kv key list --namespace-id
ba175d82f8fb41e4b60d5dad6d2d4543 --remote` to find the `g:` key, then `kv key get` it and
parse `snapshot["jpn101:flags"]`. Each flag has the card id, term, reading, meaning,
section, exercise, what was answered/expected, his reason and the build. Fix the source
(seed, glossary import, freq build), then tell him which ones were fixed.

Also this day: helped answers can't push a review past 3 days (`capHelpedInterval`);
Scripts → Perform (hear their line, say yours, shadow, self-grade); pitch accent contours
from Kanjium (`tools/build-pitch.mjs`, cache `tools/.accents-cache.txt`, git-ignored).

**Do not add features back into Smart Review without asking.** The failure mode that
caused this was every request being answered by adding something.

2026-10-14, both asked for by Matthew:
- **Readings over kanji in sentence drills** (`tools/furigana.mjs`, `<Ruby>`). The
  particle / build / order / cloze sentences carried no readings, so a particle question
  was a kanji test first. The deck is the dictionary, then the 10k list; unknown kanji
  stay bare rather than guessed. Follows the Scripts-tab furigana switch.
- **Kanji parts and lookalikes** (`tools/lookalike.mjs`, data `src/data/kanji-parts.js`
  generated by `tools/build-kanji-parts.mjs` from EDRDG's KRADFILE, CC BY-SA — credited on
  the Kanji tab). Kanji tab cards show parts + "looks like"; a wrong pick between
  lookalikes (待/持, 休/体) says which part differs, in Smart Review's pair panel, the
  Kanji quiz and "Explain my mistake". Hand-written notes for same-parts pairs (未/末, 土/士)
  are in `src/data/lookalike-notes.js` — visible strokes only, no etymology. Matthew chose
  **harder distractors** too: MC questions now offer lookalikes (a `LOOKALIKE` tier in
  `pickDistractors`, at most two for a kanji, one for a word; `lookalike: false` turns it
  off). If he finds sessions too hard, that cap is the dial.

## What the app is now

Tabs, in order: **Study · Tutor · Shadow · Write · Drill · Input · Kanji・Kana · Dates ·
Scripts · Quizzes · Browse · Plan.** Add, Contrast, Sentences, Spelling and the 10k tab are
gone — don't resurrect them from old notes.

- **Study** is a one-button daily session. The learner picks a length (5–75 min); the
  planner picks the mix. Matthew asked for "a one stop shop for daily linear learning" —
  keep new options *behind* the Study screen, not on it.
- **Tutor** has six modes. **Textbook** (the default when signed out) needs no AI and no
  quota: you play one side of a real scene from the book. The other five (Free talk, Tutor,
  Roleplay, Listening, Repair) call Gemini through the Worker. Mic input and spoken replies.
- **Shadow** plays a textbook line; the learner repeats and self-rates. Logs listening
  evidence.
- **Plan** holds the placement test (25 questions, reports a range, sets the current act),
  the knowledge map (per-act, per-skill), grammar nodes, and learning gain per minute.

## The learning model — the part worth not re-deriving

The pieces, all pure modules in `tools/` with their own tests:

| Module | What it decides |
|---|---|
| `learner.mjs` | Evidence rows → per-skill Beta posteriors over five SKILLS (recognition, production, listening, orthography, context). **UNKNOWN ≠ WEAK**: no evidence is a separate state, never a low score. |
| `planner.mjs` | Session composition from minutes + abilities + due load + stage. Evidence pulls against stage priors; no activity over 45%. |
| `session.mjs` | Builds the actual item list; `biasFor` steers formats toward the plan's deficits as items are served. |
| `curriculum.mjs` | Which act the learner is in. **Ignores rows with `probe:true`** (placement questions are evidence of ability, not of place in the book). |
| `grammar.mjs` | Grammar forms as first-class nodes with prerequisites; conjugation drill ids parse into sub-rules. |
| `placement.mjs` | Adaptive probe of 5-question blocks, max 25. |
| `tutor.mjs` | The tutor's **brief** (ground truth sent with every turn), scaffolding/correction policy, and — new — `observationsToEvidence`. |

**The tutor loop (newest work, `da83f3e`).** Every AI tutor reply now carries up to three
observations about the learner's latest turn. The client validates them (known skill,
boolean verdict, cap of 3), logs them as evidence tagged `via:"tutor"`, and shows them under
the reply ("✗ たべました → たべます  ✓ すし"). The brief rebuilds from the new evidence, so the
next turn already targets the slip. Tagging `via` exists so calibration can later ask
whether the model's judgements agree with the app's exact-match grading — if they don't,
down-weight them there rather than deleting them.

## AI backend

Gemini (`gemini-3.6-flash`, overridable with the `GEMINI_MODEL` secret) behind
`cf/src/ai.js`. The client sends `{task, input}` only; every prompt lives in the Worker —
that is the abuse guard, keep it. Caps: 4000 chars of input JSON, 80 calls per user per day.

**The free tier runs out.** When it does, the error is Google's quota, not the app's, and
the app says so. Textbook mode and everything else keep working. Fixing it for good means
enabling billing on the Google AI Studio project (Matthew's decision — cents per day at
this volume), not code.

## Things that bit this session

**Build / source traps** (older ones in git history of this file, still true):
- `src/styles.js` is one template literal: a backtick or a backslash escape — even in a
  CSS comment — breaks the build.
- `var(--x)` on a token that doesn't exist renders transparent, silently. The real tokens
  are `--ok --warn --info --mut --line --card --surface …` — there is no `--due`, `--good`
  or `--muted`. Grep `:root` before using one.
- Several files are CRLF. Multi-line string patches must detect the EOL.
- **Git Bash heredocs and `node -e '…'` both turn `\n` inside a JS string into a real
  newline** before the file is written. Use the Edit/Write tools for anything with escapes.
- `grep` needs `-a` on `JpnFlashcards.jsx` (it's detected as binary).

**App-logic traps:**
- `callAI` resolves to an **envelope** `{result, cached}`. Reading `out.reply` instead of
  `out.result.reply` rendered empty bubbles while every call succeeded and burned quota.
- `loadPlan()` is **async**. Reading `.pace` off the promise silently gave the default.
- `actProfiles` must be given the live deck, not `SEED` (SEED rows have no ids).
- The Tutor tab used to gate everything behind sign-in and looked broken on the PC. Open
  on something that works.

## What's next

Ordered by judgement of value; Matthew has not committed to any of these.

1. **Feed checkpoint near-misses back into study.** His checkpoint showed many near-misses
   (~440 words known cold). Confusion pairs from it should become Drill/Study items.
2. **Calibration of tutor judgements** — compare `via:"tutor"` rows against graded rows for
   the same cards once there is enough data.
3. **Component extraction** of the remaining big components in `JpnFlashcards.jsx`
   (~8,260 lines). Use `sh tools/verify-refactor.sh` — it only proves pure moves.

## Working agreements

- **Matthew does not write code.** Drive the machine. When he must act (a sign-in, a
  billing page), give click-by-click steps and say which step is his.
- **Never hand him links to click in the terminal** — it has crashed Claude Code for him.
  Use the Browser pane, or have him type the address.
- **He wants visible change.** "I give you all this input but nothing changes" — ship
  things he can see in the app, deploy them, and say where to look.
- **Verify in the browser, not only in tests.** To test AI tabs without spending quota,
  stub `window.fetch` for `/api/ai` in the preview and set a throwaway
  `jpn101:session`; clean both up afterwards.
- `data/private/` is licensed textbook content. The repo is public. **Never commit it.**
- He is blunt ("this app is messy as hell", "wtf is this quiz"). Take it at face value.
  He also gets discouraged; show him concrete progress from his own data.

## Commands

```powershell
npm test                      # every suite; all must pass
npm run build                 # esbuild -> index.html + cf/public
npm run deploy                # build, then wrangler deploy
sh tools/verify-refactor.sh   # prove a refactor changed nothing
```
