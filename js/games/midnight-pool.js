// ==========================================================================
// Midnight Pool — eight-ball against an AI on a felt table under a lamp.
//
// Real ball physics: rolling friction, elastic ball-to-ball collisions with
// sub-stepping, cushions that lose a little energy, and pockets with a
// proper mouth. Drag back from the cue ball to aim and set the power; the
// guide shows the ghost ball and where both balls will go.
// Rules: the first ball potted decides solids or stripes; clear yours, then
// sink the 8. Scratching or hitting the 8 early hands the table over;
// potting the 8 before your group is cleared loses the frame.
// ==========================================================================
import { GameBase } from "./gameBase.js";
import { audioManager } from "../systems/audioManager.js";
import { clamp } from "../core/utils.js";

const COLORS = ["#f4f1e8", "#f2c230", "#2d5fd6", "#d8382f", "#6a3ab8", "#f07a1e", "#1f8a4c", "#8a2a22", "#161616"];
const ballColor = (n) => (n === 0 ? COLORS[0] : n === 8 ? COLORS[8] : COLORS[((n - 1) % 8) + 1]);
const FRICTION = 0.985;            // per 1/120 s step
const STOP = 4;                    // px/s below which a ball stops

export class MidnightPoolGame extends GameBase {
  getDifficulties() { return ["Easy", "Normal", "Hard"]; }
  getInstructions() {
    return [
      "Eight-ball against the house. The first ball you pot decides your group: solids (1–7) or stripes (9–15).",
      "Clear your group, then sink the black 8 to win. Pot the 8 early and you lose the frame.",
      "Drag back from anywhere to aim — the cue points the other way. Pull further for more power, release to shoot.",
      "A scratch (cue ball potted) or not hitting your own group first is a foul: the turn passes.",
    ];
  }
  getTouchLayout() { return "none"; }
  getTouchHint() { return "Drag back and release to shoot. The dotted guide shows where the balls will go."; }
  getKeyboardHint() { return "Drag back with the mouse and release to shoot. The dotted guide shows where the balls will go."; }
  getScene() { return "plain"; }

  onInit() {
    this.createCanvas();
    this.input.onPointer("down", (p) => this._down(p));
    this.input.onPointer("move", (p) => this._move(p));
    this.input.onPointer("up", () => this._up());
  }

  onResize() { this._layout(); this._tableCache = null; }

  _layout() {
    const W = this.viewW, H = this.viewH;
    const tw = Math.min(W * 0.94, (H - 70) * 2.05), th = tw / 2;
    this.T = { x: (W - tw) / 2, y: (H - th) / 2 + 22, w: tw, h: th, rail: tw * 0.045 };
    this.R = tw / 58;
    const t = this.T, pr = this.R * 1.85;
    this.pockets = [[t.x, t.y], [t.x + t.w / 2, t.y - this.R * 0.3], [t.x + t.w, t.y], [t.x, t.y + t.h], [t.x + t.w / 2, t.y + t.h + this.R * 0.3], [t.x + t.w, t.y + t.h]]
      .map(([x, y]) => ({ x, y, r: pr }));
  }

  onStart(difficulty) {
    this._layout();
    this.ai = { Easy: { err: 0.05, think: 1.2, power: 0.9 }, Normal: { err: 0.022, think: 1, power: 1 }, Hard: { err: 0.008, think: 0.8, power: 1 } }[difficulty] || { err: 0.022, think: 1, power: 1 };
    this._rack();
    this.turn = "you";
    this.group = { you: null, ai: null };
    this.moving = false;
    this.drag = null;
    this.msg = { text: "Your break", t: 2.2 };
    this.aiTimer = 0;
    this.shotInfo = null;
    this.potted = [];
    this.setScore(0);
    this._hud();
  }

