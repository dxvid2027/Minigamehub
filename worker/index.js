// ==========================================================================
// MegaPlay Hub — Cloudflare Worker.
//
// The site itself is static and served straight from the assets binding.
// Only /api/* reaches this script (see run_worker_first in wrangler.jsonc).
//
//   /api/chess/* Online chess — quick-match lobby and one room per game.
//   /api/live/*  Live football — lobby and a relay room per match.
//   /api/ut/*   Ultimate Squad Online Rivals — one Durable Object ("global")
//               with a SQLite database of every club's squad, rivals rating
//               and record, matchmaking tickets and the leaderboard.
// ==========================================================================
import { DurableObject } from "cloudflare:workers";
import { _internals as ENGINE } from "../js/games/chessEngine.js";

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
});

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/ut/")) {
      const stub = env.UT_LEAGUE.get(env.UT_LEAGUE.idFromName("global"));
      return stub.fetch(request);
    }
    if (url.pathname === "/api/chess/ws") {
      const room = (url.searchParams.get("room") || "").toUpperCase();
      if (!/^[A-Z0-9]{5}$/.test(room)) return json({ error: "room" }, 400);
      return env.CHESS_ROOM.get(env.CHESS_ROOM.idFromName(room)).fetch(request);
    }
    if (url.pathname.startsWith("/api/chess/")) return env.CHESS_LOBBY.get(env.CHESS_LOBBY.idFromName("lobby")).fetch(request);
    if (url.pathname === "/api/live/ws") {
      const room = (url.searchParams.get("room") || "").toUpperCase();
      if (!/^[A-Z0-9]{5}$/.test(room)) return json({ error: "room" }, 400);
      return env.LIVE_ROOM.get(env.LIVE_ROOM.idFromName(room)).fetch(request);
    }
    // Live football matchmaking reuses the lobby, in its own instance.
    if (url.pathname.startsWith("/api/live/")) return env.CHESS_LOBBY.get(env.CHESS_LOBBY.idFromName("live")).fetch(request);
    if (url.pathname.startsWith("/api/")) return json({ error: "not_found" }, 404);
    return env.ASSETS.fetch(request);
  },
};

// --- Ultimate Squad league -------------------------------------------------
const MAX_PID = 5000;
const FORMATIONS = ["4-3-3", "4-4-2", "4-2-3-1", "3-5-2", "4-1-2-1-2"];
const BAD = ["fuck", "shit", "bitch", "cunt", "nazi", "hitler", "nigg", "hure", "fotze", "wichser", "schlampe", "arschloch", "hurensohn"];
const START_SR = 1000;

function cleanName(raw) {
  let n = String(raw || "").replace(/[\u0000-\u001f\u007f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 20);
  const low = n.toLowerCase().replace(/[^a-zäöüß]/g, "");
  if (n.length < 2 || BAD.some(b => low.includes(b)) || /https?:|www\.|@/.test(n.toLowerCase())) n = "";
  return n;
}
const int = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : null);
const rid = (bytes = 16) => [...crypto.getRandomValues(new Uint8Array(bytes))].map(b => b.toString(16).padStart(2, "0")).join("");

