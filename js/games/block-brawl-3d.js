// ==========================================================================
// Block Brawl 3D — first-person PvP in a world made of blocks.
//
// Everything is a cube: the arena, the islands, the bridges you throw across
// the void. Fighters carry a sword, a bow, a stack of blocks in their team
// colour and two apples. Four modes, all PvP against bots:
//   Duel       — 1 v 1, first to 5 kills
//   Free for All — six fighters, first to 10 kills
//   Team Battle — 4 v 4, first team to 20 kills
//   Sky Islands — 2 v 2 on floating islands over the void; build bridges,
//                 knock them off, first team to 10
//
// The world is a voxel grid meshed into 16×16 chunks (one draw call each,
// rebuilt only when a block in it changes) with a procedurally painted
// texture atlas. Only blocks that fighters placed can be broken, so the map
// itself always survives the fight.
// ==========================================================================
import { Game3D, Geometry, M4 } from "./game3dBase.js";
import { audioManager } from "../systems/audioManager.js";
import { saveManager } from "../systems/saveManager.js";
import { clamp, el } from "../core/utils.js";

// ------------------------------------------------------------- constants --
const W = 48, D = 48, H = 28, CS = 16;          // world size, chunk size
const HW = 0.3, PH = 1.8, EYE = 1.62;            // fighter half-width, height, eye
const GRAV = 28, JUMP = 8.6, WALK = 4.4, SPRINT = 5.7;
const REACH = 3.3, BUILD_REACH = 5;
const SWORD_CD = 0.5, MAX_HP = 20;
const VOID_Y = -14;

// Blocks
const AIR = 0, GRASS = 1, DIRT = 2, STONE = 3, PLANK = 4, LOG = 5, LEAF = 6,
  RED = 7, BLUE = 8, YELLOW = 9, CORE = 10, SAND = 11, BRICK = 12, GREEN = 13, PURPLE = 14, ORANGE = 15;
// Atlas tiles
const T = { grassTop: 0, grassSide: 1, dirt: 2, stone: 3, plank: 4, logSide: 5, logTop: 6, leaf: 7,
  red: 8, blue: 9, yellow: 10, core: 11, sand: 12, brick: 13, green: 14, purple: 15, orange: 16 };
const TILES = 17, TS = 16;
function tileOf(b, face) {          // face: 0 +x, 1 -x, 2 +y, 3 -y, 4 +z, 5 -z
  switch (b) {
    case GRASS: return face === 2 ? T.grassTop : face === 3 ? T.dirt : T.grassSide;
    case DIRT: return T.dirt;
    case STONE: return T.stone;
    case PLANK: return T.plank;
    case LOG: return face === 2 || face === 3 ? T.logTop : T.logSide;
    case LEAF: return T.leaf;
    case RED: return T.red;
    case BLUE: return T.blue;
    case YELLOW: return T.yellow;
    case CORE: return T.core;
    case SAND: return T.sand;
    case BRICK: return T.brick;
    case GREEN: return T.green;
    case PURPLE: return T.purple;
    case ORANGE: return T.orange;
    default: return T.stone;
  }
}

const TEAMS = {
  red: { name: "Red", color: "#ff4d5e", dark: "#8a1f2c", block: RED },
  blue: { name: "Blue", color: "#3f8cff", dark: "#1d3f8a", block: BLUE },
  yellow: { name: "Gold", color: "#ffd23f", dark: "#8a6a10", block: YELLOW },
  green: { name: "Green", color: "#3fdc6a", dark: "#1b6e34", block: GREEN },
  purple: { name: "Violet", color: "#b06bff", dark: "#53278a", block: PURPLE },
  orange: { name: "Amber", color: "#ff9a3c", dark: "#8a4a12", block: ORANGE },
};

export const MODES = {
  duel: { name: "Duel", icon: "⚔️", text: "1 v 1 in the arena · first to 5 kills", map: "arena", teams: [["red", 1], ["blue", 1]], target: 5, ffa: false },
  ffa: { name: "Free for All", icon: "🌀", text: "Six fighters, everyone for themselves · first to 10", map: "arena", teams: [["yellow", 1], ["red", 1], ["blue", 1], ["green", 1], ["purple", 1], ["orange", 1]], target: 10, ffa: true },
  team: { name: "Team Battle", icon: "🛡️", text: "4 v 4, Red against Blue · first team to 20", map: "arena", teams: [["red", 4], ["blue", 4]], target: 20, ffa: false },
  sky: { name: "Sky Islands", icon: "☁️", text: "2 v 2 over the void · bridge across, knock them off · first to 10", map: "sky", teams: [["red", 2], ["blue", 2]], target: 10, ffa: false },
};
const MATCH_TIME = 300;

const BOT_NAMES = ["Flint", "Mossy", "Pixel", "Cobble", "Ember", "Quartz", "Rune", "Tinker", "Brick", "Nova", "Slate", "Juniper", "Ash", "Clover", "Gale", "Basalt"];
const SKINS = ["#f1c7a3", "#d9a37c", "#b57a55", "#8a5638", "#f3d6bd", "#c58c64"];
const DIFF = {
  Easy:   { aim: 0.22, react: 0.45, hit: 0.5, bow: 0.15, strafe: 0.4, crit: 0.05, cps: 0.85 },
  Normal: { aim: 0.12, react: 0.28, hit: 0.72, bow: 0.3, strafe: 0.7, crit: 0.2, cps: 0.95 },
  Hard:   { aim: 0.06, react: 0.16, hit: 0.88, bow: 0.45, strafe: 1, crit: 0.45, cps: 1 },
};

// ------------------------------------------------------------ small maths --
const rnd = (a, b) => a + Math.random() * (b - a);
const dirOf = (yaw, pitch) => { const c = Math.cos(pitch); return [Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c]; };
/** Rotates v by rx (about x) then ry (about y) — the order M4.compose uses. */
function rot(rx, ry, v) {
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry);
  return [v[0] * cy + v[1] * sy * sx + v[2] * sy * cx, v[1] * cx - v[2] * sx, -v[0] * sy + v[1] * cy * sx + v[2] * cy * cx];
}
function rayBox(o, d, min, max) {
  let tmin = 0, tmax = Infinity;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) { if (o[i] < min[i] || o[i] > max[i]) return null; continue; }
    let t1 = (min[i] - o[i]) / d[i], t2 = (max[i] - o[i]) / d[i];
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }
  return tmin;
}
function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ------------------------------------------------------------ the atlas ---
/** Paints every block face into one 17×16-pixel-tile strip, by hand-made rules. */
function paintAtlas() {
  const cv = document.createElement("canvas");
  cv.width = 512; cv.height = TS;           // power-of-two width; 17 tiles use 272px
  const ctx = cv.getContext("2d");
  const R = seeded(7331);
  const px = (t, x, y, c) => { ctx.fillStyle = c; ctx.fillRect(t * TS + x, y, 1, 1); };
  const shade = (hex, k) => {
    const n = parseInt(hex.slice(1), 16);
    const f = (v) => clamp(Math.round(v * k), 0, 255);
    return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
  };
  const noise = (t, base, spread = 0.16) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) px(t, x, y, shade(base, 1 - spread / 2 + R() * spread)); };
  // Grass top: two greens with flecks.
  noise(T.grassTop, "#4c9632", 0.3);
  for (let i = 0; i < 26; i++) px(T.grassTop, (R() * 16) | 0, (R() * 16) | 0, R() < 0.5 ? "#63b043" : "#3c7a28");
  // Dirt and the grass side (dirt with a ragged green lip).
  noise(T.dirt, "#86603f", 0.3);
  for (let i = 0; i < 14; i++) px(T.dirt, (R() * 16) | 0, (R() * 16) | 0, "#6a4a30");
  noise(T.grassSide, "#86603f", 0.3);
  for (let x = 0; x < TS; x++) { const h = 3 + ((R() * 3) | 0); for (let y = 0; y < h; y++) px(T.grassSide, x, y, shade("#5fae3e", 0.85 + R() * 0.3)); }
  // Stone: grey noise with darker cracks.
  noise(T.stone, "#8c9096", 0.22);
  for (let i = 0; i < 5; i++) { let x = (R() * 16) | 0, y = (R() * 16) | 0; for (let k = 0; k < 4; k++) { px(T.stone, x & 15, y & 15, "#6c7076"); x += R() < 0.5 ? 1 : 0; y += 1; } }
  // Planks: four boards with seams and nail dots.
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
    const board = (y / 4) | 0, seam = y % 4 === 3 || (x === ((board * 7 + 3) % 16));
    px(T.plank, x, y, seam ? "#7a5530" : shade("#b98a52", 0.9 + R() * 0.15));
  }
  // Log side: vertical bark stripes. Log top: rings.
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) px(T.logSide, x, y, shade(x % 4 === 0 ? "#4e3720" : "#6e4e2c", 0.9 + R() * 0.2));
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const r = Math.hypot(x - 7.5, y - 7.5); px(T.logTop, x, y, r > 7 ? "#5a3f22" : ((r | 0) % 3 === 0 ? "#a4794a" : "#c49a62")); }
  // Leaves: dark, speckled.
  noise(T.leaf, "#3d8a2c", 0.45);
  for (let i = 0; i < 30; i++) px(T.leaf, (R() * 16) | 0, (R() * 16) | 0, R() < 0.5 ? "#2a6420" : "#58b040");
  // Team blocks: soft woven cloth in each colour.
  const cloth = (t, c) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) px(t, x, y, shade(c, ((x + y) % 4 < 2 ? 1 : 0.88) * (0.94 + R() * 0.1))); };
  cloth(T.red, "#d83a4a"); cloth(T.blue, "#3570d8"); cloth(T.yellow, "#e8c030"); cloth(T.green, "#38b45a"); cloth(T.purple, "#9050d8"); cloth(T.orange, "#e8802c");
  // Core: the unbreakable border, dark with a glowing seam.
  noise(T.core, "#2a2c3c", 0.3);
  for (let i = 0; i < TS; i++) { px(T.core, i, 0, "#55d8ff"); px(T.core, i, 15, "#55d8ff"); }
  // Sand and brick.
  noise(T.sand, "#dccb8e", 0.18);
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
    const row = (y / 4) | 0, mortar = y % 4 === 3 || ((x + (row % 2) * 4) % 8 === 7);
    px(T.brick, x, y, mortar ? "#c9c2b8" : shade("#9a9ea8", 0.88 + R() * 0.2));
  }
  return cv;
}

