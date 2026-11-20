import React, { useState, useMemo, useEffect, useRef } from "react";
import SpeakBtn from "../components/SpeakBtn.jsx";
import Perform from "./Perform.jsx";
import { speakJa, ttsUnlock } from "../lib/tts.js";
import { setSessionBusy } from "../lib/session.js";
import { parseJa, rubyParts } from "../../tools/ja-markup.mjs";
import { cardFinder, lessonPlan, buildCorrect, plain, sceneForPerform, lessonScore, TARGET } from "../../tools/lesson.mjs";
import { gradeAnswer, glossOf } from "../../tools/benchmark.mjs";
import { toKana } from "../../tools/romaji.mjs";
import { cleanWord } from "../../tools/wordform.mjs";

/* ── A lesson: one scene, taught in order, and then it ends ──
   Meet the scene's new words inside its own lines; match them; rebuild its sentences from
   tiles; hear words and type them; perform the scene. The ladder and its rules live in
   tools/lesson.mjs. Only match and listen are recorded to memory: they are about single
   words, which is what memory tracks. Build is scored for the lesson itself. */

const say = (text) => { try { ttsUnlock(); speakJa(text, 0.9); } catch (e) {} };
const word = (c) => cleanWord(c.term);

function Ja({ src }) {
  return (
    <span lang="ja">
      {parseJa(src).map((t, i) => (t.word
        ? rubyParts(t.word, t.reading).map((p, k) => (p.ruby ? <ruby key={i + "-" + k}>{p.text}<rt>{p.ruby}</rt></ruby> : <React.Fragment key={i + "-" + k}>{p.text}</React.Fragment>))
        : <React.Fragment key={i}>{t.text}</React.Fragment>))}
    </span>
  );
}

/* Takes the keyboard's focus when it appears, so Enter moves the lesson along. */
function Go({ onClick, children, disabled }) {
  const ref = useRef(null);
  useEffect(() => { if (ref.current && !disabled) ref.current.focus({ preventScroll: true }); }, [disabled]);
  return <button ref={ref} type="button" className="tc-btn tc-btn-primary tc-lgo" disabled={disabled} onClick={onClick}>{children}</button>;
}

function Meet({ step, first, about, onNext }) {
  const { line, words } = step;
  useEffect(() => { say(plain(line.j)); }, [line]);
  return (
    <div className="tc-lcard">
      {first && <p className="tc-labout">{about}</p>}
      <p className="tc-lwho" lang="ja">{line.who}</p>
      <p className="tc-lline"><Ja src={line.j} /> <SpeakBtn text={plain(line.j)} /></p>
      <p className="tc-len">{line.en}</p>
      {words.length > 0 && (
        <ul className="tc-lwords" aria-label="New words in this line">
          {words.map((c) => (
            <li key={c.id}><b lang="ja">{word(c)}</b> <span lang="ja">{c.reading && c.reading !== word(c) ? c.reading : ""}</span> <i>{glossOf(c)}</i></li>
          ))}
        </ul>
      )}
      <Go onClick={onNext}>Next →</Go>
    </div>
  );
}

function Match({ step, onDone }) {
  const left = step.cards;
  const right = useMemo(() => step.cards.slice().sort((a, b) => glossOf(a).localeCompare(glossOf(b))), [step]);
  const [pick, setPick] = useState(null);
  const [paired, setPaired] = useState([]);
  const [wrong, setWrong] = useState(null);
  const missed = useRef(new Set());
  const t0 = useRef(Date.now());
  const tryPair = (jp, en) => {
    if (jp.id === en.id) {
      const next = [...paired, jp.id];
      setPaired(next); setPick(null);
      if (next.length === left.length) {
        const ms = Math.round((Date.now() - t0.current) / left.length);
        setTimeout(() => onDone(left.map((c) => ({ card: c, ok: !missed.current.has(c.id), ms }))), 350);
      }
    } else {
      missed.current.add(jp.id);
      setWrong(en.id); setTimeout(() => setWrong(null), 450); setPick(null);
    }
  };
  return (
    <div className="tc-lcard">
      <p className="tc-lask">Match each word to its meaning.</p>
      <div className="tc-lmatch">
        <div>
          {left.map((c) => (
            <button key={c.id} type="button" lang="ja" disabled={paired.includes(c.id)} aria-pressed={pick === c.id}
                    className={"tc-lpill" + (pick === c.id ? " is-on" : "") + (paired.includes(c.id) ? " is-done" : "")}
                    onClick={() => { setPick(c.id); say(c.reading || word(c)); }}>{word(c)}</button>
          ))}
        </div>
        <div>
          {right.map((c) => (
            <button key={c.id} type="button" disabled={paired.includes(c.id) || !pick}
                    className={"tc-lpill tc-lpill-en" + (paired.includes(c.id) ? " is-done" : "") + (wrong === c.id ? " is-wrong" : "")}
                    onClick={() => tryPair(left.find((x) => x.id === pick), c)}>{glossOf(c)}</button>
          ))}
        </div>
      </div>
    </div>
  );
}

