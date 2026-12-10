// ==========================================================================
// Putt Paradise — twelve hand-built mini golf holes.
//
// Drag back from anywhere and release to putt: the further you pull, the
// harder the shot. Walls bounce, sand drags, water costs a stroke and puts
// you back, slopes push, windmill blades swat, blocks slide and portals
// carry the ball across the course. Hit it too hard and it lips out.
// ==========================================================================
import { GameBase } from "./gameBase.js";
import { audioManager } from "../systems/audioManager.js";
import { clamp } from "../core/utils.js";

const BR = 1.15;     // ball radius in course units (course = 100 × 75)
const CUP = 1.9;
const MAXS = 8;

// rooms: playable rectangles [x, y, w, h]; walls are their outlines (with
// openings where rooms touch). blocks: solid rects. sand/water/slope rects.
const HOLES = [
  { name: "Opening Drive", par: 2, rooms: [[10, 25, 80, 25]], tee: [18, 37.5], cup: [82, 37.5] },
  { name: "Dogleg", par: 3, rooms: [[10, 10, 25, 58], [35, 45, 55, 23]], tee: [22, 18], cup: [82, 56] },
  { name: "Pillars", par: 2, rooms: [[10, 15, 80, 45]], tee: [18, 37.5], cup: [82, 37.5], blocks: [[46, 30, 8, 15]], bumpers: [[50, 21, 3], [50, 54, 3]] },
  { name: "The Bunker", par: 2, rooms: [[8, 15, 84, 45]], tee: [15, 37.5], cup: [85, 37.5], sand: [[38, 22, 24, 31]], blocks: [[30, 15, 4, 12], [30, 48, 4, 12]] },
  { name: "Lake Shore", par: 3, rooms: [[8, 10, 84, 55]], tee: [15, 20], cup: [83, 20], water: [[34, 10, 28, 40]] },
  { name: "Windmill", par: 3, rooms: [[10, 20, 80, 35]], tee: [18, 37.5], cup: [82, 37.5], blocks: [[48, 20, 4, 12], [48, 43, 4, 12]], mills: [[50, 37.5, 9, 1.5]] },
  { name: "Pinball", par: 3, rooms: [[10, 8, 80, 59]], tee: [16, 60], cup: [84, 15], bumpers: [[30, 45, 3], [45, 30, 3], [60, 45, 3], [45, 55, 2.5], [70, 25, 3], [30, 22, 2.5], [60, 15, 2.5], [75, 50, 2.5]] },
  { name: "The Slope", par: 3, rooms: [[10, 18, 80, 39]], tee: [16, 37.5], cup: [84, 26], slopes: [[34, 18, 32, 39, 0, 22]], blocks: [[66, 40, 4, 17]] },
  { name: "Portal", par: 3, rooms: [[5, 10, 40, 55], [55, 10, 40, 55]], tee: [15, 55], cup: [85, 20], portals: [[[36, 20], [64, 56]]], blocks: [[22, 30, 23, 4]], sand: [[70, 30, 25, 10]] },
  { name: "Gatekeeper", par: 2, rooms: [[10, 15, 80, 45]], tee: [18, 37.5], cup: [82, 37.5], movers: [{ x: 47, w: 6, h: 16, y0: 15, y1: 44, speed: 0.9 }] },
  { name: "Switchbacks", par: 3, rooms: [[8, 8, 84, 59]], tee: [18, 16], cup: [80, 58], blocks: [[30, 8, 4, 44], [60, 23, 4, 44]], sand: [[34, 54, 26, 13]] },
  { name: "Grand Finale", par: 4, rooms: [[8, 8, 84, 59]], tee: [15, 58], cup: [80, 18], water: [[38, 30, 22, 17]], mills: [[30, 22, 7, -1.8]], bumpers: [[70, 40, 3], [80, 52, 2.5]], slopes: [[64, 8, 12, 22, 14, 0]], sand: [[8, 8, 16, 14]] },
];

