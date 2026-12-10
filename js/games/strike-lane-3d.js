// ==========================================================================
// Strike Lane 3D — ten frames of bowling on a polished neon lane.
//
// Three taps per throw: lock the starting spot, lock the aim, lock the
// power. While the ball rolls, hold left or right to put hook on it — the
// spin bites once the ball leaves the oil on the front half of the lane.
// Pins are simulated individually, so they scatter, ricochet and take
// each other down. Real ten-pin scoring with strikes, spares and a
// three-ball tenth frame.
// ==========================================================================
import { Game3D, Geometry, Textures } from "./game3dBase.js";
import { audioManager } from "../systems/audioManager.js";
import { clamp } from "../core/utils.js";

const LANE_W = 1.066, HALF = LANE_W / 2, GUTTER = 0.24, LEN = 18.3;
const BALL_R = 0.109, PIN_R = 0.062, HEAD_Z = 16.2, SP = 0.3048;
const BALL_M = 7, PIN_M = 1.5;

export class StrikeLane3DGame extends Game3D {
  getDifficulties() { return ["Easy", "Normal", "Hard"]; }
  getInstructions() {
    return [
      "Ten frames of ten-pin bowling. Knock down as many pins as you can.",
      "Tap three times per throw: lock where you stand, lock the aim, then lock the power.",
      "While the ball rolls, hold left or right (or the left/right half of the screen) to hook it.",
      "Strike = all ten with the first ball (10 + next two balls). Spare = all ten with two (10 + next ball).",
    ];
  }
  getTouchLayout() { return "none"; }
  getTouchHint() { return "Tap to lock spot, aim and power. While rolling, hold the left or right side to hook."; }
  getKeyboardHint() { return "Space or click locks spot, aim and power. While rolling, hold ← or → to hook."; }

