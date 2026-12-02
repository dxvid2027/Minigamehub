// ==========================================================================
// MegaPlay Hub — Cloudflare Worker.
//
// The site itself is static and served straight from the assets binding.
// Only /api/* reaches this script (see run_worker_first in wrangler.jsonc).
//
//   /api/ut/*   Ultimate Squad Online Rivals — one Durable Object ("global")
//               with a SQLite database of every club's squad, rivals rating
//               and record, matchmaking tickets and the leaderboard.
// ==========================================================================
import { DurableObject } from "cloudflare:workers";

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
