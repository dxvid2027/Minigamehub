// ==========================================================================
// Grapple Swing — swing across a neon skyline on a grappling rope.
//
// Hold to shoot the rope at the nearest anchor ahead of you; let go to
// fly. The rope is a real constraint, so you keep your momentum: release
// on the upswing to gain height, on the downswing to gain distance. Coins
// are worth points, drones are deadly, and the void below ends the run.
// ==========================================================================
import { GameBase } from "./gameBase.js";
import { audioManager } from "../systems/audioManager.js";
import { clamp } from "../core/utils.js";

const WH = 600;            // world height in units
const G = 980;
const RANGE = 330;

export class GrappleSwingGame extends GameBase {
  getDifficulties() { return ["Easy", "Normal", "Hard"]; }
  getInstructions() {
    return [
      "Swing as far as you can across the city.",
      "Hold (mouse, touch or Space) to fire the rope at the nearest anchor ahead. Release to let go.",
      "Let go on the upswing to fly high, on the downswing to fly far.",
      "Grab coins, avoid the red drones and don't fall into the void.",
    ];
  }
  getTouchLayout() { return "none"; }
  getTouchHint() { return "Hold anywhere to grapple, release to let go."; }
  getKeyboardHint() { return "Hold Space or the mouse to grapple, release to let go."; }
  getScene() { return "plain"; }

  onInit() {
    this.createCanvas();
    this.input.onPointer("down", () => { this.held = true; });
    this.input.onPointer("up", () => { this.held = false; });
  }
  onResize() { this._sky = null; }

  onStart(difficulty) {
    this.cfg = { Easy: { gap: 0.85, drones: 0.5, range: 1.15 }, Normal: { gap: 1, drones: 1, range: 1 }, Hard: { gap: 1.15, drones: 1.5, range: 0.9 } }[difficulty] || { gap: 1, drones: 1, range: 1 };
    this.p = { x: 120, y: 300, vx: 330, vy: -260 };
    this.rope = null; this.held = false; this.time = 0; this.coins = 0; this.dead = false;
    this.anchors = []; this.items = []; this.drones = [];
    this.genX = 260;
    while (this.genX < 3000) this._gen();
    this.camX = 0; this.trail = []; this.best = 0;
    this.layers = [0.15, 0.35, 0.6].map((f, li) => ({ f, b: this._buildings(li) }));
    this.setScore(0); this._hud();
  }

  _buildings(li) {
    const out = []; let x = 0;
    while (x < 6000) { const w = 50 + Math.random() * 90; out.push({ x, w, h: 120 + li * 60 + Math.random() * (160 + li * 50), seed: Math.random() }); x += w + 6 + Math.random() * 20; }
    return out;
  }

  _gen() {
    const d = this.genX / 1000;
    const gap = (150 + Math.random() * 120 + Math.min(80, d * 6)) * this.cfg.gap;
    this.genX += gap;
    const y = 70 + Math.random() * 190;
    this.anchors.push({ x: this.genX, y, pulse: Math.random() * 6 });
    if (Math.random() < 0.55) {
      const n = 3 + Math.floor(Math.random() * 3), cy = y + 140 + Math.random() * 120;
      for (let i = 0; i < n; i++) this.items.push({ x: this.genX - gap / 2 + (i - n / 2) * 28, y: cy + Math.sin(i * 0.9) * 22, got: false });
    }
    if (this.genX > 1500 && Math.random() < 0.22 * this.cfg.drones * Math.min(2, 0.5 + d * 0.08)) {
      this.drones.push({ x: this.genX - gap * (0.3 + Math.random() * 0.4), y: 220 + Math.random() * 250, a: Math.random() * 6, amp: 30 + Math.random() * 60 });
    }
  }

  _hud() { this.setHud({ Distance: `${Math.floor(this.best / 10)} m`, Coins: this.coins }); }

