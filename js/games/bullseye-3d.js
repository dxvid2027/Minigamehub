// ==========================================================================
// Bullseye 3D — target archery on a sunset meadow.
//
// Hold to draw the bow (the view zooms in as you pull), drag to aim and
// release to loose. Arrows fly with real drop and get pushed by the wind,
// so at long range you aim high and into the breeze. Your hands sway more
// the longer you hold at full draw. Ten ends of three arrows; distances
// grow and later targets slide on rails.
// ==========================================================================
import { Game3D, Geometry, Textures } from "./game3dBase.js";
import { audioManager } from "../systems/audioManager.js";
import { clamp } from "../core/utils.js";

const EYE = [0, 1.55, 0];
const FACE_R = 0.8;            // a 160 cm field face
const TARGET_Y = 1.3;
const G = 9.81;
const ENDS = [
  { d: 18, wind: 0.4, move: 0 }, { d: 25, wind: 1.0, move: 0 }, { d: 30, wind: 1.6, move: 0 }, { d: 40, wind: 1.6, move: 0 },
  { d: 50, wind: 2.2, move: 0 }, { d: 30, wind: 1.2, move: 1.4 }, { d: 60, wind: 2.6, move: 0 }, { d: 40, wind: 2.0, move: 2.2 },
  { d: 70, wind: 3.0, move: 0 }, { d: 55, wind: 3.2, move: 2.6 },
];

export class Bullseye3DGame extends Game3D {
  getDifficulties() { return ["Easy", "Normal", "Hard"]; }
  getInstructions() {
    return [
      "Ten ends of three arrows. The gold centre is worth 10; each ring outward is worth one less.",
      "Press and hold to draw the bow, drag to aim, release to shoot.",
      "Arrows drop over distance and drift with the wind (see the flag and arrow at the top). Aim high and into the wind.",
      "Your aim starts to shake if you hold at full draw too long. Later targets slide sideways.",
    ];
  }
  getTouchLayout() { return "none"; }
  getTouchHint() { return "Hold to draw, drag to aim, let go to shoot."; }
  getKeyboardHint() { return "Hold the mouse (or Space) to draw, move to aim (or arrows), release to shoot."; }