// ------------------------------------------------------------- the game ---
export class BlockBrawl3DGame extends Game3D {
  getDifficulties() { return ["Easy", "Normal", "Hard"]; }
  getInstructions() {
    return [
      "PvP only: pick a mode on the start screen — Duel, Free for All, Team Battle or Sky Islands.",
      "Sword hits knock fighters back; hit while falling for a critical hit. Hold the bow to draw it — longer draws fly further and hurt more.",
      "Place blocks in your team colour to build walls, towers and bridges. Only placed blocks can be broken (hit them with the sword).",
      "On Sky Islands the void below kills: bridge across and knock the other team off. Apples heal 8 health — two per life.",
    ];
  }
  getTouchLayout() { return "stick"; }
  getTouchButtons() { return ["d", "c", "b", "a"]; }
  getTouchButtonLabels() { return { a: "⚔", b: "⤒", c: "▣", d: "⇄" }; }
  getTouchHint() { return "Left stick moves, drag the view to look. ⚔ uses what you hold (hold it to draw the bow), ⤒ jumps, ▣ places a block, ⇄ switches item."; }
  getKeyboardHint() { return "Click the view to take aim. WASD moves, Shift sprints, Space jumps. Left click attacks / draws the bow / breaks placed blocks, right click places a block. 1–4 or the wheel switch items, E eats an apple, V switches the camera."; }

  // ---- start screen: mode and camera --------------------------------------
  _prefs() { const c = saveManager.ensureGame(this.id).custom; c.bb ??= { mode: "duel", view: "first" }; return c.bb; }
  getStartExtras() {
    const p = this._prefs();
    const chip = (label, on, fn) => el("button", { class: `chip${on ? " active" : ""}`, onClick: (e) => { fn(); [...e.currentTarget.parentNode.children].forEach(c => c.classList.toggle("active", c === e.currentTarget)); audioManager.play("select"); } }, label);
    return el("div", { class: "bb-start" }, [
      el("div", { class: "bb-modes" }, Object.entries(MODES).map(([id, m]) => el("button", {
        class: `bb-mode${p.mode === id ? " active" : ""}`,
        onClick: (e) => { p.mode = id; saveManager.saveNow?.(); [...e.currentTarget.parentNode.children].forEach(c => c.classList.toggle("active", c === e.currentTarget)); audioManager.play("select"); },
      }, [el("span", { class: "ic" }, m.icon), el("b", {}, m.name), el("small", {}, m.text)]))),
      el("div", { class: "diff-row" }, [
        chip("👁 First person", p.view === "first", () => { p.view = "first"; }),
        chip("🎥 Third person", p.view === "third", () => { p.view = "third"; }),
      ]),
    ]);
  }

  onInit() {
    if (!this.setup3D({
      clearColor: "#9fd4ff", fogColor: "#b9dcff", fog: [34, 78],
      sky: "linear-gradient(#5aa8ff 0%, #8cc8ff 45%, #cfe8ff 80%, #e9f4ff 100%)",
      lightDir: [0.45, 0.8, 0.38], lightColor: "#c9bea9", ambientSky: "#66789a", ambientGround: "#3e3630",
      maxDpr: 1.5,
    })) return;
    const e = this.engine;
    e.camera.near = 0.05; e.camera.far = 160; e.camera.fov = 72;
    e.mesh("unit", () => Geometry.box(1, 1, 1));
    e.texture("atlas", paintAtlas);
    // Crisp pixels: nearest filtering, no mipmaps bleeding across tiles.
    const gl = e.gl;
    gl.bindTexture(gl.TEXTURE_2D, e.textures.get("atlas"));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    this.overlay2D();
    this._bindLook();
    this.input.onKey("Space", () => { if (this.me?.alive) this.me.wantJump = true; });
    this.input.onKey("KeyE", () => this._eat(this.me));
    this.input.onKey("KeyV", () => { const p = this._prefs(); p.view = p.view === "first" ? "third" : "first"; });
    for (let i = 1; i <= 4; i++) this.input.onKey(`Digit${i}`, () => this._select(this.me, i - 1));
  }

  // ---- look / mouse / touch ------------------------------------------------
  _bindLook() {
    const st = this.stageEl;
    this.pointerLocked = false;
    document.addEventListener("pointerlockchange", this._onLock = () => { this.pointerLocked = document.pointerLockElement === st; });
    document.addEventListener("mousemove", this._onMove = (ev) => {
      if (!this.pointerLocked || this.state !== "playing" || !this.me) return;
      this.me.yaw -= ev.movementX * 0.0024;
      this.me.pitch = clamp(this.me.pitch - ev.movementY * 0.0022, -1.45, 1.45);
    });
    st.addEventListener("mousedown", this._onDown = (ev) => {
      if (this.state !== "playing") return;
      if (!this.pointerLocked && st.requestPointerLock && !this.useTouch) { st.requestPointerLock(); return; }
      if (ev.button === 2) this.mouseR = true; else this.mouseL = true;
      ev.preventDefault();
    });
    window.addEventListener("mouseup", this._onUp = (ev) => { if (ev.button === 2) this.mouseR = false; else this.mouseL = false; });
    st.addEventListener("contextmenu", this._onCtx = (ev) => ev.preventDefault());
    st.addEventListener("wheel", this._onWheel = (ev) => { if (this.state === "playing" && this.me) { this._select(this.me, (this.me.item + (ev.deltaY > 0 ? 1 : 3)) % 4); ev.preventDefault(); } }, { passive: false });
    this._lookId = null;
    st.addEventListener("touchstart", this._onTS = (ev) => {
      if (this._lookId !== null) return;
      const t = ev.changedTouches[0];
      this._lookId = t.identifier; this._look = { x: t.clientX, y: t.clientY };
    }, { passive: true });
    st.addEventListener("touchmove", this._onTM = (ev) => {
      for (const t of ev.changedTouches) {
        if (t.identifier !== this._lookId || !this._look || !this.me) continue;
        this.me.yaw -= (t.clientX - this._look.x) * 0.0068;
        this.me.pitch = clamp(this.me.pitch - (t.clientY - this._look.y) * 0.006, -1.45, 1.45);
        this._look = { x: t.clientX, y: t.clientY };
      }
    }, { passive: true });
    const drop = (ev) => { for (const t of ev.changedTouches) if (t.identifier === this._lookId) { this._lookId = null; this._look = null; } };
    st.addEventListener("touchend", this._onTE = drop, { passive: true });
    st.addEventListener("touchcancel", drop, { passive: true });
  }
  onPause() { if (this.pointerLocked) document.exitPointerLock?.(); this.mouseL = this.mouseR = false; }
  onDestroy() {
    document.removeEventListener("pointerlockchange", this._onLock);
    document.removeEventListener("mousemove", this._onMove);
    window.removeEventListener("mouseup", this._onUp);
    if (document.pointerLockElement === this.stageEl) document.exitPointerLock?.();
    super.onDestroy();
  }

  // ---- match setup ------------------------------------------------------------
  onStart(difficulty) {
    if (!this.canPlay) return;
    const p = this._prefs();
    this.modeId = MODES[p.mode] ? p.mode : "duel";
    this.mode = MODES[this.modeId];
    this.ai = DIFF[difficulty] || DIFF.Normal;
    this.world = new Uint8Array(W * D * H);
    this.placed = new Uint8Array(W * D * H);
    this.dirty = new Set();
    this.spawns = {};
    this.mode.map === "sky" ? this._buildSky() : this._buildArena();
    for (let cz = 0; cz < D / CS; cz++) for (let cx = 0; cx < W / CS; cx++) this.dirty.add(cx + cz * (W / CS));
    this._remesh();

    this.fighters = [];
    this.arrows = [];
    this.parts = [];
    this.feed = [];
    this.teamScore = {};
    let n = 0;
    const names = [...BOT_NAMES].sort(() => Math.random() - 0.5);
    for (const [team, count] of this.mode.teams) {
      this.teamScore[team] = 0;
      for (let i = 0; i < count; i++) {
        const isMe = n === 0;
        const f = {
          id: n, me: isMe, name: isMe ? "You" : names[n % names.length], team, skin: SKINS[(n * 5) % SKINS.length],
          x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, hp: MAX_HP, alive: false, respawn: 0.2,
          kills: 0, deaths: 0, item: 0, cd: 0, charge: -1, blocks: 64, apples: 2, eating: 0, hurtT: 0, inv: 0,
          lastHit: null, lastHitT: 0, sinceHurt: 9, regen: 0, onGround: false, fallFrom: null, walk: 0, swing: 0,
          bot: isMe ? null : { think: 0, target: null, strafe: rnd(-1, 1), strafeT: 0, side: 0, sideT: 0, bowT: rnd(2, 6), aimErr: [0, 0], jumpCrit: false, stuck: 0 },
        };
        this.fighters.push(f);
        n++;
      }
    }
    this.me = this.fighters[0];
    for (const f of this.fighters) this._spawn(f, true);
    this.timeLeft = MATCH_TIME;
    this.over = false;
    this.mouseL = this.mouseR = false;
    this.flash = 0;
    this.camShake = 0;
    this.setScore(0);
    this._hud();
  }