function Build({ step, onDone }) {
  const { item, tiles } = step;
  const [chosen, setChosen] = useState([]);
  const [verdict, setVerdict] = useState(null);
  const left = tiles.filter((x) => !chosen.includes(x));
  const check = () => {
    const ok = buildCorrect(item, chosen);
    setVerdict(ok);
    say(plain(item.tiles.join("")));
  };
  return (
    <div className="tc-lcard">
      <p className="tc-lask">Say it in Japanese.</p>
      <p className="tc-lprompt">{item.en}</p>
      <div className={"tc-lslots" + (verdict === true ? " is-ok" : verdict === false ? " is-miss" : "")} aria-label="Your sentence">
        {chosen.length === 0 && <span className="tc-lslotsempty">Tap the words below, in order.</span>}
        {chosen.map((x) => (
          <button key={x.key} type="button" className="tc-ltile is-in" disabled={verdict !== null}
                  onClick={() => setChosen(chosen.filter((y) => y !== x))}><Ja src={x.t} /></button>
        ))}
      </div>
      <div className="tc-ltiles">
        {left.map((x) => (
          <button key={x.key} type="button" className="tc-ltile" disabled={verdict !== null} onClick={() => setChosen([...chosen, x])}><Ja src={x.t} /></button>
        ))}
      </div>
      {verdict === null && <Go onClick={check} disabled={!chosen.length}>Check</Go>}
      {verdict === true && (<><p className="tc-lright">Right!</p><Go onClick={() => onDone(true)}>Next →</Go></>)}
      {verdict === false && (
        <>
          <p className="tc-lwrong">Not quite. It's: <b><Ja src={item.tiles.join("")} /></b></p>
          <p className="tc-lwhy">{item.note}</p>
          <Go onClick={() => onDone(false)}>Next →</Go>
        </>
      )}
    </div>
  );
}

function Listen({ step, onDone }) {
  const c = step.card;
  const [typed, setTyped] = useState("");
  const [verdict, setVerdict] = useState(null);
  const t0 = useRef(Date.now());
  useEffect(() => { say(c.reading); }, [c]);
  const check = (e) => {
    if (e) e.preventDefault();
    const got = typed.trim();
    const ok = !!got && (gradeAnswer(c, got).ok || gradeAnswer(c, toKana(got)).ok);
    setVerdict({ ok, ms: Date.now() - t0.current, kana: toKana(got) });
  };
  return (
    <div className="tc-lcard">
      <p className="tc-lask">Listen, then type what you hear.</p>
      <button type="button" className="tc-btn tc-llisten" onClick={() => say(c.reading)} aria-label="Play it again">🔊 Play again</button>
      <form onSubmit={check} className="tc-lform">
        <input className="tc-input" value={typed} autoFocus disabled={!!verdict} onChange={(e) => setTyped(e.target.value)}
               placeholder="rōmaji or kana" aria-label="What you heard" autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false} />
        <p className="tc-lkana" lang="ja" aria-hidden="true">{typed.trim() ? toKana(typed.trim()) : "　"}</p>
        {!verdict && <Go onClick={check} disabled={!typed.trim()}>Check</Go>}
      </form>
      {verdict && (
        <>
          <p className={verdict.ok ? "tc-lright" : "tc-lwrong"}>{verdict.ok ? "Right!" : "Not quite. It's:"} <b lang="ja">{word(c)}</b> <span lang="ja">{c.reading}</span></p>
          <p className="tc-lwhy">{glossOf(c)}</p>
          <Go onClick={() => onDone({ card: c, ok: verdict.ok, ms: verdict.ms, kana: verdict.kana })}>Next →</Go>
        </>
      )}
    </div>
  );
}

