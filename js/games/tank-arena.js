// ==========================================================================
// Tank Arena — top-down tank battles in a walled, partly destructible yard.
//
// Drive with WASD / the stick, aim with the mouse (on touch the turret
// locks onto the nearest enemy) and fire shells that ricochet once off
// steel walls. Crates break. Lay mines behind you. Enemy tanks come in
// waves — scouts, heavies and snipers whose shells bounce twice — and
// they path around walls to reach you. Power-ups: triple shot, shield, repair.
// ==========================================================================
import { GameBase } from "./gameBase.js";
import { audioManager } from "../systems/audioManager.js";
import { clamp } from "../core/utils.js";

const COLS = 15, ROWS = 11;
const TYPES = {
  player: { speed: 2.6, hp: 6, reload: 0.42, shell: 7.5, bounces: 1, body: "#4aa84a", turret: "#2e7a34", r: 0.36 },
  basic:  { speed: 1.5, hp: 2, reload: 1.8, shell: 5.5, bounces: 1, body: "#b8a070", turret: "#8a7040", r: 0.36, pts: 100 },
  scout:  { speed: 2.6, hp: 1, reload: 1.3, shell: 6.5, bounces: 0, body: "#d8c050", turret: "#a89030", r: 0.32, pts: 120 },
  heavy:  { speed: 1.0, hp: 6, reload: 2.2, shell: 5, bounces: 1, body: "#8a5a5a", turret: "#5a3030", r: 0.42, pts: 250 },
  sniper: { speed: 1.2, hp: 2, reload: 2.6, shell: 10, bounces: 2, body: "#6a6aa8", turret: "#3a3a78", r: 0.35, pts: 200 },
};

export class TankArenaGame extends GameBase {
  getDifficulties() { return ["Easy", "Normal", "Hard"]; }
  getInstructions() {
    return [
      "Destroy every enemy tank in each wave. Waves get bigger and meaner.",
      "Drive with WASD / arrows or the stick. Aim with the mouse and click (or Space / 🔥) to fire. On touch the turret aims itself.",
      "Your shells ricochet once off steel walls, so you can bank shots around cover. Wooden crates break. Press E / 💣 to drop a mine.",
      "Pick up ★ for triple shot, ◆ for a shield and ✚ to repair.",
    ];
  }
  getTouchLayout() { return "stick"; }
  getTouchButtons() { return ["b", "a"]; }
  getTouchButtonLabels() { return { a: "🔥", b: "💣" }; }
  getTouchHint() { return "Stick to drive, 🔥 to fire (auto-aim), 💣 for a mine."; }
  getKeyboardHint() { return "WASD to drive, mouse to aim, click or Space to fire, E for a mine."; }
  getScene() { return "plain"; }

  onInit() {
    this.createCanvas();
    this.input.onPointer("move", (p) => { this.mouse = { x: p.x, y: p.y }; this.mouseAim = true; });
    this.input.onPointer("down", (p) => { this.mouse = { x: p.x, y: p.y }; if (!this.useTouch) this.firing = true; });
    this.input.onPointer("up", () => { this.firing = false; });
    this.input.onKey("KeyE", () => { this.mineQueued = true; });
  }
  onResize() { this._bg = null; }

  onStart(difficulty) {
    this.cfg = { Easy: { aim: 0.22, reload: 1.35, dmg: 1 }, Normal: { aim: 0.12, reload: 1, dmg: 1 }, Hard: { aim: 0.05, reload: 0.8, dmg: 1 } }[difficulty] || { aim: 0.12, reload: 1, dmg: 1 };
    this.wave = 0; this.kills = 0; this.time = 0; this.over = false; this.waveDone = false;
    this.shells = []; this.mines = []; this.marks = []; this.pickups = []; this.booms = [];
    this._map();
    this.me = this._tank("player", 1.5, ROWS / 2);
    this.setScore(0);
    this._nextWave();
  }

