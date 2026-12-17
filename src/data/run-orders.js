/* ── Kotoba Quest: Kotodama's orders ──
   One short shout at a time, and you have seconds to obey. `from` is how many seconds into a
   run an order can start appearing, so a run climbs from words he knows into Act 7's.
   `j` uses the furigana markup of tools/ja-markup.mjs; `en` appears only after a miss, and on
   the results screen. Tested in tools/test-run-game.mjs. */

/* Pads you run to. A pad shows a colour, a picture, or a creature; never the word. */
export const PADS = {
  color: [
    { key: "red", fill: "#e8413f" }, { key: "blue", fill: "#3f7fe0" },
    { key: "yellow", fill: "#f2d03a" }, { key: "green", fill: "#3fb85a" },
    { key: "white", fill: "#f4f4f8" }, { key: "black", fill: "#26262e" },
  ],
  temp: [
    { key: "cold", icon: "❄️", fill: "#a8def8" }, { key: "hot", icon: "🔥", fill: "#f8a058" },
    { key: "bright", icon: "☀️", fill: "#fff0a0" }, { key: "dark", icon: "🌙", fill: "#34346a" },
  ],
  // Act 7's commute (7-1): you run to the vehicle, and the pad shows only the picture.
  ride: [
    { key: "train", icon: "🚃", fill: "#c8d4e8" }, { key: "bus", icon: "🚌", fill: "#f4c46a" },
    { key: "bicycle", icon: "🚲", fill: "#a8e0b0" }, { key: "car", icon: "🚗", fill: "#f09a9a" },
  ],
  // Act 7's campus and town places (7-1 dining hall, 7-2 pool, 7-6 theater, pharmacy, police box).
  place: [
    { key: "dining", icon: "🍽️", fill: "#f4d8a8" }, { key: "pool", icon: "🏊", fill: "#9ad4f0" },
    { key: "cinema", icon: "🎬", fill: "#c4b0e0" }, { key: "pharmacy", icon: "💊", fill: "#a8e0c8" },
    { key: "policebox", icon: "👮", fill: "#9ab0e8" },
  ],
  // Act 11's body (11-5): you run to the part of the body, and the pad shows only the picture.
  body: [
    { key: "eye", icon: "👁️", fill: "#bcd8f0" }, { key: "ear", icon: "👂", fill: "#f4d0b0" },
    { key: "nose", icon: "👃", fill: "#f0c0c0" }, { key: "mouth", icon: "👄", fill: "#f0a0b0" },
    { key: "tooth", icon: "🦷", fill: "#f0f0f4" }, { key: "hand", icon: "✋", fill: "#f4dca0" },
  ],
  animal: [
    { key: "cat", species: "samuneko" }, { key: "dog", species: "atsuinu" }, { key: "bird", species: "haredori" },
    { key: "bear", species: "sentakuma" }, { key: "fox", species: "houkitsune" }, { key: "rabbit", species: "yakyusagi" },
  ],
};

const pad = (id, group, key, j, say, en, from) => ({ id, type: "pad", group, key, j, say, en, from });

