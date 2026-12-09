// ==========================================================================
// Ultimate Squad — events (14 days; Thunderstruck 21).
//
// Events run back to back, 14 days each, from a fixed start date, cycling
// through the themes in utData.js (Winter Stars, Golden Night, Neon
// Strikers, Fire Kings). Every event has:
//   • its own 24 rare special cards, only in event packs and the pass,
//   • a pass of 30 levels with a free and an Elite track (bought with coins),
//     levelled by event XP from matches, goals, packs and objectives,
//   • event challenges that pay XP and event packs.
// When an event ends, its pass and challenges reset; cards you got stay.
// ==========================================================================
import { EVENT_THEMES, PLAYERS, MINI_PER_EVENT } from "./utData.js";

export const EVENT_DAYS = 14;
const EPOCH = Date.UTC(2026, 11, 2);        // first event starts 2 Dec 2026
const DAY = 86400000;
export const LEVELS = 30;
export const XP_PER_LEVEL = 300;
export const ELITE_PRICE = 40000;

/**
 * The order events run in. Winter Stars opened on 2 Dec and keeps index 0;
 * Thunderstruck, the big one (21 days, 40-level pass, three cups), was
 * brought forward to start on 4 Dec. After the opening run the rotation
 * repeats for good.
 */
const OPENING = [
  { theme: "winter", days: 2 },
  { theme: "thunder", days: 5 },
  // Supernova, as big as Thunderstruck, took over on 9 Dec.
  { theme: "nova", days: 21 },
];
export const SCHEDULE = [
  { theme: "night", days: 14 },
  { theme: "neon", days: 14 },
  { theme: "fire", days: 14 },
  { theme: "winter", days: 14 },
  { theme: "thunder", days: 21 },
  { theme: "nova", days: 21 },
];
const CYCLE = SCHEDULE.reduce((n, e) => n + e.days, 0);
const OPEN_DAYS = OPENING.reduce((n, e) => n + e.days, 0);
/** The n-th event ever (0 = Winter Stars), with its first day counted from EPOCH. */
function slot(n) {
  if (n < OPENING.length) return { ...OPENING[n], from: OPENING.slice(0, n).reduce((a, e) => a + e.days, 0) };
  const m = n - OPENING.length, k = m % SCHEDULE.length, cycle = Math.floor(m / SCHEDULE.length);
  return { ...SCHEDULE[k], from: OPEN_DAYS + cycle * CYCLE + SCHEDULE.slice(0, k).reduce((a, e) => a + e.days, 0) };
}

/** What each event offers: pass length, login calendar, cups. */
export function eventConfig(themeId, days = EVENT_DAYS) {
  const big = !!EVENT_THEMES.find(t => t.id === themeId)?.big;
  const levels = big ? 40 : LEVELS;
  return { days, levels, pass: passFor(levels, big), calendar: calendarFor(days, big), cups: EVENT_CUPS[themeId] || ["main"], elite: big ? 50000 : ELITE_PRICE, big };
}

/** The event running now, plus the one after it. */
export function currentEvent(now = Date.now()) {
  const days = Math.max(0, Math.floor((now - EPOCH) / DAY));
  let index = 0;
  if (days >= OPEN_DAYS) index = OPENING.length + Math.floor((days - OPEN_DAYS) / CYCLE) * SCHEDULE.length;
  while (slot(index + 1).from <= days) index++;
  const cur = slot(index), nx = slot(index + 1);
  const start = EPOCH + cur.from * DAY, end = EPOCH + nx.from * DAY;
  const theme = EVENT_THEMES.find(t => t.id === cur.theme);
  const next = { theme: EVENT_THEMES.find(t => t.id === nx.theme), days: nx.days, start: end };
  return { index, theme, start, end, left: Math.max(0, end - now), next, ...eventConfig(theme.id, cur.days) };
}

