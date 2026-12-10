// ==========================================================================
// Gem Grid — place gem pieces on an 8×8 board and clear lines.
//
// Three pieces wait in the tray. Drag one onto the board; a full row or
// column shatters. Clearing several lines at once, or on consecutive
// placements, builds a combo multiplier. When none of the pieces in the
// tray fits anywhere, the run is over.
// ==========================================================================
import { GameBase } from "./gameBase.js";
import { audioManager } from "../systems/audioManager.js";

const N = 8;
const GEMS = [
  ["#ff4d6d", "#ffb3c1", "#a3002a"], ["#ffb02e", "#ffe2a8", "#a35a00"], ["#ffe14d", "#fff6b8", "#a38a00"],
  ["#2ee68a", "#b6ffd8", "#00733a"], ["#3ad6ff", "#c2f3ff", "#006a8a"], ["#6a7bff", "#cfd4ff", "#1a2aa3"], ["#c24dff", "#ecc4ff", "#5a0a8a"],
];
const SHAPES = [
  [[0, 0]], [[0, 0], [1, 0]], [[0, 0], [0, 1]], [[0, 0], [1, 0], [2, 0]], [[0, 0], [0, 1], [0, 2]],
  [[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [0, 1], [0, 2], [0, 3]], [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]],
  [[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]],
  [[0, 0], [0, 1], [1, 1]], [[1, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [0, 1]], [[0, 0], [1, 0], [1, 1]],
  [[0, 0], [0, 1], [0, 2], [1, 2]], [[1, 0], [1, 1], [1, 2], [0, 2]], [[0, 0], [1, 0], [2, 0], [0, 1]], [[0, 0], [1, 0], [2, 0], [2, 1]],
  [[0, 0], [1, 0], [2, 0], [1, 1]], [[1, 0], [0, 1], [1, 1], [2, 1]], [[0, 0], [1, 0], [1, 1], [2, 1]], [[1, 0], [2, 0], [0, 1], [1, 1]],
  [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]], [[2, 0], [2, 1], [2, 2], [1, 2], [0, 2]], [[0, 0], [1, 0], [0, 1], [1, 1], [2, 0]],
];

export class GemGridGame extends GameBase {
  getInstructions() {
    return [
      "Drag pieces from the tray onto the 8×8 board.",
      "Fill a whole row or column to shatter it. Clear several at once for big multipliers.",
      "Clearing lines on back-to-back placements builds a streak bonus.",
      "When none of the three tray pieces fits anywhere, the game ends.",
    ];
  }
  getTouchLayout() { return "none"; }
  getTouchHint() { return "Drag pieces onto the board. Full rows and columns clear."; }
  getKeyboardHint() { return "Drag pieces onto the board with the mouse."; }
  getScene() { return "aurora"; }

  onInit() {
    this.createCanvas();
    this.input.onPointer("down", (p) => this._down(p));
    this.input.onPointer("move", (p) => this._move(p));
    this.input.onPointer("up", () => this._up());
  }

  onStart() {
    this.grid = Array.from({ length: N }, () => new Array(N).fill(-1));
    this.tray = []; this.time = 0; this.streak = 0; this.lines = 0; this.flashes = []; this.pops = []; this.floaters = [];
    this.drag = null; this.over = false;
    this._refill();
    this.setScore(0); this._hud();
  }

  _hud() { this.setHud({ Lines: this.lines, Streak: this.streak ? `×${this.streak + 1}` : "—" }); }

  _refill() {
    // Prefer a tray where at least one piece fits; big pieces get rarer when the board is crowded.
    const filled = this.grid.flat().filter(v => v >= 0).length / (N * N);
    for (let tries = 0; tries < 30; tries++) {
      this.tray = [0, 1, 2].map(() => {
        let s; do { s = SHAPES[Math.floor(Math.random() * SHAPES.length)]; } while (s.length >= 5 && Math.random() < filled * 1.5);
        return { cells: s, color: Math.floor(Math.random() * GEMS.length), pop: 0 };
      });
      if (this.tray.some(p => this._fitsAnywhere(p))) break;
    }
  }

