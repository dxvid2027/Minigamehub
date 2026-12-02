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
import { EVENT_THEMES, PLAYERS } from "./utData.js";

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