export function timeLeft(ms) {
  const d = Math.floor(ms / DAY), h = Math.floor((ms % DAY) / 3600000), m = Math.floor((ms % 3600000) / 60000);
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`;
}

export const eventCards = (themeId) => PLAYERS.filter(p => p.type === "event" && p.theme === themeId);
/** Cards that can drop from packs and be bought: everything but mini-event rewards. */
export const packableEventCards = (themeId) => eventCards(themeId).filter(p => p.variant !== "mini");
export const miniCards = (themeId) => eventCards(themeId).filter(p => p.variant === "mini");
/**
 * Big events keep their 20 best cards out of the shop: those only come from
 * packs, the pass, the calendar and the cups.
 */
export const SHOP_LOCKED = 20;
export function shopEventCards(themeId) {
  const cards = [...packableEventCards(themeId)].sort((a, b) => b.ovr - a.ovr || a.id - b.id);
  if (!EVENT_THEMES.find(t => t.id === themeId)?.big) return { cards, locked: [] };
  // Cards rated the same as the 20th best are locked too, so nothing in the
  // shop is ever as good as a locked card.
  const floor = cards[Math.min(SHOP_LOCKED, cards.length) - 1]?.ovr ?? 0;
  return { cards: cards.filter(p => p.ovr < floor), locked: cards.filter(p => p.ovr >= floor) };
}

// XP for what you do during the event.
export const XP = { match: 120, win: 100, draw: 40, goal: 25, pack: 30, daily: 150, sbc: 120 };

/**
 * The pass. Each level has a free reward and an Elite reward. A reward is
 * a pack id, "coins:N", or "pick:N" / "head" — choose one event card of
 * N random ones (head = a headliner, the biggest upgrades).
 */
export function passFor(levels = LEVELS, big = false) {
  return Array.from({ length: levels }, (_, i) => {
    const lv = i + 1;
    let free, elite;
    if (lv === levels) free = big ? "icon" : "head";
    else if (lv % 10 === 0) free = big ? "head" : "pick:3";
    else if (big && lv === 15) free = "pick:3";
    else if (lv % 5 === 0) free = "event";
    else if (lv % 3 === 0) free = lv > levels / 2 ? "premium" : "gold";
    else free = `coins:${400 + lv * 60}`;
    if (lv === levels) elite = big ? "icon" : "head";
    else if (big && lv === 20) elite = "icon";
    else if (lv % 10 === 5 && lv > 10) elite = "head";
    else if (lv % 5 === 0) elite = "pick:3";
    else if (lv % 4 === 0) elite = "eventplus";
    else if (lv % 3 === 0) elite = lv > levels * 0.6 ? "jumbo" : "raregold";
    else if (lv % 2 === 0) elite = "event";
    else elite = lv > levels / 2 ? "raregold" : "premium";
    return { lv, free, elite };
  });
}
export const PASS = passFor(LEVELS);

/** Event challenges: counters from this event only. */
export const CHALLENGES = [
  { id: "play10", text: "Play 10 matches", goal: 10, key: "played", xp: 500, reward: "event" },
  { id: "win6", text: "Win 6 matches", goal: 6, key: "won", xp: 700, reward: "event" },
  { id: "goals20", text: "Score 20 goals", goal: 20, key: "goals", xp: 600, reward: "raregold" },
  { id: "clean3", text: "Keep 3 clean sheets", goal: 3, key: "clean", xp: 500, reward: "event" },
  { id: "open10", text: "Open 10 packs", goal: 10, key: "opened", xp: 400, reward: "premium" },
  { id: "daily5", text: "Complete 5 daily objectives", goal: 5, key: "daily", xp: 600, reward: "event" },
  { id: "field3", text: "Win with 3 event cards in your XI", goal: 1, key: "evWin", xp: 800, reward: "eventplus" },
  { id: "bigwin", text: "Win a match by 3 goals or more", goal: 1, key: "bigWin", xp: 500, reward: "event" },
];

// --- Event currency, shop, calendar, cup and challenges ----------------------
/** Each event has its own currency, earned by playing and spent in its shop. */
export const TOKENS = {
  winter: { name: "Snowflakes", icon: "❄️" }, night: { name: "Moon Coins", icon: "🌙" },
  neon: { name: "Volts", icon: "⚡" }, fire: { name: "Embers", icon: "🔥" },
  thunder: { name: "Bolts", icon: "🌩️" },
  nova: { name: "Stardust", icon: "✨" },
};
export const TOKEN_GAIN = { match: 10, win: 15, goal: 3, challenge: 50, login: 40, cupRound: 80, cupWin: 400, sbc: 60, level: 20 };
export const SHOP_PRICE = { card: 450, head: 1400, rising: 600, hero: 1100, icon: 2600, event: 180, eventplus: 420, raregold: 120, coins: 60 };

/** One tile per day of the event; you claim the next tile once per calendar day. */
export const CALENDAR = [
  "tokens:60", "gold", "tokens:80", "premium", "tokens:100", "raregold", "eventplus",
  "tokens:120", "premium", "tokens:140", "raregold", "event", "tokens:200", "head",
];
const BIG_CALENDAR = [
  "tokens:80", "gold", "tokens:100", "premium", "event", "tokens:120", "eventplus",
  "tokens:140", "raregold", "tokens:160", "event", "premium", "tokens:180", "head",
  "tokens:200", "raregold", "eventplus", "tokens:220", "jumbo", "tokens:300", "icon",
];
export function calendarFor(days, big = false) {
  if (big) return BIG_CALENDAR.slice(0, days);
  return Array.from({ length: days }, (_, i) => CALENDAR[i % CALENDAR.length]);
}

/** Event Cup: four rounds against themed sides that get stronger. */
// boost: opponent rating above yours · events: event cards they field ·
// diff: the AI level on the pitch · bonus: extra to every bot stat ·
// pens: your chance in a shoot-out · sim: handicap when simulated.
export const CUP_ROUNDS = [
  { name: "Round of 16", boost: 0, events: 0, diff: "Pro", label: "Pro", bonus: 0, pens: 0.5, sim: 0 },
  { name: "Quarter-final", boost: 3, events: 2, diff: "Pro", label: "Pro+", bonus: 2, pens: 0.5, sim: 1.5 },
  { name: "Semi-final", boost: 6, events: 4, diff: "World Class", label: "World Class", bonus: 3, pens: 0.42, sim: 3.5 },
  { name: "Final", boost: 9, events: 8, heads: 2, diff: "Legendary", label: "Legendary", bonus: 5, pens: 0.33, sim: 6 },
];

/**
 * The cups an event can run. Every event has the classic one ("main");
 * Thunderstruck runs three at once, each with its own bracket and prize.
 * needs: another cup you must lift first. prize: what the title pays.
 */
export const CUPS = {
  main: { name: "Cup", icon: "🏆", rounds: CUP_ROUNDS, prize: "eventplus", text: "Four knockout rounds — the later ones field event cards." },
  bolt: {
    name: "Lightning Knockout", icon: "⚡", prize: "event", text: "Three quick rounds. A fast way to Bolts.",
    rounds: [
      { name: "Quarter-final", boost: 1, events: 1, diff: "Pro", label: "Pro", bonus: 1, pens: 0.5, sim: 0.5 },
      { name: "Semi-final", boost: 3, events: 3, diff: "Pro", label: "Pro+", bonus: 2, pens: 0.5, sim: 1.5 },
      { name: "Final", boost: 5, events: 5, heads: 1, diff: "World Class", label: "World Class", bonus: 3, pens: 0.45, sim: 3 },
    ],
  },
  thunder: { name: "Thunder Cup", icon: "🏆", rounds: CUP_ROUNDS, prize: "eventplus", text: "The main cup: four rounds, a Legendary final." },
  storm: {
    name: "Storm Cup", icon: "🌪️", prize: "icon", needs: "thunder", text: "Five rounds against Icon-led sides. Win it for a Thunderstruck Icon.",
    rounds: [
      { name: "Round of 32", boost: 2, events: 2, diff: "Pro", label: "Pro+", bonus: 2, pens: 0.5, sim: 1 },
      { name: "Round of 16", boost: 4, events: 4, diff: "World Class", label: "World Class", bonus: 3, pens: 0.45, sim: 2.5 },
      { name: "Quarter-final", boost: 6, events: 6, icons: 1, diff: "World Class", label: "World Class+", bonus: 4, pens: 0.42, sim: 4 },
      { name: "Semi-final", boost: 8, events: 8, icons: 2, heads: 1, diff: "Legendary", label: "Legendary", bonus: 5, pens: 0.38, sim: 5.5 },
      { name: "Final", boost: 10, events: 10, icons: 3, heads: 3, diff: "Legendary", label: "Legendary+", bonus: 7, pens: 0.3, sim: 7 },
    ],
  },
};
/** Supernova's three cups. None of them pays an Icon: Icons come from the pass, the calendar and packs. */
CUPS.nova = { name: "Nova Cup", icon: "🏆", rounds: CUP_ROUNDS, prize: "eventplus", text: "The main cup: four rounds, a Legendary final." };
CUPS.comet = { ...CUPS.bolt, name: "Comet Knockout", icon: "☄️", text: "Three quick rounds. A fast way to Stardust." };
CUPS.galaxy = { ...CUPS.storm, name: "Galaxy Cup", icon: "🌌", prize: "head", needs: "nova", text: "Five rounds against Icon-led sides. Win it for a headliner pick." };
/** Which cups each event runs (everything else: just the classic one). */
const EVENT_CUPS = { thunder: ["thunder", "storm", "bolt"], nova: ["nova", "galaxy", "comet"] };
export const CUP_TEAMS = {
  winter: ["Frost Giants", "Polar Lions", "Glacier Town", "Aurora Athletic"],
  night: ["Midnight Rovers", "Lunar FC", "Eclipse United", "Golden Owls"],
  neon: ["Pulse City", "Laser Lynx", "Voltage FC", "Synthwave United"],
  fire: ["Inferno Albion", "Magma Rangers", "Phoenix FC", "Blaze Kings"],
  nova: ["Nebula Rovers", "Pulsar City", "Quasar United", "Orbit FC", "Meteor Athletic", "Andromeda XI", "Eclipse Wanderers", "Cosmos Kings"],
  thunder: ["Static Rovers", "Thunder Bay", "Tempest City", "Storm Kings", "Cyclone FC", "Lightning XI", "Voltaic United", "Zeus Athletic"],
};
/** The sides you meet in a cup, round by round. */
export const cupTeam = (themeId, cupId, round) => {
  const names = CUP_TEAMS[themeId] || CUP_TEAMS.winter;
  const off = { main: 0, thunder: 0, bolt: 2, storm: 3, nova: 0, comet: 2, galaxy: 3 }[cupId] || 0;
  return names[(round + off) % names.length];
};

/** Squad-building challenges that only exist during the event. */
export const EVENT_SBCS = [
  { id: "evx", name: "Event Exchange", text: "5 rare gold players rated 80+", n: 5, test: (p) => p.type === "base" && p.rare && p.ovr >= 80, reward: "eventplus", repeat: 3 },
  { id: "evtrade", name: "Token Trade", text: "8 gold players", n: 8, test: (p) => p.type === "base" && p.tier === "gold", reward: "tokens:250", repeat: 5 },
  { id: "evhead", name: "Headliner Trial", text: "11 players, average 85+, including an event card", n: 11, minAvg: 85, needEvent: true, reward: "head", repeat: 1 },
];

// --- Mini events ---------------------------------------------------------------
// The 14 days are cut into seven 2-day mini events. Each has three tasks;
// the last one pays its own mini-event card, the only way to get it.
export const MINI_DAYS = 2;
export const MINI_EVENTS = [
  { id: "goalrush", name: "Goal Rush", icon: "⚽", text: "Goals pay double event currency.", boost: { goal: 2 },
    tasks: [{ text: "Score 6 goals", key: "goals", goal: 6, reward: "tokens:120" }, { text: "Win 3 matches", key: "won", goal: 3, reward: "gold" }, { text: "Score 15 goals", key: "goals", goal: 15, reward: "mini" }] },
  { id: "wall", name: "The Wall", icon: "🧱", text: "Clean sheets fill the pack meter +15.", boost: { clean: 15 },
    tasks: [{ text: "Keep 1 clean sheet", key: "clean", goal: 1, reward: "tokens:120" }, { text: "Win 2 matches", key: "won", goal: 2, reward: "premium" }, { text: "Keep 3 clean sheets", key: "clean", goal: 3, reward: "mini" }] },
  { id: "derby", name: "Derby Days", icon: "🔥", text: "Wins pay +50% coins.", boost: { winCoins: 1.5 },
    tasks: [{ text: "Play 3 matches", key: "played", goal: 3, reward: "tokens:100" }, { text: "Win 4 matches", key: "won", goal: 4, reward: "raregold" }, { text: "Win by 3+ goals", key: "bigWin", goal: 1, reward: "mini" }] },
  { id: "cupfever", name: "Cup Fever", icon: "🏆", text: "Cup rounds pay double event currency.", boost: { cup: 2 },
    tasks: [{ text: "Win 1 cup round", key: "cupWin", goal: 1, reward: "tokens:150" }, { text: "Win 3 cup rounds", key: "cupWin", goal: 3, reward: "eventplus" }, { text: "Reach the cup final", key: "cupFinal", goal: 1, reward: "mini" }] },
  { id: "packfrenzy", name: "Pack Frenzy", icon: "🎁", text: "Every match fills the pack meter +10.", boost: { meter: 10 },
    tasks: [{ text: "Open 3 packs", key: "opened", goal: 3, reward: "tokens:100" }, { text: "Play 5 matches", key: "played", goal: 5, reward: "gold" }, { text: "Open 8 packs", key: "opened", goal: 8, reward: "mini" }] },
  { id: "eventstars", name: "Star Power", icon: "🌟", text: "Event cards in your XI earn +20% event XP each.", boost: { evXp: 0.2 },
    tasks: [{ text: "Play with 2 event cards", key: "ev2", goal: 1, reward: "tokens:150" }, { text: "Win with 3 event cards", key: "evWin", goal: 1, reward: "event" }, { text: "Win 3 with 3 event cards", key: "evWin", goal: 3, reward: "mini" }] },
  { id: "finale", name: "Grand Finale", icon: "🎆", text: "Everything pays +50% event XP.", boost: { allXp: 0.5 },
    tasks: [{ text: "Play 4 matches", key: "played", goal: 4, reward: "tokens:200" }, { text: "Win 4 matches", key: "won", goal: 4, reward: "eventplus" }, { text: "Win the event cup", key: "cupTitle", goal: 1, reward: "mini" }] },
];
void MINI_PER_EVENT;

/** The mini event running now (index 0–6 within the 14-day event). */
export function currentMini(now = Date.now()) {
  const ev = currentEvent(now);
  const span = miniDays(ev);
  const k = Math.min(MINI_EVENTS.length - 1, Math.floor((now - ev.start) / (span * DAY)));
  const end = k === MINI_EVENTS.length - 1 ? ev.end : ev.start + (k + 1) * span * DAY;
  return { k, def: MINI_EVENTS[k], left: Math.max(0, end - now), key: `${ev.index}:${k}`, span };
}
/** Days per mini event: 2 in a 14-day event, 3 in Thunderstruck. */
export const miniDays = (ev) => Math.max(MINI_DAYS, Math.floor(ev.days / MINI_EVENTS.length));