export const ORDERS = [
  pad("red", "color", "red", "{赤|あか}へ！", "あかへ", "red", 0),
  pad("blue", "color", "blue", "{青|あお}へ！", "あおへ", "blue", 0),
  pad("yellow", "color", "yellow", "{黄色|きいろ}へ！", "きいろへ", "yellow", 0),
  pad("green", "color", "green", "{緑|みどり}へ！", "みどりへ", "green", 0),
  pad("white", "color", "white", "{白|しろ}へ！", "しろへ", "white", 30),
  pad("black", "color", "black", "{黒|くろ}へ！", "くろへ", "black", 30),

  { id: "right", type: "half", side: "right", j: "{右|みぎ}へ！", say: "みぎへ", en: "right", from: 0 },
  { id: "left", type: "half", side: "left", j: "{左|ひだり}へ！", say: "ひだりへ", en: "left", from: 0 },
  { id: "up", type: "half", side: "up", j: "{上|うえ}へ！", say: "うえへ", en: "up", from: 15 },
  { id: "down", type: "half", side: "down", j: "{下|した}へ！", say: "したへ", en: "down", from: 15 },

  pad("cat", "animal", "cat", "{猫|ねこ}へ！", "ねこへ", "cat", 40),
  pad("dog", "animal", "dog", "{犬|いぬ}へ！", "いぬへ", "dog", 40),
  pad("bird", "animal", "bird", "{鳥|とり}へ！", "とりへ", "bird", 40),
  pad("bear", "animal", "bear", "{熊|くま}へ！", "くまへ", "bear", 70),
  pad("fox", "animal", "fox", "{狐|きつね}へ！", "きつねへ", "fox", 70),
  pad("rabbit", "animal", "rabbit", "{兎|うさぎ}へ！", "うさぎへ", "rabbit", 70),

  { id: "stop", type: "still", j: "{止まって|とまって}！", say: "とまって", en: "stop!", from: 50 },
  { id: "run", type: "move", j: "{走って|はしって}！", say: "はしって", en: "run!", from: 50 },

  pad("cold", "temp", "cold", "{寒い|さむい} {所|ところ}へ！", "さむいところへ", "a cold place", 90),
  pad("hot", "temp", "hot", "{暑い|あつい} {所|ところ}へ！", "あついところへ", "a hot place", 90),
  pad("bright", "temp", "bright", "{明るい|あかるい} {所|ところ}へ！", "あかるいところへ", "a bright place", 90),
  pad("dark", "temp", "dark", "{暗い|くらい} {所|ところ}へ！", "くらいところへ", "a dark place", 90),
  pad("train", "ride", "train", "{電車|でんしゃ}へ！", "でんしゃへ", "the train", 100),
  pad("bus", "ride", "bus", "バスへ！", "バスへ", "the bus", 100),
  pad("bicycle", "ride", "bicycle", "{自転車|じてんしゃ}へ！", "じてんしゃへ", "the bicycle", 100),
  pad("car", "ride", "car", "{車|くるま}へ！", "くるまへ", "the car", 100),
  pad("dining", "place", "dining", "{食堂|しょくどう}へ！", "しょくどうへ", "the dining hall", 120),
  pad("pool", "place", "pool", "プールへ！", "プールへ", "the pool", 120),
  pad("cinema", "place", "cinema", "{映画館|えいがかん}へ！", "えいがかんへ", "the movie theater", 120),
  pad("pharmacy", "place", "pharmacy", "{薬局|やっきょく}へ！", "やっきょくへ", "the pharmacy", 120),
  pad("policebox", "place", "policebox", "{交番|こうばん}へ！", "こうばんへ", "the police box", 120),
  pad("eye", "body", "eye", "{目|め}へ！", "めへ", "the eye", 140),
  pad("ear", "body", "ear", "{耳|みみ}へ！", "みみへ", "the ear", 140),
  pad("nose", "body", "nose", "{鼻|はな}へ！", "はなへ", "the nose", 140),
  pad("mouth", "body", "mouth", "{口|くち}へ！", "くちへ", "the mouth", 140),
  pad("tooth", "body", "tooth", "{歯|は}へ！", "はへ", "the tooth", 140),
  pad("hand", "body", "hand", "{手|て}へ！", "てへ", "the hand", 140),
  { id: "wide", type: "size", key: "big", j: "{広い|ひろい} {所|ところ}へ！", say: "ひろいところへ", en: "a wide place", from: 110 },
  { id: "narrow", type: "size", key: "small", j: "{狭い|せまい} {所|ところ}へ！", say: "せまいところへ", en: "a narrow place", from: 110 },

  { id: "north", type: "half", side: "up", j: "{北|きた}へ！", say: "きたへ", en: "north (up the screen)", from: 130 },
  { id: "south", type: "half", side: "down", j: "{南|みなみ}へ！", say: "みなみへ", en: "south (down the screen)", from: 130 },
  { id: "east", type: "half", side: "right", j: "{東|ひがし}へ！", say: "ひがしへ", en: "east (right on the screen)", from: 130 },
  { id: "west", type: "half", side: "left", j: "{西|にし}へ！", say: "にしへ", en: "west (left on the screen)", from: 130 },
];

/* What a level-up offers: a picture and one word. */
export const UPGRADES = [
  { id: "speed", icon: "🏃", j: "{速い|はやい}" },
  { id: "power", icon: "💪", j: "{強い|つよい}" },
  { id: "rapid", icon: "⚡", j: "もっと" },
  { id: "shots", icon: "✌️", j: "{二つ|ふたつ}" },
  { id: "big", icon: "🌟", j: "{大きい|おおきい}" },
  { id: "pull", icon: "🧲", j: "{近く|ちかく}へ" },
  { id: "heal", icon: "❤️", j: "{元気|げんき}" },
];

/* Lines the game itself says. */
export const LINES = {
  title: "{言葉|ことば}クエスト",
  win: "やった！",
  miss: "ちがう！",
  boss: "ボスだ！",
  again: "もう{一回|いっかい}！",
  over: "ゲームオーバー",
  newBest: "{新記録|しんきろく}！",
};

/* The six places a run passes through, one a minute. */
export const STAGES = ["campus", "town", "river", "stadium", "office", "forest"];
