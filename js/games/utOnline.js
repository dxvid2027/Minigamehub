// ==========================================================================
// Ultimate Squad — the Online Rivals API client.
//
// Talks to the Worker at /api/ut/* (worker/index.js). Your club registers
// once and gets an id and a secret token, kept in your save; the token is
// what lets only you update your squad and report your results.
// ==========================================================================
const BASE = "/api/ut";

async function call(path, { method = "GET", body, timeout = 8000 } = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(BASE + path, {
      method, signal: ctrl.signal,
      headers: body ? { "content-type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const type = res.headers.get("content-type") || "";
    if (!type.includes("application/json")) throw Object.assign(new Error("offline"), { code: "offline" });
    const data = await res.json();
    if (!res.ok) throw Object.assign(new Error(data.error || "error"), { code: data.error || "error" });
    return data;
  } catch (e) {
    if (e.name === "AbortError" || e instanceof TypeError) throw Object.assign(new Error("offline"), { code: "offline" });
    throw e;
  } finally { clearTimeout(t); }
}

export const online = {
  ping: () => call("/ping", { timeout: 4000 }),
  register: (name, kit) => call("/register", { method: "POST", body: { name, kit } }),
  squad: (auth, squad) => call("/squad", { method: "POST", body: { ...auth, ...squad } }),
  find: (auth) => call("/find", { method: "POST", body: auth }),
  result: (auth, ticket, gf, ga) => call("/result", { method: "POST", body: { ...auth, ticket, gf, ga } }),
  me: (auth) => call(`/me?id=${encodeURIComponent(auth.id)}&token=${encodeURIComponent(auth.token)}`),
  leaderboard: () => call("/leaderboard"),
};

/** Rivals ranks by rating. */
export const RIVAL_RANKS = [
  { name: "Rookie", min: 0, icon: "🟤" }, { name: "Challenger", min: 1050, icon: "⚪" },
  { name: "Pro", min: 1150, icon: "🟡" }, { name: "Elite", min: 1300, icon: "🔷" },
  { name: "Champion", min: 1450, icon: "💎" }, { name: "Legend", min: 1600, icon: "👑" },
];
export const rivalRank = (sr) => [...RIVAL_RANKS].reverse().find(r => sr >= r.min);