  onInit() {
    if (!this.setup3D({
      clearColor: "#06060e", fogColor: "#0a0812", fog: [16, 40],
      sky: "linear-gradient(#05040b 0%, #120a22 60%, #1a0d2a 100%)",
      lightDir: [0.2, 0.95, 0.25], lightColor: "#fff1dc", ambientSky: "#6a5a8a", ambientGround: "#2a2030",
    })) return;
    this.hx = this.overlay2D();
    const e = this.engine;
    e.mesh("plane", () => Geometry.plane(1, 1));
    e.mesh("box", () => Geometry.box(1, 1, 1));
    e.mesh("ball", () => Geometry.sphere(BALL_R, 28, 20));
    e.mesh("sph", () => Geometry.sphere(1, 18, 14));
    e.mesh("cyl", () => Geometry.cylinder(1, 1, 16));
    e.mesh("cone", () => Geometry.cone(1, 1, 3));
    e.texture("wood", () => {
      const c = document.createElement("canvas"); c.width = 256; c.height = 512;
      const g = c.getContext("2d");
      const boards = 39, bw = 256 / boards;
      for (let i = 0; i < boards; i++) {
        const l = 62 + Math.random() * 10;
        g.fillStyle = `hsl(${30 + Math.random() * 6}, 55%, ${l}%)`; g.fillRect(i * bw, 0, bw + 1, 512);
        for (let k = 0; k < 6; k++) { g.fillStyle = `rgba(120,70,30,${0.05 + Math.random() * 0.08})`; g.fillRect(i * bw + Math.random() * bw, Math.random() * 512, 1, 30 + Math.random() * 120); }
        g.fillStyle = "rgba(60,30,10,.25)"; g.fillRect(i * bw, 0, 0.6, 512);
      }
      return c;
    });
    e.texture("ballTex", () => {
      const c = document.createElement("canvas"); c.width = 256; c.height = 128;
      const g = c.getContext("2d");
      const gr = g.createLinearGradient(0, 0, 256, 128); gr.addColorStop(0, "#2a0a6a"); gr.addColorStop(0.5, "#7a1ad8"); gr.addColorStop(1, "#1a0640");
      g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
      for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(${150 + Math.random() * 100},${80 + Math.random() * 80},255,.35)`; g.lineWidth = 2 + Math.random() * 4; g.beginPath(); g.moveTo(Math.random() * 256, Math.random() * 128); g.bezierCurveTo(Math.random() * 256, Math.random() * 128, Math.random() * 256, Math.random() * 128, Math.random() * 256, Math.random() * 128); g.stroke(); }
      g.fillStyle = "#08020f"; [[60, 50], [78, 42], [74, 66]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); });
      return c;
    });
    this.input.onKey("Space", () => this._tap());
    this.input.onKey("Enter", () => this._tap());
    this.input.onPointer("down", (p) => { this.press = p.x < this.viewW / 2 ? -1 : 1; if (this.phase !== "roll") this._tap(); });
    this.input.onPointer("up", () => { this.press = 0; });
  }

  onStart(difficulty) {
    if (!this.canPlay) return;
    this.cfg = { Easy: { sweep: 0.8, meter: 0.8, hook: 1.25 }, Normal: { sweep: 1.15, meter: 1.1, hook: 1 }, Hard: { sweep: 1.6, meter: 1.5, hook: 0.85 } }[difficulty] || { sweep: 1.15, meter: 1.1, hook: 1 };
    this.rolls = []; this.frame = 0; this.ballInFrame = 0; this.time = 0;
    this._rackAll();
    this._newBall();
    this.setScore(0); this._hud();
  }

  _rackAll() {
    this.pins = [];
    const rows = [[0], [-0.5, 0.5], [-1, 0, 1], [-1.5, -0.5, 0.5, 1.5]];
    rows.forEach((r, ri) => r.forEach(k => this.pins.push({ x0: k * SP, z0: HEAD_Z + ri * SP * 0.866, x: k * SP, z: HEAD_Z + ri * SP * 0.866, vx: 0, vz: 0, down: false, tilt: 0, yaw: 0, gone: false, standing: true })));
  }
  _resetStanding() {
    for (const p of this.pins) {
      if (p.down) p.gone = true;
      else { p.x = p.x0; p.z = p.z0; p.vx = p.vz = 0; p.tilt = 0; }
    }
  }

  _newBall() {
    this.phase = "place"; this.t = 0;
    this.ball = { x: 0, z: 0.3, vx: 0, vz: 0, rot: 0, gutter: false, spin: 0 };
    this.place = 0; this.aim = 0; this.power = 0; this.settle = 0; this.msg = null;
  }

  _tap() {
    if (this.state !== "playing") return;
    if (this.phase === "place") { this.phase = "aim"; this.t = 0; audioManager.play("select"); }
    else if (this.phase === "aim") { this.phase = "power"; this.t = 0; audioManager.play("select"); }
    else if (this.phase === "power") {
      this.phase = "roll"; audioManager.play("swoosh");
      const v = 6 + this.power * 4.5;
      this.ball.vx = Math.sin(this.aim) * v; this.ball.vz = Math.cos(this.aim) * v;
      this.rollSound = 0;
    }
  }

  onUpdate(dt) {
    if (!this.canPlay) return;
    dt = Math.min(dt, 1 / 30);
    this.time += dt; this.t += dt;
    const b = this.ball, cfg = this.cfg;
    if (this.msg) { this.msg.t -= dt; if (this.msg.t <= 0) this.msg = null; }
    const ax = this.input.axes().x;
    if (this.phase === "place") {
      b.x = Math.sin(this.t * cfg.sweep * 1.6) * (HALF - BALL_R - 0.02);
      if (ax) this.t += ax * dt * 0.8;
    } else if (this.phase === "aim") {
      this.aim = Math.sin(this.t * cfg.sweep * 2.2) * 0.07;
    } else if (this.phase === "power") {
      this.power = 0.5 - Math.cos(this.t * cfg.meter * 3.2) * 0.5;
    } else if (this.phase === "roll" || this.phase === "settle") {
      const steps = 6, h = dt / steps;
      for (let s = 0; s < steps; s++) this._step(h, ax || this.press || 0);
      if (this.phase === "roll" && (b.z > LEN + 0.6 || (Math.hypot(b.vx, b.vz) < 0.05))) { this.phase = "settle"; this.settle = 0; }
      if (this.phase === "settle") {
        this.settle += dt;
        const moving = this.pins.some(p => !p.gone && Math.hypot(p.vx, p.vz) > 0.05);
        if (this.settle > 2.6 || (this.settle > 1.2 && !moving)) this._finishBall();
      }
    }
    for (const p of this.pins) if (p.down && p.tilt < Math.PI / 2) p.tilt = Math.min(Math.PI / 2, p.tilt + dt * (3 + p.tilt * 4));
  }

  _step(h, spinIn) {
    const b = this.ball;
    if (this.phase === "roll" && !b.gutter && b.z < 12) b.spin = clamp(b.spin + spinIn * h * 1.6, -1, 1);
    if (!b.gutter && b.z < LEN + 0.6) {
      // The front ~10 m are oiled: spin only bites on the dry back end.
      const dry = b.z > 9.5 ? 1 : b.z > 7 ? (b.z - 7) / 2.5 : 0.1;
      b.vx += b.spin * 1.25 * this.cfg.hook * dry * h;
    }
    b.x += b.vx * h; b.z += b.vz * h;
    b.vz *= Math.pow(0.9985, h * 60); b.vx *= Math.pow(0.999, h * 60);
    b.rot += b.vz * h / BALL_R;
    if (!b.gutter && Math.abs(b.x) > HALF - 0.02) { b.gutter = true; b.vx = 0; b.x = Math.sign(b.x) * (HALF + GUTTER / 2); audioManager.play("error"); this.msg = { text: "Gutter!", t: 1.2 }; }
    if (b.z > LEN + 1.2) { b.vz = 0; b.vx = 0; }
    // Ball vs pins.
    if (!b.gutter) for (const p of this.pins) if (!p.gone) this._collide(b, BALL_R, BALL_M, p, PIN_R, PIN_M, true);
    // Pin vs pin.
    const ps = this.pins;
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) if (!ps[i].gone && !ps[j].gone) this._collide(ps[i], PIN_R, PIN_M, ps[j], PIN_R, PIN_M, false);
    for (const p of ps) {
      if (p.gone) continue;
      p.x += p.vx * h; p.z += p.vz * h;
      p.vx *= Math.pow(0.9, h * 60); p.vz *= Math.pow(0.9, h * 60);
      if (Math.abs(p.x) > HALF + 0.05 || p.z > LEN + 0.8) { p.down = true; if (Math.abs(p.x) > HALF + GUTTER) p.vx = 0; }
      if (p.z > LEN + 1.4) { p.vz = 0; p.z = LEN + 1.4; }
      p.x = clamp(p.x, -HALF - GUTTER, HALF + GUTTER);
    }
  }

  _collide(a, ra, ma, b, rb, mb, isBall) {
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), min = ra + rb;
    if (d >= min || d === 0) return;
    const nx = dx / d, nz = dz / d, over = min - d;
    const tot = ma + mb;
    a.x -= nx * over * mb / tot; a.z -= nz * over * mb / tot; b.x += nx * over * ma / tot; b.z += nz * over * ma / tot;
    const rv = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
    if (rv <= 0) return;
    const j = (1 + 0.7) * rv / (1 / ma + 1 / mb);
    a.vx -= j / ma * nx; a.vz -= j / ma * nz; b.vx += j / mb * nx; b.vz += j / mb * nz;
    const knock = (p) => { if (!p.down && rv > 0.35) { p.down = true; p.yaw = Math.atan2(p.vx, p.vz); } };
    if (isBall) { knock(b); a.spin *= 0.85; } else { knock(a); knock(b); }
    if (rv > 0.4) audioManager.play(isBall ? "hit" : "pop");
  }

  _finishBall() {
    const standingBefore = this.pins.filter(p => !p.gone).length;
    const nowDown = this.pins.filter(p => !p.gone && p.down).length;
    this.rolls.push(nowDown);
    const tenth = this.frame === 9;
    let frameDone = false, rerack = false;
    if (!tenth) {
      if (this.ballInFrame === 0 && nowDown === 10) { this.msg = { text: "STRIKE!", t: 1.8, big: true }; audioManager.play("win"); frameDone = true; }
      else if (this.ballInFrame === 1) { frameDone = true; if (nowDown === standingBefore) { this.msg = { text: "SPARE!", t: 1.6, big: true }; audioManager.play("levelup"); } else this.msg = { text: `${nowDown} pin${nowDown === 1 ? "" : "s"}`, t: 1.2 }; }
      else this.msg = { text: nowDown ? `${nowDown} pin${nowDown === 1 ? "" : "s"}` : "Miss", t: 1.2 };
    } else {
      const r = this.rolls.slice(this._frameStart(9));
      if (nowDown === standingBefore) { rerack = true; this.msg = { text: standingBefore === 10 ? "STRIKE!" : "SPARE!", t: 1.6, big: true }; audioManager.play("win"); }
      else this.msg = { text: `${nowDown} pin${nowDown === 1 ? "" : "s"}`, t: 1.2 };
      const n = r.length;
      if (n === 3 || (n === 2 && r[0] + r[1] < 10)) frameDone = true;
    }
    this.setScore(this._total()); this._hud();
    if (frameDone) {
      if (tenth) {
        return setTimeout(() => this.state === "playing" && this.endGame({ result: "score", score: this._total(), message: `Final score: ${this._total()}. ${this._count(10)} strike(s), ${this._spares()} spare(s).`, extraStats: [{ label: "Strikes", value: this._count(10) }, { label: "Spares", value: this._spares() }] }), 1400);
      }
      this.frame++; this.ballInFrame = 0; this._rackAll();
    } else {
      this.ballInFrame++;
      if (rerack) this._rackAll(); else this._resetStanding();
    }
    this._newBall();
  }
  _isSpare10(r) { return r.length === 2 && r[0] < 10 && r[0] + r[1] === 10; }
  _count(v) { return this._frames().filter(f => f.rolls[0] === v).length; }
  _spares() { return this._frames().filter(f => f.rolls[0] < 10 && f.rolls[0] + (f.rolls[1] ?? 0) === 10).length; }
  _frameStart(fi) { return this._frames()[fi]?.start ?? this.rolls.length; }

  /** Splits rolls into frames and scores them. */
  _frames() {
    const r = this.rolls, out = []; let i = 0;
    for (let f = 0; f < 10 && i < r.length; f++) {
      const start = i;
      if (f === 9) { out.push({ start, rolls: r.slice(i, i + 3) }); break; }
      if (r[i] === 10) { out.push({ start, rolls: [10] }); i++; }
      else { out.push({ start, rolls: r.slice(i, i + 2) }); i += 2; }
    }
    let total = 0;
    for (const f of out) {
      const s = f.start, a = r[s], b2 = r[s + 1], c = r[s + 2];
      let v = null;
      if (out.indexOf(f) === 9) { if (f.rolls.length === 3 || (f.rolls.length === 2 && a + b2 < 10)) v = f.rolls.reduce((x, y) => x + y, 0); }
      else if (a === 10) { if (b2 !== undefined && c !== undefined) v = 10 + b2 + c; }
      else if (b2 !== undefined) { if (a + b2 === 10) { if (c !== undefined) v = 10 + c; } else v = a + b2; }
      if (v !== null) { total += v; f.total = total; }
    }
    return out;
  }
  _total() { const fs = this._frames(); let t = 0; for (const f of fs) if (f.total !== undefined) t = f.total; return t; }

  _hud() { this.setHud({ Frame: `${Math.min(10, this.frame + 1)} / 10`, Ball: this.ballInFrame + 1, Score: this._total() }); }

  // ---- render ------------------------------------------------------------
  onRender() {
    if (!this.canPlay || !this.ball) return;
    const e = this.engine, b = this.ball;
    const follow = this.phase === "roll" || this.phase === "settle";
    const cz = follow ? Math.min(b.z, 12.5) - 2.6 : -2.4;
    e.camera.fov = follow ? 46 : 42;
    e.camera.pos = [follow ? b.x * 0.4 : b.x * 0.3, follow ? 0.8 : 1.0, cz];
    e.camera.near = 0.05;
    e.camera.target = [0, 0.1, follow ? Math.min(b.z, 12.5) + 6 : 12];
    e.beginFrame();
    // Floor, approach and side lanes.
    e.draw("plane", { pos: [0, -0.06, LEN / 2], scale: [8, 1, LEN + 14], color: "#120c18" });
    for (const off of [-1.9, 1.9]) {
      e.draw("plane", { pos: [off, -0.02, LEN / 2], scale: [LANE_W, 1, LEN], texture: "wood", uvScale: [1, 6], color: "#6a5a4a" });
      e.draw("box", { pos: [off * 0.5, 0.05, LEN / 2], scale: [0.12, 0.1, LEN], color: "#1a1424" });
    }
    e.draw("plane", { pos: [0, 0.001, LEN / 2], scale: [LANE_W, 1, LEN], texture: "wood", uvScale: [1, 6], color: "#ffffff", emissive: 0.25 });
    // Oil sheen on the front.
    e.draw("plane", { pos: [0, 0.012, 4.5], scale: [LANE_W * 0.9, 1, 9], color: "#ffffff", emissive: 1, alpha: 0.05 });
    for (const s of [-1, 1]) {
      e.draw("box", { pos: [s * (HALF + GUTTER / 2), -0.03, LEN / 2], scale: [GUTTER, 0.02, LEN + 1], color: "#2a2a34", texture: null });
      e.draw("box", { pos: [s * (HALF + GUTTER + 0.03), 0.04, LEN / 2], scale: [0.06, 0.12, LEN + 1], color: "#3a2a4a" });
      e.draw("box", { pos: [s * (HALF + GUTTER + 0.03), 0.105, LEN / 2], scale: [0.065, 0.012, LEN + 1], color: s < 0 ? "#3ad6ff" : "#ff4fd8", emissive: 1 });
    }
    // Arrows and dots.
    for (let k = -3; k <= 3; k++) {
      const z = 4.6 + Math.abs(k) * 0.32;
      e.draw("cone", { pos: [k * 0.13, 0.004, z], rot: [Math.PI / 2, 0, 0], scale: [0.03, 0.12, 0.003], color: "#2a1a0e" });
    }
    e.draw("box", { pos: [0, 0.002, 0.05], scale: [LANE_W, 0.004, 0.02], color: "#2a1a0e" });
    // Pit and back wall with sign.
    e.draw("box", { pos: [0, -0.15, LEN + 1.1], scale: [LANE_W + GUTTER * 2 + 0.1, 0.1, 1.2], color: "#05050a" });
    e.draw("box", { pos: [0, 0.6, LEN + 1.8], scale: [LANE_W + 1.2, 1.4, 0.1], color: "#140e22" });
    e.draw("box", { pos: [0, 1.05, LEN + 1.74], scale: [LANE_W + 0.6, 0.18, 0.02], color: "#ff4fd8", emissive: 1 });
    e.draw("box", { pos: [0, 0.82, LEN + 1.74], scale: [LANE_W + 0.2, 0.05, 0.02], color: "#3ad6ff", emissive: 1 });
    // Side neon pillars for depth.
    for (let z = 2; z < LEN; z += 4) for (const s of [-1, 1]) e.draw("box", { pos: [s * 3.2, 1, z], scale: [0.08, 2, 0.08], color: s < 0 ? "#3ad6ff" : "#ff4fd8", emissive: 1, alpha: 0.7 });
    // Pins.
    for (const p of this.pins) if (!p.gone) this._pin(p);
    // Ball.
    if (!b.gutter || b.z < LEN + 1) {
      const by = b.gutter ? BALL_R - 0.05 : BALL_R;
      e.shadow(b.x, b.z, BALL_R * 1.2, { y: 0.006, alpha: 0.45 });
      e.draw("ball", { pos: [b.x, by, b.z], rot: [b.rot, b.spin * 0.6, 0], texture: "ballTex", color: "#ffffff", emissive: 0.08 });
    }
    // Aim guide.
    if (this.phase === "aim" || this.phase === "power") {
      for (let k = 1; k < 14; k++) {
        const z = b.z + k * 0.45;
        e.draw("box", { pos: [b.x + Math.sin(this.aim) * k * 0.45, 0.01, z], scale: [0.025, 0.004, 0.18], color: "#ffd23f", emissive: 1, alpha: 1 - k / 14 });
      }
    }
    this._overlay();
  }

  _pin(p) {
    const e = this.engine;
    const st = Math.sin(p.tilt), ct = Math.cos(p.tilt);
    const ux = Math.sin(p.yaw) * st, uy = ct, uz = Math.cos(p.yaw) * st;
    const lift = st * PIN_R;
    const at = (h) => [p.x + ux * h, lift + uy * h, p.z + uz * h];
    const rot = [p.tilt, p.yaw, 0];
    if (p.tilt < 0.3) e.shadow(p.x, p.z, PIN_R * 1.4, { y: 0.005, alpha: 0.3 });
    e.draw("sph", { pos: at(0.115), rot, scale: [PIN_R, 0.1, PIN_R], color: "#f8f6f0", emissive: 0.05 });
    e.draw("cyl", { pos: at(0.04), rot, scale: [PIN_R * 0.82, 0.08, PIN_R * 0.82], color: "#f2efe6" });
    e.draw("cyl", { pos: at(0.245), rot, scale: [0.024, 0.09, 0.024], color: "#f8f6f0" });
    e.draw("cyl", { pos: at(0.235), rot, scale: [0.0255, 0.012, 0.0255], color: "#d8202a" });
    e.draw("cyl", { pos: at(0.258), rot, scale: [0.0255, 0.008, 0.0255], color: "#d8202a" });
    e.draw("sph", { pos: at(0.32), rot, scale: [0.033, 0.042, 0.033], color: "#f8f6f0", emissive: 0.05 });
  }

  _overlay() {
    const g = this.hx, W = this.viewW, H = this.viewH; if (!g) return;
    g.clearRect(0, 0, W, H);
    // Score sheet.
    const fs = this._frames(), bw = Math.min(54, (W - 40) / 10.6), x0 = (W - bw * 10.5) / 2, y0 = 10, bh = bw * 0.9;
    g.fillStyle = "rgba(10,6,20,.72)"; rr(g, x0 - 6, y0 - 4, bw * 10.5 + 12, bh + 8, 10); g.fill();
    for (let f = 0; f < 10; f++) {
      const w = f === 9 ? bw * 1.5 : bw, x = x0 + f * bw;
      g.strokeStyle = f === this.frame ? "#ffd23f" : "rgba(255,255,255,.22)"; g.lineWidth = f === this.frame ? 2 : 1;
      g.strokeRect(x + 1, y0, w - 2, bh);
      const fr = fs[f], marks = fr ? this._marks(fr, f === 9) : [];
      g.font = `700 ${Math.round(bw * 0.24)}px system-ui, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
      marks.forEach((m, k) => { g.fillStyle = m === "X" ? "#ff4fd8" : m === "/" ? "#3ad6ff" : "#fff"; g.fillText(m, x + w - (marks.length - k) * bw * 0.27 + bw * 0.12, y0 + bh * 0.25); });
      if (fr?.total !== undefined) { g.fillStyle = "#fff"; g.font = `800 ${Math.round(bw * 0.3)}px system-ui, sans-serif`; g.fillText(fr.total, x + w / 2, y0 + bh * 0.68); }
    }
    // Meters.
    const cx = W / 2, by = H - 46;
    if (this.phase === "place") hint(g, cx, by, "Tap to lock your spot");
    if (this.phase === "aim") hint(g, cx, by, "Tap to lock the aim");
    if (this.phase === "power") {
      hint(g, cx, by - 30, "Tap to lock the power");
      const mw = Math.min(260, W * 0.6);
      g.fillStyle = "rgba(0,0,0,.5)"; rr(g, cx - mw / 2, by - 8, mw, 16, 8); g.fill();
      const gr = g.createLinearGradient(cx - mw / 2, 0, cx + mw / 2, 0); gr.addColorStop(0, "#2ee6a6"); gr.addColorStop(0.7, "#ffd23f"); gr.addColorStop(1, "#ff4d5e");
      g.fillStyle = gr; rr(g, cx - mw / 2, by - 8, mw * this.power, 16, 8); g.fill();
    }
    if (this.phase === "roll" && !this.ball.gutter && this.ball.z < 12) {
      hint(g, cx, by, "Hold ← / → to hook");
      g.fillStyle = "rgba(255,255,255,.2)"; g.fillRect(cx - 60, by + 18, 120, 4);
      g.fillStyle = "#ff4fd8"; g.fillRect(cx + Math.min(0, this.ball.spin) * 60, by + 18, Math.abs(this.ball.spin) * 60, 4);
    }
    if (this.msg) {
      g.globalAlpha = Math.min(1, this.msg.t * 2);
      g.font = `900 ${this.msg.big ? 54 : 30}px system-ui, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
      g.shadowColor = this.msg.big ? "#ff4fd8" : "#000"; g.shadowBlur = 24;
      g.fillStyle = "#fff"; g.fillText(this.msg.text, cx, H * 0.42);
      g.shadowBlur = 0; g.globalAlpha = 1;
    }
  }

  _marks(fr, tenth) {
    const r = fr.rolls, out = [];
    if (!tenth) {
      if (r[0] === 10) return ["X"];
      out.push(r[0] === 0 ? "–" : String(r[0]));
      if (r[1] !== undefined) out.push(r[0] + r[1] === 10 ? "/" : r[1] === 0 ? "–" : String(r[1]));
      return out;
    }
    let standing = 10;
    r.forEach((v, k) => {
      if (v === 10 && standing === 10) { out.push("X"); standing = 10; }
      else if (v === standing && k > 0 && standing < 10) { out.push("/"); standing = 10; }
      else { out.push(v === 0 ? "–" : String(v)); standing -= v; if (standing <= 0) standing = 10; }
    });
    return out;
  }
}

function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function hint(g, x, y, text) {
  g.font = "700 15px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  const w = g.measureText(text).width + 28;
  g.fillStyle = "rgba(0,0,0,.55)"; rr(g, x - w / 2, y - 15, w, 30, 15); g.fill();
  g.fillStyle = "#fff"; g.fillText(text, x, y);
}

export default StrikeLane3DGame;
