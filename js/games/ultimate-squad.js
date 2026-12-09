// ==========================================================================
// Ultimate Squad — build a club from packs, play the divisions.
//
// You start with a starter pack and an empty club. Every match — played on
// the pitch with the Golden Goal engine, or simulated — pays coins and a
// share of a pack meter (a full meter pays a pack). Packs hold cards from a
// database of over 1,300 real players from the 2025/26 season and retired
// legends (utRoster.js): bronze, silver, gold, rare, in-form, legend and
// event cards, each with a position, six stats, a nation, a league and a club.
//
// The squad is yours to build: five formations, chemistry from shared
// clubs, nations and leagues, and a team rating. The players you pick play
// the match with their own stats. Objectives — daily tasks, milestones and
// squad-building challenges that trade cards for packs — are where the
// better packs come from.
//
// Files: utData.js (players, clubs, formations, squad maths), utCards.js
// (card and pack rendering); the match is goldenGoalMatch.js.
// ==========================================================================
import { GameBase } from "./gameBase.js";
import { audioManager } from "../systems/audioManager.js";
import { saveManager } from "../systems/saveManager.js";
import { el, formatNumber, todayKey, seededRng } from "../core/utils.js";
import { openModal, closeModal, confirmModal } from "../ui/modal.js";
import { Match, StadiumBackdrop } from "./goldenGoalMatch.js";
import { simulateMatch } from "./goldenGoalCup.js";
import { pickKits, badgeURL } from "./goldenGoalData.js";
import {
  PLAYERS, PLAYER_COUNT, CLUBS, CLUB_BY_ID, NATION_BY_ID, LEAGUE_BY_ID, FORMATIONS, POS_GROUP,
  fits, chemistry, teamRating, sellValue, EVENT_VARIANTS, isIcon,
} from "./utData.js";
import { cardEl, packEl } from "./utCards.js";
import { migrateSave } from "./utMigrate.js";
import { PLAYSTYLES, playstyleLift } from "./utPlaystyles.js";
import { online, rivalRank } from "./utOnline.js";
import { LiveSession, RemoteInput, SnapBuffer, readControls } from "./utLive.js";
import { currentEvent, timeLeft, eventCards, packableEventCards, miniCards, MINI_EVENTS, currentMini, XP, XP_PER_LEVEL, CHALLENGES, TOKENS, TOKEN_GAIN, SHOP_PRICE, CUPS, cupTeam, EVENT_SBCS, shopEventCards, SHOP_LOCKED } from "./utEvent.js";

// --- Packs -----------------------------------------------------------------
// Each slot is a rating range; within it, higher ratings are rarer.
const S = (lo, hi, extra = {}) => ({ lo, hi, ...extra });
export const PACKS = {
  bronze:   { name: "Bronze Pack", style: "bronze", price: 1200, count: 5, slots: [S(50, 64), S(50, 64), S(50, 64), S(50, 64), S(55, 70)] },
  silver:   { name: "Silver Pack", style: "silver", price: 4500, count: 6, slots: [S(65, 74), S(65, 74), S(65, 74), S(65, 74), S(65, 74), S(65, 74, { rare: true })] },
  gold:     { name: "Gold Pack", style: "gold", price: 12000, count: 6, ev: 0.004, slots: [S(75, 86), S(75, 86), S(75, 86), S(75, 86), S(75, 86), S(75, 88, { rare: true, special: 0.02 })] },
  premium:  { name: "Premium Gold", style: "premium", price: 25000, count: 9, ev: 0.004, slots: [...Array(6)].map(() => S(75, 86)).concat([...Array(3)].map(() => S(75, 90, { rare: true, special: 0.025 }))) },
  raregold: { name: "Rare Gold", style: "rare", price: 40000, count: 6, ev: 0.006, slots: [...Array(6)].map(() => S(75, 91, { rare: true, special: 0.03 })), note: "All rare" },
  jumbo:    { name: "Jumbo Rare", style: "jumbo", price: 85000, count: 12, ev: 0.006, slots: [S(82, 91, { rare: true })].concat([...Array(11)].map(() => S(75, 91, { rare: true, special: 0.03 }))), note: "One 82+ guaranteed" },
  ultimate: { name: "Ultimate Pack", style: "ultimate", price: 0, count: 24, ev: 0.006, slots: [S(84, 91, { rare: true }), S(84, 91, { rare: true }), S(80, 96, { special: 0.5, kind: "inform" })].concat([...Array(21)].map(() => S(75, 91, { rare: true, special: 0.04 }))), note: "Two 84+ guaranteed" },
  inform:   { name: "In-Form Pack", style: "inform", price: 0, count: 5, slots: [S(0, 99, { kind: "inform" })].concat([...Array(4)].map(() => S(78, 91, { rare: true }))), note: "One in-form guaranteed" },
  event:    { name: "Event Pack", style: "event", price: 35000, count: 6, slots: [S(0, 99, { kind: "event", chance: 0.3 })].concat([...Array(5)].map(() => S(76, 91, { rare: true }))), note: "30% event card" },
  eventplus: { name: "Event Pack+", style: "event", price: 0, count: 6, slots: [S(0, 99, { kind: "event" })].concat([...Array(5)].map(() => S(78, 91, { rare: true }))), note: "Event card guaranteed" },
  legend:   { name: "Legend Pack", style: "legend", price: 0, count: 5, slots: [S(0, 99, { kind: "legend" })].concat([...Array(4)].map(() => S(80, 91, { rare: true }))), note: "One legend guaranteed" },
};
/**
 * Extra rarity on top of each slot's curve: 88+ cards are rare, 90+ are
 * very, very rare (about 1 in 30 of what the curve alone would give, and
 * 93+ about 1 in 150).
 */
const packRate = (ovr) => (ovr >= 93 ? 0.006 : ovr >= 90 ? 0.03 : ovr >= 88 ? 0.3 : 1);
const SHOP = ["bronze", "silver", "gold", "premium", "raregold", "jumbo", "event"];
const DIVS = 10;
const SEASON = 7;
const divTarget = (d) => 55 + (DIVS - d) * 3.4;          // opponent team rating per division

// --- Objectives -------------------------------------------------------------
const DAILY = [
  { id: "play2", text: "Play 2 matches", goal: 2, key: "played", reward: "coins:1000" },
  { id: "win1", text: "Win a match", goal: 1, key: "won", reward: "silver" },
  { id: "goals4", text: "Score 4 goals", goal: 4, key: "goals", reward: "silver" },
  { id: "open3", text: "Open 3 packs", goal: 3, key: "opened", reward: "coins:2500" },
  { id: "clean", text: "Keep a clean sheet", goal: 1, key: "clean", reward: "gold" },
  { id: "chem", text: "Play a match with chemistry 24+", goal: 1, key: "chemGame", reward: "gold" },
  { id: "sell5", text: "Quick sell 5 players", goal: 5, key: "sold", reward: "coins:800" },
  { id: "win2", text: "Win 2 matches", goal: 2, key: "won", reward: "gold" },
];
const MILESTONES = [
  { id: "matches", text: "Play {n} matches", steps: [1, 5, 15, 30, 60], rewards: ["silver", "gold", "premium", "raregold", "jumbo"] },
  { id: "wins", text: "Win {n} matches", steps: [1, 5, 15, 30, 60], rewards: ["gold", "premium", "raregold", "jumbo", "ultimate"] },
  { id: "goals", text: "Score {n} goals", steps: [5, 25, 60, 120, 250], rewards: ["silver", "gold", "premium", "jumbo", "inform"] },
  { id: "division", text: "Reach Division {n}", steps: [8, 6, 4, 2, 1], rewards: ["premium", "raregold", "jumbo", "ultimate", "legend"], down: true },
  { id: "collection", text: "Discover {n} different players", steps: [50, 100, 200, 350, 500], rewards: ["gold", "premium", "raregold", "jumbo", "legend"] },
  { id: "rating", text: "Field a team rated {n}+", steps: [65, 72, 78, 83, 87], rewards: ["silver", "gold", "raregold", "jumbo", "legend"] },
  { id: "packs", text: "Open {n} packs", steps: [5, 20, 50, 100], rewards: ["gold", "premium", "raregold", "inform"] },
];
const SBCS = [
  { id: "bronzeUp", name: "Bronze Upgrade", text: "5 bronze players", n: 5, test: (p) => p.tier === "bronze" && p.type === "base", reward: "silver", repeat: true },
  { id: "silverUp", name: "Silver Upgrade", text: "5 silver players", n: 5, test: (p) => p.tier === "silver" && p.type === "base", reward: "gold", repeat: true },
  { id: "goldUp", name: "Gold Upgrade", text: "6 gold players", n: 6, test: (p) => p.tier === "gold", reward: "raregold", repeat: true },
  { id: "league", name: "League Loyalty", text: "5 players from one league, rated 70+ on average", n: 5, same: "league", minAvg: 70, reward: "premium", repeat: true },
  { id: "nation", name: "Nation Pride", text: "5 players from one nation", n: 5, same: "nation", reward: "premium", repeat: true },
  { id: "r80", name: "Rated 80 Squad", text: "8 players, average rating 80+", n: 8, minAvg: 80, reward: "jumbo" },
  { id: "r84", name: "Elite Exchange", text: "8 players, average rating 84+", n: 8, minAvg: 84, reward: "inform" },
  { id: "r86", name: "Path to Legend", text: "11 players, average rating 86+", n: 11, minAvg: 86, reward: "legend", perDay: true },
];

/** Append, skipping the null placeholders of optional pieces. */
const plural = (t) => t.replace(/\b1 (match|pack|goal)es\b/, "1 $1").replace(/\b1 (match|pack|goal)s\b/, "1 $1");
const put = (node, ...xs) => node.append(...xs.filter(x => x != null && x !== false));

const KITS = [
  { shirt: "#22d3ee", trim: "#0b1424" }, { shirt: "#e0405a", trim: "#ffffff" }, { shirt: "#ffd76a", trim: "#1a1a2e" },
  { shirt: "#2ea86a", trim: "#ffffff" }, { shirt: "#9a5ae8", trim: "#ffd76a" }, { shirt: "#f4f1ea", trim: "#1d3a8a" },
];

export class UltimateSquadGame extends GameBase {
  getDifficulties() { return ["Squad"]; }
  getInstructions() {
    return [
      "Build your club from packs. Every match earns coins and fills your pack meter — a win most, a loss least. A full meter pays a pack (gold, or premium in the top divisions).",
      `${PLAYER_COUNT} real players and legends from the big leagues and beyond, in 12 positions with six stats each. Ratings are our own estimates.`,
      "PlayStyles: every card has up to four traits (⚡ Rapid, 🎯 Finesse Shot, 🔑 Incisive Pass …). Each lifts its stat on the pitch; PlayStyles+ (gold ring) lift it much more.",
      "Events: pass, cup (the final is brutal), shop, a 2-day mini event with its own card, and four card types — Stars, Rising, Heroes and Mini. 90+ cards are extremely rare in packs.",
      "Squad: pick a formation and fill it. Chemistry comes from players sharing a club, nation or league — and only counts when they play in position.",
      "Divisions: 7 matches a season. Enough points and you go up; too few and you go down. Higher divisions pay more.",
      "Objectives: daily tasks, milestones and squad-building challenges reward the best packs, up to legends.",
      "On the pitch: Pass, hold Shoot to power up a shot, aim with up/down. Without the ball, Pass switches players and Shoot slides.",
    ];
  }
  getKeyboardHint() { return "Arrows / WASD run · Space pass · hold K or X to shoot · P pause."; }
  getTouchHint() { return "Stick to run · Pass · hold Shoot for power."; }
  getTouchLayout() { return "stick"; }
  getTouchButtons() { return ["a", "b"]; }
  getTouchButtonLabels() { return { a: "Pass", b: "Shoot" }; }
  getScene() { return "arena"; }
  getPlayLabel() { return this._store().owned.length ? "Enter club" : "Create club"; }
  // Phones: the hub fills the screen; in portrait the match fills it too (the
  // camera shows more of the pitch lengthways instead of a thin letterbox).
  // Tablets held upright count too: an iPad in portrait used to get a small
  // 16:10 box with half the screen left empty.
  getStageRatio({ mobile, maxW, maxH }) {
    if (!mobile && !(maxH > maxW * 1.05)) return null;
    if (this.mode !== "match") return Math.max(0.6, maxW / maxH);
    return maxW < maxH ? Math.max(0.62, maxW / maxH) : null;
  }

  // ------------------------------------------------------------- SAVE ----
  _store() {
    const custom = saveManager.ensureGame(this.id).custom;
    if (!custom.ut) custom.ut = {};
    const s = custom.ut;
    s.club ??= { name: "MegaPlay FC", kit: 0 };
    s.coins ??= 0; s.owned ??= []; s.uid ??= 1; s.packs ??= [];
    s.squad ??= { formation: "4-3-3", slots: Array(11).fill(null) };
    s.div ??= DIVS; s.season ??= { played: 0, w: 0, d: 0, l: 0, pts: 0, gf: 0, ga: 0 };
    s.stats ??= { matches: 0, wins: 0, goals: 0, opened: 0, bestDiv: DIVS, bestRating: 0, titles: 0 };
    s.seen ??= []; s.ms ??= {}; s.sbc ??= {}; s.daily ??= null; s.history ??= [];
    // Saves from the old fictional player set get real players of the same kind and rating.
    if (migrateSave(s)) saveManager.saveNow();
    if (this._repaired !== s) { this._repaired = s; if (this._repair(s)) saveManager.saveNow(); }
    return s;
  }
  /**
   * Drops cards whose player no longer exists and empties squad slots that
   * point at cards the club doesn't own (e.g. after a sale or a sync between
   * devices) — those used to crash the hub with "p is null".
   */
  _repair(s) {
    let changed = false;
    const ok = s.owned.filter(o => o && PLAYERS[o.p]);
    if (ok.length !== s.owned.length) { s.owned = ok; changed = true; }
    const uids = new Set(s.owned.map(o => o.u));
    const n = (FORMATIONS[s.squad.formation] || FORMATIONS["4-3-3"]).length;
    if (!FORMATIONS[s.squad.formation]) { s.squad.formation = "4-3-3"; changed = true; }
    if (!Array.isArray(s.squad.slots)) { s.squad.slots = []; changed = true; }
    const seen = new Set();
    const slots = Array.from({ length: n }, (_, i) => {
      const u = s.squad.slots[i];
      if (u == null || !uids.has(u) || seen.has(u)) return null;
      seen.add(u); return u;
    });
    if (slots.some((u, i) => u !== (s.squad.slots[i] ?? null)) || s.squad.slots.length !== n) { s.squad.slots = slots; changed = true; }
    return changed;
  }
  _save() { saveManager.saveNow(); }
  _p(pid) { return PLAYERS[pid]; }
  _owned(uid) { return this._store().owned.find(o => o.u === uid); }
  _xi() { const s = this._store(); return s.squad.slots.map(u => (u ? this._p(this._owned(u)?.p) : null) || null); }
  _team() {
    const s = this._store();
    const xi = this._xi();
    const chem = chemistry(s.squad.formation, xi);
    return { xi, chem, rating: teamRating(xi) };
  }

  getStartExtras() {
    const s = this._store();
    if (!s.owned.length) return el("div", { class: "delve-summary" }, [el("span", {}, `${PLAYER_COUNT} players to collect`)]);
    const t = this._team();
    return el("div", { class: "delve-summary" }, [
      el("span", {}, `⚽ ${s.club.name}`),
      el("span", {}, `Division ${s.div}`),
      el("span", {}, `Rating ${t.rating} · Chem ${t.chem.total}`),
      el("span", {}, `◉ ${formatNumber(s.coins)}`),
      el("span", {}, `📖 ${s.seen.length}/${PLAYER_COUNT}`),
    ]);
  }

  // ------------------------------------------------------------ SETUP ----
  onInit() {
    this.createCanvas();
    this.hub = el("div", { class: "ut-hub" });
    // Floodlit edges over the pitch, done in CSS so a frame costs nothing.
    this.vignette = el("div", { class: "ut-vignette", hidden: true });
    this.stageEl.append(this.vignette, this.hub);
    this.backdrop = new StadiumBackdrop("#1f6fd1", "#ffd76a");
    this.tab = "home";
  }

  onStart() {
    this.match = null;
    this._rollDaily();
    this._event();
    const s = this._store();
    this.setScore(s.coins);
    this._setMode("hub");
    if (!s.owned.length) this._welcome(); else this._render();
  }

  onDestroyRound() { this.match = null; this._liveClose?.(); }
  onDestroy() { this._liveClose?.(); }

  _setMode(mode) {
    this.mode = mode;
    const inPlay = mode === "match";
    this.hub.hidden = inPlay;
    this.vignette.hidden = !inPlay;
    // Match resolution: tablets and phones draw at 1.5x (44% fewer pixels than
    // 2x, hardly visible), and drop to 1x for the rest of a match that runs slow.
    this.maxDpr = inPlay && this.useTouch ? 1.5 : 2;
    this._slowFrames = 0;
    if (inPlay) document.activeElement?.blur?.();
    // The thumb controls exist only on the pitch: in the menus they would
    // just reserve a strip of the screen.
    if (inPlay) { this.touchEl.style.display = ""; this.touchEl.style.visibility = ""; this._layoutTouchControls?.(); }
    else { this.touchEl.classList.remove("active", "band", "overlay"); this.touchEl.style.display = "none"; }
    this._fitStage?.(); this._resizeCanvas?.();
  }

