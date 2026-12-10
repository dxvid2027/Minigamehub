// ==========================================================================
// Prism Lasers — steer coloured beams into matching crystals.
//
// Every board is generated backwards from a solution: beams are traced out
// from their emitters, mirrors are dropped at every turn, crystals at the
// ends, and only then are the mirrors scrambled. So every puzzle can be
// solved. Tap a mirror to flip it between / and \. Light every crystal
// with its own colour to clear the board. Twenty boards, growing from 5×5
// with one beam to 8×8 with three crossing beams and decoy mirrors.
// ==========================================================================
import { GameBase } from "./gameBase.js";
import { audioManager } from "../systems/audioManager.js";

const LEVELS = 20;
const BEAMS = [
  { name: "red", col: "#ff3a5a", glow: "255,58,90" },
  { name: "green", col: "#2ee68a", glow: "46,230,138" },
  { name: "blue", col: "#4a9aff", glow: "74,154,255" },
];
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
// "/" sends right→up, "\" sends right→down (screen y points down).
const reflect = (m, [dx, dy]) => (m === 0 ? [-dy, -dx] : [dy, dx]);

export class PrismLasersGame extends GameBase {
  getDifficulties() { return ["Relaxed", "Timed"]; }
  getInstructions() {
    return [
      "Light every crystal with a beam of its own colour.",
      "Tap a mirror to flip it between / and \\. Dark mirrors are fixed.",
      "Beams pass through each other but stop at walls and crystals.",
      "Every board has a solution. Fewer taps = more points. Timed mode adds a clock per board.",
    ];
  }
  getTouchLayout() { return "none"; }
  getTouchHint() { return "Tap mirrors to flip them."; }
  getKeyboardHint() { return "Click mirrors to flip them. R restarts the board's mirrors to how they started."; }
  getScene() { return "plain"; }

  onInit() {
    this.createCanvas();
    this.input.onPointer("down", (p) => this._tap(p));
    this.input.onKey("KeyR", () => this._reset());
  }

  onStart(difficulty) {
    this.timed = difficulty === "Timed";
    this.level = 0; this.time = 0;
    this.setScore(0);
    this._newLevel();
  }

  _newLevel() {
    const L = this.level;
    const n = L < 3 ? 5 : L < 8 ? 6 : L < 14 ? 7 : 8;
    const beams = L < 3 ? 1 : L < 10 ? 2 : 3;
    // Keep generating until the scrambled board is not already solved.
    let ok = null;
    for (let tries = 0; tries < 600; tries++) {
      const b = this._generate(n, beams, 2 + Math.min(3, Math.floor(L / 4)), Math.floor(L / 2));
      if (!b) continue;
      this.board = b; this._trace();
      if (!this._solved()) { ok = b; break; }
      const flip = b.cells.find(c => c && c.t === "m" && !c.fixed && c.path);
      if (flip) { flip.m ^= 1; this._trace(); ok = b; break; }
    }
    this.board = ok;
    this.taps = 0; this.clearT = 0; this.cleared = false;
    this.clock = this.timed ? 35 + n * 6 : 0;
    this.start0 = ok.cells.map(c => c && c.t === "m" ? c.m : null);
    this.banner = { text: `Board ${L + 1}`, sub: `${n}×${n} · ${beams} beam${beams > 1 ? "s" : ""}`, t: 1.6 };
    this._hud();
  }

