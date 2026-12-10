// ==========================================================================
// Bumper Brawl 3D — heavy chrome balls shove each other off a floating
// arena above a lava sea.
//
// Roll with the stick, dash into rivals to send them flying. Every round
// more bumpers join and the arena's edge crumbles inward. Power-ups give
// you weight (harder to push) or a turbo dash. Clear the arena to advance;
// you have three lives.
// ==========================================================================
import { Game3D, Geometry, Textures } from "./game3dBase.js";
import { audioManager } from "../systems/audioManager.js";
import { clamp } from "../core/utils.js";

const BOT_COLORS = ["#ff4d5e", "#ffd23f", "#2ee6a6", "#b04bff", "#ff8a2a", "#3a7bff"];
const BALL_R = 0.8;

export class BumperBrawl3DGame extends Game3D {
  getDifficulties() { return ["Easy", "Normal", "Hard"]; }
  getInstructions() {
    return [
      "Knock every rival bumper off the arena. Don't fall into the lava yourself.",
      "Move with the stick / WASD. Dash (Space or ⚡) to slam into someone — it recharges in a moment.",
      "Each round adds more rivals, and the arena edge crumbles as the round goes on.",
      "Gold orbs make you heavy for a while; blue orbs give you a turbo dash.",
    ];
  }
  getTouchLayout() { return "stick"; }
  getTouchButtons() { return ["a"]; }
  getTouchButtonLabels() { return { a: "⚡" }; }
  getTouchHint() { return "Stick to roll, ⚡ to dash."; }
  getKeyboardHint() { return "WASD / arrows to roll, Space to dash."; }