  /** A match that keeps missing frames switches to a lighter resolution once. */
  _watchMatchSpeed(dt) {
    if (this.mode !== "match" || this.maxDpr <= 1) return;
    this._slowFrames = dt > 1 / 40 ? (this._slowFrames || 0) + 1 : Math.max(0, (this._slowFrames || 0) - 0.5);
    if (this._slowFrames > 90) { this.maxDpr = 1; this._slowFrames = 0; this._resizeCanvas(); }
  }

  onUpdate(dt) {
    this._watchMatchSpeed(dt);
    if (this.match && this.liveSt?.started && !this.liveSt.over) { this._liveStep(dt); return; }
    if (this.match) {
      this.match.update(dt);
      if (this.match.finished) this._matchOver();
    }
  }

  onRender(ctx, dt) {
    const w = this.viewW, h = this.viewH, dpr = this.dpr || 1;
    if (!w || !h) return;
    if (this.match) { this._bgKey = null; this.match.render(ctx, w, h, dpr); return; }
    // The menus cover the stadium almost completely: paint it once per size
    // instead of 60 times a second underneath them.
    const key = `${w}x${h}x${dpr}`;
    if (!this.hub.hidden && this._bgKey === key) return;
    this._bgKey = this.hub.hidden ? null : key;
    this.backdrop.render(ctx, w, h, dpr, dt);
  }

  _hud() {
    const s = this._store(), t = this._team();
    this.setScore(s.coins);
    this.setHud({ Coins: `◉ ${formatNumber(s.coins)}`, Div: s.div, Rating: t.rating });
  }

  // ---------------------------------------------------------- WELCOME ----
  _welcome() {
    const s = this._store();
    this.hub.innerHTML = "";
    const name = el("input", { class: "ut-input", value: s.club.name, maxlength: 20, placeholder: "Club name" });
    const kits = el("div", { class: "ut-kits" });
    const drawKits = () => {
      kits.innerHTML = "";
      KITS.forEach((k, i) => kits.appendChild(el("button", {
        class: `ut-kit${s.club.kit === i ? " on" : ""}`, style: `--k1:${k.shirt};--k2:${k.trim}`,
        onClick: () => { s.club.kit = i; audioManager.play("select"); drawKits(); },
      })));
    };
    drawKits();
    this.hub.append(el("div", { class: "ut-welcome" }, [
      el("div", { class: "ut-logo" }, "⚽"),
      el("h2", {}, "Ultimate Squad"),
      el("p", {}, `Create your club. A starter pack gets you going — then every match fills your pack meter. Collect from ${PLAYER_COUNT} real players and legends.`),
      el("label", {}, ["Club name", name]),
      el("div", { class: "ut-lbl" }, "Kit"), kits,
      el("button", {
        class: "btn btn-primary btn-lg", onClick: () => {
          s.club.name = (name.value || "MegaPlay FC").trim().slice(0, 20);
          s.coins = 2000;
          this._save();
          const pids = this._starter();
          this._openPack({ id: "starter", def: { name: "Starter Pack", style: "gold", count: pids.length } }, pids, () => { this._autoBuild(); this._render(); });
        },
      }, "🎁 Open starter pack"),
    ]));
  }

  /** 23 players covering every line, mostly bronze and silver, a couple of golds. */
  _starter() {
    const rnd = seededRng(`ut-${Date.now()}`);
    const need = [["GK", 2], ["CB", 4], ["LB", 1], ["RB", 1], ["CDM", 2], ["CM", 3], ["CAM", 2], ["LM", 1], ["RM", 1], ["LW", 1], ["RW", 1], ["ST", 4]];
    const out = [];
    for (const [pos, n] of need) {
      for (let i = 0; i < n; i++) {
        const gold = out.length < 23 && rnd() < 0.12;
        const lo = gold ? 75 : 56, hi = gold ? 78 : 72;
        const ok = (p, test) => p.type === "base" && test(p) && p.ovr >= lo && p.ovr <= hi && !out.includes(p.id);
        // Real squads are thin in some positions (few true LMs): fall back to
        // players who can cover it, then to the lowest-rated at the position.
        let pool = PLAYERS.filter(p => ok(p, q => q.pos === pos));
        if (!pool.length) pool = PLAYERS.filter(p => ok(p, q => fits(q, pos)));
        if (!pool.length) pool = PLAYERS.filter(p => p.type === "base" && p.pos === pos && !out.includes(p.id)).sort((a, b) => a.ovr - b.ovr).slice(0, 6);
        out.push(pool[Math.floor(rnd() * pool.length)].id);
      }
    }
    return out;
  }

  // ------------------------------------------------------------ SHELL ----
  /**
   * Draws the current screen. If anything in it fails (an old save, an old
   * browser), show what went wrong with a way out, instead of an empty screen.
   */
  _render() {
    try { this._renderScreen(); }
    catch (err) {
      console.error("[ultimate-squad] render failed", err);
      this.hub.hidden = false;
      this.hub.innerHTML = "";
      const tabBack = this.tab !== "home";
      put(this.hub, el("div", { class: "ut-crash" }, [
        el("b", {}, "⚠️ This screen could not be shown"),
        el("p", {}, "Your club is safe. Try another screen, or reload the page."),
        el("code", {}, String(err && (err.message || err)).slice(0, 200)),
        el("div", { class: "ut-crash-acts" }, [
          tabBack ? el("button", { class: "btn btn-primary", onClick: () => { this.tab = "home"; this.evTab = "pass"; this._render(); } }, "Back to Home") : null,
          el("button", { class: "btn btn-ghost", onClick: () => location.reload() }, "Reload"),
        ]),
      ]));
    }
  }

  _renderScreen() {
    const s = this._store();
    this._hud();
    this.hub.innerHTML = "";
    const ev = currentEvent();
    const tabs = [["home", "🏟️", "Home"], ["online", "🌐", "Online"], ["event", ev.theme.icon, "Event"], ["squad", "📋", "Squad"], ["club", "🗂️", "Club"], ["store", "🛒", "Store"], ["tasks", "🎯", "Objectives"]];
    const evClaim = this._evClaimable();
    const claimable = this._claimableCount();
    const bar = el("div", { class: "ut-tabs" }, tabs.map(([id, ic, label]) => el("button", {
      class: `ut-tab${this.tab === id ? " on" : ""}`, onClick: () => { this.tab = id; audioManager.play("select"); this._render(); },
    }, [el("span", { class: "ic" }, ic), el("span", { class: "lb" }, label),
      id === "tasks" && claimable ? el("i", { class: "dot" }, String(claimable)) : null,
      id === "event" && evClaim ? el("i", { class: "dot" }, String(evClaim)) : null,
      id === "store" && s.packs.length ? el("i", { class: "dot" }, String(s.packs.length)) : null])));
    const evs = this._event(), T = this._tokName();
    const head = el("div", { class: "ut-head" }, [
      el("div", { class: "ut-head-club" }, [el("img", { src: badgeURL(this._userTeam().team), alt: "" }), el("b", {}, s.club.name)]),
      el("div", { class: "ut-head-cur" }, [
        el("span", { class: "tok", title: T.name }, `${T.icon} ${formatNumber(evs.st.tok)}`),
        el("span", { class: "coins" }, `◉ ${formatNumber(s.coins)}`),
      ]),
    ]);
    const body = el("div", { class: "ut-body" });
    this.hub.append(head, bar, body);
    ({ online: () => this._onlineTab(body), event: () => this._eventTab(body), home: () => this._home(body), squad: () => this._squad(body), club: () => this._club(body), store: () => this._storeTab(body), tasks: () => this._tasks(body) }[this.tab] || (() => this._home(body)))();
  }

  // ------------------------------------------------------------- HOME ----
  _home(body) {
    const s = this._store(), t = this._team();
    const ss = s.season;
    const left = SEASON - ss.played;
    const filled = t.xi.filter(Boolean).length;
    const best = [...t.xi].filter(Boolean).sort((a, b) => b.ovr - a.ovr)[0];
    const hero = el("div", { class: "ut-hero" }, [
      el("div", { class: "ut-hero-crest" }, [el("img", { src: badgeURL(this._userTeam(t).team), alt: "" })]),
      el("div", { class: "ut-hero-info" }, [
        el("small", {}, "YOUR CLUB"),
        el("b", {}, s.club.name),
        el("div", { class: "ut-hero-pills" }, [
          el("span", {}, [el("i", {}, "RATING"), String(t.rating)]),
          el("span", {}, [el("i", {}, "CHEM"), `${t.chem.total}`]),
          el("span", {}, [el("i", {}, "PLAYERS"), String(s.owned.length)]),
          el("span", {}, [el("i", {}, "TITLES"), String(s.stats.titles || 0)]),
        ]),
      ]),
      best ? el("div", { class: "ut-hero-star" }, [cardEl(best, "sm"), el("small", {}, "Star player")]) : null,
    ].filter(Boolean));
    put(body,
      hero,
      el("div", { class: "ut-div" }, [
        el("div", { class: "ut-div-n" }, [el("small", {}, "DIVISION"), el("b", {}, String(s.div))]),
        el("div", { class: "ut-div-info" }, [
          el("b", {}, `Season · match ${Math.min(SEASON, ss.played + 1)} of ${SEASON}`),
          el("span", {}, `${ss.w}W ${ss.d}D ${ss.l}L · ${ss.pts} pts · goals ${ss.gf}:${ss.ga}`),
          el("div", { class: "ut-prog" }, [
            el("i", { style: `width:${Math.min(100, (ss.pts / 21) * 100)}%` }),
            el("em", { class: "keep", style: `left:${(8 / 21) * 100}%` }),
            el("em", { class: "up", style: `left:${(13 / 21) * 100}%` }),
          ]),
          el("small", {}, `${left} games left · 13 pts to go up${s.div < DIVS ? " · under 8 goes down" : ""}${s.div === 1 ? " · 16 pts wins the title" : ""}`),
        ]),
      ]),
      (() => {
        const { ev, st } = this._event();
        const lvl = this._evLevel(), t = ev.theme;
        return el("button", { class: `ut-ev-banner ev-${t.id}`, style: `--e1:${t.colors[0]};--e2:${t.colors[1]};--e3:${t.colors[2]}`, onClick: () => { this.tab = "event"; this._render(); } }, [
          el("span", { class: "ic" }, t.icon),
          el("div", {}, [el("b", {}, `${t.name} event`), el("small", {}, `Pass level ${lvl}/${ev.levels}${st.elite ? " · Elite" : ""} · ends in ${timeLeft(ev.left)}`), (() => { const m = this._mini(); return el("small", { class: "ut-ev-mini" }, `${m.def.icon} Mini event: ${m.def.name} · ${timeLeft(m.left)} left`); })()]),
          el("span", { class: "go" }, "›"),
        ]);
      })(),
      el("div", { class: "ut-meterline" }, [el("span", {}, "🎁 Pack meter"), el("div", { class: "ut-bar" }, [el("i", { style: `width:${s.meter || 0}%` })]), el("b", {}, `${s.meter || 0}/100`)]),
      el("div", { class: "ut-teamline" }, [
        el("span", {}, `Team rating ${t.rating}`), el("span", {}, `Chemistry ${t.chem.total}/33`), el("span", {}, `${s.squad.formation}`),
      ]),
      filled < 11
        ? el("div", { class: "ut-warn" }, [`Your starting XI has ${filled}/11 players. `, el("button", { class: "btn btn-ghost btn-sm", onClick: () => { this.tab = "squad"; this._render(); } }, "Fix squad")])
        : null,
      el("div", { class: "ut-play" }, [
        el("button", { class: "btn btn-primary btn-lg", disabled: filled < 11 || undefined, onClick: () => this._prematch("div") }, `⚽ Play division match`),
        el("button", { class: "btn btn-ghost", disabled: filled < 11 || undefined, onClick: () => this._prematch("friendly") }, "Friendly"),
      ]),
      s.packs.length ? el("button", { class: "ut-packs-hint", onClick: () => { this.tab = "store"; this._render(); } }, `🎁 You have ${s.packs.length} unopened pack${s.packs.length > 1 ? "s" : ""} — open them`) : null,
      s.history.length ? el("div", { class: "ut-hist" }, [el("div", { class: "ut-lbl" }, "Recent matches"), ...s.history.slice(-6).reverse().map(h => el("div", { class: `ut-hrow ${h.r}` }, [el("b", {}, h.r.toUpperCase()), el("span", {}, `${h.gf}–${h.ga} vs ${h.opp}`), el("small", {}, h.kind === "div" ? `Div ${h.div}` : h.kind === "online" ? "🌐 Online" : h.kind === "live" ? "⚡ Live" : h.kind === "cup" ? "🏆 Cup" : "Friendly")]))]) : null,
    );
  }

  // ------------------------------------------------------------ SQUAD ----
  _squad(body) {
    const s = this._store(), t = this._team();
    const slots = FORMATIONS[s.squad.formation];
    const forms = el("select", { class: "ut-select" }, Object.keys(FORMATIONS).map(f => el("option", { value: f, selected: f === s.squad.formation || undefined }, f)));
    forms.addEventListener("change", () => { this._setFormation(forms.value); });
    const pitch = el("div", { class: "ut-pitch" });
    pitch.appendChild(this._chemLines(slots, t.xi));
    slots.forEach(([pos, x, y0], i) => {
      const y = this._pitchY(y0);
      const p = t.xi[i];
      const wrap = el("button", { class: "ut-slot", style: `left:${x * 100}%;top:${y * 100}%`, onClick: () => this._pickFor(i) });
      if (p) wrap.append(cardEl(p, "sm", { chem: t.chem.per[i], outPos: !fits(p, pos), asPos: pos }));
      else wrap.append(el("div", { class: "utc sm empty" }, [el("b", {}, "+"), el("span", {}, pos)]));
      wrap.append(el("i", { class: "ut-slotpos" }, pos));
      pitch.appendChild(wrap);
    });
    put(body,
      el("div", { class: "ut-sqbar" }, [
        el("label", {}, ["Formation ", forms]),
        el("span", { class: "ut-stat" }, [el("small", {}, "RATING"), el("b", {}, String(t.rating))]),
        el("span", { class: "ut-stat" }, [el("small", {}, "CHEM"), el("b", {}, `${t.chem.total}`)]),
        el("button", { class: "btn btn-ghost btn-sm", onClick: () => { this._autoBuild(); audioManager.play("powerup"); this._render(); } }, "✨ Auto-build"),
      ]),
      pitch,
      el("p", { class: "ut-note" }, "Tap a position to choose a player. Chemistry dots: club, nation and league links among players in position (Icons — legends, Heroes and event Icons — always full). Red border = out of position; a green position means he covers it as one of his other positions."),
    );
  }

  /**
   * Link lines between neighbouring positions, coloured like the card games
   * do it: green for a strong link (same club, or same nation and league),
   * amber for a weak one (nation or league), red for none.
   */
  /** Formation rows pulled in a little so the keeper and his label stay on the pitch. */
  _pitchY(y) { return 0.1 + (y - 0.13) * 0.97; }

  _chemLines(slots, xi) {
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", "ut-chemlines"); svg.setAttribute("viewBox", "0 0 100 100"); svg.setAttribute("preserveAspectRatio", "none");
    const pairs = new Set();
    slots.forEach(([, x, y], i) => {
      const near = slots.map(([, x2, y2], j) => ({ j, d: Math.hypot((x - x2) * 1.25, y - y2) })).filter(o => o.j !== i && o.d < 0.34).sort((a, b) => a.d - b.d).slice(0, 3);
      for (const { j } of near) pairs.add(i < j ? `${i}-${j}` : `${j}-${i}`);
    });
    for (const key of pairs) {
      const [i, j] = key.split("-").map(Number);
      const a = xi[i], b = xi[j];
      let cls = "none";
      if (a && b) {
        const club = a.club === b.club, nat = a.nation === b.nation, lea = a.league === b.league;
        cls = isIcon(a) || isIcon(b) ? (nat ? "strong" : "weak") : club || (nat && lea) ? "strong" : nat || lea ? "weak" : "none";
      } else cls = "empty";
      const line = document.createElementNS(NS, "line");
      line.setAttribute("x1", slots[i][1] * 100); line.setAttribute("y1", this._pitchY(slots[i][2]) * 100);
      line.setAttribute("x2", slots[j][1] * 100); line.setAttribute("y2", this._pitchY(slots[j][2]) * 100);
      line.setAttribute("class", cls);
      svg.appendChild(line);
    }
    return svg;
  }

  _setFormation(f) {
    const s = this._store();
    const old = this._xi();
    s.squad.formation = f;
    // Keep players, re-seat them where they fit best.
    const slots = FORMATIONS[f];
    const uids = s.squad.slots.filter(Boolean);
    const next = Array(11).fill(null), used = new Set();
    slots.forEach(([pos], i) => {
      const u = uids.find(u => !used.has(u) && this._p(this._owned(u).p).pos === pos) || uids.find(u => !used.has(u) && fits(this._p(this._owned(u).p), pos));
      if (u) { next[i] = u; used.add(u); }
    });
    slots.forEach((_, i) => { if (!next[i]) { const u = uids.find(u => !used.has(u)); if (u) { next[i] = u; used.add(u); } } });
    s.squad.slots = next;
    void old;
    this._save();
    this._render();
  }