  _generate(n, beams, turns, decoys) {
    const cells = new Array(n * n).fill(null);
    const used = new Set();
    const at = (x, y) => y * n + x;
    const inB = (x, y) => x >= 0 && y >= 0 && x < n && y < n;
    for (let b = 0; b < beams; b++) {
      // Emitter on a border cell, facing inward.
      let placed = false;
      for (let t = 0; t < 60 && !placed; t++) {
        const side = Math.floor(Math.random() * 4), k = Math.floor(Math.random() * n);
        const [x, y, d] = side === 0 ? [0, k, 0] : side === 1 ? [k, 0, 1] : side === 2 ? [n - 1, k, 2] : [k, n - 1, 3];
        if (used.has(at(x, y))) continue;
        // Trace a path.
        const path = [[x, y]], mirrors = [];
        let cx = x, cy = y, dir = DIRS[d], fail = false;
        const localUsed = new Set([at(x, y)]);
        const want = turns + (Math.random() < 0.5 ? 0 : 1) - (b > 0 ? 1 : 0);
        for (let tn = 0; tn <= want && !fail; tn++) {
          const run = 1 + Math.floor(Math.random() * Math.max(1, n / 2));
          for (let s = 0; s < run; s++) {
            const nx = cx + dir[0], ny = cy + dir[1];
            if (!inB(nx, ny) || used.has(at(nx, ny)) || localUsed.has(at(nx, ny))) { if (s === 0) fail = true; break; }
            cx = nx; cy = ny; localUsed.add(at(cx, cy)); path.push([cx, cy]);
          }
          if (fail) break;
          if (tn < want) {
            // Turn here with a mirror.
            const m = Math.random() < 0.5 ? 0 : 1;
            const nd = reflect(m, dir);
            const tx = cx + nd[0], ty = cy + nd[1];
            if (!inB(tx, ty) || used.has(at(tx, ty)) || localUsed.has(at(tx, ty)) || (cx === x && cy === y)) { fail = true; break; }
            mirrors.push([cx, cy, m]); dir = nd;
          }
        }
        if (fail || path.length < 3) continue;
        const [ex, ey] = path[path.length - 1];
        if (mirrors.some(([mx, my]) => mx === ex && my === ey) || (ex === x && ey === y)) continue;
        // Commit.
        for (const [px, py] of path) used.add(at(px, py));
        cells[at(x, y)] = { t: "e", dir: d, c: b };
        for (const [mx, my, m] of mirrors) cells[at(mx, my)] = { t: "m", m, sol: m, path: true, fixed: false, anim: 1 };
        cells[at(ex, ey)] = { t: "x", c: b, lit: false };
        placed = true;
      }
      if (!placed) return null;
    }
    // A few path mirrors are fixed in the right orientation.
    const pathM = cells.filter(c => c && c.t === "m");
    pathM.forEach(c => { if (Math.random() < 0.15) c.fixed = true; });
    // Decoy mirrors and walls on free cells.
    const free = []; for (let i = 0; i < n * n; i++) if (!used.has(i) && !cells[i]) free.push(i);
    free.sort(() => Math.random() - 0.5);
    for (let k = 0; k < decoys && free.length; k++) cells[free.pop()] = { t: "m", m: Math.random() < 0.5 ? 0 : 1, fixed: false, anim: 1 };
    for (let k = 0; k < Math.floor(n / 2) && free.length; k++) cells[free.pop()] = { t: "w" };
    // Scramble.
    for (const c of cells) if (c && c.t === "m" && !c.fixed && Math.random() < 0.7) c.m ^= 1;
    return { n, cells };
  }

  _reset() {
    if (!this.board || this.cleared) return;
    this.board.cells.forEach((c, i) => { if (c && c.t === "m") { c.m = this.start0[i]; c.anim = 1; } });
    this._trace();
  }

  /** Follows every beam; returns segments to draw and marks crystals. */
  _trace() {
    const { n, cells } = this.board;
    for (const c of cells) if (c && c.t === "x") c.lit = false;
    const segs = [];
    cells.forEach((c, i) => {
      if (!c || c.t !== "e") return;
      let x = i % n, y = Math.floor(i / n), dir = DIRS[c.dir];
      const pts = [[x, y]];
      for (let steps = 0; steps < n * n * 4; steps++) {
        x += dir[0]; y += dir[1];
        if (x < 0 || y < 0 || x >= n || y >= n) { pts.push([x - dir[0] * 0.5, y - dir[1] * 0.5]); break; }
        const cell = cells[y * n + x];
        if (!cell) continue;
        if (cell.t === "m") { pts.push([x, y]); dir = reflect(cell.m, dir); continue; }
        if (cell.t === "x") { pts.push([x, y]); if (cell.c === c.c) cell.lit = true; break; }
        if (cell.t === "w" || cell.t === "e") { pts.push([x - dir[0] * 0.5, y - dir[1] * 0.5]); break; }
      }
      segs.push({ c: c.c, pts });
    });
    this.beams = segs;
  }
  _solved() { return this.board.cells.every(c => !c || c.t !== "x" || c.lit); }

