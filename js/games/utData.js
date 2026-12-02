// ==========================================================================
// Ultimate Squad — the player database.
//
// 660 fictional footballers, generated once from a fixed seed so every
// player keeps the same id, name, face and stats on every device and every
// visit: 600 regular cards from bronze to gold, 30 in-form upgrades of the
// best of them, and 30 legends. Nations are real (flags come from the Golden
// Goal data); leagues, clubs and every person are made up.
//
// A player:
//   { id, name, short, nation, league, club, pos, alt[], ovr, tier, rare,
//     type: "base" | "inform" | "legend", stats{…}, gk, age, foot, wf, sm, face{…} }
// Outfield stats are PAC SHO PAS DRI DEF PHY; keepers have DIV HAN KIC REF SPD POS.
// ==========================================================================
import { NATIONS } from "./goldenGoalData.js";

// --- Seeded randomness ----------------------------------------------------
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(20261202);
const R = () => rng();
const RI = (a, b) => a + Math.floor(R() * (b - a + 1));
const pick = (arr) => arr[Math.floor(R() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const gauss = () => { let u = 0, v = 0; while (!u) u = R(); while (!v) v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const kit = (shirt, trim, shorts, socks, pattern = "solid") => ({ shirt, trim, shorts, socks, pattern });

// --- Leagues and clubs (all fictional) -------------------------------------
export const LEAGUES = [
  { id: "PCL", name: "Premier Crown League", short: "Crown", home: ["ENG", "SCO"], color: "#3d195b" },
  { id: "LSO", name: "Liga del Sol", short: "Sol", home: ["ESP", "ARG", "URU", "COL", "MEX"], color: "#ee8707" },
  { id: "BAL", name: "Alpen Bundesliga", short: "Alpen", home: ["GER", "AUT", "SUI"], color: "#d20515" },
  { id: "SAU", name: "Serie Aurea", short: "Aurea", home: ["ITA", "CRO"], color: "#008fd7" },
  { id: "LAZ", name: "Ligue Azur", short: "Azur", home: ["FRA", "BEL", "SEN", "MAR", "CIV", "ALG"], color: "#1b2c5c" },
  { id: "EER", name: "Eredivisie Nord", short: "Nord", home: ["NED", "DEN", "NOR", "BEL"], color: "#f36c21" },
  { id: "ROW", name: "World Champions League", short: "World", home: ["BRA", "POR", "USA", "JPN", "KOR", "KSA", "TUR"], color: "#2a9d8f" },
];

const C = (id, name, league, shirt, trim, pattern = "solid", shorts = null) =>
  ({ id, name, league, kind: "club", home: kit(shirt, trim, shorts || shirt, shirt, pattern), away: kit(trim, shirt, trim, trim), crest: [shirt, trim, "#141824"] });

export const CLUBS = [
  // Premier Crown League
  C("NBU", "Northbridge United", "PCL", "#c8102e", "#ffffff"),
  C("RVH", "Ravenhall FC", "PCL", "#1c2c5b", "#6cabdd", "sleeves"),
  C("KSC", "Kingsport City", "PCL", "#6cabdd", "#ffffff"),
  C("ASR", "Ashford Rovers", "PCL", "#0b5a2a", "#ffffff", "hoops"),
  C("WMA", "Westmoor Athletic", "PCL", "#7a263a", "#9fd5ff", "sleeves"),
  C("HLT", "Harlow Town", "PCL", "#ffffff", "#132257"),
  C("BRF", "Blackfen Rangers", "PCL", "#111111", "#ffd400", "stripes"),
  // Liga del Sol
  C("SCF", "Sol de Castilla", "LSO", "#ffffff", "#d4a017"),
  C("BRC", "Brisa Catalana", "LSO", "#a50044", "#004d98", "stripes"),
  C("ADM", "Atlético del Monte", "LSO", "#cb3524", "#ffffff", "stripes"),
  C("VLC", "Valle Verde CF", "LSO", "#0b8a4a", "#ffffff"),
  C("SEV", "Sevilla Dorada", "LSO", "#ffffff", "#d81e05", "band"),
  C("RCN", "Real Costa Norte", "LSO", "#00529f", "#ffffff"),
  C("PBL", "Pueblo Blanco", "LSO", "#f2e6c9", "#5a2a82"),
  // Alpen Bundesliga
  C("FCB", "FC Brennhalle", "BAL", "#dc052d", "#ffffff"),
  C("BVR", "Borussia Valdrich", "BAL", "#fde100", "#111111"),
  C("RBL", "Rotblitz Leipzhof", "BAL", "#ffffff", "#dd0741", "sash"),
  C("SGW", "SG Wolfsried", "BAL", "#65b32e", "#ffffff"),
  C("ENF", "Eintracht Nordfels", "BAL", "#e1000f", "#111111", "halves"),
  C("VFS", "VfS Steinbach", "BAL", "#ffffff", "#c8102e", "band"),
  C("SVA", "SV Alpenrot", "BAL", "#8b0000", "#ffffff"),
  // Serie Aurea
  C("INV", "Inter Ventura", "SAU", "#0068a8", "#111111", "stripes"),
  C("ACV", "AC Vellano", "SAU", "#fb090b", "#111111", "stripes"),
  C("JVN", "Juventa Nera", "SAU", "#ffffff", "#111111", "stripes"),
  C("ASL", "AS Lumino", "SAU", "#8e1f2f", "#f0bc42"),
  C("NPC", "Napoli Costa", "SAU", "#12a0d7", "#ffffff"),
  C("FRZ", "Fiorenza Viola", "SAU", "#5a2a82", "#ffffff"),
  C("ATB", "Atalanta Bergio", "SAU", "#1e71b8", "#111111", "stripes"),
  // Ligue Azur
  C("PSR", "Paris Saint-Rémy", "LAZ", "#004170", "#da291c", "band"),
  C("OMS", "Olympique Massel", "LAZ", "#2faee0", "#ffffff"),
  C("LYN", "Lyonnais Rhône", "LAZ", "#ffffff", "#da291c", "sash"),
  C("MNC", "Monacor FC", "LAZ", "#e51b22", "#ffffff", "halves"),
  C("LLS", "Lille Septentrion", "LAZ", "#e01e13", "#20325f"),
  C("NCE", "Nice Riviera", "LAZ", "#c8102e", "#111111", "stripes"),
  // Eredivisie Nord
  C("AJX", "Amstelveld", "EER", "#ffffff", "#d2122e", "band"),
  C("PVS", "Peelvaart SV", "EER", "#ed1c24", "#ffffff", "stripes"),
  C("FYN", "Feyenhaven", "EER", "#ed1c24", "#ffffff", "halves"),
  C("FCK", "FC Kobenholm", "EER", "#ffffff", "#0a2c5c"),
  C("ROS", "Rosen Bergvik", "EER", "#ffffff", "#111111", "sleeves"),
  C("TWS", "Twente Stad", "EER", "#e2001a", "#ffffff"),
  // World Champions League
  C("RRB", "Rio Rubro", "ROW", "#c8102e", "#111111", "hoops"),
  C("SPP", "São Pedro FC", "ROW", "#ffffff", "#c8102e", "band"),
  C("LUS", "Lusitânia SC", "ROW", "#e10600", "#ffffff"),
  C("LAC", "LA Comets", "ROW", "#00245d", "#ffd200"),
  C("TKY", "Tokyo Kaze", "ROW", "#0047ab", "#e60012"),
  C("ANJ", "Al Najm", "ROW", "#ffd100", "#002f6c"),
  C("GYZ", "Galata Yıldız", "ROW", "#a90432", "#fdb912", "halves"),
];
export const LEGEND_CLUB = { id: "LGD", name: "Legends", league: "LGD", kind: "club", home: kit("#f5e6b8", "#a8842c", "#f5e6b8", "#f5e6b8"), away: kit("#a8842c", "#f5e6b8", "#a8842c", "#a8842c"), crest: ["#f5e6b8", "#a8842c", "#141824"] };
export const CLUB_BY_ID = Object.fromEntries([...CLUBS, LEGEND_CLUB].map(c => [c.id, c]));
export const LEAGUE_BY_ID = Object.fromEntries([...LEAGUES, { id: "LGD", name: "Legends", short: "Legends", color: "#a8842c" }].map(l => [l.id, l]));
export const NATION_BY_ID = Object.fromEntries(NATIONS.map(n => [n.id, n]));

// --- Names (generic first and last names by language area) -----------------
const NAMES = {
  en: [["Jack", "Harry", "Oliver", "Mason", "Lewis", "Callum", "Ryan", "Jamie", "Connor", "Ben", "Tom", "Kyle", "Owen", "Reece", "Liam", "Dylan", "Ethan", "Nathan", "Joe", "Aaron"],
       ["Whitmore", "Hughes", "Fletcher", "Barnes", "Holloway", "Pritchard", "Mercer", "Ashworth", "Kendall", "Rowe", "Thornton", "Bradley", "Lockwood", "Whitaker", "Carver", "Doyle", "Marlow", "Farrell", "Stanton", "Hale", "Crane", "Bishop", "Garner", "Pearce"]],
  es: [["Pablo", "Diego", "Álvaro", "Sergio", "Javier", "Marcos", "Hugo", "Íñigo", "Rubén", "Adrián", "Mateo", "Lucas", "Daniel", "Rodrigo", "Unai", "Gonzalo", "Nicolás", "Tomás", "Santiago", "Emilio"],
       ["Garcés", "Morales", "Navarro", "Ortega", "Delgado", "Serrano", "Romero", "Castillo", "Herrera", "Vidal", "Molina", "Cabrera", "Ibáñez", "Fuentes", "Paredes", "Rivas", "Soler", "Medina", "Vega", "Aguirre", "Montes", "Salinas"]],
  pt: [["João", "Pedro", "Rafael", "Gabriel", "Tales", "Bruno", "Duarte", "Vinícius", "Matheus", "Lucas", "Caio", "Felipe", "Rodrigo", "André", "Tiago", "Gonçalo", "Henrique", "Igor", "Murilo", "Renan"],
       ["Silva", "Santos", "Oliveira", "Souza", "Ferreira", "Costa", "Ribeiro", "Almeida", "Carvalho", "Teixeira", "Moura", "Peixoto", "Barros", "Nunes", "Cardoso", "Lopes", "Rocha", "Freitas", "Machado", "Correia"]],
  de: [["Lukas", "Felix", "Jonas", "Leon", "Niklas", "Florian", "Tobias", "Maximilian", "Julian", "Moritz", "Paul", "Fabian", "Simon", "Dominik", "Jannik", "Marco", "Kevin", "Timo", "Lars", "Matthias"],
       ["Müller", "Schneider", "Fischer", "Weber", "Becker", "Hoffmann", "Krüger", "Brandl", "Vogel", "Lehmann", "Hartmann", "Wolf", "Schröder", "Neumann", "Kessler", "Baumann", "Frank", "Zimmer", "Brenner", "Haas"]],
  fr: [["Lucas", "Hugo", "Théo", "Antoine", "Kylian", "Maxime", "Clément", "Enzo", "Mathis", "Romain", "Baptiste", "Nathan", "Julien", "Adrien", "Yanis", "Léo", "Jules", "Rayan", "Malo", "Corentin"],
       ["Martin", "Bernard", "Dubois", "Lefèvre", "Moreau", "Laurent", "Girard", "Rousseau", "Fournier", "Mercier", "Blanc", "Garnier", "Chevalier", "Faure", "Lemaire", "Perrin", "Gauthier", "Robin", "Masson", "Picard"]],
  it: [["Marco", "Luca", "Federico", "Alessandro", "Lorenzo", "Matteo", "Davide", "Simone", "Andrea", "Giacomo", "Riccardo", "Nicolò", "Stefano", "Gianluca", "Fabio", "Tommaso", "Pietro", "Edoardo", "Samuele", "Leonardo"],
       ["Rossi", "Ferrari", "Bianchi", "Romano", "Colombo", "Ricci", "Marino", "Greco", "Bruno", "Gallo", "Conti", "De Luca", "Mancini", "Lombardi", "Moretti", "Barbieri", "Fontana", "Santoro", "Mariani", "Rinaldi"]],
  nl: [["Daan", "Sem", "Milan", "Luuk", "Thijs", "Jesse", "Bram", "Ruben", "Stijn", "Joep", "Mats", "Niels", "Teun", "Jasper", "Koen", "Wout", "Sander", "Bas", "Rick", "Tim"],
       ["de Vries", "van Dalen", "Bakker", "Jansen", "Visser", "Smit", "Meijer", "de Boer", "Mulder", "de Groot", "Bos", "Vos", "Peters", "Hendriks", "van Leeuwen", "Dekker", "Brouwer", "de Wit", "Dijkstra", "Kok"]],
  nord: [["Erik", "Magnus", "Oskar", "Anders", "Kasper", "Mikkel", "Sander", "Jonas", "Emil", "Henrik", "Viktor", "Rasmus", "Nils", "Aksel", "Sindre", "Mads", "Tobias", "Kristian", "Elias", "Jesper"],
         ["Hansen", "Johansen", "Nielsen", "Larsen", "Andersen", "Pedersen", "Kristiansen", "Lund", "Berg", "Holm", "Dahl", "Strand", "Esbensen", "Lindqvist", "Halvorsen", "Moe", "Bakke", "Solberg", "Haugen", "Vik"]],
  slav: [["Luka", "Ivan", "Marko", "Josip", "Mateo", "Ante", "Filip", "Tomáš", "Jakub", "Petr", "Ondřej", "Dario", "Nikola", "Stefan", "Mario", "Domagoj", "Lukáš", "Martin", "Karlo", "Borna"],
         ["Horvat", "Kovačević", "Babić", "Marić", "Jurić", "Novak", "Knežević", "Vuković", "Dvořák", "Svoboda", "Novotný", "Černý", "Procházka", "Kovač", "Perić", "Pavlović", "Šimić", "Radić", "Matić", "Grgić"]],
  tr: [["Emre", "Berk", "Alp", "Kerem", "Mert", "Ozan", "Yusuf", "Cenk", "Hakan", "Tolga", "Okay", "Ferdi", "Kaan", "Orkun", "Salih", "Umut", "Efe", "Berkay", "Volkan", "Doğan"],
       ["Yılmaz", "Kaya", "Demir", "Şahin", "Çelik", "Aydın", "Öztürk", "Arslan", "Doğan", "Kılıç", "Aslan", "Polat", "Kurt", "Özdemir", "Koç", "Çakır", "Erdem", "Gürel", "Aksoy", "Tekin"]],
  ar: [["Youssef", "Hakim", "Adil", "Sofiane", "Karim", "Rachid", "Omar", "Mehdi", "Amine", "Ilias", "Bilal", "Nabil", "Hamza", "Ayoub", "Salem", "Fahad", "Ali", "Mohamed", "Tarek", "Walid"],
       ["El Amrani", "Benali", "Haddad", "Mansouri", "Bouzid", "Saidi", "Rahmani", "Khalil", "Nasser", "Belkacem", "Zerrouki", "Hamdi", "Ouali", "Chakir", "Aziz", "Farouk", "Al-Harbi", "Al-Qahtani", "Mernissi", "Bennani"]],
  waf: [["Babacar", "Ousmane", "Mamadou", "Moussa", "Ibrahima", "Souleymane", "Kofi", "Yannick", "Arnaud", "Christian", "Kwame", "Mohammed", "Abdul", "Yaw", "Amadou", "Cheikh", "Lamine", "Pape", "Nicolas", "Simon"],
        ["Diallo", "Traoré", "Koné", "Ndiaye", "Sarr", "Touré", "Cissé", "Mendy", "Kouassi", "Bamba", "Mensah", "Boateng", "Owusu", "Asante", "Gueye", "Diop", "Fofana", "Sangaré", "Konaté", "Yeboah"]],
  jp: [["Takeshi", "Daichi", "Kenta", "Ryota", "Shun", "Yuki", "Naoki", "Kou", "Hiroki", "Yuto", "Kazuki", "Shogo", "Keito", "Ren", "Sota", "Haruto", "Tatsuya", "Masaki", "Koji", "Riku"],
       ["Tanaka", "Suzuki", "Takahashi", "Watanabe", "Ito", "Yamamoto", "Nakamura", "Kobayashi", "Kato", "Yoshida", "Yamada", "Sasaki", "Matsumoto", "Inoue", "Kimura", "Hayashi", "Shimizu", "Mori", "Ikeda", "Hashimoto"]],
  kr: [["Min-ho", "Joon-young", "Seo-jun", "Ha-jun", "Do-yun", "Ye-jun", "Si-woo", "Ju-won", "Eun-woo", "Ji-hoon", "Tae-yang", "Tae-hwan", "Jun-ho", "Dong-hyun", "Sang-ho", "Hyun-woo", "Chang-min", "Jin-woo", "Kyung-soo", "Woo-jin"],
       ["Kim", "Lee", "Park", "Choi", "Jung", "Kang", "Cho", "Yoon", "Jang", "Lim", "Han", "Oh", "Seo", "Shin", "Kwon", "Hwang", "Ahn", "Song", "Hong", "Jeon"]],
  ir: [["Mehdi", "Kian", "Alireza", "Saman", "Ehsan", "Milad", "Ali", "Reza", "Hossein", "Majid", "Omid", "Karim", "Saeid", "Amir", "Morteza", "Ramin", "Vahid", "Shoja", "Payam", "Arash"],
       ["Tavakoli", "Ghaffari", "Karimi", "Rezaei", "Hosseini", "Mohammadi", "Ahmadi", "Jafari", "Ghasemi", "Moradi", "Sadeghi", "Najafi", "Kazemi", "Rostami", "Bagheri", "Shirazi", "Tehrani", "Farahani", "Kermani", "Amiri"]],
};
const POOL_OF = {
  ENG: "en", SCO: "en", USA: "en", CAN: "en", AUS: "en", NZL: "en", RSA: "en", GHA: "waf",
  ESP: "es", ARG: "es", URU: "es", COL: "es", ECU: "es", PAR: "es", MEX: "es", PAN: "es",
  BRA: "pt", POR: "pt", CPV: "pt",
  GER: "de", AUT: "de", SUI: "de",
  FRA: "fr", BEL: "fr", HAI: "fr",
  ITA: "it", NED: "nl", CUW: "nl",
  NOR: "nord", DEN: "nord",
  CRO: "slav", CZE: "slav",
  TUR: "tr",
  MAR: "ar", EGY: "ar", ALG: "ar", TUN: "ar", KSA: "ar", QAT: "ar", JOR: "ar", IRQ: "ar", UZB: "ar",
  SEN: "waf", CIV: "waf", COD: "waf",
  JPN: "jp", KOR: "kr", IRN: "ir",
};

// --- Positions --------------------------------------------------------------
export const POSITIONS = ["GK", "CB", "LB", "RB", "CDM", "CM", "CAM", "LM", "RM", "LW", "RW", "ST"];
export const POS_GROUP = { GK: "GK", CB: "DEF", LB: "DEF", RB: "DEF", CDM: "MID", CM: "MID", CAM: "MID", LM: "MID", RM: "MID", LW: "ATT", RW: "ATT", ST: "ATT" };
const ALT = {
  GK: [], CB: ["CDM"], LB: ["LM", "CB"], RB: ["RM", "CB"], CDM: ["CM", "CB"], CM: ["CDM", "CAM"],
  CAM: ["CM", "ST"], LM: ["LW", "LB"], RM: ["RW", "RB"], LW: ["LM", "ST"], RW: ["RM", "ST"], ST: ["CAM"],
};
const POS_WEIGHT = { GK: 9, CB: 17, LB: 7, RB: 7, CDM: 8, CM: 12, CAM: 8, LM: 5, RM: 5, LW: 6, RW: 6, ST: 13 };
// Typical stat shape for each position (offsets from the overall rating).
const SHAPE = {
  CB:  { PAC: -8, SHO: -32, PAS: -14, DRI: -16, DEF: 4, PHY: 3 },
  LB:  { PAC: 3, SHO: -24, PAS: -6, DRI: -4, DEF: 0, PHY: -4 },
  RB:  { PAC: 3, SHO: -24, PAS: -6, DRI: -4, DEF: 0, PHY: -4 },
  CDM: { PAC: -10, SHO: -14, PAS: 0, DRI: -6, DEF: 2, PHY: 2 },
  CM:  { PAC: -6, SHO: -6, PAS: 3, DRI: 0, DEF: -10, PHY: -4 },
  CAM: { PAC: -1, SHO: 0, PAS: 3, DRI: 3, DEF: -38, PHY: -12 },
  LM:  { PAC: 6, SHO: -6, PAS: 0, DRI: 2, DEF: -30, PHY: -10 },
  RM:  { PAC: 6, SHO: -6, PAS: 0, DRI: 2, DEF: -30, PHY: -10 },
  LW:  { PAC: 7, SHO: -2, PAS: -3, DRI: 3, DEF: -42, PHY: -12 },
  RW:  { PAC: 7, SHO: -2, PAS: -3, DRI: 3, DEF: -42, PHY: -12 },
  ST:  { PAC: 3, SHO: 3, PAS: -10, DRI: -2, DEF: -44, PHY: 0 },
};
// How much each stat counts towards the overall rating, per position.
const OVR_W = {
  CB:  { PAC: 0.08, SHO: 0, PAS: 0.06, DRI: 0.04, DEF: 0.6, PHY: 0.22 },
  LB:  { PAC: 0.22, SHO: 0, PAS: 0.16, DRI: 0.12, DEF: 0.38, PHY: 0.12 },
  RB:  { PAC: 0.22, SHO: 0, PAS: 0.16, DRI: 0.12, DEF: 0.38, PHY: 0.12 },
  CDM: { PAC: 0.04, SHO: 0.02, PAS: 0.26, DRI: 0.1, DEF: 0.4, PHY: 0.18 },
  CM:  { PAC: 0.06, SHO: 0.1, PAS: 0.4, DRI: 0.24, DEF: 0.1, PHY: 0.1 },
  CAM: { PAC: 0.1, SHO: 0.2, PAS: 0.32, DRI: 0.34, DEF: 0, PHY: 0.04 },
  LM:  { PAC: 0.3, SHO: 0.12, PAS: 0.24, DRI: 0.3, DEF: 0, PHY: 0.04 },
  RM:  { PAC: 0.3, SHO: 0.12, PAS: 0.24, DRI: 0.3, DEF: 0, PHY: 0.04 },
  LW:  { PAC: 0.32, SHO: 0.22, PAS: 0.14, DRI: 0.3, DEF: 0, PHY: 0.02 },
  RW:  { PAC: 0.32, SHO: 0.22, PAS: 0.14, DRI: 0.3, DEF: 0, PHY: 0.02 },
  ST:  { PAC: 0.24, SHO: 0.46, PAS: 0.04, DRI: 0.14, DEF: 0, PHY: 0.12 },
};
export const OUTFIELD = ["PAC", "SHO", "PAS", "DRI", "DEF", "PHY"];
export const GK_STATS = ["DIV", "HAN", "KIC", "REF", "SPD", "POS"];

// --- Faces -----------------------------------------------------------------
const SKINS = ["#f6d5b8", "#eec39a", "#e0ac83", "#c68c5a", "#a7703f", "#8a5530", "#6b3e22", "#4e2c17"];
const HAIRS = ["#16110d", "#2e1f15", "#4a3020", "#6e4a2a", "#b98a4a", "#d9b46a", "#8a3a1a", "#c9c2b8"];
const HAIR_STYLES = ["short", "buzz", "curly", "long", "bald", "mohawk", "side", "afro", "bun", "fade"];
const SKIN_BIAS = { waf: [4, 7], ar: [2, 5], pt: [1, 7], es: [1, 5], jp: [0, 2], kr: [0, 2], ir: [2, 4], tr: [2, 4] };
function makeFace(pool) {
  const [s0, s1] = SKIN_BIAS[pool] || [0, 4];
  const skin = SKINS[RI(s0, s1)];
  const darkHair = ["waf", "ar", "jp", "kr", "ir", "tr", "es", "pt", "it"].includes(pool);
  return {
    skin, style: pick(HAIR_STYLES),
    hair: darkHair ? HAIRS[RI(0, 2)] : HAIRS[RI(0, 7)],
    beard: R() < 0.3 ? (R() < 0.5 ? "stubble" : "full") : null,
    brow: R() < 0.5 ? 0 : 1, eyes: RI(0, 2),
  };
}

// --- Generation -----------------------------------------------------------
const nationPool = NATIONS.map(n => ({ n, w: Math.max(1, n.r - 62) ** 1.6 }));
const totalNw = nationPool.reduce((s, x) => s + x.w, 0);
function pickNation() { let r = R() * totalNw; for (const x of nationPool) { r -= x.w; if (r <= 0) return x.n; } return nationPool[0].n; }
function pickPos() { const t = Object.values(POS_WEIGHT).reduce((a, b) => a + b, 0); let r = R() * t; for (const [p, w] of Object.entries(POS_WEIGHT)) { r -= w; if (r <= 0) return p; } return "CM"; }
function pickClub(nationId) {
  const homeLeagues = LEAGUES.filter(l => l.home.includes(nationId));
  const league = homeLeagues.length && R() < 0.62 ? pick(homeLeagues) : pick(LEAGUES);
  return pick(CLUBS.filter(c => c.league === league.id));
}
/** Overall from stats with the position's weights. */
export function ovrOf(pos, st) {
  if (pos === "GK") return Math.round((st.DIV + st.HAN + st.REF + st.POS) * 0.22 + st.KIC * 0.06 + st.SPD * 0.06);
  const w = OVR_W[pos];
  return Math.round(OUTFIELD.reduce((s, k) => s + st[k] * w[k], 0));
}
function makeStats(pos, target) {
  if (pos === "GK") {
    const st = {}; for (const k of GK_STATS) st[k] = clamp(Math.round(target + gauss() * 3 + (k === "KIC" ? -6 : k === "SPD" ? -14 : 0)), 30, 98);
    for (let i = 0; i < 8; i++) { const d = target - ovrOf("GK", st); if (!d) break; for (const k of ["DIV", "HAN", "REF", "POS"]) st[k] = clamp(st[k] + Math.sign(d), 30, 99); }
    return st;
  }
  const sh = SHAPE[pos], st = {};
  for (const k of OUTFIELD) st[k] = clamp(Math.round(target + sh[k] + gauss() * 4.5), 22, 97);
  // Nudge the important stats until the weighted overall lands on target.
  const keys = OUTFIELD.filter(k => OVR_W[pos][k] >= 0.12);
  for (let i = 0; i < 30; i++) {
    const d = target - ovrOf(pos, st);
    if (!d) break;
    const k = keys[i % keys.length];
    st[k] = clamp(st[k] + Math.sign(d), 22, 99);
  }
  return st;
}
function ratingDraw() {
  // ~25% bronze, ~33% silver, ~42% gold, a thin tail above 85.
  const u = R();
  if (u < 0.25) return RI(50, 64);
  if (u < 0.58) return RI(65, 74);
  if (u < 0.9) return RI(75, 82);
  if (u < 0.975) return RI(83, 86);
  return RI(87, 91);
}
export const tierOf = (ovr) => (ovr >= 75 ? "gold" : ovr >= 65 ? "silver" : "bronze");

function makeName(pool) {
  const [firsts, lasts] = NAMES[pool] || NAMES.en;
  const first = pick(firsts), last = pick(lasts);
  return { name: `${first} ${last}`, short: last };
}

const players = [];
const usedNames = new Set();
for (let i = 0; i < 600; i++) {
  const nation = pickNation();
  const pool = POOL_OF[nation.id] || "en";
  let nm, guard = 0;
  do { nm = makeName(pool); } while (usedNames.has(nm.name) && guard++ < 20);
  usedNames.add(nm.name);
  const pos = pickPos();
  const ovr = ratingDraw();
  const club = pickClub(nation.id);
  const stats = makeStats(pos, ovr);
  players.push({
    id: i, ...nm, nation: nation.id, club: club.id, league: club.league, pos, alt: ALT[pos],
    ovr, tier: tierOf(ovr), rare: R() < (ovr >= 83 ? 0.85 : 0.35), type: "base",
    stats, gk: pos === "GK", age: RI(17, 36), foot: R() < 0.24 ? "L" : "R", wf: RI(2, 5), sm: pos === "GK" ? 1 : RI(1, 5),
    face: makeFace(pool),
  });
}

// In-form cards: the best of the base cards, upgraded.
const golds = players.filter(p => p.ovr >= 76).sort(() => R() - 0.5).slice(0, 30);
for (const b of golds) {
  const boost = RI(3, 5);
  const stats = {};
  for (const [k, v] of Object.entries(b.stats)) stats[k] = clamp(v + boost + RI(0, 2), 25, 99);
  players.push({ ...b, id: players.length, base: b.id, ovr: Math.min(96, ovrOf(b.pos, stats)), stats, type: "inform", rare: true, tier: "gold" });
}

// Legends: retired greats, all invented.
const LEGEND_NAMES = [
  ["Aurelio Santarém", "BRA", "CAM"], ["Henrik Valborg", "NOR", "ST"], ["Gaston Lacombe", "FRA", "ST"], ["Gianni Castellano", "ITA", "CB"],
  ["Franz Oberholzer", "GER", "CB"], ["Rui Albuquerque", "POR", "RW"], ["Joost van Aalst", "NED", "CAM"], ["Esteban Quiroga", "ARG", "ST"],
  ["Bobby Ashcombe", "ENG", "CM"], ["Paolo Marchetti", "ITA", "LB"], ["Lothar Steinberg", "GER", "CDM"], ["Wanderley Bastos", "BRA", "ST"],
  ["Rachid Larbi", "FRA", "CAM"], ["Preben Skovgaard", "DEN", "GK"], ["Zvonimir Lasić", "CRO", "GK"], ["Edmilson Moreira", "BRA", "RB"],
  ["Jairo Carvalhal", "BRA", "LB"], ["Xabier Etxeberria", "ESP", "CM"], ["Andoni Larrañaga", "ESP", "CM"], ["Thibault Henrion", "FRA", "LW"],
  ["Ruben Gullemans", "NED", "CAM"], ["Angus Drummond", "SCO", "ST"], ["Eládio Mata", "POR", "ST"], ["Omar Ndiaye-Fall", "SEN", "ST"],
  ["Gervais Kouamé", "CIV", "ST"], ["Hideo Nakashima", "JPN", "CAM"], ["Dong-won Parkwood", "KOR", "CM"], ["Clarence Doornbos", "NED", "CM"],
  ["Fausto Bracciolini", "ITA", "CB"], ["Mogens Lindholm", "DEN", "CAM"],
];
for (const [name, nat, pos] of LEGEND_NAMES) {
  const ovr = RI(86, 95);
  const stats = makeStats(pos, ovr);
  const pool = POOL_OF[nat] || "en";
  players.push({
    id: players.length, name, short: name.split(" ").slice(1).join(" "), nation: nat, club: "LGD", league: "LGD", pos, alt: ALT[pos],
    ovr: ovrOf(pos, stats), tier: "gold", rare: true, type: "legend", stats, gk: pos === "GK",
    age: RI(38, 55), foot: R() < 0.3 ? "L" : "R", wf: RI(3, 5), sm: pos === "GK" ? 1 : RI(3, 5), face: { ...makeFace(pool), hair: R() < 0.4 ? HAIRS[7] : HAIRS[RI(0, 3)] },
  });
}

// --- Event specials ---------------------------------------------------------
// Each 14-day event has its own set of 24 rare special cards: upgraded
// versions of real gold players from the base set, four of them headliners
// with a bigger boost. Appended after everything else so no existing id
// moves; drawn with their own seed so the base set never changes.
export const EVENT_THEMES = [
  { id: "winter", name: "Winter Stars", icon: "❄️", short: "WINTER", colors: ["#9fe8ff", "#2a6ad8", "#0b1f4a"] },
  { id: "night", name: "Golden Night", icon: "🌙", short: "GOLDEN NIGHT", colors: ["#ffe08a", "#1a1a24", "#000000"] },
  { id: "neon", name: "Neon Strikers", icon: "⚡", short: "NEON", colors: ["#ff4fd8", "#22e8ff", "#14062e"] },
  { id: "fire", name: "Fire Kings", icon: "🔥", short: "FIRE", colors: ["#ffb347", "#e8361c", "#3a0a04"] },
];
{
  const er = mulberry32(777001);
  const eRI = (a, b) => a + Math.floor(er() * (b - a + 1));
  for (const theme of EVENT_THEMES) {
    const pool = players.filter(p => p.type === "base" && p.ovr >= 77);
    const chosen = [];
    // A spread of positions: two keepers, then the rest.
    const want = ["GK", "GK", "CB", "CB", "CB", "LB", "RB", "CDM", "CM", "CM", "CAM", "CAM", "LM", "RM", "LW", "RW", "ST", "ST", "ST", "CB", "CM", "LW", "RW", "ST"];
    for (const pos of want) {
      const opts = pool.filter(p => p.pos === pos && !chosen.includes(p));
      const pickP = opts.length ? opts[Math.floor(er() * opts.length)] : pool.filter(p => !chosen.includes(p))[0];
      chosen.push(pickP);
    }
    chosen.forEach((b, k) => {
      const headliner = k % 6 === 5;
      const boost = headliner ? eRI(10, 12) : eRI(6, 9);
      const stats = {};
      for (const [key, v] of Object.entries(b.stats)) stats[key] = clamp(v + boost + eRI(-1, 2), 25, 99);
      players.push({ ...b, id: players.length, base: b.id, type: "event", theme: theme.id, headliner, rare: true, tier: "gold", stats, ovr: Math.min(98, ovrOf(b.pos, stats)) });
    });
  }
}

export const PLAYERS = players;
export const PLAYER_COUNT = players.length;

// --- Formations ------------------------------------------------------------
// Slot coordinates are fractions of the pitch (x across, y down from the
// opponent's goal), drawn in the squad screen.
export const FORMATIONS = {
  "4-3-3": [["GK", 0.5, 0.9], ["LB", 0.12, 0.7], ["CB", 0.36, 0.74], ["CB", 0.64, 0.74], ["RB", 0.88, 0.7], ["CM", 0.24, 0.48], ["CDM", 0.5, 0.56], ["CM", 0.76, 0.48], ["LW", 0.16, 0.2], ["ST", 0.5, 0.14], ["RW", 0.84, 0.2]],
  "4-4-2": [["GK", 0.5, 0.9], ["LB", 0.12, 0.7], ["CB", 0.36, 0.74], ["CB", 0.64, 0.74], ["RB", 0.88, 0.7], ["LM", 0.12, 0.42], ["CM", 0.37, 0.48], ["CM", 0.63, 0.48], ["RM", 0.88, 0.42], ["ST", 0.36, 0.15], ["ST", 0.64, 0.15]],
  "4-2-3-1": [["GK", 0.5, 0.9], ["LB", 0.12, 0.7], ["CB", 0.36, 0.74], ["CB", 0.64, 0.74], ["RB", 0.88, 0.7], ["CDM", 0.36, 0.53], ["CDM", 0.64, 0.53], ["LM", 0.14, 0.33], ["CAM", 0.5, 0.33], ["RM", 0.86, 0.33], ["ST", 0.5, 0.13]],
  "3-5-2": [["GK", 0.5, 0.9], ["CB", 0.25, 0.73], ["CB", 0.5, 0.76], ["CB", 0.75, 0.73], ["LM", 0.1, 0.45], ["CDM", 0.36, 0.55], ["CDM", 0.64, 0.55], ["RM", 0.9, 0.45], ["CAM", 0.5, 0.34], ["ST", 0.36, 0.15], ["ST", 0.64, 0.15]],
  "4-1-2-1-2": [["GK", 0.5, 0.9], ["LB", 0.12, 0.7], ["CB", 0.36, 0.74], ["CB", 0.64, 0.74], ["RB", 0.88, 0.7], ["CDM", 0.5, 0.58], ["CM", 0.27, 0.45], ["CM", 0.73, 0.45], ["CAM", 0.5, 0.33], ["ST", 0.36, 0.15], ["ST", 0.64, 0.15]],
};

// --- Squad maths -----------------------------------------------------------
/** Can this player play this slot? Full fit, or alt position. */
export const fits = (p, slotPos) => p && (p.pos === slotPos || p.alt.includes(slotPos));

/**
 * Chemistry per slot (0–3), like the modern card games: links come from
 * club (2/4/7 players), nation (2/5/8) and league (3/5/8) among players in
 * position. Legends always have full chemistry in position.
 */
export function chemistry(formation, xi) {
  const slots = FORMATIONS[formation];
  const inPos = xi.map((p, i) => (p && fits(p, slots[i][0]) ? p : null));
  const count = (key) => { const m = {}; for (const p of inPos) if (p && p.type !== "legend") m[p[key]] = (m[p[key]] || 0) + 1; return m; };
  const clubs = count("club"), nations = {}, leagues = count("league");
  for (const p of inPos) if (p) nations[p.nation] = (nations[p.nation] || 0) + (p.type === "legend" ? 2 : 1);
  const step = (n, a, b, c) => (n >= c ? 3 : n >= b ? 2 : n >= a ? 1 : 0);
  const per = inPos.map(p => {
    if (!p) return 0;
    if (p.type === "legend") return 3;
    return Math.min(3, step(clubs[p.club] || 0, 2, 4, 7) + step(nations[p.nation] || 0, 2, 5, 8) + step(leagues[p.league] || 0, 3, 5, 8));
  });
  return { per, total: per.reduce((a, b) => a + b, 0) };
}

/** Team rating the way card games do it: the average plus a bonus for stars above it. */
export function teamRating(xi) {
  const rs = xi.filter(Boolean).map(p => p.ovr);
  if (!rs.length) return 0;
  while (rs.length < 11) rs.push(0);
  const sum = rs.reduce((a, b) => a + b, 0), avg = sum / 11;
  const corr = rs.reduce((s, r) => s + Math.max(0, r - avg), 0);
  return Math.floor((sum + corr) / 11);
}

/** Quick-sell value in coins. */
export function sellValue(p) {
  const base = p.ovr < 65 ? 10 + (p.ovr - 50) * 3 : p.ovr < 75 ? 80 + (p.ovr - 65) * 15 : 300 + Math.round(Math.pow(p.ovr - 74, 2.2) * 9);
  return Math.round(base * (p.rare ? 1.4 : 1) * (p.type === "inform" ? 2.5 : p.type === "legend" ? 4 : 1) / 10) * 10;
}