  /** Best XI by rating for the current formation, preferring natural positions. */
  _autoBuild() {
    const s = this._store();
    const slots = FORMATIONS[s.squad.formation];
    const used = new Set(), next = Array(11).fill(null);
    const owned = [...s.owned].map(o => ({ o, p: this._p(o.p) })).sort((a, b) => b.p.ovr - a.p.ovr);
    const order = slots.map((sl, i) => i).sort((a, b) => (slots[a][0] === "GK" ? -1 : 0) - (slots[b][0] === "GK" ? -1 : 0));
    const usedPid = new Set();
    for (const i of order) {
      const pos = slots[i][0];
      const pickOne = (test) => owned.find(x => !used.has(x.o.u) && !usedPid.has(x.p.id) && test(x.p));
      const best = pickOne(p => p.pos === pos), alt = pickOne(p => fits(p, pos));
      const c = best && (!alt || best.p.ovr >= alt.p.ovr - 3) ? best : alt || pickOne(() => pos !== "GK");
      if (c) { next[i] = c.o.u; used.add(c.o.u); usedPid.add(c.p.id); }
    }
    s.squad.slots = next;
    this._noteRating();
    this._save();
  }

  _noteRating() {
    const s = this._store(), t = this._team();
    if (t.xi.filter(Boolean).length === 11) s.stats.bestRating = Math.max(s.stats.bestRating || 0, t.rating);
  }

  /** Choose a player for slot i: in-position players first. */
  _pickFor(i) {
    const s = this._store();
    const pos = FORMATIONS[s.squad.formation][i][0];
    const cur = s.squad.slots[i];
    const inXi = new Set(s.squad.slots.filter(Boolean));
    const xiPids = new Set(this._xi().filter(Boolean).map(p => p.id));
    const list = s.owned.map(o => ({ o, p: this._p(o.p) }))
      .filter(x => x.o.u !== cur && !(xiPids.has(x.p.id) && !inXi.has(x.o.u)))
      .sort((a, b) => (fits(b.p, pos) - fits(a.p, pos)) || (b.p.pos === pos) - (a.p.pos === pos) || b.p.ovr - a.p.ovr);
    const grid = el("div", { class: "ut-grid" });
    let filter = "fit";
    const draw = () => {
      grid.innerHTML = "";
      const shown = list.filter(x => filter === "all" || fits(x.p, pos));
      for (const x of shown.slice(0, 120)) {
        const c = cardEl(x.p, "md", { badge: inXi.has(x.o.u) ? "IN XI" : null, outPos: !fits(x.p, pos), asPos: pos });
        c.addEventListener("click", () => {
          const j = s.squad.slots.indexOf(x.o.u);
          if (j >= 0) s.squad.slots[j] = cur;       // swap with its old slot
          s.squad.slots[i] = x.o.u;
          this._noteRating(); this._save(); audioManager.play("select"); closeModal(); this._render();
        });
        grid.appendChild(c);
      }
      if (!shown.length) grid.appendChild(el("p", { class: "ut-note" }, "No one fits here yet — show all players, or open more packs."));
    };
    draw();
    const seg = el("div", { class: "ut-seg" }, [["fit", `Fits ${pos}`], ["all", "All players"]].map(([k, l]) => el("button", { class: filter === k ? "on" : "", onClick: (e) => { filter = k; [...e.target.parentNode.children].forEach(b => b.classList.toggle("on", b === e.target)); draw(); } }, l)));
    openModal({
      title: `Choose a ${pos}`,
      bodyNode: el("div", { class: "ut-picker" }, [seg, grid]),
      footerNode: el("div", { class: "modal-foot" }, [
        cur ? el("button", { class: "btn btn-ghost", onClick: () => { s.squad.slots[i] = null; this._save(); closeModal(); this._render(); } }, "Remove from XI") : null,
        el("button", { class: "btn btn-ghost", onClick: () => closeModal() }, "Close"),
      ].filter(Boolean)),
    });
  }

  /**
   * Fills a card grid a page at a time: the first cards at once, the rest as
   * the player scrolls near the end (or taps "Show more"). A club of several
   * hundred cards used to build ~19,000 elements in one go, which stalled
   * slower iPads for half a second and kept every card animating.
   */
  _lazyGrid(grid, items, make, first = 36, step = 36) {
    let n = 0, io = null;
    const more = el("button", { class: "btn btn-ghost btn-sm ut-more" }, "Show more");
    const add = (k) => {
      const frag = document.createDocumentFragment();
      for (const it of items.slice(n, n + k)) frag.appendChild(make(it));
      n = Math.min(items.length, n + k);
      grid.appendChild(frag);
      if (n >= items.length) { more.remove(); io?.disconnect(); }
      else { more.textContent = `Show more (${items.length - n})`; grid.after(more); }
    };
    more.addEventListener("click", () => add(step));
    add(first);
    if (n < items.length && typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver((es) => { if (es.some(e => e.isIntersecting) && more.isConnected) add(step); }, { rootMargin: "400px" });
      requestAnimationFrame(() => more.isConnected && io.observe(more));
    }
  }

  // ------------------------------------------------------------- CLUB ----
  _club(body) {
    const s = this._store();
    const xiSet = new Set(s.squad.slots.filter(Boolean));
    this.clubFilter ??= "all"; this.clubSort ??= "ovr";
    const counts = {};
    for (const o of s.owned) counts[o.p] = (counts[o.p] || 0) + 1;
    const firstOf = new Set();
    const dupes = s.owned.filter(o => { if (!firstOf.has(o.p)) { firstOf.add(o.p); return false; } return !xiSet.has(o.u); });
    const filters = [["all", "All"], ["GK", "GK"], ["DEF", "DEF"], ["MID", "MID"], ["ATT", "ATT"], ["special", "Special"]];
    const seg = el("div", { class: "ut-seg" }, filters.map(([k, l]) => el("button", { class: this.clubFilter === k ? "on" : "", onClick: () => { this.clubFilter = k; this._render(); } }, l)));
    const sort = el("select", { class: "ut-select" }, [["ovr", "Rating"], ["pos", "Position"], ["name", "Name"], ["new", "Newest"]].map(([v, l]) => el("option", { value: v, selected: this.clubSort === v || undefined }, l)));
    sort.addEventListener("change", () => { this.clubSort = sort.value; this._render(); });
    let list = s.owned.map(o => ({ o, p: this._p(o.p) }));
    if (this.clubFilter === "special") list = list.filter(x => x.p.type !== "base");
    else if (this.clubFilter !== "all") list = list.filter(x => POS_GROUP[x.p.pos] === this.clubFilter);
    const order = { ovr: (a, b) => b.p.ovr - a.p.ovr, pos: (a, b) => a.p.pos.localeCompare(b.p.pos) || b.p.ovr - a.p.ovr, name: (a, b) => a.p.short.localeCompare(b.p.short), new: (a, b) => b.o.u - a.o.u }[this.clubSort];
    list.sort(order);
    const grid = el("div", { class: "ut-grid" });
    const dupValue = dupes.reduce((t, o) => t + sellValue(this._p(o.p)), 0);
    put(body,
      el("div", { class: "ut-sqbar" }, [
        el("span", { class: "ut-stat" }, [el("small", {}, "PLAYERS"), el("b", {}, String(s.owned.length))]),
        el("span", { class: "ut-stat" }, [el("small", {}, "DISCOVERED"), el("b", {}, `${s.seen.length}/${PLAYER_COUNT}`)]),
        el("label", {}, ["Sort ", sort]),
        dupes.length ? el("button", { class: "btn btn-ghost btn-sm", onClick: () => this._sellMany(dupes, `Quick sell ${dupes.length} duplicates for ◉ ${formatNumber(dupValue)}?`) }, `Sell ${dupes.length} duplicates`) : null,
      ]),
      seg, grid,
    );
    this._lazyGrid(grid, list, (x) => {
      const c = cardEl(x.p, "md", { badge: xiSet.has(x.o.u) ? "XI" : counts[x.p.id] > 1 ? "DUP" : null });
      c.addEventListener("click", () => this._detail(x.o));
      return c;
    });
  }

  _detail(o) {
    const s = this._store();
    const p = this._p(o.p);
    const inXi = s.squad.slots.includes(o.u);
    const club = CLUB_BY_ID[p.club], nation = NATION_BY_ID[p.nation], league = LEAGUE_BY_ID[p.league];
    const v = sellValue(p);
    openModal({
      title: p.name,
      bodyNode: el("div", { class: "ut-detail" }, [
        cardEl(p, "lg"),
        el("div", { class: "ut-info" }, [
          el("div", {}, [el("small", {}, "Position"), el("b", {}, `${p.pos}${p.alt.length ? ` (also ${p.alt.join(", ")})` : ""}`)]),
          el("div", {}, [el("small", {}, "Nation"), el("b", {}, nation?.name || p.nation)]),
          el("div", {}, [el("small", {}, "Club"), el("b", {}, club?.name || "")]),
          el("div", {}, [el("small", {}, "League"), el("b", {}, league?.name || "")]),
          el("div", {}, [el("small", {}, p.age ? "Age · Foot" : "Foot"), el("b", {}, `${p.age ? p.age + " · " : ""}${p.foot === "L" ? "Left" : "Right"}`)]),
          el("div", {}, [el("small", {}, "Weak foot · Skills"), el("b", {}, `${"★".repeat(p.wf)} · ${"★".repeat(p.sm)}`)]),
          el("div", {}, [el("small", {}, "Card"), el("b", {}, p.type === "base" ? `${p.tier[0].toUpperCase() + p.tier.slice(1)}${p.rare ? " rare" : ""}` : p.type === "inform" ? "In-form" : p.type === "event" ? `Event · ${EVENT_VARIANTS[p.variant || "star"].name}` : "Legend")]),
          (p.ps?.length || p.psp?.length) ? el("div", { class: "ut-ps-list" }, [
            el("small", {}, "PlayStyles"),
            ...(p.psp || []).map(id => el("div", { class: "ut-ps plus" }, [el("span", { class: "ic" }, PLAYSTYLES[id].icon), el("b", {}, `${PLAYSTYLES[id].name}+`), el("i", {}, PLAYSTYLES[id].desc)])),
            ...(p.ps || []).map(id => el("div", { class: "ut-ps" }, [el("span", { class: "ic" }, PLAYSTYLES[id].icon), el("b", {}, PLAYSTYLES[id].name), el("i", {}, PLAYSTYLES[id].desc)])),
          ]) : null,
        ]),
      ]),
      footerNode: el("div", { class: "modal-foot" }, [
        !inXi ? el("button", { class: "btn btn-ghost", onClick: async () => { closeModal(); this._sellMany([o], `Quick sell ${p.name} for ◉ ${formatNumber(v)}?`); } }, `Quick sell ◉ ${formatNumber(v)}`) : el("span", { class: "ut-note" }, "In your starting XI"),
        el("button", { class: "btn btn-primary", onClick: () => closeModal() }, "Close"),
      ]),
    });
  }

  async _sellMany(list, question) {
    const ok = await confirmModal({ title: "Quick sell", message: question, confirmLabel: "Sell" });
    if (!ok) return;
    const s = this._store();
    const uids = new Set(list.map(o => o.u));
    let coins = 0;
    for (const o of list) coins += sellValue(this._p(o.p));
    s.owned = s.owned.filter(o => !uids.has(o.u));
    s.coins += coins;
    this._bump("sold", list.length);
    this._save();
    audioManager.play("coin");
    this._render();
  }

  // ------------------------------------------------------------ STORE ----
  _storeTab(body) {
    const s = this._store();
    const mine = el("div", { class: "ut-packrow" });
    const groups = {};
    for (const id of s.packs) groups[id] = (groups[id] || 0) + 1;
    for (const [id, n] of Object.entries(groups)) {
      const def = PACKS[id];
      const b = el("button", { class: "ut-packbtn", onClick: () => this._openOwned(id) }, [packEl(def, "md"), el("span", {}, n > 1 ? `Open (${n})` : "Open")]);
      mine.appendChild(b);
    }
    const shop = el("div", { class: "ut-packrow" });
    for (const id of SHOP) {
      const def = PACKS[id];
      const afford = s.coins >= def.price;
      shop.appendChild(el("button", {
        class: `ut-packbtn${afford ? "" : " poor"}`, disabled: !afford || undefined,
        onClick: () => { if (s.coins < def.price) return; s.coins -= def.price; s.packs.push(id); this._save(); audioManager.play("coin"); this._openOwned(id); },
      }, [packEl(def, "md"), el("span", {}, `◉ ${formatNumber(def.price)}`)]));
    }
    put(body,
      el("div", { class: "ut-lbl" }, s.packs.length ? `My packs (${s.packs.length})` : "My packs"),
      s.packs.length ? mine : el("p", { class: "ut-note" }, "No unopened packs. Play a match or complete objectives to earn more."),
      s.packs.length > 1 ? el("button", { class: "btn btn-ghost btn-sm", onClick: () => this._openOwned(s.packs[0]) }, "Open next") : null,
      el("div", { class: "ut-lbl" }, "Buy packs"),
      shop,
      el("p", { class: "ut-note" }, `Gold packs and up can hold a rare ${currentEvent().theme.icon} ${currentEvent().theme.name} card. Ultimate, In-Form and Legend packs come only from objectives.`),
    );
  }

  _openOwned(id) {
    const s = this._store();
    const i = s.packs.indexOf(id);
    if (i < 0) return;
    s.packs.splice(i, 1);
    const pids = this._roll(PACKS[id]);
    this._openPack({ id, def: PACKS[id] }, pids, () => this._render());
  }

  /** Draw a pack's players. */
  _roll(def) {
    const out = [];
    for (let sl of def.slots) {
      let kind = sl.kind || null;
      if (kind === "event" && sl.chance && Math.random() > sl.chance) kind = null;
      // Gold packs: each card has a small chance (def.ev) to be an event card
      // instead — about 1 in 40 gold packs, 1 in 7 Ultimate packs. Never an Icon.
      const fromGold = !kind && def.ev && Math.random() < def.ev;
      if (fromGold) kind = "event";
      if (kind === "event") {
        const evPool = packableEventCards(currentEvent().theme.id).filter(p => !out.includes(p.id) && !(fromGold && p.variant === "icon"));
        // Headliners and heroes are the rarest of the set; 90+ almost never.
        const w = evPool.map(p => (p.headliner ? 0.2 : p.variant === "hero" ? 0.35 : 1) * packRate(p.ovr));
        let r = Math.random() * w.reduce((a, b) => a + b, 0), chosen = evPool[0];
        for (let k = 0; k < evPool.length; k++) { r -= w[k]; if (r <= 0) { chosen = evPool[k]; break; } }
        out.push(chosen.id);
        continue;
      }
      if (sl.kind === "event") { sl = { ...sl, lo: 78, hi: 91, rare: true }; }
      if (!kind && sl.special && Math.random() < sl.special) kind = Math.random() < 0.15 ? "legend" : "inform";
      let pool;
      if (kind) pool = PLAYERS.filter(p => p.type === kind && p.ovr >= sl.lo && p.ovr <= sl.hi && !out.includes(p.id));
      if (!pool?.length && kind) pool = PLAYERS.filter(p => p.type === kind && !out.includes(p.id));
      if (!pool?.length) pool = PLAYERS.filter(p => p.type === "base" && p.ovr >= sl.lo && p.ovr <= sl.hi && (!sl.rare || p.rare) && !out.includes(p.id));
      if (!pool.length) pool = PLAYERS.filter(p => p.type === "base" && p.ovr >= sl.lo && p.ovr <= sl.hi);
      // Higher ratings are rarer: each point above the floor costs ~25%.
      const w = pool.map(p => Math.exp(-(p.ovr - sl.lo) * (kind ? 0.05 : 0.27)) * packRate(p.ovr));
      let r = Math.random() * w.reduce((a, b) => a + b, 0);
      let chosen = pool[0];
      for (let k = 0; k < pool.length; k++) { r -= w[k]; if (r <= 0) { chosen = pool[k]; break; } }
      out.push(chosen.id);
    }
    return out;
  }

