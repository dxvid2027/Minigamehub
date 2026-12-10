// ==========================================================================
// Marble Rush 3D — roll a glass marble along a floating neon track.
//
// The track is generated as you go: wide plazas, narrow bridges, holes,
// sweeping bars and boost pads that launch you over gaps. Steer left and
// right, push forward to speed up, pull back to brake. Fall off and you
// lose a life; collect gems for points. The track keeps getting faster.
// ==========================================================================
import { Game3D, Geometry, Textures } from "./game3dBase.js";
import { audioManager } from "../systems/audioManager.js";
import { clamp } from "../core/utils.js";

const T = 2;            // tile size
const COLS = 7;         // cells across, centre column = 3
const R = 0.45;         // marble radius
const PALETTES = [
  ["#3ad6ff", "#1b2a5a"], ["#ff4fd8", "#3a1650"], ["#ffd23f", "#4a3410"], ["#2ee6a6", "#0f3a32"], ["#ff7a3a", "#4a1e10"],
];

export class MarbleRush3DGame extends Game3D {
  getDifficulties() { return ["Easy", "Normal", "Hard"]; }
  getInstructions() {
    return [
      "Roll the marble as far as you can along the floating track.",
      "Left / right steers. Push forward to speed up, pull back to brake.",
      "Orange pads launch you over gaps. Purple bars sweep across the track — dodge them.",
      "Gems are worth 50 points. Falling off costs a life; you have three.",
    ];
  }
  getTouchLayout() { return "stick"; }
  getTouchHint() { return "Use the stick: left/right steers, up speeds up, down brakes."; }
  getKeyboardHint() { return "Arrows or WASD: steer, speed up and brake."; }

  onInit() {
    if (!this.setup3D({
      clearColor: "#070a1e", fogColor: "#0b1030", fog: [30, 92],
      sky: "linear-gradient(#03040f 0%, #0d1240 55%, #3a1a5a 100%)",
      lightDir: [0.35, 0.9, -0.3], lightColor: "#e8eaff", ambientSky: "#6c78c8", ambientGround: "#2a2048",
    })) return;
    this.hx = this.overlay2D();
    const e = this.engine;
    e.mesh("tile", () => Geometry.box(T * 0.96, 0.4, T * 0.96));
    e.mesh("edge", () => Geometry.box(T * 0.96, 0.06, 0.08));
    e.mesh("ball", () => Geometry.sphere(R, 28, 20));
    e.mesh("gem", () => Geometry.cone(0.28, 0.5, 6));
    e.mesh("bar", () => Geometry.box(1, 0.5, 0.35));
    e.mesh("post", () => Geometry.cylinder(0.12, 1, 10));
    e.mesh("star", () => Geometry.box(0.12, 0.12, 0.12));
    e.texture("tile", () => Textures.grid(128, { bg: "#ffffff", line: "#9aa0c8", cells: 2, width: 3, glow: false }));
    e.texture("marble", () => {
      const c = document.createElement("canvas"); c.width = 256; c.height = 128;
      const g = c.getContext("2d");
      const gr = g.createLinearGradient(0, 0, 256, 128); gr.addColorStop(0, "#e9f6ff"); gr.addColorStop(1, "#9fd4ff");
      g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
      for (let i = 0; i < 7; i++) {
        g.strokeStyle = ["#ff4f7a", "#3a7bff", "#ffd23f"][i % 3]; g.lineWidth = 10;
        g.beginPath(); for (let x = 0; x <= 256; x += 8) g.lineTo(x, 18 * i + Math.sin(x / 20 + i) * 10); g.stroke();
      }
      return c;
    });
    this.stars = Array.from({ length: 90 }, () => [(Math.random() - 0.5) * 160, 10 + Math.random() * 50, Math.random() * 200]);
  }

  onStart(difficulty) {
    if (!this.canPlay) return;
    this.cfg = { Easy: { v0: 9, ramp: 0.05, max: 17 }, Normal: { v0: 11, ramp: 0.07, max: 21 }, Hard: { v0: 13, ramp: 0.09, max: 25 } }[difficulty] || { v0: 11, ramp: 0.07, max: 21 };
    this.rows = [];
    this.gen = { c: 3, w: 3, mode: "wide", left: 12, n: 0 };
    for (let i = 0; i < 70; i++) this._genRow();
    this.m = { x: 0, y: R, z: 2 * T, vx: 0, vy: 0, vz: this.cfg.v0, rx: 0, rz: 0 };
    this.lives = 3; this.gems = 0; this.best = 0; this.time = 0; this.fallT = 0; this.safe = 2;
    this.trail = [];
    this.setScore(0); this._hud();
  }