  _idx(x, y, z) { return x + z * W + y * W * D; }
  get(x, y, z) {
    if (y < 0 || y >= H) return AIR;
    if (x < 0 || z < 0 || x >= W || z >= D) return AIR;
    return this.world[this._idx(x, y, z)];
  }
  set(x, y, z, b, placed = false) {
    if (x < 0 || z < 0 || y < 0 || x >= W || z >= D || y >= H) return;
    const i = this._idx(x, y, z);
    this.world[i] = b; this.placed[i] = placed ? 1 : 0;
    const cx = (x / CS) | 0, cz = (z / CS) | 0, n = W / CS;
    this.dirty.add(cx + cz * n);
    // Edits on a chunk border show a face in the neighbour too.
    if (x % CS === 0 && cx > 0) this.dirty.add(cx - 1 + cz * n);
    if (x % CS === CS - 1 && cx < n - 1) this.dirty.add(cx + 1 + cz * n);
    if (z % CS === 0 && cz > 0) this.dirty.add(cx + (cz - 1) * n);
    if (z % CS === CS - 1 && cz < D / CS - 1) this.dirty.add(cx + (cz + 1) * n);
  }
  /** Solid for movement: blocks, plus an invisible wall around the map. */
  solid(x, y, z) {
    if (x < 0 || z < 0 || x >= W || z >= D) return y < H + 6;
    if (y < 0 || y >= H) return false;
    return this.world[this._idx(x, y, z)] !== AIR;
  }