export class PuttParadiseGame extends GameBase {
  getDifficulties() { return ["Casual", "Pro"]; }
  getInstructions() {
    return [
      "Twelve mini golf holes. Sink the ball in as few strokes as you can — par is shown for each hole.",
      "Drag back from anywhere and release to putt. The further you pull, the harder the shot.",
      "Sand slows you, water costs a stroke, slopes push the ball, portals teleport it. Too fast and it lips out of the cup.",
      `After ${MAXS} strokes you pick up and move on. Pro mode hides the aiming line.`,
    ];
  }
  getTouchLayout() { return "none"; }
  getTouchHint() { return "Drag back and release to putt."; }
  getKeyboardHint() { return "Drag back with the mouse and release to putt."; }
  getScene() { return "plain"; }

  onInit() {
    this.createCanvas();
    this.input.onPointer("down", (p) => { if (this.state === "playing" && this._still() && !this.sunk) this.drag = { x0: p.x, y0: p.y, x: p.x, y: p.y }; });
    this.input.onPointer("move", (p) => { if (this.drag) { this.drag.x = p.x; this.drag.y = p.y; } });
    this.input.onPointer("up", () => this._shoot());
  }
  onResize() { this._bg = null; }

  onStart(difficulty) {
    this.pro = difficulty === "Pro";
    this.hole = 0; this.card = []; this.time = 0;
    this.setScore(0);
    this._load();
  }