  _fits(p, gx, gy) { return p.cells.every(([x, y]) => { const X = gx + x, Y = gy + y; return X >= 0 && Y >= 0 && X < N && Y < N && this.grid[Y][X] < 0; }); }
  _fitsAnywhere(p) { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (this._fits(p, x, y)) return true; return false; }

  // ---- layout -----------------------------------------------------------
  _L() {
    const W = this.viewW, H = this.viewH;
    const cs = Math.floor(Math.min((W - 32) / N, (H * 0.7 - 24) / N));
    const bw = cs * N, ox = Math.round((W - bw) / 2), oy = Math.round(Math.max(14, (H - bw - cs * 3.4) / 2));
    const trayY = oy + bw + cs * 1.9, slotW = W / 3;
    return { cs, ox, oy, bw, trayY, slotW, mini: cs * 0.55 };
  }
  _slotCenter(i) { const L = this._L(); return [L.slotW * (i + 0.5), L.trayY]; }

  // ---- input ------------------------------------------------------------
  _down(p) {
    if (this.state !== "playing" || this.over) return;
    const L = this._L();
    for (let i = 0; i < 3; i++) {
      const piece = this.tray[i]; if (!piece) continue;
      const [cx, cy] = this._slotCenter(i);
      if (Math.abs(p.x - cx) < L.slotW / 2 && Math.abs(p.y - cy) < L.cs * 1.6) {
        this.drag = { i, x: p.x, y: p.y };
        audioManager.play("select");
        return;
      }
    }
  }
  _move(p) { if (this.drag) { this.drag.x = p.x; this.drag.y = p.y; } }
  _target() {
    const d = this.drag; if (!d) return null;
    const L = this._L(), piece = this.tray[d.i];
    const w = Math.max(...piece.cells.map(c => c[0])) + 1, h = Math.max(...piece.cells.map(c => c[1])) + 1;
    // The piece floats above the finger so it is not hidden under it.
    const lift = this.useTouch ? L.cs * 1.8 : L.cs * 0.6;
    const px = d.x - w * L.cs / 2, py = d.y - lift - h * L.cs / 2;
    const gx = Math.round((px - L.ox) / L.cs), gy = Math.round((py - L.oy) / L.cs);
    return { px, py, gx, gy, ok: this._fits(piece, gx, gy) };
  }
  _up() {
    const d = this.drag; if (!d) return;
    const t = this._target(); this.drag = null;
    if (!t || !t.ok) { if (t) audioManager.play("error"); return; }
    this._place(d.i, t.gx, t.gy);
  }

  _place(i, gx, gy) {
    const piece = this.tray[i], L = this._L();
    for (const [x, y] of piece.cells) { this.grid[gy + y][gx + x] = piece.color; this.pops.push({ x: gx + x, y: gy + y, t: 0 }); }
    this.tray[i] = null;
    let pts = piece.cells.length;
    audioManager.play("place");
    // Lines.
    const rows = [], cols = [];
    for (let y = 0; y < N; y++) if (this.grid[y].every(v => v >= 0)) rows.push(y);
    for (let x = 0; x < N; x++) if (this.grid.every(r => r[x] >= 0)) cols.push(x);
    const n = rows.length + cols.length;
    if (n) {
      this.streak++;
      const gain = (n * 10 + (n - 1) * 20) * n * (1 + this.streak * 0.5) | 0;
      pts += gain; this.lines += n;
      const clear = new Set();
      for (const y of rows) for (let x = 0; x < N; x++) clear.add(y * N + x);
      for (const x of cols) for (let y = 0; y < N; y++) clear.add(y * N + x);
      for (const k of clear) {
        const x = k % N, y = Math.floor(k / N), col = GEMS[this.grid[y][x]];
        this.particles.burst(L.ox + (x + 0.5) * L.cs, L.oy + (y + 0.5) * L.cs, { count: 7, colors: [col[0], col[1], "#ffffff"], speed: 220, life: 0.7, size: 3.2, gravity: 320 });
        this.grid[y][x] = -1;
      }
      for (const y of rows) this.flashes.push({ row: y, t: 0 });
      for (const x of cols) this.flashes.push({ col: x, t: 0 });
      const label = n >= 4 ? "INCREDIBLE!" : n === 3 ? "AMAZING!" : n === 2 ? "DOUBLE!" : this.streak > 1 ? `STREAK ×${this.streak}` : "CLEAR!";
      this.floaters.push({ text: label, sub: `+${gain}`, x: L.ox + (gx + 1) * L.cs, y: L.oy + (gy + 0.5) * L.cs, t: 0 });
      audioManager.play(n >= 2 ? "combo" : "score");
      if (n >= 3) this.shake();
      if (this.grid.every(r => r.every(v => v < 0))) { pts += 300; this.floaters.push({ text: "BOARD CLEAR!", sub: "+300", x: this.viewW / 2, y: L.oy + L.bw / 2, t: 0 }); audioManager.play("win"); }
    } else this.streak = 0;
    this.addScore(pts);
    if (this.tray.every(p => !p)) { this._refill(); this.tray.forEach(p => p && (p.pop = 0)); }
    this._hud();
    if (!this.tray.some(p => p && this._fitsAnywhere(p))) {
      this.over = true;
      audioManager.play("gameover");
      setTimeout(() => this.endGame({ result: "score", score: this.score, message: `No room left. You cleared ${this.lines} lines.`, extraStats: [{ label: "Lines", value: this.lines }] }), 1200);
    }
  }