export class UTLeague extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS clubs (
        id TEXT PRIMARY KEY, token TEXT NOT NULL, name TEXT NOT NULL, kit INTEGER DEFAULT 0,
        formation TEXT DEFAULT '4-3-3', xi TEXT DEFAULT '[]', rating INTEGER DEFAULT 0, chem INTEGER DEFAULT 0,
        sr INTEGER DEFAULT ${START_SR}, w INTEGER DEFAULT 0, d INTEGER DEFAULT 0, l INTEGER DEFAULT 0,
        gf INTEGER DEFAULT 0, ga INTEGER DEFAULT 0, defw INTEGER DEFAULT 0, defd INTEGER DEFAULT 0, defl INTEGER DEFAULT 0,
        created INTEGER, updated INTEGER
      );
      CREATE INDEX IF NOT EXISTS clubs_sr ON clubs(sr);
      CREATE TABLE IF NOT EXISTS tickets (
        ticket TEXT PRIMARY KEY, club TEXT NOT NULL, opp TEXT NOT NULL, opp_sr INTEGER NOT NULL, ts INTEGER NOT NULL, used INTEGER DEFAULT 0
      );
    `);
  }

  _club(id, token) {
    if (typeof id !== "string" || typeof token !== "string") return null;
    const row = this.sql.exec("SELECT * FROM clubs WHERE id = ?", id).toArray()[0];
    return row && row.token === token ? row : null;
  }
  _rank(sr) { return this.sql.exec("SELECT COUNT(*) AS n FROM clubs WHERE sr > ? AND rating > 0", sr).one().n + 1; }
  _public(r) {
    return { id: r.id, name: r.name, kit: r.kit, formation: r.formation, xi: JSON.parse(r.xi), rating: r.rating, chem: r.chem, sr: r.sr, w: r.w, d: r.d, l: r.l };
  }

  async fetch(request) {
    const url = new URL(request.url);
    const route = url.pathname.replace("/api/ut/", "");
    let body = {};
    if (request.method === "POST") { try { body = await request.json(); } catch { return json({ error: "bad_json" }, 400); } }
    const now = Date.now();
    try {
      switch (`${request.method} ${route}`) {
        case "GET ping": return json({ ok: true, clubs: this.sql.exec("SELECT COUNT(*) AS n FROM clubs").one().n });

        case "POST register": {
          const name = cleanName(body.name) || `Club ${rid(2).toUpperCase()}`;
          const id = rid(8), token = rid(16);
          this.sql.exec("INSERT INTO clubs (id, token, name, kit, created, updated) VALUES (?, ?, ?, ?, ?, ?)", id, token, name, int(body.kit, 0, 9) ?? 0, now, now);
          return json({ id, token, name, sr: START_SR });
        }

        case "POST squad": {
          const c = this._club(body.id, body.token);
          if (!c) return json({ error: "auth" }, 401);
          const xi = Array.isArray(body.xi) ? body.xi.map(v => int(v, 0, MAX_PID)) : [];
          if (xi.length !== 11 || xi.some(v => v === null)) return json({ error: "bad_xi" }, 400);
          const formation = FORMATIONS.includes(body.formation) ? body.formation : "4-3-3";
          const name = cleanName(body.name) || c.name;
          this.sql.exec("UPDATE clubs SET name = ?, kit = ?, formation = ?, xi = ?, rating = ?, chem = ?, updated = ? WHERE id = ?",
            name, int(body.kit, 0, 9) ?? c.kit, formation, JSON.stringify(xi), int(body.rating, 40, 99) ?? 0, int(body.chem, 0, 33) ?? 0, now, c.id);
          return json({ ok: true, name, sr: c.sr, rank: this._rank(c.sr) });
        }

        case "POST find": {
          const c = this._club(body.id, body.token);
          if (!c) return json({ error: "auth" }, 401);
          // Someone near your rivals rating, widening the window if needed;
          // squads seen in the last 60 days only.
          let opp = null;
          for (const win of [120, 250, 500, 5000]) {
            const rows = this.sql.exec(
              "SELECT * FROM clubs WHERE id != ? AND rating > 0 AND updated > ? AND sr BETWEEN ? AND ? ORDER BY RANDOM() LIMIT 1",
              c.id, now - 60 * 86400000, c.sr - win, c.sr + win).toArray();
            if (rows.length) { opp = rows[0]; break; }
          }
          const ticket = rid(12);
          // No one else yet: a house bot at your level keeps the ladder moving.
          const oppSr = opp ? opp.sr : c.sr;
          this.sql.exec("INSERT INTO tickets (ticket, club, opp, opp_sr, ts) VALUES (?, ?, ?, ?, ?)", ticket, c.id, opp ? opp.id : "bot", oppSr, now);
          this.sql.exec("DELETE FROM tickets WHERE ts < ?", now - 86400000);
          return json({ ticket, opp: opp ? this._public(opp) : null, botSr: opp ? null : oppSr });
        }

        case "POST result": {
          const c = this._club(body.id, body.token);
          if (!c) return json({ error: "auth" }, 401);
          const t = this.sql.exec("SELECT * FROM tickets WHERE ticket = ? AND club = ?", String(body.ticket || ""), c.id).toArray()[0];
          if (!t || t.used) return json({ error: "ticket" }, 400);
          if (now - t.ts > 2 * 3600000) return json({ error: "expired" }, 400);
          if (now - t.ts < 3000) return json({ error: "too_fast" }, 400);
          const gf = int(body.gf, 0, 20), ga = int(body.ga, 0, 20);
          if (gf === null || ga === null) return json({ error: "bad_score" }, 400);
          const score = gf > ga ? 1 : gf === ga ? 0.5 : 0;
          const expected = 1 / (1 + Math.pow(10, (t.opp_sr - c.sr) / 400));
          const games = c.w + c.d + c.l;
          const k = games < 10 ? 40 : 28;
          const delta = Math.round(k * (score - expected));
          const sr = Math.max(0, c.sr + delta);
          const col = score === 1 ? "w" : score === 0.5 ? "d" : "l";
          this.sql.exec(`UPDATE clubs SET sr = ?, ${col} = ${col} + 1, gf = gf + ?, ga = ga + ? WHERE id = ?`, sr, gf, ga, c.id);
          if (t.opp !== "bot") {
            // The defending squad keeps a record of how it held up.
            const dcol = score === 1 ? "defl" : score === 0.5 ? "defd" : "defw";
            this.sql.exec(`UPDATE clubs SET ${dcol} = ${dcol} + 1 WHERE id = ?`, t.opp);
          }
          this.sql.exec("UPDATE tickets SET used = 1 WHERE ticket = ?", t.ticket);
          return json({ sr, delta, rank: this._rank(sr) });
        }

        case "GET me": {
          const c = this._club(url.searchParams.get("id"), url.searchParams.get("token"));
          if (!c) return json({ error: "auth" }, 401);
          return json({ ...this._public(c), gf: c.gf, ga: c.ga, defw: c.defw, defd: c.defd, defl: c.defl, rank: this._rank(c.sr), total: this.sql.exec("SELECT COUNT(*) AS n FROM clubs WHERE rating > 0").one().n });
        }

        case "GET leaderboard": {
          const top = this.sql.exec("SELECT id, name, kit, sr, rating, w, d, l FROM clubs WHERE rating > 0 ORDER BY sr DESC, w DESC LIMIT 50").toArray();
          return json({ top });
        }
      }
      return json({ error: "not_found" }, 404);
    } catch (err) {
      return json({ error: "server", message: String(err?.message || err).slice(0, 200) }, 500);
    }
  }
}

// ==========================================================================
// Online chess — a lobby for quick matches and one Durable Object per game
// room. Players talk to their room over a WebSocket; the room checks every
// move with the same engine the AI uses, so nobody can play an illegal one.
// ==========================================================================

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const roomCode = () => [...crypto.getRandomValues(new Uint8Array(5))].map(b => CODE_CHARS[b % CODE_CHARS.length]).join("");
const PROMO = { q: 5, r: 4, b: 3, n: 2 };

function startPos() {
  const back = ["r", "n", "b", "q", "k", "b", "n", "r"];
  const board = Array.from({ length: 8 }, () => Array(8).fill(null));
  for (let c = 0; c < 8; c++) {
    board[0][c] = { type: back[c], color: "b", moved: false }; board[1][c] = { type: "p", color: "b", moved: false };
    board[6][c] = { type: "p", color: "w", moved: false }; board[7][c] = { type: back[c], color: "w", moved: false };
  }
  return ENGINE.Pos.fromGame(board, "w", null);
}

/** Replays a game; returns the position, or null at the first illegal move. */
function replay(moves) {
  const pos = startPos();
  const seen = new Map();
  let half = 0;
  const key = () => Array.from(pos.b).join(",") + pos.side + pos.castle + pos.ep;
  seen.set(key(), 1);
  for (const uci of moves) {
    const legal = pos.legal();
    const base = legal.find(m => ENGINE.uciOf(m) === uci.slice(0, 4) && (!m.promo || true));
    if (!base) return null;
    const m = base.promo ? { ...base, promo: PROMO[uci[4] || "q"] || 5 } : base;
    const pawn = (pos.b[m.f] & 7) === 1;
    half = m.cap || pawn ? 0 : half + 1;
    pos.make(m);
    const k = key(); seen.set(k, (seen.get(k) || 0) + 1);
  }
  return { pos, half, reps: seen.get(key()) || 1 };
}

/** Game over? Checkmate, stalemate, 50 moves, threefold, bare kings. */
function verdict(r) {
  const { pos } = r;
  const us = pos.side;
  if (!pos.legal().length) return pos.inCheck(us) ? { winner: us ? "w" : "b", reason: "checkmate" } : { winner: null, reason: "stalemate" };
  if (r.half >= 100) return { winner: null, reason: "the fifty-move rule" };
  if (r.reps >= 3) return { winner: null, reason: "threefold repetition" };
  let minor = 0, major = 0;
  for (let s = 21; s < 99; s++) { const x = pos.b[s]; if (!x || x === 7) continue; const t = x & 7; if (t === 1 || t === 4 || t === 5) major++; else if (t === 2 || t === 3) minor++; }
  if (!major && minor <= 1) return { winner: null, reason: "insufficient material" };
  return null;
}

export class ChessLobby extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.waiting = null; this.matched = new Map(); }
  async fetch(request) {
    const url = new URL(request.url);
    const body = request.method === "POST" ? await request.json().catch(() => ({})) : {};
    const pid = String(body.pid || "").slice(0, 40), name = cleanName(body.name) || "Player";
    const now = Date.now();
    if (url.pathname.endsWith("/create")) return json({ room: roomCode() });
    if (!pid) return json({ error: "pid" }, 400);
    if (url.pathname.endsWith("/cancel")) { if (this.waiting?.pid === pid) this.waiting = null; return json({ ok: true }); }
    // quick
    const done = this.matched.get(pid);
    if (done) { this.matched.delete(pid); return json(done); }
    const w = this.waiting;
    if (w && w.pid !== pid && now - w.ts < 20000) {
      this.waiting = null;
      this.matched.set(w.pid, { room: w.room, color: "w", opp: name });
      return json({ room: w.room, color: "b", opp: w.name });
    }
    if (w && w.pid === pid) { w.ts = now; return json({ wait: true }); }
    this.waiting = { pid, name, room: roomCode(), ts: now };
    return json({ wait: true });
  }
}

export class ChessRoom extends DurableObject {
  async _state() { return (await this.ctx.storage.get("g")) || { players: { w: null, b: null }, moves: [], status: "waiting", result: null, rematch: {}, created: Date.now() }; }
  async _put(g) { await this.ctx.storage.put("g", g); }
  _online(pid, closing) { return this.ctx.getWebSockets(pid).some(w => w !== closing && w.readyState === 1); }

  async _broadcast(g, closing = null) {
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === closing) continue;
      const [pid] = this.ctx.getTags(ws);
      const you = g.players.w?.pid === pid ? "w" : g.players.b?.pid === pid ? "b" : "s";
      const pub = (p) => (p ? { name: p.name, online: this._online(p.pid, closing) } : null);
      try { ws.send(JSON.stringify({ t: "state", you, white: pub(g.players.w), black: pub(g.players.b), moves: g.moves, status: g.status, result: g.result, rematch: g.rematch })); } catch { /* closed */ }
    }
  }

  async fetch(request) {
    if (request.headers.get("Upgrade") !== "websocket") return json({ error: "websocket" }, 426);
    const url = new URL(request.url);
    const pid = String(url.searchParams.get("pid") || "").slice(0, 40);
    const name = cleanName(url.searchParams.get("name")) || "Player";
    const want = url.searchParams.get("want");
    if (!pid) return json({ error: "pid" }, 400);
    const g = await this._state();
    const seat = (c) => { g.players[c] = { pid, name }; };
    if (g.players.w?.pid !== pid && g.players.b?.pid !== pid) {
      if ((want === "w" || want === "b") && !g.players[want]) seat(want);
      else if (!g.players.w) seat("w");
      else if (!g.players.b) seat("b");
      // otherwise: a spectator
    }
    if (g.players.w && g.players.b && g.status === "waiting") g.status = "playing";
    await this._put(g);
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1], [pid]);
    await this._broadcast(g);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async webSocketMessage(ws, raw) {
    let msg; try { msg = JSON.parse(raw); } catch { return; }
    const [pid] = this.ctx.getTags(ws);
    const g = await this._state();
    const me = g.players.w?.pid === pid ? "w" : g.players.b?.pid === pid ? "b" : null;
    if (msg.t === "ping") { ws.send(JSON.stringify({ t: "pong" })); return; }
    if (!me) return;
    if (msg.t === "move" && g.status === "playing") {
      const turn = g.moves.length % 2 === 0 ? "w" : "b";
      const uci = String(msg.uci || "");
      if (turn !== me || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) { ws.send(JSON.stringify({ t: "error", error: "not_your_move" })); return; }
      const r = replay([...g.moves, uci]);
      if (!r) { ws.send(JSON.stringify({ t: "error", error: "illegal" })); await this._broadcast(g); return; }
      g.moves.push(uci);
      const v = verdict(r);
      if (v) { g.status = "over"; g.result = v; }
    } else if (msg.t === "resign" && g.status === "playing") {
      g.status = "over"; g.result = { winner: me === "w" ? "b" : "w", reason: "resignation" };
    } else if (msg.t === "rematch" && g.status === "over") {
      g.rematch[me] = true;
      if (g.rematch.w && g.rematch.b) {
        // Colours swap for the return game.
        g.players = { w: g.players.b, b: g.players.w };
        g.moves = []; g.status = "playing"; g.result = null; g.rematch = {};
      }
    } else return;
    await this._put(g);
    await this._broadcast(g);
  }

  async webSocketClose(ws) { try { ws.close(); } catch { /* already closed */ } const g = await this._state(); await this._broadcast(g, ws); }
  async webSocketError(ws) { const g = await this._state(); await this._broadcast(g, ws); }
}

// ==========================================================================
// Live football — a relay room per match. The host's browser runs the
// match and sends snapshots; the guest sends its controls. The room only
// seats the two players and passes messages between them.
// ==========================================================================
export class LiveRoom extends DurableObject {
  _seat(ws) { return this.ctx.getTags(ws)[1]; }
  _peers() { return this.ctx.getWebSockets().filter(w => w.readyState === 1); }

  _announce() {
    const socks = this._peers();
    const host = socks.find(w => this._seat(w) === "h"), guest = socks.find(w => this._seat(w) === "g");
    for (const w of socks) {
      try {
        w.send(JSON.stringify({ t: "seat", you: this._seat(w), host: host ? this.ctx.getTags(host)[2] : null, guest: guest ? this.ctx.getTags(guest)[2] : null, ready: !!(host && guest) }));
      } catch { /* closed */ }
    }
  }

  async fetch(request) {
    if (request.headers.get("Upgrade") !== "websocket") return json({ error: "websocket" }, 426);
    const url = new URL(request.url);
    const pid = String(url.searchParams.get("pid") || "").slice(0, 40);
    const name = cleanName(url.searchParams.get("name")) || "Player";
    if (!pid) return json({ error: "pid" }, 400);
    const socks = this._peers();
    // Same player reconnecting keeps their seat; otherwise first in hosts.
    const mine = socks.find(w => this.ctx.getTags(w)[0] === pid);
    let seat = mine ? this._seat(mine) : null;
    if (mine) { try { mine.close(1000, "replaced"); } catch { /* fine */ } }
    if (!seat) {
      const taken = new Set(socks.map(w => this._seat(w)));
      const want = url.searchParams.get("want") === "g" ? "g" : url.searchParams.get("want") === "h" ? "h" : null;
      seat = want && !taken.has(want) ? want : !taken.has("h") ? "h" : !taken.has("g") ? "g" : null;
    }
    if (!seat) return json({ error: "full" }, 409);
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1], [pid, seat, name]);
    this._announce();
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== "string" || raw.length > 20000) return;
    if (raw === '{"t":"ping"}') { ws.send('{"t":"pong"}'); return; }
    const seat = this._seat(ws);
    for (const w of this._peers()) if (w !== ws && this._seat(w) !== seat) { try { w.send(raw); } catch { /* closed */ } }
  }

  async webSocketClose(ws) {
    try { ws.close(); } catch { /* already closed */ }
    for (const w of this._peers()) if (w !== ws) { try { w.send(JSON.stringify({ t: "left", seat: this._seat(ws) })); } catch { /* closed */ } }
  }
  async webSocketError(ws) { return this.webSocketClose(ws); }
}