  _layout() {
    const n = this.board.n, size = Math.min(this.viewW - 30, this.viewH - 30);
    const cs = size / n;
    return { cs, ox: (this.viewW - cs * n) / 2, oy: (this.viewH - cs * n) / 2 };
  }

  _tap(p) {
    if (this.state !== "playing" || !this.board || this.cleared) return;
    const { cs, ox, oy } = this._layout(), n = this.board.n;
    const x = Math.floor((p.x - ox) / cs), y = Math.floor((p.y - oy) / cs);
    if (x < 0 || y < 0 || x >= n || y >= n) return;
    const c = this.board.cells[y * n + x];
    if (!c || c.t !== "m") return;
    if (c.fixed) { audioManager.play("error"); c.shake = 0.3; return; }
    c.m ^= 1; c.anim = 0; this.taps++;
    audioManager.play("click");
    const before = this.board.cells.filter(k => k && k.t === "x" && k.lit).length;
    this._trace();
    const after = this.board.cells.filter(k => k && k.t === "x" && k.lit).length;
    if (after > before) audioManager.play("pop");
    if (this._solved()) this._clear();
    this._hud();
  }

  _clear() {
    this.cleared = true; this.clearT = 0;
    const par = this.board.cells.filter(c => c && c.t === "m" && c.path && !c.fixed).length;
    const pts = 100 + this.level * 20 + Math.max(0, par * 2 - this.taps) * 15 + Math.floor(this.clock) * 3;
    this.addScore(pts);
    this.banner = { text: "Board clear!", sub: `+${pts}`, t: 1.6, gold: true };
    audioManager.play("levelup");
    const { cs, ox, oy } = this._layout(), n = this.board.n;
    this.board.cells.forEach((c, i) => { if (c && c.t === "x") this.particles.burst(ox + (i % n + 0.5) * cs, oy + (Math.floor(i / n) + 0.5) * cs, { count: 24, colors: [BEAMS[c.c].col, "#ffffff"], speed: 180, life: 0.8, size: 3, gravity: 0 }); });
  }

  _hud() { this.setHud({ Board: `${this.level + 1} / ${LEVELS}`, Taps: this.taps, ...(this.timed ? { Time: Math.ceil(this.clock) } : {}) }); }

  onUpdate(dt) {
    if (!this.board) return;
    this.time += dt;
    this.particles.update(dt);
    if (this.banner) { this.banner.t -= dt; if (this.banner.t <= 0) this.banner = null; }
    for (const c of this.board.cells) if (c && c.t === "m") { c.anim = Math.min(1, c.anim + dt * 7); if (c.shake) c.shake = Math.max(0, c.shake - dt); }
    if (this.cleared) {
      this.clearT += dt;
      if (this.clearT > 1.7) {
        this.level++;
        if (this.level >= LEVELS) { this.board = null; return this.endGame({ result: "win", score: this.score, message: `All ${LEVELS} boards lit!` }); }
        this._newLevel();
      }
      return;
    }
    if (this.timed && this.state === "playing") {
      const before = Math.ceil(this.clock);
      this.clock -= dt;
      if (Math.ceil(this.clock) !== before) this._hud();
      if (this.clock <= 0) { this.board = null; return this.endGame({ result: "score", score: this.score, message: `Time ran out on board ${this.level + 1}.` }); }
    }
  }