  onUpdate(dt) {
    if (!this.p) return;
    dt = Math.min(dt, 1 / 30);
    this.time += dt;
    this.particles.update(dt);
    if (this.dead) { this.deadT += dt; if (this.deadT > 1.1 && !this.ended) { this.ended = true; this.endGame({ result: "score", score: this.score, message: `You swung ${Math.floor(this.best / 10)} m and grabbed ${this.coins} coins.`, extraStats: [{ label: "Distance", value: `${Math.floor(this.best / 10)} m` }, { label: "Coins", value: this.coins }] }); } return; }
    const hold = this.held || this.input.isDown("Space") || this.input.virtual.a;
    const p = this.p;
    if (hold && !this.rope) this._attach();
    if (!hold && this.rope) { this.rope = null; audioManager.play("swoosh"); }
    const steps = 4, h = dt / steps;
    for (let i = 0; i < steps; i++) {
      p.vy += G * h;
      p.vx *= 1 - 0.02 * h;
      p.x += p.vx * h; p.y += p.vy * h;
      if (this.rope) {
        const a = this.rope.a, dx = p.x - a.x, dy = p.y - a.y, d = Math.hypot(dx, dy);
        // Reel in a little while attached, which feels great on long ropes.
        this.rope.len = Math.max(90, this.rope.len - 40 * h);
        if (d > this.rope.len) {
          const nx = dx / d, ny = dy / d;
          p.x = a.x + nx * this.rope.len; p.y = a.y + ny * this.rope.len;
          const vr = p.vx * nx + p.vy * ny;
          if (vr > 0) { p.vx -= vr * nx; p.vy -= vr * ny; }
        }
      }
    }
    if (p.y < 20) { p.y = 20; p.vy = Math.abs(p.vy) * 0.3; }
    // Coins and drones.
    for (const it of this.items) if (!it.got && Math.hypot(it.x - p.x, it.y - p.y) < 22) {
      it.got = true; this.coins++; this.addScore(25); audioManager.play("coin");
      const s = this._s(); this.particles.burst((it.x - this.camX) * s, it.y * s, { count: 8, colors: ["#ffd23f", "#fff"], speed: 90, life: 0.4, size: 2.5, gravity: 0 });
    }
    for (const dr of this.drones) {
      const dy = dr.y + Math.sin(this.time * 2 + dr.a) * dr.amp;
      if (Math.hypot(dr.x - p.x, dy - p.y) < 26) return this._die("drone");
    }
    if (p.y > WH + 40) return this._die("fall");
    if (p.x > this.best) { this.addScore(Math.floor(p.x / 10) - Math.floor(this.best / 10)); this.best = p.x; this._hud(); }
    // Camera leads the player.
    const viewWU = this.viewW / this._s();
    const want = p.x - viewWU * 0.33 + clamp(p.vx, -200, 600) * 0.15;
    this.camX += (want - this.camX) * Math.min(1, dt * 4);
    while (this.genX < this.camX + viewWU + 800) this._gen();
    this.anchors = this.anchors.filter(a => a.x > this.camX - 400);
    this.items = this.items.filter(a => a.x > this.camX - 400);
    this.drones = this.drones.filter(a => a.x > this.camX - 400);
    this.trail.push([p.x, p.y]); if (this.trail.length > 22) this.trail.shift();
  }

  _attach() {
    const p = this.p, R = RANGE * this.cfg.range;
    let best = null, bs = Infinity;
    for (const a of this.anchors) {
      const dx = a.x - p.x, dy = a.y - p.y, d = Math.hypot(dx, dy);
      if (d > R || a.y > p.y - 10 || dx < -60) continue;
      const score = d - dx * 0.6;
      if (score < bs) { bs = score; best = a; }
    }
    if (!best) return;
    this.rope = { a: best, len: Math.hypot(best.x - p.x, best.y - p.y) };
    audioManager.play("flap");
  }

  _die(why) {
    this.dead = true; this.deadT = 0; this.rope = null;
    audioManager.play(why === "drone" ? "explosion" : "lose"); this.shake();
    const s = this._s();
    this.particles.burst((this.p.x - this.camX) * s, Math.min(this.p.y, WH) * s, { count: 40, colors: ["#3ad6ff", "#ffffff", "#ff4fd8"], speed: 260, life: 0.9, size: 3.5, gravity: 200 });
  }

  _s() { return this.viewH / WH; }