  _rack() {
    const t = this.T, R = this.R;
    // Scale ball positions to the table; physics runs in pixels.
    const sx = t.x + t.w * 0.72, sy = t.y + t.h / 2;
    const order = [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 13, 6, 14, 7, 15];
    // A fair-ish rack: 8 in the middle, a solid and a stripe on the back corners.
    const shuffled = [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15].sort(() => Math.random() - 0.5);
    const rack = []; let k = 0;
    for (let row = 0; row < 5; row++) for (let i = 0; i <= row; i++) {
      let n;
      if (row === 2 && i === 1) n = 8;
      else n = shuffled[k++];
      rack.push({ n, x: sx + row * R * 1.75, y: sy + (i - row / 2) * R * 2.02 });
    }
    void order;
    this.balls = [{ n: 0, x: t.x + t.w * 0.25, y: sy, vx: 0, vy: 0, in: false, spin: 0 }, ...rack.map(b => ({ ...b, vx: 0, vy: 0, in: false, spin: Math.random() * 6 }))];
  }

  _hud() {
    const g = this.group, left = (who) => g[who] ? this.balls.filter(b => !b.in && b.n !== 0 && b.n !== 8 && (g[who] === "solids" ? b.n < 8 : b.n > 8)).length : 7;
    this.setHud({ Turn: this.turn === "you" ? "You" : "House", You: g.you ? `${g.you} · ${left("you")} left` : "open", House: g.ai ? `${g.ai} · ${left("ai")} left` : "open" });
  }

  get cue() { return this.balls[0]; }

  // ---- input ---------------------------------------------------------------------
  _down(p) {
    if (this.state !== "playing" || this.moving || this.turn !== "you" || this.cue.in) return;
    this.drag = { x0: p.x, y0: p.y, x: p.x, y: p.y };
  }
  _move(p) {
    this.hover = { x: p.x, y: p.y };
    if (this.drag) { this.drag.x = p.x; this.drag.y = p.y; }
  }
  _up() {
    if (!this.drag) return;
    const a = this._aim();
    this.drag = null;
    if (!a || a.power < 0.04) return;
    this._shoot(a.ang, a.power);
  }
  /** Aim from a drag: the cue points away from the pull; or, before pulling far, at the pointer. */
  _aim() {
    const d = this.drag, c = this.cue;
    if (!d) {
      if (!this.hover) return null;
      return { ang: Math.atan2(this.hover.y - c.y, this.hover.x - c.x), power: 0 };
    }
    const dx = d.x0 - d.x, dy = d.y0 - d.y, len = Math.hypot(dx, dy);
    if (len < 6) return { ang: Math.atan2(d.y - c.y, d.x - c.x), power: 0 };
    return { ang: Math.atan2(dy, dx), power: clamp(len / (this.T.w * 0.33), 0, 1) };
  }

  _shoot(ang, power) {
    const v = (240 + power * 1500) * (this.T.w / 900);
    this.cue.vx = Math.cos(ang) * v; this.cue.vy = Math.sin(ang) * v;
    this.moving = true;
    this.shotInfo = { by: this.turn, first: null, potted: [], cueIn: false, rail: false };
    this.cueAnim = { ang, t: 0.12, power };
    audioManager.play("hit");
  }

  // ---- physics ----------------------------------------------------------------------
  onUpdate(dt) {
    if (this.msg) { this.msg.t -= dt; if (this.msg.t <= 0) this.msg = null; }
    if (this.cueAnim) { this.cueAnim.t -= dt; if (this.cueAnim.t <= 0) this.cueAnim = null; }
    this.particles.update(dt);
    if (this.moving) {
      const steps = Math.ceil(dt * 240);
      for (let i = 0; i < steps; i++) this._step(dt / steps);
      if (this.balls.every(b => b.in || (b.vx === 0 && b.vy === 0))) { this.moving = false; this._judge(); }
    } else if (this.turn === "ai" && this.state === "playing" && !this.over) {
      this.aiTimer += dt;
      if (this.aiTimer > this.ai.think) { this.aiTimer = 0; this._aiShot(); }
    }
  }