  _map() {
    // 0 floor, 1 steel, 2 crate. Mirrored left/right so it always reads fair.
    const g = Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
    for (let x = 0; x < COLS; x++) { g[0][x] = 1; g[ROWS - 1][x] = 1; }
    for (let y = 0; y < ROWS; y++) { g[y][0] = 1; g[y][COLS - 1] = 1; }
    const half = Math.floor(COLS / 2);
    const put = (x, y, v) => { if (x > 0 && y > 0 && x < COLS - 1 && y < ROWS - 1) { g[y][x] = v; g[y][COLS - 1 - x] = v; } };
    const shapes = [
      [[3, 2], [3, 3], [4, 2]], [[3, 8], [3, 7], [4, 8]], [[6, 5], [6, 4], [6, 6]], [[5, 1]], [[5, 9]],
    ];
    for (const s of shapes) for (const [x, y] of s) put(x, y, 1);
    for (let k = 0; k < 14; k++) { const x = 2 + Math.floor(Math.random() * (half - 1)), y = 1 + Math.floor(Math.random() * (ROWS - 2)); if (g[y][x] === 0 && !(x <= 2 && Math.abs(y - ROWS / 2) < 2)) put(x, y, 2); }
    g[Math.floor(ROWS / 2)][half] = 1;
    this.grid = g; this._bg = null;
  }

  _tank(type, x, y) {
    const T = TYPES[type];
    return { type, T, x, y, a: 0, ta: 0, hp: T.hp, reload: 0.5 + Math.random(), path: null, pathT: 0, treads: 0, flash: 0, hit: 0, shield: 0, triple: 0, mines: 3 };
  }

  _nextWave() {
    this.wave++;
    const n = 2 + this.wave;
    this.enemies = [];
    const pool = ["basic", "basic", "scout"];
    if (this.wave >= 2) pool.push("heavy");
    if (this.wave >= 3) pool.push("sniper", "scout");
    for (let i = 0; i < n; i++) {
      let x, y, tries = 0;
      do { x = COLS - 2 - Math.floor(Math.random() * 4) + 0.5; y = 1.5 + Math.floor(Math.random() * (ROWS - 2)); tries++; } while ((this.grid[Math.floor(y)][Math.floor(x)] || this.enemies.some(e => Math.hypot(e.x - x, e.y - y) < 1)) && tries < 50);
      const e = this._tank(pool[Math.floor(Math.random() * pool.length)], x, y);
      e.a = Math.PI; e.ta = Math.PI; e.reload = 1.5 + Math.random() * 1.5;
      this.enemies.push(e);
    }
    this.banner = { text: `Wave ${this.wave}`, sub: `${n} enemy tanks`, t: 1.8 };
    if (this.wave > 1) { this.me.hp = Math.min(TYPES.player.hp, this.me.hp + 1); this.me.mines = Math.min(5, this.me.mines + 1); }
    this._hud();
  }

  _hud() { this.setHud({ Wave: this.wave, Armor: "■".repeat(Math.max(0, this.me.hp)), Kills: this.kills, Mines: this.me.mines }); }

