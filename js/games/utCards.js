// ==========================================================================
// Ultimate Squad — card rendering.
//
// Cards are plain DOM: a tier-coloured frame, the rating and position, the
// nation flag and club crest (painted by the Golden Goal badge painter), a
// face drawn as inline SVG from the player's face data, the name, and the
// six stats. Three sizes: "sm" for the pitch, "md" for grids, "lg" for the
// detail view and pack reveals.
// ==========================================================================
import { el } from "../core/utils.js";
import { badgeURL } from "./goldenGoalData.js";
import { CLUB_BY_ID, NATION_BY_ID, OUTFIELD, GK_STATS, EVENT_THEMES, EVENT_VARIANTS } from "./utData.js";
import { PLAYSTYLES } from "./utPlaystyles.js";

/** A head-and-shoulders portrait, drawn from the face data. */
export function faceSVG(p, shirt = "#2a3150") {
  const f = p.face;
  const hair = f.hair, skin = f.skin;
  const shade = "rgba(0,0,0,0.18)";
  const hairPaths = {
    short: `<path d="M30 40c0-16 10-25 20-25s20 9 20 25c-3-7-9-11-20-11s-17 4-20 11z" fill="${hair}"/>`,
    buzz: `<path d="M31 38c1-14 9-21 19-21s18 7 19 21c-4-6-10-8-19-8s-15 2-19 8z" fill="${hair}" opacity=".75"/>`,
    curly: `<g fill="${hair}">${[30, 36, 42, 48, 54, 60, 66].map((x, i) => `<circle cx="${x + 2}" cy="${24 + (i % 2) * 3}" r="7"/>`).join("")}<circle cx="31" cy="34" r="6"/><circle cx="69" cy="34" r="6"/></g>`,
    long: `<path d="M27 58c-2-28 8-42 23-42s25 14 23 42c-3-12-4-22-8-26-5-2-10-3-15-3s-10 1-15 3c-4 4-5 14-8 26z" fill="${hair}"/>`,
    bald: `<path d="M33 30c4-8 10-12 17-12s13 4 17 12" fill="none" stroke="${shade}" stroke-width="2"/>`,
    mohawk: `<path d="M44 36c0-14 2-22 6-24 4 2 6 10 6 24z" fill="${hair}"/>`,
    side: `<path d="M30 40c0-17 10-25 21-25 12 0 20 8 19 22-6-7-14-9-25-8-6 1-11 5-15 11z" fill="${hair}"/>`,
    afro: `<circle cx="50" cy="30" r="22" fill="${hair}"/>`,
    bun: `<path d="M31 38c0-14 9-22 19-22s19 8 19 22c-4-6-10-9-19-9s-15 3-19 9z" fill="${hair}"/><circle cx="50" cy="13" r="7" fill="${hair}"/>`,
    fade: `<path d="M32 34c2-12 9-18 18-18s16 6 18 18c-5-5-11-7-18-7s-13 2-18 7z" fill="${hair}"/><path d="M31 40c0-4 1-6 2-7M69 40c0-4-1-6-2-7" stroke="${hair}" stroke-width="2" opacity=".5"/>`,
  };
  const beard = f.beard === "full"
    ? `<path d="M34 50c1 12 7 20 16 20s15-8 16-20c-3 5-7 7-16 7s-13-2-16-7z" fill="${hair}" opacity=".92"/>`
    : f.beard === "stubble" ? `<path d="M35 52c2 10 7 16 15 16s13-6 15-16c-4 4-9 5-15 5s-11-1-15-5z" fill="${hair}" opacity=".35"/>` : "";
  const brow = f.brow ? 2.2 : 1.6;
  const eyeY = 44 + f.eyes;
  return `<svg viewBox="0 0 100 100" class="utc-face" aria-hidden="true">
    <defs>
      <radialGradient id="sk${p.id}" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#000" stop-opacity=".16"/></radialGradient>
      <linearGradient id="sh${p.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient>
    </defs>
    <path d="M14 100c2-18 16-26 36-26s34 8 36 26z" fill="${shirt}"/>
    <path d="M14 100c2-18 16-26 36-26s34 8 36 26z" fill="url(#sh${p.id})"/>
    <path d="M24 92c3-5 6-8 9-9M76 92c-3-5-6-8-9-9" stroke="rgba(0,0,0,.18)" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M39 75l11 9 11-9" fill="none" stroke="rgba(255,255,255,.7)" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="64" cy="88" r="3" fill="rgba(255,255,255,.55)"/>
    <rect x="43" y="60" width="14" height="16" rx="5" fill="${skin}"/>
    <rect x="43" y="66" width="14" height="6" fill="${shade}"/>
    <ellipse cx="29.5" cy="46" rx="3.5" ry="6" fill="${skin}"/><ellipse cx="70.5" cy="46" rx="3.5" ry="6" fill="${skin}"/>
    <path d="M31 40c0-16 8-24 19-24s19 8 19 24v8c0 13-9 22-19 22s-19-9-19-22z" fill="${skin}"/>
    <path d="M31 40c0-16 8-24 19-24s19 8 19 24v8c0 13-9 22-19 22s-19-9-19-22z" fill="url(#sk${p.id})"/>
    <ellipse cx="39" cy="53" rx="4" ry="2.5" fill="#e0705a" opacity=".14"/><ellipse cx="61" cy="53" rx="4" ry="2.5" fill="#e0705a" opacity=".14"/>
    ${hairPaths[f.style] || hairPaths.short}
    <path d="M38 ${eyeY - 5}h8M54 ${eyeY - 5}h8" stroke="${hair}" stroke-width="${brow}" stroke-linecap="round"/>
    <ellipse cx="42" cy="${eyeY}" rx="3.2" ry="2.3" fill="#fff" opacity=".85"/><ellipse cx="58" cy="${eyeY}" rx="3.2" ry="2.3" fill="#fff" opacity=".85"/>
    <circle cx="42.4" cy="${eyeY + 0.2}" r="1.9" fill="#2a1d16"/><circle cx="58.4" cy="${eyeY + 0.2}" r="1.9" fill="#2a1d16"/>
    <circle cx="43" cy="${eyeY - 0.5}" r=".6" fill="#fff"/><circle cx="59" cy="${eyeY - 0.5}" r=".6" fill="#fff"/>
    <path d="M50 ${eyeY + 2}l-2 8h4" fill="none" stroke="${shade}" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M44 61c3 2 9 2 12 0" fill="none" stroke="rgba(90,40,30,.55)" stroke-width="1.8" stroke-linecap="round"/>
    ${beard}
    ${f.style !== "bald" && f.style !== "buzz" ? `<path d="M40 22c4-3 9-4 14-3" stroke="rgba(255,255,255,.22)" stroke-width="2.5" fill="none" stroke-linecap="round"/>` : `<path d="M41 24c4-3 10-3 14-1" stroke="rgba(255,255,255,.25)" stroke-width="2" fill="none" stroke-linecap="round"/>`}
  </svg>`;
}