  // ------------------------------------------------------ PACK OPENING ---
  _openPack(pack, pids, done) {
    const s = this._store();
    const seen = new Set(s.seen);
    const fresh = new Set();
    for (const pid of pids) {
      s.owned.push({ u: s.uid++, p: pid });
      if (!seen.has(pid)) { seen.add(pid); fresh.add(pid); }
    }
    s.seen = [...seen];
    if (pack.id !== "starter" && pack.id !== "pick") { s.stats.opened++; this._bump("opened", 1); this._evCount("opened", 1); this._miniCount("opened", 1); this._evXp(XP.pack); }
    this._save();
    const cards = pids.map(id => PLAYERS[id]).filter(Boolean).sort((a, b) => b.ovr - a.ovr);
    const best = cards[0];
    const walkout = best.ovr >= 84 || best.type !== "base";
    const ov = el("div", { class: "ut-open" });
    this.hub.appendChild(ov);
    const packNode = el("div", { class: "ut-open-pack" }, [packEl(pack.def, "lg")]);
    ov.append(packNode, el("p", { class: "ut-open-tip" }, "Tap to open"));
    let stage = 0;
    const revealAll = () => {
      ov.innerHTML = "";
      ov.classList.add("grid");
      const grid = el("div", { class: "ut-open-grid" });
      cards.forEach((p, i) => {
        // Every card arrives face down and turns over one after another;
        // the best ones flare as they land.
        const hot = p.ovr >= 84 || p.type !== "base";
        const flip = el("div", { class: `ut-flipcard${hot ? " hot" : ""}` }, [
          el("div", { class: "face back" }, [el("span", {}, "★")]),
          el("div", { class: "face front" }, [cardEl(p, "md", { badge: fresh.has(p.id) ? "NEW" : null })]),
        ]);
        grid.appendChild(flip);
        setTimeout(() => { flip.classList.add("open"); if (hot) audioManager.play("powerup"); }, 250 + i * 120);
      });
      const dupes = cards.filter(p => !fresh.has(p.id));
      ov.append(
        el("h3", {}, `${pack.def.name} · ${cards.length} players`),
        grid,
        el("div", { class: "ut-open-acts" }, [
          dupes.length && pack.id !== "starter" ? el("button", {
            class: "btn btn-ghost", onClick: () => {
              // Sell the copies just pulled that the club already had.
              const st = this._store();
              let coins = 0, sold = 0;
              for (const p of dupes) {
                const idx = st.owned.map((o, k) => [o, k]).reverse().find(([o]) => o.p === p.id && !st.squad.slots.includes(o.u));
                if (idx && st.owned.filter(o => o.p === p.id).length > 1) { st.owned.splice(idx[1], 1); coins += sellValue(p); sold++; }
              }
              st.coins += coins; this._bump("sold", sold); this._save(); audioManager.play("coin");
              ov.querySelector(".ut-open-acts .btn-ghost")?.replaceWith(el("span", { class: "ut-note" }, `Sold ${sold} duplicates for ◉ ${formatNumber(coins)}`));
              this._hud();
            },
          }, `Quick sell duplicates (${dupes.length})`) : null,
          el("button", { class: "btn btn-primary", onClick: () => { ov.remove(); done?.(); } }, "Continue"),
        ].filter(Boolean)),
      );
      audioManager.play("coin");
    };
    const walk = () => {
      ov.innerHTML = "";
      ov.classList.add("walkout");
      const steps = [
        () => { const img = el("img", { class: "ut-walk-flag", src: badgeURL(NATION_BY_ID[best.nation]), alt: "" }); return el("div", { class: "ut-walk-step" }, [img, el("span", {}, NATION_BY_ID[best.nation]?.name || "")]); },
        () => el("div", { class: "ut-walk-step" }, [el("b", { class: "ut-walk-pos" }, best.pos)]),
        () => { const club = CLUB_BY_ID[best.club]; return el("div", { class: "ut-walk-step" }, [el("img", { class: "ut-walk-crest", src: badgeURL(club), alt: "" }), el("span", {}, club.name)]); },
      ];
      let k = 0;
      const beams = el("div", { class: `ut-beams ${best.type}` });
      ov.appendChild(beams);
      const next = () => {
        ov.querySelector(".ut-walk-step")?.remove();
        if (k < steps.length) { ov.appendChild(steps[k++]()); audioManager.play("select"); setTimeout(next, 1050); return; }
        const big = cardEl(best, "lg");
        big.classList.add("ut-walk-card");
        ov.append(big, el("p", { class: "ut-open-tip" }, "Tap to continue"));
        audioManager.play("achievement");
        this._confetti(ov);
        stage = 3;
      };
      next();
    };
    ov.addEventListener("click", () => {
      if (stage === 0) {
        stage = 1;
        packNode.classList.add("burst");
        const tone = best.type === "legend" ? "legend" : best.type === "event" ? "event" : best.type === "inform" ? "inform" : best.ovr >= 84 ? "gold" : best.tier;
        ov.appendChild(el("div", { class: `ut-flash ${tone}` }));
        audioManager.play("powerup");
        setTimeout(() => { if (walkout) { stage = 2; walk(); } else revealAll(); }, 650);
      } else if (stage === 3) { stage = 4; revealAll(); }
    });
  }

  _confetti(host) {
    const box = el("div", { class: "ut-confetti" });
    const cols = ["#ffd76a", "#2ee6a6", "#22d3ee", "#ff6ac8", "#ffffff"];
    for (let i = 0; i < 60; i++) box.appendChild(el("i", { style: `left:${Math.random() * 100}%;--c:${cols[i % cols.length]};--d:${(Math.random() * 0.6).toFixed(2)}s;--x:${(Math.random() * 120 - 60).toFixed(0)}px;--r:${(Math.random() * 720 - 360).toFixed(0)}deg` }));
    host.appendChild(box);
    setTimeout(() => box.remove(), 2600);
  }

  // ----------------------------------------------------------- ONLINE ----
  /** Register once; the id and secret token live in your save. */
  async _onlineAuth() {
    const s = this._store();
    if (s.online?.id && s.online?.token) return s.online;
    const r = await online.register(s.club.name, s.club.kit);
    s.online = { id: r.id, token: r.token, sr: r.sr };
    this._save();
    return s.online;
  }

  /** Upload the current XI so other players can face it. */
  async _onlineSync() {
    const s = this._store(), t = this._team();
    const auth = await this._onlineAuth();
    if (t.xi.filter(Boolean).length < 11) return null;
    const r = await online.squad({ id: auth.id, token: auth.token }, {
      name: s.club.name, kit: s.club.kit, formation: s.squad.formation, xi: t.xi.map(p => p.id), rating: t.rating, chem: t.chem.total,
    });
    if (r.name && r.name !== s.club.name) { s.club.name = r.name; this._save(); }
    return r;
  }

  _onlineTab(body) {
    const s = this._store(), t = this._team();
    const status = el("div", { class: "ut-online-card" }, [el("div", { class: "ut-note" }, "Connecting…")]);
    const board = el("div", { class: "ut-lb" });
    const filled = t.xi.filter(Boolean).length === 11;
    put(body,
      el("div", { class: "ut-online-intro" }, [
        el("b", {}, "🌐 Online Rivals"),
        el("span", {}, "Play against the real squads of other players. Your own team is online too — others can challenge it while you're away. Wins raise your rivals rating."),
      ]),
      status,
      el("div", { class: "ut-play" }, [
        el("button", { class: "btn btn-primary btn-lg", disabled: !filled || undefined, onClick: () => this._onlineFind() }, "🔎 Find an opponent"),
      ]),
      el("div", { class: "ut-live" }, [
        el("div", {}, [el("b", {}, "⚡ Live match"), el("span", {}, "Real time against another player: your squad against theirs, both of you on the pitch at once.")]),
        el("div", { class: "ut-play" }, [
          el("button", { class: "btn btn-primary", disabled: !filled || undefined, onClick: () => this._liveQuick() }, "⚡ Quick live match"),
          el("button", { class: "btn btn-ghost", disabled: !filled || undefined, onClick: () => this._liveCreate() }, "Create game"),
          el("button", { class: "btn btn-ghost", disabled: !filled || undefined, onClick: () => this._liveJoinAsk() }, "Join with code"),
        ]),
      ]),
      !filled ? el("p", { class: "ut-warn" }, "Fill all 11 positions in your squad to play online.") : null,
      el("div", { class: "ut-lbl" }, "Leaderboard · top 50"),
      board,
    );
    const fail = (e) => {
      status.innerHTML = "";
      status.append(el("div", { class: "ut-note" }, e?.code === "offline"
        ? "Online play isn't reachable right now. It needs the deployed site (or `npm run dev` locally) and an internet connection."
        : `Online error: ${e?.message || e}`), el("button", { class: "btn btn-ghost btn-sm", onClick: () => this._render() }, "Retry"));
    };
    (async () => {
      try {
        await this._onlineSync();
        const auth = this._store().online;
        const [me, lb] = await Promise.all([online.me(auth), online.leaderboard()]);
        s.online.sr = me.sr; this._save();
        const rk = rivalRank(me.sr);
        status.innerHTML = "";
        status.append(
          el("div", { class: "ut-online-rank" }, [el("span", { class: "ic" }, rk.icon), el("div", {}, [el("b", {}, `${rk.name} · ${me.sr}`), el("small", {}, `#${me.rank} of ${me.total} clubs`)])]),
          el("div", { class: "ut-online-rec" }, [
            el("span", {}, [el("small", {}, "YOUR GAMES"), el("b", {}, `${me.w}W ${me.d}D ${me.l}L`)]),
            el("span", {}, [el("small", {}, "WHEN OTHERS PLAYED YOU"), el("b", {}, `${me.defw}W ${me.defd}D ${me.defl}L`)]),
            el("span", {}, [el("small", {}, "SQUAD ONLINE"), el("b", {}, `${me.rating} · ${me.formation}`)]),
          ]),
        );
        board.innerHTML = "";
        lb.top.forEach((r, i) => {
          const mine = r.id === auth.id;
          board.appendChild(el("div", { class: `ut-lb-row${mine ? " me" : ""}` }, [
            el("b", { class: "pos" }, String(i + 1)),
            el("img", { src: badgeURL(this._clubTeam(r.name, r.kit, `on:${r.id}:${r.kit}`)), alt: "" }),
            el("span", { class: "nm" }, r.name),
            el("small", {}, `${r.w}W ${r.d}D ${r.l}L · ${r.rating}`),
            el("b", { class: "sr" }, `${rivalRank(r.sr).icon} ${r.sr}`),
          ]));
        });
        if (!lb.top.length) board.appendChild(el("p", { class: "ut-note" }, "No clubs yet — you're the first!"));
      } catch (e) { fail(e); }
    })();
  }

  async _onlineFind() {
    const s = this._store();
    try {
      await this._onlineSync();
      const r = await online.find(s.online);
      let opp;
      if (r.opp) {
        const xi = r.opp.xi.map(pid => PLAYERS[pid]).filter(Boolean);
        if (xi.length !== 11) throw new Error("That squad couldn't be loaded — try again.");
        const club = this._clubTeam(r.opp.name, r.opp.kit, `on:${r.opp.id}:${r.opp.kit}`);
        opp = { club, xi, form: r.opp.formation, rating: r.opp.rating, sr: r.opp.sr, human: true, record: `${r.opp.w}W ${r.opp.d}D ${r.opp.l}L` };
      } else {
        // Nobody else online at your level yet: a house rival with a squad like yours.
        const o = this._opponent("friendly");
        opp = { ...o, club: { ...o.club, name: `${o.club.name} (bot)` }, sr: r.botSr, human: false };
      }
      this.pending = { kind: "online", opp, ticket: r.ticket };
      this._prematchOnline();
    } catch (e) {
      this._toastMsg(e?.code === "offline" ? "Online isn't reachable right now." : `Online error: ${e.message}`);
    }
  }

  _prematchOnline() {
    const s = this._store(), t = this._team();
    const { opp } = this.pending;
    s.len ??= 5;
    const lens = [[3, "3 min"], [5, "5 min"], [8, "8 min"]];
    const lenSel = el("div", { class: "ut-seg" }, lens.map(([m, l]) => el("button", { class: s.len === m ? "on" : "", onClick: (e) => { s.len = m; [...e.target.parentNode.children].forEach(b => b.classList.toggle("on", b === e.target)); } }, l)));
    const xiRow = el("div", { class: "ut-xi-row" }, [...opp.xi].sort((a, b) => b.ovr - a.ovr).map(p => cardEl(p, "sm")));
    const side = (name, line1, crest) => el("div", { class: "ut-vs-side" }, [el("img", { src: crest, alt: "" }), el("b", {}, name), el("span", {}, line1)]);
    const myRk = rivalRank(s.online?.sr || 1000), opRk = rivalRank(opp.sr);
    openModal({
      title: opp.human ? "🌐 Online Rivals" : "🌐 Online Rivals · house rival",
      bodyNode: el("div", { class: "ut-vs" }, [
        el("div", { class: "ut-vs-row" }, [
          side(s.club.name, `${myRk.icon} ${s.online?.sr || 1000} · Rating ${t.rating}`, badgeURL(this._userTeam(t).team)),
          el("b", { class: "ut-vs-v" }, "VS"),
          side(opp.club.name, `${opRk.icon} ${opp.sr} · Rating ${opp.rating}${opp.record ? ` · ${opp.record}` : ""}`, badgeURL(opp.club)),
        ]),
        el("div", { class: "ut-lbl" }, `Their XI · ${opp.form}`), xiRow,
        el("p", { class: "ut-note" }, opp.human ? "This is another player's real squad, controlled by the AI. Your result changes your rivals rating." : "No other club near your rating is around yet, so a house rival steps in. It still counts for your rating."),
        el("div", { class: "ut-lbl" }, "Match length"), lenSel,
      ]),
      footerNode: el("div", { class: "modal-foot" }, [
        el("button", { class: "btn btn-ghost", onClick: () => { closeModal(); this._simulate(); } }, "Simulate"),
        el("button", { class: "btn btn-primary", onClick: () => { closeModal(); this._kickoff(); } }, "⚽ Play"),
      ]),
    });
  }

