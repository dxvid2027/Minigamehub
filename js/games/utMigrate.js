// ==========================================================================
// Ultimate Squad — moving saves from the old fictional player set (data
// version 1) to the real players (version 2).
//
// OLD holds what every old card was: 4 characters per old id — type
// (b base, i in-form, l legend, e event), position index (base 36) and
// overall. Each old card becomes a real card of the same kind, position and
// about the same rating, so nobody's club gets weaker or stronger.
// ==========================================================================
import { PLAYERS, POSITIONS, DATA_VERSION } from "./utData.js";

const OLD = "bb51b064ba51b164b155b266b279bb52b372b081b183b176b852b260b567ba60b068b655bb73b580b668ba69bb76b181b266b752b482b472b270b161b179b170bb69b350b272bb78b658b680b471b375b455bb81b665b782b475b871b474b676b472b582b166b467bb65b254b861b184b176bb50b555b771bb69b151bb64b152b971b079b355b158ba82b567b656b058b580bb50b381b081ba82b769b969b065b684b561b459b583b179b180b466b181b071b375b155b070b681b485b167b967b169bb79b558b168b176b668b160b554b785b182b167b485b575b673b157b660b569b069b174b552b565b155b972b156bb70b181bb83b165b468b967bb80b355b576b379b452b750b176b889b784b652b585b467b555b860b979b971b781b679ba78b166b483b479b182b371b076b186b171b376b657b063b571b177b782bb59b485b057b673b556b682b579b665b574b576ba79bb70b669b269b282b770b362b163b491bb76b872b376bb60b153b982ba85b676b483b555b268b884bb63b168b576b870b475bb77b586b574b586b579b561b360ba77ba67b660bb69bb72b381b558b057b180b657b065b175b175b176b070b771b475ba67b279b475b469b885ba77b280b174b250b079b258b751b880b680b871b086b584bb71bb82b159b976b781b163bb67b579b686b168b676b176b672b861b689b166b153b186b481b181b671b581b671b282b666bb61b180b664b686bb77b074b476b173b177b255b584b662b451b259b577b068b761b750b567b186b677b975bb64b466b875b156b676b953bb75b178b483b279b779b184ba70b690b956b576ba61b656b376b058b169b586b680b968b571b150b163b080b671b659b566b465b876b053b179bb52b674b160bb74ba73b469b979bb81b277b673b168b554bb52b279b876b062b184b178b469b659b584b153b274b776ba72b551bb56b178b958bb81b455b977b982b577b353b555b068b362b576b170b755b977b164b780b279bb63b770b968b164b274b658bb62b374b157b277ba65b152bb68b176b885b553b975b483b966b752bb80b271b180b084b672b780b079b573b476b185b553b174b685b382b181bb70b376bb69b666ba69b065b158bb72bb75b979bb78b975b152b584b980bb73b581b467b169b057b053bb77b481b054b378b576b752b068b060b154b377b977b573b274bb68b761b582b073b759b764b680b474b479b976ba80b756b653ba73b882b078b186b181b178ba50b069b670b155b670b051b862b177b682b461b950b974ba78b761b563b777b167b775b286bb50b573b473bb79b070b286b164b066b078b385b182b776b675b560b490b176b571b657b366b178b184b554b679b054b373b583b480b265b065b572b555b179b971bb77b381b460b182b872b462b665bb67b374b054bb51b467b181b071b981b079b477b669bb85b871ba85b978b275b579b682b150b171bb80b972b961ba50bb52b673bb67b385b578bb73b776b670ba79b376b656b075b177bb84b455b878b086b380b972b778b558b078b171b371b374b171bb86b389bb78b180b178b171b588b282b571bb66b579b385b567b261ba85b154b575b571bb51b569b377b067b151b371bb61b566b058b154b153ba86bb69b054b064b579b253ba54b458b281b076b083i291ib87i686i587i986i581ib87i186i583i085i485i579i784i688i980ib85i984ia88i191i988i888i492i591i385i985i381ib83i584ib90i682l686lb86lb87l191l191la93l689lb87l594l294l486lb86l686l094l087l394l291l591l594l993l689lb95lb93lb86lb92l689l590l591l190l695e088e089e191e191e188e291e391e488e594e589e689e697e788e896e990ea87eb85eb97eb88e189e586e982ea93eb89e093e089e188e186e192e289e385e488e592e589e691e693e784e892e990ea90eb87eb90eb88e188e592e990ea85eb93e093e087e189e184e187e296e396e491e592e587e688e692e787e894e989ea94eb85eb92eb86e191e586e986ea85eb93e087e087e190e189e190e289e383e487e594e590e686e689e789e891e990ea92eb89eb93eb95e190e586e985ea92eb88";
const TYPE = { b: "base", i: "inform", l: "legend", e: "event" };

function oldCard(pid) {
  const s = OLD.slice(pid * 4, pid * 4 + 4);
  if (s.length < 4) return null;
  return { type: TYPE[s[0]], pos: POSITIONS[parseInt(s[1], 36)], ovr: +s.slice(2) };
}

const byType = {};
for (const p of PLAYERS) (byType[p.type] ??= []).push(p);
const firstOld = (t) => OLD.match(/..../g).findIndex(x => x[0] === t);

/** The new id for an old one. */
export function mapOldPid(pid) {
  const o = oldCard(pid);
  if (!o) return null;
  const list = byType[o.type] || byType.base;
  // In-form and event cards keep their place in the set (events by theme and slot).
  if (o.type === "event" || o.type === "inform") {
    const k = pid - firstOld(o.type === "event" ? "e" : "i");
    if (list[k]) return list[k].id;
  }
  let best = Infinity, cands = [];
  for (const p of list) {
    const d = Math.abs(p.ovr - o.ovr) + (p.pos === o.pos ? 0 : p.alt.includes(o.pos) ? 3 : 8);
    if (d < best) { best = d; cands = [p]; } else if (d === best) cands.push(p);
  }
  return cands.length ? cands[pid % cands.length].id : list[0].id;
}

/** Upgrades a save in place; returns true if anything changed. */
export function migrateSave(s) {
  if ((s.dv || 1) >= DATA_VERSION) return false;
  if (s.owned?.length) for (const o of s.owned) { const n = mapOldPid(o.p); if (n != null) o.p = n; }
  if (s.seen?.length) s.seen = [...new Set(s.seen.map(mapOldPid).filter(v => v != null))];
  s.dv = DATA_VERSION;
  return true;
}