const imgCache = new Map();
function badgeImg(team, cls) {
  if (!team) return el("span", { class: cls });
  return el("img", { class: cls, src: badgeURL(team), alt: "", draggable: "false" });
}

export const cardClass = (p) =>
  p.type === "event" ? `event ev-${p.theme} v-${p.variant || "star"}${p.headliner ? " head" : ""}` :
  p.type === "legend" ? "legend" : p.type === "inform" ? "inform" : `${p.tier}${p.rare ? " rare" : ""}`;

/**
 * A player card.
 *  size: "sm" | "md" | "lg"
 *  opts.chem   — 0..3 chemistry dots to show
 *  opts.badge  — small label in the corner, e.g. "NEW"
 *  opts.outPos — mark the player as out of position
 *  opts.asPos  — the slot's position: shown instead of the card's own when
 *                the player covers it as one of his other positions
 */
export function cardEl(p, size = "md", opts = {}) {
  const club = CLUB_BY_ID[p.club], nation = NATION_BY_ID[p.nation];
  const shirt = club?.home.shirt || "#2a3150";
  const card = el("div", { class: `utc ${size} ${cardClass(p)}${opts.outPos ? " outpos" : ""}`, "data-pid": p.id });
  const top = el("div", { class: "utc-top" }, [
    el("b", { class: "utc-ovr" }, String(p.ovr)),
    opts.asPos && opts.asPos !== p.pos && p.alt.includes(opts.asPos)
      ? el("span", { class: "utc-pos as", title: `${p.pos} playing ${opts.asPos}` }, opts.asPos)
      : el("span", { class: "utc-pos" }, p.pos),
    size !== "sm" ? badgeImg(nation, "utc-flag") : null,
    size !== "sm" ? badgeImg(club, "utc-crest") : null,
  ]);
  const face = el("div", { class: "utc-portrait" });
  face.innerHTML = faceSVG(p, shirt);
  const name = el("div", { class: "utc-name" }, size === "sm" ? p.short : p.short.length > 13 && size === "md" ? p.short.slice(0, 12) + "." : p.short);
  card.append(top, face, name);
  if (size !== "sm") {
    const keys = p.gk ? GK_STATS : OUTFIELD;
    const tone = (v) => (v >= 85 ? "s5" : v >= 75 ? "s4" : v >= 65 ? "s3" : v >= 50 ? "s2" : "s1");
    card.append(el("div", { class: "utc-stats" }, keys.map(k => el("span", { class: tone(p.stats[k]) }, [el("b", {}, String(p.stats[k])), " " + k]))));
  }
  if (size === "sm") card.append(el("div", { class: "utc-mini" }, [badgeImg(nation, "utc-flag"), badgeImg(club, "utc-crest")]));
  if (p.type === "inform") card.append(el("i", { class: "utc-tag" }, "IN-FORM"));
  if (p.type === "legend") card.append(el("i", { class: "utc-tag" }, "LEGEND"));
  if (p.type === "event") {
    const th = EVENT_THEMES.find(t => t.id === p.theme)?.short || "EVENT", v = EVENT_VARIANTS[p.variant || "star"].short;
    card.append(el("i", { class: "utc-tag" }, p.variant === "icon" ? "⚡ ICON" : v ? `${th} ${v}` : th));
  }
  // PlayStyles+ (gold ring) first, then PlayStyles, as icons down the side.
  if (size !== "sm" && (p.psp?.length || p.ps?.length)) {
    const list = [...(p.psp || []).map(id => [id, true]), ...(p.ps || []).map(id => [id, false])].slice(0, size === "lg" ? 4 : 3);
    card.append(el("div", { class: "utc-ps" }, list.map(([id, plus]) => el("i", { class: plus ? "plus" : "", title: PLAYSTYLES[id].name + (plus ? "+" : "") }, PLAYSTYLES[id].icon))));
  }
  if (p.rare || p.type !== "base") card.append(el("i", { class: "utc-holo" }));
  if (opts.badge) card.append(el("i", { class: "utc-badge" }, opts.badge));
  if (opts.chem != null) card.append(el("div", { class: "utc-chem" }, [0, 1, 2].map(i => el("i", { class: i < opts.chem ? "on" : "" }))));
  return card;
}

/** The pack itself, as a foil card. */
export function packEl(def, size = "md") {
  return el("div", { class: `utp ${size} ${def.style}` }, [
    el("div", { class: "utp-shine" }),
    // Long words (THUNDERSTRUCK) get a smaller font so they never get cut off.
    el("b", { style: `--fs:${Math.min(0.12, 1.15 / Math.max(...def.name.split(/\s+/).map(w => w.length))).toFixed(3)}` }, def.name.toUpperCase()),
    el("span", {}, `${def.count} PLAYERS`),
    def.note ? el("small", {}, def.note) : null,
  ]);
}

export { badgeImg };
void imgCache;
