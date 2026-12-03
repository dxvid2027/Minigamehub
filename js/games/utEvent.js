// ==========================================================================
// Ultimate Squad — 14-day events.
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

/** The event running now. */
export function currentEvent(now = Date.now()) {
  const days = Math.max(0, Math.floor((now - EPOCH) / DAY));
  const index = Math.floor(days / EVENT_DAYS);
  const theme = EVENT_THEMES[index % EVENT_THEMES.length];
  const start = EPOCH + index * EVENT_DAYS * DAY, end = start + EVENT_DAYS * DAY;
  return { index, theme, start, end, left: Math.max(0, end - now) };
}

export function timeLeft(ms) {
  const d = Math.floor(ms / DAY), h = Math.floor((ms % DAY) / 3600000), m = Math.floor((ms % 3600000) / 60000);
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`;
}

export const eventCards = (themeId) => PLAYERS.filter(p => p.type === "event" && p.theme === themeId);
/** Cards that can drop from packs and be bought: everything but mini-event rewards. */
export const packableEventCards = (themeId) => eventCards(themeId).filter(p => p.variant !== "mini");
export const miniCards = (themeId) => eventCards(themeId).filter(p => p.variant === "mini");

// XP for what you do during the event.
export const XP = { match: 120, win: 100, draw: 40, goal: 25, pack: 30, daily: 150, sbc: 120 };

/**
 * The pass. Each level has a free reward and an Elite reward. A reward is
 * a pack id, "coins:N", or "pick:N" / "head" — choose one event card of
 * N random ones (head = a headliner, the biggest upgrades).
 */
export const PASS = Array.from({ length: LEVELS }, (_, i) => {
  const lv = i + 1;
  let free, elite;
  if (lv === 30) free = "head";
  else if (lv === 10 || lv === 20) free = "pick:3";
  else if (lv % 5 === 0) free = "event";
  else if (lv % 3 === 0) free = lv > 15 ? "premium" : "gold";
  else free = `coins:${400 + lv * 60}`;
  if (lv === 30) elite = "head";
  else if (lv === 15 || lv === 25) elite = "head";
  else if (lv % 5 === 0) elite = "pick:3";
  else if (lv % 4 === 0) elite = "eventplus";
  else if (lv % 3 === 0) elite = lv > 18 ? "jumbo" : "raregold";
  else if (lv % 2 === 0) elite = "event";
  else elite = lv > 15 ? "raregold" : "premium";
  return { lv, free, elite };
});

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
};
export const TOKEN_GAIN = { match: 10, win: 15, goal: 3, challenge: 50, login: 40, cupRound: 80, cupWin: 400, sbc: 60, level: 20 };
export const SHOP_PRICE = { card: 450, head: 1400, rising: 600, hero: 1100, event: 180, eventplus: 420, raregold: 120, coins: 60 };

/** One tile per day of the event; you claim the next tile once per calendar day. */
export const CALENDAR = [
  "tokens:60", "gold", "tokens:80", "premium", "tokens:100", "raregold", "eventplus",
  "tokens:120", "premium", "tokens:140", "raregold", "event", "tokens:200", "head",
];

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
export const CUP_TEAMS = {
  winter: ["Frost Giants", "Polar Lions", "Glacier Town", "Aurora Athletic"],
  night: ["Midnight Rovers", "Lunar FC", "Eclipse United", "Golden Owls"],
  neon: ["Pulse City", "Laser Lynx", "Voltage FC", "Synthwave United"],
  fire: ["Inferno Albion", "Magma Rangers", "Phoenix FC", "Blaze Kings"],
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
  const k = Math.min(MINI_EVENTS.length - 1, Math.floor((now - ev.start) / (MINI_DAYS * DAY)));
  const end = ev.start + (k + 1) * MINI_DAYS * DAY;
  return { k, def: MINI_EVENTS[k], left: Math.max(0, end - now), key: `${ev.index}:${k}` };
}