  // ---- track generation -------------------------------------------------
  _genRow() {
    const g = this.gen, i = this.rows.length;
    const cells = new Array(COLS).fill(0);
    const pal = PALETTES[Math.floor(i / 60) % PALETTES.length];
    const row = { cells, gems: [], bar: null, pal };
    if (i < 8) { for (let c = 1; c < 6; c++) cells[c] = 1; this.rows.push(row); return; }
    if (g.left <= 0) {
      const modes = ["wide", "bridge", "zig", "holes", "jump", "split", "bar"];
      g.mode = modes[Math.floor(Math.random() * modes.length)];
      g.left = g.mode === "jump" ? 5 : 8 + Math.floor(Math.random() * 10);
      g.w = g.mode === "bridge" ? 1 : g.mode === "zig" ? 2 : 3 + Math.floor(Math.random() * 2);
      g.step = 0;
    }
    g.left--; g.step = (g.step || 0) + 1;
    const fill = (c0, w) => { for (let c = c0; c < c0 + w; c++) if (c >= 0 && c < COLS) cells[c] = 1; };
    switch (g.mode) {
      case "bridge":
        if (Math.random() < 0.18) g.c = clamp(g.c + (Math.random() < 0.5 ? -1 : 1), 1, 5);
        fill(g.c, 1); break;
      case "zig":
        if (g.step % 3 === 0) g.c = clamp(g.c + (Math.random() < 0.5 ? -1 : 1), 1, 4);
        fill(g.c, 2); break;
      case "holes":
        fill(1, 5); if (g.step % 2 === 0) cells[1 + Math.floor(Math.random() * 5)] = 0; if (Math.random() < 0.3) cells[1 + Math.floor(Math.random() * 5)] = 0;
        break;
      case "split":
        if (g.step < 2 || g.left < 1) fill(1, 5); else { cells[1] = cells[5] = 1; if (g.step % 4 === 0) cells[3] = 1; }
        break;
      case "jump":
        // pad row, then a 2-row gap, then landing
        if (g.step === 1) { fill(g.c - 1, 3); for (let c = g.c - 1; c <= g.c + 1; c++) if (cells[c]) cells[c] = 2; }
        else if (g.step === 2 || g.step === 3) { /* gap */ }
        else fill(g.c - 1, 3);
        break;
      case "bar":
        fill(1, 5); if (g.step % 4 === 2) row.bar = { phase: Math.random() * 6, speed: 1.4 + Math.random(), len: 4 + Math.random() * 2 };
        break;
      default:
        fill(clamp(g.c - Math.floor(g.w / 2), 0, COLS - g.w), g.w);
        if (Math.random() < 0.25) g.c = clamp(g.c + (Math.random() < 0.5 ? -1 : 1), 2, 4);
    }
    // Gems over solid cells.
    if (Math.random() < 0.22) { const solid = cells.map((v, c) => v === 1 ? c : -1).filter(c => c >= 0); if (solid.length) row.gems.push({ c: solid[Math.floor(Math.random() * solid.length)], got: false }); }
    if (g.mode === "jump" && (g.step === 2)) row.gems.push({ c: g.c, got: false, air: true });
    this.rows.push(row);
  }

  _cellAt(x, z) {
    const i = Math.round(z / T), c = Math.round(x / T) + 3;
    const row = this.rows[i];
    if (!row || c < 0 || c >= COLS) return 0;
    return row.cells[c];
  }