  onUpdate(dt) {
    this.time += dt;
    this.particles.update(dt);
    for (const f of this.flashes) f.t += dt;
    this.flashes = this.flashes.filter(f => f.t < 0.5);
    for (const p of this.pops) p.t += dt;
    this.pops = this.pops.filter(p => p.t < 0.3);
    for (const f of this.floaters) f.t += dt;
    this.floaters = this.floaters.filter(f => f.t < 1.3);
    for (const p of this.tray) if (p) p.pop = Math.min(1, p.pop + dt * 5);
  }

  // ---- render -----------------------------------------------------------
  _gem(ctx, x, y, s, ci, alpha = 1) {
    const [base, hi, lo] = GEMS[ci], r = s * 0.18;
    ctx.globalAlpha = alpha;
    const g = ctx.createLinearGradient(x, y, x + s, y + s);
    g.addColorStop(0, hi); g.addColorStop(0.35, base); g.addColorStop(1, lo);
    ctx.fillStyle = g; rr(ctx, x + 1.5, y + 1.5, s - 3, s - 3, r); ctx.fill();
    // Facets: a bright top-left bevel and a dark bottom-right one.
    const b = s * 0.16;
    ctx.fillStyle = "rgba(255,255,255,.32)";
    ctx.beginPath(); ctx.moveTo(x + 3, y + 3); ctx.lineTo(x + s - 3, y + 3); ctx.lineTo(x + s - 3 - b, y + 3 + b); ctx.lineTo(x + 3 + b, y + 3 + b); ctx.lineTo(x + 3 + b, y + s - 3 - b); ctx.lineTo(x + 3, y + s - 3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(0,0,0,.22)";
    ctx.beginPath(); ctx.moveTo(x + s - 3, y + s - 3); ctx.lineTo(x + 3, y + s - 3); ctx.lineTo(x + 3 + b, y + s - 3 - b); ctx.lineTo(x + s - 3 - b, y + s - 3 - b); ctx.lineTo(x + s - 3 - b, y + 3 + b); ctx.lineTo(x + s - 3, y + 3); ctx.closePath(); ctx.fill();
    // Sparkle.
    ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.beginPath(); ctx.arc(x + s * 0.32, y + s * 0.3, s * 0.07, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
  }

  onRender(ctx, dt) {
    this.gfx.backdrop(ctx, dt);
    if (!this.grid) return;
    ctx.save(); ctx.scale(this.dpr, this.dpr);
    const L = this._L(), { cs, ox, oy, bw } = L;
    // Board.
    ctx.fillStyle = "rgba(0,0,0,.4)"; ctx.filter = "blur(16px)"; ctx.fillRect(ox - 6, oy + 10, bw + 12, bw + 12); ctx.filter = "none";
    ctx.fillStyle = "rgba(14,16,40,.88)"; rr(ctx, ox - 10, oy - 10, bw + 20, bw + 20, 16); ctx.fill();
    ctx.strokeStyle = "rgba(160,170,255,.22)"; ctx.lineWidth = 1.5; ctx.stroke();
    const tgt = this._target();
    // Lines that the hovered placement would clear light up.
    let hiRows = new Set(), hiCols = new Set();
    if (tgt?.ok) {
      const piece = this.tray[this.drag.i], tmp = this.grid.map(r => r.slice());
      for (const [x, y] of piece.cells) tmp[tgt.gy + y][tgt.gx + x] = piece.color;
      for (let y = 0; y < N; y++) if (tmp[y].every(v => v >= 0)) hiRows.add(y);
      for (let x = 0; x < N; x++) if (tmp.every(r => r[x] >= 0)) hiCols.add(x);
    }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const X = ox + x * cs, Y = oy + y * cs, v = this.grid[y][x];
      ctx.fillStyle = "rgba(255,255,255,.05)"; rr(ctx, X + 2, Y + 2, cs - 4, cs - 4, cs * 0.16); ctx.fill();
      if (v >= 0) {
        const pop = this.pops.find(p => p.x === x && p.y === y);
        const k = pop ? 1 + Math.sin(pop.t / 0.3 * Math.PI) * 0.12 : 1;
        ctx.save(); ctx.translate(X + cs / 2, Y + cs / 2); ctx.scale(k, k);
        this._gem(ctx, -cs / 2, -cs / 2, cs, v);
        ctx.restore();
        if (hiRows.has(y) || hiCols.has(x)) { ctx.fillStyle = `rgba(255,255,255,${0.25 + Math.sin(this.time * 12) * 0.12})`; rr(ctx, X + 2, Y + 2, cs - 4, cs - 4, cs * 0.16); ctx.fill(); }
      }
    }
    // Clear flashes.
    for (const f of this.flashes) {
      const a = 1 - f.t / 0.5;
      ctx.fillStyle = `rgba(255,255,255,${a * 0.7})`;
      if (f.row !== undefined) ctx.fillRect(ox, oy + f.row * cs + cs * (0.5 - a * 0.5), bw, cs * a);
      else ctx.fillRect(ox + f.col * cs + cs * (0.5 - a * 0.5), oy, cs * a, bw);
    }
    // Ghost of the dragged piece.
    if (tgt) {
      const piece = this.tray[this.drag.i];
      if (tgt.ok) for (const [x, y] of piece.cells) this._gem(ctx, ox + (tgt.gx + x) * cs, oy + (tgt.gy + y) * cs, cs, piece.color, 0.35);
    }
    // Tray.
    for (let i = 0; i < 3; i++) {
      const piece = this.tray[i]; if (!piece || this.drag?.i === i) continue;
      const [cx, cy] = this._slotCenter(i);
      const w = Math.max(...piece.cells.map(c => c[0])) + 1, h = Math.max(...piece.cells.map(c => c[1])) + 1;
      const fits = this._fitsAnywhere(piece);
      const s = L.mini * (0.6 + 0.4 * easeBack(piece.pop));
      for (const [x, y] of piece.cells) this._gem(ctx, cx - w * s / 2 + x * s, cy - h * s / 2 + y * s, s, piece.color, fits ? 1 : 0.3);
    }
    // Dragged piece at full size.
    if (tgt) {
      const piece = this.tray[this.drag.i];
      ctx.save(); ctx.shadowColor = "rgba(0,0,0,.5)"; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8;
      for (const [x, y] of piece.cells) this._gem(ctx, tgt.px + x * cs, tgt.py + y * cs, cs, piece.color, 0.95);
      ctx.restore();
    }
    this.particles.render(ctx);
    for (const f of this.floaters) {
      const a = Math.min(1, (1.3 - f.t) * 2.5), y = f.y - f.t * 40;
      ctx.globalAlpha = a; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0,0,0,.7)"; ctx.shadowBlur = 12;
      ctx.font = "900 26px system-ui, sans-serif"; ctx.fillStyle = "#ffe14d"; ctx.fillText(f.text, clampX(f.x, this.viewW), y);
      ctx.font = "800 17px system-ui, sans-serif"; ctx.fillStyle = "#fff"; ctx.fillText(f.sub, clampX(f.x, this.viewW), y + 24);
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
}

const clampX = (x, W) => Math.max(90, Math.min(W - 90, x));
const easeBack = (t) => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

export default GemGridGame;
