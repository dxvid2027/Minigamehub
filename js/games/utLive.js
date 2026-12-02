// ==========================================================================
// Ultimate Squad — live online matches.
//
// Two players meet in a relay room (worker/index.js, LiveRoom). The host's
// browser runs the real match with the Golden Goal engine; the guest's
// controls arrive as an input object the engine reads like a joystick. The
// host sends a snapshot of the pitch 20 times a second; the guest shows them
// 100 ms behind real time, blended, so movement stays smooth.
// ==========================================================================

/** The guest's controls on the host: looks like an InputController. */
export class RemoteInput {
  constructor() { this.ax = { x: 0, y: 0 }; this.virtual = { a: false, b: false }; this.taps = { a: 0, b: 0 }; this.seen = { a: 0, b: 0 }; this.t = 0; }
  axes() { return this.ax; }
  isDown() { return false; }
  consumePressed() { return false; }
  consumeTap(n) { if (this.taps[n] > 0) { this.taps[n]--; return true; } return false; }
  feed(m) {
    const cl = (v) => Math.max(-1, Math.min(1, Number(v) || 0));
    this.ax = { x: cl(m.x), y: cl(m.y) };
    this.virtual.a = !!m.a; this.virtual.b = !!m.b;
    for (const k of ["a", "b"]) {
      const n = Number(m["t" + k]) || 0;
      if (n > this.seen[k]) { this.taps[k] += Math.min(3, n - this.seen[k]); this.seen[k] = n; }
    }
    this.t = performance.now();
  }
}

/** Reads the local controls into a message for the host. */
export function readControls(input, state) {
  const ax = input.axes();
  const a = input.isDown("Space", "KeyJ") || !!input.virtual.a;
  const b = input.isDown("KeyK", "KeyX", "KeyL") || !!input.virtual.b;
  if (input.consumePressed("Space") | input.consumePressed("KeyJ") | input.consumeTap("a")) state.ta++;
  if (input.consumePressed("KeyK") | input.consumePressed("KeyX") | input.consumePressed("KeyL") | input.consumeTap("b")) state.tb++;
  return { t: "in", x: Math.round(ax.x * 100) / 100, y: Math.round(ax.y * 100) / 100, a, b, ta: state.ta, tb: state.tb };
}

/**
 * One connection to a live room.
 *   onMsg(msg)  — every message from the room or the other player
 */
export class LiveSession {
  constructor({ room, pid, name, want, onMsg }) {
    this.room = room; this.pid = pid; this.name = name; this.want = want; this.onMsg = onMsg;
    this.closed = false;
    this.connect();
  }
  connect() {
    const proto = location.protocol === "https:" ? "wss" : "ws";
    const q = new URLSearchParams({ room: this.room, pid: this.pid, name: this.name });
    if (this.want) q.set("want", this.want);
    const ws = new WebSocket(`${proto}://${location.host}/api/live/ws?${q}`);
    this.ws = ws;
    ws.onmessage = (e) => { try { this.onMsg(JSON.parse(e.data)); } catch { /* ignore bad frames */ } };
    ws.onclose = () => { if (!this.closed) this.onMsg({ t: "disconnected" }); };
    ws.onerror = () => {};
    clearInterval(this.ping);
    this.ping = setInterval(() => this.send({ t: "ping" }), 20000);
  }
  send(m) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }
  close() { this.closed = true; clearInterval(this.ping); try { this.ws?.close(); } catch { /* fine */ } }
}

/** Keeps the last few snapshots and finds the pair to blend for a time. */
export class SnapBuffer {
  constructor(delay = 100) { this.list = []; this.delay = delay; }
  push(s) { this.list.push({ at: performance.now(), s }); if (this.list.length > 30) this.list.shift(); }
  sample(now = performance.now()) {
    const L = this.list;
    if (!L.length) return null;
    const t = now - this.delay;
    for (let i = L.length - 1; i > 0; i--) {
      if (L[i - 1].at <= t) {
        const a = L[i - 1], b = L[i];
        return { a: a.s, b: b.s, f: Math.max(0, Math.min(1, (t - a.at) / ((b.at - a.at) || 1))) };
      }
    }
    return { a: L[0].s, b: L[0].s, f: 1 };
  }
  get last() { return this.list[this.list.length - 1]?.s || null; }
}