  _load() {
    const h = this.H = HOLES[this.hole];
    this.ball = { x: h.tee[0], y: h.tee[1], vx: 0, vy: 0, z: 1 };
    this.last = { x: h.tee[0], y: h.tee[1] };
    this.strokes = 0; this.sunk = false; this.drag = null; this._bg = null; this.trail = [];
    this.portalCd = 0;
    this.banner = { text: `Hole ${this.hole + 1}`, sub: `${h.name} · Par ${h.par}`, t: 2 };
    // Static walls: outlines of every room, minus the parts shared with another room.
    const segs = [];
    const rooms = h.rooms;
    const inside = (x, y) => rooms.some(([rx, ry, rw, rh]) => x > rx + 0.01 && x < rx + rw - 0.01 && y > ry + 0.01 && y < ry + rh - 0.01);
    for (const [x, y, w, hh] of rooms) {
      const edges = [[x, y, x + w, y, 0, -1], [x + w, y, x + w, y + hh, 1, 0], [x + w, y + hh, x, y + hh, 0, 1], [x, y + hh, x, y, -1, 0]];
      for (const [x1, y1, x2, y2, nx, ny] of edges) {
        // Split each edge into short pieces, keep those with no room on the other side.
        const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 1);
        let run = null;
        for (let i = 0; i < n; i++) {
          const ax = x1 + (x2 - x1) * i / n, ay = y1 + (y2 - y1) * i / n, bx = x1 + (x2 - x1) * (i + 1) / n, by = y1 + (y2 - y1) * (i + 1) / n;
          const open = inside((ax + bx) / 2 + nx * 0.5, (ay + by) / 2 + ny * 0.5);
          if (!open) { if (run) { run[2] = bx; run[3] = by; } else run = [ax, ay, bx, by]; }
          else if (run) { segs.push(run); run = null; }
        }
        if (run) segs.push(run);
      }
    }
    for (const [x, y, w, hh] of h.blocks || []) segs.push([x, y, x + w, y], [x + w, y, x + w, y + hh], [x + w, y + hh, x, y + hh], [x, y + hh, x, y]);
    this.walls = segs;
    this._hud();
  }

  _hud() {
    const total = this.card.reduce((a, c) => a + c.s, 0), par = this.card.reduce((a, c) => a + c.p, 0);
    const diff = total - par;
    this.setHud({ Hole: `${this.hole + 1} / ${HOLES.length}`, Par: this.H.par, Strokes: this.strokes, Total: this.card.length ? `${diff > 0 ? "+" : ""}${diff === 0 ? "E" : diff}` : "E" });
  }

  _still() { return Math.hypot(this.ball.vx, this.ball.vy) < 0.4; }

  // ---- geometry ---------------------------------------------------------
  _fit() {
    const W = this.viewW, Hh = this.viewH;
    const s = Math.min(W / 100, (Hh - 10) / 75);
    return { s, ox: (W - 100 * s) / 2, oy: (Hh - 75 * s) / 2 + 5 };
  }
  _toCourse(px, py) { const f = this._fit(); return [(px - f.ox) / f.s, (py - f.oy) / f.s]; }

  _shoot() {
    const d = this.drag; this.drag = null;
    if (!d || this.state !== "playing") return;
    const f = this._fit();
    const dx = (d.x0 - d.x) / f.s, dy = (d.y0 - d.y) / f.s, len = Math.hypot(dx, dy);
    if (len < 1.5) return;
    const power = Math.min(len, 30) / 30;
    const v = 8 + power * 92;
    this.ball.vx = dx / len * v; this.ball.vy = dy / len * v;
    this.last = { x: this.ball.x, y: this.ball.y };
    this.strokes++; this._hud();
    audioManager.play("hit");
  }

  // ---- physics ----------------------------------------------------------
  onUpdate(dt) {
    if (!this.H) return;
    dt = Math.min(dt, 1 / 30);
    this.time += dt;
    this.particles.update(dt);
    if (this.banner) { this.banner.t -= dt; if (this.banner.t <= 0) this.banner = null; }
    this.portalCd = Math.max(0, this.portalCd - dt);
    if (this.sunk) {
      this.sinkT += dt;
      this.ball.z = Math.max(0, 1 - this.sinkT * 3);
      if (this.sinkT > 1.6) this._nextHole();
      return;
    }
    const steps = 8, h = dt / steps;
    for (let i = 0; i < steps; i++) this._step(h);
    if (Math.hypot(this.ball.vx, this.ball.vy) > 2) { this.trail.push([this.ball.x, this.ball.y]); if (this.trail.length > 16) this.trail.shift(); }
    else if (this.trail.length) this.trail.shift();
  }

  _step(h) {
    const b = this.ball, H = this.H;
    // Moving blocks and windmill blades are re-derived each step.
    const dyn = [];
    for (const m of H.movers || []) {
      const y = this._moverY(m);
      dyn.push([m.x, y, m.x + m.w, y], [m.x + m.w, y, m.x + m.w, y + m.h], [m.x + m.w, y + m.h, m.x, y + m.h], [m.x, y + m.h, m.x, y]);
    }
    for (const [mx, my, L, sp] of H.mills || []) {
      const a = this.time * sp;
      for (let k = 0; k < 2; k++) { const c = Math.cos(a + k * Math.PI / 2) * L, s = Math.sin(a + k * Math.PI / 2) * L; dyn.push([mx - c, my - s, mx + c, my + s, mx, my, sp]); }
    }
    let fr = 0.55;
    const inR = (r) => b.x > r[0] && b.x < r[0] + r[2] && b.y > r[1] && b.y < r[1] + r[3];
    if ((H.sand || []).some(inR)) fr = 3.2;
    for (const s of H.slopes || []) if (inR(s)) { b.vx += s[4] * h; b.vy += s[5] * h; }
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > 0) {
      const drop = (fr * 9 + sp * fr * 0.9) * h;
      const k = Math.max(0, sp - drop) / sp;
      b.vx *= k; b.vy *= k;
      const onSlope = (H.slopes || []).some(inR);
      if (!onSlope && Math.hypot(b.vx, b.vy) < 0.4) { b.vx = 0; b.vy = 0; }
    }
    b.x += b.vx * h; b.y += b.vy * h;
    // Walls.
    for (const s of this.walls) this._seg(b, s, 0.78, null);
    for (const s of dyn) this._seg(b, s, 0.9, s.length > 4 ? s : null);
    // Bumpers.
    for (const [x, y, r] of H.bumpers || []) {
      const dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy);
      if (d < r + BR && d > 0) {
        const nx = dx / d, ny = dy / d;
        b.x = x + nx * (r + BR); b.y = y + ny * (r + BR);
        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) { b.vx -= (1 + 1.25) * vn * nx; b.vy -= (1 + 1.25) * vn * ny; audioManager.play("pop"); this._bump = { x, y, t: 0.25 }; }
      }
    }
    // Hub of each windmill.
    for (const [mx, my] of H.mills || []) {
      const dx = b.x - mx, dy = b.y - my, d = Math.hypot(dx, dy);
      if (d < 2 + BR && d > 0) { b.x = mx + dx / d * (2 + BR); b.y = my + dy / d * (2 + BR); const vn = b.vx * dx / d + b.vy * dy / d; if (vn < 0) { b.vx -= 1.7 * vn * dx / d; b.vy -= 1.7 * vn * dy / d; } }
    }
    // Portals.
    if (this.portalCd <= 0) for (const [a, z] of H.portals || []) {
      if (Math.hypot(b.x - a[0], b.y - a[1]) < 2.2) { b.x = z[0]; b.y = z[1]; this.portalCd = 0.6; audioManager.play("swoosh"); this._flash = { x: z[0], y: z[1], t: 0.5 }; }
    }
    // Water.
    if ((H.water || []).some(inR)) {
      audioManager.play("error");
      const f = this._fit();
      this.particles.burst(f.ox + b.x * f.s, f.oy + b.y * f.s, { count: 18, colors: ["#bfe8ff", "#5ab8ff"], speed: 90, life: 0.6, size: 3, gravity: 80 });
      b.x = this.last.x; b.y = this.last.y; b.vx = b.vy = 0; this.strokes++; this._hud();
      this.banner = { text: "Splash! +1", t: 1.1 };
    }
    // Cup.
    const cdx = H.cup[0] - b.x, cdy = H.cup[1] - b.y, cd = Math.hypot(cdx, cdy), v = Math.hypot(b.vx, b.vy);
    if (cd < CUP) {
      if (v < 34) { this._sink(); }
      else { // lip-out: the cup tugs the ball sideways
        b.vx += cdx * 30 * h; b.vy += cdy * 30 * h;
        if (!this._lipT || this.time - this._lipT > 0.4) { audioManager.play("tick"); this._lipT = this.time; }
      }
    } else if (cd < CUP * 2.2 && v < 14 && v > 0) { b.vx += cdx / cd * 6 * h; b.vy += cdy / cd * 6 * h; }
    if (this._still() && this.strokes >= MAXS && !this.sunk) { this.banner = { text: "Picked up", sub: `${MAXS} strokes`, t: 1.4 }; this.sunk = true; this.sinkT = 0; this.ball.z = 1; this.pickedUp = true; }
  }

  _moverY(m) { return m.y0 + (m.y1 - m.y0) * (0.5 - Math.cos(this.time * m.speed * 2) * 0.5); }

  _seg(b, s, rest, mill) {
    const [x1, y1, x2, y2] = s;
    const ex = x2 - x1, ey = y2 - y1, L2 = ex * ex + ey * ey || 1;
    const t = clamp(((b.x - x1) * ex + (b.y - y1) * ey) / L2, 0, 1);
    const px = x1 + ex * t, py = y1 + ey * t;
    const dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy);
    if (d >= BR || d === 0) return;
    const nx = dx / d, ny = dy / d;
    b.x = px + nx * BR; b.y = py + ny * BR;
    // A blade carries the ball with its own velocity.
    let wx = 0, wy = 0;
    if (mill) { const [, , , , mx, my, sp] = mill; wx = -(py - my) * sp; wy = (px - mx) * sp; }
    const rvx = b.vx - wx, rvy = b.vy - wy, vn = rvx * nx + rvy * ny;
    if (vn < 0) {
      b.vx -= (1 + rest) * vn * nx; b.vy -= (1 + rest) * vn * ny;
      if (-vn > 6) audioManager.play(mill ? "hit" : "tick");
    }
  }

  _sink() {
    const b = this.ball; this.sunk = true; this.sinkT = 0;
    b.x = this.H.cup[0]; b.y = this.H.cup[1]; b.vx = b.vy = 0;
    const d = this.strokes - this.H.par;
    const names = { "-3": "Albatross!", "-2": "Eagle!", "-1": "Birdie!", "0": "Par", "1": "Bogey", "2": "Double bogey" };
    const ace = this.strokes === 1;
    this.banner = { text: ace ? "HOLE IN ONE!" : names[d] || `+${d}`, sub: `${this.strokes} stroke${this.strokes > 1 ? "s" : ""}`, t: 1.6, gold: d < 0 || ace };
    audioManager.play(d <= 0 ? "win" : "score");
    const f = this._fit();
    if (d <= 0) this.particles.confetti(f.ox + b.x * f.s, f.oy + b.y * f.s, ace ? 80 : 40);
  }

  _nextHole() {
    const strokes = this.pickedUp ? MAXS + 1 : this.strokes; this.pickedUp = false;
    const d = strokes - this.H.par;
    this.card.push({ s: strokes, p: this.H.par });
    this.addScore(strokes === 1 ? 500 : Math.max(20, 200 - d * 60));
    this.hole++;
    if (this.hole >= HOLES.length) {
      const total = this.card.reduce((a, c) => a + c.s, 0), par = this.card.reduce((a, c) => a + c.p, 0);
      const diff = total - par;
      this.H = null;
      return this.endGame({ result: "score", score: this.score, message: `You went round in ${total} (${diff > 0 ? "+" : ""}${diff === 0 ? "even" : diff}).`, extraStats: [{ label: "Strokes", value: total }, { label: "Par", value: par }] });
    }
    this._load();
  }

  // ---- render -----------------------------------------------------------
  _background() {
    if (this._bg) return this._bg;
    const d = this.dpr, W = this.viewW, Hh = this.viewH, H = this.H, f = this._fit(), s = f.s;
    const c = document.createElement("canvas"); c.width = W * d; c.height = Hh * d;
    const g = c.getContext("2d"); g.scale(d, d);
    // Surroundings: dusk garden with soft bokeh.
    const bg = g.createLinearGradient(0, 0, 0, Hh); bg.addColorStop(0, "#14263a"); bg.addColorStop(1, "#0a1520");
    g.fillStyle = bg; g.fillRect(0, 0, W, Hh);
    for (let i = 0; i < 40; i++) { const x = Math.random() * W, y = Math.random() * Hh, r = 10 + Math.random() * 40; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${Math.random() < 0.5 ? "80,200,140" : "255,210,120"},.10)`); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    g.save(); g.translate(f.ox, f.oy); g.scale(s, s);
    const R = (r) => g.rect(r[0], r[1], r[2], r[3]);
    // Wall bed (dark stone) then felt.
    g.fillStyle = "rgba(0,0,0,.45)"; g.filter = `blur(${6 / s}px)`; for (const r of H.rooms) g.fillRect(r[0] - 1.2, r[1] + 0.4, r[2] + 2.4, r[3] + 2.4); g.filter = "none";
    g.fillStyle = "#6a5040"; for (const r of H.rooms) { g.fillRect(r[0] - 1.6, r[1] - 1.6, r[2] + 3.2, r[3] + 3.2); }
    g.beginPath(); for (const r of H.rooms) R(r); g.save(); g.clip();
    const felt = g.createLinearGradient(0, 0, 100, 75); felt.addColorStop(0, "#38b85a"); felt.addColorStop(1, "#22904a");
    g.fillStyle = felt; g.fillRect(0, 0, 100, 75);
    for (let x = 0; x < 100; x += 6) { g.fillStyle = (x / 6) % 2 ? "rgba(255,255,255,.035)" : "rgba(0,0,0,.035)"; g.fillRect(x, 0, 6, 75); }
    g.globalAlpha = 0.08; for (let i = 0; i < 2500; i++) { g.fillStyle = Math.random() < 0.5 ? "#fff" : "#000"; g.fillRect(Math.random() * 100, Math.random() * 75, 0.25, 0.25); } g.globalAlpha = 1;
    // Slopes: chevrons pointing downhill.
    for (const sl of H.slopes || []) {
      g.fillStyle = "rgba(0,0,0,.10)"; g.fillRect(sl[0], sl[1], sl[2], sl[3]);
      const ang = Math.atan2(sl[5], sl[4]);
      g.strokeStyle = "rgba(255,255,255,.18)"; g.lineWidth = 0.6;
      for (let x = sl[0] + 4; x < sl[0] + sl[2]; x += 6) for (let y = sl[1] + 4; y < sl[1] + sl[3]; y += 6) {
        g.save(); g.translate(x, y); g.rotate(ang); g.beginPath(); g.moveTo(-1.2, -1.4); g.lineTo(0.6, 0); g.lineTo(-1.2, 1.4); g.stroke(); g.restore();
      }
    }
    for (const sd of H.sand || []) {
      g.fillStyle = "#e8cf8a"; roundR(g, sd[0], sd[1], sd[2], sd[3], 3); g.fill();
      g.globalAlpha = 0.25; for (let i = 0; i < sd[2] * sd[3] * 2; i++) { g.fillStyle = Math.random() < 0.5 ? "#b8955a" : "#fff4d0"; g.fillRect(sd[0] + Math.random() * sd[2], sd[1] + Math.random() * sd[3], 0.3, 0.3); } g.globalAlpha = 1;
      g.strokeStyle = "rgba(120,90,40,.4)"; g.lineWidth = 0.4; roundR(g, sd[0], sd[1], sd[2], sd[3], 3); g.stroke();
    }
    for (const w of H.water || []) { g.fillStyle = "#1a6ab8"; roundR(g, w[0], w[1], w[2], w[3], 3); g.fill(); g.strokeStyle = "#a8e0ff"; g.lineWidth = 0.6; g.stroke(); }
    g.restore();
    // Wall caps: lit wood rails.
    g.lineCap = "square";
    const rail = (x1, y1, x2, y2) => {
      g.strokeStyle = "#3a2618"; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x1, y1 + 0.35); g.lineTo(x2, y2 + 0.35); g.stroke();
      g.strokeStyle = "#c89060"; g.lineWidth = 1.7; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
      g.strokeStyle = "rgba(255,230,190,.55)"; g.lineWidth = 0.4; g.beginPath(); g.moveTo(x1, y1 - 0.5); g.lineTo(x2, y2 - 0.5); g.stroke();
    };
    for (const [x, y, w, h] of H.blocks || []) { g.fillStyle = "#8a6040"; g.fillRect(x, y, w, h); g.fillStyle = "rgba(255,220,180,.18)"; g.fillRect(x + 0.4, y + 0.4, w - 0.8, h * 0.3); }
    for (const sg of this.walls) rail(...sg);
    // Tee mat.
    g.fillStyle = "rgba(255,255,255,.18)"; roundR(g, H.tee[0] - 2.5, H.tee[1] - 2.5, 5, 5, 1); g.fill();
    // Cup.
    const cg = g.createRadialGradient(H.cup[0] - 0.3, H.cup[1] - 0.3, 0.2, H.cup[0], H.cup[1], CUP);
    cg.addColorStop(0, "#000"); cg.addColorStop(0.8, "#0a0a0a"); cg.addColorStop(1, "#4a4a4a");
    g.fillStyle = cg; g.beginPath(); g.arc(H.cup[0], H.cup[1], CUP, 0, 7); g.fill();
    g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 0.35; g.stroke();
    g.restore();
    this._bg = c;
    return c;
  }

  onRender(ctx) {
    if (!this.H) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = "#0a1520"; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height); return; }
    const H = this.H, f = this._fit(), s = f.s, b = this.ball;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this._background(), 0, 0);
    ctx.save(); ctx.scale(this.dpr, this.dpr);
    ctx.save(); ctx.translate(f.ox, f.oy); ctx.scale(s, s);
    // Animated water shimmer.
    for (const w of H.water || []) {
      ctx.save(); roundR(ctx, w[0], w[1], w[2], w[3], 3); ctx.clip();
      ctx.strokeStyle = "rgba(200,240,255,.35)"; ctx.lineWidth = 0.35;
      for (let y = w[1] + 2; y < w[1] + w[3]; y += 3) { ctx.beginPath(); for (let x = w[0]; x <= w[0] + w[2]; x += 1) ctx.lineTo(x, y + Math.sin(x * 0.6 + this.time * 2 + y) * 0.5); ctx.stroke(); }
      ctx.restore();
    }
    // Portals.
    for (const [a, z] of H.portals || []) for (const [p, col] of [[a, "#b04bff"], [z, "#3ad6ff"]]) {
      for (let k = 0; k < 3; k++) { ctx.strokeStyle = col; ctx.globalAlpha = 0.9 - k * 0.25; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.arc(p[0], p[1], 1.4 + k * 0.6 + Math.sin(this.time * 4 + k) * 0.2, 0, 7); ctx.stroke(); }
      ctx.globalAlpha = 1; ctx.fillStyle = col; ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.arc(p[0], p[1], 1.6, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    }
    // Bumpers.
    for (const [x, y, r] of H.bumpers || []) {
      const hit = this._bump && this._bump.x === x && this._bump.y === y ? this._bump.t : 0;
      ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.beginPath(); ctx.arc(x + 0.5, y + 0.8, r, 0, 7); ctx.fill();
      const gr = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 0.2, x, y, r * (1 + hit));
      gr.addColorStop(0, "#ffb0c8"); gr.addColorStop(0.5, "#ff3a6a"); gr.addColorStop(1, "#8a0a2a");
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r * (1 + hit * 0.6), 0, 7); ctx.fill();
      ctx.strokeStyle = "#ffe0e8"; ctx.lineWidth = 0.35; ctx.beginPath(); ctx.arc(x, y, r * 0.6, 0, 7); ctx.stroke();
    }
    if (this._bump) { this._bump.t -= 1 / 60; if (this._bump.t <= 0) this._bump = null; }
    // Moving blocks.
    for (const m of H.movers || []) {
      const y = this._moverY(m);
      ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fillRect(m.x + 0.6, y + 0.8, m.w, m.h);
      const gr = ctx.createLinearGradient(m.x, 0, m.x + m.w, 0); gr.addColorStop(0, "#5a6aa8"); gr.addColorStop(1, "#2a3a78");
      ctx.fillStyle = gr; ctx.fillRect(m.x, y, m.w, m.h);
      ctx.fillStyle = "#ffd23f"; for (let k = 0; k < m.h; k += 3) ctx.fillRect(m.x, y + k, m.w, 1.2);
    }
    // Windmills: a little tower with turning sails.
    for (const [mx, my, L, sp] of H.mills || []) {
      ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.beginPath(); ctx.arc(mx + 0.8, my + 1.2, 2.6, 0, 7); ctx.fill();
      ctx.fillStyle = "#e8e0d0"; ctx.beginPath(); ctx.arc(mx, my, 2.4, 0, 7); ctx.fill();
      ctx.fillStyle = "#b84a3a"; ctx.beginPath(); ctx.arc(mx, my, 1.6, 0, 7); ctx.fill();
      const a = this.time * sp;
      for (let k = 0; k < 4; k++) {
        ctx.save(); ctx.translate(mx, my); ctx.rotate(a + k * Math.PI / 2);
        ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.fillRect(0.6, 0.6, L, 1.1);
        ctx.fillStyle = "#f4ecd8"; ctx.fillRect(0, -0.5, L, 1.1);
        ctx.strokeStyle = "#8a6040"; ctx.lineWidth = 0.25; ctx.strokeRect(0, -0.5, L, 1.1);
        for (let x = 1.5; x < L; x += 1.5) { ctx.beginPath(); ctx.moveTo(x, -0.5); ctx.lineTo(x, 0.6); ctx.stroke(); }
        ctx.restore();
      }
      ctx.fillStyle = "#3a2a20"; ctx.beginPath(); ctx.arc(mx, my, 0.6, 0, 7); ctx.fill();
    }
    // Flag (lifted out when the ball is close).
    const near = Math.hypot(b.x - H.cup[0], b.y - H.cup[1]) < 8 || this.sunk;
    const lift = near ? -3 : 0;
    ctx.strokeStyle = "rgba(0,0,0,.25)"; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(H.cup[0], H.cup[1]); ctx.lineTo(H.cup[0] + 5, H.cup[1] + 1.5); ctx.stroke();
    ctx.strokeStyle = "#f4f4f4"; ctx.lineWidth = 0.45; ctx.beginPath(); ctx.moveTo(H.cup[0], H.cup[1] + lift); ctx.lineTo(H.cup[0], H.cup[1] - 11 + lift); ctx.stroke();
    ctx.fillStyle = "#ff3a4a"; ctx.beginPath();
    const fy = H.cup[1] - 11 + lift;
    ctx.moveTo(H.cup[0], fy);
    for (let k = 0; k <= 6; k++) ctx.lineTo(H.cup[0] + k, fy + 1.6 + Math.sin(this.time * 5 + k * 0.8) * 0.35 - k * 0.27);
    ctx.lineTo(H.cup[0], fy + 3.4); ctx.closePath(); ctx.fill();
    // Aim line.
    if (this.drag && this._still()) {
      const dx = (this.drag.x0 - this.drag.x) / s, dy = (this.drag.y0 - this.drag.y) / s, len = Math.hypot(dx, dy);
      if (len > 1.5) {
        const p = Math.min(len, 30) / 30, ux = dx / len, uy = dy / len;
        const col = p < 0.5 ? "#2ee6a6" : p < 0.8 ? "#ffd23f" : "#ff4d5e";
        if (!this.pro) {
          ctx.setLineDash([1, 1.4]); ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = 0.4;
          ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x + ux * (8 + p * 30), b.y + uy * (8 + p * 30)); ctx.stroke(); ctx.setLineDash([]);
        }
        // Power arrow behind the ball.
        ctx.strokeStyle = col; ctx.lineWidth = 0.9; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(b.x - ux * 2, b.y - uy * 2); ctx.lineTo(b.x - ux * (2 + p * 10), b.y - uy * (2 + p * 10)); ctx.stroke();
      }
    }
    // Trail and ball.
    this.trail.forEach((t, i) => { ctx.fillStyle = `rgba(255,255,255,${i / this.trail.length * 0.25})`; ctx.beginPath(); ctx.arc(t[0], t[1], BR * 0.7 * i / this.trail.length, 0, 7); ctx.fill(); });
    const r = BR * (0.55 + b.z * 0.45);
    ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.beginPath(); ctx.ellipse(b.x + 0.4, b.y + 0.6, r, r * 0.8, 0, 0, 7); ctx.fill();
    const bg = ctx.createRadialGradient(b.x - r * 0.35, b.y - r * 0.35, 0.05, b.x, b.y, r);
    bg.addColorStop(0, "#ffffff"); bg.addColorStop(0.7, "#e8eef4"); bg.addColorStop(1, "#9aa8b8");
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, 7); ctx.fill();
    if (this._flash) { this._flash.t -= 1 / 60; ctx.strokeStyle = `rgba(160,230,255,${Math.max(0, this._flash.t * 2)})`; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.arc(this._flash.x, this._flash.y, 2 + (0.5 - this._flash.t) * 10, 0, 7); ctx.stroke(); if (this._flash.t <= 0) this._flash = null; }
    ctx.restore();
    this.particles.render(ctx);
    // Banner.
    if (this.banner) {
      const a = Math.min(1, this.banner.t * 2.5);
      ctx.globalAlpha = a; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0,0,0,.6)"; ctx.shadowBlur = 14;
      ctx.fillStyle = this.banner.gold ? "#ffd23f" : "#fff"; ctx.font = "900 34px system-ui, sans-serif";
      ctx.fillText(this.banner.text, this.viewW / 2, this.viewH * 0.4);
      if (this.banner.sub) { ctx.font = "700 16px system-ui, sans-serif"; ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.fillText(this.banner.sub, this.viewW / 2, this.viewH * 0.4 + 32); }
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
}

function roundR(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

export default PuttParadiseGame;