  // ---- collision helpers -----------------------------------------------
  _solid(x, y) { const gx = Math.floor(x), gy = Math.floor(y); return gx < 0 || gy < 0 || gx >= COLS || gy >= ROWS || this.grid[gy][gx] > 0; }
  _collideTank(t) {
    const r = t.T.r;
    for (let gy = Math.floor(t.y - r); gy <= Math.floor(t.y + r); gy++) for (let gx = Math.floor(t.x - r); gx <= Math.floor(t.x + r); gx++) {
      if (!this._solid(gx + 0.5, gy + 0.5)) continue;
      const cx = clamp(t.x, gx, gx + 1), cy = clamp(t.y, gy, gy + 1), dx = t.x - cx, dy = t.y - cy, d = Math.hypot(dx, dy);
      if (d < r && d > 0) { t.x = cx + dx / d * r; t.y = cy + dy / d * r; }
      else if (d === 0) { t.x += 0.05; }
    }
  }
  _los(ax, ay, bx, by) {
    const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d * 4);
    for (let i = 1; i < n; i++) if (this._solid(ax + (bx - ax) * i / n, ay + (by - ay) * i / n)) return false;
    return true;
  }

  onUpdate(dt) {
    if (!this.me || this.over) return;
    dt = Math.min(dt, 1 / 30);
    this.time += dt;
    this.particles.update(dt);
    if (this.banner) { this.banner.t -= dt; if (this.banner.t <= 0) this.banner = null; }
    const me = this.me, ax = this.input.axes();
    // Player driving: the hull turns toward the stick, then drives.
    const mag = Math.min(1, Math.hypot(ax.x, ax.y));
    if (mag > 0.15) {
      const want = Math.atan2(ax.y, ax.x);
      me.a = turn(me.a, want, dt * 7);
      const align = Math.max(0, Math.cos(want - me.a));
      const sp = TYPES.player.speed * mag * align * (me.boost ? 1.3 : 1);
      me.x += Math.cos(me.a) * sp * dt; me.y += Math.sin(me.a) * sp * dt; me.treads += sp * dt;
      this._mark(me);
    }
    this._collideTank(me);
    // Turret aim.
    const L = this._layout();
    let aimA = me.ta;
    if (this.useTouch || !this.mouseAim) {
      const vis = this.enemies.filter(e => this._los(me.x, me.y, e.x, e.y));
      const tgt = (vis.length ? vis : this.enemies).sort((p, q) => Math.hypot(p.x - me.x, p.y - me.y) - Math.hypot(q.x - me.x, q.y - me.y))[0];
      if (tgt) aimA = Math.atan2(tgt.y - me.y, tgt.x - me.x);
    } else if (this.mouse) aimA = Math.atan2((this.mouse.y - L.oy) / L.ts - me.y, (this.mouse.x - L.ox) / L.ts - me.x);
    me.ta = turn(me.ta, aimA, dt * 12);
    me.reload -= dt; me.flash = Math.max(0, me.flash - dt); me.hit = Math.max(0, me.hit - dt);
    me.shield = Math.max(0, me.shield - dt); me.triple = Math.max(0, me.triple - dt);
    const fire = this.firing || this.input.isDown("Space") || this.input.virtual.a;
    if (fire && me.reload <= 0) this._fire(me);
    if ((this.mineQueued || this.input.consumeTap("b")) && me.mines > 0) { this.mines.push({ x: me.x - Math.cos(me.a) * 0.5, y: me.y - Math.sin(me.a) * 0.5, owner: "me", arm: 0.8 }); me.mines--; audioManager.play("place"); this._hud(); }
    this.mineQueued = false;
    // Enemies.
    for (const e of this.enemies) this._ai(e, dt);
    // Shells.
    for (const s of this.shells) {
      const steps = 3, h = dt / steps;
      for (let k = 0; k < steps && !s.dead; k++) {
        const nx = s.x + s.vx * h, ny = s.y + s.vy * h;
        if (this._solid(nx, ny)) {
          const gx = Math.floor(nx), gy = Math.floor(ny);
          if (this.grid[gy]?.[gx] === 2) { this.grid[gy][gx] = 0; this._bg = null; this._boom(gx + 0.5, gy + 0.5, 0.6, "#c89060"); audioManager.play("explosion"); s.dead = true; break; }
          if (s.bounces <= 0) { s.dead = true; this._boom(s.x, s.y, 0.25, "#ffd23f"); audioManager.play("pop"); break; }
          s.bounces--;
          if (this._solid(nx, s.y)) s.vx = -s.vx; if (this._solid(s.x, ny)) s.vy = -s.vy;
          if (!this._solid(nx, s.y) && !this._solid(s.x, ny)) { s.vx = -s.vx; s.vy = -s.vy; }
          audioManager.play("tick"); s.age = Math.max(s.age, 0.1);
          continue;
        }
        s.x = nx; s.y = ny; s.age += h;
        const targets = s.owner === "me" ? this.enemies : [me, ...this.enemies.filter(e => e !== s.from)];
        for (const t of targets) if (t.hp > 0 && Math.hypot(t.x - s.x, t.y - s.y) < t.T.r + 0.05) { this._damage(t, s); s.dead = true; break; }
      }
      s.trail = s.trail || []; s.trail.push([s.x, s.y]); if (s.trail.length > 8) s.trail.shift();
    }
    // Shells cancel each other.
    for (let i = 0; i < this.shells.length; i++) for (let j = i + 1; j < this.shells.length; j++) {
      const a = this.shells[i], b = this.shells[j];
      if (!a.dead && !b.dead && Math.hypot(a.x - b.x, a.y - b.y) < 0.18) { a.dead = b.dead = true; this._boom((a.x + b.x) / 2, (a.y + b.y) / 2, 0.3, "#ffffff"); audioManager.play("pop"); }
    }
    this.shells = this.shells.filter(s => !s.dead);
    // Mines.
    for (const m of this.mines) {
      m.arm -= dt; if (m.arm > 0) continue;
      const victims = [me, ...this.enemies].filter(t => t.hp > 0 && Math.hypot(t.x - m.x, t.y - m.y) < 0.5);
      if (victims.length) {
        m.dead = true; this._boom(m.x, m.y, 1.4, "#ff8a2a"); audioManager.play("explosion"); this.shake();
        for (const t of [me, ...this.enemies]) if (Math.hypot(t.x - m.x, t.y - m.y) < 1.3) this._damage(t, { owner: m.owner, dmg: 3 });
        for (let gy = Math.floor(m.y) - 1; gy <= Math.floor(m.y) + 1; gy++) for (let gx = Math.floor(m.x) - 1; gx <= Math.floor(m.x) + 1; gx++) if (this.grid[gy]?.[gx] === 2) { this.grid[gy][gx] = 0; this._bg = null; }
      }
    }
    this.mines = this.mines.filter(m => !m.dead);
    // Pickups.
    for (const p of this.pickups) {
      p.t += dt;
      if (Math.hypot(p.x - me.x, p.y - me.y) < 0.55) {
        p.taken = true; audioManager.play("coin");
        if (p.k === "triple") me.triple = 10; else if (p.k === "shield") me.shield = 8; else me.hp = Math.min(TYPES.player.hp, me.hp + 2);
        this.banner = { text: p.k === "triple" ? "Triple shot!" : p.k === "shield" ? "Shield!" : "Repaired!", t: 1 };
        this._hud();
      }
    }
    this.pickups = this.pickups.filter(p => !p.taken && p.t < 14);
    for (const b of this.booms) b.t += dt;
    this.booms = this.booms.filter(b => b.t < 0.6);
    for (const m of this.marks) m.t += dt;
    this.marks = this.marks.filter(m => m.t < 6);
    this.enemies = this.enemies.filter(e => e.hp > 0);
    if (me.hp <= 0 && !this.over) {
      this.over = true; this._boom(me.x, me.y, 1.6, "#ff8a2a");
      setTimeout(() => this.endGame({ result: "score", score: this.score, message: `Your tank was destroyed in wave ${this.wave} after ${this.kills} kills.`, extraStats: [{ label: "Wave", value: this.wave }, { label: "Kills", value: this.kills }] }), 1100);
    } else if (!this.enemies.length && !this.waveDone) {
      this.waveDone = true; this.addScore(200 * this.wave); audioManager.play("levelup");
      setTimeout(() => { this.waveDone = false; if (!this.over && this.state !== "ended") this._nextWave(); }, 1500);
    }
  }

  _mark(t) {
    const last = t._lm;
    if (last && Math.hypot(last[0] - t.x, last[1] - t.y) < 0.18) return;
    t._lm = [t.x, t.y];
    this.marks.push({ x: t.x, y: t.y, a: t.a, t: 0 });
    if (this.marks.length > 400) this.marks.shift();
  }

  _fire(t) {
    const T = t.T;
    t.reload = T.reload * (t === this.me ? 1 : this.cfg.reload);
    const spread = t.triple ? [-0.18, 0, 0.18] : [0];
    for (const off of spread) {
      const a = t.ta + off;
      const sx = t.x + Math.cos(a) * (T.r + 0.3), sy = t.y + Math.sin(a) * (T.r + 0.3);
      if (this._solid(sx, sy)) continue;
      this.shells.push({ x: sx, y: sy, vx: Math.cos(a) * T.shell, vy: Math.sin(a) * T.shell, bounces: T.bounces, owner: t === this.me ? "me" : "enemy", from: t, age: 0, dmg: 1 });
    }
    t.flash = 0.08;
    // Recoil.
    t.x -= Math.cos(t.ta) * 0.04; t.y -= Math.sin(t.ta) * 0.04;
    audioManager.play(t === this.me ? "hit" : "pop");
  }

  _damage(t, s) {
    if (t === this.me && t.shield > 0) { this._boom(s.x ?? t.x, s.y ?? t.y, 0.3, "#3ad6ff"); return; }
    t.hp -= s.dmg || 1; t.hit = 0.15;
    this._boom(t.x, t.y, 0.45, "#ffd23f");
    if (t === this.me) { this.shake(); audioManager.play("error"); this._hud(); return; }
    if (t.hp <= 0) {
      this.kills++; this.addScore(t.T.pts * (s.owner === "me" ? 1 : 0.5));
      this._boom(t.x, t.y, 1.2, "#ff8a2a"); audioManager.play("explosion");
      const L = this._layout();
      this.particles.burst(L.ox + t.x * L.ts, L.oy + t.y * L.ts, { count: 30, colors: ["#ff8a2a", "#ffd23f", "#444"], speed: 200, life: 0.8, size: 3.5, gravity: 0 });
      if (Math.random() < 0.3) this.pickups.push({ x: t.x, y: t.y, k: ["triple", "shield", "repair"][Math.floor(Math.random() * 3)], t: 0 });
      this._hud();
    }
  }

  _boom(x, y, r, col) { this.booms.push({ x, y, r, col, t: 0 }); }

  _ai(e, dt) {
    const me = this.me, T = e.T;
    e.reload -= dt; e.flash = Math.max(0, e.flash - dt); e.hit = Math.max(0, e.hit - dt);
    const d = Math.hypot(me.x - e.x, me.y - e.y), see = this._los(e.x, e.y, me.x, me.y);
    // Path toward the player (BFS over tiles), refreshed now and then.
    e.pathT -= dt;
    if (e.pathT <= 0) { e.pathT = 0.6 + Math.random() * 0.4; e.path = this._bfs(Math.floor(e.x), Math.floor(e.y), Math.floor(me.x), Math.floor(me.y)); }
    let mx = 0, my = 0;
    const keep = e.type === "sniper" ? 5 : e.type === "heavy" ? 2 : 3;
    if (!see || d > keep) {
      const next = e.path && e.path[1];
      if (next) { mx = next[0] + 0.5 - e.x; my = next[1] + 0.5 - e.y; if (Math.hypot(mx, my) < 0.15 && e.path.length > 2) e.path.shift(); }
    } else if (d < keep - 1) { mx = e.x - me.x; my = e.y - me.y; }
    else { const side = Math.sin(this.time * 0.8 + e.x) > 0 ? 1 : -1; mx = -(me.y - e.y) * side; my = (me.x - e.x) * side; }
    // Separation from other enemies.
    for (const o of this.enemies) if (o !== e) { const dx = e.x - o.x, dy = e.y - o.y, dd = Math.hypot(dx, dy); if (dd < 0.9 && dd > 0) { mx += dx / dd; my += dy / dd; } }
    // Dodge incoming shells.
    for (const s of this.shells) if (s.owner === "me") { const dx = e.x - s.x, dy = e.y - s.y; if (Math.hypot(dx, dy) < 1.6 && dx * s.vx + dy * s.vy > 0) { mx += -s.vy * 0.4; my += s.vx * 0.4; } }
    const ml = Math.hypot(mx, my);
    if (ml > 0.05) {
      const want = Math.atan2(my, mx);
      e.a = turn(e.a, want, dt * 5);
      const sp = T.speed * Math.max(0, Math.cos(want - e.a));
      e.x += Math.cos(e.a) * sp * dt; e.y += Math.sin(e.a) * sp * dt; e.treads += sp * dt;
      this._mark(e);
    }
    this._collideTank(e);
    // Aim (with lead) and fire.
    const t = Math.min(1.2, d / T.shell);
    const lead = this.me.last ? [(me.x - this.me.last[0]) / dt * t * 0.6, (me.y - this.me.last[1]) / dt * t * 0.6] : [0, 0];
    const aimA = Math.atan2(me.y + lead[1] - e.y, me.x + lead[0] - e.x) + Math.sin(this.time * 1.7 + e.x * 3) * this.cfg.aim;
    e.ta = turn(e.ta, aimA, dt * 4);
    if (see && e.reload <= 0 && Math.abs(angDiff(e.ta, aimA)) < 0.25 && d < 11) this._fire(e);
    else if (!see && e.reload <= 0 && e.T.bounces >= 1 && Math.random() < dt * 0.4) this._fire(e);
  }

  _bfs(sx, sy, tx, ty) {
    const key = (x, y) => y * COLS + x, prev = new Map([[key(sx, sy), null]]), q = [[sx, sy]];
    while (q.length) {
      const [x, y] = q.shift();
      if (x === tx && y === ty) break;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, k = key(nx, ny);
        if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS || this.grid[ny][nx] || prev.has(k)) continue;
        prev.set(k, [x, y]); q.push([nx, ny]);
      }
    }
    if (!prev.has(key(tx, ty))) return null;
    const path = []; let c = [tx, ty];
    while (c) { path.unshift(c); c = prev.get(key(c[0], c[1])); }
    return path;
  }

  // ---- render -----------------------------------------------------------
  _layout() {
    const ts = Math.min(this.viewW / COLS, this.viewH / ROWS);
    return { ts, ox: (this.viewW - ts * COLS) / 2, oy: (this.viewH - ts * ROWS) / 2 };
  }

  _background() {
    if (this._bg) return this._bg;
    const d = this.dpr, W = this.viewW, H = this.viewH, { ts, ox, oy } = this._layout();
    const c = document.createElement("canvas"); c.width = W * d; c.height = H * d;
    const g = c.getContext("2d"); g.scale(d, d);
    g.fillStyle = "#1a1c14"; g.fillRect(0, 0, W, H);
    g.save(); g.translate(ox, oy);
    // Ground: packed earth with concrete slabs.
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const v = (Math.sin(x * 12.3 + y * 7.7) * 43758.5) % 1;
      g.fillStyle = `hsl(${38 + v * 6}, ${22 + v * 8}%, ${30 + Math.abs(v) * 6}%)`; g.fillRect(x * ts, y * ts, ts + 1, ts + 1);
    }
    g.globalAlpha = 0.12; for (let i = 0; i < 3000; i++) { g.fillStyle = Math.random() < 0.5 ? "#000" : "#fff"; g.fillRect(Math.random() * COLS * ts, Math.random() * ROWS * ts, 1.2, 1.2); } g.globalAlpha = 1;
    g.strokeStyle = "rgba(0,0,0,.12)"; g.lineWidth = 1;
    for (let x = 0; x <= COLS; x += 3) { g.beginPath(); g.moveTo(x * ts, 0); g.lineTo(x * ts, ROWS * ts); g.stroke(); }
    for (let y = 0; y <= ROWS; y += 3) { g.beginPath(); g.moveTo(0, y * ts); g.lineTo(COLS * ts, y * ts); g.stroke(); }
    // Wall shadows first, then blocks.
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (this.grid[y][x]) { g.fillStyle = "rgba(0,0,0,.35)"; g.fillRect(x * ts + ts * 0.18, y * ts + ts * 0.22, ts, ts); }
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const v = this.grid[y][x]; if (!v) continue;
      const X = x * ts, Y = y * ts;
      if (v === 1) {
        const gr = g.createLinearGradient(X, Y, X + ts, Y + ts); gr.addColorStop(0, "#8a92a0"); gr.addColorStop(1, "#4a505c");
        g.fillStyle = gr; g.fillRect(X, Y, ts, ts);
        g.fillStyle = "rgba(255,255,255,.18)"; g.fillRect(X, Y, ts, ts * 0.12);
        g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(X, Y + ts * 0.88, ts, ts * 0.12);
        g.fillStyle = "#3a404a"; for (const [a, b] of [[0.18, 0.18], [0.82, 0.18], [0.18, 0.82], [0.82, 0.82]]) { g.beginPath(); g.arc(X + ts * a, Y + ts * b, ts * 0.05, 0, 7); g.fill(); }
      } else {
        g.fillStyle = "#a8743a"; g.fillRect(X + ts * 0.06, Y + ts * 0.06, ts * 0.88, ts * 0.88);
        g.strokeStyle = "#6a4420"; g.lineWidth = ts * 0.08; g.strokeRect(X + ts * 0.1, Y + ts * 0.1, ts * 0.8, ts * 0.8);
        g.beginPath(); g.moveTo(X + ts * 0.14, Y + ts * 0.14); g.lineTo(X + ts * 0.86, Y + ts * 0.86); g.stroke();
        g.fillStyle = "rgba(255,230,180,.2)"; g.fillRect(X + ts * 0.1, Y + ts * 0.1, ts * 0.8, ts * 0.1);
      }
    }
    g.restore();
    this._bg = c; return c;
  }

  onRender(ctx) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (!this.me) { ctx.fillStyle = "#1a1c14"; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height); return; }
    ctx.drawImage(this._background(), 0, 0);
    ctx.save(); ctx.scale(this.dpr, this.dpr);
    const { ts, ox, oy } = this._layout();
    ctx.save(); ctx.translate(ox, oy); ctx.scale(ts, ts);
    // Tread marks.
    for (const m of this.marks) {
      ctx.globalAlpha = 0.22 * (1 - m.t / 6);
      ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(m.a);
      ctx.fillStyle = "#1a140a"; ctx.fillRect(-0.06, -0.3, 0.12, 0.1); ctx.fillRect(-0.06, 0.2, 0.12, 0.1);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    // Mines.
    for (const m of this.mines) {
      const blink = m.arm <= 0 && Math.sin(this.time * 8) > 0;
      ctx.fillStyle = "#2a2a2a"; ctx.beginPath(); ctx.arc(m.x, m.y, 0.16, 0, 7); ctx.fill();
      ctx.fillStyle = blink ? "#ff3a3a" : "#5a1a1a"; ctx.beginPath(); ctx.arc(m.x, m.y, 0.06, 0, 7); ctx.fill();
    }
    // Pickups.
    for (const p of this.pickups) {
      const y = p.y + Math.sin(p.t * 4) * 0.05, col = p.k === "triple" ? "#ffd23f" : p.k === "shield" ? "#3ad6ff" : "#2ee6a6";
      ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.beginPath(); ctx.ellipse(p.x, p.y + 0.22, 0.22, 0.08, 0, 0, 7); ctx.fill();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p.x, y, 0.24, 0, 7); ctx.fill();
      ctx.save(); ctx.translate(p.x, y + 0.01); ctx.scale(0.02, 0.02); ctx.fillStyle = "#111"; ctx.font = "900 15px system-ui"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(p.k === "triple" ? "★" : p.k === "shield" ? "◆" : "✚", 0, 0); ctx.restore();
    }
    // Tanks.
    for (const e of this.enemies) this._drawTank(ctx, e);
    if (this.me.hp > 0) this._drawTank(ctx, this.me);
    // Shells.
    for (const s of this.shells) {
      (s.trail || []).forEach(([x, y], i) => { ctx.fillStyle = `rgba(255,${s.owner === "me" ? 230 : 140},120,${i / 8 * 0.5})`; ctx.beginPath(); ctx.arc(x, y, 0.03 + i * 0.006, 0, 7); ctx.fill(); });
      ctx.fillStyle = s.owner === "me" ? "#fff6c0" : "#ffb070"; ctx.beginPath(); ctx.arc(s.x, s.y, 0.08, 0, 7); ctx.fill();
    }
    // Explosions.
    for (const b of this.booms) {
      const k = b.t / 0.6, r = b.r * (0.4 + k);
      const gr = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, r);
      gr.addColorStop(0, `rgba(255,255,220,${1 - k})`); gr.addColorStop(0.4, hexA(b.col, (1 - k) * 0.9)); gr.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, 7); ctx.fill();
    }
    ctx.restore();
    this.particles.render(ctx);
    // Crosshair on desktop.
    if (!this.useTouch && this.mouse && this.mouseAim) {
      const { x, y } = this.mouse;
      ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.moveTo(x - 14, y); ctx.lineTo(x - 5, y); ctx.moveTo(x + 5, y); ctx.lineTo(x + 14, y); ctx.moveTo(x, y - 14); ctx.lineTo(x, y - 5); ctx.moveTo(x, y + 5); ctx.lineTo(x, y + 14); ctx.stroke();
    }
    if (this.banner) {
      ctx.globalAlpha = Math.min(1, this.banner.t * 2.5);
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.shadowColor = "rgba(0,0,0,.8)"; ctx.shadowBlur = 16;
      ctx.font = "900 40px system-ui, sans-serif"; ctx.fillStyle = "#fff"; ctx.fillText(this.banner.text, this.viewW / 2, this.viewH * 0.4);
      if (this.banner.sub) { ctx.font = "700 17px system-ui, sans-serif"; ctx.fillText(this.banner.sub, this.viewW / 2, this.viewH * 0.4 + 34); }
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    }
    ctx.restore();
    this.me.last = [this.me.x, this.me.y];
  }

  _drawTank(ctx, t) {
    const T = t.T, r = T.r;
    ctx.save(); ctx.translate(t.x, t.y);
    ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.beginPath(); ctx.ellipse(0.06, 0.09, r * 1.15, r * 1.0, t.a, 0, 7); ctx.fill();
    ctx.rotate(t.a);
    // Treads with moving links.
    for (const side of [-1, 1]) {
      ctx.fillStyle = "#222"; ctx.fillRect(-r * 1.05, side * r * 0.62 - r * 0.22, r * 2.1, r * 0.44);
      ctx.fillStyle = "#444";
      const off = (t.treads * 6) % 1;
      for (let k = -5; k <= 5; k++) ctx.fillRect(-r * 1.05 + (k + 5 + off) * r * 0.2 - r * 0.02, side * r * 0.62 - r * 0.2, r * 0.06, r * 0.4);
    }
    // Hull.
    const hg = ctx.createLinearGradient(0, -r * 0.5, 0, r * 0.5);
    hg.addColorStop(0, lighten(T.body, 0.25)); hg.addColorStop(1, T.body);
    ctx.fillStyle = t.hit > 0 ? "#ffffff" : hg; rr(ctx, -r * 0.9, -r * 0.48, r * 1.8, r * 0.96, r * 0.15); ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.lineWidth = 0.02; ctx.stroke();
    ctx.restore();
    // Turret and barrel.
    ctx.save(); ctx.translate(t.x, t.y); ctx.rotate(t.ta);
    if (t.flash > 0) { ctx.fillStyle = "rgba(255,220,120,.9)"; ctx.beginPath(); ctx.arc(r * 1.55, 0, 0.16, 0, 7); ctx.fill(); }
    ctx.fillStyle = "#2a2a2a"; ctx.fillRect(r * 0.2, -0.05, r * 1.3, 0.1);
    ctx.fillStyle = lighten(T.turret, 0.1); ctx.fillRect(r * 0.2, -0.045, r * 1.25, 0.06);
    const tg = ctx.createRadialGradient(-0.04, -0.04, 0.01, 0, 0, r * 0.55);
    tg.addColorStop(0, lighten(T.turret, 0.35)); tg.addColorStop(1, T.turret);
    ctx.fillStyle = tg; ctx.beginPath(); ctx.arc(0, 0, r * 0.5, 0, 7); ctx.fill();
    ctx.restore();
    if (t.shield > 0) { ctx.strokeStyle = `rgba(58,214,255,${0.5 + Math.sin(this.time * 10) * 0.2})`; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.arc(t.x, t.y, r * 1.35, 0, 7); ctx.stroke(); }
    if (t !== this.me && t.hp < T.hp) {
      ctx.fillStyle = "rgba(0,0,0,.5)"; ctx.fillRect(t.x - 0.35, t.y - r - 0.22, 0.7, 0.08);
      ctx.fillStyle = "#ff5a5a"; ctx.fillRect(t.x - 0.35, t.y - r - 0.22, 0.7 * t.hp / T.hp, 0.08);
    }
  }
}

const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const turn = (a, b, k) => { const d = angDiff(a, b); return a + clamp(d, -k, k); };
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function lighten(hex, f) { const n = parseInt(hex.slice(1), 16); const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => Math.round(v + (255 - v) * f)); return `rgb(${c[0]},${c[1]},${c[2]})`; }
function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; }

export default TankArenaGame;