  // ---- render -----------------------------------------------------------
  _skyCanvas() {
    if (this._sky) return this._sky;
    const W = this.viewW, H = this.viewH, d = this.dpr;
    const c = document.createElement("canvas"); c.width = W * d; c.height = H * d;
    const g = c.getContext("2d"); g.scale(d, d);
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, "#070818"); gr.addColorStop(0.55, "#22144a"); gr.addColorStop(0.85, "#6a1a6a"); gr.addColorStop(1, "#ff5a8a");
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.7})`; g.fillRect(Math.random() * W, Math.random() * H * 0.6, 1.2, 1.2); }
    // Moon with halo.
    const mx = W * 0.78, my = H * 0.2, mr = H * 0.07;
    const halo = g.createRadialGradient(mx, my, mr, mx, my, mr * 4); halo.addColorStop(0, "rgba(255,220,250,.25)"); halo.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = halo; g.fillRect(0, 0, W, H);
    g.fillStyle = "#fde8f4"; g.beginPath(); g.arc(mx, my, mr, 0, 7); g.fill();
    g.fillStyle = "rgba(200,160,200,.35)"; g.beginPath(); g.arc(mx - mr * 0.3, my - mr * 0.2, mr * 0.2, 0, 7); g.arc(mx + mr * 0.35, my + mr * 0.3, mr * 0.14, 0, 7); g.fill();
    this._sky = c; return c;
  }

  onRender(ctx) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (!this.p) { ctx.fillStyle = "#070818"; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height); return; }
    ctx.drawImage(this._skyCanvas(), 0, 0);
    ctx.save(); ctx.scale(this.dpr, this.dpr);
    const s = this._s(), W = this.viewW, H = this.viewH;
    // Parallax skyline.
    const cols = [["#1a1240", "#ffb0e0"], ["#120c30", "#7ad8ff"], ["#0a0820", "#ffd23f"]];
    this.layers.forEach((L, li) => {
      const off = (this.camX * L.f * s) % (6000 * s * 0.5);
      for (const b of L.b) for (const rep of [0, 6000 * s * 0.5]) {
        const x = b.x * s * 0.5 - off + rep;
        if (x > W || x + b.w * s < 0) continue;
        const top = H - b.h * s * (0.6 + li * 0.2);
        ctx.fillStyle = cols[li][0]; ctx.fillRect(x, top, b.w * s * 0.9, H - top);
        // Windows.
        ctx.fillStyle = cols[li][1];
        const ww = 3 * s + li, gap = 9 * s + li * 2;
        for (let wy = top + 8; wy < H - 8; wy += gap) for (let wx = x + 5; wx < x + b.w * s * 0.9 - 5; wx += gap) {
          const h = Math.sin(wx * 12.9 + wy * 78.2 + b.seed * 100) * 43758.5;
          if (h - Math.floor(h) < 0.28) { ctx.globalAlpha = 0.35 + li * 0.2; ctx.fillRect(wx, wy, ww, ww * 1.4); }
        }
        ctx.globalAlpha = 1;
        if (li === 2 && b.seed < 0.25) { ctx.fillStyle = "#ff4fd8"; ctx.fillRect(x + b.w * s * 0.4, top - 18 * s, 2, 18 * s); this.gfx.glow(ctx, x + b.w * s * 0.4, top - 18 * s, 10, "#ff4fd8", 0.8); }
      }
    });
    // Void glow at the bottom.
    const vg = ctx.createLinearGradient(0, H * 0.82, 0, H); vg.addColorStop(0, "rgba(255,60,140,0)"); vg.addColorStop(1, "rgba(255,60,140,.55)");
    ctx.fillStyle = vg; ctx.fillRect(0, H * 0.82, W, H * 0.18);
    ctx.save(); ctx.scale(s, s); ctx.translate(-this.camX, 0);
    const p = this.p;
    // Range hint around the player when nothing is attached.
    if (!this.rope && !this.dead) { ctx.strokeStyle = "rgba(122,216,255,.08)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, RANGE * this.cfg.range, -Math.PI * 0.95, -Math.PI * 0.05); ctx.stroke(); }
    // Anchors.
    for (const a of this.anchors) {
      const inRange = !this.rope && Math.hypot(a.x - p.x, a.y - p.y) < RANGE * this.cfg.range && a.y < p.y - 10 && a.x > p.x - 60;
      const pulse = 1 + Math.sin(this.time * 4 + a.pulse) * 0.12;
      this.gfx.glow(ctx, a.x, a.y, 34 * pulse, inRange ? "#7ad8ff" : "#7a6aff", inRange ? 1 : 0.5);
      ctx.strokeStyle = inRange ? "#bff0ff" : "#9a8aff"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(a.x, a.y, 11 * pulse, 0, 7); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(a.x, a.y, 4, 0, 7); ctx.fill();
    }
    // Coins.
    for (const it of this.items) if (!it.got) {
      const sq = Math.abs(Math.cos(this.time * 3 + it.x));
      this.gfx.glow(ctx, it.x, it.y, 18, "#ffd23f", 0.5);
      ctx.fillStyle = "#ffd23f"; ctx.beginPath(); ctx.ellipse(it.x, it.y, 8 * sq + 1, 8, 0, 0, 7); ctx.fill();
      ctx.fillStyle = "#fff6c0"; ctx.beginPath(); ctx.ellipse(it.x - 2 * sq, it.y - 2, 3 * sq, 3, 0, 0, 7); ctx.fill();
    }
    // Drones.
    for (const dr of this.drones) {
      const y = dr.y + Math.sin(this.time * 2 + dr.a) * dr.amp;
      this.gfx.glow(ctx, dr.x, y, 40, "#ff3a4a", 0.7);
      ctx.fillStyle = "#2a1a2a"; ctx.beginPath(); ctx.arc(dr.x, y, 16, 0, 7); ctx.fill();
      ctx.strokeStyle = "#ff3a4a"; ctx.lineWidth = 2.5; ctx.stroke();
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + this.time * 2; ctx.beginPath(); ctx.moveTo(dr.x + Math.cos(a) * 16, y + Math.sin(a) * 16); ctx.lineTo(dr.x + Math.cos(a) * 23, y + Math.sin(a) * 23); ctx.stroke(); }
      ctx.fillStyle = "#ff5a6a"; ctx.beginPath(); ctx.arc(dr.x, y, 5 + Math.sin(this.time * 10) * 1.5, 0, 7); ctx.fill();
    }
    // Rope.
    if (this.rope) {
      const a = this.rope.a;
      ctx.strokeStyle = "rgba(122,216,255,.35)"; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(p.x, p.y); ctx.stroke();
      ctx.strokeStyle = "#e8faff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    }
    // Player: trail then glowing core.
    if (!this.dead) {
      this.trail.forEach(([x, y], i) => { const t = i / this.trail.length; ctx.fillStyle = `rgba(122,216,255,${t * 0.35})`; ctx.beginPath(); ctx.arc(x, y, 3 + t * 9, 0, 7); ctx.fill(); });
      this.gfx.glow(ctx, p.x, p.y, 40, "#7ad8ff", 0.9);
      const gr = ctx.createRadialGradient(p.x - 4, p.y - 4, 1, p.x, p.y, 13);
      gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.5, "#bff0ff"); gr.addColorStop(1, "#3a9aff");
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(p.x, p.y, 13, 0, 7); ctx.fill();
      const ang = Math.atan2(p.vy, p.vx);
      ctx.fillStyle = "#0a1030"; ctx.beginPath(); ctx.arc(p.x + Math.cos(ang) * 5, p.y + Math.sin(ang) * 5, 3, 0, 7); ctx.fill();
    }
    ctx.restore();
    this.particles.render(ctx);
    if (this.time < 3 && !this.dead) {
      ctx.globalAlpha = Math.min(1, 3 - this.time); ctx.textAlign = "center"; ctx.font = "800 18px system-ui, sans-serif"; ctx.fillStyle = "#fff";
      ctx.shadowColor = "#000"; ctx.shadowBlur = 10; ctx.fillText("Hold to grapple · release to fly", W / 2, H * 0.88); ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
}

export default GrappleSwingGame;
