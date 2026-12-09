// ==========================================================================
// Ultimate Squad — the player database.
//
// Real footballers from the 2025/26 season (utRoster.js), their real clubs
// and leagues, plus retired legends. Ratings are our own estimates; stats
// are generated around each rating from a seed made of the player's name,
// so every player keeps the same card on every device. Faces and crests are
// drawn procedurally. On top of the regular cards: 40 in-form upgrades and
// 24 special cards for each 14-day event.
//
// A player:
//   { id, name, short, nation, league, club, pos, alt[], ovr, tier, rare,
//     type: "base" | "inform" | "legend" | "event", stats{…}, gk, age, foot, wf, sm, face{…} }
// Outfield stats are PAC SHO PAS DRI DEF PHY; keepers have DIV HAN KIC REF SPD POS.
// ==========================================================================
import { NATIONS, CLUBS as GG_CLUBS } from "./goldenGoalData.js";
import { REAL_LEAGUES, REAL_CLUBS, EXTRA_NATIONS, REAL_PLAYERS, REAL_LEGENDS } from "./utRoster.js";
import { playstylesFor } from "./utPlaystyles.js";

export const DATA_VERSION = 2;           // 1 = the old fictional set

// --- Seeded randomness ----------------------------------------------------
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
// One generator, reseeded per player so a card never depends on list order.
let rng = mulberry32(20261202);
const seed = (s) => { rng = mulberry32(typeof s === "number" ? s : hash(s)); };
const R = () => rng();
const RI = (a, b) => a + Math.floor(R() * (b - a + 1));
const pick = (arr) => arr[Math.floor(R() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const gauss = () => { let u = 0, v = 0; while (!u) u = R(); while (!v) v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const kit = (shirt, trim, shorts, socks, pattern = "solid") => ({ shirt, trim, shorts, socks, pattern });

// --- Leagues, clubs and nations --------------------------------------------
export const LEAGUES = REAL_LEAGUES;
// Clubs Golden Goal also has keep its exact object (same crest, same cache key).
const GG_BY_ID = Object.fromEntries(GG_CLUBS.map(c => [c.id, c]));
export const CLUBS = REAL_CLUBS.map(c => (GG_BY_ID[c.id] ? { ...GG_BY_ID[c.id], league: c.league } : c));
export const LEGEND_CLUB = { id: "LGD", name: "Legends", league: "LGD", kind: "club", home: kit("#f5e6b8", "#a8842c", "#f5e6b8", "#f5e6b8"), away: kit("#a8842c", "#f5e6b8", "#a8842c", "#a8842c"), crest: ["#f5e6b8", "#a8842c", "#141824"] };
export const CLUB_BY_ID = Object.fromEntries([...CLUBS, LEGEND_CLUB].map(c => [c.id, c]));
export const LEAGUE_BY_ID = Object.fromEntries([...LEAGUES, { id: "LGD", name: "Legends", short: "Legends", color: "#a8842c" }].map(l => [l.id, l]));
export const NATION_BY_ID = Object.fromEntries([...NATIONS, ...EXTRA_NATIONS.map(n => ({ ...n, kind: "nation" }))].map(n => [n.id, n]));

// Which face pool a nation draws from (skin and hair tones).
const POOL_OF = {
  ENG: "en", SCO: "en", USA: "en", CAN: "en", AUS: "en", NZL: "en", RSA: "en", GHA: "waf",
  ESP: "es", ARG: "es", URU: "es", COL: "es", ECU: "es", PAR: "es", MEX: "es", PAN: "es",
  BRA: "pt", POR: "pt", CPV: "pt",
  GER: "de", AUT: "de", SUI: "de",
  FRA: "fr", BEL: "fr", HAI: "fr",
  ITA: "it", NED: "nl", CUW: "nl",
  NOR: "nord", DEN: "nord",
  CRO: "slav", CZE: "slav",
  TUR: "tr",
  MAR: "ar", EGY: "ar", ALG: "ar", TUN: "ar", KSA: "ar", QAT: "ar", JOR: "ar", IRQ: "ar", UZB: "ar",
  SEN: "waf", CIV: "waf", COD: "waf",
  JPN: "jp", KOR: "kr", IRN: "ir",
  POL: "slav", GEO: "slav", HUN: "slav", SRB: "slav", UKR: "slav", SVK: "slav", SVN: "slav", ROU: "slav", BUL: "slav", BIH: "slav", MNE: "slav", MKD: "slav",
  SWE: "nord", FIN: "nord", ISL: "nord", IRL: "en", NIR: "en", WAL: "en", GRE: "it", ALB: "tr", KVX: "tr", ARM: "ir", ISR: "ir",
  NGA: "waf", CMR: "waf", MLI: "waf", GUI: "waf", GAB: "waf", BFA: "waf", GAM: "waf", LBR: "waf", JAM: "waf", VEN: "es", CHI: "es",
};


// --- Positions --------------------------------------------------------------
export const POSITIONS = ["GK", "CB", "LB", "RB", "CDM", "CM", "CAM", "LM", "RM", "LW", "RW", "ST"];
export const POS_GROUP = { GK: "GK", CB: "DEF", LB: "DEF", RB: "DEF", CDM: "MID", CM: "MID", CAM: "MID", LM: "MID", RM: "MID", LW: "ATT", RW: "ATT", ST: "ATT" };
const ALT = {
  GK: [], CB: ["CDM"], LB: ["LM", "CB"], RB: ["RM", "CB"], CDM: ["CM", "CB"], CM: ["CDM", "CAM"],
  CAM: ["CM", "ST"], LM: ["LW", "LB"], RM: ["RW", "RB"], LW: ["LM", "ST"], RW: ["RM", "ST"], ST: ["CAM"],
};

// Typical stat shape for each position (offsets from the overall rating).
const SHAPE = {
  CB:  { PAC: -10, SHO: -38, PAS: -17, DRI: -20, DEF: 4, PHY: 3 },
  LB:  { PAC: 3, SHO: -24, PAS: -6, DRI: -4, DEF: 0, PHY: -4 },
  RB:  { PAC: 3, SHO: -24, PAS: -6, DRI: -4, DEF: 0, PHY: -4 },
  CDM: { PAC: -14, SHO: -18, PAS: 0, DRI: -8, DEF: 2, PHY: 0 },
  CM:  { PAC: -10, SHO: -8, PAS: 3, DRI: 1, DEF: -16, PHY: -12 },
  CAM: { PAC: -3, SHO: -2, PAS: 3, DRI: 3, DEF: -40, PHY: -16 },
  LM:  { PAC: 6, SHO: -6, PAS: 0, DRI: 2, DEF: -30, PHY: -10 },
  RM:  { PAC: 6, SHO: -6, PAS: 0, DRI: 2, DEF: -30, PHY: -10 },
  LW:  { PAC: 2, SHO: -2, PAS: -3, DRI: 3, DEF: -42, PHY: -12 },
  RW:  { PAC: 2, SHO: -2, PAS: -3, DRI: 3, DEF: -42, PHY: -12 },
  ST:  { PAC: -5, SHO: 4, PAS: -17, DRI: -5, DEF: -48, PHY: -2 },
};
// How much each stat counts towards the overall rating, per position.
const OVR_W = {
  CB:  { PAC: 0.08, SHO: 0, PAS: 0.06, DRI: 0.04, DEF: 0.6, PHY: 0.22 },
  LB:  { PAC: 0.22, SHO: 0, PAS: 0.16, DRI: 0.12, DEF: 0.38, PHY: 0.12 },
  RB:  { PAC: 0.22, SHO: 0, PAS: 0.16, DRI: 0.12, DEF: 0.38, PHY: 0.12 },
  CDM: { PAC: 0.04, SHO: 0.02, PAS: 0.26, DRI: 0.1, DEF: 0.4, PHY: 0.18 },
  CM:  { PAC: 0.06, SHO: 0.1, PAS: 0.4, DRI: 0.24, DEF: 0.1, PHY: 0.1 },
  CAM: { PAC: 0.1, SHO: 0.2, PAS: 0.32, DRI: 0.34, DEF: 0, PHY: 0.04 },
  LM:  { PAC: 0.3, SHO: 0.12, PAS: 0.24, DRI: 0.3, DEF: 0, PHY: 0.04 },
  RM:  { PAC: 0.3, SHO: 0.12, PAS: 0.24, DRI: 0.3, DEF: 0, PHY: 0.04 },
  LW:  { PAC: 0.32, SHO: 0.22, PAS: 0.14, DRI: 0.3, DEF: 0, PHY: 0.02 },
  RW:  { PAC: 0.32, SHO: 0.22, PAS: 0.14, DRI: 0.3, DEF: 0, PHY: 0.02 },
  ST:  { PAC: 0.24, SHO: 0.46, PAS: 0.04, DRI: 0.14, DEF: 0, PHY: 0.12 },
};
export const OUTFIELD = ["PAC", "SHO", "PAS", "DRI", "DEF", "PHY"];
export const GK_STATS = ["DIV", "HAN", "KIC", "REF", "SPD", "POS"];

// --- Faces -----------------------------------------------------------------
const SKINS = ["#f6d5b8", "#eec39a", "#e0ac83", "#c68c5a", "#a7703f", "#8a5530", "#6b3e22", "#4e2c17"];
const HAIRS = ["#16110d", "#2e1f15", "#4a3020", "#6e4a2a", "#b98a4a", "#d9b46a", "#8a3a1a", "#c9c2b8"];
const HAIR_STYLES = ["short", "buzz", "curly", "long", "bald", "mohawk", "side", "afro", "bun", "fade"];
const SKIN_BIAS = { waf: [4, 7], ar: [2, 5], pt: [1, 7], es: [1, 5], jp: [0, 2], kr: [0, 2], ir: [2, 4], tr: [2, 4] };
function makeFace(pool) {
  const [s0, s1] = SKIN_BIAS[pool] || [0, 4];
  const skin = SKINS[RI(s0, s1)];
  const darkHair = ["waf", "ar", "jp", "kr", "ir", "tr", "es", "pt", "it"].includes(pool);
  return {
    skin, style: pick(HAIR_STYLES),
    hair: darkHair ? HAIRS[RI(0, 2)] : HAIRS[RI(0, 7)],
    beard: R() < 0.3 ? (R() < 0.5 ? "stubble" : "full") : null,
    brow: R() < 0.5 ? 0 : 1, eyes: RI(0, 2),
  };
}


// --- Generation -----------------------------------------------------------
/** Overall from stats with the position's weights. */
export function ovrOf(pos, st) {
  if (pos === "GK") return Math.round((st.DIV + st.HAN + st.REF + st.POS) * 0.22 + st.KIC * 0.06 + st.SPD * 0.06);
  const w = OVR_W[pos];
  return Math.round(OUTFIELD.reduce((s, k) => s + st[k] * w[k], 0));
}
// Tags lift one stat above the position's usual shape.
const TAG_BOOST = { f: ["PAC", 9], s: ["PHY", 9], p: ["PAS", 6], d: ["DRI", 6], k: ["SHO", 6], w: ["DEF", 6] };
function makeStats(pos, target, tags = "") {
  if (pos === "GK") {
    const st = {}; for (const k of GK_STATS) st[k] = clamp(Math.round(target + gauss() * 3 + (k === "KIC" ? -6 : k === "SPD" ? -14 : 0)), 30, 98);
    if (tags.includes("p")) st.KIC = clamp(st.KIC + 10, 30, 95);
    for (let i = 0; i < 8; i++) { const d = target - ovrOf("GK", st); if (!d) break; for (const k of ["DIV", "HAN", "REF", "POS"]) st[k] = clamp(st[k] + Math.sign(d), 30, 99); }
    return st;
  }
  const sh = { ...SHAPE[pos] };
  for (const t of tags) if (TAG_BOOST[t]) sh[TAG_BOOST[t][0]] += TAG_BOOST[t][1];
  const st = {};
  for (const k of OUTFIELD) st[k] = clamp(Math.round(target + sh[k] + gauss() * 3.5), 22, 97);
  // Nudge the important stats until the weighted overall lands on target.
  const keys = OUTFIELD.filter(k => OVR_W[pos][k] >= 0.12);
  for (let i = 0; i < 40; i++) {
    const d = target - ovrOf(pos, st);
    if (!d) break;
    const k = keys[i % keys.length];
    st[k] = clamp(st[k] + Math.sign(d), 22, 99);
  }
  return st;
}
export const tierOf = (ovr) => (ovr >= 75 ? "gold" : ovr >= 65 ? "silver" : "bronze");

/** "Name/Short;POS;OVR;NAT;YY;tags" lines grouped under "@CLUB" headers. */
function parse(text, withClub) {
  const out = []; let club = null;
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (line[0] === "@") { club = line.slice(1); continue; }
    const f = line.split(";");
    const [name, short] = f[0].split("/");
    const row = { name, short: short || name, pos: f[1], ovr: +f[2], nation: f[3] };
    if (withClub) { row.club = club; row.born = f[4] ? (+f[4] < 30 ? 2000 : 1900) + +f[4] : null; row.tags = f[5] || ""; }
    else row.tags = f[4] || "";
    if (!ALT[row.pos] || !NATION_BY_ID[row.nation] || (withClub && !CLUB_BY_ID[club])) throw new Error(`Ultimate Squad roster: bad line "${line}"`);
    out.push(row);
  }
  return out;
}
const SEASON_YEAR = 2026;

const players = [];
for (const r of parse(REAL_PLAYERS, true)) {
  seed(r.name + "|" + r.club);
  const pool = POOL_OF[r.nation] || "en";
  const stats = makeStats(r.pos, r.ovr, r.tags);
  const ovr = r.pos === "GK" ? ovrOf("GK", stats) : ovrOf(r.pos, stats);
  players.push({
    id: players.length, name: r.name, short: r.short, nation: r.nation, club: r.club, league: CLUB_BY_ID[r.club].league,
    pos: r.pos, alt: ALT[r.pos], ovr, tier: tierOf(ovr), rare: R() < (ovr >= 83 ? 0.85 : ovr >= 78 ? 0.5 : 0.3), type: "base",
    stats, gk: r.pos === "GK", age: r.born ? SEASON_YEAR - r.born : null, foot: r.tags.includes("L") ? "L" : "R", tags: r.tags,
    wf: ovr >= 84 ? RI(3, 5) : RI(2, 4), sm: r.pos === "GK" ? 1 : r.tags.includes("d") ? RI(4, 5) : RI(2, 4),
    face: makeFace(pool),
  });
}
export const BASE_COUNT = players.length;

// In-form cards: 40 of the gold base cards, upgraded.
seed(4040);
const golds = players.filter(p => p.ovr >= 76).sort((a, b) => a.id - b.id);
for (let k = 0; k < 40; k++) {
  const b = golds.splice(Math.floor(R() * golds.length), 1)[0];
  const boost = RI(3, 5);
  const stats = {};
  for (const [key, v] of Object.entries(b.stats)) stats[key] = clamp(v + boost + RI(0, 2), 25, 99);
  players.push({ ...b, id: players.length, base: b.id, ovr: Math.min(96, ovrOf(b.pos, stats)), stats, type: "inform", rare: true, tier: "gold" });
}

// Legends: retired greats, at their best.
for (const r of parse(REAL_LEGENDS, false)) {
  seed("legend|" + r.name);
  const stats = makeStats(r.pos, r.ovr, r.tags);
  const pool = POOL_OF[r.nation] || "en";
  players.push({
    id: players.length, name: r.name, short: r.short, nation: r.nation, club: "LGD", league: "LGD", pos: r.pos, alt: ALT[r.pos],
    ovr: ovrOf(r.pos, stats), tier: "gold", rare: true, type: "legend", stats, gk: r.pos === "GK",
    age: null, foot: r.tags.includes("L") ? "L" : "R", tags: r.tags, wf: RI(3, 5), sm: r.pos === "GK" ? 1 : r.tags.includes("d") ? 5 : RI(3, 5),
    face: { ...makeFace(pool), hair: R() < 0.4 ? HAIRS[7] : HAIRS[RI(0, 3)] },
  });
}

// with a bigger boost. Appended after everything else so no existing id
// moves; drawn with their own seed so the base set never changes.
export const EVENT_THEMES = [
  { id: "winter", name: "Winter Stars", icon: "❄️", short: "WINTER", cap: 89, colors: ["#9fe8ff", "#2a6ad8", "#0b1f4a"] },
  { id: "night", name: "Golden Night", icon: "🌙", short: "GOLDEN NIGHT", colors: ["#ffe08a", "#1a1a24", "#000000"] },
  { id: "neon", name: "Neon Strikers", icon: "⚡", short: "NEON", colors: ["#ff4fd8", "#22e8ff", "#14062e"] },
  { id: "fire", name: "Fire Kings", icon: "🔥", short: "FIRE", colors: ["#ffb347", "#e8361c", "#3a0a04"] },
  // Added later: its cards are generated in their own block at the very end.
  { id: "thunder", name: "Thunderstruck", icon: "🌩️", short: "THUNDERSTRUCK", colors: ["#ffe14a", "#6a2cff", "#0a0620"], big: true },
  { id: "nova", name: "Supernova", icon: "💫", short: "SUPERNOVA", colors: ["#7af7ff", "#c03cff", "#120424"], big: true },
];
// The first four themes share the original generators; never change this
// list, or every later card id moves.
const CLASSIC_THEMES = EVENT_THEMES.slice(0, 4);
{
  const er = mulberry32(777001);
  const eRI = (a, b) => a + Math.floor(er() * (b - a + 1));
  for (const theme of CLASSIC_THEMES) {
    const pool = players.filter(p => p.type === "base" && p.ovr >= 77);
    const chosen = [];
    // A spread of positions: two keepers, then the rest.
    const want = ["GK", "GK", "CB", "CB", "CB", "LB", "RB", "CDM", "CM", "CM", "CAM", "CAM", "LM", "RM", "LW", "RW", "ST", "ST", "ST", "CB", "CM", "LW", "RW", "ST"];
    for (const pos of want) {
      const opts = pool.filter(p => p.pos === pos && !chosen.includes(p));
      const pickP = opts.length ? opts[Math.floor(er() * opts.length)] : pool.filter(p => !chosen.includes(p))[0];
      chosen.push(pickP);
    }
    chosen.forEach((b, k) => {
      const headliner = k % 6 === 5;
      const boost = headliner ? eRI(10, 12) : eRI(6, 9);
      const stats = {};
      for (const [key, v] of Object.entries(b.stats)) stats[key] = clamp(v + boost + eRI(-1, 2), 25, 99);
      // Winter Stars stay under 90: the boost goes into the stats, not the number.
      // The rating only rises by about half the stat boost (a bit more for
      // headliners), so the cards spread out between the mid-80s and 89.
      const ovr = theme.cap ? Math.min(theme.cap, b.ovr + Math.ceil(boost / 2) + (headliner ? 2 : 0)) : Math.min(98, ovrOf(b.pos, stats));
      players.push({ ...b, id: players.length, base: b.id, type: "event", variant: "star", theme: theme.id, headliner, rare: true, tier: "gold", stats, ovr });
    });
  }
}

// --- More event card types --------------------------------------------------
// Appended after everything above so no existing id ever moves.
//   rising — young players (22 or under) with a big upgrade
//   hero   — legends back for the event, in a club-less hero card, under 90
//   mini   — one card per mini event, only earned by finishing it
export const EVENT_VARIANTS = {
  star: { name: "Stars", short: "" },
  rising: { name: "Rising", short: "RISING" },
  hero: { name: "Heroes", short: "HERO" },
  mini: { name: "Mini Event", short: "MINI" },
  icon: { name: "Icons", short: "ICON" },
};
export const MINI_PER_EVENT = 7;
{
  const er = mulberry32(919191);
  const eRI = (a, b) => a + Math.floor(er() * (b - a + 1));
  const take = (pool, n, used) => {
    const out = [];
    while (out.length < n && pool.length) {
      const k = Math.floor(er() * pool.length);
      const p = pool.splice(k, 1)[0];
      if (!used.has(p.id)) { out.push(p); used.add(p.id); }
    }
    return out;
  };
  const upgrade = (b, lo, hi, cap) => {
    const boost = eRI(lo, hi), stats = {};
    for (const [key, v] of Object.entries(b.stats)) stats[key] = clamp(v + boost + eRI(-1, 2), 25, 99);
    return { stats, ovr: Math.min(cap, ovrOf(b.pos, stats)) };
  };
  for (const theme of CLASSIC_THEMES) {
    const used = new Set(players.filter(p => p.type === "event" && p.theme === theme.id).map(p => p.base));
    // Rising: 8 young players.
    const young = players.filter(p => p.type === "base" && p.age && p.age <= 22 && p.ovr >= 70).sort((a, b) => a.id - b.id);
    for (const b of take(young, 8, used)) {
      const u = upgrade(b, 8, 11, 88);
      players.push({ ...b, id: players.length, base: b.id, type: "event", variant: "rising", theme: theme.id, headliner: false, rare: true, tier: "gold", ...u });
    }
    // Heroes: 6 legends, toned down to 85–89.
    const legends = players.filter(p => p.type === "legend").sort((a, b) => a.id - b.id);
    for (const b of take(legends, 6, new Set())) {
      const target = eRI(85, 89);
      const d = target - b.ovr, stats = {};
      for (const [key, v] of Object.entries(b.stats)) stats[key] = clamp(v + d + 2, 25, 97);
      players.push({ ...b, id: players.length, base: b.id, type: "event", variant: "hero", theme: theme.id, headliner: false, rare: true, tier: "gold", stats, ovr: target });
    }
    // Mini event cards: one per mini event, solid upgrades of gold players.
    const golds = players.filter(p => p.type === "base" && p.ovr >= 76 && p.ovr <= 83).sort((a, b) => a.id - b.id);
    for (const b of take(golds, MINI_PER_EVENT, used)) {
      const u = upgrade(b, 5, 7, 88);
      players.push({ ...b, id: players.length, base: b.id, type: "event", variant: "mini", theme: theme.id, headliner: false, rare: true, tier: "gold", ...u });
    }
  }
}

// --- Thunderstruck ------------------------------------------------------------
// The big event: almost twice the cards of the others, and its own Icons —
// legends in a Thunderstruck card. Appended last so no existing id moves.
{
  const er = mulberry32(424242);
  const eRI = (a, b) => a + Math.floor(er() * (b - a + 1));
  const T = "thunder";
  const used = new Set();
  const take = (pool, n) => {
    const out = [];
    pool = [...pool];
    while (out.length < n && pool.length) {
      const p = pool.splice(Math.floor(er() * pool.length), 1)[0];
      if (!used.has(p.id)) { out.push(p); used.add(p.id); }
    }
    return out;
  };
  const boosted = (b, boost, cap, statCap = 99) => {
    const stats = {};
    for (const [key, v] of Object.entries(b.stats)) stats[key] = clamp(v + boost + eRI(-1, 2), 25, statCap);
    return { stats, ovr: Math.min(cap, ovrOf(b.pos, stats)) };
  };
  const add = (b, extra) => players.push({ ...b, id: players.length, base: b.id, type: "event", theme: T, headliner: false, rare: true, tier: "gold", ...extra });
  // Stars: 48 cards over every position, every fifth a headliner.
  const want = ["GK", "GK", "GK", "CB", "CB", "CB", "CB", "CB", "LB", "LB", "RB", "RB", "CDM", "CDM", "CDM", "CM", "CM", "CM", "CM", "CAM", "CAM", "CAM",
    "LM", "RM", "LW", "LW", "LW", "RW", "RW", "RW", "ST", "ST", "ST", "ST", "ST", "ST", "CB", "CM", "CAM", "ST",
    "LB", "RB", "CDM", "CM", "LW", "RW", "ST", "GK"];
  const pool = players.filter(p => p.type === "base" && p.ovr >= 78).sort((a, b) => a.id - b.id);
  want.forEach((pos, k) => {
    const opts = pool.filter(p => p.pos === pos && !used.has(p.id));
    const b = take(opts.length ? opts : pool, 1)[0];
    const headliner = k % 5 === 4;
    add(b, { variant: "star", headliner, ...boosted(b, headliner ? eRI(9, 11) : eRI(5, 8), headliner ? 95 : 92) });
  });
  // Rising: 14 young players.
  const young = players.filter(p => p.type === "base" && p.age && p.age <= 22 && p.ovr >= 70).sort((a, b) => a.id - b.id);
  for (const b of take(young, 14)) add(b, { variant: "rising", ...boosted(b, eRI(9, 12), 89) });
  // Mini event cards: one per mini event.
  const golds = players.filter(p => p.type === "base" && p.ovr >= 77 && p.ovr <= 84).sort((a, b) => a.id - b.id);
  for (const b of take(golds, MINI_PER_EVENT)) add(b, { variant: "mini", ...boosted(b, eRI(6, 8), 90) });
  // Thunderstruck Icons: 12 legends in a Thunderstruck card. They keep the
  // Legends club, so they link like any Icon: full chemistry in position and
  // double weight for their nation.
  const legends = players.filter(p => p.type === "legend").sort((a, b) => b.ovr - a.ovr);
  for (const b of take(legends.slice(0, 40), 12)) {
    const target = Math.min(95, Math.max(89, b.ovr + eRI(1, 3)));
    const d = target - b.ovr, stats = {};
    for (const [key, v] of Object.entries(b.stats)) stats[key] = clamp(v + d + eRI(0, 2), 25, 99);
    add(b, { variant: "icon", icon: true, stats, ovr: target });
  }
}

// --- Supernova -----------------------------------------------------------------
// The second big event, the same size as Thunderstruck: 48 stars, 14 rising,
// 7 mini-event cards and 12 Supernova Icons. Its own seed, appended last.
{
  const er = mulberry32(515151);
  const eRI = (a, b) => a + Math.floor(er() * (b - a + 1));
  const T = "nova";
  const used = new Set();
  const take = (pool, n) => {
    const out = [];
    pool = [...pool];
    while (out.length < n && pool.length) {
      const p = pool.splice(Math.floor(er() * pool.length), 1)[0];
      if (!used.has(p.id)) { out.push(p); used.add(p.id); }
    }
    return out;
  };
  const boosted = (b, boost, cap, statCap = 99) => {
    const stats = {};
    for (const [key, v] of Object.entries(b.stats)) stats[key] = clamp(v + boost + eRI(-1, 2), 25, statCap);
    return { stats, ovr: Math.min(cap, ovrOf(b.pos, stats)) };
  };
  const add = (b, extra) => players.push({ ...b, id: players.length, base: b.id, type: "event", theme: T, headliner: false, rare: true, tier: "gold", ...extra });
  const want = ["GK", "GK", "GK", "CB", "CB", "CB", "CB", "CB", "LB", "LB", "RB", "RB", "CDM", "CDM", "CDM", "CM", "CM", "CM", "CM", "CAM", "CAM", "CAM",
    "LM", "RM", "LW", "LW", "LW", "RW", "RW", "RW", "ST", "ST", "ST", "ST", "ST", "ST", "CB", "CM", "CAM", "ST",
    "LB", "RB", "CDM", "CM", "LW", "RW", "ST", "GK"];
  const pool = players.filter(p => p.type === "base" && p.ovr >= 78).sort((a, b) => a.id - b.id);
  want.forEach((pos, k) => {
    const opts = pool.filter(p => p.pos === pos && !used.has(p.id));
    const b = take(opts.length ? opts : pool, 1)[0];
    const headliner = k % 5 === 4;
    add(b, { variant: "star", headliner, ...boosted(b, headliner ? eRI(9, 11) : eRI(5, 8), headliner ? 95 : 92) });
  });
  const young = players.filter(p => p.type === "base" && p.age && p.age <= 22 && p.ovr >= 70).sort((a, b) => a.id - b.id);
  for (const b of take(young, 14)) add(b, { variant: "rising", ...boosted(b, eRI(9, 12), 89) });
  const golds = players.filter(p => p.type === "base" && p.ovr >= 77 && p.ovr <= 84).sort((a, b) => a.id - b.id);
  for (const b of take(golds, MINI_PER_EVENT)) add(b, { variant: "mini", ...boosted(b, eRI(6, 8), 90) });
  const legends = players.filter(p => p.type === "legend").sort((a, b) => b.ovr - a.ovr);
  for (const b of take(legends.slice(0, 40), 12)) {
    const target = Math.min(95, Math.max(89, b.ovr + eRI(1, 3)));
    const d = target - b.ovr, stats = {};
    for (const [key, v] of Object.entries(b.stats)) stats[key] = clamp(v + d + eRI(0, 2), 25, 99);
    add(b, { variant: "icon", icon: true, stats, ovr: target });
  }
}

// --- Extra positions ------------------------------------------------------------
// On top of each position's usual alternatives, some players can cover more,
// depending on their stats: quick centre-backs at full-back, fast strikers
// on the wing, creative wingers in the hole, playmaking wide men in midfield.
// Worked out from the final stats, so no random draw and no id changes.
for (const p of players) {
  const alt = [...(ALT[p.pos] || [])], st = p.stats, add = (...xs) => { for (const x of xs) if (x !== p.pos && !alt.includes(x)) alt.push(x); };
  if (!p.gk && st.PAC != null) {
    if (p.pos === "CB" && st.PAC >= 72) add(p.foot === "L" ? "LB" : "RB");
    if (p.pos === "ST" && st.PAC >= 82 && st.DRI >= 80) add("LW", "RW");
    if ((p.pos === "LW" || p.pos === "RW") && st.PAS >= 78 && st.DRI >= 82) add("CAM");
    if (p.pos === "CAM" && st.PAC >= 80 && st.DRI >= 84) add("LW", "RW");
    if ((p.pos === "LM" || p.pos === "RM") && st.PAS >= 78) add("CM");
    if (p.pos === "CM" && st.DEF >= 75 && st.PHY >= 75) add("CB");
  }
  p.alt = alt;
}

// PlayStyles and PlayStyles+ for every card, from its final stats.
for (const p of players) Object.assign(p, playstylesFor(p));

export const PLAYERS = players;
export const PLAYER_COUNT = players.length;

// --- Formations ------------------------------------------------------------
// Slot coordinates are fractions of the pitch (x across, y down from the
// opponent's goal), drawn in the squad screen.
export const FORMATIONS = {
  "4-3-3": [["GK", 0.5, 0.9], ["LB", 0.12, 0.7], ["CB", 0.36, 0.74], ["CB", 0.64, 0.74], ["RB", 0.88, 0.7], ["CM", 0.24, 0.48], ["CDM", 0.5, 0.56], ["CM", 0.76, 0.48], ["LW", 0.16, 0.2], ["ST", 0.5, 0.14], ["RW", 0.84, 0.2]],
  "4-4-2": [["GK", 0.5, 0.9], ["LB", 0.12, 0.7], ["CB", 0.36, 0.74], ["CB", 0.64, 0.74], ["RB", 0.88, 0.7], ["LM", 0.12, 0.42], ["CM", 0.37, 0.48], ["CM", 0.63, 0.48], ["RM", 0.88, 0.42], ["ST", 0.36, 0.15], ["ST", 0.64, 0.15]],
  "4-2-3-1": [["GK", 0.5, 0.9], ["LB", 0.12, 0.7], ["CB", 0.36, 0.74], ["CB", 0.64, 0.74], ["RB", 0.88, 0.7], ["CDM", 0.36, 0.53], ["CDM", 0.64, 0.53], ["LM", 0.14, 0.33], ["CAM", 0.5, 0.33], ["RM", 0.86, 0.33], ["ST", 0.5, 0.13]],
  "3-5-2": [["GK", 0.5, 0.9], ["CB", 0.25, 0.73], ["CB", 0.5, 0.76], ["CB", 0.75, 0.73], ["LM", 0.1, 0.45], ["CDM", 0.36, 0.55], ["CDM", 0.64, 0.55], ["RM", 0.9, 0.45], ["CAM", 0.5, 0.34], ["ST", 0.36, 0.15], ["ST", 0.64, 0.15]],
  "4-1-2-1-2": [["GK", 0.5, 0.9], ["LB", 0.12, 0.7], ["CB", 0.36, 0.74], ["CB", 0.64, 0.74], ["RB", 0.88, 0.7], ["CDM", 0.5, 0.58], ["CM", 0.27, 0.45], ["CM", 0.73, 0.45], ["CAM", 0.5, 0.33], ["ST", 0.36, 0.15], ["ST", 0.64, 0.15]],
};

// --- Squad maths -----------------------------------------------------------
/** Can this player play this slot? Full fit, or alt position. */
export const fits = (p, slotPos) => p && (p.pos === slotPos || p.alt.includes(slotPos));

/**
 * Chemistry per slot (0–3), like the modern card games: links come from
 * club (2/4/7 players), nation (2/5/8) and league (3/5/8) among players in
 * position. Icons (legends, Heroes, Thunderstruck Icons) always have full
 * chemistry in position and count double for their nation.
 */
/** Icons: legends and every legend in an event card (Heroes, Thunderstruck Icons). */
export const isIcon = (p) => !!p && (p.type === "legend" || p.club === "LGD");

export function chemistry(formation, xi) {
  const slots = FORMATIONS[formation];
  const inPos = xi.map((p, i) => (p && fits(p, slots[i][0]) ? p : null));
  const count = (key) => { const m = {}; for (const p of inPos) if (p && !isIcon(p)) m[p[key]] = (m[p[key]] || 0) + 1; return m; };
  const clubs = count("club"), nations = {}, leagues = count("league");
  for (const p of inPos) if (p) nations[p.nation] = (nations[p.nation] || 0) + (isIcon(p) ? 2 : 1);
  const step = (n, a, b, c) => (n >= c ? 3 : n >= b ? 2 : n >= a ? 1 : 0);
  const per = inPos.map(p => {
    if (!p) return 0;
    if (isIcon(p)) return 3;
    return Math.min(3, step(clubs[p.club] || 0, 2, 4, 7) + step(nations[p.nation] || 0, 2, 5, 8) + step(leagues[p.league] || 0, 3, 5, 8));
  });
  return { per, total: per.reduce((a, b) => a + b, 0) };
}

/** Team rating the way card games do it: the average plus a bonus for stars above it. */
export function teamRating(xi) {
  const rs = xi.filter(Boolean).map(p => p.ovr);
  if (!rs.length) return 0;
  while (rs.length < 11) rs.push(0);
  const sum = rs.reduce((a, b) => a + b, 0), avg = sum / 11;
  const corr = rs.reduce((s, r) => s + Math.max(0, r - avg), 0);
  return Math.floor((sum + corr) / 11);
}

/** Quick-sell value in coins. */
export function sellValue(p) {
  const base = p.ovr < 65 ? 10 + (p.ovr - 50) * 3 : p.ovr < 75 ? 80 + (p.ovr - 65) * 15 : 300 + Math.round(Math.pow(p.ovr - 74, 2.2) * 9);
  return Math.round(base * (p.rare ? 1.4 : 1) * (p.type === "inform" ? 2.5 : p.type === "legend" ? 4 : 1) / 10) * 10;
}
