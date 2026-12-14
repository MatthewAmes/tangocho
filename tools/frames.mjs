// Pull the frames worth reading out of a screen recording.
//
//   node tools/frames.mjs recordings/lesson1.mp4            one frame per new screen
//   node tools/frames.mjs recordings/lesson1.mp4 --every 3  plus one every 3 seconds
//
// Claude can read images but not video. A study-app recording is mostly still screens with
// quick changes between them, so one frame just after each change captures every exercise
// and every feedback screen, which is what's needed to see the exercise types and how often
// a word comes back. Frames go to <video>-frames/ beside the video, with index.txt listing
// each frame's time. recordings/ is git-ignored: other apps' screens never go in the repo.
//
// Needs ffmpeg on PATH, or FFMPEG pointing at it.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const args = process.argv.slice(2);
const video = args.find((a) => !a.startsWith("--"));
const every = args.includes("--every") ? Number(args[args.indexOf("--every") + 1]) : 0;
const FFMPEG = process.env.FFMPEG || "ffmpeg";
const SCENE = 0.22;     // how different a frame must be to count as a new screen
const SETTLE = 0.7;     // seconds after a change before grabbing, so animations have landed
const GAP = 1.2;        // changes closer than this are one transition, not two screens
const WIDTH = 540;      // plenty to read text, small enough to look at many

if (!video || !fs.existsSync(video)) {
  console.error("usage: node tools/frames.mjs <video> [--every seconds]");
  process.exit(1);
}
const run = (argv) => spawnSync(FFMPEG, argv, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

/* Where the screen changes: ffmpeg's scene score, read back from showinfo's log. */
const probe = run(["-hide_banner", "-i", video, "-vf", `select='gt(scene,${SCENE})',showinfo`, "-f", "null", "-"]);
if (probe.error) { console.error("ffmpeg not found: " + probe.error.message); process.exit(1); }
const duration = Number(((probe.stderr.match(/Duration: (\d+):(\d+):([\d.]+)/) || []).slice(1).reduce((t, v) => t * 60 + Number(v), 0)) || 0);
const changes = [...probe.stderr.matchAll(/pts_time:([\d.]+)/g)].map((m) => Number(m[1]));

const times = [0];
for (const t of changes) if (t - times[times.length - 1] >= GAP) times.push(t);
if (every > 0) for (let t = every; t < duration; t += every) times.push(t);
const wanted = [...new Set(times.map((t) => Math.round(Math.min(t + SETTLE, Math.max(0, duration - 0.1)) * 10) / 10))].sort((a, b) => a - b);

const out = video.replace(/\.[^.]+$/, "") + "-frames";
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
const stamp = (t) => `${String(Math.floor(t / 60)).padStart(2, "0")}m${(t % 60).toFixed(1).padStart(4, "0")}s`;
const lines = [];
wanted.forEach((t, i) => {
  const name = `${String(i + 1).padStart(3, "0")}_${stamp(t)}.jpg`;
  const r = run(["-hide_banner", "-loglevel", "error", "-ss", String(t), "-i", video, "-frames:v", "1", "-vf", `scale=${WIDTH}:-2`, "-q:v", "4", path.join(out, name)]);
  if (r.status === 0) lines.push(`${name}\t${t.toFixed(1)}s`);
});
fs.writeFileSync(path.join(out, "index.txt"), `${path.basename(video)}  ${duration.toFixed(1)}s  ${lines.length} frames\n` + lines.join("\n") + "\n");
console.log(`${lines.length} frames from ${duration.toFixed(0)}s of video -> ${out}`);
