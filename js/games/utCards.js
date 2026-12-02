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
import { CLUB_BY_ID, NATION_BY_ID, OUTFIELD, GK_STATS, EVENT_THEMES } from "./utData.js";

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
    <path d="M14 100c2-18 16-26 36-26s34 8 36 26z" fill="${shirt}"/>
    <path d="M40 76l10 8 10-8" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="2.5"/>
    <rect x="43" y="60" width="14" height="16" rx="5" fill="${skin}"/>
    <rect x="43" y="66" width="14" height="6" fill="${shade}"/>
    <ellipse cx="29.5" cy="46" rx="3.5" ry="6" fill="${skin}"/><ellipse cx="70.5" cy="46" rx="3.5" ry="6" fill="${skin}"/>
    <path d="M31 40c0-16 8-24 19-24s19 8 19 24v8c0 13-9 22-19 22s-19-9-19-22z" fill="${skin}"/>
    ${hairPaths[f.style] || hairPaths.short}
    <path d="M38 ${eyeY - 5}h8M54 ${eyeY - 5}h8" stroke="${hair}" stroke-width="${brow}" stroke-linecap="round"/>
    <ellipse cx="42" cy="${eyeY}" rx="2.6" ry="2" fill="#1d1a22"/><ellipse cx="58" cy="${eyeY}" rx="2.6" ry="2" fill="#1d1a22"/>
    <path d="M50 ${eyeY + 2}l-2 8h4" fill="none" stroke="${shade}" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M44 61c3 2 9 2 12 0" fill="none" stroke="rgba(90,40,30,.55)" stroke-width="1.8" stroke-linecap="round"/>
    ${beard}
  </svg>`;
}

const imgCache = new Map();
function badgeImg(team, cls) {
  if (!team) return el("span", { class: cls });
  return el("img", { class: cls, src: badgeURL(team), alt: "", draggable: "false" });
}

export const cardClass = (p) =>
  p.type === "event" ? `event ev-${p.theme}${p.headliner ? " head" : ""}` :
  p.type === "legend" ? "legend" : p.type === "inform" ? "inform" : `${p.tier}${p.rare ? " rare" : ""}`;

/**
 * A player card.
 *  size: "sm" | "md" | "lg"
 *  opts.chem   — 0..3 chemistry dots to show
 *  opts.badge  — small label in the corner, e.g. "NEW"
 *  opts.outPos — mark the player as out of position
 */
export function cardEl(p, size = "md", opts = {}) {
  const club = CLUB_BY_ID[p.club], nation = NATION_BY_ID[p.nation];
  const shirt = club?.home.shirt || "#2a3150";
  const card = el("div", { class: `utc ${size} ${cardClass(p)}${opts.outPos ? " outpos" : ""}`, "data-pid": p.id });
  const top = el("div", { class: "utc-top" }, [
    el("b", { class: "utc-ovr" }, String(p.ovr)),
    el("span", { class: "utc-pos" }, p.pos),
    size !== "sm" ? badgeImg(nation, "utc-flag") : null,
    size !== "sm" ? badgeImg(club, "utc-crest") : null,
  ]);
  const face = el("div", { class: "utc-portrait" });
  face.innerHTML = faceSVG(p, shirt);
  const name = el("div", { class: "utc-name" }, size === "sm" ? p.short : p.short.length > 13 && size === "md" ? p.short.slice(0, 12) + "." : p.short);
  card.append(top, face, name);
  if (size !== "sm") {
    const keys = p.gk ? GK_STATS : OUTFIELD;
    card.append(el("div", { class: "utc-stats" }, keys.map(k => el("span", {}, [el("b", {}, String(p.stats[k])), " " + k]))));
  }
  if (size === "sm") card.append(el("div", { class: "utc-mini" }, [badgeImg(nation, "utc-flag"), badgeImg(club, "utc-crest")]));
  if (p.type === "inform") card.append(el("i", { class: "utc-tag" }, "IN-FORM"));
  if (p.type === "legend") card.append(el("i", { class: "utc-tag" }, "LEGEND"));
  if (p.type === "event") card.append(el("i", { class: "utc-tag" }, EVENT_THEMES.find(t => t.id === p.theme)?.short || "EVENT"));
  if (opts.badge) card.append(el("i", { class: "utc-badge" }, opts.badge));
  if (opts.chem != null) card.append(el("div", { class: "utc-chem" }, [0, 1, 2].map(i => el("i", { class: i < opts.chem ? "on" : "" }))));
  return card;
}

/** The pack itself, as a foil card. */
export function packEl(def, size = "md") {
  return el("div", { class: `utp ${size} ${def.style}` }, [
    el("div", { class: "utp-shine" }),
    el("b", {}, def.name.toUpperCase()),
    el("span", {}, `${def.count} PLAYERS`),
    def.note ? el("small", {}, def.note) : null,
  ]);
}

export { badgeImg };
void imgCache;