  onInit() {
    if (!this.setup3D({
      clearColor: "#f0a868", fogColor: "#e8a070", fog: [60, 220],
      sky: "linear-gradient(#2a3a7a 0%, #8a6aa8 38%, #f09868 68%, #ffd08a 100%)",
      lightDir: [-0.5, 0.55, 0.65], lightColor: "#ffe2b8", ambientSky: "#9a8ab8", ambientGround: "#5a5030",
    })) return;
    this.hx = this.overlay2D();
    const e = this.engine;
    e.mesh("plane", () => Geometry.plane(1, 1));
    e.mesh("quad", () => Geometry.quad(1, 1));
    e.mesh("box", () => Geometry.box(1, 1, 1));
    e.mesh("cyl", () => Geometry.cylinder(1, 1, 12));
    e.mesh("cone", () => Geometry.cone(1, 1, 8));
    e.mesh("sph", () => Geometry.sphere(1, 14, 10));
    e.texture("grass", () => {
      const c = document.createElement("canvas"); c.width = c.height = 256;
      const g = c.getContext("2d");
      g.fillStyle = "#4a7a2a"; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 5000; i++) { g.fillStyle = `hsl(${85 + Math.random() * 30}, ${40 + Math.random() * 25}%, ${22 + Math.random() * 22}%)`; g.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 3 + Math.random() * 4); }
      return c;
    });
    e.texture("face", () => {
      const c = document.createElement("canvas"); c.width = c.height = 512;
      const g = c.getContext("2d");
      g.fillStyle = "#e8dcc0"; g.fillRect(0, 0, 512, 512);
      const cols = ["#f4f2ec", "#f4f2ec", "#1a1a1a", "#1a1a1a", "#2a7ad8", "#2a7ad8", "#d8202a", "#d8202a", "#f6c622", "#f6c622"];
      for (let i = 0; i < 10; i++) {
        g.fillStyle = cols[i]; g.beginPath(); g.arc(256, 256, 250 * (1 - i / 10), 0, 7); g.fill();
        g.strokeStyle = i === 2 || i === 3 ? "#bbb" : "#222"; g.lineWidth = 1.5; g.stroke();
      }
      g.strokeStyle = "#222"; g.lineWidth = 1; g.beginPath(); g.arc(256, 256, 12.5, 0, 7); g.stroke();
      g.fillStyle = "#222"; g.fillRect(254, 254, 4, 4);
      return c;
    });
    e.texture("straw", () => {
      const c = document.createElement("canvas"); c.width = c.height = 128;
      const g = c.getContext("2d"); g.fillStyle = "#c8a050"; g.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 600; i++) { g.strokeStyle = `rgba(${120 + Math.random() * 80},${80 + Math.random() * 60},20,.5)`; g.beginPath(); const x = Math.random() * 128, y = Math.random() * 128; g.moveTo(x, y); g.lineTo(x + Math.random() * 14 - 7, y + Math.random() * 4 - 2); g.stroke(); }
      return c;
    });
    this.trees = Array.from({ length: 46 }, (_, i) => {
      const side = i % 2 ? 1 : -1;
      return { x: side * (14 + Math.random() * 40), z: 10 + Math.random() * 150, h: 4 + Math.random() * 5 };
    });
    this.grassTufts = Array.from({ length: 160 }, () => ({ x: (Math.random() - 0.5) * 30, z: 2 + Math.random() * 80, s: 0.15 + Math.random() * 0.2 }));
    this.input.onPointer("down", (p) => this._begin(p));
    this.input.onPointer("move", (p) => this._drag(p));
    this.input.onPointer("up", () => this._release());
    this.input.onKey("Space", () => { if (!this.drawing) this._begin(null); });
    document.addEventListener("keyup", this._ku = (ev) => { if (ev.code === "Space" && this.drawing) this._release(); });
  }

  onDestroy() { document.removeEventListener("keyup", this._ku); super.onDestroy(); }

  onStart(difficulty) {
    if (!this.canPlay) return;
    this.cfg = { Easy: { sway: 0.5, windK: 0.6, preview: true }, Normal: { sway: 1, windK: 1, preview: false }, Hard: { sway: 1.5, windK: 1.25, preview: false } }[difficulty] || { sway: 1, windK: 1 };
    this.end = 0; this.arrowN = 0; this.time = 0; this.scores = []; this.xs = 0;
    this.yaw = 0; this.pitch = 0; this.arrows = []; this.flying = null; this.drawing = false; this.draw = 0; this.hold = 0;
    this._setupEnd();
    this.setScore(0); this._hud();
  }

  _setupEnd() {
    const E = ENDS[this.end];
    this.dist = E.d;
    const dir = Math.random() < 0.5 ? -1 : 1;
    this.wind = { x: dir * E.wind * 0.45 * this.cfg.windK * (0.7 + Math.random() * 0.6), gust: Math.random() * 6 };
    this.move = E.move;
    this.stuck = [];
    this.yaw = 0; this.pitch = Math.atan2(TARGET_Y - EYE[1], this.dist);
    this.banner = { text: `End ${this.end + 1}`, sub: `${E.d} m${E.move ? " · moving target" : ""}`, t: 1.8 };
  }

  _targetX() { return this.move ? Math.sin(this.time * 0.6 * this.move / 2) * this.move : 0; }

  _hud() { this.setHud({ End: `${Math.min(10, this.end + 1)} / 10`, Arrow: `${Math.min(3, this.arrowN + 1)} / 3`, Score: this.score }); }

  _begin(p) {
    if (this.state !== "playing" || this.flying || this.banner?.t > 1.2 || this.done) return;
    this.drawing = true; this.draw = 0; this.hold = 0;
    this.last = p ? { x: p.x, y: p.y } : null;
    audioManager.play("tick");
  }
  _drag(p) {
    if (!this.drawing || !this.last) return;
    const k = (this.engine.camera.fov / 50) * 0.0035;
    this.yaw -= (p.x - this.last.x) * k; this.pitch -= (p.y - this.last.y) * k;
    this.pitch = clamp(this.pitch, -0.3, 0.5); this.yaw = clamp(this.yaw, -0.5, 0.5);
    this.last = { x: p.x, y: p.y };
  }
  _release() {
    if (!this.drawing) return;
    this.drawing = false;
    if (this.draw < 0.25) return;
    const [dx, dy, dz] = this._aimDir(true);
    const v = 40 + this.draw * 30;
    this.flying = { p: [EYE[0], EYE[1] - 0.05, EYE[2]], v: [dx * v, dy * v, dz * v], t: 0 };
    this.recoil = 0.25;
    audioManager.play("swoosh");
  }

  _sway() {
    const t = this.time, s = this.cfg.sway * (0.0016 + Math.max(0, this.hold - 3) * 0.0025);
    return [Math.sin(t * 1.3) * s + Math.sin(t * 3.7) * s * 0.5, Math.cos(t * 1.1) * s * 0.8 + Math.sin(t * 2.9) * s * 0.4];
  }
  _aimDir(withSway) {
    const [sx, sy] = withSway ? this._sway() : [0, 0];
    const y = this.yaw + sx, p = this.pitch + sy;
    return [Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)];
  }

  onUpdate(dt) {
    if (!this.canPlay || this.end === undefined) return;
    dt = Math.min(dt, 1 / 30);
    this.time += dt;
    if (this.banner) { this.banner.t -= dt; if (this.banner.t <= 0) this.banner = null; }
    if (this.popup) { this.popup.t -= dt; if (this.popup.t <= 0) this.popup = null; }
    this.recoil = Math.max(0, (this.recoil || 0) - dt);
    const ax = this.input.axes();
    if (ax.x || ax.y) { this.yaw = clamp(this.yaw - ax.x * dt * 0.12 * (this.engine.camera.fov / 50), -0.5, 0.5); this.pitch = clamp(this.pitch - ax.y * dt * 0.12 * (this.engine.camera.fov / 50), -0.3, 0.5); }
    if (this.drawing) { this.draw = Math.min(1, this.draw + dt * 1.6); if (this.draw >= 1) this.hold += dt; }
    const f = this.flying;
    if (f) {
      const steps = 4, h = dt / steps;
      const gust = 1 + Math.sin(this.time * 0.7 + this.wind.gust) * 0.25;
      for (let i = 0; i < steps && this.flying; i++) {
        f.v[1] -= G * h; f.v[0] += this.wind.x * gust * h;
        const prevZ = f.p[2];
        f.p[0] += f.v[0] * h; f.p[1] += f.v[1] * h; f.p[2] += f.v[2] * h; f.t += h;
        if (prevZ < this.dist && f.p[2] >= this.dist) this._impact();
        else if (f.p[1] < 0 || f.t > 5) this._miss(true);
      }
    }
  }

  _impact() {
    const f = this.flying, tx = this._targetX();
    const dx = f.p[0] - tx, dy = f.p[1] - TARGET_Y, r = Math.hypot(dx, dy);
    if (r <= FACE_R) {
      const ring = Math.max(1, 10 - Math.floor(r / (FACE_R / 10)));
      const x = r < FACE_R / 20;
      this.stuck.push({ dx, dy, dir: V(f.v) });
      this._record(ring, x);
      audioManager.play(ring >= 9 ? "score" : "hit");
      this.flying = null;
    } else if (r < FACE_R * 1.25) {
      this.stuck.push({ dx, dy, dir: V(f.v) }); this._record(0, false); audioManager.play("hit"); this.flying = null;
    } else this._miss(false);
  }
  _miss(ground) {
    if (ground) this.ground = this.ground || [];
    if (ground) this.ground.push({ p: [...this.flying.p], dir: V(this.flying.v) });
    this.flying = null; this._record(0, false); audioManager.play("error");
  }
  _record(points, x) {
    this.scores.push(points); if (x) this.xs++;
    this.addScore(points + (x ? 1 : 0));
    this.popup = { text: points === 0 ? "Miss" : x ? "X · 10" : String(points), t: 1.4, col: points >= 9 ? "#f6c622" : points >= 7 ? "#ff5a5a" : points >= 5 ? "#3a8ad8" : "#fff" };
    if (points === 10) this.shake();
    this.arrowN++;
    if (this.arrowN >= 3) {
      this.arrowN = 0;
      setTimeout(() => {
        if (this.state !== "playing") return;
        this.end++;
        if (this.end >= ENDS.length) {
          this.done = true;
          const total = this.score, tens = this.scores.filter(s => s === 10).length;
          return this.endGame({ result: "score", score: total, message: `You shot ${total} of 300 with ${tens} tens and ${this.xs} X's.`, extraStats: [{ label: "Tens", value: tens }, { label: "X's", value: this.xs }] });
        }
        this.ground = []; this._setupEnd(); this._hud();
      }, 1500);
    }
    this._hud();
  }

  // ---- render ------------------------------------------------------------
  onRender() {
    if (!this.canPlay || this.end === undefined) return;
    const e = this.engine;
    const zoom = this.drawing ? this.draw : 0;
    const baseFov = Math.max(16, 42 - this.dist * 0.33);
    e.camera.fov = baseFov - zoom * (baseFov * 0.6);
    e.camera.near = 0.05; e.camera.far = 400;
    const [dx, dy, dz] = this._aimDir(this.drawing);
    const rk = this.recoil * 0.02;
    e.camera.pos = [...EYE];
    e.camera.target = [EYE[0] + dx * 10, EYE[1] + (dy + rk) * 10, EYE[2] + dz * 10];
    e.beginFrame();
    e.draw("plane", { pos: [0, 0, 100], scale: [400, 1, 400], texture: "grass", uvScale: [120, 120], color: "#ffffff" });
    // Mown lane and distance markers.
    e.draw("plane", { pos: [0, 0.005, this.dist / 2], scale: [4, 1, this.dist + 4], texture: "grass", uvScale: [2, 30], color: "#c8e8a0" });
    for (let z = 10; z <= 70; z += 10) e.draw("box", { pos: [-2.6, 0.15, z], scale: [0.1, 0.3, 0.1], color: z === this.dist ? "#ffd23f" : "#ffffff", emissive: 0.2 });
    // Distant hills.
    for (let i = -6; i <= 6; i++) e.draw("sph", { pos: [i * 40, -18, 260 + Math.abs(i) * 8], scale: [40, 30, 20], color: "#5a5a7a" });
    // Trees.
    for (const t of this.trees) {
      e.draw("cyl", { pos: [t.x, t.h * 0.2, t.z], scale: [0.22, t.h * 0.4, 0.22], color: "#4a3020" });
      e.draw("cone", { pos: [t.x, t.h * 0.62, t.z], scale: [t.h * 0.32, t.h * 0.7, t.h * 0.32], color: "#2a5a30" });
    }
    for (const g of this.grassTufts) e.draw("cone", { pos: [g.x, g.s / 2, g.z], scale: [g.s * 0.3, g.s, g.s * 0.3], color: "#5a8a30" });
    // Target on its stand.
    const tx = this._targetX(), tz = this.dist;
    if (this.move) e.draw("box", { pos: [0, 0.08, tz + 0.3], scale: [this.move * 2 + 1.6, 0.06, 0.08], color: "#6a6a72" });
    e.draw("box", { pos: [tx, TARGET_Y, tz + 0.18], scale: [1.4, 1.4, 0.32], texture: "straw", color: "#ffffff" });
    for (const s of [-1, 1]) e.draw("box", { pos: [tx + s * 0.55, 0.45, tz + 0.45], rot: [-0.25, 0, 0], scale: [0.07, 1.1, 0.07], color: "#6a4a2a" });
    e.draw("quad", { pos: [tx, TARGET_Y, tz - 0.0], rot: [0, Math.PI, 0], scale: [FACE_R * 2.05, FACE_R * 2.05, 1], texture: "face", color: "#ffffff", emissive: 0.15 });
    e.shadow(tx, tz + 0.3, 1.1, { alpha: 0.4 });
    // Stuck arrows.
    for (const s of this.stuck) this._arrow([tx + s.dx, TARGET_Y + s.dy, tz - 0.02], s.dir, 0.35);
    for (const gnd of this.ground || []) this._arrow(gnd.p, gnd.dir, 0.4);
    if (this.flying) this._arrow(this.flying.p, V(this.flying.v), 0);
    // Wind flag on a pole halfway.
    const wz = Math.max(8, this.dist * 0.5), wx = 2.8, wl = clamp(Math.abs(this.wind.x) / 3, 0.2, 1);
    e.draw("cyl", { pos: [wx, 1.5, wz], scale: [0.04, 1.5, 0.04], color: "#dddddd" });
    for (let k = 0; k < 4; k++) {
      const wave = Math.sin(this.time * 6 - k) * 0.08 * wl;
      e.draw("box", { pos: [wx + Math.sign(this.wind.x) * (0.18 + k * 0.32) * (0.5 + wl * 0.5), 2.8 - (1 - wl) * k * 0.12, wz + wave], scale: [0.32 * (0.5 + wl * 0.5), 0.3 - k * 0.03, 0.02], color: k % 2 ? "#ffffff" : "#ff4d2a" });
    }
    this._overlay();
  }

  _arrow(tip, dir, depth) {
    const e = this.engine, L = 0.75;
    const back = [tip[0] - dir[0] * (L / 2 - depth), tip[1] - dir[1] * (L / 2 - depth), tip[2] - dir[2] * (L / 2 - depth)];
    const yaw = Math.atan2(dir[0], dir[2]), pitch = -Math.asin(clamp(dir[1], -1, 1));
    // The cylinder's long axis is Y; rx = π/2 lays it along +Z first.
    const rot = [Math.PI / 2 + pitch, yaw, 0];
    e.draw("cyl", { pos: back, rot, scale: [0.006, L / 2, 0.006], color: "#e8d8b8" });
    const fl = [tip[0] - dir[0] * (L - depth - 0.06), tip[1] - dir[1] * (L - depth - 0.06), tip[2] - dir[2] * (L - depth - 0.06)];
    e.draw("box", { pos: fl, rot, scale: [0.002, 0.1, 0.04], color: "#ff3a6a", emissive: 0.3 });
    e.draw("box", { pos: fl, rot: [rot[0], rot[1], Math.PI / 2], scale: [0.002, 0.1, 0.04], color: "#ffd23f", emissive: 0.3 });
  }

  _overlay() {
    const g = this.hx, W = this.viewW, H = this.viewH; if (!g) return;
    g.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2;
    // Bow limbs and string at the edges of view.
    const d = this.drawing ? this.draw : 0;
    g.save();
    g.strokeStyle = "rgba(40,20,10,.85)"; g.lineWidth = 9; g.lineCap = "round";
    const bx = cx - W * 0.22 - d * 10;
    g.beginPath(); g.moveTo(bx + 20, cy - H * 0.55); g.quadraticCurveTo(bx - 40 - d * 30, cy, bx + 20, cy + H * 0.55); g.stroke();
    g.strokeStyle = "rgba(230,230,230,.5)"; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(bx + 20, cy - H * 0.55); g.lineTo(bx + 30 + d * 90, cy); g.lineTo(bx + 20, cy + H * 0.55); g.stroke();
    g.restore();
    // Sight pin.
    if (this.drawing || !this.flying) {
      const [sx, sy] = this.drawing ? this._sway() : [0, 0];
      const px = cx - sx * W / (2 * Math.tan(this.engine.camera.fov * Math.PI / 360)) * (W / H) * 0, py = cy;
      const r = 14;
      g.strokeStyle = this.drawing && this.draw >= 1 ? (this.hold > 3 ? "#ff5a5a" : "#2ee6a6") : "rgba(255,255,255,.8)"; g.lineWidth = 2;
      g.beginPath(); g.arc(px, py, r, 0, 7); g.stroke();
      g.beginPath(); g.moveTo(px - r - 8, py); g.lineTo(px - 4, py); g.moveTo(px + 4, py); g.lineTo(px + r + 8, py); g.moveTo(px, py - r - 8); g.lineTo(px, py - 4); g.stroke();
      g.fillStyle = "#ffd23f"; g.beginPath(); g.arc(px, py, 2, 0, 7); g.fill();
      // Easy mode: predicted impact.
      if (this.cfg.preview && this.drawing && this.draw > 0.25) {
        const hit = this._predict();
        if (hit) {
          const s = this.engine.project(hit, W, H);
          if (s) { g.strokeStyle = "rgba(255,210,63,.8)"; g.setLineDash([3, 3]); g.beginPath(); g.arc(s.x, s.y, 6, 0, 7); g.stroke(); g.setLineDash([]); }
        }
      }
    }
    // Draw meter.
    if (this.drawing) {
      g.fillStyle = "rgba(0,0,0,.45)"; g.fillRect(cx - 60, H - 34, 120, 8);
      g.fillStyle = this.draw >= 1 ? "#2ee6a6" : "#ffd23f"; g.fillRect(cx - 60, H - 34, 120 * this.draw, 8);
    } else if (!this.flying && !this.banner) {
      txt(g, "Hold to draw · drag to aim · release", cx, H - 30, 14, "rgba(255,255,255,.9)");
    }
    // Wind and distance panel.
    g.fillStyle = "rgba(10,10,30,.55)"; rr(g, 12, 12, 150, 58, 12); g.fill();
    txt(g, `${this.dist} m`, 40, 32, 18, "#fff");
    txt(g, `Wind ${Math.abs(this.wind.x).toFixed(1)}`, 110, 32, 13, "rgba(255,255,255,.85)");
    g.save(); g.translate(110, 52); g.scale(Math.sign(this.wind.x) || 1, 1);
    g.fillStyle = "#7ad8ff"; g.beginPath(); g.moveTo(-18, -3); g.lineTo(10, -3); g.lineTo(10, -8); g.lineTo(20, 0); g.lineTo(10, 8); g.lineTo(10, 3); g.lineTo(-18, 3); g.closePath(); g.fill();
    g.restore();
    // This end's arrows.
    const endScores = this.scores.slice(this.end * 3, this.end * 3 + 3);
    for (let i = 0; i < 3; i++) {
      const v = endScores[i];
      g.fillStyle = v === undefined ? "rgba(255,255,255,.18)" : v >= 9 ? "#f6c622" : v >= 7 ? "#d8202a" : v >= 5 ? "#2a7ad8" : v >= 3 ? "#1a1a1a" : "#f4f2ec";
      g.beginPath(); g.arc(W - 70 + i * 24, 30, 10, 0, 7); g.fill();
      if (v !== undefined) txt(g, String(v), W - 70 + i * 24, 30, 11, v >= 3 && v <= 4 ? "#fff" : "#111");
    }
    if (this.popup) { g.globalAlpha = Math.min(1, this.popup.t * 2); g.shadowColor = "#000"; g.shadowBlur = 12; txt(g, this.popup.text, cx, cy - 70, 44, this.popup.col); g.shadowBlur = 0; g.globalAlpha = 1; }
    if (this.banner) { g.globalAlpha = Math.min(1, this.banner.t * 2); g.shadowColor = "#000"; g.shadowBlur = 16; txt(g, this.banner.text, cx, cy - 40, 44, "#fff"); txt(g, this.banner.sub, cx, cy + 4, 17, "rgba(255,255,255,.9)"); g.shadowBlur = 0; g.globalAlpha = 1; }
  }

  _predict() {
    const [dx, dy, dz] = this._aimDir(false), v = 40 + this.draw * 30;
    const t = this.dist / (dz * v);
    return [dx * v * t + 0.5 * this.wind.x * t * t, EYE[1] - 0.05 + dy * v * t - 0.5 * G * t * t, this.dist];
  }
}

const V = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function txt(g, s, x, y, size, color) { g.font = `800 ${size}px system-ui, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = color; g.fillText(s, x, y); }

export default Bullseye3DGame;