  async _reportOnline(gf, ga) {
    const s = this._store();
    const ticket = this.pending?.ticket;
    const show = (text, cls = "") => { const n = document.querySelector(".ut-online-res"); if (n) { n.textContent = text; n.className = `ut-online-res ${cls}`; } };
    // A simulated result can come back faster than the server accepts one.
    await new Promise(r => setTimeout(r, 3200));
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const r = await online.result(s.online, ticket, gf, ga);
        s.online.sr = r.sr; this._save();
        show(`🌐 Rivals rating ${r.delta >= 0 ? "+" : ""}${r.delta} → ${r.sr} · ${rivalRank(r.sr).icon} ${rivalRank(r.sr).name} · rank #${r.rank}`, r.delta >= 0 ? "up" : "down");
        return;
      } catch (e) {
        if (e.code === "too_fast") { await new Promise(res => setTimeout(res, 1500)); continue; }
        show(e.code === "offline" ? "🌐 Couldn't reach the server — this result wasn't counted online." : `🌐 Result not counted (${e.message}).`, "down");
        return;
      }
    }
  }

  // ------------------------------------------------------------- LIVE -----
  // Real-time matches against another player: your squad against theirs,
  // both of you on the pitch at once. See utLive.js for how it works.
  _livePid() { const s = this._store(); s.livePid ??= [...crypto.getRandomValues(new Uint8Array(10))].map(b => b.toString(16).padStart(2, "0")).join(""); return s.livePid; }

  _liveMyTeam() {
    const s = this._store(), t = this._team();
    if (t.xi.filter(Boolean).length < 11) return null;
    return { name: s.club.name, kit: s.club.kit, formation: s.squad.formation, xi: t.xi.map(p => p.id) };
  }

  /** Builds a match team from a squad description (yours or the other player's). */
  _liveTeam(d) {
    const xi = (d.xi || []).map(pid => PLAYERS[pid]).filter(Boolean);
    if (xi.length !== 11 || !FORMATIONS[d.formation]) return null;
    const chem = chemistry(d.formation, xi);
    const team = { ...this._clubTeam(String(d.name || "Club").slice(0, 20), d.kit | 0, `live:${d.name}:${d.kit}`), r: teamRating(xi) };
    team.lineup = this._lineup(d.formation, xi, chem.per);
    return { team, chem: chem.total, rating: team.r };
  }

  async _liveApi(path, body) {
    const res = await fetch(`/api/live/${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body || {}) });
    if (!(res.headers.get("content-type") || "").includes("json")) throw Object.assign(new Error("offline"), { code: "offline" });
    return res.json();
  }

  _liveUnavailable() { this._toastMsg("Live play isn't reachable right now (needs the deployed site)."); }

  async _liveQuick() {
    if (!this._liveMyTeam()) { this._toastMsg("Fill all 11 positions first."); return; }
    const pid = this._livePid(), name = this._store().club.name;
    let cancelled = false;
    const info = el("p", { class: "chess-search" }, "Looking for a live opponent…");
    openModal({
      title: "⚡ Live match",
      bodyNode: el("div", { class: "chess-searching" }, [el("div", { class: "chess-spinner" }), info, el("small", {}, "Both players need to search at the same time. Or create a game and send the code to a friend.")]),
      onClose: () => { if (!cancelled) { cancelled = true; this._liveApi("cancel", { pid }).catch(() => {}); } },
      footerNode: el("div", { class: "modal-foot" }, [el("button", { class: "btn btn-ghost", onClick: () => closeModal() }, "Cancel")]),
    });
    const t0 = Date.now();
    while (!cancelled) {
      let r;
      try { r = await this._liveApi("quick", { pid, name }); } catch { cancelled = true; closeModal(); this._liveUnavailable(); return; }
      if (cancelled) return;
      if (r.room) { cancelled = true; closeModal(); this._liveOpen({ room: r.room, want: r.color === "w" ? "h" : "g" }); return; }
      const sec = Math.round((Date.now() - t0) / 1000);
      info.textContent = `Looking for a live opponent… ${sec}s`;
      if (sec > 120) { cancelled = true; closeModal(); this._toastMsg("Nobody found — try again, or play a friend with a code."); return; }
      await new Promise(res => setTimeout(res, 1500));
    }
  }

  async _liveCreate() {
    if (!this._liveMyTeam()) { this._toastMsg("Fill all 11 positions first."); return; }
    try { const r = await this._liveApi("create"); this._liveOpen({ room: r.room, want: "h" }); }
    catch { this._liveUnavailable(); }
  }

  _liveJoinAsk() {
    if (!this._liveMyTeam()) { this._toastMsg("Fill all 11 positions first."); return; }
    const input = el("input", { class: "chess-code-input", maxlength: 5, placeholder: "ABCDE", autocapitalize: "characters" });
    const go = () => { const code = input.value.trim().toUpperCase(); if (/^[A-Z0-9]{5}$/.test(code)) { closeModal(); this._liveOpen({ room: code, want: "g" }); } else input.classList.add("bad"); };
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
    openModal({
      title: "⚡ Join a live match",
      bodyNode: el("div", { class: "chess-join" }, [el("p", {}, "Enter the 5-letter code from your friend."), input]),
      footerNode: el("div", { class: "modal-foot" }, [el("button", { class: "btn btn-ghost", onClick: () => closeModal() }, "Cancel"), el("button", { class: "btn btn-primary", onClick: go }, "Join")]),
    });
    setTimeout(() => input.focus(), 50);
  }

  _liveOpen({ room, want }) {
    this._liveClose();
    const s = this._store();
    this.liveSt = { room, role: null, ready: false, sentTeam: false, peerTeam: null, started: false, snaps: new SnapBuffer(100), ctl: { ta: 0, tb: 0 }, sendT: 0, done: false };
    this.live = new LiveSession({ room, pid: this._livePid(), name: s.club.name, want, onMsg: (m) => this._liveMsg(m) });
    const info = el("p", { class: "chess-search" }, "Connecting…");
    this.liveSt.info = info;
    openModal({
      title: "⚡ Live match",
      bodyNode: el("div", { class: "chess-searching" }, [
        el("div", { class: "chess-spinner" }), info,
        el("div", { class: "ut-live-code" }, [el("small", {}, "MATCH CODE"), el("b", {}, room)]),
        el("small", {}, "Send this code to a friend — they join under Online → Live → Join with code."),
      ]),
      onClose: () => { if (!this.liveSt?.started) this._liveClose(); },
      footerNode: el("div", { class: "modal-foot" }, [
        el("button", { class: "btn btn-ghost", onClick: () => { navigator.clipboard?.writeText(room).catch(() => {}); this._toastMsg("Code copied"); } }, "📋 Copy code"),
        el("button", { class: "btn btn-ghost", onClick: () => closeModal() }, "Cancel"),
      ]),
    });
  }

  _liveClose() { this.live?.close(); this.live = null; if (this.liveSt) this.liveSt.done = true; }

  _liveMsg(m) {
    const st = this.liveSt;
    if (!st || st.done) return;
    if (m.t === "seat") {
      st.role = m.you;
      const peer = m.you === "h" ? m.guest : m.host;
      if (st.info) st.info.textContent = m.ready ? `Opponent: ${peer} — getting the teams out…` : "Waiting for your opponent…";
      if (m.ready && !st.ready) { st.ready = true; this.live.send({ t: "team", team: this._liveMyTeam() }); }
      if (!m.ready) st.ready = false;
      return;
    }
    if (m.t === "team") {
      st.peerTeam = m.team;
      if (st.role === "h" && !st.started) { const minutes = this._store().len || 5; this.live.send({ t: "start", minutes }); this._liveKickoff(minutes); }
      return;
    }
    if (m.t === "start" && st.role === "g" && !st.started) { this._liveKickoff(m.minutes); return; }
    if (m.t === "s" && st.role === "g") { st.snaps.push(m.s); return; }
    if (m.t === "in" && st.role === "h" && st.remote) { st.remote.feed(m); return; }
    if (m.t === "left" || m.t === "disconnected") {
      // The host leaving right after the final whistle is the normal end.
      if (st.started && this.match && !st.over) this._liveOver(!(st.role === "g" && st.snaps.last?.fin));
      else if (!st.started) { if (st.info) st.info.textContent = "Your opponent left. Waiting for someone else…"; st.ready = false; }
    }
  }

  _liveKickoff(minutes) {
    const st = this.liveSt;
    const mine = this._liveTeam(this._liveMyTeam()), peer = this._liveTeam(st.peerTeam || {});
    if (!mine || !peer) { this._toastMsg("The other squad couldn't be loaded."); this._liveClose(); closeModal(); return; }
    const host = st.role === "h" ? mine : peer, guest = st.role === "h" ? peer : mine;
    const [hk, gk] = pickKits(host.team, guest.team);
    st.started = true;
    closeModal();
    st.remote = new RemoteInput();
    this.match = new Match({
      user: host.team, cpu: guest.team, userKit: hk, cpuKit: gk, userHome: true, minutes: Math.max(2, Math.min(10, minutes | 0 || 5)),
      difficulty: "Pro", input: this.input, remote: st.remote, label: "⚡ Live",
    });
    if (st.role === "g") this.match.viewSide = 1;
    this.pending = { kind: "live", opp: { club: (st.role === "h" ? guest : host).team }, chem: mine.chem };
    this._setMode("match");
    this._toastMsg(st.role === "h" ? "You attack → (right)" : "You attack ← (left)");
  }

  _liveStep(dt) {
    const st = this.liveSt, m = this.match;
    if (st.role === "h") {
      m.update(dt);
      st.sendT -= dt;
      if (st.sendT <= 0 || m.finished) { st.sendT = 0.05; this.live?.send({ t: "s", s: m.snapshot() }); }
      if (m.finished) this._liveOver(false);
    } else {
      st.sendT -= dt;
      if (st.sendT <= 0) { st.sendT = 0.05; this.live?.send(readControls(this.input, st.ctl)); }
      const smp = st.snaps.sample();
      if (smp) m.applySnapshot(smp.a, smp.b, smp.f);
      m.viewStep(dt);
      if (st.snaps.last?.fin) this._liveOver(false);
    }
  }

  _liveOver(forfeit) {
    const st = this.liveSt;
    if (st.over) return;
    st.over = true;
    const me = st.role === "h" ? 0 : 1;
    if (st.role === "g" && st.snaps.last) this.match.applySnapshot(st.snaps.last);
    let gf = this.match.score[me], ga = this.match.score[1 - me];
    const scorers = st.role === "h" ? (this.match.result.events || []).filter(e => e.side === 0).map(e => `${e.name || "#" + e.num} ${e.min}'`) : [];
    this.match = null;
    this._setMode("hub");
    // Leave the line open a moment so the final snapshot reaches the guest.
    const sess = this.live; this.live = null; st.done = true;
    setTimeout(() => sess?.close(), st.role === "h" ? 2500 : 0);
    if (forfeit && gf <= ga) { gf = ga + 1; scorers.push("(opponent left — win by forfeit)"); }
    this._finish(gf, ga, scorers, true);
  }

  // ------------------------------------------------------------ EVENT ----
  /** This event's progress, reset when a new 14-day event begins. */
  _event() {
    const s = this._store();
    const ev = currentEvent();
    if (!s.ev || s.ev.index !== ev.index) s.ev = { index: ev.index, xp: 0, elite: false, got: { free: [], elite: [] }, c: {}, ch: [] };
    const st = s.ev;
    st.tok ??= 0; st.cal ??= { n: 0, last: null }; st.sbc ??= {}; st.bought ??= [];
    // One bracket per cup. Saves from before several cups move their single cup over.
    st.cups ??= {};
    if (st.cup) { st.cups.main ??= st.cup; delete st.cup; }
    for (const id of ev.cups) st.cups[id] ??= { round: 0, won: 0, best: 0 };
    PACKS.event.name = `${ev.theme.name} Pack`;
    PACKS.eventplus.name = `${ev.theme.name} Pack+`;
    PACKS.event.style = PACKS.eventplus.style = `event ev-${ev.theme.id}`;
    return { ev, st: s.ev };
  }
  _evXp(n) {
    const { st } = this._event();
    const before = Math.floor(st.xp / XP_PER_LEVEL);
    st.xp = Math.min(currentEvent().levels * XP_PER_LEVEL, st.xp + n);
    const after = Math.floor(st.xp / XP_PER_LEVEL);
    if (after > before) { this._levelUp = after; st.tok += (after - before) * TOKEN_GAIN.level; }
  }
  _evTok(n) { this._event().st.tok += n; }
  _tokName() { return TOKENS[currentEvent().theme.id]; }
  _evCount(key, n) { const { st } = this._event(); st.c[key] = (st.c[key] || 0) + n; }
  /** The running mini event and its progress (reset when the next one starts). */
  _mini() {
    const { st } = this._event();
    const m = currentMini();
    if (!st.mini || st.mini.key !== m.key) st.mini = { key: m.key, c: {}, got: [] };
    return { ...m, st: st.mini };
  }
  _miniCount(key, n) { const { st } = this._mini(); st.c[key] = (st.c[key] || 0) + n; }
  _miniBoost(k) { return this._mini().def.boost[k]; }
  _evLevel() { const { ev, st } = this._event(); return Math.min(ev.levels, Math.floor(st.xp / XP_PER_LEVEL)); }
  _evClaimable() {
    const { ev, st } = this._event();
    const lv = this._evLevel();
    let n = 0;
    for (const L of ev.pass) if (L.lv <= lv) { if (!st.got.free.includes(L.lv)) n++; if (st.elite && !st.got.elite.includes(L.lv)) n++; }
    for (const c of CHALLENGES) if ((st.c[c.key] || 0) >= c.goal && !st.ch.includes(c.id)) n++;
    if (this._calReady()) n++;
    n += (this._store().pendingIcon || 0) + (this._store().pendingHead || 0);
    const { def, st: ms } = this._mini();
    def.tasks.forEach((t, i) => { if ((ms.c[t.key] || 0) >= t.goal && !ms.got.includes(i)) n++; });
    return n;
  }

  // The event screen has five parts: pass, cup, shop, tasks and the card album.
  _eventTab(body) {
    const s = this._store();
    const { ev, st } = this._event();
    const lv = this._evLevel();
    const into = st.xp - lv * XP_PER_LEVEL;
    const t = ev.theme, T = this._tokName();
    this.evTab ??= "pass";
    const head = el("div", { class: `ut-ev-head ev-${t.id}`, style: `--e1:${t.colors[0]};--e2:${t.colors[1]};--e3:${t.colors[2]}` }, [
      el("div", { class: "ut-ev-fx" }),
      el("div", { class: "ut-ev-title" }, [
        el("span", { class: "ic" }, t.icon),
        el("div", {}, [el("b", {}, t.name), el("small", {}, `${ev.days}-day event · ends in ${timeLeft(ev.left)}`)]),
        el("div", { class: "ut-ev-tok" }, [el("span", {}, T.icon), el("b", {}, formatNumber(st.tok)), el("small", {}, T.name)]),
      ]),
      el("div", { class: "ut-ev-lv" }, [
        el("div", { class: "ut-ev-badge" }, [el("small", {}, "LEVEL"), el("b", {}, String(lv))]),
        el("div", { class: "ut-ev-xp" }, [
          el("div", { class: "ut-bar big" }, [el("i", { style: `width:${lv >= ev.levels ? 100 : (into / XP_PER_LEVEL) * 100}%` })]),
          el("small", {}, lv >= ev.levels ? "Pass complete!" : `${into}/${XP_PER_LEVEL} XP to level ${lv + 1}`),
        ]),
        st.elite ? el("div", { class: "ut-ev-elite on" }, "👑 Elite")
          : el("button", {
            class: "btn btn-primary btn-sm ut-ev-elite", disabled: s.coins < ev.elite || undefined,
            onClick: async () => {
              const ok = await confirmModal({ title: "Elite Pass", message: `Unlock the Elite track for ${t.name} for ◉ ${formatNumber(ev.elite)}? You get every Elite reward up to your level straight away, and more special cards.`, confirmLabel: "Unlock" });
              if (!ok || s.coins < ev.elite) return;
              s.coins -= ev.elite; st.elite = true; this._save(); audioManager.play("achievement"); this._render();
            },
          }, `👑 Elite · ◉ ${formatNumber(ev.elite)}`),
      ]),
    ]);
    const calDot = this._calReady() ? " •" : "";
    const tabs = el("div", { class: "ut-evtabs" }, [["pass", "🎫 Pass"], ["cup", ev.cups.length > 1 ? `🏆 Cups ×${ev.cups.length}` : "🏆 Cup"], ["shop", `${T.icon} Shop`], ["mini", `⏱ Mini${this._miniReady() ? " •" : ""}`], ["tasks", `📅 Tasks${calDot}`], ["cards", "🃏 Album"]].map(([k, l]) =>
      el("button", { class: this.evTab === k ? "on" : "", onClick: () => { this.evTab = k; audioManager.play("select"); this._render(); } }, l)));
    const nx = ev.next, nt = nx.theme;
    const next = el("div", { class: `ut-ev-next ev-${nt.id}`, style: `--e1:${nt.colors[0]};--e2:${nt.colors[1]};--e3:${nt.colors[2]}` }, [
      el("span", { class: "ic" }, nt.icon),
      el("div", {}, [el("b", {}, `Next: ${nt.name}`), el("small", {}, `${nx.days} days · starts in ${timeLeft(nx.start - Date.now())} · ${eventCards(nt.id).length} special cards`)]),
      el("button", { class: "btn btn-ghost btn-sm", style: "margin-left:auto", onClick: () => this._evPreview(nt) }, "Preview"),
    ]);
    put(body, head, next, tabs);
    const part = el("div", { class: "ut-evpart" });
    body.appendChild(part);
    ({ pass: () => this._evPass(part), cup: () => this._evCup(part), shop: () => this._evShop(part), tasks: () => this._evTasks(part), mini: () => this._evMini(part), cards: () => this._evCards(part) }[this.evTab] || (() => this._evPass(part)))();
    if (this._levelUp) { this._toastMsg(`${t.icon} Level ${this._levelUp} reached! +${TOKEN_GAIN.level} ${T.name}`); this._levelUp = null; }
  }

  _evPass(part) {
    const { ev, st } = this._event();
    const lv = this._evLevel();
    const track = el("div", { class: "ut-pass" });
    for (const L of ev.pass) {
      const reached = L.lv <= lv;
      const cell = (kind) => {
        const r = L[kind], got = st.got[kind].includes(L.lv);
        const locked = kind === "elite" && !st.elite;
        const special = /^(pick|head|icon)/.test(r);
        return el("button", {
          class: `ut-pass-cell ${kind}${got ? " got" : reached && !locked ? " ready" : ""}${locked ? " locked" : ""}${special ? " special" : ""}`,
          disabled: got || !reached || locked || undefined,
          onClick: () => { st.got[kind].push(L.lv); const name = this._reward(r); this._save(); audioManager.play("achievement"); if (!/^(pick|head|icon)/.test(r)) { this._toastMsg(`Level ${L.lv}: ${name}`); this._render(); } },
        }, [el("span", { class: "rw" }, this._passIcon(r)), el("small", {}, got ? "✔" : locked ? "🔒" : this._passLabel(r))]);
      };
      track.appendChild(el("div", { class: `ut-pass-col${L.lv === lv + 1 ? " next" : ""}${reached ? " reached" : ""}${L.lv % 5 === 0 ? " big" : ""}` }, [cell("elite"), el("b", { class: "n" }, String(L.lv)), cell("free")]));
    }
    const claimAll = ev.pass.filter(L => L.lv <= lv && ((!st.got.free.includes(L.lv) && !/^(pick|head|icon)/.test(L.free)) || (st.elite && !st.got.elite.includes(L.lv) && !/^(pick|head|icon)/.test(L.elite))));
    put(part,
      el("div", { class: "ut-lbl" }, `Pass · ${ev.levels} levels · Elite rewards on top, free below · XP from matches, wins, goals, packs and objectives`),
      track,
      claimAll.length ? el("button", {
        class: "btn btn-primary btn-sm", onClick: () => {
          let n = 0;
          for (const L of claimAll) {
            if (!st.got.free.includes(L.lv) && !/^(pick|head|icon)/.test(L.free)) { st.got.free.push(L.lv); this._reward(L.free); n++; }
            if (st.elite && !st.got.elite.includes(L.lv) && !/^(pick|head|icon)/.test(L.elite)) { st.got.elite.push(L.lv); this._reward(L.elite); n++; }
          }
          this._save(); audioManager.play("achievement"); this._toastMsg(`Claimed ${n} rewards`); this._render();
        },
      }, `Claim all (${claimAll.length} levels)`) : null,
      el("p", { class: "ut-note" }, `Card picks (🃏), headliners (⭐)${ev.pass.some(L => L.free === "icon" || L.elite === "icon") ? ` and Icons (${ev.theme.icon})` : ""} are claimed one by one — you choose the card.`),
    );
    requestAnimationFrame(() => { const nx = track.querySelector(".next") || track.lastChild; track.scrollLeft = Math.max(0, nx.offsetLeft - track.clientWidth / 2); });
  }

  // --- Event Cups -----------------------------------------------------------
  /** The cup being looked at / played (an id from this event's cups). */
  _cupId() {
    const { ev } = this._event();
    if (!ev.cups.includes(this.cupId)) this.cupId = ev.cups[0];
    return this.cupId;
  }
  _cupDef(id = this._cupId()) {
    const t = currentEvent().theme, d = CUPS[id];
    return { ...d, title: id === "main" ? `${t.name} Cup` : d.name };
  }
  _cupLocked(id) {
    const { st } = this._event(), need = CUPS[id].needs;
    return need && !(st.cups[need]?.won > 0) ? this._cupDef(need).title : null;
  }

  _evCup(part) {
    const { ev, st } = this._event();
    const t = ev.theme, T = this._tokName();
    const id = this._cupId(), def = this._cupDef(id), cup = st.cups[id], R = def.rounds;
    const locked = this._cupLocked(id);
    const filled = this._xi().filter(Boolean).length === 11;
    const picker = ev.cups.length > 1 ? el("div", { class: "ut-cup-pick" }, ev.cups.map(cid => {
      const d = this._cupDef(cid), c = st.cups[cid], lk = this._cupLocked(cid);
      return el("button", { class: `ut-cup-tab${cid === id ? " on" : ""}${lk ? " locked" : ""}`, onClick: () => { this.cupId = cid; audioManager.play("select"); this._render(); } }, [
        el("span", { class: "ic" }, lk ? "🔒" : d.icon), el("b", {}, d.name),
        el("small", {}, lk ? `Win the ${lk}` : `${d.rounds.length} rounds · ${c.won ? `won ${c.won}×` : c.round ? `round ${c.round + 1}` : "not won yet"}`),
      ]);
    })) : null;
    const bracket = el("div", { class: "ut-cup" }, R.map((r, i) => el("div", { class: `ut-cup-step${i < cup.round ? " won" : i === cup.round ? " now" : ""}` }, [
      el("span", { class: "n" }, i < cup.round ? "✔" : String(i + 1)),
      el("div", {}, [el("b", {}, r.name), el("small", {}, `vs ${cupTeam(t.id, id, i)} · ${r.events ? `${r.events} event card${r.events > 1 ? "s" : ""}${r.icons ? `, ${r.icons} Icon${r.icons > 1 ? "s" : ""}` : ""}${r.heads ? ` with headliners` : ""} · ` : ""}rating +${r.boost} · AI ${r.label}`)]),
    ])));
    const prize = def.prize === "icon" ? `a ${t.name} Icon pick` : def.prize === "head" ? "a headliner pick" : `an ${PACKS[def.prize].name}`;
    const s = this._store();
    put(part,
      s.pendingIcon ? el("button", { class: "btn btn-primary btn-lg ut-icon-claim", onClick: () => { s.pendingIcon--; this._save(); this._pickEventCard(true, true); } }, `${t.icon} Choose your cup Icon${s.pendingIcon > 1 ? ` (${s.pendingIcon})` : ""}`) : null,
      s.pendingHead ? el("button", { class: "btn btn-primary btn-lg ut-icon-claim", onClick: () => { s.pendingHead--; this._save(); this._pickEventCard(true); } }, `⭐ Choose your cup headliner${s.pendingHead > 1 ? ` (${s.pendingHead})` : ""}`) : null,
      picker,
      el("div", { class: `ut-cup-head ev-${t.id}`, style: `--e1:${t.colors[0]};--e2:${t.colors[1]};--e3:${t.colors[2]}` }, [
        el("span", { class: "trophy" }, def.icon),
        el("div", {}, [el("b", {}, def.title), el("small", {}, `${def.text} Lifted ${cup.won}× this event.`)]),
      ]),
      bracket,
      el("div", { class: "ut-play" }, [
        locked ? el("button", { class: "btn btn-ghost btn-lg", disabled: true }, `🔒 Win the ${locked} first`)
          : el("button", { class: "btn btn-primary btn-lg", disabled: !filled || undefined, onClick: () => { this.cupId = id; this._prematch("cup"); } }, `⚽ Play the ${R[cup.round].name}`),
      ]),
      el("p", { class: "ut-note" }, `Each round won: ${T.icon} ${TOKEN_GAIN.cupRound} + event XP. Win the final: ${prize} + ${T.icon} ${TOKEN_GAIN.cupWin}. Lose and the cup starts again from round 1.`),
    );
  }

  _cupOpponent() {
    const { ev, st } = this._event();
    const id = this._cupId(), def = this._cupDef(id), round = st.cups[id].round;
    const r = def.rounds[round];
    const base = this._opponent("friendly");
    const target = this._team().rating + r.boost;
    const xi = FORMATIONS["4-3-3"].map(([pos]) => {
      const pool = PLAYERS.filter(p => p.type === "base" && p.pos === pos && Math.abs(p.ovr - target) <= 3);
      const pool2 = pool.length ? pool : PLAYERS.filter(p => p.type === "base" && fits(p, pos));
      return pool2[Math.floor(Math.random() * pool2.length)];
    });
    // The later rounds field event cards of this event.
    // Event cards stay within reach of your level (at most 6 above the
    // target), so the final is hard for every squad, not impossible for weak ones.
    const evs = eventCards(ev.theme.id).filter(p => p.ovr <= target + 6 && p.variant !== "icon").sort(() => Math.random() - 0.5);
    // Storm Cup sides are led by Thunderstruck Icons — the ones within 10 of your level when there are any.
    const allIcons = eventCards(ev.theme.id).filter(p => p.variant === "icon").sort(() => Math.random() - 0.5);
    const near = allIcons.filter(p => p.ovr <= target + 10);
    const icons = (near.length >= (r.icons || 0) ? near : allIcons.sort((a, b) => a.ovr - b.ovr)).slice(0, r.icons || 0);
    // The final brings headliners; earlier rounds the regular event cards.
    const order = [...icons, ...evs.filter(p => p.headliner).slice(0, r.heads || 0), ...evs.filter(p => !p.headliner)];
    let placed = 0;
    FORMATIONS["4-3-3"].forEach(([pos], i) => {
      if (placed >= r.events + (r.icons || 0)) return;
      const c = order.find(p => (p.pos === pos || (pos !== "GK" && fits(p, pos))) && !xi.includes(p));
      if (c) { xi[i] = c; placed++; }
    });
    const k = (round + ev.index + id.length) % KITS.length;
    const club = this._clubTeam(cupTeam(ev.theme.id, id, round), k, `cup:${ev.theme.id}:${id}:${round}`);
    // Cup bots play as a unit (full chemistry from the semis) and get a lift on every stat.
    return { ...base, club, xi, form: "4-3-3", rating: teamRating(xi) + Math.round(r.bonus / 2), bonus: r.bonus, chemFull: round >= def.rounds.length - 2, diff: r.diff, cupId: id };
  }
  /** The round being played in the cup a match belongs to. */
  _cupRound(id = this._cupId()) { const def = this._cupDef(id); return def.rounds[this._event().st.cups[id].round]; }

  /** Bank a cup round; returns the line shown on the result card. */
  _cupResult(gf, ga, id = this._cupId()) {
    const { st } = this._event();
    const def = this._cupDef(id), R = def.rounds;
    const cup = st.cups[id], T = this._tokName();
    let through = gf > ga, pens = "";
    if (gf === ga) {
      through = Math.random() < (R[cup.round].pens ?? 0.5);
      pens = through ? " — won on penalties!" : " — lost on penalties.";
    }
    const round = R[cup.round].name;
    if (!through) { cup.round = 0; return `${def.icon} Out in the ${round}${pens} The ${def.title} starts again from round 1.`; }
    const fever = this._miniBoost("cup") || 1;
    this._evTok(TOKEN_GAIN.cupRound * fever); this._evXp(250);
    this._miniCount("cupWin", 1);
    cup.best = Math.max(cup.best, cup.round + 1);
    if (cup.round === R.length - 1) {
      cup.round = 0; cup.won++;
      this._evTok(TOKEN_GAIN.cupWin * fever);
      this._miniCount("cupTitle", 1);
      this._evXp(600 + (R.length - 3) * 200);
      let prize;
      if (def.prize === "icon") { this._store().pendingIcon = (this._store().pendingIcon || 0) + 1; prize = `a ${currentEvent().theme.name} Icon pick`; }
      else if (def.prize === "head") { this._store().pendingHead = (this._store().pendingHead || 0) + 1; prize = "a headliner pick"; }
      else { this._store().packs.push(def.prize); prize = PACKS[def.prize].name; }
      return `${def.icon} ${def.title.toUpperCase()} WINNERS${pens} ${prize} + ${T.icon} ${TOKEN_GAIN.cupRound + TOKEN_GAIN.cupWin}!`;
    }
    cup.round++;
    if (cup.round === R.length - 1) this._miniCount("cupFinal", 1);
    return `${def.icon} Through to the ${R[cup.round].name}${pens} +${T.icon} ${TOKEN_GAIN.cupRound}`;
  }

  // --- Event shop ----------------------------------------------------------
  _evShop(part) {
    const s = this._store();
    const { ev, st } = this._event();
    const T = this._tokName();
    const owned = new Set(s.owned.map(o => o.p));
    const buy = (price, what, fn) => {
      if (st.tok < price) return;
      st.tok -= price; fn(); this._save(); audioManager.play("coin");
      if (what) this._toastMsg(`Bought: ${what}`);
    };
    const item = (icon, name, note, price, fn) => el("div", { class: "ut-shop-item" }, [
      el("span", { class: "ic" }, icon), el("div", { class: "tx" }, [el("b", {}, name), el("small", {}, note)]),
      el("button", { class: "btn btn-primary btn-sm", disabled: st.tok < price || undefined, onClick: () => fn(price) }, `${T.icon} ${formatNumber(price)}`),
    ]);
    const packs = el("div", { class: "ut-shop" }, [
      item(ev.theme.icon, PACKS.event.name, "6 players · 30% event card", SHOP_PRICE.event, (pr) => buy(pr, null, () => { s.packs.push("event"); this._openOwned("event"); })),
      item(ev.theme.icon, PACKS.eventplus.name, "Event card guaranteed", SHOP_PRICE.eventplus, (pr) => buy(pr, null, () => { s.packs.push("eventplus"); this._openOwned("eventplus"); })),
      item("🎁", PACKS.raregold.name, "6 rare gold players", SHOP_PRICE.raregold, (pr) => buy(pr, PACKS.raregold.name, () => { s.packs.push("raregold"); this._render(); })),
      item("◉", "2,500 coins", "Swap event currency for coins", SHOP_PRICE.coins, (pr) => buy(pr, "◉ 2,500", () => { s.coins += 2500; this._render(); })),
    ]);
    const grid = el("div", { class: "ut-grid ut-shop-cards" });
    const { cards, locked } = shopEventCards(ev.theme.id);
    const shopCard = (p) => {
      const price = p.variant === "icon" ? SHOP_PRICE.icon : p.headliner ? SHOP_PRICE.head : p.variant === "hero" ? SHOP_PRICE.hero : p.variant === "rising" ? SHOP_PRICE.rising : SHOP_PRICE.card;
      const wrap = el("div", { class: "ut-shop-card" }, [
        cardEl(p, "md", { badge: owned.has(p.id) ? "OWNED" : p.variant === "icon" ? "ICON" : p.headliner ? "HEADLINER" : null }),
        el("button", {
          class: `btn btn-sm ${st.tok >= price ? "btn-primary" : "btn-ghost"}`, disabled: st.tok < price || undefined,
          onClick: async () => {
            const ok = await confirmModal({ title: "Buy event card", message: `Buy ${p.name} (${p.ovr} ${p.pos}) for ${T.icon} ${formatNumber(price)} ${T.name}?`, confirmLabel: "Buy" });
            if (!ok || st.tok < price) return;
            st.tok -= price; st.bought.push(p.id); this._save();
            this._openPack({ id: "pick", def: { name: `${ev.theme.name} card`, style: `event ev-${ev.theme.id}`, count: 1 } }, [p.id], () => this._render());
          },
        }, `${T.icon} ${formatNumber(price)}`),
      ]);
      return wrap;
    };
    put(part,
      el("div", { class: "ut-shop-bal" }, [el("span", {}, T.icon), el("b", {}, formatNumber(st.tok)), el("small", {}, `${T.name} · earned from matches, wins, goals, the cup, challenges, the calendar and pass levels`)]),
      el("div", { class: "ut-lbl" }, "Packs & coins"), packs,
      el("div", { class: "ut-lbl" }, "Pick the exact card you want"),
      locked.length ? el("p", { class: "ut-note ut-shop-lock" }, `🔒 The best ${ev.theme.name} cards (${locked.length}, every card rated ${locked[locked.length - 1].ovr}+) can't be bought — pull them from packs, or earn them in the pass, the calendar and the cups.`) : null,
      grid,
    );
    this._lazyGrid(grid, cards, shopCard, 24, 24);
  }

  // --- Calendar, challenges, event SBCs ------------------------------------
  _calReady() {
    const { ev, st } = this._event();
    return st.cal.n < ev.calendar.length && st.cal.last !== todayKey();
  }

  _evTasks(part) {
    const { ev, st } = this._event();
    const T = this._tokName();
    const cal = el("div", { class: "ut-cal" }, ev.calendar.map((r, i) => {
      const got = i < st.cal.n, today = i === st.cal.n && this._calReady();
      return el("button", {
        class: `ut-cal-day${got ? " got" : today ? " today" : ""}${r === "head" || r === "icon" || r === "eventplus" ? " big" : ""}`, disabled: !today || undefined,
        onClick: () => {
          st.cal.n++; st.cal.last = todayKey();
          this._evTok(TOKEN_GAIN.login);
          const name = this._reward(r);
          this._save(); audioManager.play("achievement");
          if (r !== "head" && r !== "icon") { this._toastMsg(`Day ${i + 1}: ${name} + ${T.icon} ${TOKEN_GAIN.login}`); this._render(); }
        },
      }, [el("small", {}, `Day ${i + 1}`), el("span", { class: "rw" }, got ? "✔" : this._passIcon(r)), el("i", {}, this._passLabel(r))]);
    }));
    const chall = el("div", { class: "ut-tasks" }, CHALLENGES.map(c => {
      const v = Math.min(c.goal, st.c[c.key] || 0), done = v >= c.goal, claimed = st.ch.includes(c.id);
      return el("div", { class: `ut-task${claimed ? " claimed" : done ? " done" : ""}` }, [
        el("div", { class: "tx" }, [el("b", {}, c.text), el("div", { class: "ut-bar" }, [el("i", { style: `width:${(v / c.goal) * 100}%` })]), el("small", {}, `${v}/${c.goal} · +${c.xp} XP · ${T.icon} ${TOKEN_GAIN.challenge} · ${this.rewardName(c.reward)}`)]),
        claimed ? el("span", { class: "ok" }, "✔") : el("button", { class: "btn btn-primary btn-sm", disabled: !done || undefined, onClick: () => { st.ch.push(c.id); this._evXp(c.xp); this._evTok(TOKEN_GAIN.challenge); const got = this._reward(c.reward); this._save(); audioManager.play("achievement"); this._toastMsg(`+${c.xp} XP · ${got}`); this._render(); } }, "Claim"),
      ]);
    }));
    const sbcs = el("div", { class: "ut-tasks" }, EVENT_SBCS.map(c => {
      const times = st.sbc[c.id] || 0, left = c.repeat - times;
      return el("div", { class: `ut-task sbc${left <= 0 ? " claimed" : ""}` }, [
        el("div", { class: "tx" }, [el("b", {}, c.name), el("small", {}, `${c.text} → ${this.rewardName(c.reward)} · ${left > 0 ? `${left} left` : "done"}`)]),
        left <= 0 ? el("span", { class: "ok" }, "✔") : el("button", {
          class: "btn btn-ghost btn-sm", onClick: () => this._sbcPick(c, () => {
            st.sbc[c.id] = times + 1;
            this._evTok(TOKEN_GAIN.sbc);
            const got = this._reward(c.reward);
            this._save(); audioManager.play("achievement");
            if (c.reward !== "head") { this._toastMsg(`${c.name}: ${got} + ${T.icon} ${TOKEN_GAIN.sbc}`); this._render(); }
          }),
        }, "Build"),
      ]);
    }));
    void ev;
    put(part,
      el("div", { class: "ut-lbl" }, `Login calendar · one day per visit · ${st.cal.n}/${ev.calendar.length}`), cal,
      el("div", { class: "ut-lbl" }, "Event challenges"), chall,
      el("div", { class: "ut-lbl" }, "Event squad-building challenges"), sbcs,
    );
    void ev;
  }

  _miniReady() {
    const { def, st } = this._mini();
    return def.tasks.some((t, i) => (st.c[t.key] || 0) >= t.goal && !st.got.includes(i));
  }

  /** The mini event: a 2-day challenge inside the event, with its own card. */
  _evMini(part) {
    const s = this._store();
    const { ev } = this._event();
    const m = this._mini(), t = ev.theme;
    const cards = miniCards(t.id);
    const owned = new Set(s.owned.map(o => o.p));
    const card = cards[m.k];
    const tasks = el("div", { class: "ut-tasks" }, m.def.tasks.map((task, i) => {
      const v = Math.min(task.goal, m.st.c[task.key] || 0), done = v >= task.goal, got = m.st.got.includes(i);
      const locked = task.reward === "mini" && !m.st.got.includes(0);
      return el("div", { class: `ut-task${got ? " claimed" : done ? " done" : ""}${task.reward === "mini" ? " mini" : ""}` }, [
        el("div", { class: "tx" }, [el("b", {}, task.text), el("div", { class: "ut-bar" }, [el("i", { style: `width:${(v / task.goal) * 100}%` })]), el("small", {}, `${v}/${task.goal} · ${this.rewardName(task.reward)}${locked ? " · claim the first task first" : ""}`)]),
        got ? el("span", { class: "ok" }, "✔") : el("button", {
          class: "btn btn-primary btn-sm", disabled: !done || locked || undefined,
          onClick: () => { m.st.got.push(i); this._evXp(150); const name = this._reward(task.reward); this._save(); audioManager.play("achievement"); if (task.reward !== "mini") { this._toastMsg(`${m.def.name}: ${name}`); this._render(); } },
        }, "Claim"),
      ]);
    }));
    const head = el("div", { class: `ut-mini-head ev-${t.id}`, style: `--e1:${t.colors[0]};--e2:${t.colors[1]};--e3:${t.colors[2]}` }, [
      el("span", { class: "ic" }, m.def.icon),
      el("div", { class: "tx" }, [
        el("small", {}, `MINI EVENT ${m.k + 1}/${MINI_EVENTS.length} · ${timeLeft(m.left)} left`),
        el("b", {}, m.def.name),
        el("span", {}, `Bonus: ${m.def.text}`),
      ]),
      card ? cardEl(card, "md", { badge: owned.has(card.id) ? "OWNED" : "REWARD" }) : null,
    ]);
    const now = Date.now();
    const sched = el("div", { class: "ut-mini-sched" }, MINI_EVENTS.map((d, i) => {
      const c = cards[i];
      const state = i < m.k ? "past" : i === m.k ? "now" : "next";
      const startIn = ev.start + i * m.span * 86400000 - now;
      return el("div", { class: `ut-mini-day ${state}` }, [
        el("span", { class: "ic" }, d.icon),
        el("b", {}, d.name),
        el("small", {}, state === "now" ? "Now" : state === "past" ? (c && owned.has(c.id) ? "✔ Card won" : "Over") : `In ${timeLeft(startIn)}`),
        c ? el("i", {}, `${c.short} ${c.ovr}`) : null,
      ]);
    }));
    put(part, head, el("div", { class: "ut-lbl" }, "Tasks · the last one pays the mini event card"), tasks, el("div", { class: "ut-lbl" }, `All ${MINI_EVENTS.length} mini events of ${t.name}`), sched);
  }

  /** A look at the next event's best cards. */
  _evPreview(t) {
    const cards = eventCards(t.id);
    const top = [...cards.filter(p => p.variant === "icon"), ...cards.filter(p => p.headliner)].sort((a, b) => b.ovr - a.ovr);
    const grid = el("div", { class: "ut-grid ut-ev-cards" }, top.map(p => cardEl(p, "md", { badge: p.variant === "icon" ? "ICON" : "HEADLINER" })));
    const cups = currentEvent(currentEvent().end + 1000).theme.id === t.id ? currentEvent(currentEvent().end + 1000) : null;
    openModal({
      title: `${t.icon} Coming next: ${t.name}`,
      bodyNode: el("div", {}, [
        el("p", { class: "ut-note" }, `${cards.length} special cards${cards.some(p => p.variant === "icon") ? `, including ${cards.filter(p => p.variant === "icon").length} ${t.name} Icons with full Icon chemistry` : ""}.${cups ? ` ${cups.levels}-level pass · ${cups.cups.length} cup${cups.cups.length > 1 ? "s" : ""} · ${cups.days} days.` : ""}`),
        grid,
      ]),
    });
  }

  _evCards(part) {
    const s = this._store();
    const { ev } = this._event();
    const cards = eventCards(ev.theme.id);
    const owned = new Set(s.owned.map(o => o.p));
    const n = cards.filter(p => owned.has(p.id)).length;
    put(part, el("div", { class: "ut-album" }, [el("b", {}, `${n}/${cards.length}`), el("div", { class: "ut-bar big" }, [el("i", { style: `width:${(n / cards.length) * 100}%` })]), el("small", {}, `${ev.theme.name} cards collected — only during this event`)]));
    const notes = { icon: `Legends in a ${ev.theme.name} card · full Icon chemistry · ${ev.cups.some(c => CUPS[c].prize === "icon") ? "pass, cups, calendar, shop" : "pass, calendar, packs"}`, star: "The regular event cards · packs, pass, shop and the cups", rising: "Young talents with a big upgrade · packs and shop", hero: "Legends back for the event · rare in packs, shop", mini: "Only from finishing a mini event" };
    for (const v of ["star", "icon", "rising", "hero", "mini"]) {
      const list = cards.filter(p => (p.variant || "star") === v).sort((a, b) => b.ovr - a.ovr);
      if (!list.length) continue;
      const have = list.filter(p => owned.has(p.id)).length;
      const grid = el("div", { class: "ut-grid ut-ev-cards" });
      put(part, el("div", { class: "ut-lbl" }, `${ev.theme.name} ${EVENT_VARIANTS[v].name} · ${have}/${list.length} · ${notes[v]}`), grid);
      this._lazyGrid(grid, list, (p) => {
        const has = owned.has(p.id);
        const c = cardEl(p, "md", { badge: has ? "OWNED" : p.variant === "icon" ? "ICON" : p.headliner ? "HEADLINER" : null });
        if (!has) c.classList.add("ut-missing");
        return c;
      }, 16, 24);
    }
  }

  _passIcon(r) {
    if (r.startsWith("tokens")) return this._tokName().icon;
    if (r === "head") return "⭐";
    if (r === "icon") return currentEvent().theme.icon;
    if (r.startsWith("pick")) return "🃏";
    if (r.startsWith("coins")) return "◉";
    return r === "event" || r === "eventplus" ? currentEvent().theme.icon : "🎁";
  }
  _passLabel(r) {
    if (r.startsWith("tokens")) return `+${r.slice(7)}`;
    if (r === "head") return "Headliner";
    if (r === "icon") return "Icon";
    if (r.startsWith("pick")) return "Pick card";
    if (r.startsWith("coins")) return formatNumber(+r.slice(6));
    return { event: "Event", eventplus: "Event+", gold: "Gold", premium: "Premium", raregold: "Rare", jumbo: "Jumbo" }[r] || PACKS[r]?.name || r;
  }

  /** Choose one of three event cards (headliners for the top rewards). */
  _pickEventCard(headliner, icon = false) {
    const s = this._store();
    const t = currentEvent().theme;
    const owned = new Set(s.owned.map(o => o.p));
    const icons = packableEventCards(t.id).filter(p => p.variant === "icon");
    if (icon && !icons.length) icon = false, headliner = true;
    let pool = icon ? icons : packableEventCards(t.id).filter(p => !!p.headliner === headliner && p.variant !== "hero" && p.variant !== "icon");
    const fresh = pool.filter(p => !owned.has(p.id));
    if (fresh.length >= 3) pool = fresh;
    const three = [...pool].sort(() => Math.random() - 0.5).slice(0, 3);
    const row = el("div", { class: "ut-pickrow" });
    let picked = false;
    const grant = (p) => {
      picked = true;
      this._openPack({ id: "pick", def: { name: `${t.name} pick`, style: `event ev-${t.id}`, count: 1 } }, [p.id], () => this._render());
    };
    for (const p of three) {
      const c = cardEl(p, "lg", { badge: owned.has(p.id) ? "OWNED" : "NEW" });
      c.addEventListener("click", () => {
        picked = true;
        closeModal();
        this._openPack({ id: "pick", def: { name: `${t.name} pick`, style: `event ev-${t.id}`, count: 1 } }, [p.id], () => this._render());
      });
      row.appendChild(c);
    }
    openModal({
      title: icon ? `${t.icon} Choose your ${t.name} Icon` : headliner ? `${t.icon} Choose your headliner` : `${t.icon} Choose an event card`,
      bodyNode: el("div", { class: "ut-picker" }, [el("p", { class: "ut-note" }, "Tap the card you want. It joins your club for good."), row]),
      // Closing without choosing still pays out: you get the first card.
      onClose: () => { if (!picked) setTimeout(() => grant(three[0]), 50); },
      footerNode: el("div", { class: "modal-foot" }, [el("span", { class: "ut-note" }, "Closing without choosing gives you the first card.")]),
    });
  }

  // -------------------------------------------------------- OBJECTIVES ---
  _rollDaily() {
    const s = this._store();
    const day = todayKey();
    if (s.daily?.day === day) return;
    const rnd = seededRng(`ut-daily-${day}`);
    const ids = [...DAILY].sort(() => rnd() - 0.5).slice(0, 3).map(d => d.id);
    s.daily = { day, list: ids.map(id => ({ id, prog: 0, claimed: false })), counters: {} };
    this._save();
  }

  _bump(key, n) {
    const s = this._store();
    if (!s.daily) return;
    s.daily.counters[key] = (s.daily.counters[key] || 0) + n;
    for (const d of s.daily.list) { const def = DAILY.find(x => x.id === d.id); if (def?.key === key) d.prog = Math.min(def.goal, s.daily.counters[key]); }
  }

  _msValue(m) {
    const s = this._store();
    return { matches: s.stats.matches, wins: s.stats.wins, goals: s.stats.goals, division: s.stats.bestDiv, collection: s.seen.length, rating: s.stats.bestRating || 0, packs: s.stats.opened }[m.id] || 0;
  }

  _claimableCount() {
    const s = this._store();
    let n = 0;
    for (const d of s.daily?.list || []) { const def = DAILY.find(x => x.id === d.id); if (def && d.prog >= def.goal && !d.claimed) n++; }
    for (const m of MILESTONES) { const lvl = s.ms[m.id] || 0; if (lvl < m.steps.length && this._msDone(m, lvl)) n++; }
    return n;
  }
  _msDone(m, lvl) { const v = this._msValue(m); return m.down ? v <= m.steps[lvl] : v >= m.steps[lvl]; }

  _reward(r) {
    const s = this._store();
    if (r.startsWith("coins:")) { s.coins += +r.slice(6); return `◉ ${formatNumber(+r.slice(6))}`; }
    if (r.startsWith("tokens:")) { this._evTok(+r.slice(7)); const T = this._tokName(); return `${T.icon} ${r.slice(7)} ${T.name}`; }
    if (r.startsWith("pick:") || r === "head") { this._pickEventCard(r === "head"); return "Event card pick"; }
    if (r === "icon") { this._pickEventCard(true, true); return "Icon pick"; }
    if (r === "mini") {
      const t = currentEvent().theme, card = miniCards(t.id)[this._mini().k];
      if (card) this._openPack({ id: "pick", def: { name: `${t.name} mini event`, style: `event ev-${t.id}`, count: 1 } }, [card.id], () => this._render());
      return card ? card.name : "Mini event card";
    }
    s.packs.push(r);
    return PACKS[r].name;
  }

  rewardName(r) {
    if (r.startsWith("coins:")) return `◉ ${formatNumber(+r.slice(6))}`;
    if (r.startsWith("tokens:")) { const T = this._tokName(); return `${T.icon} ${r.slice(7)} ${T.name}`; }
    if (r === "head") return "⭐ Headliner pick";
    if (r === "icon") return `${currentEvent().theme.icon} ${currentEvent().theme.name} Icon pick`;
    if (r === "mini") { const c = miniCards(currentEvent().theme.id)[this._mini().k]; return `🃏 ${c ? `${c.short} ${c.ovr}` : "Mini event card"}`; }
    if (r.startsWith("pick:")) return "🃏 Event card pick";
    return `🎁 ${PACKS[r].name}`;
  }

  _tasks(body) {
    const s = this._store();
    const rewardName = (r) => this.rewardName(r);
    const daily = el("div", { class: "ut-tasks" }, (s.daily?.list || []).map(d => {
      const def = DAILY.find(x => x.id === d.id);
      const done = d.prog >= def.goal;
      return el("div", { class: `ut-task${d.claimed ? " claimed" : done ? " done" : ""}` }, [
        el("div", { class: "tx" }, [el("b", {}, def.text), el("div", { class: "ut-bar" }, [el("i", { style: `width:${(d.prog / def.goal) * 100}%` })]), el("small", {}, `${d.prog}/${def.goal} · ${rewardName(def.reward)}`)]),
        d.claimed ? el("span", { class: "ok" }, "✔") : el("button", { class: "btn btn-primary btn-sm", disabled: !done || undefined, onClick: () => { d.claimed = true; this._evCount("daily", 1); this._evXp(XP.daily); const got = this._reward(def.reward); this._save(); audioManager.play("achievement"); this._toastMsg(`Claimed: ${got}`); this._render(); } }, "Claim"),
      ]);
    }));
    const ms = el("div", { class: "ut-tasks" }, MILESTONES.map(m => {
      const lvl = s.ms[m.id] || 0;
      if (lvl >= m.steps.length) return el("div", { class: "ut-task claimed" }, [el("div", { class: "tx" }, [el("b", {}, plural(m.text.replace("{n}", m.steps[m.steps.length - 1]))), el("small", {}, "All steps complete")]), el("span", { class: "ok" }, "★")]);
      const goal = m.steps[lvl], v = this._msValue(m), done = this._msDone(m, lvl);
      const frac = m.down ? (DIVS - v) / (DIVS - goal) : v / goal;
      return el("div", { class: `ut-task${done ? " done" : ""}` }, [
        el("div", { class: "tx" }, [el("b", {}, plural(m.text.replace("{n}", goal))), el("div", { class: "ut-bar" }, [el("i", { style: `width:${Math.min(100, Math.max(0, frac * 100))}%` })]), el("small", {}, `Step ${lvl + 1}/${m.steps.length} · ${m.down ? `best: Div ${v}` : `${Math.min(v, goal)}/${goal}`} · ${rewardName(m.rewards[lvl])}`)]),
        el("button", { class: "btn btn-primary btn-sm", disabled: !done || undefined, onClick: () => { s.ms[m.id] = lvl + 1; const got = this._reward(m.rewards[lvl]); this._save(); audioManager.play("achievement"); this._toastMsg(`Claimed: ${got}`); this._render(); } }, "Claim"),
      ]);
    }));
    const sbc = el("div", { class: "ut-tasks" }, SBCS.map(c => {
      const times = s.sbc[c.id] || 0;
      // perDay: once a day, again from tomorrow.
      const doneToday = c.perDay && s.sbcDay?.[c.id] === todayKey();
      const locked = c.perDay ? doneToday : !c.repeat && times > 0;
      const note = c.perDay ? ` · once a day${doneToday ? " · again tomorrow" : ""}` : c.repeat ? ` · repeatable${times ? ` (done ${times}×)` : ""}` : "";
      return el("div", { class: `ut-task sbc${locked ? " claimed" : ""}` }, [
        el("div", { class: "tx" }, [el("b", {}, c.name), el("small", {}, `${c.text} → ${rewardName(c.reward)}${note}`)]),
        locked ? el("span", { class: "ok" }, "✔") : el("button", { class: "btn btn-ghost btn-sm", onClick: () => this._sbcPick(c) }, "Build"),
      ]);
    }));
    put(body,
      el("div", { class: "ut-lbl" }, "Daily objectives · new ones every day"), daily,
      el("div", { class: "ut-lbl" }, "Milestones"), ms,
      el("div", { class: "ut-lbl" }, "Squad Building Challenges · trade players for packs"), sbc,
    );
  }

  _toastMsg(text) {
    const t = el("div", { class: "ut-toast" }, text);
    this.hub.appendChild(t);
    setTimeout(() => t.remove(), 2200);
  }

  _sbcPick(c, onSubmit = null) {
    const s = this._store();
    const xi = new Set(s.squad.slots.filter(Boolean));
    const avail = s.owned.filter(o => !xi.has(o.u)).map(o => ({ o, p: this._p(o.p) })).filter(x => !c.test || c.test(x.p)).sort((a, b) => a.p.ovr - b.p.ovr);
    const chosen = new Set();
    const status = el("div", { class: "ut-sbc-status" });
    const grid = el("div", { class: "ut-grid" });
    const check = () => {
      const sel = avail.filter(x => chosen.has(x.o.u)).map(x => x.p);
      const avg = sel.length ? sel.reduce((t, p) => t + p.ovr, 0) / sel.length : 0;
      const same = c.same ? Math.max(0, ...Object.values(sel.reduce((m, p) => ((m[p[c.same]] = (m[p[c.same]] || 0) + 1), m), {}))) : sel.length;
      const okN = sel.length === c.n, okAvg = !c.minAvg || avg >= c.minAvg, okSame = !c.same || same === sel.length;
      const okEv = !c.needEvent || sel.some(p => p.type === "event");
      status.innerHTML = "";
      status.append(
        el("span", { class: okN ? "ok" : "" }, `${sel.length}/${c.n} players`),
        c.minAvg ? el("span", { class: okAvg ? "ok" : "" }, `Avg ${avg.toFixed(1)} / ${c.minAvg}`) : null,
        c.same ? el("span", { class: okSame && sel.length ? "ok" : "" }, `Same ${c.same}: ${same}/${sel.length || 0}`) : null,
        c.needEvent ? el("span", { class: okEv ? "ok" : "" }, "Event card included") : null,
      );
      submit.disabled = !(okN && okAvg && okSame && okEv);
    };
    const submit = el("button", {
      class: "btn btn-primary", disabled: true, onClick: () => {
        s.owned = s.owned.filter(o => !chosen.has(o.u));
        this._evXp(XP.sbc);
        if (onSubmit) { closeModal(); onSubmit(); return; }
        s.sbc[c.id] = (s.sbc[c.id] || 0) + 1;
        if (c.perDay) (s.sbcDay ??= {})[c.id] = todayKey();
        s.packs.push(c.reward);
        this._save(); audioManager.play("achievement"); closeModal();
        this._toastMsg(`${c.name} complete: ${PACKS[c.reward].name}!`);
        this._render();
      },
    }, "Submit");
    for (const x of avail) {
      const card = cardEl(x.p, "md");
      card.addEventListener("click", () => {
        if (chosen.has(x.o.u)) chosen.delete(x.o.u);
        else if (chosen.size < c.n) chosen.add(x.o.u);
        card.classList.toggle("picked", chosen.has(x.o.u));
        check();
      });
      grid.appendChild(card);
    }
    if (!avail.length) grid.appendChild(el("p", { class: "ut-note" }, "No eligible players outside your starting XI yet."));
    check();
    openModal({
      title: `${c.name} — ${c.text}`,
      bodyNode: el("div", { class: "ut-picker" }, [el("p", { class: "ut-note" }, `Pick players to trade in (your starting XI is protected). Reward: ${this.rewardName(c.reward)}.`), status, grid]),
      footerNode: el("div", { class: "modal-foot" }, [el("button", { class: "btn btn-ghost", onClick: () => closeModal() }, "Cancel"), submit]),
    });
  }

  // ------------------------------------------------------------ MATCH ----
  /** An opponent squad built from real cards around the division's rating. */
  _opponent(kind) {
    const s = this._store();
    const target = kind === "div" ? divTarget(s.div) : Math.max(52, this._team().rating + (Math.random() * 6 - 3));
    const club = CLUBS[Math.floor(Math.random() * CLUBS.length)];
    const form = "4-3-3";
    const xi = FORMATIONS[form].map(([pos]) => {
      const pool = PLAYERS.filter(p => p.type === "base" && p.pos === pos && Math.abs(p.ovr - target) <= 3);
      const pool2 = pool.length ? pool : PLAYERS.filter(p => p.type === "base" && fits(p, pos));
      return pool2[Math.floor(Math.random() * pool2.length)];
    });
    return { club, xi, form, rating: teamRating(xi) };
  }

  _prematch(kind) {
    const s = this._store(), t = this._team();
    const opp = kind === "cup" ? this._cupOpponent() : this._opponent(kind);
    this.pending = { kind, opp };
    const lens = [[3, "3 min"], [5, "5 min"], [8, "8 min"]];
    s.len ??= 5;
    const lenSel = el("div", { class: "ut-seg" }, lens.map(([m, l]) => el("button", { class: s.len === m ? "on" : "", onClick: (e) => { s.len = m; [...e.target.parentNode.children].forEach(b => b.classList.toggle("on", b === e.target)); } }, l)));
    const side = (name, r, chem, crest) => el("div", { class: "ut-vs-side" }, [el("img", { src: crest, alt: "" }), el("b", {}, name), el("span", {}, `Rating ${r}${chem != null ? ` · Chem ${chem}` : ""}`)]);
    openModal({
      title: kind === "div" ? `Division ${s.div} · Match ${s.season.played + 1}/${SEASON}` : kind === "cup" ? `${this._cupDef().icon} ${this._cupDef().title} · ${this._cupRound().name}` : "Friendly",
      bodyNode: el("div", { class: "ut-vs" }, [
        el("div", { class: "ut-vs-row" }, [
          side(s.club.name, t.rating, t.chem.total, badgeURL(this._userTeam(t).team)),
          el("b", { class: "ut-vs-v" }, "VS"),
          side(opp.club.name, opp.rating, null, badgeURL(opp.club)),
        ]),
        kind === "cup" ? el("p", { class: "ut-note" }, `Knockout: win to go through (a draw goes to penalties). Each round won: ${this._tokName().icon} ${TOKEN_GAIN.cupRound} and event XP; lifting the cup: ${this._cupDef().prize === "icon" ? `a ${currentEvent().theme.name} Icon pick` : this._cupDef().prize === "head" ? "a headliner pick" : `an ${PACKS[this._cupDef().prize].name}`} and ${TOKEN_GAIN.cupWin} ${this._tokName().name}.${opp.xi.some(p => p.variant === "icon") ? ` ⚠ They field ${currentEvent().theme.name} Icons.` : ""}`)
          : el("p", { class: "ut-note" }, `Pack meter: win +34 · draw +20 · loss +12 (now ${s.meter || 0}/100). A full meter pays a pack. Coins on top.`),
        el("div", { class: "ut-lbl" }, "Match length"), lenSel,
      ]),
      footerNode: el("div", { class: "modal-foot" }, [
        el("button", { class: "btn btn-ghost", onClick: () => { closeModal(); this._simulate(); } }, "Simulate"),
        el("button", { class: "btn btn-primary", onClick: () => { closeModal(); this._kickoff(); } }, "⚽ Play"),
      ]),
    });
  }

  /** Our team as the match engine wants it, with each player's own stats. */
  /** A club identity (kit, crest) for a name and one of the six kits. */
  _clubTeam(name, kitIdx, key) {
    const k = KITS[kitIdx] || KITS[0];
    const id = name.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase() || "FC";
    return { kind: "club", id, key: key || `you:${id}:${kitIdx}`, name, home: { shirt: k.shirt, trim: k.trim, shorts: k.trim, socks: k.shirt, pattern: "sleeves" }, away: { shirt: k.trim, trim: k.shirt, shorts: k.shirt, socks: k.trim, pattern: "solid" }, crest: [k.shirt, k.trim, "#141824"] };
  }

  _userTeam(t = this._team()) {
    const s = this._store();
    const team = { ...this._clubTeam(s.club.name, s.club.kit), r: t.rating };
    team.lineup = this._lineup(s.squad.formation, t.xi, t.chem.per);
    return { team, t };
  }

  /**
   * Maps an XI onto the engine's fixed shape (keeper, four at the back,
   * three in midfield, three up): deepest outfield players to the back,
   * left to right within each line. Out-of-position players lose 15%,
   * chemistry adds up to +3.
   */
  _lineup(formation, xi, chemPer) {
    const slots = FORMATIONS[formation];
    const rows = xi.map((p, i) => ({ p, i, pos: slots[i][0], x: slots[i][1], y: slots[i][2] }));
    const gk = rows.find(r => r.pos === "GK");
    const out = rows.filter(r => r !== gk).sort((a, b) => b.y - a.y);
    const lines = [out.slice(0, 4), out.slice(4, 7), out.slice(7, 10)].map(l => l.sort((a, b) => a.x - b.x));
    const order = [gk, ...lines[0], ...lines[1], ...lines[2]];
    const nums = [1, 3, 4, 5, 2, 8, 6, 10, 11, 9, 7];
    return order.map((r, k) => {
      // An empty slot plays as a weak stand-in rather than breaking the match.
      const p = r.p || PLAYERS.find(q => q.type === "base" && (r.pos === "GK" ? q.gk : !q.gk) && q.ovr <= 55) || PLAYERS[0];
      const fit = fits(p, r.pos) ? 1 : 0.85;
      const ch = chemPer ? [-4, 0, 1, 3][chemPer[r.i]] : 0;
      const st = p.stats;
      // PlayStyles lift the stats they are about (+2, PlayStyle+ +5).
      const ps = playstyleLift(p);
      const f = (v, k) => Math.min(99, Math.round(v * fit + ch + ps[k]));
      if (p.gk) return { short: p.short, num: 1, ovr: p.ovr, pac: f(st.SPD, "pac"), sho: 40, pas: f(st.KIC, "pas"), dri: f((st.DIV + st.REF + st.HAN) / 3, "dri"), def: f(st.POS, "def"), skin: p.face.skin, hair: p.face.hair };
      return { short: p.short, num: nums[k], ovr: p.ovr, pac: f(st.PAC, "pac"), sho: f(st.SHO, "sho"), pas: f(st.PAS, "pas"), dri: f(st.DRI, "dri"), def: f(st.DEF, "def"), skin: p.face.skin, hair: p.face.hair };
    });
  }

  _oppTeam(opp) {
    const c = opp.club;
    const lineup = this._lineup(opp.form, opp.xi, opp.chemFull ? opp.xi.map(() => 3) : null);
    if (opp.bonus) for (const L of lineup) for (const k of ["pac", "sho", "pas", "dri", "def"]) L[k] = Math.min(99, L[k] + opp.bonus);
    return { ...c, r: opp.rating, lineup };
  }

  _kickoff() {
    const s = this._store();
    const { team: user, t } = this._userTeam();
    const cpu = this._oppTeam(this.pending.opp);
    const [uk, ck] = pickKits(user, cpu);
    this.pending.chem = t.chem.total;
    this.match = new Match({
      user, cpu, userKit: uk, cpuKit: ck, userHome: true, minutes: s.len || 5, difficulty: this.pending.opp.diff || "Pro", input: this.input,
      label: this.pending.kind === "div" ? `Division ${s.div}` : this.pending.kind === "online" ? "Online Rivals" : this.pending.kind === "cup" ? this._cupDef(this.pending.opp?.cupId).title : "Friendly",
    });
    this._setMode("match");
  }

  _matchOver() {
    const m = this.match;
    this.match = null;
    this._setMode("hub");
    const r = m.result;
    this._finish(r.user, r.cpu, r.events.filter(e => e.side === 0).map(e => `${e.name || "#" + e.num} ${e.min}'`), true);
  }

  _simulate() {
    const t = this._team();
    this.pending.chem = t.chem.total;
    const psPlus = t.xi.reduce((n, p) => n + (p?.psp?.length || 0), 0);
    let mine = t.rating + (t.chem.total - 20) * 0.12 + psPlus * 0.15;
    if (this.pending.kind === "cup") mine -= this._cupRound(this.pending.opp?.cupId).sim || 0;
    const sim = simulateMatch(mine, this.pending.opp.rating, false);
    const scorers = sim.events.filter(e => e.side === 0).map(e => {
      const xi = t.xi.filter(p => p && !p.gk), att = xi.filter(p => ["ST", "LW", "RW", "CAM"].includes(p.pos));
      const pool = att.length && Math.random() < 0.75 ? att : xi;
      return `${pool[Math.floor(Math.random() * pool.length)].short} ${e.min}'`;
    });
    this._finish(sim.ga, sim.gb, scorers, false);
  }

  /** Bank the result: season table, coins, a pack, objectives. */
  _finish(gf, ga, scorers, played) {
    const s = this._store();
    const { kind, opp, chem } = this.pending;
    const res = gf > ga ? "w" : gf === ga ? "d" : "l";
    const high = (kind === "div" && s.div <= 5) || (kind === "online" && (s.online?.sr || 0) >= 1150);
    // Packs are earned, not handed out: every match fills the pack meter
    // (a win most, a loss least) and a full meter pays one pack.
    s.meter ??= 0;
    const gain = (res === "w" ? 34 : res === "d" ? 20 : 12) + (kind === "div" ? Math.max(0, 6 - s.div) : 0)
      + (this._miniBoost("meter") || 0) + (ga === 0 ? this._miniBoost("clean") || 0 : 0);
    const meterBefore = s.meter;
    s.meter += gain;
    let pack = null;
    if (s.meter >= 100) { s.meter -= 100; pack = high ? "premium" : res === "l" ? "silver" : "gold"; }
    const base = kind === "div" ? 300 + (DIVS - s.div) * 90 : kind === "online" ? 450 : kind === "live" ? 500 : 150;
    const coins = Math.round(base * (res === "w" ? this._miniBoost("winCoins") || 1 : res === "d" ? 0.6 : 0.35) * (played ? 1 : 0.7)) + gf * 40;
    s.coins += coins;
    if (pack) s.packs.push(pack);
    s.stats.matches++; if (res === "w") s.stats.wins++; s.stats.goals += gf;
    this._bump("played", 1); if (res === "w") this._bump("won", 1); this._bump("goals", gf);
    if (ga === 0) this._bump("clean", 1);
    const evInXi = this._xi().filter(p => p && p.type === "event").length;
    this._evCount("played", 1); this._evCount("goals", gf);
    if (res === "w") this._evCount("won", 1);
    if (ga === 0) this._evCount("clean", 1);
    if (res === "w" && gf - ga >= 3) this._evCount("bigWin", 1);
    if (res === "w" && evInXi >= 3) this._evCount("evWin", 1);
    // Mini event: same counters, plus its own.
    this._miniCount("played", 1); this._miniCount("goals", gf);
    if (res === "w") this._miniCount("won", 1);
    if (ga === 0) this._miniCount("clean", 1);
    if (res === "w" && gf - ga >= 3) this._miniCount("bigWin", 1);
    if (res === "w" && evInXi >= 3) this._miniCount("evWin", 1);
    if (evInXi >= 2) this._miniCount("ev2", 1);
    const xpMul = 1 + (this._miniBoost("allXp") || 0) + evInXi * (this._miniBoost("evXp") || 0);
    const evXp = Math.round((XP.match + (res === "w" ? XP.win : res === "d" ? XP.draw : 0) + gf * XP.goal) * xpMul);
    this._evXp(evXp);
    const tok = TOKEN_GAIN.match + (res === "w" ? TOKEN_GAIN.win : 0) + gf * TOKEN_GAIN.goal * (this._miniBoost("goal") || 1);
    this._evTok(tok);
    let cupMsg = null;
    if (kind === "cup") cupMsg = this._cupResult(gf, ga, opp.cupId);
    if (chem >= 24) this._bump("chemGame", 1);
    s.history.push({ r: res, gf, ga, opp: opp.club.name, kind, div: s.div });
    if (kind === "online") this._reportOnline(gf, ga);
    if (s.history.length > 30) s.history.shift();
    let seasonMsg = null;
    if (kind === "div") {
      const ss = s.season;
      ss.played++; ss[res]++; ss.pts += res === "w" ? 3 : res === "d" ? 1 : 0; ss.gf += gf; ss.ga += ga;
      if (ss.played >= SEASON) {
        const before = s.div;
        if (s.div === 1 && ss.pts >= 16) { s.stats.titles++; s.packs.push("ultimate"); s.coins += 20000; seasonMsg = "🏆 DIVISION 1 CHAMPIONS! Ultimate Pack + ◉ 20,000"; }
        else if (ss.pts >= 13 && s.div > 1) { s.div--; s.packs.push("raregold"); s.coins += 2000 + (DIVS - s.div) * 500; seasonMsg = `⬆ PROMOTED to Division ${s.div}! Rare Gold Pack + coins`; }
        else if (ss.pts < 8 && s.div < DIVS) { s.div++; seasonMsg = `⬇ Relegated to Division ${s.div}.`; }
        else seasonMsg = `Season over: you stay in Division ${s.div}. Gold Pack for finishing.`;
        if (!seasonMsg.startsWith("🏆") && !seasonMsg.startsWith("⬆") && !seasonMsg.startsWith("⬇")) s.packs.push("gold");
        s.stats.bestDiv = Math.min(s.stats.bestDiv, s.div);
        s.season = { played: 0, w: 0, d: 0, l: 0, pts: 0, gf: 0, ga: 0 };
        void before;
      }
    }
    this._save();
    audioManager.play(res === "w" ? "win" : res === "d" ? "coin" : "lose");
    this._render();
    const title = res === "w" ? "Victory!" : res === "d" ? "Draw" : "Defeat";
    openModal({
      title,
      bodyNode: el("div", { class: `ut-result ${res}` }, [
        el("div", { class: "ut-score" }, [el("span", {}, s.club.name), el("b", {}, `${gf} – ${ga}`), el("span", {}, opp.club.name)]),
        scorers.length ? el("p", { class: "ut-note" }, `⚽ ${scorers.join(" · ")}`) : null,
        el("div", { class: "ut-rewards" }, [
          pack ? el("div", {}, [packEl(PACKS[pack], "sm")]) : el("div", { class: "ut-meter", style: `--a:${Math.min(100, meterBefore)}%;--b:${Math.min(100, s.meter)}%` }, [el("i", {}, `${s.meter}%`)]),
          el("div", {}, [el("b", {}, pack ? `${PACKS[pack].name}!` : `Pack meter ${s.meter}/100`), el("span", {}, `+${gain} pack meter · ◉ ${formatNumber(coins)}`)]),
        ]),
        seasonMsg ? el("div", { class: "ut-season-msg" }, seasonMsg) : null,
        cupMsg ? el("div", { class: "ut-season-msg cup" }, cupMsg) : null,
        el("div", { class: "ut-evgain" }, `${this._tokName().icon} +${tok} ${this._tokName().name} · +${evXp} event XP`),
        kind === "online" ? el("div", { class: "ut-online-res" }, "🌐 Updating your rivals rating…") : null,
      ]),
      footerNode: el("div", { class: "modal-foot" }, [
        el("button", { class: "btn btn-ghost", onClick: () => closeModal() }, "Later"),
        pack ? el("button", { class: "btn btn-primary", onClick: () => { closeModal(); this.tab = "store"; this._openOwned(pack); } }, "🎁 Open pack") : el("button", { class: "btn btn-primary", onClick: () => closeModal() }, "Continue"),
      ]),
    });
  }
}

export default UltimateSquadGame;