  // ---- update ------------------------------------------------------------
  onUpdate(dt) {
    if (!this.canPlay) return;
    dt = Math.min(dt, 1 / 30);
    this.time += dt;
    const m = this.m, cfg = this.cfg, ax = this.input.axes();
    if (this.fallT > 0) {
      this.fallT -= dt; m.vy -= 30 * dt; m.y += m.vy * dt; m.z += m.vz * dt * 0.5; m.x += m.vx * dt;
      if (this.fallT <= 0) this._respawn();
      return;
    }
    const target = clamp(cfg.v0 + this.time * cfg.ramp * 6, cfg.v0, cfg.max);
    const want = target * (ax.y < -0.2 ? 1.35 : ax.y > 0.2 ? 0.55 : 1);
    m.vz += (want - m.vz) * Math.min(1, dt * 1.8);
    m.vx += ax.x * 26 * dt; m.vx *= Math.pow(0.12, dt);
    m.vx = clamp(m.vx, -9, 9);
    m.x += m.vx * dt; m.z += m.vz * dt;
    const cell = this._cellAt(m.x, m.z);
    const grounded = cell && m.y <= R + 0.02 && m.y > -0.3;
    if (grounded) {
      m.y = R; if (m.vy < 0) { if (m.vy < -8) audioManager.play("place"); m.vy = 0; }
      this.safe = Math.round(m.z / T);
      if (cell === 2) { m.vy = 9.5; m.vz = Math.max(m.vz, target * 1.1); audioManager.play("jump"); }
    } else {
      m.vy -= 26 * dt; m.y += m.vy * dt;
      if (m.y < -2.5) { this.fallT = 1.0; this.lives--; audioManager.play("lose"); this.shake(); this._hud(); }
    }
    m.rx += m.vz * dt / R; m.rz -= m.vx * dt / R;
    // Sweeping bars.
    const ri = Math.round(m.z / T);
    for (let i = ri - 1; i <= ri + 1; i++) {
      const row = this.rows[i]; if (!row?.bar) continue;
      const bx = this._barX(row.bar), half = row.bar.len / 2;
      if (Math.abs(m.z - i * T) < 0.6 && m.y < 1 && m.x > bx - half - R && m.x < bx + half + R) {
        const dir = Math.cos(this.time * row.bar.speed + row.bar.phase) >= 0 ? 1 : -1;
        m.vx = dir * 14; m.vz *= 0.6; audioManager.play("hit"); this.shake();
        m.x = dir > 0 ? bx + half + R + 0.05 : bx - half - R - 0.05;
      }
    }
    // Gems.
    for (let i = ri - 1; i <= ri + 1; i++) {
      const row = this.rows[i]; if (!row) continue;
      for (const g of row.gems) {
        if (g.got) continue;
        const gy = g.air ? 2.4 : 0.9;
        if (Math.hypot(m.x - (g.c - 3) * T, m.z - i * T, m.y - gy) < 1.0) { g.got = true; this.gems++; this.addScore(50); audioManager.play("coin"); }
      }
    }
    // Distance score.
    const dist = Math.floor(m.z / T);
    if (dist > this.best) { this.addScore((dist - this.best) * 2); this.best = dist; }
    while (this.rows.length < ri + 70) this._genRow();
    this.trail.push([m.x, m.y, m.z]); if (this.trail.length > 14) this.trail.shift();
    this._hud();
  }

  _barX(bar) { return Math.sin(this.time * bar.speed + bar.phase) * 3.2; }

  _respawn() {
    if (this.lives <= 0) {
      return this.endGame({ result: "score", score: this.score, message: `You rolled ${this.best * T} m and picked up ${this.gems} gems.`, extraStats: [{ label: "Distance", value: `${this.best * T} m` }, { label: "Gems", value: this.gems }] });
    }
    // Back to the last row you stood on, at its nearest solid cell.
    let i = this.safe; while (i > 0 && !this.rows[i].cells.some(v => v === 1)) i--;
    const row = this.rows[i], cols = row.cells.map((v, c) => v === 1 ? c : -1).filter(c => c >= 0);
    const c = cols.reduce((a, b) => Math.abs(b - 3) < Math.abs(a - 3) ? b : a, cols[0]);
    Object.assign(this.m, { x: (c - 3) * T, y: R + 0.5, z: i * T, vx: 0, vy: 0, vz: this.cfg.v0 * 0.7 });
    this.trail = [];
  }

  _hud() { this.setHud({ Distance: `${this.best * T} m`, Gems: this.gems, Lives: "●".repeat(Math.max(0, this.lives)) || "—" }); }