  // ---- render -----------------------------------------------------------
  onRender(ctx, dt) {
    this.gfx.backdrop(ctx, dt);
    if (!this.board) return;
    ctx.save(); ctx.scale(this.dpr, this.dpr);
    const { cs, ox, oy } = this._layout(), n = this.board.n, cells = this.board.cells;
    // Board: smoked glass with an inner bevel.
    ctx.fillStyle = "rgba(0,0,0,.45)"; ctx.filter = "blur(14px)"; ctx.fillRect(ox - 4, oy + 8, cs * n + 8, cs * n + 8); ctx.filter = "none";
    const bg = ctx.createLinearGradient(ox, oy, ox + cs * n, oy + cs * n); bg.addColorStop(0, "#161a34"); bg.addColorStop(1, "#0a0c1c");
    ctx.fillStyle = bg; roundR(ctx, ox - 8, oy - 8, cs * n + 16, cs * n + 16, 14); ctx.fill();
    ctx.strokeStyle = "rgba(140,160,255,.25)"; ctx.lineWidth = 1.5; ctx.stroke();
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      ctx.fillStyle = (x + y) % 2 ? "rgba(255,255,255,.025)" : "rgba(255,255,255,.045)";
      roundR(ctx, ox + x * cs + 2, oy + y * cs + 2, cs - 4, cs - 4, 6); ctx.fill();
    }
    // Beams under the pieces.
    ctx.globalCompositeOperation = "lighter";
    for (const b of this.beams) {
      const B = BEAMS[b.c];
      const pts = b.pts.map(([x, y]) => [ox + (x + 0.5) * cs, oy + (y + 0.5) * cs]);
      for (const [w, a] of [[cs * 0.34, 0.08], [cs * 0.16, 0.22], [cs * 0.06, 0.9]]) {
        ctx.strokeStyle = `rgba(${B.glow},${a})`; ctx.lineWidth = w; ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
      }
      ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = Math.max(1, cs * 0.02);
      ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
      // Photons flowing along the beam.
      let total = 0; const lens = []; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); lens.push(l); total += l; }
      for (let d = (this.time * cs * 2.5) % (cs * 0.7); d < total; d += cs * 0.7) {
        let r = d, i = 0; while (i < lens.length && r > lens[i]) { r -= lens[i]; i++; }
        if (i >= lens.length) break;
        const t = r / lens[i], x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t;
        ctx.fillStyle = "rgba(255,255,255,.8)"; ctx.beginPath(); ctx.arc(x, y, cs * 0.035, 0, 7); ctx.fill();
      }
    }
    ctx.globalCompositeOperation = "source-over";
    // Pieces.
    cells.forEach((c, i) => {
      if (!c) return;
      const x = ox + (i % n + 0.5) * cs, y = oy + (Math.floor(i / n) + 0.5) * cs;
      if (c.t === "w") {
        const g = ctx.createLinearGradient(x - cs / 2, y - cs / 2, x + cs / 2, y + cs / 2); g.addColorStop(0, "#3a3f60"); g.addColorStop(1, "#1a1d30");
        ctx.fillStyle = g; roundR(ctx, x - cs * 0.42, y - cs * 0.42, cs * 0.84, cs * 0.84, 6); ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,.12)"; ctx.lineWidth = 1; ctx.stroke();
        ctx.strokeStyle = "rgba(0,0,0,.3)"; ctx.beginPath(); ctx.moveTo(x - cs * 0.3, y - cs * 0.1); ctx.lineTo(x + cs * 0.3, y - cs * 0.1); ctx.moveTo(x - cs * 0.3, y + cs * 0.15); ctx.lineTo(x + cs * 0.3, y + cs * 0.15); ctx.stroke();
      } else if (c.t === "e") {
        const B = BEAMS[c.c], [dx, dy] = DIRS[c.dir];
        ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(dy, dx));
        ctx.fillStyle = "#20243e"; roundR(ctx, -cs * 0.38, -cs * 0.3, cs * 0.6, cs * 0.6, 8); ctx.fill();
        ctx.strokeStyle = B.col; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = "#3a3f60"; ctx.fillRect(cs * 0.15, -cs * 0.12, cs * 0.3, cs * 0.24);
        this.gfx.glow(ctx, cs * 0.05, 0, cs * 0.3, B.col, 0.9);
        ctx.fillStyle = B.col; ctx.beginPath(); ctx.arc(-cs * 0.05, 0, cs * 0.13, 0, 7); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(-cs * 0.08, -cs * 0.04, cs * 0.04, 0, 7); ctx.fill();
        ctx.restore();
      } else if (c.t === "x") {
        const B = BEAMS[c.c], pulse = c.lit ? 1 + Math.sin(this.time * 6) * 0.08 : 1;
        if (c.lit) this.gfx.glow(ctx, x, y, cs * 0.7, B.col, 1);
        ctx.save(); ctx.translate(x, y); ctx.scale(pulse, pulse);
        const r = cs * 0.32;
        const pts = [[0, -r], [r * 0.75, -r * 0.2], [r * 0.45, r * 0.85], [-r * 0.45, r * 0.85], [-r * 0.75, -r * 0.2]];
        ctx.fillStyle = c.lit ? B.col : `rgba(${B.glow},.25)`;
        ctx.beginPath(); pts.forEach(([a, b], k) => k ? ctx.lineTo(a, b) : ctx.moveTo(a, b)); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = c.lit ? "#ffffff" : B.col; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.75, -r * 0.2); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
        ctx.restore();
      } else if (c.t === "m") {
        const target = c.m === 0 ? -Math.PI / 4 : Math.PI / 4, from = target + Math.PI / 2;
        const a = from + (target - from) * easeOut(c.anim);
        const sh = c.shake ? Math.sin(c.shake * 60) * 3 : 0;
        ctx.save(); ctx.translate(x + sh, y);
        ctx.fillStyle = c.fixed ? "rgba(0,0,0,.35)" : "rgba(160,180,255,.08)"; ctx.beginPath(); ctx.arc(0, 0, cs * 0.4, 0, 7); ctx.fill();
        if (!c.fixed) { ctx.strokeStyle = "rgba(160,180,255,.25)"; ctx.lineWidth = 1; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.arc(0, 0, cs * 0.4, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
        ctx.rotate(a);
        const L = cs * 0.38, w = cs * 0.09;
        const g = ctx.createLinearGradient(0, -w, 0, w);
        g.addColorStop(0, c.fixed ? "#6a6a7a" : "#ffffff"); g.addColorStop(0.5, c.fixed ? "#3a3a4a" : "#a8c8ff"); g.addColorStop(1, c.fixed ? "#2a2a3a" : "#4a6aa8");
        ctx.fillStyle = g; roundR(ctx, -L, -w / 2, L * 2, w, w / 2); ctx.fill();
        ctx.fillStyle = c.fixed ? "#555" : "#e8f0ff"; ctx.beginPath(); ctx.arc(0, 0, cs * 0.06, 0, 7); ctx.fill();
        ctx.restore();
      }
    });
    this.particles.render(ctx);
    if (this.timed) {
      const f = Math.max(0, this.clock) / (35 + n * 6);
      ctx.fillStyle = "rgba(255,255,255,.1)"; ctx.fillRect(ox, oy - 18, cs * n, 5);
      ctx.fillStyle = f < 0.25 ? "#ff4d5e" : "#3ad6ff"; ctx.fillRect(ox, oy - 18, cs * n * f, 5);
    }
    if (this.banner) {
      ctx.globalAlpha = Math.min(1, this.banner.t * 2.5);
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.shadowColor = "rgba(0,0,0,.8)"; ctx.shadowBlur = 18;
      ctx.font = "900 36px system-ui, sans-serif"; ctx.fillStyle = this.banner.gold ? "#ffd23f" : "#fff";
      ctx.fillText(this.banner.text, this.viewW / 2, this.viewH / 2 - 12);
      if (this.banner.sub) { ctx.font = "700 17px system-ui, sans-serif"; ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.fillText(this.banner.sub, this.viewW / 2, this.viewH / 2 + 22); }
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
}

const easeOut = (t) => 1 - Math.pow(1 - t, 3);
function roundR(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

export default PrismLasersGame;