export default function Lesson({ lesson, cards, onResult, onFinish, onExit, dueCount = 0 }) {
  const steps = useMemo(() => lessonPlan(lesson, cardFinder(cards), lesson.scene.length * 7 + new Date().getDate()), [lesson]);   // eslint-disable-line react-hooks/exhaustive-deps
  const [i, setI] = useState(0);
  const [results, setResults] = useState([]);
  const [performing, setPerforming] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => { setSessionBusy(!done); return () => setSessionBusy(false); }, [done]);

  const step = steps[i];
  const graded = steps.filter((s) => s.type === "match" || s.type === "build" || s.type === "listen").length;
  const next = (more = []) => {
    const all = [...results, ...more];
    setResults(all);
    if (i + 1 < steps.length) setI(i + 1);
    else { setDone(true); if (onFinish) onFinish(lesson.scene, lessonScore(all)); }
  };

  if (done) {
    const s = lessonScore(results);
    const pct = s.rate == null ? null : Math.round(s.rate * 100);
    return (
      <div className="tc-done tc-ldone">
        <p className="tc-eyebrow">Lesson {lesson.scene} · done</p>
        <p className="tc-calmscore"><b>{s.right}</b> of {s.total} right first time{pct != null ? ` · ${pct}%` : ""}</p>
        <p className="tc-donenext">{s.rate == null || s.rate >= TARGET
          ? "Those words will come back in Review before they fade."
          : "That one was steep. The words you missed come back in Review first."}</p>
        <div className="tc-donebtns">
          {dueCount > 0 && <button className="tc-btn tc-btn-primary" onClick={() => onExit("review")}>Review · {dueCount} due</button>}
          <button className="tc-btn" onClick={() => onExit()}>Done</button>
        </div>
      </div>
    );
  }

  if (performing) return <Perform scripts={[sceneForPerform(lesson)]} initialScene={sceneForPerform(lesson)} onExit={() => { setPerforming(false); next(); }} />;

  return (
    <div className="tc-lesson">
      <div className="tc-lhead">
        <button type="button" className="tc-btn tc-btn-sm" onClick={() => onExit()}>Quit</button>
        <span className="tc-lname">Lesson {lesson.scene}</span>
        <span className="tc-lbar" role="progressbar" aria-label="Lesson progress" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={i}>
          <i style={{ width: Math.round((100 * i) / steps.length) + "%" }} />
        </span>
      </div>
      {step.type === "meet" && <Meet key={i} step={step} first={i === 0} about={lesson.about} onNext={() => next()} />}
      {step.type === "match" && <Match key={i} step={step} onDone={(rows) => { rows.forEach((r) => onResult(r.card, r.ok, "match", r.ms)); next(rows.map((r) => ({ ok: r.ok }))); }} />}
      {step.type === "build" && <Build key={i} step={step} onDone={(ok) => next([{ ok }])} />}
      {step.type === "listen" && <Listen key={i} step={step} onDone={(r) => { onResult(r.card, r.ok, "listen", r.ms, r.kana); next([{ ok: r.ok }]); }} />}
      {step.type === "perform" && (
        <div className="tc-lcard">
          <p className="tc-lask">Last: perform the scene out loud.</p>
          <p className="tc-len">Hear their line, say yours before the countdown ends, then hear the model. {graded} exercises behind you.</p>
          <Go onClick={() => setPerforming(true)}>Perform {lesson.scene} →</Go>
          <button type="button" className="tc-btn tc-lskip" onClick={() => next()}>Skip for now</button>
        </div>
      )}
    </div>
  );
}