  _step(h) {
    const t = this.T, R = this.R, bs = this.balls;
    const k = Math.pow(FRICTION, h * 120);
    for (const b of bs) {
      if (b.in) continue;
      b.x += b.vx * h; b.y += b.vy * h;
      b.vx *= k; b.vy *= k;
      const sp = Math.hypot(b.vx, b.vy);
      b.spin += sp * h / R;
      if (sp < STOP) { b.vx = 0; b.vy = 0; }
      // Pockets first: a ball inside the mouth drops.
      for (const p of this.pockets) if (Math.hypot(b.x - p.x, b.y - p.y) < p.r) { this._pot(b, p); break; }
      if (b.in) continue;
      // Cushions (with a gap at each pocket mouth).
      const nearPocket = this.pockets.some(p => Math.hypot(b.x - p.x, b.y - p.y) < p.r * 1.7);
      if (!nearPocket) {
        if (b.x < t.x + R) { b.x = t.x + R; b.vx = Math.abs(b.vx) * 0.78; this._rail(b); }
        if (b.x > t.x + t.w - R) { b.x = t.x + t.w - R; b.vx = -Math.abs(b.vx) * 0.78; this._rail(b); }
        if (b.y < t.y + R) { b.y = t.y + R; b.vy = Math.abs(b.vy) * 0.78; this._rail(b); }
        if (b.y > t.y + t.h - R) { b.y = t.y + t.h - R; b.vy = -Math.abs(b.vy) * 0.78; this._rail(b); }
      } else {
        // Inside the mouth the jaws are further out; keep the ball on the cloth.
        b.x = clamp(b.x, t.x - R, t.x + t.w + R); b.y = clamp(b.y, t.y - R, t.y + t.h + R);
      }
    }
    for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
      const a = bs[i], b = bs[j];
      if (a.in || b.in) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, min = R * 2;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
      const over = (min - d) / 2;
      a.x -= nx * over; a.y -= ny * over; b.x += nx * over; b.y += ny * over;
      const rv = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rv <= 0) continue;
      const imp = rv * 0.97;
      a.vx -= imp * nx; a.vy -= imp * ny; b.vx += imp * nx; b.vy += imp * ny;
      if (this.shotInfo && this.shotInfo.first === null && (a.n === 0 || b.n === 0)) this.shotInfo.first = a.n === 0 ? b.n : a.n;
      if (rv > 40) { audioManager.play(rv > 400 ? "hit" : "pop"); }
    }
  }
  _rail(b) { if (this.shotInfo) this.shotInfo.rail = true; if (Math.hypot(b.vx, b.vy) > 120) audioManager.play("tick"); }
  _pot(b, p) {
    b.in = true; b.vx = b.vy = 0; b.px = p.x; b.py = p.y;
    if (b.n === 0) this.shotInfo.cueIn = true; else { this.shotInfo.potted.push(b.n); this.potted.push(b.n); }
    this.particles.burst(p.x, p.y, { count: 14, colors: [ballColor(b.n), "#ffffff"], speed: 120, life: 0.5, size: 3, gravity: 0 });
    audioManager.play("score");
  }

  // ---- rules ---------------------------------------------------------------------------
  _groupOf(n) { return n < 8 ? "solids" : "stripes"; }
  _left(who) { const g = this.group[who]; return this.balls.filter(b => !b.in && b.n && b.n !== 8 && (!g || this._groupOf(b.n) === g)).length; }

  _judge() {
    const s = this.shotInfo; if (!s) return;
    const who = s.by, other = who === "you" ? "ai" : "you";
    const mine = this.group[who];
    // The 8.
    if (s.potted.includes(8)) {
      const cleared = mine && this.balls.filter(b => !b.in && b.n && b.n !== 8 && this._groupOf(b.n) === mine).length === 0;
      const win = cleared && !s.cueIn;
      return this._end(win ? who : other, win ? "sank the 8" : "potted the 8 too early");
    }
    let foul = s.cueIn || s.first === null || (mine && s.first !== null && (s.first === 8 ? this._left(who) > 0 : this._groupOf(s.first) !== mine));
    // Open table: the first potted ball sets the groups.
    if (!mine && !foul && s.potted.length) {
      const g = this._groupOf(s.potted[0]);
      this.group[who] = g; this.group[other] = g === "solids" ? "stripes" : "solids";
      this.msg = { text: `${who === "you" ? "You are" : "The house is"} on ${g}`, t: 2 };
    }
    const ownPotted = s.potted.some(n => this.group[who] && this._groupOf(n) === this.group[who]);
    if (who === "you") this.addScore(s.potted.filter(n => this.group.you && this._groupOf(n) === this.group.you).length * 100);
    if (s.cueIn) {
      const c = this.cue; c.in = false; c.vx = c.vy = 0;
      c.x = this.T.x + this.T.w * 0.25; c.y = this.T.y + this.T.h / 2;
      while (this.balls.some(b => b !== c && !b.in && Math.hypot(b.x - c.x, b.y - c.y) < this.R * 2.1)) c.y += this.R * 2.2;
    }
    if (foul) { this.turn = other; this.msg = { text: s.cueIn ? "Scratch — foul" : "Foul", t: 1.6 }; audioManager.play("error"); }
    else if (!ownPotted) { this.turn = other; }
    else { this.msg = { text: who === "you" ? "Nice — go again" : "The house goes again", t: 1.2 }; }
    if (this.turn === "ai" && who === "you" && !foul) this.msg = { text: "House to play", t: 1 };
    this.aiTimer = 0;
    this._hud();
  }

  _end(winner, how) {
    this.over = true;
    const won = winner === "you";
    if (won) this.addScore(1000 + Math.max(0, 7 - this._left("ai")) * 50);
    this.msg = { text: won ? `You ${how}!` : `The house wins — ${winner === "ai" && how === "sank the 8" ? "it sank the 8" : how}`, t: 3 };
    setTimeout(() => this.endGame({ result: won ? "win" : "loss", score: this.score, message: won ? `You ${how}.` : (how === "sank the 8" ? "The house cleared up and sank the 8." : `You ${how}.`) }), 1300);
  }

  // ---- AI ------------------------------------------------------------------------------
  _clear(ax, ay, bx, by, skip) {
    const R2 = this.R * 2;
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1;
    for (const b of this.balls) {
      if (b.in || skip.includes(b)) continue;
      const t = clamp(((b.x - ax) * dx + (b.y - ay) * dy) / (L * L), 0, 1);
      if (Math.hypot(ax + dx * t - b.x, ay + dy * t - b.y) < R2 * 0.98) return false;
    }
    return true;
  }
  _aiShot() {
    const c = this.cue, R = this.R, g = this.group.ai;
    let targets = this.balls.filter(b => !b.in && b.n && b.n !== 8 && (!g || this._groupOf(b.n) === g));
    if (!targets.length) targets = this.balls.filter(b => !b.in && b.n === 8);
    let best = null;
    for (const b of targets) for (const p of this.pockets) {
      const px = p.x - b.x, py = p.y - b.y, pl = Math.hypot(px, py);
      const gx = b.x - px / pl * R * 2, gy = b.y - py / pl * R * 2;      // ghost ball
      const cx = gx - c.x, cy = gy - c.y, cl = Math.hypot(cx, cy);
      const cut = Math.acos(clamp((cx * px + cy * py) / (cl * pl), -1, 1));
      if (cut > 1.25) continue;
      if (!this._clear(c.x, c.y, gx, gy, [c, b]) || !this._clear(b.x, b.y, p.x, p.y, [b])) continue;
      const score = cut * 2 + (cl + pl) / this.T.w;
      if (!best || score < best.score) best = { score, ang: Math.atan2(cy, cx), dist: cl + pl * 1.6 };
    }
    if (!best) {
      const b = targets.sort((a, b2) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b2.x - c.x, b2.y - c.y))[0];
      best = { ang: Math.atan2(b.y - c.y, b.x - c.x), dist: this.T.w * 0.7 };
    }
    const err = (Math.random() * 2 - 1) * this.ai.err;
    const power = clamp(best.dist / (this.T.w * 1.35) + 0.12, 0.2, 0.95) * this.ai.power;
    this.aiAim = { ang: best.ang + err, t: 0.5, power };
    setTimeout(() => { if (this.state === "playing" && this.turn === "ai" && !this.moving && !this.over) this._shoot(best.ang + err, power); this.aiAim = null; }, 520);
  }

  // ---- render --------------------------------------------------------------------------
  _table() {
    if (this._tableCache) return this._tableCache;
    const d = this.dpr, W = this.viewW, H = this.viewH, t = this.T, R = this.R;
    const c = document.createElement("canvas"); c.width = W * d; c.height = H * d;
    const g = c.getContext("2d"); g.scale(d, d);
    // Room: dark wood floor with a warm lamp pool.
    const bg = g.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, Math.max(W, H) * 0.75);
    bg.addColorStop(0, "#2a1d16"); bg.addColorStop(1, "#07060a");
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    // Shadow under the table.
    g.fillStyle = "rgba(0,0,0,.55)"; g.filter = "blur(18px)";
    g.fillRect(t.x - t.rail * 0.6, t.y - t.rail * 0.2, t.w + t.rail * 1.2, t.h + t.rail * 1.6);
    g.filter = "none";
    // Rails: walnut with a lacquer highlight.
    const rr = t.rail;
    const wood = g.createLinearGradient(0, t.y - rr, 0, t.y + t.h + rr);
    wood.addColorStop(0, "#6b3a1f"); wood.addColorStop(0.5, "#4a2413"); wood.addColorStop(1, "#2c140a");
    g.fillStyle = wood; roundRect(g, t.x - rr, t.y - rr, t.w + rr * 2, t.h + rr * 2, rr * 0.8); g.fill();
    g.strokeStyle = "rgba(255,210,160,.25)"; g.lineWidth = 2; roundRect(g, t.x - rr + 2, t.y - rr + 2, t.w + rr * 2 - 4, t.h + rr * 2 - 4, rr * 0.7); g.stroke();
    for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(0,0,0,${0.05 + Math.random() * 0.08})`; g.lineWidth = 1; const y = t.y - rr + Math.random() * (t.h + rr * 2); g.beginPath(); g.moveTo(t.x - rr, y); g.lineTo(t.x + t.w + rr, y + Math.random() * 4 - 2); g.stroke(); }
    // Diamonds.
    g.fillStyle = "#e8d7a8";
    for (let i = 1; i < 8; i++) { if (i === 4) continue; const x = t.x + t.w * i / 8; diamond(g, x, t.y - rr * 0.5, 3); diamond(g, x, t.y + t.h + rr * 0.5, 3); }
    for (let i = 1; i < 4; i++) { const y = t.y + t.h * i / 4; diamond(g, t.x - rr * 0.5, y, 3); diamond(g, t.x + t.w + rr * 0.5, y, 3); }
    // Cloth: deep teal with a lamp-lit centre and fine weave.
    const cloth = g.createRadialGradient(t.x + t.w / 2, t.y + t.h / 2, 10, t.x + t.w / 2, t.y + t.h / 2, t.w * 0.62);
    cloth.addColorStop(0, "#1c8a7a"); cloth.addColorStop(0.6, "#11665a"); cloth.addColorStop(1, "#08392f");
    g.fillStyle = cloth; g.fillRect(t.x, t.y, t.w, t.h);
    g.globalAlpha = 0.05; for (let i = 0; i < 2600; i++) { g.fillStyle = Math.random() < 0.5 ? "#fff" : "#000"; g.fillRect(t.x + Math.random() * t.w, t.y + Math.random() * t.h, 1, 1); } g.globalAlpha = 1;
    // Cushion lips.
    g.strokeStyle = "rgba(0,0,0,.35)"; g.lineWidth = 4; g.strokeRect(t.x + 2, t.y + 2, t.w - 4, t.h - 4);
    g.strokeStyle = "rgba(120,255,220,.12)"; g.lineWidth = 1; g.strokeRect(t.x + 5, t.y + 5, t.w - 10, t.h - 10);
    // Head string and spot.
    g.strokeStyle = "rgba(255,255,255,.12)"; g.beginPath(); g.moveTo(t.x + t.w * 0.25, t.y + 6); g.lineTo(t.x + t.w * 0.25, t.y + t.h - 6); g.stroke();
    g.fillStyle = "rgba(255,255,255,.25)"; g.beginPath(); g.arc(t.x + t.w * 0.72, t.y + t.h / 2, 2, 0, 7); g.fill();
    // Pockets: leather cups.
    for (const p of this.pockets) {
      const pg = g.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.r * 1.25);
      pg.addColorStop(0, "#000"); pg.addColorStop(0.7, "#050505"); pg.addColorStop(1, "#3a2a1a");
      g.fillStyle = pg; g.beginPath(); g.arc(p.x, p.y, p.r * 1.2, 0, 7); g.fill();
      g.strokeStyle = "#8a6a3a"; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, p.r * 1.2, 0, 7); g.stroke();
    }
    void R;
    this._tableCache = c;
    return c;
  }

  _ball(ctx, b, x, y, r) {
    const col = ballColor(b.n), stripe = b.n > 8;
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.beginPath(); ctx.ellipse(x + r * 0.25, y + r * 0.35, r * 0.95, r * 0.75, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip();
    ctx.fillStyle = stripe ? "#f4f1e8" : col; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    if (stripe) {
      // The band rolls with the ball.
      const off = Math.sin(b.spin) * r * 0.5;
      ctx.fillStyle = col; ctx.fillRect(x - r, y - r * 0.55 + off * 0.3, r * 2, r * 1.1);
    }
    if (b.n) {
      const ox = Math.cos(b.spin * 0.7) * r * 0.25, oy = Math.sin(b.spin) * r * 0.2;
      ctx.fillStyle = "#fbf8ef"; ctx.beginPath(); ctx.arc(x + ox, y + oy, r * 0.46, 0, 7); ctx.fill();
      ctx.fillStyle = "#111"; ctx.font = `800 ${Math.round(r * 0.62)}px system-ui, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(String(b.n), x + ox, y + oy + 0.5);
    }
    // Shading and the lamp's highlight.
    const sh = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.05);
    sh.addColorStop(0, "rgba(255,255,255,.55)"); sh.addColorStop(0.25, "rgba(255,255,255,.08)"); sh.addColorStop(0.75, "rgba(0,0,0,0)"); sh.addColorStop(1, "rgba(0,0,0,.45)");
    ctx.fillStyle = sh; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
  }

  onRender(ctx, dt) {
    if (!this.T) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this._table(), 0, 0);
    ctx.save(); ctx.scale(this.dpr, this.dpr);
    const R = this.R, c = this.cue;
    // Aim guide.
    const yourTurn = this.turn === "you" && !this.moving && this.state === "playing" && !this.over && !c.in;
    const aim = yourTurn ? this._aim() : this.aiAim ? { ang: this.aiAim.ang, power: this.aiAim.power } : null;
    if (aim && (yourTurn || this.aiAim)) this._guide(ctx, aim, yourTurn);
    for (const b of this.balls) if (!b.in) this._ball(ctx, b, b.x, b.y, R);
    // Cue stick.
    if (aim && !this.moving) this._cue(ctx, aim.ang, (this.drag ? aim.power : this.aiAim ? this.aiAim.power * 0.6 : 0.05));
    else if (this.cueAnim) this._cue(ctx, this.cueAnim.ang, -0.05);
    this.particles.render(ctx);
    // Lamp glow over everything.
    const t = this.T;
    const lamp = ctx.createRadialGradient(t.x + t.w / 2, t.y + t.h / 2, 0, t.x + t.w / 2, t.y + t.h / 2, t.w * 0.7);
    lamp.addColorStop(0, "rgba(255,230,170,.08)"); lamp.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = lamp; ctx.fillRect(0, 0, this.viewW, this.viewH);
    this._topBar(ctx);
    if (this.drag && yourTurn) {
      const p = aim.power, bx = t.x + t.w + t.rail * 0.2, bh = t.h * 0.8, by = t.y + t.h * 0.1;
      if (bx + 16 < this.viewW) {
        ctx.fillStyle = "rgba(0,0,0,.5)"; ctx.fillRect(bx + 4, by, 10, bh);
        const pg = ctx.createLinearGradient(0, by + bh, 0, by); pg.addColorStop(0, "#2ee6a6"); pg.addColorStop(0.6, "#ffd23f"); pg.addColorStop(1, "#ff4d5e");
        ctx.fillStyle = pg; ctx.fillRect(bx + 4, by + bh * (1 - p), 10, bh * p);
      }
    }
    if (this.msg) {
      const a = Math.min(1, this.msg.t * 2);
      ctx.globalAlpha = a; ctx.fillStyle = "rgba(0,0,0,.55)";
      ctx.font = "800 20px system-ui, sans-serif"; ctx.textAlign = "center";
      const w = ctx.measureText(this.msg.text).width + 34;
      roundRect(ctx, this.viewW / 2 - w / 2, t.y + t.h / 2 - 22, w, 40, 20); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.textBaseline = "middle"; ctx.fillText(this.msg.text, this.viewW / 2, t.y + t.h / 2 - 2);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    void dt;
  }

  _topBar(ctx) {
    const R = Math.min(this.R * 0.85, 12), y = this.T.y - this.T.rail - R - 8;
    if (y < R) return;
    const row = (who, x0, align) => {
      const g = this.group[who];
      const list = g ? Array.from({ length: 7 }, (_, i) => g === "solids" ? i + 1 : i + 9) : [];
      ctx.font = "800 13px system-ui, sans-serif"; ctx.textBaseline = "middle"; ctx.textAlign = align;
      ctx.fillStyle = this.turn === who ? "#ffd23f" : "rgba(255,255,255,.7)";
      const label = `${who === "you" ? "YOU" : "HOUSE"}${this.turn === who ? " ●" : ""}`;
      ctx.fillText(label, x0, y);
      const lw = ctx.measureText(label).width + 10;
      list.forEach((n, i) => {
        const x = align === "left" ? x0 + lw + i * (R * 2.2) + R : x0 - lw - i * (R * 2.2) - R;
        const gone = this.potted.includes(n);
        ctx.globalAlpha = gone ? 0.22 : 1;
        this._ball(ctx, { n, spin: 0 }, x, y, R);
        ctx.globalAlpha = 1;
      });
    };
    row("you", this.T.x, "left");
    row("ai", this.T.x + this.T.w, "right");
  }

  _cue(ctx, ang, pull) {
    const c = this.cue, R = this.R, L = this.T.w * 0.55;
    const back = R * 1.6 + Math.max(0, pull) * this.T.w * 0.12;
    const x0 = c.x - Math.cos(ang) * back, y0 = c.y - Math.sin(ang) * back;
    const x1 = x0 - Math.cos(ang) * L, y1 = y0 - Math.sin(ang) * L;
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.lineWidth = R * 0.8; ctx.beginPath(); ctx.moveTo(x0 + 6, y0 + 8); ctx.lineTo(x1 + 6, y1 + 8); ctx.stroke();
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, "#f2f0ea"); g.addColorStop(0.02, "#3a6ad8"); g.addColorStop(0.04, "#e8cfa0"); g.addColorStop(0.62, "#c79a5a"); g.addColorStop(0.66, "#1a1a1a"); g.addColorStop(0.7, "#7a2a1a"); g.addColorStop(1, "#2a0e08");
    ctx.strokeStyle = g; ctx.lineWidth = R * 0.55;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,.25)"; ctx.lineWidth = R * 0.12;
    ctx.beginPath(); ctx.moveTo(x0 - Math.sin(ang) * R * 0.12, y0 + Math.cos(ang) * R * 0.12); ctx.lineTo(x1 - Math.sin(ang) * R * 0.18, y1 + Math.cos(ang) * R * 0.18); ctx.stroke();
    ctx.restore();
  }

  /** Dotted line to the first ball hit, a ghost ball, and both balls' paths after contact. */
  _guide(ctx, aim, mine) {
    const c = this.cue, R = this.R, t = this.T;
    const dx = Math.cos(aim.ang), dy = Math.sin(aim.ang);
    let hit = null, ht = Infinity;
    for (const b of this.balls) {
      if (b.in || b === c) continue;
      const fx = b.x - c.x, fy = b.y - c.y, proj = fx * dx + fy * dy;
      if (proj <= 0) continue;
      const perp2 = fx * fx + fy * fy - proj * proj, rr = (2 * R) ** 2;
      if (perp2 > rr) continue;
      const tt = proj - Math.sqrt(rr - perp2);
      if (tt < ht) { ht = tt; hit = b; }
    }
    // Distance to the cushion if nothing is hit.
    const tx = dx > 0 ? (t.x + t.w - R - c.x) / dx : dx < 0 ? (t.x + R - c.x) / dx : Infinity;
    const ty = dy > 0 ? (t.y + t.h - R - c.y) / dy : dy < 0 ? (t.y + R - c.y) / dy : Infinity;
    const wall = Math.min(tx, ty);
    const len = Math.min(ht, wall);
    const gx = c.x + dx * len, gy = c.y + dy * len;
    ctx.save();
    ctx.setLineDash([5, 7]); ctx.lineWidth = 1.6;
    ctx.strokeStyle = mine ? "rgba(255,255,255,.7)" : "rgba(255,210,120,.5)";
    ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(gx, gy); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.beginPath(); ctx.arc(gx, gy, R, 0, 7); ctx.stroke();
    if (hit && mine) {
      const nx = (hit.x - gx) / (2 * R), ny = (hit.y - gy) / (2 * R);
      const ol = this.T.w * 0.14;
      ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(hit.x, hit.y); ctx.lineTo(hit.x + nx * ol, hit.y + ny * ol); ctx.stroke();
      // Cue ball goes off at right angles (stun shot).
      const dot = dx * nx + dy * ny, tx2 = dx - nx * dot, ty2 = dy - ny * dot, tl = Math.hypot(tx2, ty2) || 1;
      ctx.strokeStyle = "rgba(160,220,255,.45)"; ctx.setLineDash([3, 5]);
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + tx2 / tl * ol * 0.8 * (1 - dot), gy + ty2 / tl * ol * 0.8 * (1 - dot)); ctx.stroke();
      const mineBall = !this.group.you || (hit.n !== 8 && this._groupOf(hit.n) === this.group.you) || (hit.n === 8 && this._left("you") === 0);
      ctx.setLineDash([]); ctx.strokeStyle = mineBall ? "#2ee6a6" : "#ff5a6a"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(hit.x, hit.y, R + 3, 0, 7); ctx.stroke();
    }
    ctx.restore();
  }
}

function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function diamond(g, x, y, s) { g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s, y); g.lineTo(x, y + s); g.lineTo(x - s, y); g.closePath(); g.fill(); }

export default MidnightPoolGame;