  // ---- render ------------------------------------------------------------
  onRender() {
    if (!this.canPlay || !this.m) return;
    const e = this.engine, m = this.m;
    const cz = m.z - 7.2, cy = Math.max(m.y, 0) * 0.6 + 4.2;
    e.camera.fov = 62;
    e.camera.pos = [m.x * 0.7, cy, cz];
    e.camera.target = [m.x * 0.85, Math.max(m.y, -1) * 0.5 + 0.4, m.z + 6];
    e.beginFrame();
    for (const s of this.stars) e.draw("star", { pos: [s[0] + m.x * 0.5, s[1], m.z + s[2] - 40], color: "#ffffff", emissive: 1, scale: [2, 2, 2] });
    const ri = Math.round(m.z / T);
    for (let i = Math.max(0, ri - 5); i < Math.min(this.rows.length, ri + 46); i++) {
      const row = this.rows[i];
      for (let c = 0; c < COLS; c++) {
        const v = row.cells[c]; if (!v) continue;
        const x = (c - 3) * T, z = i * T;
        const pad = v === 2;
        const pulse = pad ? 0.6 + Math.sin(this.time * 8) * 0.25 : 0.12;
        e.draw("tile", { pos: [x, -0.2, z], color: pad ? "#ff8a2a" : ((i + c) % 2 ? shadeHex(row.pal[0], 0.62) : shadeHex(row.pal[0], 0.42)), texture: "tile", emissive: pulse });
        // Glowing rims on open edges.
        if (!row.cells[c - 1]) e.draw("edge", { pos: [x - T * 0.48, 0.02, z], rot: [0, Math.PI / 2, 0], color: row.pal[0], emissive: 1 });
        if (!row.cells[c + 1]) e.draw("edge", { pos: [x + T * 0.48, 0.02, z], rot: [0, Math.PI / 2, 0], color: row.pal[0], emissive: 1 });
        const nxt = this.rows[i + 1]; if (!nxt?.cells[c]) e.draw("edge", { pos: [x, 0.02, z + T * 0.48], color: row.pal[0], emissive: 1 });
      }
      if (row.bar) {
        const bx = this._barX(row.bar);
        e.draw("bar", { pos: [bx, 0.35, i * T], scale: [row.bar.len, 1, 1], color: "#b04bff", emissive: 0.55 });
        e.draw("post", { pos: [-7.5, 0.4, i * T], scale: [1, 1.2, 1], color: "#5a2a8a" });
        e.draw("post", { pos: [7.5, 0.4, i * T], scale: [1, 1.2, 1], color: "#5a2a8a" });
      }
      for (const g of row.gems) {
        if (g.got) continue;
        const y = (g.air ? 2.4 : 0.9) + Math.sin(this.time * 3 + i) * 0.12;
        const rot = [0, this.time * 2.5 + i, 0];
        e.draw("gem", { pos: [(g.c - 3) * T, y + 0.25, i * T], rot, color: "#5affd8", emissive: 0.7 });
        e.draw("gem", { pos: [(g.c - 3) * T, y - 0.25, i * T], rot: [Math.PI, -rot[1], 0], color: "#2ab8ff", emissive: 0.6 });
      }
    }
    // Trail.
    this.trail.forEach((p, k) => e.draw("star", { pos: p, scale: [1 + k * 0.25, 1 + k * 0.25, 1 + k * 0.25], color: "#9fd4ff", emissive: 1, alpha: k / this.trail.length * 0.5 }));
    if (this._cellAt(m.x, m.z) && m.y > -0.2) e.shadow(m.x, m.z, R * 1.1, { y: 0.01, alpha: clamp(0.55 - m.y * 0.1, 0.1, 0.55) });
    e.draw("ball", { pos: [m.x, m.y, m.z], rot: [m.rx, 0, m.rz], texture: "marble", color: "#ffffff", emissive: 0.1 });
    this._overlay();
  }

  _overlay() {
    const g = this.hx, W = this.viewW, H = this.viewH; if (!g) return;
    g.clearRect(0, 0, W, H);
    const sp = this.m.vz;
    // Speed gauge.
    g.save(); g.translate(W - 70, H - 60);
    g.strokeStyle = "rgba(255,255,255,.15)"; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 36, Math.PI * 0.8, Math.PI * 2.2); g.stroke();
    const f = clamp(sp / 32, 0, 1);
    const gr = g.createLinearGradient(-36, 0, 36, 0); gr.addColorStop(0, "#3ad6ff"); gr.addColorStop(1, "#ff4fd8");
    g.strokeStyle = gr; g.beginPath(); g.arc(0, 0, 36, Math.PI * 0.8, Math.PI * (0.8 + 1.4 * f)); g.stroke();
    g.fillStyle = "#fff"; g.font = "800 18px system-ui, sans-serif"; g.textAlign = "center"; g.fillText(Math.round(sp * 3.6), 0, 6);
    g.font = "600 10px system-ui, sans-serif"; g.fillStyle = "rgba(255,255,255,.6)"; g.fillText("km/h", 0, 20);
    g.restore();
    for (let i = 0; i < 3; i++) {
      g.fillStyle = i < this.lives ? "#9fd4ff" : "rgba(255,255,255,.15)";
      g.beginPath(); g.arc(24 + i * 22, H - 28, 8, 0, 7); g.fill();
    }
    if (this.fallT > 0 && this.lives > 0) { g.fillStyle = "rgba(255,90,110,.9)"; g.font = "900 28px system-ui, sans-serif"; g.textAlign = "center"; g.fillText("Fell off!", W / 2, H * 0.4); }
  }
}

function shadeHex(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * f), g = Math.round(((n >> 8) & 255) * f), b = Math.round((n & 255) * f);
  return "#" + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

export default MarbleRush3DGame;
