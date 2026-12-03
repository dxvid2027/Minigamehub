// ==========================================================================
// Ultimate Squad — PlayStyles.
//
// Every card gets up to four PlayStyles from what it is good at (its stats,
// its position and the tags in the roster). The very best get PlayStyles+,
// the elite version of the same trait. On the pitch each PlayStyle lifts the
// stat it is about: +2 for a PlayStyle, +5 for a PlayStyle+.
// ==========================================================================

/**
 * stat:  the card stat that decides it
 * lift:  the match stats it improves (pac sho pas dri def)
 * pos:   positions that can have it (null = all outfield)
 * tag:   roster tag that makes it more likely
 */
export const PLAYSTYLES = {
  rapid:      { name: "Rapid", icon: "⚡", stat: "PAC", lift: ["pac"], tag: "f", desc: "Faster at full sprint." },
  quickstep:  { name: "Quick Step", icon: "👟", stat: "PAC", lift: ["pac", "dri"], tag: "f", pos: ["LW", "RW", "LM", "RM", "ST", "CAM", "LB", "RB"], desc: "Explosive first steps." },
  finesse:    { name: "Finesse Shot", icon: "🎯", stat: "SHO", lift: ["sho"], tag: "k", pos: ["ST", "LW", "RW", "CAM", "CM", "LM", "RM"], desc: "Curled shots find the corners." },
  power:      { name: "Power Shot", icon: "💥", stat: "SHO", lift: ["sho"], tag: "s", pos: ["ST", "CAM", "CM", "LW", "RW"], desc: "Hits it hard from distance." },
  clinical:   { name: "Clinical", icon: "🧊", stat: "SHO", lift: ["sho"], tag: "k", pos: ["ST", "LW", "RW", "CAM"], desc: "Calm in front of goal." },
  incisive:   { name: "Incisive Pass", icon: "🔑", stat: "PAS", lift: ["pas"], tag: "p", desc: "Through balls that split defences." },
  tiki:       { name: "Tiki Taka", icon: "🔁", stat: "PAS", lift: ["pas", "dri"], tag: "p", pos: ["CM", "CDM", "CAM", "CB"], desc: "Quick, sharp short passing." },
  deadball:   { name: "Dead Ball", icon: "🧲", stat: "PAS", lift: ["pas", "sho"], tag: "p", pos: ["CAM", "CM", "LM", "RM", "LW", "RW", "LB", "RB"], desc: "Danger from every set piece." },
  technical:  { name: "Technical", icon: "✨", stat: "DRI", lift: ["dri"], tag: "d", desc: "Close control at any speed." },
  flair:      { name: "Flair", icon: "🎩", stat: "DRI", lift: ["dri", "pas"], tag: "d", pos: ["CAM", "LW", "RW", "ST", "CM"], desc: "Does the unexpected." },
  press:      { name: "Press Proven", icon: "🧱", stat: "DRI", lift: ["dri"], tag: "s", pos: ["CM", "CDM", "CB", "CAM"], desc: "Keeps the ball under pressure." },
  intercept:  { name: "Intercept", icon: "✋", stat: "DEF", lift: ["def"], tag: "w", pos: ["CB", "CDM", "LB", "RB", "CM"], desc: "Reads and cuts out passes." },
  anticipate: { name: "Anticipate", icon: "🧠", stat: "DEF", lift: ["def"], tag: "w", pos: ["CB", "CDM", "LB", "RB"], desc: "Clean tackles, first time." },
  bruiser:    { name: "Bruiser", icon: "🦬", stat: "PHY", lift: ["def", "dri"], tag: "s", desc: "Wins every physical duel." },
  aerial:     { name: "Aerial", icon: "🦅", stat: "PHY", lift: ["def", "sho"], tag: "s", pos: ["CB", "ST", "CDM"], desc: "Owns the air." },
  relentless: { name: "Relentless", icon: "🔋", stat: "PHY", lift: ["pac", "def"], tag: "w", pos: ["CM", "CDM", "LB", "RB", "LM", "RM"], desc: "Never stops running." },
  // Keepers
  footwork:   { name: "Footwork", icon: "🧤", stat: "REF", lift: ["dri"], gk: true, desc: "Acrobatic reflex saves." },
  farreach:   { name: "Far Reach", icon: "🖐️", stat: "DIV", lift: ["dri"], gk: true, desc: "Gets to shots in the corners." },
  rushout:    { name: "Rush Out", icon: "🏃", stat: "SPD", lift: ["pac"], gk: true, desc: "Sweeps behind the defence." },
  gkpass:     { name: "Deflector", icon: "🛡️", stat: "HAN", lift: ["def"], gk: true, desc: "Parries to safety." },
};
export const PS_IDS = Object.keys(PLAYSTYLES);

/**
 * Works out a card's PlayStyles and PlayStyles+ from its stats.
 * Returns { ps: [ids], psp: [ids] } — psp are the "+" ones (not repeated in ps).
 */
export function playstylesFor(p) {
  const st = p.stats, tags = p.tags || "";
  const special = p.type !== "base";
  const cands = [];
  for (const id of PS_IDS) {
    const d = PLAYSTYLES[id];
    if (!!d.gk !== !!p.gk) continue;
    if (d.pos && !d.pos.includes(p.pos)) continue;
    const v = st[d.stat];
    if (v == null) continue;
    // Tags push their PlayStyles up; a tiny id-based nudge breaks ties the
    // same way every time so twins of a stat don't all get the same style.
    const score = v + (d.tag && tags.includes(d.tag) ? 6 : 0) + ((p.name.length * 7 + id.length * 13) % 5) * 0.2;
    cands.push({ id, v, score });
  }
  cands.sort((a, b) => b.score - a.score);
  const max = p.ovr >= 86 ? 4 : p.ovr >= 80 ? 3 : p.ovr >= 72 ? 2 : 1;
  const plusMax = p.type === "legend" ? 2 : p.headliner ? 2 : p.ovr >= 88 ? 2 : p.ovr >= 84 || special ? 1 : 0;
  const ps = [], psp = [];
  for (const c of cands) {
    if (ps.length + psp.length >= max) break;
    if (c.v < 72) continue;
    // Similar PlayStyles (same stat) at most twice.
    const same = [...ps, ...psp].filter(id => PLAYSTYLES[id].stat === PLAYSTYLES[c.id].stat).length;
    if (same >= 2) continue;
    if (psp.length < plusMax && c.v >= (special ? 88 : 90)) psp.push(c.id); else ps.push(c.id);
  }
  return { ps, psp };
}

/** Stat lifts for the match engine: { pac, sho, pas, dri, def }. */
export function playstyleLift(p) {
  const out = { pac: 0, sho: 0, pas: 0, dri: 0, def: 0 };
  for (const id of p.ps || []) for (const k of PLAYSTYLES[id].lift) out[k] += 2;
  for (const id of p.psp || []) for (const k of PLAYSTYLES[id].lift) out[k] += 5;
  return out;
}