  // ---- maps -------------------------------------------------------------------
  _buildArena() {
    const R = seeded(1234 + Math.floor(Math.random() * 999));
    const base = 4;
    const hgt = new Array(W * D);
    for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
      const h = base + Math.round(1.2 * Math.sin(x * 0.21 + 1.3) * Math.cos(z * 0.18 - 0.6) + 0.8 * Math.sin((x + z) * 0.13));
      hgt[x + z * W] = clamp(h, 3, 6);
    }
    // A flat stone plaza in the middle with a raised centre.
    for (let z = 18; z < 30; z++) for (let x = 18; x < 30; x++) hgt[x + z * W] = base;
    for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
      const h = hgt[x + z * W];
      for (let y = 0; y <= h; y++) this.set(x, y, z, y === 0 ? CORE : y < h - 2 ? STONE : y < h ? DIRT : GRASS);
    }
    for (let z = 18; z < 30; z++) for (let x = 18; x < 30; x++) this.set(x, base, z, BRICK);
    for (let z = 21; z < 27; z++) for (let x = 21; x < 27; x++) this.set(x, base + 1, z, BRICK);
    for (let z = 23; z < 25; z++) for (let x = 23; x < 25; x++) this.set(x, base + 2, z, STONE);
    // Ruins: broken walls and pillars for cover.
    const walls = [[10, 14, 6, 0], [37, 33, 6, 0], [14, 36, 0, 5], [33, 10, 0, 5], [8, 30, 0, 4], [39, 17, 0, 4], [22, 8, 5, 0], [21, 40, 5, 0]];
    for (const [x0, z0, dx, dz] of walls) {
      const len = Math.max(dx, dz);
      for (let k = 0; k < len; k++) {
        const x = x0 + (dx ? k : 0), z = z0 + (dz ? k : 0), top = hgt[x + z * W];
        const tall = 2 + ((k * 7 + x) % 3 === 0 ? 1 : 0) - (k === len - 1 ? 1 : 0);
        for (let y = 1; y <= tall; y++) this.set(x, top + y, z, BRICK);
      }
    }
    for (const [x, z] of [[16, 16], [31, 16], [16, 31], [31, 31]]) {
      const top = hgt[x + z * W];
      for (let y = 1; y <= 4; y++) this.set(x, top + y, z, STONE);
    }
    // Trees.
    let trees = 0;
    for (let tries = 0; tries < 200 && trees < 14; tries++) {
      const x = 4 + ((R() * (W - 8)) | 0), z = 4 + ((R() * (D - 8)) | 0);
      if (x > 14 && x < 34 && z > 14 && z < 34) continue;
      if (z < 9 || z > D - 10) continue;               // keep the spawn sides open
      const top = hgt[x + z * W];
      if (this.get(x, top + 1, z) !== AIR) continue;
      const tH = 4 + ((R() * 2) | 0);
      for (let y = 1; y <= tH; y++) this.set(x, top + y, z, LOG);
      for (let dy = tH - 1; dy <= tH + 1; dy++) for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
        const r = Math.abs(dx) + Math.abs(dz) + (dy === tH + 1 ? 2 : 0);
        if (r > 3 || (dx === 0 && dz === 0 && dy < tH + 1)) continue;
        if (this.get(x + dx, top + dy, z + dz) === AIR) this.set(x + dx, top + dy, z + dz, LEAF);
      }
      trees++;
    }
    // A low glowing border so you can see where the arena ends.
    for (let i = 0; i < W; i++) for (const [x, z] of [[i, 0], [i, D - 1], [0, i], [W - 1, i]]) {
      const top = hgt[x + z * W];
      for (let y = 1; y <= 2; y++) this.set(x, top + y, z, CORE);
    }
    const ground = (x, z) => { for (let y = H - 1; y >= 0; y--) if (this.get(x, y, z) !== AIR) return y + 1; return base + 1; };
    this.spawns.red = [[12, 5], [20, 5], [28, 5], [36, 5], [24, 7]].map(([x, z]) => [x + 0.5, ground(x, z), z + 0.5, 0]);
    this.spawns.blue = [[12, 42], [20, 42], [28, 42], [36, 42], [24, 40]].map(([x, z]) => [x + 0.5, ground(x, z), z + 0.5, Math.PI]);
    this.spawns.any = [[6, 6], [41, 6], [6, 41], [41, 41], [24, 4], [24, 43], [4, 24], [43, 24], [24, 24], [12, 24], [36, 24]]
      .map(([x, z]) => [x + 0.5, ground(x, z), z + 0.5, Math.atan2(24 - x, 24 - z)]);
  }

  _buildSky() {
    const island = (cx, cz, r, top, mat = GRASS, deep = 4) => {
      for (let z = cz - r - 1; z <= cz + r + 1; z++) for (let x = cx - r - 1; x <= cx + r + 1; x++) {
        const d = Math.hypot(x - cx, z - cz);
        if (d > r + 0.4) continue;
        const depth = Math.max(1, Math.round(deep * (1 - d / (r + 1)) + 1));
        for (let k = 0; k < depth; k++) this.set(x, top - k, z, k === 0 ? mat : k < 2 ? DIRT : STONE);
      }
    };
    const top = 12;
    island(24, 7, 5, top); island(24, 40, 5, top);           // the two bases
    island(24, 24, 4, top, BRICK, 3);                          // the middle
    island(10, 24, 3, top + 2); island(38, 24, 3, top + 2);    // side islands, a bit higher
    // Trees on the side islands, a pillar in the middle.
    for (const x of [10, 38]) { for (let y = 1; y <= 4; y++) this.set(x, top + 2 + y, 24, LOG); for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { this.set(x + dx, top + 6, 24 + dz, LEAF); if (!dx || !dz) this.set(x + dx, top + 7, 24 + dz, LEAF); } }
    for (let y = 1; y <= 3; y++) this.set(24, top + y, 24, STONE);
    // Low walls at the back of each base.
    for (let x = 21; x <= 27; x++) { this.set(x, top + 1, 3, PLANK); this.set(x, top + 1, 44, PLANK); }
    this.spawns.red = [[22, 6], [26, 6], [24, 5]].map(([x, z]) => [x + 0.5, top + 1, z + 0.5, 0]);
    this.spawns.blue = [[22, 41], [26, 41], [24, 42]].map(([x, z]) => [x + 0.5, top + 1, z + 0.5, Math.PI]);
    this.spawns.any = [...this.spawns.red, ...this.spawns.blue];
  }

  // ---- meshing -------------------------------------------------------------
  _remesh() {
    for (const c of this.dirty) this.engine.replaceMesh(`chunk${c}`, this._meshChunk(c));
    this.dirty.clear();
  }
  _meshChunk(c) {
    const n = W / CS, cx = (c % n) * CS, cz = ((c / n) | 0) * CS;
    const positions = [], normals = [], uvs = [], indices = [];
    const FACES = [
      { n: [1, 0, 0], d: [1, 0, 0], v: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
      { n: [-1, 0, 0], d: [-1, 0, 0], v: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
      { n: [0, 1, 0], d: [0, 1, 0], v: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
      { n: [0, -1, 0], d: [0, -1, 0], v: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
      { n: [0, 0, 1], d: [0, 0, 1], v: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
      { n: [0, 0, -1], d: [0, 0, -1], v: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
    ];
    const AW = 512, eps = 0.02;
    for (let y = 0; y < H; y++) for (let z = cz; z < cz + CS; z++) for (let x = cx; x < cx + CS; x++) {
      const b = this.world[this._idx(x, y, z)];
      if (!b) continue;
      for (let f = 0; f < 6; f++) {
        const F = FACES[f], nx = x + F.d[0], ny = y + F.d[1], nz = z + F.d[2];
        if (nx < 0 || nz < 0 || nx >= W || nz >= D) continue;
        if (ny >= 0 && ny < H && this.world[this._idx(nx, ny, nz)] !== AIR) continue;
        const t = tileOf(b, f);
        const u0 = (t * TS + eps) / AW, u1 = ((t + 1) * TS - eps) / AW;
        const o = positions.length / 3;
        for (const v of F.v) { positions.push(x + v[0], y + v[1], z + v[2]); normals.push(...F.n); }
        uvs.push(u0, 0.001, u1, 0.001, u1, 0.999, u0, 0.999);
        indices.push(o, o + 1, o + 2, o, o + 2, o + 3);
      }
    }
    return { positions, normals, uvs, indices };
  }

  // ---- fighters ----------------------------------------------------------------
  _spawn(f, first = false) {
    const list = this.mode.ffa ? this.spawns.any : this.spawns[f.team] || this.spawns.any;
    // The free spawn point furthest from any living enemy.
    let best = list[0], bestD = -1;
    const cands = this.mode.ffa ? list : list.slice(0, Math.max(1, list.length));
    for (const s of cands) {
      let dmin = 99;
      for (const o of this.fighters) if (o.alive && o !== f && o.team !== f.team) dmin = Math.min(dmin, Math.hypot(o.x - s[0], o.z - s[2]));
      for (const o of this.fighters) if (o.alive && o !== f && Math.hypot(o.x - s[0], o.z - s[2]) < 0.8) dmin -= 50;
      if (first) dmin = this.fighters.indexOf(f) === list.indexOf(s) ? 999 : dmin + Math.random();
      if (dmin > bestD) { bestD = dmin; best = s; }
    }
    if (first && this.mode.ffa) best = list[this.fighters.indexOf(f) % list.length];
    if (first && !this.mode.ffa) { const mates = this.fighters.filter(o => o.team === f.team); best = list[mates.indexOf(f) % list.length]; }
    Object.assign(f, { x: best[0], y: best[1] + 0.01, z: best[2], yaw: best[3], pitch: 0, vx: 0, vy: 0, vz: 0, hp: MAX_HP, alive: true, respawn: 0,
      blocks: 64, apples: 2, eating: 0, charge: -1, inv: 2, onGround: false, fallFrom: null, lastHit: null, sinceHurt: 9, item: f.me ? f.item : 0 });
    if (f.bot) { f.bot.target = null; f.bot.think = 0; }
  }

  _hud() {
    const me = this.me;
    const score = this.mode.ffa ? `${me.kills}/${this.mode.target}` : `${this.teamScore.red} – ${this.teamScore.blue}`;
    this.setHud({ Score: this.score, Kills: me.kills, Deaths: me.deaths, [this.mode.ffa ? "Goal" : "Red – Blue"]: score });
  }
  _select(f, i) { if (!f || !f.alive || this.state !== "playing") return; if (f.item !== i) { f.item = i; f.charge = -1; f.eating = 0; if (f.me) audioManager.play("click"); } }
  _eye(f) { return [f.x, f.y + EYE, f.z]; }
  _enemy(a, b) { return a !== b && (this.mode.ffa || a.team !== b.team); }

  // ---- actions -----------------------------------------------------------------
  /** Sword swing: hits the first fighter in reach, else breaks a placed block. */
  _swing(f) {
    if (f.cd > 0 || !f.alive) return;
    f.cd = SWORD_CD; f.swing = 1;
    const o = this._eye(f), d = dirOf(f.yaw, f.pitch);
    const blk = this._rayBlock(o, d, BUILD_REACH);
    let best = null, bt = REACH;
    for (const t of this.fighters) {
      if (!t.alive || !this._enemy(f, t)) continue;
      const hit = rayBox(o, d, [t.x - HW - 0.08, t.y, t.z - HW - 0.08], [t.x + HW + 0.08, t.y + PH, t.z + HW + 0.08]);
      if (hit !== null && hit < bt && (!blk || hit < blk.t)) { bt = hit; best = t; }
    }
    if (best) {
      const crit = !f.onGround && f.vy < -0.5;
      const sprint = f.sprinting ? 1.35 : 1;
      this._hurt(best, crit ? 6 : 4, f, [Math.sin(f.yaw) * 6.2 * sprint, best.onGround ? 5.2 : 2.5, Math.cos(f.yaw) * 6.2 * sprint], crit);
      if (f.me || best.me) audioManager.play("hit");
      return;
    }
    if (blk && blk.t <= BUILD_REACH - 0.5 && this.placed[this._idx(blk.x, blk.y, blk.z)]) {
      const b = this.get(blk.x, blk.y, blk.z);
      this.set(blk.x, blk.y, blk.z, AIR);
      this._burst(blk.x + 0.5, blk.y + 0.5, blk.z + 0.5, TEAMS[Object.keys(TEAMS).find(k => TEAMS[k].block === b)]?.color || "#999", 8);
      f.blocks = Math.min(64, f.blocks + 1);
      if (f.me) audioManager.play("pop");
    } else if (f.me) audioManager.play("click");
  }

  _place(f) {
    if (!f.alive || f.blocks <= 0 || (f.placeCd || 0) > 0) return false;
    const o = this._eye(f), d = dirOf(f.yaw, f.pitch);
    const hit = this._rayBlock(o, d, BUILD_REACH);
    if (!hit) return false;
    return this._placeAt(f, hit.x + hit.n[0], hit.y + hit.n[1], hit.z + hit.n[2]);
  }
  _placeAt(f, x, y, z) {
    if (x < 0 || z < 0 || x >= W || z >= D || y < 0 || y >= H - 1 || this.get(x, y, z) !== AIR) return false;
    for (const t of this.fighters) {
      if (!t.alive) continue;
      if (x + 1 > t.x - HW && x < t.x + HW && z + 1 > t.z - HW && z < t.z + HW && y + 1 > t.y && y < t.y + PH) return false;
    }
    this.set(x, y, z, TEAMS[f.team].block, true);
    f.blocks--; f.placeCd = 0.12; f.swing = Math.max(f.swing, 0.5);
    if (f.me) audioManager.play("click");
    return true;
  }

  _shoot(f) {
    const c = clamp(f.charge, 0, 1);
    f.charge = -1;
    if (c < 0.12) return;
    const o = this._eye(f), d = dirOf(f.yaw, f.pitch), sp = 14 + 30 * c;
    this.arrows.push({ x: o[0] + d[0] * 0.4, y: o[1] + d[1] * 0.4 - 0.1, z: o[2] + d[2] * 0.4, vx: d[0] * sp, vy: d[1] * sp, vz: d[2] * sp, owner: f, dmg: Math.round(2 + 7 * c), life: 6, stuck: false });
    if (f.me || Math.hypot(f.x - this.me.x, f.z - this.me.z) < 14) audioManager.play("toggle");
  }

  _eat(f) {
    if (!f?.alive || f.apples <= 0 || f.hp >= MAX_HP || f.eating > 0 || this.state !== "playing") return;
    f.eating = 1.1; f.charge = -1;
  }

  _hurt(t, dmg, by, kb, crit = false) {
    if (!t.alive || t.inv > 0 || t.hurtT > 0) return;
    t.hp -= dmg; t.hurtT = 0.45; t.sinceHurt = 0; t.eating = 0;
    if (by) { t.lastHit = by; t.lastHitT = 8; }
    if (kb) { t.vx += kb[0]; t.vz += kb[2]; t.vy = Math.max(t.vy, kb[1]); t.onGround = false; }
    this._burst(t.x, t.y + 1.2, t.z, crit ? "#fff3a0" : "#ff5a5a", crit ? 10 : 5);
    if (t.me) { this.flash = 0.35; this.camShake = 0.25; }
    if (t.hp <= 0) this._die(t, by, null);
  }

  _die(t, by, how) {
    if (!t.alive) return;
    t.alive = false; t.respawn = 3; t.deaths++; t.hp = 0; t.charge = -1;
    const killer = by && by !== t ? by : (t.lastHitT > 0 ? t.lastHit : null);
    this._burst(t.x, t.y + 1, t.z, TEAMS[t.team].color, 18);
    let msg;
    if (killer) {
      killer.kills++;
      if (this.mode.ffa) this.teamScore[killer.team] = (this.teamScore[killer.team] || 0) + 1;
      else this.teamScore[killer.team]++;
      msg = how === "void" ? `${killer.name} knocked ${t.name} into the void` : how === "fall" ? `${killer.name} sent ${t.name} falling` : `${killer.name} ⚔ ${t.name}`;
      if (killer.me) { this.addScore(100); audioManager.play("coin"); }
    } else {
      msg = how === "void" ? `${t.name} fell into the void` : `${t.name} hit the ground too hard`;
      // A suicide still scores for the other side in team modes.
      if (!this.mode.ffa) { const other = Object.keys(this.teamScore).find(k => k !== t.team); this.teamScore[other]++; }
    }
    this.feed.unshift({ msg, t: 5, mine: killer?.me || t.me, team: killer?.team || t.team });
    this.feed.length = Math.min(this.feed.length, 5);
    if (t.me) { audioManager.play("explosion"); document.pointerLockElement && 0; }
    this._hud();
    this._checkEnd();
  }

  _checkEnd() {
    if (this.over) return;
    const tgt = this.mode.target;
    let winner = null;
    if (this.mode.ffa) { const top = [...this.fighters].sort((a, b) => b.kills - a.kills)[0]; if (top.kills >= tgt) winner = top.team; }
    else for (const k of Object.keys(this.teamScore)) if (this.teamScore[k] >= tgt) winner = k;
    if (winner) this._finish(winner);
  }
  _finish(winner) {
    this.over = true;
    const me = this.me, won = winner === me.team, draw = winner === "draw";
    if (won) this.addScore(500);
    this.setScore(Math.max(0, this.score - me.deaths * 10));
    const rank = [...this.fighters].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths).indexOf(me) + 1;
    const res = this.mode.ffa ? `You finished #${rank} of ${this.fighters.length}.` : `${TEAMS.red.name} ${this.teamScore.red} – ${this.teamScore.blue} ${TEAMS.blue.name}.`;
    setTimeout(() => this.endGame({
      result: draw ? "draw" : won ? "win" : "loss", score: this.score,
      message: `${this.mode.icon} ${this.mode.name}: ${draw ? "a draw" : won ? "victory" : "defeat"}. ${res}`,
      extraStats: [{ label: "Kills", value: me.kills }, { label: "Deaths", value: me.deaths }, { label: "K/D", value: (me.kills / Math.max(1, me.deaths)).toFixed(1) }],
    }), 900);
  }

  // ---- voxel ray -----------------------------------------------------------------
  _rayBlock(o, d, max) {
    let x = Math.floor(o[0]), y = Math.floor(o[1]), z = Math.floor(o[2]);
    const sx = Math.sign(d[0]), sy = Math.sign(d[1]), sz = Math.sign(d[2]);
    const tdx = sx ? Math.abs(1 / d[0]) : Infinity, tdy = sy ? Math.abs(1 / d[1]) : Infinity, tdz = sz ? Math.abs(1 / d[2]) : Infinity;
    let tx = sx ? ((sx > 0 ? x + 1 - o[0] : o[0] - x) * tdx) : Infinity;
    let ty = sy ? ((sy > 0 ? y + 1 - o[1] : o[1] - y) * tdy) : Infinity;
    let tz = sz ? ((sz > 0 ? z + 1 - o[2] : o[2] - z) * tdz) : Infinity;
    let n = [0, 0, 0], t = 0;
    for (let i = 0; i < 64 && t <= max; i++) {
      if (this.get(x, y, z) !== AIR) return { x, y, z, n, t };
      if (tx < ty && tx < tz) { x += sx; t = tx; tx += tdx; n = [-sx, 0, 0]; }
      else if (ty < tz) { y += sy; t = ty; ty += tdy; n = [0, -sy, 0]; }
      else { z += sz; t = tz; tz += tdz; n = [0, 0, -sz]; }
    }
    return null;
  }
  _clearLine(a, b) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(...d);
    const hit = this._rayBlock(a, [d[0] / len, d[1] / len, d[2] / len], len);
    return !hit;
  }

  // ---- physics ------------------------------------------------------------------
  _collides(x, y, z) {
    const x0 = Math.floor(x - HW), x1 = Math.floor(x + HW - 1e-4), z0 = Math.floor(z - HW), z1 = Math.floor(z + HW - 1e-4);
    const y0 = Math.floor(y), y1 = Math.floor(y + PH - 1e-4);
    for (let yy = y0; yy <= y1; yy++) for (let zz = z0; zz <= z1; zz++) for (let xx = x0; xx <= x1; xx++) if (this.solid(xx, yy, zz)) return true;
    return false;
  }
  _moveAxis(f, axis, d) {
    const steps = Math.max(1, Math.ceil(Math.abs(d) / 0.4)), s = d / steps;
    for (let i = 0; i < steps; i++) {
      f[axis] += s;
      if (!this._collides(f.x, f.y, f.z)) continue;
      if (axis === "y") {
        if (s < 0) { f.y = Math.floor(f.y) + 1; f.onGround = true; } else f.y = Math.floor(f.y + PH) - PH - 1e-3;
        f.vy = 0;
      } else {
        const p = f[axis];
        f[axis] = s > 0 ? Math.floor(p + HW) - HW - 1e-3 : Math.floor(p - HW) + 1 + HW + 1e-3;
        if (axis === "x") f.vx = 0; else f.vz = 0;
        f.hitWall = true;
      }
      return;
    }
  }
  _physics(f, dt, mx, mz, sprint) {
    // mx/mz: wanted direction in world space, length 0..1.
    const speed = sprint ? SPRINT : WALK;
    const ctrl = f.onGround ? 14 : 3.2;
    const k = Math.min(1, ctrl * dt);
    f.vx += (mx * speed - f.vx) * k;
    f.vz += (mz * speed - f.vz) * k;
    if (f.wantJump && f.onGround) { f.vy = JUMP; f.onGround = false; if (f.me) audioManager.play("jump"); }
    f.wantJump = false;
    f.vy = Math.max(-40, f.vy - GRAV * dt);
    const wasGround = f.onGround;
    f.onGround = false; f.hitWall = false;
    this._moveAxis(f, "x", f.vx * dt);
    this._moveAxis(f, "z", f.vz * dt);
    this._moveAxis(f, "y", f.vy * dt);
    // Fall damage, counted from the highest point of the fall.
    if (!f.onGround) { if (f.fallFrom === null || f.y > f.fallFrom) f.fallFrom = f.y; }
    else if (!wasGround && f.fallFrom !== null) {
      const h = f.fallFrom - f.y;
      if (h > 3.6) { const dmg = Math.floor((h - 3) * 1.6); f.hp -= dmg; f.sinceHurt = 0; if (f.me) { this.flash = 0.3; audioManager.play("hit"); } if (f.hp <= 0) this._die(f, null, "fall"); }
      f.fallFrom = null;
    }
    if (f.onGround) f.fallFrom = null;
    if (f.y < VOID_Y && f.alive) this._die(f, null, "void");
    f.walk += Math.hypot(f.vx, f.vz) * dt * 2.2;
  }

  // ---- update -------------------------------------------------------------------
  onUpdate(dt) {
    if (!this.canPlay || !this.fighters) return;
    dt = Math.min(dt, 0.05);
    if (!this.over) this.timeLeft -= dt;
    if (this.timeLeft <= 0 && !this.over) {
      if (this.mode.ffa) { const s = [...this.fighters].sort((a, b) => b.kills - a.kills); this._finish(s[0].kills === s[1].kills ? "draw" : s[0].team); }
      else this._finish(this.teamScore.red === this.teamScore.blue ? "draw" : this.teamScore.red > this.teamScore.blue ? "red" : "blue");
    }
    if (this.flash > 0) this.flash -= dt;
    if (this.camShake > 0) this.camShake -= dt;
    for (const n of this.feed) n.t -= dt;
    this.feed = this.feed.filter(n => n.t > 0);

    this._playerInput(dt);
    for (const f of this.fighters) {
      if (!f.alive) { f.respawn -= dt; if (f.respawn <= 0 && !this.over) this._spawn(f); continue; }
      if (f.bot) this._botThink(f, dt);
      f.cd = Math.max(0, f.cd - dt); f.placeCd = Math.max(0, (f.placeCd || 0) - dt);
      f.hurtT = Math.max(0, f.hurtT - dt); f.inv = Math.max(0, f.inv - dt); f.lastHitT = Math.max(0, f.lastHitT - dt);
      f.swing = Math.max(0, f.swing - dt * 3.5);
      f.sinceHurt += dt;
      if (f.charge >= 0) f.charge = Math.min(1.25, f.charge + dt);
      if (f.eating > 0) { f.eating -= dt; if (f.eating <= 0) { f.apples--; f.hp = Math.min(MAX_HP, f.hp + 8); if (f.me) audioManager.play("coin"); } }
      // Slow natural regeneration once you've been out of a fight for a bit.
      if (f.sinceHurt > 5 && f.hp < MAX_HP) { f.regen += dt; if (f.regen > 1.1) { f.regen = 0; f.hp = Math.min(MAX_HP, f.hp + 1); } }
      this._physics(f, dt, f.mx || 0, f.mz || 0, f.sprinting);
    }
    this._arrows(dt);
    for (const p of this.parts) { p.life -= dt; p.vy -= 18 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
    this.parts = this.parts.filter(p => p.life > 0);
    if (this.dirty.size) this._remesh();
    this._hud();
  }

  _playerInput(dt) {
    const f = this.me;
    if (!f.alive || this.over) { f.mx = f.mz = 0; this.mouseL = false; return; }
    const ax = this.input.axes();
    const fwd = -ax.y, str = ax.x;
    const m = Math.min(1, Math.hypot(fwd, str));
    const k = m > 0 ? m / Math.hypot(fwd, str) : 0;
    const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw);
    // Right of the view is -cross(up, forward) = (-fz, 0, fx).
    f.mx = (fx * fwd - fz * str) * k;
    f.mz = (fz * fwd + fx * str) * k;
    f.sprinting = (this.input.isDown("ShiftLeft", "ShiftRight") || (this.useTouch && m > 0.92)) && fwd > 0.4 && f.eating <= 0 && f.charge < 0;
    const v = this.input.virtual;
    if (v.b) f.wantJump = true;
    if (this.input.consumeTap("d")) this._select(f, (f.item + 1) % 4);
    const useHeld = this.mouseL || v.a;
    // Item use: sword swings while held, bow draws while held and fires on release.
    if (f.item === 0) { if (useHeld) this._swing(f); }
    else if (f.item === 1) {
      if (useHeld && f.charge < 0) f.charge = 0;
      else if (!useHeld && f.charge >= 0) this._shoot(f);
    } else if (f.item === 2) { if (this.mouseL) this._swing(f); else if (v.a) this._place(f); }
    else if (f.item === 3) { if (useHeld) this._eat(f); }
    if (this.mouseR || v.c) this._place(f);
    if (f.eating > 0 || f.charge >= 0) { f.mx *= 0.35; f.mz *= 0.35; }
    void dt;
  }

  _arrows(dt) {
    for (const a of this.arrows) {
      a.life -= dt;
      if (a.stuck) continue;
      const steps = Math.ceil(Math.hypot(a.vx, a.vy, a.vz) * dt / 0.3) || 1;
      for (let s = 0; s < steps && !a.stuck && a.life > 0; s++) {
        const h = dt / steps;
        a.vy -= 20 * h;
        a.x += a.vx * h; a.y += a.vy * h; a.z += a.vz * h;
        if (this.solid(Math.floor(a.x), Math.floor(a.y), Math.floor(a.z)) && a.y >= 0) { a.stuck = true; a.life = Math.min(a.life, 2.5); break; }
        for (const t of this.fighters) {
          if (!t.alive || !this._enemy(a.owner, t)) continue;
          if (a.x > t.x - HW - 0.1 && a.x < t.x + HW + 0.1 && a.z > t.z - HW - 0.1 && a.z < t.z + HW + 0.1 && a.y > t.y && a.y < t.y + PH) {
            const sp = Math.hypot(a.vx, a.vz) || 1;
            this._hurt(t, a.dmg, a.owner, [a.vx / sp * 3.5, 3, a.vz / sp * 3.5]);
            if (a.owner.me) audioManager.play("hit");
            a.life = 0; break;
          }
        }
      }
      if (a.y < VOID_Y) a.life = 0;
    }
    this.arrows = this.arrows.filter(a => a.life > 0);
  }

  _burst(x, y, z, color, n) {
    for (let i = 0; i < n && this.parts.length < 220; i++) this.parts.push({ x, y, z, vx: rnd(-3, 3), vy: rnd(1, 5), vz: rnd(-3, 3), life: rnd(0.35, 0.8), color, s: rnd(0.07, 0.14) });
  }

  // ---- bots ------------------------------------------------------------------------
  _botThink(f, dt) {
    const b = f.bot, ai = this.ai;
    b.think -= dt; b.strafeT -= dt; b.sideT -= dt; b.bowT -= dt;
    // Pick a target now and then: the nearest enemy, staying on the old one unless another is much closer.
    if (b.think <= 0) {
      b.think = ai.react + rnd(0, 0.2);
      let best = null, bd = 1e9;
      for (const t of this.fighters) {
        if (!t.alive || !this._enemy(f, t)) continue;
        let d = Math.hypot(t.x - f.x, t.z - f.z) + Math.abs(t.y - f.y) * 1.5;
        if (t === b.target) d -= 4;
        if (d < bd) { bd = d; best = t; }
      }
      b.target = best;
      b.aimErr = [rnd(-1, 1) * ai.aim, rnd(-1, 1) * ai.aim * 0.6];
    }
    const t = b.target;
    f.mx = f.mz = 0; f.sprinting = false;
    if (f.hp < 9 && f.apples > 0 && f.eating <= 0 && (!t || Math.hypot(t.x - f.x, t.z - f.z) > 6)) { f.item = 3; this._eat(f); }
    if (f.eating > 0) return;
    if (!t) return;
    const dx = t.x - f.x, dz = t.z - f.z, dist = Math.hypot(dx, dz);
    const wantYaw = Math.atan2(dx, dz);
    const eye = this._eye(f), tgt = [t.x, t.y + 1.2, t.z];
    const wantPitch = Math.atan2(tgt[1] - eye[1], dist);
    // Turn towards the target at a human-ish rate, with a little aim error.
    const turn = (a, goal, rate) => { let d = goal - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + clamp(d, -rate * dt, rate * dt); };
    f.yaw = turn(f.yaw, wantYaw + b.aimErr[0], 7 + (1 - ai.aim) * 5);
    f.pitch = turn(f.pitch, wantPitch + b.aimErr[1], 6);

    const see = this._clearLine(eye, tgt);
    // Bow at range, when there's a clear line.
    if (f.charge >= 0) {
      const lead = dist / (14 + 30 * Math.min(1, f.charge));
      const px = t.x + t.vx * lead, pz = t.z + t.vz * lead;
      const ld = Math.hypot(px - f.x, pz - f.z);
      f.yaw = Math.atan2(px - f.x, pz - f.z) + b.aimErr[0] * 0.6;
      f.pitch = Math.atan2(t.y + 1.1 - eye[1] + 0.5 * 20 * lead * lead * 0.92, ld) + b.aimErr[1] * 0.4;
      if (f.charge >= b.draw || !see) this._shoot(f);
      return;
    }
    if (dist > 9 && dist < 30 && see && b.bowT <= 0 && Math.random() < ai.bow) {
      f.item = 1; f.charge = 0; b.draw = rnd(0.75, 1.05); b.bowT = rnd(3, 7);
      return;
    }
    if (b.bowT <= 0) b.bowT = rnd(1.5, 4);
    f.item = 0;

    // Move: straight at the target; strafe when close.
    let mx = Math.sin(wantYaw), mz = Math.cos(wantYaw), go = 1;
    if (dist < 2.4) go = -0.2;
    else if (dist < 4.5) go = 0.55;
    if (dist < 5 && ai.strafe > 0) {
      if (b.strafeT <= 0) { b.strafe = Math.random() < 0.5 ? -1 : 1; b.strafeT = rnd(0.6, 1.6); }
      mx += Math.cos(wantYaw) * b.strafe * 0.6 * ai.strafe; mz += -Math.sin(wantYaw) * b.strafe * 0.6 * ai.strafe;
    }
    if (b.sideT > 0) { mx += Math.cos(wantYaw) * b.side * 1.2; mz += -Math.sin(wantYaw) * b.side * 1.2; }
    const len = Math.hypot(mx, mz) || 1;
    mx = mx / len * go; mz = mz / len * go;
    f.sprinting = dist > 6 && go > 0.9;

    // Ahead: a step to jump, a wall to go round (or a placed wall to break),
    // a drop to stop at — or, over the void, a bridge to build.
    const ax = f.x + mx * 0.75, az = f.z + mz * 0.75;
    const bx = Math.floor(ax), bz = Math.floor(az), fy = Math.floor(f.y + 0.01);
    const foot = this.solid(bx, fy, bz), head = this.solid(bx, fy + 1, bz);
    if (foot && !head && !this.solid(bx, fy + 2, bz) && f.onGround) f.wantJump = true;
    else if (foot && head) {
      if (this.placed[this._idx(bx, fy + 1, bz)] || this.placed[this._idx(bx, fy, bz)]) {
        const saveP = f.pitch; f.pitch = this.placed[this._idx(bx, fy, bz)] ? -0.5 : 0.05; f.yaw = Math.atan2(mx, mz); this._swing(f); f.pitch = saveP;
      } else if (b.sideT <= 0) { b.side = Math.random() < 0.5 ? -1 : 1; b.sideT = rnd(0.8, 1.6); }
    }
    let ground = false;
    for (let k = 1; k <= 4 && !ground; k++) if (this.solid(bx, fy - k, bz)) ground = true;
    if (!ground && f.onGround && go > 0) {
      const needBridge = this.mode.map === "sky" || !this.solid(bx, fy - 1, bz);
      if (needBridge && f.blocks > 0 && (this.mode.map === "sky")) {
        // Bridge: block under the next step, walking slowly.
        if (!this._placeAt(f, bx, fy - 1, bz) && !this.solid(bx, fy - 1, bz)) { mx = mz = 0; }
        else { mx *= 0.45; mz *= 0.45; f.sprinting = false; }
      } else if (this.mode.map === "sky") { mx = mz = 0; }
    }
    f.mx = mx; f.mz = mz;
    // Never walk backwards off an edge.
    if (go < 0) { const rx = Math.floor(f.x + mx * 0.8), rz = Math.floor(f.z + mz * 0.8); let g = false; for (let k = 1; k <= 3; k++) if (this.solid(rx, fy - k, rz)) g = true; if (!g) { f.mx = f.mz = 0; } }

    // Attack in reach; on Hard, time the hit to land while falling.
    if (dist < REACH + 0.2 && Math.abs(t.y - f.y) < 2.2 && f.cd <= 0) {
      if (f.onGround && Math.random() < ai.crit * dt * 6) f.wantJump = true;
      if (!f.onGround && f.vy > 0 && Math.random() < ai.crit) return;   // wait for the fall
      if (Math.random() < ai.cps) {
        const sy = f.yaw, sp = f.pitch;
        if (Math.random() > ai.hit) f.yaw += (Math.random() < 0.5 ? -1 : 1) * 0.5;
        this._swing(f);
        f.yaw = sy; f.pitch = sp;
      }
    }
    // Stuck detection: jump and sidestep if not moving while trying to.
    const moving = Math.hypot(f.vx, f.vz);
    b.stuck = go > 0.5 && moving < 0.4 ? b.stuck + dt : 0;
    if (b.stuck > 0.6) { f.wantJump = true; b.side = Math.random() < 0.5 ? -1 : 1; b.sideT = 1; b.stuck = 0; }
  }

  // ---- render ------------------------------------------------------------------
  onRender() {
    if (!this.canPlay || !this.fighters) return;
    const e = this.engine, me = this.me, view = this._prefs().view;
    // Camera.
    const d = dirOf(me.yaw, me.pitch);
    let eye = this._eye(me);
    if (!me.alive) {
      const a = performance.now() / 4000;
      eye = [me.x + Math.sin(a) * 6, me.y + 6, me.z + Math.cos(a) * 6];
      e.camera.pos = eye; e.camera.target = [me.x, me.y + 1, me.z];
    } else if (view === "third") {
      // Over the right shoulder, pulled in when a wall is behind.
      const r = [-Math.cos(me.yaw) * 0.75, 0.35, Math.sin(me.yaw) * 0.75];
      const piv = [eye[0] + r[0], eye[1] + r[1], eye[2] + r[2]];
      let back = 3.6;
      const hit = this._rayBlock(piv, [-d[0], -d[1], -d[2]], 3.8);
      if (hit) back = Math.max(0.5, hit.t - 0.3);
      e.camera.pos = [piv[0] - d[0] * back, piv[1] - d[1] * back, piv[2] - d[2] * back];
      e.camera.target = [piv[0] + d[0] * 6, piv[1] + d[1] * 6, piv[2] + d[2] * 6];
    } else {
      const sh = this.camShake > 0 ? this.camShake * 0.08 : 0;
      const bob = me.onGround ? Math.sin(me.walk * 3) * 0.04 * Math.min(1, Math.hypot(me.vx, me.vz) / 4) : 0;
      e.camera.pos = [eye[0] + rnd(-sh, sh), eye[1] + bob + rnd(-sh, sh), eye[2]];
      e.camera.target = [eye[0] + d[0], eye[1] + bob + d[1], eye[2] + d[2]];
    }
    e.camera.fov = me.sprinting ? 78 : me.charge >= 0 ? 66 : 72;
    e.beginFrame();
    const n = (W / CS) * (D / CS);
    for (let c = 0; c < n; c++) e.draw(`chunk${c}`, { texture: "atlas" });

    // Targeted block outline.
    if (me.alive && !this.over) {
      const hit = this._rayBlock(this._eye(me), d, BUILD_REACH);
      if (hit) e.draw("unit", { pos: [hit.x + 0.5, hit.y + 0.5, hit.z + 0.5], scale: [1.02, 1.02, 1.02], color: this.placed[this._idx(hit.x, hit.y, hit.z)] ? "#ffffff" : "#000000", emissive: 1, alpha: 0.13 });
    }
    for (const f of this.fighters) if (f.alive && (!f.me || view === "third")) this._drawFighter(e, f);
    for (const a of this.arrows) {
      const sp = Math.hypot(a.vx, a.vy, a.vz) || 1;
      const yaw = Math.atan2(a.vx, a.vz), pitch = Math.asin(clamp(a.vy / sp, -1, 1));
      e.draw("unit", { pos: [a.x, a.y, a.z], rot: [-pitch, yaw, 0], scale: [0.05, 0.05, 0.75], color: "#c9a26b" });
    }
    for (const p of this.parts) e.draw("unit", { pos: [p.x, p.y, p.z], scale: [p.s, p.s, p.s], color: p.color, emissive: 0.4, alpha: Math.min(1, p.life * 2) });
    if (me.alive && view === "first") this._drawHeld(e, me);
    this._overlay(this.hudCtx);
  }

  /** A blocky fighter: helmet with a team crest, tunic, arms and legs that swing. */
  _drawFighter(e, f) {
    const team = TEAMS[f.team];
    const sp = Math.min(1, Math.hypot(f.vx, f.vz) / 4.5);
    const sw = Math.sin(f.walk * 3) * 0.7 * sp;
    const hurt = f.hurtT > 0.3;
    const glow = f.inv > 0 ? 0.35 + Math.sin(performance.now() / 90) * 0.15 : 0;
    const yaw = f.yaw;
    const at = (lx, ly, lz) => { const r = rot(0, yaw, [lx, ly, lz]); return [f.x + r[0], f.y + r[1], f.z + r[2]]; };
    const part = (pivot, rx, off, size, color, em = 0) => {
      const r = rot(rx, yaw, off);
      e.draw("unit", { model: M4.compose([pivot[0] + r[0], pivot[1] + r[1], pivot[2] + r[2]], [rx, yaw, 0], size), color: hurt ? "#ff6b6b" : color, emissive: Math.max(em, glow) });
    };
    e.shadow(f.x, f.z, 0.45, { y: Math.floor(f.y + 0.01) + 0.02 - (f.onGround ? 0 : 0), alpha: f.onGround ? 0.3 : 0.12 });
    // Legs
    part(at(-0.13, 0.75, 0), sw, [0, -0.375, 0], [0.24, 0.75, 0.26], team.dark);
    part(at(0.13, 0.75, 0), -sw, [0, -0.375, 0], [0.24, 0.75, 0.26], team.dark);
    // Body + belt
    part(at(0, 0.75, 0), 0, [0, 0.36, 0], [0.52, 0.72, 0.3], team.color);
    part(at(0, 0.75, 0), 0, [0, 0.06, 0], [0.54, 0.1, 0.32], "#3a2a1c");
    // Arms: the right one swings the item.
    const swingA = f.swing > 0 ? -Math.sin(f.swing * Math.PI) * 1.6 : 0;
    const aim = f.charge >= 0 ? -Math.PI / 2 - f.pitch : 0;
    part(at(-0.36, 1.4, 0), aim || -sw * 0.8, [0, -0.32, 0], [0.2, 0.68, 0.22], team.color);
    const rArm = aim || (sw * 0.8 + swingA - (f.item === 0 ? 0.25 : 0));
    const sh = at(0.36, 1.4, 0);
    part(sh, rArm, [0, -0.32, 0], [0.2, 0.68, 0.22], team.color);
    part(sh, rArm, [0, -0.6, 0], [0.18, 0.14, 0.2], f.skin);
    // Held item in the right hand.
    const hand = (off, size, color, em = 0) => part(sh, rArm, off, size, color, em);
    if (f.item === 0) { hand([0, -0.66, 0.3], [0.05, 0.08, 0.7], "#e8eef7", 0.15); hand([0, -0.66, -0.02], [0.18, 0.06, 0.06], "#7a5a2a"); }
    else if (f.item === 1) { hand([0, -0.66, 0.05], [0.05, 0.75, 0.06], "#8a5a2c"); }
    else if (f.item === 2) { hand([0, -0.7, 0.12], [0.22, 0.22, 0.22], team.color); }
    else { hand([0, -0.7, 0.1], [0.2, 0.2, 0.2], "#e23a3a"); }
    // Head: skin, a helmet with a crest in team colour, and a dark visor slit.
    const neck = at(0, 1.47, 0), hp = -f.pitch * 0.6;
    part(neck, hp, [0, 0.23, 0], [0.44, 0.44, 0.44], f.skin);
    part(neck, hp, [0, 0.4, -0.02], [0.48, 0.16, 0.5], "#b8c2d0");
    part(neck, hp, [0, 0.52, -0.02], [0.1, 0.12, 0.46], team.color, 0.15);
    part(neck, hp, [-0.1, 0.26, 0.225], [0.08, 0.06, 0.02], "#1a1a22");
    part(neck, hp, [0.1, 0.26, 0.225], [0.08, 0.06, 0.02], "#1a1a22");
  }

  /** First-person: the held item in the lower right of the view. */
  _drawHeld(e, f) {
    const d = dirOf(f.yaw, f.pitch);
    const right = [-Math.cos(f.yaw), 0, Math.sin(f.yaw)];
    const up = [-Math.sin(f.pitch) * Math.sin(f.yaw), Math.cos(f.pitch), -Math.sin(f.pitch) * Math.cos(f.yaw)];
    const eye = e.camera.pos;
    const sw = f.swing > 0 ? Math.sin(f.swing * Math.PI) : 0;
    const bob = Math.sin(f.walk * 3) * 0.02 * Math.min(1, Math.hypot(f.vx, f.vz) / 4);
    const at = (r, u, fw) => [eye[0] + right[0] * r + up[0] * u + d[0] * fw, eye[1] + right[1] * r + up[1] * u + d[1] * fw, eye[2] + right[2] * r + up[2] * u + d[2] * fw];
    const team = TEAMS[f.team];
    if (f.item === 0) {
      // Blade along the local up axis, leaning forward; a swing tips it down and across.
      const rx = -f.pitch + 0.55 + sw * 1.1, ry = f.yaw - 0.25 - sw * 0.3;
      const hilt = at(0.34 - sw * 0.14, -0.36 + bob, 0.62);
      const along = (k) => { const v = rot(rx, ry, [0, k, 0]); return [hilt[0] + v[0], hilt[1] + v[1], hilt[2] + v[2]]; };
      e.draw("unit", { pos: along(0.2), rot: [rx, ry, 0], scale: [0.045, 0.36, 0.02], color: "#dfe7f2", emissive: 0.2 });
      e.draw("unit", { pos: along(0.02), rot: [rx, ry, 0], scale: [0.15, 0.03, 0.04], color: "#c9a23a" });
      e.draw("unit", { pos: along(-0.06), rot: [rx, ry, 0], scale: [0.035, 0.12, 0.035], color: "#6a4a24" });
    } else if (f.item === 1) {
      const c = f.charge >= 0 ? Math.min(1, f.charge) : 0;
      const p = at(0.22 - c * 0.18, -0.26 + bob + c * 0.08, 0.55);
      e.draw("unit", { pos: p, rot: [-f.pitch, f.yaw, 0.3 - c * 0.3], scale: [0.03, 0.5, 0.03], color: "#8a5a2c" });
      if (c > 0) e.draw("unit", { pos: at(0.22 - c * 0.18, -0.26 + bob + c * 0.08, 0.5 + 0.1 - c * 0.12), rot: [-f.pitch, f.yaw, 0], scale: [0.015, 0.015, 0.5], color: "#d8b47a" });
    } else if (f.item === 2) {
      e.draw("unit", { pos: at(0.34, -0.3 + bob + sw * 0.05, 0.62 + sw * 0.1), rot: [-f.pitch, f.yaw + 0.5, 0], scale: [0.13, 0.13, 0.13], color: team.color });
    } else {
      const ea = f.eating > 0 ? Math.sin(performance.now() / 70) * 0.03 : 0;
      e.draw("unit", { pos: at(0.28 - (f.eating > 0 ? 0.2 : 0), -0.26 + bob + ea + (f.eating > 0 ? 0.1 : 0), 0.5), rot: [-f.pitch, f.yaw + 0.4, 0], scale: [0.17, 0.17, 0.17], color: "#e23a3a" });
    }
  }

  _overlay(ctx) {
    if (!ctx) return;
    const Wv = this.viewW, Hv = this.viewH, me = this.me, e = this.engine;
    ctx.clearRect(0, 0, Wv, Hv);
    // Name tags and health bars over other fighters.
    for (const f of this.fighters) {
      if (!f.alive || f.me) continue;
      const p = e.project([f.x, f.y + PH + 0.45, f.z], Wv, Hv);
      if (!p.visible || p.depth > 40) continue;
      if (!f.me && !this._clearLine(e.camera.pos, [f.x, f.y + PH, f.z]) && this._enemy(me, f)) continue;
      const s = clamp(14 / p.depth, 0.55, 1.1);
      ctx.font = `700 ${Math.round(12 * s)}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      const tw = ctx.measureText(f.name).width + 10;
      ctx.fillStyle = "rgba(0,0,0,.45)"; ctx.fillRect(p.x - tw / 2, p.y - 16 * s, tw, 15 * s);
      ctx.fillStyle = TEAMS[f.team].color; ctx.fillText(f.name, p.x, p.y - 4.5 * s);
      const bw = 40 * s;
      ctx.fillStyle = "rgba(0,0,0,.5)"; ctx.fillRect(p.x - bw / 2, p.y + 2, bw, 4 * s);
      ctx.fillStyle = f.hp > 10 ? "#5be37a" : f.hp > 5 ? "#ffd23f" : "#ff5a5a"; ctx.fillRect(p.x - bw / 2, p.y + 2, bw * f.hp / MAX_HP, 4 * s);
    }
    const cx = Wv / 2, cy = Hv / 2;
    if (me.alive) {
      // Crosshair.
      ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx - 8, cy); ctx.lineTo(cx + 8, cy); ctx.moveTo(cx, cy - 8); ctx.lineTo(cx, cy + 8); ctx.stroke();
      if (me.cd > 0 && me.item === 0) { ctx.fillStyle = "rgba(255,255,255,.6)"; ctx.fillRect(cx - 10, cy + 12, 20 * (1 - me.cd / SWORD_CD), 2); }
      if (me.charge >= 0) { ctx.fillStyle = "rgba(0,0,0,.4)"; ctx.fillRect(cx - 30, cy + 16, 60, 5); ctx.fillStyle = me.charge >= 1 ? "#ffd23f" : "#fff"; ctx.fillRect(cx - 30, cy + 16, 60 * Math.min(1, me.charge), 5); }
      if (me.eating > 0) { ctx.fillStyle = "rgba(0,0,0,.4)"; ctx.fillRect(cx - 30, cy + 16, 60, 5); ctx.fillStyle = "#ff6b6b"; ctx.fillRect(cx - 30, cy + 16, 60 * (1 - me.eating / 1.1), 5); }
      // Hotbar.
      const items = [["⚔", "Sword"], ["🏹", "Bow"], ["▣", `${me.blocks}`], ["🍎", `${me.apples}`]];
      const sz = Math.min(52, Wv / 9), hx = cx - sz * 2 - 6, hy = Hv - sz - (this.useTouch ? 14 : 12);
      items.forEach(([ic, lb], i) => {
        const x = hx + i * (sz + 4);
        ctx.fillStyle = i === me.item ? "rgba(255,255,255,.28)" : "rgba(0,0,0,.42)";
        ctx.fillRect(x, hy, sz, sz);
        ctx.strokeStyle = i === me.item ? "#fff" : "rgba(255,255,255,.25)"; ctx.lineWidth = i === me.item ? 2.5 : 1; ctx.strokeRect(x, hy, sz, sz);
        ctx.textAlign = "center";
        if (i === 2) { ctx.fillStyle = TEAMS[me.team].color; ctx.fillRect(x + sz * 0.28, hy + sz * 0.18, sz * 0.44, sz * 0.44); }
        else { ctx.font = `${Math.round(sz * 0.5)}px system-ui, sans-serif`; ctx.fillText(ic, x + sz / 2, hy + sz * 0.6); }
        ctx.font = `800 ${Math.round(sz * 0.22)}px system-ui, sans-serif`; ctx.fillStyle = "#fff";
        ctx.fillText(i >= 2 ? lb : `${i + 1}`, x + sz / 2, hy + sz - 4);
      });
      // Hearts: ten, each worth two health.
      const hs = Math.min(18, sz * 0.36);
      for (let i = 0; i < 10; i++) {
        const v = clamp(me.hp - i * 2, 0, 2), x = hx + i * (hs + 2), y = hy - hs - 6;
        heart(ctx, x, y, hs, "rgba(0,0,0,.5)", 1);
        if (v > 0) heart(ctx, x, y, hs, me.hurtT > 0.3 ? "#fff" : "#ff3b4e", v / 2);
      }
    } else if (!this.over) {
      ctx.fillStyle = "rgba(90,0,10,.35)"; ctx.fillRect(0, 0, Wv, Hv);
      this.gfx.label(ctx, "You were knocked out", cx, cy - 20, { size: 26, weight: 800, color: "#fff" });
      this.gfx.label(ctx, `Back in ${Math.max(0, me.respawn).toFixed(1)}s`, cx, cy + 14, { size: 16, weight: 700, color: "rgba(255,255,255,.85)" });
    }
    if (this.flash > 0) { ctx.fillStyle = `rgba(255,40,60,${this.flash * 0.45})`; ctx.fillRect(0, 0, Wv, Hv); }
    // Score and clock.
    const tl = Math.max(0, Math.ceil(this.timeLeft));
    const clock = `${Math.floor(tl / 60)}:${String(tl % 60).padStart(2, "0")}`;
    ctx.textAlign = "center";
    if (this.mode.ffa) {
      const top = [...this.fighters].sort((a, b) => b.kills - a.kills).slice(0, 3);
      const txt = top.map(f => `${f.name} ${f.kills}`).join("  ·  ");
      ctx.font = "800 14px system-ui, sans-serif";
      const w = ctx.measureText(txt).width + 90;
      ctx.fillStyle = "rgba(0,0,0,.45)"; ctx.fillRect(cx - w / 2, 8, w, 28);
      ctx.fillStyle = "#fff"; ctx.fillText(`${clock}   ${txt}`, cx, 27);
    } else {
      ctx.fillStyle = "rgba(0,0,0,.45)"; ctx.fillRect(cx - 105, 8, 210, 30);
      ctx.font = "900 20px system-ui, sans-serif";
      ctx.fillStyle = TEAMS.red.color; ctx.fillText(String(this.teamScore.red), cx - 62, 30);
      ctx.fillStyle = TEAMS.blue.color; ctx.fillText(String(this.teamScore.blue), cx + 62, 30);
      ctx.font = "800 13px system-ui, sans-serif"; ctx.fillStyle = "#fff"; ctx.fillText(clock, cx, 22);
      ctx.font = "700 10px system-ui, sans-serif"; ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.fillText(`first to ${this.mode.target}`, cx, 34);
    }
    // Kill feed.
    ctx.textAlign = "right"; ctx.font = "700 13px system-ui, sans-serif";
    this.feed.forEach((n, i) => {
      const w = ctx.measureText(n.msg).width + 14, y = 48 + i * 22;
      ctx.fillStyle = n.mine ? "rgba(255,255,255,.22)" : "rgba(0,0,0,.42)"; ctx.fillRect(Wv - 10 - w, y - 15, w, 20);
      ctx.fillStyle = TEAMS[n.team]?.color || "#fff"; ctx.fillText(n.msg, Wv - 17, y);
    });
    if (!this.pointerLocked && !this.useTouch && this.state === "playing") this.gfx.label(ctx, "Click the view to take aim", cx, cy + 46, { size: 13, weight: 700, color: "rgba(255,255,255,.75)" });
  }
}

function heart(ctx, x, y, s, color, frac) {
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, s * frac, s); ctx.clip();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x + s / 2, y + s * 0.92);
  ctx.bezierCurveTo(x - s * 0.1, y + s * 0.45, x + s * 0.08, y - s * 0.05, x + s / 2, y + s * 0.28);
  ctx.bezierCurveTo(x + s * 0.92, y - s * 0.05, x + s * 1.1, y + s * 0.45, x + s / 2, y + s * 0.92);
  ctx.fill();
  ctx.restore();
}

export default BlockBrawl3DGame;