  onInit() {
    if (!this.setup3D({
      clearColor: "#1a0606", fogColor: "#2a0c08", fog: [26, 70],
      sky: "linear-gradient(#0a0408 0%, #2a0a10 55%, #6a1a08 100%)",
      lightDir: [0.3, 0.9, 0.35], lightColor: "#fff0e0", ambientSky: "#8a6a80", ambientGround: "#8a3010",
    })) return;
    this.hx = this.overlay2D();
    const e = this.engine;
    e.mesh("ball", () => Geometry.sphere(BALL_R, 30, 22));
    e.mesh("hex", () => Geometry.cylinder(1, 1, 6));
    e.mesh("plane", () => Geometry.plane(1, 1));
    e.mesh("orb", () => Geometry.sphere(0.4, 16, 12));
    e.mesh("ring", () => Geometry.torus(1, 0.05, 40, 6));
    e.mesh("spark", () => Geometry.box(0.15, 0.15, 0.15));
    e.texture("rock", () => Textures.rock(128, "#4a4a5a"));
    e.texture("lava", () => {
      const c = document.createElement("canvas"); c.width = c.height = 256;
      const g = c.getContext("2d");
      g.fillStyle = "#8a1a04"; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 160; i++) {
        const x = Math.random() * 256, y = Math.random() * 256, r = 6 + Math.random() * 28;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, "rgba(255,220,80,.9)"); gr.addColorStop(0.5, "rgba(255,110,20,.5)"); gr.addColorStop(1, "rgba(255,60,0,0)");
        g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      return c;
    });
    e.texture("chrome", () => {
      const c = document.createElement("canvas"); c.width = 256; c.height = 128;
      const g = c.getContext("2d");
      const gr = g.createLinearGradient(0, 0, 0, 128);
      gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.45, "#b8c0d0"); gr.addColorStop(0.5, "#5a6070"); gr.addColorStop(0.62, "#e8ecf4"); gr.addColorStop(1, "#8a90a0");
      g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
      g.fillStyle = "rgba(0,0,0,.55)"; g.fillRect(0, 58, 256, 12);
      for (let x = 0; x < 256; x += 32) { g.fillStyle = "rgba(255,255,255,.8)"; g.fillRect(x + 8, 60, 14, 8); }
      return c;
    });
    this.input.onKey("Space", () => { this.dashQueued = true; });
  }

  onStart(difficulty) {
    if (!this.canPlay) return;
    this.cfg = { Easy: { botAcc: 14, botDash: 0.6, react: 0.7 }, Normal: { botAcc: 17, botDash: 0.9, react: 0.45 }, Hard: { botAcc: 20, botDash: 1.2, react: 0.25 } }[difficulty] || { botAcc: 17, botDash: 0.9, react: 0.45 };
    this.round = 0; this.lives = 3; this.kos = 0; this.time = 0; this.ending = false;
    this.sparks = [];
    this.setScore(0);
    this._nextRound();
  }

  _nextRound() {
    this.round++;
    this.arenaR = 11; this.roundT = 0; this.orbs = []; this.orbT = 4;
    const me = this.me = this._ball(0, 0, "#e8ecf4", true);
    me.x = 0; me.z = 4;
    this.balls = [me];
    const n = Math.min(6, 1 + this.round);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.PI;
      const b = this._ball(Math.sin(a) * 6.5, Math.cos(a) * 6.5 - 1, BOT_COLORS[i % BOT_COLORS.length], false);
      b.mass = 1 + Math.min(0.6, this.round * 0.06) + (i === n - 1 && this.round % 3 === 0 ? 0.8 : 0);
      b.scale = b.mass > 1.6 ? 1.25 : 1;
      this.balls.push(b);
    }
    this.banner = { text: `Round ${this.round}`, sub: `${n} rival${n > 1 ? "s" : ""}`, t: 1.8 };
    this.freeze = 1.4;
    this._hud();
  }

  _ball(x, z, color, me) {
    return { x, z, y: 0, vx: 0, vz: 0, vy: 0, color, me, mass: 1, scale: 1, dashCd: 0, dashT: 0, heavy: 0, turbo: 0, out: false, roll: [0, 0], think: 0, ix: 0, iz: 0, lastHit: null, wobble: 0 };
  }

  _hud() { this.setHud({ Round: this.round, Lives: "●".repeat(Math.max(0, this.lives)) || "—", KOs: this.kos }); }

  onUpdate(dt) {
    if (!this.canPlay || !this.balls) return;
    dt = Math.min(dt, 1 / 30);
    this.time += dt;
    if (this.banner) { this.banner.t -= dt; if (this.banner.t <= 0) this.banner = null; }
    for (const s of this.sparks) { s.t -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.vy -= 14 * dt; }
    this.sparks = this.sparks.filter(s => s.t > 0);
    if (this.freeze > 0) { this.freeze -= dt; return; }
    this.roundT += dt;
    // The edge crumbles after a grace period.
    if (this.roundT > 8) this.arenaR = Math.max(5.2, this.arenaR - dt * 0.18);
    // Power-up orbs.
    this.orbT -= dt;
    if (this.orbT <= 0 && this.orbs.length < 2) {
      this.orbT = 7 + Math.random() * 5;
      const a = Math.random() * 7, r = Math.random() * (this.arenaR - 3);
      this.orbs.push({ x: Math.sin(a) * r, z: Math.cos(a) * r, kind: Math.random() < 0.5 ? "heavy" : "turbo", t: 0 });
    }
    // Player input.
    const me = this.me, ax = this.input.axes();
    if (!me.out) {
      me.ix = ax.x; me.iz = ax.y;
      const l = Math.hypot(me.ix, me.iz); if (l > 1) { me.ix /= l; me.iz /= l; }
      if (this.dashQueued || this.input.consumeTap("a") || this.input.virtual.a) this._dash(me);
    }
    this.dashQueued = false;
    for (const b of this.balls) if (!b.me && !b.out) this._ai(b, dt);
    // Integrate.
    for (const b of this.balls) {
      b.dashCd = Math.max(0, b.dashCd - dt); b.dashT = Math.max(0, b.dashT - dt);
      b.heavy = Math.max(0, b.heavy - dt); b.turbo = Math.max(0, b.turbo - dt);
      if (b.out) { b.vy -= 22 * dt; b.y += b.vy * dt; b.x += b.vx * dt; b.z += b.vz * dt; continue; }
      const acc = b.me ? 19 : this.cfg.botAcc;
      b.vx += b.ix * acc * dt; b.vz += b.iz * acc * dt;
      const damp = Math.pow(b.dashT > 0 ? 0.6 : 0.28, dt);
      b.vx *= damp; b.vz *= damp;
      b.x += b.vx * dt; b.z += b.vz * dt;
      b.roll[0] += b.vz * dt / BALL_R; b.roll[1] -= b.vx * dt / BALL_R;
      if (Math.hypot(b.x, b.z) > this.arenaR + 0.15) this._fall(b);
    }
    // Collisions.
    const bs = this.balls;
    for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
      const a = bs[i], b = bs[j]; if (a.out || b.out) continue;
      const ra = BALL_R * a.scale, rb = BALL_R * b.scale;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
      if (d >= ra + rb || d === 0) continue;
      const nx = dx / d, nz = dz / d, ma = a.mass * (a.heavy ? 3 : 1), mb = b.mass * (b.heavy ? 3 : 1);
      const over = ra + rb - d;
      a.x -= nx * over * mb / (ma + mb); a.z -= nz * over * mb / (ma + mb); b.x += nx * over * ma / (ma + mb); b.z += nz * over * ma / (ma + mb);
      const rv = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
      if (rv <= 0) continue;
      const bounce = 1.55 + (a.dashT > 0 || b.dashT > 0 ? 0.5 : 0);
      const jimp = bounce * rv / (1 / ma + 1 / mb);
      a.vx -= jimp / ma * nx; a.vz -= jimp / ma * nz; b.vx += jimp / mb * nx; b.vz += jimp / mb * nz;
      a.lastHit = b; b.lastHit = a; a.wobble = b.wobble = 0.3;
      if (rv > 3) {
        audioManager.play(rv > 9 ? "explosion" : "hit");
        if (rv > 9 && (a.me || b.me)) this.shake();
        const cx = (a.x + b.x) / 2, cz = (a.z + b.z) / 2;
        for (let k = 0; k < Math.min(18, rv * 1.5); k++) this.sparks.push({ x: cx, y: 0.8, z: cz, vx: (Math.random() - 0.5) * 9, vy: Math.random() * 7, vz: (Math.random() - 0.5) * 9, t: 0.5 + Math.random() * 0.3, c: Math.random() < 0.5 ? "#ffd23f" : "#ffffff" });
      }
    }
    // Orbs.
    for (const o of this.orbs) {
      o.t += dt;
      for (const b of this.balls) if (!b.out && !o.taken && Math.hypot(b.x - o.x, b.z - o.z) < BALL_R * b.scale + 0.4) {
        o.taken = true; b[o.kind] = 8; if (b.me) { audioManager.play("coin"); this.banner = { text: o.kind === "heavy" ? "HEAVY!" : "TURBO!", t: 1 }; }
      }
    }
    this.orbs = this.orbs.filter(o => !o.taken && Math.hypot(o.x, o.z) < this.arenaR - 0.5);
    // Round state.
    if (me.out && me.y < -8 && !this.ending) {
      this.lives--; this._hud();
      if (this.lives <= 0) {
        this.ending = true;
        return this.endGame({ result: "score", score: this.score, message: `You reached round ${this.round} with ${this.kos} knockouts.`, extraStats: [{ label: "Round", value: this.round }, { label: "Knockouts", value: this.kos }] });
      }
      // Retry the same round.
      this.round--; this._nextRound();
      this.banner = { text: "Splash!", sub: `${this.lives} li${this.lives === 1 ? "fe" : "ves"} left`, t: 1.8 };
      return;
    }
    if (!me.out && this.balls.every(b => b.me || b.out) && this.balls.every(b => b.me || b.y < -4)) {
      this.addScore(250 * this.round + Math.round(this.arenaR * 20));
      audioManager.play("levelup");
      this._nextRound();
    }
  }

  _dash(b) {
    if (b.dashCd > 0) return;
    let dx = b.ix, dz = b.iz;
    if (Math.hypot(dx, dz) < 0.2) { dx = b.vx; dz = b.vz; }
    const l = Math.hypot(dx, dz); if (l < 0.01) return;
    const power = b.turbo ? 22 : 15;
    b.vx += dx / l * power; b.vz += dz / l * power;
    b.dashT = 0.35; b.dashCd = b.me ? (b.turbo ? 0.6 : 1.3) : 1.8;
    if (b.me) audioManager.play("swoosh");
  }

  _ai(b, dt) {
    b.think -= dt;
    const R = this.arenaR, dist = Math.hypot(b.x, b.z);
    if (b.think <= 0) {
      b.think = this.cfg.react * (0.6 + Math.random() * 0.8);
      // Pick a victim: usually the player, sometimes whoever is nearest the edge.
      const others = this.balls.filter(o => o !== b && !o.out);
      let target = others.find(o => o.me) || others[0];
      if (Math.random() < 0.35) target = others.sort((p, q) => Math.hypot(q.x, q.z) - Math.hypot(p.x, p.z))[0];
      b.target = target;
    }
    const t = b.target;
    let ix = 0, iz = 0;
    if (t && !t.out) {
      // Approach from the centre side so the hit pushes the target outward.
      const tl = Math.hypot(t.x, t.z) || 1;
      const sx = t.x - t.x / tl * 1.6, sz = t.z - t.z / tl * 1.6;
      const toT = Math.hypot(t.x - b.x, t.z - b.z);
      const goal = toT < 3 ? [t.x, t.z] : [sx, sz];
      ix = goal[0] - b.x; iz = goal[1] - b.z;
      if (toT < 3.2 && Math.random() < this.cfg.botDash * dt * 2.2) { b.ix = (t.x - b.x) / toT; b.iz = (t.z - b.z) / toT; this._dash(b); }
    }
    // Edge fear.
    if (dist > R - 2.4) { const k = (dist - (R - 2.4)) * 1.8; ix -= b.x / dist * k * 3; iz -= b.z / dist * k * 3; }
    const l = Math.hypot(ix, iz) || 1;
    b.ix = ix / l; b.iz = iz / l;
  }

  _fall(b) {
    b.out = true; b.vy = 2;
    audioManager.play(b.me ? "lose" : "pop");
    if (!b.me) {
      this.kos++;
      const byMe = b.lastHit?.me;
      this.addScore(byMe ? 150 : 60);
      this.banner = { text: byMe ? "Knockout!" : "Off the edge!", t: 0.9 };
      this._hud();
    }
  }

  // ---- render ------------------------------------------------------------
  onRender() {
    if (!this.canPlay || !this.balls) return;
    const e = this.engine, me = this.me;
    const fx = me.out ? 0 : me.x * 0.35, fz = me.out ? 0 : me.z * 0.35;
    e.camera.fov = 52;
    e.camera.pos = [fx, 17, fz + 15.5];
    e.camera.target = [fx, 0, fz + 0.5];
    e.beginFrame();
    // Lava sea, flowing.
    const flow = this.time * 0.02;
    e.draw("plane", { pos: [0, -6, 0], scale: [160, 1, 160], texture: "lava", uvScale: [12 + Math.sin(flow) * 0.2, 12], color: "#ffffff", emissive: 0.95 });
    e.draw("plane", { pos: [0.3, -5.9, 0.3], scale: [160, 1, 160], texture: "lava", uvScale: [7, 7], color: "#ffb060", emissive: 1, alpha: 0.35 + Math.sin(this.time) * 0.08 });
    // Arena: a hex-tiled disc whose outer ring crumbles.
    const R = this.arenaR, hs = 1.0;
    for (let q = -12; q <= 12; q++) for (let r = -12; r <= 12; r++) {
      const x = hs * 1.5 * q, z = hs * Math.sqrt(3) * (r + q / 2);
      const d = Math.hypot(x, z);
      if (d > 11.6) continue;
      const gone = d > R + 0.6;
      const edge = d > R - 0.9;
      const drop = gone ? Math.min(8, (d - R - 0.6) * 6 + 1) : 0;
      if (drop > 7.5) continue;
      const shake = edge && !gone ? Math.sin(this.time * 30 + q * 7 + r) * 0.03 : 0;
      const col = gone ? "#3a2020" : edge ? "#8a5a4a" : ((q + r) % 3 === 0 ? "#6a7088" : (q - r) % 3 === 0 ? "#5a6078" : "#646a82");
      e.draw("hex", { pos: [x + shake, -0.5 - drop, z], scale: [hs * 0.97, 1, hs * 0.97], texture: "rock", color: col, emissive: edge && !gone ? 0.12 + Math.sin(this.time * 6) * 0.06 : 0 });
    }
    // Glowing boundary ring.
    e.draw("ring", { pos: [0, 0.02, 0], rot: [0, 0, 0], scale: [R, 1, R], color: "#ff6a2a", emissive: 1 });
    // Orbs.
    for (const o of this.orbs) {
      const y = 0.9 + Math.sin(o.t * 3) * 0.2;
      e.draw("orb", { pos: [o.x, y, o.z], color: o.kind === "heavy" ? "#ffd23f" : "#3ad6ff", emissive: 0.85 });
      e.draw("ring", { pos: [o.x, y, o.z], rot: [o.t * 2, o.t, 0], scale: [0.6, 0.6, 0.6], color: "#ffffff", emissive: 1 });
      e.shadow(o.x, o.z, 0.4);
    }
    // Balls.
    for (const b of this.balls) {
      if (b.y < -7) continue;
      const s = b.scale, w = b.wobble > 0 ? 1 + Math.sin(this.time * 40) * b.wobble * 0.08 : 1;
      b.wobble = Math.max(0, b.wobble - 0.016);
      if (!b.out) e.shadow(b.x, b.z, BALL_R * s * 1.1, { alpha: 0.5 });
      const tint = b.heavy ? "#ffd23f" : b.color;
      e.draw("ball", { pos: [b.x, BALL_R * s + b.y, b.z], rot: [b.roll[0], 0, b.roll[1]], scale: [s * w, s / w, s * w], texture: "chrome", color: tint, emissive: b.dashT > 0 ? 0.35 : 0.05 });
      if (b.me && !b.out) e.draw("ring", { pos: [b.x, 0.04, b.z], scale: [BALL_R * 1.35, 1, BALL_R * 1.35], color: "#ffffff", emissive: 1, alpha: 0.85 });
      if (b.turbo && !b.out) e.draw("ring", { pos: [b.x, BALL_R * s, b.z], rot: [Math.PI / 2, this.time * 4, 0], scale: [s * 1.1, s * 1.1, s * 1.1], color: "#3ad6ff", emissive: 1 });
    }
    for (const sp of this.sparks) e.draw("spark", { pos: [sp.x, sp.y, sp.z], color: sp.c, emissive: 1, alpha: Math.min(1, sp.t * 2) });
    this._overlay();
  }

  _overlay() {
    const g = this.hx, W = this.viewW, H = this.viewH; if (!g) return;
    g.clearRect(0, 0, W, H);
    // Dash meter around the bottom-left.
    const me = this.me, f = 1 - me.dashCd / (me.turbo ? 0.6 : 1.3);
    g.save(); g.translate(46, H - 46);
    g.fillStyle = "rgba(0,0,0,.45)"; g.beginPath(); g.arc(0, 0, 28, 0, 7); g.fill();
    g.strokeStyle = f >= 1 ? "#3ad6ff" : "rgba(255,255,255,.5)"; g.lineWidth = 5;
    g.beginPath(); g.arc(0, 0, 28, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(f, 0, 1)); g.stroke();
    g.fillStyle = "#fff"; g.font = "800 20px system-ui"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("⚡", 0, 1);
    g.restore();
    // Rivals left.
    const left = this.balls.filter(b => !b.me && !b.out);
    left.forEach((b, i) => { g.fillStyle = b.color; g.beginPath(); g.arc(W - 22 - i * 22, 24, 8, 0, 7); g.fill(); g.strokeStyle = "rgba(255,255,255,.6)"; g.lineWidth = 1.5; g.stroke(); });
    if (this.banner) {
      const a = Math.min(1, this.banner.t * 2.5);
      g.globalAlpha = a; g.textAlign = "center"; g.textBaseline = "middle";
      g.shadowColor = "#ff6a2a"; g.shadowBlur = 26;
      g.fillStyle = "#fff"; g.font = "900 46px system-ui, sans-serif"; g.fillText(this.banner.text, W / 2, H * 0.36);
      g.shadowBlur = 0;
      if (this.banner.sub) { g.font = "700 18px system-ui, sans-serif"; g.fillStyle = "rgba(255,255,255,.85)"; g.fillText(this.banner.sub, W / 2, H * 0.36 + 40); }
      g.globalAlpha = 1;
    }
  }
}

export default BumperBrawl3DGame;
