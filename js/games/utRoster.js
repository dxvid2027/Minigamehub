// ==========================================================================
// Ultimate Squad — the real-world roster (season 2025/26).
//
// Clubs, leagues and players are real; the ratings are our own estimates,
// not official numbers from any game or league. Crests and faces are drawn
// procedurally (club colours and a generated face), no logos or photos.
//
// Players are listed per club, one per line:
//     Name[/Short];POS;OVR;NATION;birth year (2 digits);tags
// Tags shape the stats around the rating: f fast, s strong, p passer,
// d dribbler, k finisher, w ball-winner, L left-footed.
// ==========================================================================

const kit = (shirt, trim, shorts, socks, pattern = "solid") => ({ shirt, trim, shorts, socks, pattern });
const C = (id, name, league, shirt, trim, pattern = "solid", shorts = null) =>
  ({ id, name, league, kind: "club", home: kit(shirt, trim, shorts || shirt, shirt, pattern), away: kit(trim, shirt, trim, trim), crest: [shirt, trim, "#141824"] });

export const REAL_LEAGUES = [
  { id: "ENG", name: "Premier League", short: "Premier League", color: "#3d195b" },
  { id: "ESP", name: "LaLiga", short: "LaLiga", color: "#ee8707" },
  { id: "GER", name: "Bundesliga", short: "Bundesliga", color: "#d20515" },
  { id: "ITA", name: "Serie A", short: "Serie A", color: "#008fd7" },
  { id: "FRA", name: "Ligue 1", short: "Ligue 1", color: "#1b2c5c" },
  { id: "NED", name: "Eredivisie", short: "Eredivisie", color: "#f36c21" },
  { id: "POR", name: "Liga Portugal", short: "Liga Portugal", color: "#0b8a4a" },
  { id: "TUR", name: "Süper Lig", short: "Süper Lig", color: "#c8102e" },
  { id: "SAU", name: "Saudi Pro League", short: "Saudi Pro", color: "#1f8a5b" },
  { id: "MLS", name: "Major League Soccer", short: "MLS", color: "#1f2a44" },
  { id: "ROW", name: "Rest of World", short: "Rest of World", color: "#2a9d8f" },
];

/**
 * Clubs. Ids that Golden Goal already uses (ARS, RMA, …) are taken from
 * there by utData.js so both games draw the same crest; the kits here are
 * for the others.
 */
export const REAL_CLUBS = [
  // Premier League
  C("ARS", "Arsenal", "ENG", "#ef0107", "#ffffff", "sleeves", "#ffffff"),
  C("MCI", "Manchester City", "ENG", "#6cabdd", "#ffffff", "solid", "#ffffff"),
  C("LIV", "Liverpool", "ENG", "#c8102e", "#f6eb61"),
  C("CHE", "Chelsea", "ENG", "#034694", "#ffffff"),
  C("MUN", "Manchester United", "ENG", "#da291c", "#fbe122", "solid", "#ffffff"),
  C("TOT", "Tottenham", "ENG", "#ffffff", "#132257", "solid", "#132257"),
  C("NEW", "Newcastle", "ENG", "#ffffff", "#111111", "stripes", "#111111"),
  C("AVL", "Aston Villa", "ENG", "#670e36", "#95bfe5", "sleeves", "#ffffff"),
  C("BHA", "Brighton", "ENG", "#0057b8", "#ffffff", "stripes", "#ffffff"),
  C("CRY", "Crystal Palace", "ENG", "#1b458f", "#c4122e", "stripes"),
  C("BOU", "Bournemouth", "ENG", "#da291c", "#111111", "stripes", "#111111"),
  C("FUL", "Fulham", "ENG", "#ffffff", "#111111", "solid", "#111111"),
  C("NFO", "Nottingham Forest", "ENG", "#dd0000", "#ffffff", "solid", "#ffffff"),
  C("WHU", "West Ham", "ENG", "#7a263a", "#1bb1e7", "sleeves", "#ffffff"),
  C("BRE", "Brentford", "ENG", "#e30613", "#ffffff", "stripes", "#111111"),
  C("EVE", "Everton", "ENG", "#003399", "#ffffff", "solid", "#ffffff"),
  C("WOL", "Wolves", "ENG", "#fdb913", "#231f20", "solid", "#231f20"),
  C("SUN", "Sunderland", "ENG", "#eb172b", "#ffffff", "stripes", "#111111"),
  // LaLiga
  C("RMA", "Real Madrid", "ESP", "#ffffff", "#febe10"),
  C("BAR", "Barcelona", "ESP", "#a50044", "#004d98", "stripes", "#004d98"),
  C("ATM", "Atlético Madrid", "ESP", "#cb3524", "#ffffff", "stripes", "#262e62"),
  C("ATH", "Athletic Club", "ESP", "#ee2523", "#ffffff", "stripes", "#111111"),
  C("VIL", "Villarreal", "ESP", "#ffe667", "#005187"),
  C("RSO", "Real Sociedad", "ESP", "#0067b1", "#ffffff", "stripes", "#ffffff"),
  C("BET", "Real Betis", "ESP", "#00954c", "#ffffff", "stripes", "#ffffff"),
  C("SEV", "Sevilla", "ESP", "#ffffff", "#d81e05"),
  C("VAL", "Valencia", "ESP", "#ffffff", "#ee3524", "solid", "#111111"),
  C("GIR", "Girona", "ESP", "#cd2534", "#ffffff", "stripes"),
  // Bundesliga
  C("BAY", "Bayern München", "GER", "#dc052d", "#ffffff"),
  C("BVB", "Borussia Dortmund", "GER", "#fde100", "#111111", "solid", "#111111"),
  C("LEV", "Bayer Leverkusen", "GER", "#e32221", "#111111", "solid", "#111111"),
  C("LEI", "RB Leipzig", "GER", "#ffffff", "#dd0741"),
  C("SGE", "Eintracht Frankfurt", "GER", "#e1000f", "#111111", "solid", "#111111"),
  C("VFB", "VfB Stuttgart", "GER", "#ffffff", "#e32219", "band"),
  C("SCF", "SC Freiburg", "GER", "#e2001a", "#111111"),
  // Serie A
  C("INT", "Inter", "ITA", "#0068a8", "#111111", "stripes", "#111111"),
  C("MIL", "AC Milan", "ITA", "#fb090b", "#111111", "stripes", "#ffffff"),
  C("JUV", "Juventus", "ITA", "#ffffff", "#111111", "stripes", "#111111"),
  C("NAP", "Napoli", "ITA", "#12a0d7", "#ffffff", "solid", "#ffffff"),
  C("ATA", "Atalanta", "ITA", "#1e71b8", "#111111", "stripes", "#111111"),
  C("ROM", "Roma", "ITA", "#8e1f2f", "#f0bc42"),
  C("LAZ", "Lazio", "ITA", "#87d8f7", "#ffffff", "solid", "#ffffff"),
  C("FIO", "Fiorentina", "ITA", "#5a2a82", "#ffffff"),
  C("BOL", "Bologna", "ITA", "#1a2f48", "#a21c26", "stripes", "#ffffff"),
  C("COM", "Como", "ITA", "#1c4f9c", "#ffffff"),
  // Ligue 1
  C("PSG", "Paris Saint-Germain", "FRA", "#004170", "#da291c", "band"),
  C("OLM", "Marseille", "FRA", "#ffffff", "#2faee0"),
  C("ASM", "Monaco", "FRA", "#e51b22", "#ffffff", "halves"),
  C("LIL", "Lille", "FRA", "#e01e13", "#20325f", "solid", "#20325f"),
  C("LYO", "Lyon", "FRA", "#ffffff", "#da291c", "sash", "#ffffff"),
  C("LEN", "Lens", "FRA", "#ec1c24", "#fff200", "solid", "#111111"),
  // Eredivisie, Liga Portugal, Süper Lig
  C("PSV", "PSV", "NED", "#ed1c24", "#ffffff", "stripes", "#111111"),
  C("AJA", "Ajax", "NED", "#ffffff", "#d2122e", "band"),
  C("FEY", "Feyenoord", "NED", "#ed1c24", "#ffffff", "halves", "#111111"),
  C("BEN", "Benfica", "POR", "#e83030", "#ffffff", "solid", "#ffffff"),
  C("POR", "Porto", "POR", "#ffffff", "#003a8c", "stripes", "#003a8c"),
  C("SCP", "Sporting CP", "POR", "#008057", "#ffffff", "hoops", "#111111"),
  C("GAL", "Galatasaray", "TUR", "#a90432", "#fdb912", "halves", "#ffffff"),
  C("FEN", "Fenerbahçe", "TUR", "#163962", "#ffed00", "stripes", "#ffffff"),
  // Saudi Pro League
  C("HIL", "Al Hilal", "SAU", "#0055a5", "#ffffff"),
  C("NAS", "Al Nassr", "SAU", "#fde100", "#003da5", "solid", "#003da5"),
  C("ITT", "Al Ittihad", "SAU", "#ffd700", "#111111", "stripes", "#111111"),
  C("AHL", "Al Ahli", "SAU", "#00843d", "#ffffff"),
  C("QAD", "Al Qadsiah", "SAU", "#c8102e", "#ffd700"),
  // MLS
  C("MIA", "Inter Miami", "MLS", "#f7b5cd", "#231f20"),
  C("LAF", "LAFC", "MLS", "#111111", "#c39e6d"),
  C("LAG", "LA Galaxy", "MLS", "#ffffff", "#00245d", "sash"),
  C("VAN", "Vancouver Whitecaps", "MLS", "#ffffff", "#12284c"),
  C("CIN", "FC Cincinnati", "MLS", "#003087", "#fe5000", "stripes"),
  C("CLB", "Columbus Crew", "MLS", "#fedd00", "#111111"),
  C("SEA", "Seattle Sounders", "MLS", "#5d9741", "#005595"),
  // Rest of the world
  C("CEL", "Celtic", "ROW", "#018749", "#ffffff", "hoops", "#ffffff"),
  C("BRU", "Club Brugge", "ROW", "#0067ce", "#111111", "stripes", "#111111"),
  C("SAL", "RB Salzburg", "ROW", "#ffffff", "#d6002a"),
  C("OLY", "Olympiacos", "ROW", "#e2001a", "#ffffff", "stripes"),
  C("FLA", "Flamengo", "ROW", "#c3281e", "#111111", "hoops", "#ffffff"),
  C("PAL", "Palmeiras", "ROW", "#006437", "#ffffff", "solid", "#ffffff"),
  C("BOC", "Boca Juniors", "ROW", "#103f79", "#f3b229", "band"),
  C("RIV", "River Plate", "ROW", "#ffffff", "#e30613", "sash", "#111111"),
  C("SAN", "Santos", "ROW", "#ffffff", "#111111"),
  C("SAD", "Al Sadd", "ROW", "#ffffff", "#111111"),
];

/** Nations that play in the roster but not in Golden Goal's World Cup list. */
const sv = (cols) => [["v", cols]], sh = (cols, w) => [["h", cols, w]];
export const EXTRA_NATIONS = [
  { id: "POL", name: "Poland", flag: sh(["#ffffff", "#dc143c"]) },
  { id: "GEO", name: "Georgia", flag: [["solid", "#ffffff"], ["cross", "#ff0000", 0.2]] },
  { id: "SWE", name: "Sweden", flag: [["solid", "#006aa7"], ["nordic", "#fecc00", 0.2, 0.38]] },
  { id: "FIN", name: "Finland", flag: [["solid", "#ffffff"], ["nordic", "#003580", 0.22, 0.38]] },
  { id: "ISL", name: "Iceland", flag: [["solid", "#02529c"], ["nordic", "#ffffff", 0.26, 0.38], ["nordic", "#dc1e35", 0.13, 0.38]] },
  { id: "HUN", name: "Hungary", flag: sh(["#ce2939", "#ffffff", "#477050"]) },
  { id: "SRB", name: "Serbia", flag: sh(["#c6363c", "#0c4076", "#ffffff"]) },
  { id: "UKR", name: "Ukraine", flag: sh(["#0057b7", "#ffd700"]) },
  { id: "SVK", name: "Slovakia", flag: sh(["#ffffff", "#0b4ea2", "#ee1c25"]) },
  { id: "SVN", name: "Slovenia", flag: sh(["#ffffff", "#005da4", "#ed1c24"]) },
  { id: "GRE", name: "Greece", flag: [["h", ["#0d5eaf", "#ffffff", "#0d5eaf", "#ffffff", "#0d5eaf", "#ffffff", "#0d5eaf", "#ffffff", "#0d5eaf"]], ["canton", 0.37, 0.56, "#0d5eaf"], ["rect", 0.15, 0, 0.07, 0.56, "#ffffff"], ["rect", 0, 0.22, 0.37, 0.11, "#ffffff"]] },
  { id: "ROU", name: "Romania", flag: sv(["#002b7f", "#fcd116", "#ce1126"]) },
  { id: "BUL", name: "Bulgaria", flag: sh(["#ffffff", "#00966e", "#d62612"]) },
  { id: "ALB", name: "Albania", flag: [["solid", "#e41e20"], ["disc", 0.5, 0.5, 0.22, "#111111"]] },
  { id: "KVX", name: "Kosovo", flag: [["solid", "#244aa5"], ["disc", 0.5, 0.55, 0.2, "#d0a650"]] },
  { id: "BIH", name: "Bosnia and Herzegovina", flag: [["solid", "#002395"], ["tri", "#fecb00", 0.5]] },
  { id: "MNE", name: "Montenegro", flag: [["solid", "#d3ae3b"], ["rect", 0.05, 0.07, 0.9, 0.86, "#c40308"]] },
  { id: "MKD", name: "North Macedonia", flag: [["solid", "#d20000"], ["sun", 0.5, 0.5, 0.18, "#ffe600"]] },
  { id: "ARM", name: "Armenia", flag: sh(["#d90012", "#0033a0", "#f2a800"]) },
  { id: "ISR", name: "Israel", flag: [["solid", "#ffffff"], ["rect", 0, 0.12, 1, 0.12, "#0038b8"], ["rect", 0, 0.76, 1, 0.12, "#0038b8"]] },
  { id: "IRL", name: "Ireland", flag: sv(["#169b62", "#ffffff", "#ff883e"]) },
  { id: "NIR", name: "Northern Ireland", flag: [["solid", "#ffffff"], ["cross", "#cf142b", 0.18]] },
  { id: "WAL", name: "Wales", flag: [["h", ["#ffffff", "#00b140"]], ["disc", 0.5, 0.5, 0.24, "#c8102e"]] },
  { id: "NGA", name: "Nigeria", flag: sv(["#008751", "#ffffff", "#008751"]) },
  { id: "CMR", name: "Cameroon", flag: [["v", ["#007a5e", "#ce1126", "#fcd116"]], ["star", 0.5, 0.5, 0.17, "#fcd116"]] },
  { id: "MLI", name: "Mali", flag: sv(["#14b53a", "#fcd116", "#ce1126"]) },
  { id: "GUI", name: "Guinea", flag: sv(["#ce1126", "#fcd116", "#009460"]) },
  { id: "GAB", name: "Gabon", flag: sh(["#009e60", "#fcd116", "#3a75c4"]) },
  { id: "BFA", name: "Burkina Faso", flag: [["h", ["#ef2b2d", "#009e49"]], ["star", 0.5, 0.5, 0.16, "#fcd116"]] },
  { id: "GAM", name: "Gambia", flag: [["h", ["#ce1126", "#ffffff", "#0c1c8c", "#ffffff", "#3a7728"], [6, 1, 4, 1, 6]]] },
  { id: "LBR", name: "Liberia", flag: [["h", ["#bf0a30", "#ffffff", "#bf0a30", "#ffffff", "#bf0a30", "#ffffff", "#bf0a30", "#ffffff", "#bf0a30", "#ffffff", "#bf0a30"]], ["canton", 0.4, 0.46, "#002868"], ["star", 0.2, 0.23, 0.14, "#ffffff"]] },
  { id: "JAM", name: "Jamaica", flag: [["solid", "#009b3a"], ["tri", "#000000", 0.42], ["saltire", "#fed100", 0.16]] },
  { id: "VEN", name: "Venezuela", flag: sh(["#ffcc00", "#00247d", "#cf142b"]) },
  { id: "CHI", name: "Chile", flag: [["h", ["#ffffff", "#d52b1e"]], ["canton", 0.34, 0.5, "#0039a6"], ["star", 0.17, 0.25, 0.14, "#ffffff"]] },
];

// --- Players ------------------------------------------------------------------
export const REAL_PLAYERS = `
@ARS
David Raya/Raya;GK;86;ESP;95
Kepa Arrizabalaga/Kepa;GK;78;ESP;94
William Saliba/Saliba;CB;87;FRA;01;f
Gabriel Magalhães/Gabriel;CB;86;BRA;97;sL
Jurriën Timber/Timber;RB;83;NED;01
Riccardo Calafiori/Calafiori;LB;80;ITA;02;L
Ben White/White;RB;80;ENG;97
Piero Hincapié/Hincapié;CB;80;ECU;02;L
Cristhian Mosquera/Mosquera;CB;77;ESP;04
Myles Lewis-Skelly/Lewis-Skelly;LB;76;ENG;06;L
Declan Rice/Rice;CDM;87;ENG;99;pw
Martin Ødegaard/Ødegaard;CAM;87;NOR;98;pL
Martín Zubimendi/Zubimendi;CDM;85;ESP;99;p
Mikel Merino/Merino;CM;82;ESP;96;L
Christian Nørgaard/Nørgaard;CDM;77;DEN;94
Eberechi Eze/Eze;CAM;83;ENG;98;d
Bukayo Saka/Saka;RW;88;ENG;01;dL
Gabriel Martinelli/Martinelli;LW;81;BRA;01;f
Noni Madueke/Madueke;RW;80;ENG;02;fL
Leandro Trossard/Trossard;LW;81;BEL;94
Viktor Gyökeres/Gyökeres;ST;85;SWE;98;sk
Kai Havertz/Havertz;ST;82;GER;99;L
Gabriel Jesus/G. Jesus;ST;77;BRA;97
Ethan Nwaneri/Nwaneri;CAM;75;ENG;07;L
Max Dowman/Dowman;RW;62;ENG;09;dL
@MCI
Gianluigi Donnarumma/Donnarumma;GK;88;ITA;99
James Trafford/Trafford;GK;77;ENG;02
Rúben Dias/Dias;CB;86;POR;97;w
Joško Gvardiol/Gvardiol;CB;85;CRO;02;L
John Stones/Stones;CB;81;ENG;94;p
Abdukodir Khusanov/Khusanov;CB;76;UZB;04;f
Rayan Aït-Nouri/Aït-Nouri;LB;81;ALG;01;L
Matheus Nunes/M. Nunes;RB;80;POR;98
Nico O'Reilly/O'Reilly;LB;75;ENG;05;L
Rico Lewis/R. Lewis;RB;77;ENG;04
Rodri;CDM;89;ESP;96;p
Tijjani Reijnders/Reijnders;CM;84;NED;98
Bernardo Silva/Bernardo;CM;85;POR;94;pL
Phil Foden/Foden;CAM;85;ENG;00;dL
Rayan Cherki/Cherki;CAM;82;FRA;03;d
Mateo Kovačić/Kovačić;CM;80;CRO;94
Nico González/Nico;CDM;78;ESP;02
Jérémy Doku/Doku;LW;82;BEL;02;fd
Savinho;RW;80;BRA;04;dL
Antoine Semenyo/Semenyo;RW;81;GHA;00;fs
Omar Marmoush/Marmoush;ST;82;EGY;99
Erling Haaland/Haaland;ST;91;NOR;00;skL
Oscar Bobb/Bobb;RW;72;NOR;03;L
Claudio Echeverri/Echeverri;CAM;67;ARG;06;d
Divine Mukasa/Mukasa;CAM;60;ENG;07
@LIV
Alisson;GK;89;BRA;92
Giorgi Mamardashvili/Mamardashvili;GK;81;GEO;00
Virgil van Dijk/Van Dijk;CB;89;NED;91;s
Ibrahima Konaté/Konaté;CB;85;FRA;99;sf
Milos Kerkez/Kerkez;LB;80;HUN;03;L
Jeremie Frimpong/Frimpong;RB;82;NED;00;f
Andy Robertson/Robertson;LB;81;SCO;94;L
Conor Bradley/Bradley;RB;76;NIR;03
Joe Gomez/Gomez;CB;77;ENG;97
Giovanni Leoni/Leoni;CB;70;ITA;06
Ryan Gravenberch/Gravenberch;CM;85;NED;02
Alexis Mac Allister/Mac Allister;CM;86;ARG;98;p
Dominik Szoboszlai/Szoboszlai;CM;85;HUN;00;p
Florian Wirtz/Wirtz;CAM;88;GER;03;dp
Curtis Jones/C. Jones;CM;79;ENG;01
Wataru Endo/Endo;CDM;76;JPN;93;w
Mohamed Salah/Salah;RW;89;EGY;92;kL
Cody Gakpo/Gakpo;LW;84;NED;99
Federico Chiesa/Chiesa;RW;77;ITA;97
Alexander Isak/Isak;ST;87;SWE;99;kd
Hugo Ekitike/Ekitike;ST;83;FRA;02
Rio Ngumoha/Ngumoha;LW;62;ENG;08;d
Trey Nyoni/Nyoni;CM;61;ENG;07
@CHE
Robert Sánchez/Sánchez;GK;80;ESP;97
Filip Jørgensen/Jørgensen;GK;74;DEN;02
Levi Colwill/Colwill;CB;82;ENG;03;L
Wesley Fofana/W. Fofana;CB;80;FRA;00
Trevoh Chalobah/Chalobah;CB;80;ENG;99
Tosin Adarabioyo/Tosin;CB;77;ENG;97
Benoît Badiashile/Badiashile;CB;77;FRA;01;L
Jorrel Hato/Hato;LB;76;NED;06;L
Marc Cucurella/Cucurella;LB;83;ESP;98;L
Reece James/James;RB;84;ENG;99
Malo Gusto/Gusto;RB;79;FRA;03
Josh Acheampong/Acheampong;RB;68;ENG;06
Moisés Caicedo/Caicedo;CDM;87;ECU;01;w
Enzo Fernández/Enzo;CM;85;ARG;01;p
Roméo Lavia/Lavia;CDM;77;BEL;04
Andrey Santos/Andrey;CM;76;BRA;04
Dário Essugo/Essugo;CDM;68;POR;05
Cole Palmer/Palmer;CAM;87;ENG;02;pL
Pedro Neto/Neto;LW;82;POR;00;fL
Jamie Gittens/Gittens;LW;78;ENG;04;fd
Alejandro Garnacho/Garnacho;LW;79;ARG;04;f
Estêvão;RW;79;BRA;07;dL
João Pedro;ST;83;BRA;01
Liam Delap/Delap;ST;77;ENG;03;s
Kendry Páez/Páez;CAM;65;ECU;07;L
Tyrique George/T. George;LW;66;ENG;06
Marc Guiu/Guiu;ST;66;ESP;06
@MUN
Senne Lammens/Lammens;GK;76;BEL;02
Altay Bayındır/Bayındır;GK;72;TUR;98
Lisandro Martínez/Li. Martínez;CB;83;ARG;98;L
Matthijs de Ligt/De Ligt;CB;82;NED;99;s
Leny Yoro/Yoro;CB;77;FRA;05
Harry Maguire/Maguire;CB;78;ENG;93;s
Luke Shaw/Shaw;LB;78;ENG;95;L
Diogo Dalot/Dalot;RB;79;POR;99
Noussair Mazraoui/Mazraoui;RB;78;MAR;97
Patrick Dorgu/Dorgu;LB;75;DEN;04;L
Ayden Heaven/Heaven;CB;66;ENG;06;L
Harry Amass/Amass;LB;63;ENG;07;L
Tyler Fredricson/Fredricson;CB;60;ENG;05
Bruno Fernandes/Bruno;CAM;86;POR;94;p
Casemiro;CDM;79;BRA;92;w
Kobbie Mainoo/Mainoo;CM;77;ENG;05
Manuel Ugarte/Ugarte;CDM;77;URU;01;w
Mason Mount/Mount;CAM;76;ENG;99
Bryan Mbeumo/Mbeumo;RW;83;CMR;99;L
Matheus Cunha/Cunha;ST;83;BRA;99;d
Amad Diallo/Amad;RW;79;CIV;02;dL
Benjamin Šeško/Šeško;ST;80;SVN;03;s
Joshua Zirkzee/Zirkzee;ST;75;NED;01
Chido Obi/Obi;ST;61;DEN;07
@TOT
Guglielmo Vicario/Vicario;GK;82;ITA;96
Antonín Kinský/Kinský;GK;70;CZE;03
Cristian Romero/Romero;CB;84;ARG;98;w
Micky van de Ven/Van de Ven;CB;83;NED;01;fL
Pedro Porro/Porro;RB;82;ESP;99
Destiny Udogie/Udogie;LB;79;ITA;02;L
Djed Spence/Spence;RB;75;ENG;00
Radu Drăgușin/Drăgușin;CB;75;ROU;02
Kevin Danso/Danso;CB;75;AUT;98
João Palhinha/Palhinha;CDM;81;POR;95;w
Rodrigo Bentancur/Bentancur;CM;79;URU;97
Pape Matar Sarr/P. M. Sarr;CM;78;SEN;02
Yves Bissouma/Bissouma;CDM;77;MLI;96
Lucas Bergvall/Bergvall;CM;75;SWE;06
Archie Gray/Gray;CM;72;ENG;06
James Maddison/Maddison;CAM;81;ENG;96;p
Xavi Simons/Simons;CAM;83;NED;03;d
Dejan Kulusevski/Kulusevski;RW;81;SWE;00;L
Mohammed Kudus/Kudus;RW;82;GHA;00;dL
Brennan Johnson/B. Johnson;RW;77;WAL;01
Wilson Odobert/Odobert;LW;72;FRA;04
Mathys Tel/Tel;ST;74;FRA;05
Dominic Solanke/Solanke;ST;79;ENG;97
Randal Kolo Muani/Kolo Muani;ST;79;FRA;98;f
Richarlison;ST;76;BRA;97
@NEW
Nick Pope/Pope;GK;81;ENG;92
Aaron Ramsdale/Ramsdale;GK;77;ENG;98
Sven Botman/Botman;CB;80;NED;00;L
Fabian Schär/Schär;CB;79;SUI;91
Malick Thiaw/Thiaw;CB;79;GER;01
Dan Burn/Burn;CB;77;ENG;92;sL
Tino Livramento/Livramento;RB;79;ENG;02
Kieran Trippier/Trippier;RB;78;ENG;90;p
Lewis Hall/Hall;LB;77;ENG;04;L
Bruno Guimarães/Guimarães;CM;86;BRA;97;p
Sandro Tonali/Tonali;CM;83;ITA;00
Joelinton;CM;80;BRA;96;s
Jacob Ramsey/Ramsey;CM;74;ENG;01
Joe Willock/Willock;CM;73;ENG;99
Lewis Miley/Miley;CM;66;ENG;06
Anthony Gordon/Gordon;LW;81;ENG;01;f
Harvey Barnes/Barnes;LW;77;ENG;97
Anthony Elanga/Elanga;RW;78;SWE;02;f
Jacob Murphy/Murphy;RW;76;ENG;95
Nick Woltemade/Woltemade;ST;79;GER;02
Yoane Wissa/Wissa;ST;79;COD;96
@AVL
Emiliano Martínez/E. Martínez;GK;85;ARG;92
Marco Bizot/Bizot;GK;72;NED;91
Ezri Konsa/Konsa;CB;81;ENG;97
Pau Torres/Pau Torres;CB;81;ESP;97;L
Tyrone Mings/Mings;CB;76;ENG;93;L
Matty Cash/Cash;RB;78;POL;97
Lucas Digne/Digne;LB;77;FRA;93;L
Ian Maatsen/Maatsen;LB;76;NED;02;L
Boubacar Kamara/Kamara;CDM;81;FRA;99;w
Amadou Onana/Onana;CDM;80;BEL;01;s
Youri Tielemans/Tielemans;CM;81;BEL;97;p
John McGinn/McGinn;CM;79;SCO;94
Morgan Rogers/Rogers;CAM;81;ENG;02;d
Emiliano Buendía/Buendía;CAM;76;ARG;96
Harvey Elliott/Elliott;CAM;76;ENG;03;L
Jadon Sancho/Sancho;LW;77;ENG;00;d
Evann Guessand/Guessand;ST;76;CIV;01
Ollie Watkins/Watkins;ST;83;ENG;95;k
@BHA
Bart Verbruggen/Verbruggen;GK;78;NED;02
Jan Paul van Hecke/Van Hecke;CB;78;NED;00
Lewis Dunk/Dunk;CB;77;ENG;91
Ferdi Kadıoğlu/Kadıoğlu;LB;77;TUR;99;L
Joël Veltman/Veltman;RB;74;NED;92
Carlos Baleba/Baleba;CDM;79;CMR;04
Yasin Ayari/Ayari;CM;75;SWE;03
Mats Wieffer/Wieffer;CM;76;NED;99
Diego Gómez/D. Gómez;CM;74;PAR;03
Georginio Rutter/Rutter;CAM;77;FRA;02
Kaoru Mitoma/Mitoma;LW;81;JPN;97;d
Yankuba Minteh/Minteh;RW;75;GAM;04;fL
Danny Welbeck/Welbeck;ST;76;ENG;90
Stefanos Tzimas/Tzimas;ST;70;GRE;05
@CRY
Dean Henderson/Henderson;GK;80;ENG;97
Marc Guéhi/Guéhi;CB;83;ENG;00
Maxence Lacroix/Lacroix;CB;79;FRA;00;f
Chris Richards/Richards;CB;76;USA;00
Daniel Muñoz/Muñoz;RB;80;COL;96
Tyrick Mitchell/Mitchell;LB;77;ENG;99;L
Adam Wharton/Wharton;CM;79;ENG;04;p
Jefferson Lerma/Lerma;CDM;77;COL;94
Daichi Kamada/Kamada;CM;77;JPN;96
Ismaïla Sarr/I. Sarr;RW;79;SEN;98;f
Yéremy Pino/Pino;RW;78;ESP;02
Jean-Philippe Mateta/Mateta;ST;80;FRA;97;s
@BOU
Đorđe Petrović/Petrović;GK;76;SRB;99
Marcos Senesi/Senesi;CB;78;ARG;97;L
Adrien Truffert/Truffert;LB;76;FRA;01;L
Álex Jiménez/Á. Jiménez;RB;72;ESP;05
Tyler Adams/Adams;CDM;78;USA;99;w
Lewis Cook/Cook;CM;76;ENG;97
Alex Scott/Scott;CM;74;ENG;03
Marcus Tavernier/Tavernier;LM;77;ENG;99;L
Justin Kluivert/Kluivert;CAM;78;NED;99
Evanilson;ST;77;BRA;99
Ben Doak/Doak;RW;72;SCO;05;f
Eli Junior Kroupi/Kroupi;ST;72;FRA;06
@FUL
Bernd Leno/Leno;GK;80;GER;92
Joachim Andersen/Andersen;CB;78;DEN;96
Calvin Bassey/Bassey;CB;76;NGA;99;L
Antonee Robinson/Robinson;LB;79;USA;97;fL
Kenny Tete/Tete;RB;75;NED;95
Sander Berge/Berge;CM;77;NOR;98
Saša Lukić/Lukić;CM;75;SRB;96
Emile Smith Rowe/Smith Rowe;CAM;76;ENG;00
Alex Iwobi/Iwobi;LW;78;NGA;96
Harry Wilson/H. Wilson;RW;77;WAL;97;L
Raúl Jiménez/R. Jiménez;ST;77;MEX;91
Rodrigo Muniz/Muniz;ST;75;BRA;01
@NFO
Matz Sels/Sels;GK;81;BEL;92
Murillo;CB;81;BRA;02;L
Nikola Milenković/Milenković;CB;81;SRB;97;s
Neco Williams/N. Williams;RB;76;WAL;01
Ola Aina/Aina;RB;78;NGA;96
Elliot Anderson/Anderson;CM;81;ENG;02
Nicolás Domínguez/Domínguez;CM;76;ARG;98
Morgan Gibbs-White/Gibbs-White;CAM;82;ENG;00
Callum Hudson-Odoi/Hudson-Odoi;LW;77;ENG;00
Dan Ndoye/Ndoye;RW;78;SUI;00;f
Omari Hutchinson/Hutchinson;RW;75;JAM;03;L
Chris Wood/Wood;ST;80;NZL;91;sk
Igor Jesus/I. Jesus;ST;75;BRA;01
@WHU
Alphonse Areola/Areola;GK;78;FRA;93
Max Kilman/Kilman;CB;77;ENG;97;L
Jean-Clair Todibo/Todibo;CB;77;FRA;99
Aaron Wan-Bissaka/Wan-Bissaka;RB;78;COD;97;w
El Hadji Malick Diouf/Diouf;LB;74;SEN;04;L
Tomáš Souček/Souček;CM;77;CZE;95;s
Lucas Paquetá/Paquetá;CAM;81;BRA;97
Mateus Fernandes/Mateus F.;CM;73;POR;04
Jarrod Bowen/Bowen;RW;82;ENG;96;L
Crysencio Summerville/Summerville;LW;76;NED;01
Callum Wilson/C. Wilson;ST;75;ENG;92
Niclas Füllkrug/Füllkrug;ST;76;GER;93;s
@BRE
Caoimhín Kelleher/Kelleher;GK;80;IRL;98
Nathan Collins/Collins;CB;78;IRL;01
Kristoffer Ajer/Ajer;CB;75;NOR;98
Rico Henry/Henry;LB;73;ENG;97;L
Jordan Henderson/J. Henderson;CM;76;ENG;90;p
Mikkel Damsgaard/Damsgaard;CAM;77;DEN;00
Kevin Schade/Schade;LW;77;GER;01;f
Dango Ouattara/Ouattara;RW;76;BFA;02;f
Keane Lewis-Potter/Lewis-Potter;LW;73;ENG;01;L
Igor Thiago/Thiago;ST;77;BRA;01;s
@EVE
Jordan Pickford/Pickford;GK;83;ENG;94
James Tarkowski/Tarkowski;CB;79;ENG;92;s
Jarrad Branthwaite/Branthwaite;CB;79;ENG;02;L
Vitaliy Mykolenko/Mykolenko;LB;76;UKR;99;L
James Garner/Garner;CM;76;ENG;01
Idrissa Gueye/Gueye;CDM;76;SEN;89;w
Kiernan Dewsbury-Hall/Dewsbury-Hall;CM;76;ENG;98
Jack Grealish/Grealish;LW;80;ENG;95;d
Iliman Ndiaye/Ndiaye;LW;78;SEN;00;d
Dwight McNeil/McNeil;LM;76;ENG;99;L
Tyler Dibling/Dibling;RW;72;ENG;06
Thierno Barry/Barry;ST;74;FRA;02
@WOL
José Sá/Sá;GK;77;POR;93
Toti Gomes/Toti;CB;74;POR;99;L
Santiago Bueno/Bueno;CB;73;URU;98
André;CDM;76;BRA;01
João Gomes/J. Gomes;CM;78;BRA;01;w
Rodrigo Gomes/R. Gomes;RW;71;POR;03
Hwang Hee-chan/Hwang;ST;75;KOR;96
Jørgen Strand Larsen/Strand Larsen;ST;77;NOR;00;s
@SUN
Robin Roefs/Roefs;GK;76;NED;03
Omar Alderete/Alderete;CB;75;PAR;96;L
Granit Xhaka/Xhaka;CDM;82;SUI;92;pL
Enzo Le Fée/Le Fée;CM;76;FRA;00
Noah Sadiki/Sadiki;CDM;74;COD;04
Habib Diarra/Diarra;CM;75;SEN;04
Simon Adingra/Adingra;LW;75;CIV;02;f
Chemsdine Talbi/Talbi;RW;71;MAR;05
Wilson Isidor/Isidor;ST;75;FRA;00;f
@RMA
Thibaut Courtois/Courtois;GK;89;BEL;92
Andriy Lunin/Lunin;GK;77;UKR;99
Antonio Rüdiger/Rüdiger;CB;85;GER;93;s
Éder Militão/Militão;CB;83;BRA;98;f
Dean Huijsen/Huijsen;CB;82;ESP;05;p
Raúl Asencio/Asencio;CB;76;ESP;03
David Alaba/Alaba;CB;79;AUT;92;L
Álvaro Carreras/Carreras;LB;80;ESP;03;L
Ferland Mendy/Mendy;LB;79;FRA;95;L
Trent Alexander-Arnold/Alexander-Arnold;RB;86;ENG;98;p
Dani Carvajal/Carvajal;RB;82;ESP;92
Federico Valverde/Valverde;CM;88;URU;98;f
Aurélien Tchouaméni/Tchouaméni;CDM;85;FRA;00;w
Eduardo Camavinga/Camavinga;CM;83;FRA;02;L
Jude Bellingham/Bellingham;CAM;89;ENG;03
Arda Güler/Güler;CAM;81;TUR;05;pL
Dani Ceballos/Ceballos;CM;78;ESP;96
Brahim Díaz/Brahim;CAM;78;MAR;99;d
Franco Mastantuono/Mastantuono;RW;74;ARG;07;L
Rodrygo;RW;85;BRA;01;d
Vinícius Júnior/Vini Jr.;LW;90;BRA;00;fd
Kylian Mbappé/Mbappé;ST;91;FRA;98;fk
Endrick;ST;74;BRA;06;L
Gonzalo García/Gonzalo;ST;72;ESP;04
@BAR
Joan García/Joan García;GK;84;ESP;01
Marc-André ter Stegen/Ter Stegen;GK;84;GER;92
Wojciech Szczęsny/Szczęsny;GK;79;POL;90
Pau Cubarsí/Cubarsí;CB;84;ESP;07;p
Ronald Araújo/Araújo;CB;83;URU;99;sf
Eric García/E. García;CB;80;ESP;01
Andreas Christensen/Christensen;CB;79;DEN;96
Alejandro Balde/Balde;LB;82;ESP;03;fL
Jules Koundé/Koundé;RB;85;FRA;98
Gerard Martín/G. Martín;LB;74;ESP;02;L
Jofre Torrents/Torrents;LB;60;ESP;06;L
Pedri;CM;89;ESP;02;pd
Frenkie de Jong/De Jong;CM;86;NED;97;p
Gavi;CM;82;ESP;04
Marc Casadó/Casadó;CDM;77;ESP;03
Fermín López/Fermín;CAM;81;ESP;03
Dani Olmo/Olmo;CAM;83;ESP;98
Marc Bernal/Bernal;CDM;70;ESP;07
Dro Fernández/Dro;CAM;62;ESP;08
Lamine Yamal/Yamal;RW;90;ESP;07;dL
Raphinha;LW;88;BRA;96;L
Marcus Rashford/Rashford;LW;81;ENG;97;f
Ferran Torres/Ferran;ST;80;ESP;00
Robert Lewandowski/Lewandowski;ST;86;POL;88;k
Roony Bardghji/Bardghji;RW;70;SWE;05;L
Toni Fernández/T. Fernández;LW;60;ESP;08
@ATM
Jan Oblak/Oblak;GK;87;SVN;93
Juan Musso/Musso;GK;75;ARG;94
José María Giménez/Giménez;CB;81;URU;95;s
Robin Le Normand/Le Normand;CB;80;ESP;96
Dávid Hancko/Hancko;CB;81;SVK;97;L
Clément Lenglet/Lenglet;CB;77;FRA;95;L
Nahuel Molina/Molina;RB;78;ARG;98
Marc Pubill/Pubill;RB;74;ESP;03
Matteo Ruggeri/Ruggeri;LB;76;ITA;02;L
Koke;CM;80;ESP;92;p
Pablo Barrios/Barrios;CM;80;ESP;03
Conor Gallagher/Gallagher;CM;80;ENG;00;w
Johnny Cardoso/Cardoso;CDM;76;USA;01
Álex Baena/Baena;CAM;83;ESP;01;pL
Thiago Almada/Almada;CAM;79;ARG;01
Giuliano Simeone/Giuliano;RW;78;ARG;02
Nico González/N. González;LW;79;ARG;98;L
Antoine Griezmann/Griezmann;ST;85;FRA;91;pL
Julián Álvarez/J. Álvarez;ST;87;ARG;00;k
Alexander Sørloth/Sørloth;ST;81;NOR;95;s
@ATH
Unai Simón/Simón;GK;84;ESP;97
Aymeric Laporte/Laporte;CB;81;ESP;94;L
Dani Vivian/Vivian;CB;81;ESP;99
Yeray Álvarez/Yeray;CB;76;ESP;95
Óscar de Marcos/De Marcos;RB;75;ESP;89
Mikel Jauregizar/Jauregizar;CM;75;ESP;03
Mikel Vesga/Vesga;CM;74;ESP;93
Oihan Sancet/Sancet;CAM;80;ESP;00
Iñaki Williams/I. Williams;RW;80;GHA;94;f
Nico Williams/Nico Williams;LW;85;ESP;02;fd
Gorka Guruzeta/Guruzeta;ST;77;ESP;96
@VIL
Luiz Júnior/Luiz Júnior;GK;77;BRA;01
Juan Foyth/Foyth;CB;78;ARG;98
Renato Veiga/Veiga;CB;77;POR;03;L
Rafa Marín/Marín;CB;76;ESP;02
Sergi Cardona/Cardona;LB;75;ESP;99;L
Thomas Partey/Partey;CDM;80;GHA;93;w
Dani Parejo/Parejo;CM;79;ESP;89;p
Santi Comesaña/Comesaña;CM;77;ESP;96
Alberto Moleiro/Moleiro;CAM;79;ESP;03;L
Tajon Buchanan/Buchanan;RW;76;CAN;99
Nicolas Pépé/Pépé;RW;77;CIV;95;L
Georges Mikautadze/Mikautadze;ST;78;GEO;00
Gerard Moreno/G. Moreno;ST;79;ESP;92;L
Ayoze Pérez/Ayoze;ST;79;ESP;93
@RSO
Álex Remiro/Remiro;GK;82;ESP;95
Igor Zubeldia/Zubeldia;CB;79;ESP;97
Aritz Elustondo/Elustondo;CB;74;ESP;94
Sergio Gómez/S. Gómez;LB;75;ESP;00;L
Jon Aramburu/Aramburu;RB;75;VEN;02
Brais Méndez/Brais;CAM;78;ESP;97
Pablo Marín/P. Marín;CM;70;ESP;03
Takefusa Kubo/Kubo;RW;81;JPN;01;dL
Ander Barrenetxea/Barrenetxea;LW;77;ESP;01;L
Mikel Oyarzabal/Oyarzabal;ST;82;ESP;97;L
Orri Óskarsson/Óskarsson;ST;74;ISL;04
@BET
Álvaro Valles/Valles;GK;77;ESP;97
Marc Bartra/Bartra;CB;76;ESP;91
Natan;CB;76;BRA;01;L
Diego Llorente/Llorente;CB;76;ESP;93
Ricardo Rodríguez/R. Rodríguez;LB;76;SUI;92;L
Héctor Bellerín/Bellerín;RB;75;ESP;95
Sofyan Amrabat/Amrabat;CDM;78;MAR;96;w
Giovani Lo Celso/Lo Celso;CAM;80;ARG;96;L
Isco;CAM;82;ESP;92;d
Pablo Fornals/Fornals;CM;78;ESP;96
Antony;RW;79;BRA;00;dL
Abde Ezzalzouli/Abde;LW;78;MAR;01;f
Cucho Hernández/Cucho;ST;77;COL;99
Chimy Ávila/Chimy;ST;75;ARG;94
@SEV
Ørjan Nyland/Nyland;GK;74;NOR;90
Kike Salas/Kike Salas;CB;72;ESP;02
Nemanja Gudelj/Gudelj;CDM;75;SRB;91
Djibril Sow/Sow;CM;74;SUI;97
Lucien Agoumé/Agoumé;CDM;73;FRA;02
Rubén Vargas/Vargas;LW;76;SUI;98
Isaac Romero/I. Romero;ST;73;ESP;00
Alexis Sánchez/Alexis;ST;74;CHI;88
@VAL
Stole Dimitrievski/Dimitrievski;GK;75;MKD;93
Mouctar Diakhaby/Diakhaby;CB;75;GUI;96
César Tárrega/Tárrega;CB;72;ESP;02
José Gayà/Gayà;LB;78;ESP;95;L
Javi Guerra/Guerra;CM;77;ESP;03
Pepelu;CDM;76;ESP;98;p
Diego López/D. López;RW;75;ESP;02
Luis Rioja/Rioja;LW;75;ESP;93
Hugo Duro/Duro;ST;75;ESP;99
@GIR
Paulo Gazzaniga/Gazzaniga;GK;76;ARG;92
Daley Blind/Blind;CB;77;NED;90;pL
David López/Da. López;CB;75;ESP;89
Axel Witsel/Witsel;CDM;75;BEL;89
Yangel Herrera/Herrera;CM;77;VEN;98
Iván Martín/I. Martín;CM;76;ESP;99
Viktor Tsygankov/Tsygankov;RW;78;UKR;97;L
Bryan Gil/Gil;LW;75;ESP;01;L
Vladyslav Vanat/Vanat;ST;75;UKR;02
Cristhian Stuani/Stuani;ST;72;URU;86
@BAY
Manuel Neuer/Neuer;GK;86;GER;86
Jonas Urbig/Urbig;GK;72;GER;03
Dayot Upamecano/Upamecano;CB;84;FRA;98;f
Jonathan Tah/Tah;CB;84;GER;96;s
Kim Min-jae/Kim;CB;82;KOR;96;s
Hiroki Ito/Ito;CB;76;JPN;99;L
Alphonso Davies/Davies;LB;83;CAN;00;fL
Josip Stanišić/Stanišić;RB;78;CRO;00
Konrad Laimer/Laimer;RB;81;AUT;97;w
Joshua Kimmich/Kimmich;CDM;88;GER;95;p
Aleksandar Pavlović/Pavlović;CM;81;GER;04
Leon Goretzka/Goretzka;CM;80;GER;95;s
Tom Bischof/Bischof;CM;72;GER;05;L
Jamal Musiala/Musiala;CAM;88;GER;03;d
Lennart Karl/Karl;CAM;66;GER;08;L
Michael Olise/Olise;RW;88;FRA;01;dL
Serge Gnabry/Gnabry;RW;81;GER;95
Luis Díaz/L. Díaz;LW;85;COL;97;fd
Wisdom Mike/Mike;LW;60;GER;07
Harry Kane/Kane;ST;90;ENG;93;kp
Nicolas Jackson/N. Jackson;ST;79;SEN;01;f
@BVB
Gregor Kobel/Kobel;GK;86;SUI;97
Nico Schlotterbeck/Schlotterbeck;CB;83;GER;99;L
Waldemar Anton/Anton;CB;79;GER;96
Niklas Süle/Süle;CB;78;GER;95;s
Ramy Bensebaini/Bensebaini;LB;77;ALG;95;L
Julian Ryerson/Ryerson;RB;77;NOR;97
Yan Couto/Couto;RB;75;BRA;02
Daniel Svensson/Svensson;LB;74;SWE;02;L
Marcel Sabitzer/Sabitzer;CM;79;AUT;94
Emre Can/Can;CDM;77;GER;94
Felix Nmecha/Nmecha;CM;79;GER;00
Jobe Bellingham/J. Bellingham;CM;75;ENG;05
Carney Chukwuemeka/Chukwuemeka;CM;71;ENG;03
Julian Brandt/Brandt;CAM;81;GER;96;p
Karim Adeyemi/Adeyemi;LW;79;GER;02;f
Cole Campbell/Campbell;RW;63;USA;06
Maximilian Beier/Beier;ST;78;GER;02;f
Serhou Guirassy/Guirassy;ST;85;GUI;96;ks
@LEV
Mark Flekken/Flekken;GK;78;NED;93
Edmond Tapsoba/Tapsoba;CB;80;BFA;99
Jarell Quansah/Quansah;CB;77;ENG;03
Loïc Badé/Badé;CB;77;FRA;00
Alejandro Grimaldo/Grimaldo;LB;84;ESP;95;pL
Lucas Vázquez/L. Vázquez;RB;77;ESP;91
Exequiel Palacios/Palacios;CM;81;ARG;98
Robert Andrich/Andrich;CDM;79;GER;94;w
Malik Tillman/Tillman;CAM;78;USA;02
Ibrahim Maza/Maza;CAM;71;ALG;05
Martin Terrier/Terrier;LW;77;FRA;97
Ernest Poku/Poku;LW;72;NED;04
Patrik Schick/Schick;ST;81;CZE;96;kL
Christian Kofane/Kofane;ST;66;CMR;06
@LEI
Péter Gulácsi/Gulácsi;GK;79;HUN;90
Maarten Vandevoordt/Vandevoordt;GK;74;BEL;02
Willi Orbán/Orbán;CB;79;HUN;92;s
Castello Lukeba/Lukeba;CB;79;FRA;02;L
David Raum/Raum;LB;79;GER;98;L
Ridle Baku/Baku;RB;76;GER;98
Xaver Schlager/Schlager;CM;81;AUT;97;w
Assan Ouédraogo/Ouédraogo;CM;70;GER;06
Christoph Baumgartner/Baumgartner;CAM;79;AUT;99
Antonio Nusa/Nusa;LW;75;NOR;05;fd
Johan Bakayoko/Bakayoko;RW;76;BEL;03;L
Yan Diomande/Diomande;RW;70;CIV;06
Rômulo;ST;72;BRA;02
Conrad Harder/Harder;ST;71;DEN;05
@SGE
Kauã Santos/Kauã Santos;GK;72;BRA;03
Robin Koch/Koch;CB;79;GER;96
Arthur Theate/Theate;CB;78;BEL;00;L
Rasmus Kristensen/Kristensen;RB;76;DEN;97
Nathaniel Brown/Brown;LB;73;GER;03;L
Ellyes Skhiri/Skhiri;CDM;78;TUN;95;w
Hugo Larsson/Larsson;CM;77;SWE;04
Mario Götze/Götze;CAM;77;GER;92
Can Uzun/Uzun;CAM;74;TUR;05
Fares Chaïbi/Chaïbi;CAM;75;ALG;02
Ritsu Doan/Doan;RW;78;JPN;98;L
Ansgar Knauff/Knauff;RW;74;GER;02
Jonathan Burkardt/Burkardt;ST;78;GER;00
@VFB
Alexander Nübel/Nübel;GK;80;GER;96
Jeff Chabot/Chabot;CB;76;GER;98;L
Finn Jeltsch/Jeltsch;CB;72;GER;06
Maximilian Mittelstädt/Mittelstädt;LB;77;GER;97;L
Angelo Stiller/Stiller;CDM;80;GER;01;p
Atakan Karazor/Karazor;CDM;75;GER;96
Chema Andrés/Chema;CM;73;ESP;05
Bilal El Khannouss/El Khannouss;CAM;77;MAR;04
Chris Führich/Führich;LW;76;GER;98
Jamie Leweling/Leweling;RW;76;GER;01
Deniz Undav/Undav;ST;79;GER;96
Ermedin Demirović/Demirović;ST;77;BIH;98
@SCF
Noah Atubolu/Atubolu;GK;77;GER;02
Matthias Ginter/Ginter;CB;77;GER;94
Philipp Lienhart/Lienhart;CB;76;AUT;96
Christian Günter/Günter;LB;74;GER;93;L
Johan Manzambi/Manzambi;CM;70;SUI;05
Vincenzo Grifo/Grifo;LM;77;ITA;93;p
Jan-Niklas Beste/Beste;LM;74;GER;99;L
Lucas Höler/Höler;ST;73;GER;94
Igor Matanović/Matanović;ST;72;CRO;03
@INT
Yann Sommer/Sommer;GK;84;SUI;88
Josep Martínez/J. Martínez;GK;76;ESP;98
Alessandro Bastoni/Bastoni;CB;86;ITA;99;pL
Manuel Akanji/Akanji;CB;82;SUI;95
Francesco Acerbi/Acerbi;CB;79;ITA;88;L
Stefan de Vrij/De Vrij;CB;79;NED;92
Yann Bisseck/Bisseck;CB;78;GER;00
Federico Dimarco/Dimarco;LB;84;ITA;97;pL
Denzel Dumfries/Dumfries;RB;82;NED;96;s
Nicolò Barella/Barella;CM;86;ITA;97
Hakan Çalhanoğlu/Çalhanoğlu;CDM;85;TUR;94;p
Henrikh Mkhitaryan/Mkhitaryan;CM;79;ARM;89
Davide Frattesi/Frattesi;CM;79;ITA;99
Piotr Zieliński/Zieliński;CM;79;POL;94
Petar Sučić/Sučić;CM;74;CRO;03
Lautaro Martínez/Lautaro;ST;88;ARG;97;k
Marcus Thuram/M. Thuram;ST;84;FRA;97;s
Ange-Yoan Bonny/Bonny;ST;75;FRA;03
Pio Esposito/Esposito;ST;72;ITA;05
@MIL
Mike Maignan/Maignan;GK;87;FRA;95
Fikayo Tomori/Tomori;CB;80;ENG;97;f
Strahinja Pavlović/S. Pavlović;CB;78;SRB;01;L
Matteo Gabbia/Gabbia;CB;77;ITA;99
Koni De Winter/De Winter;CB;75;BEL;02
Pervis Estupiñán/Estupiñán;LB;77;ECU;98;L
Alexis Saelemaekers/Saelemaekers;RB;77;BEL;99
Luka Modrić/Modrić;CM;84;CRO;85;p
Adrien Rabiot/Rabiot;CM;81;FRA;95;L
Youssouf Fofana/Y. Fofana;CDM;79;FRA;99
Samuele Ricci/Ricci;CDM;77;ITA;01
Ruben Loftus-Cheek/Loftus-Cheek;CM;77;ENG;96
Ardon Jashari/Jashari;CM;74;SUI;02
Christian Pulisic/Pulisic;RW;84;USA;98;d
Rafael Leão/Leão;LW;85;POR;99;fd
Christopher Nkunku/Nkunku;ST;79;FRA;97
Santiago Giménez/S. Giménez;ST;77;MEX;01
@JUV
Michele Di Gregorio/Di Gregorio;GK;80;ITA;97
Mattia Perin/Perin;GK;76;ITA;92
Gleison Bremer/Bremer;CB;84;BRA;97;s
Pierre Kalulu/Kalulu;CB;79;FRA;00
Federico Gatti/Gatti;CB;77;ITA;98
Lloyd Kelly/Kelly;CB;75;ENG;98;L
Andrea Cambiaso/Cambiaso;LB;81;ITA;00
Juan Cabal/Cabal;LB;74;COL;01;L
Manuel Locatelli/Locatelli;CDM;82;ITA;98;p
Khéphren Thuram/K. Thuram;CM;81;FRA;01
Teun Koopmeiners/Koopmeiners;CM;79;NED;98;L
Weston McKennie/McKennie;CM;77;USA;98
Kenan Yıldız/Yıldız;LW;83;TUR;05;d
Francisco Conceição/Conceição;RW;79;POR;02;dL
Edon Zhegrova/Zhegrova;RW;78;KVX;99;dL
Dušan Vlahović/Vlahović;ST;81;SRB;00;L
Jonathan David/David;ST;82;CAN;00
Loïs Openda/Openda;ST;80;BEL;00;f
@NAP
Alex Meret/Meret;GK;80;ITA;97
Vanja Milinković-Savić/V. Milinković-Savić;GK;78;SRB;97
Alessandro Buongiorno/Buongiorno;CB;81;ITA;99;L
Amir Rrahmani/Rrahmani;CB;80;KVX;94
Sam Beukema/Beukema;CB;78;NED;98
Giovanni Di Lorenzo/Di Lorenzo;RB;82;ITA;93
Mathías Olivera/Olivera;LB;77;URU;97;L
Leonardo Spinazzola/Spinazzola;LB;75;ITA;93
Stanislav Lobotka/Lobotka;CDM;82;SVK;94;p
Scott McTominay/McTominay;CM;85;SCO;96;s
André-Frank Zambo Anguissa/Anguissa;CM;81;CMR;95;s
Kevin De Bruyne/De Bruyne;CAM;86;BEL;91;p
Billy Gilmour/Gilmour;CM;76;SCO;01
Matteo Politano/Politano;RW;78;ITA;93;L
David Neres/Neres;RW;78;BRA;97;dL
Noa Lang/Lang;LW;78;NED;99
Rasmus Højlund/Højlund;ST;79;DEN;03;L
Romelu Lukaku/Lukaku;ST;80;BEL;93;sL
Lorenzo Lucca/Lucca;ST;75;ITA;00;s
@ATA
Marco Carnesecchi/Carnesecchi;GK;80;ITA;00
Isak Hien/Hien;CB;79;SWE;99
Odilon Kossounou/Kossounou;CB;77;CIV;01
Berat Djimsiti/Djimsiti;CB;77;ALB;93
Sead Kolašinac/Kolašinac;CB;76;BIH;93;L
Raoul Bellanova/Bellanova;RB;77;ITA;00
Davide Zappacosta/Zappacosta;RB;76;ITA;92
Éderson;CM;81;BRA;99
Marten de Roon/De Roon;CDM;78;NED;91
Mario Pašalić/Pašalić;CM;77;CRO;95
Lazar Samardžić/Samardžić;CAM;76;SRB;02;L
Charles De Ketelaere/De Ketelaere;CAM;81;BEL;01;L
Ademola Lookman/Lookman;LW;83;NGA;97;d
Kamaldeen Sulemana/Sulemana;LW;74;GHA;02
Gianluca Scamacca/Scamacca;ST;78;ITA;99
Nikola Krstović/Krstović;ST;77;MNE;00
@ROM
Mile Svilar/Svilar;GK;83;SRB;99
Gianluca Mancini/Mancini;CB;79;ITA;96
Evan N'Dicka/N'Dicka;CB;79;CIV;99;L
Mario Hermoso/Hermoso;CB;77;ESP;95;L
Angeliño;LB;77;ESP;97;L
Wesley;RB;76;BRA;03
Zeki Çelik/Çelik;RB;75;TUR;97
Manu Koné/Koné;CM;81;FRA;01
Bryan Cristante/Cristante;CM;77;ITA;95
Lorenzo Pellegrini/Pellegrini;CAM;78;ITA;96
Paulo Dybala/Dybala;CAM;82;ARG;93;dL
Matías Soulé/Soulé;RW;79;ARG;03;L
Leon Bailey/Bailey;RW;76;JAM;97;fL
Stephan El Shaarawy/El Shaarawy;LW;75;ITA;92
Artem Dovbyk/Dovbyk;ST;78;UKR;97;s
Evan Ferguson/Ferguson;ST;74;IRL;04
@LAZ
Ivan Provedel/Provedel;GK;79;ITA;94
Alessio Romagnoli/Romagnoli;CB;79;ITA;95;L
Mario Gila/Gila;CB;78;ESP;00
Nuno Tavares/Tavares;LB;76;POR;00;L
Adam Marušić/Marušić;RB;76;MNE;92
Nicolò Rovella/Rovella;CDM;78;ITA;01
Matteo Guendouzi/Guendouzi;CM;79;FRA;99
Mattia Zaccagni/Zaccagni;LW;79;ITA;95
Gustav Isaksen/Isaksen;RW;75;DEN;01;L
Pedro;RW;75;ESP;87
Taty Castellanos/Castellanos;ST;77;ARG;98
Boulaye Dia/Dia;ST;75;SEN;96
@FIO
David de Gea/De Gea;GK;82;ESP;90
Pietro Comuzzo/Comuzzo;CB;72;ITA;05
Luca Ranieri/Ranieri;CB;75;ITA;99;L
Robin Gosens/Gosens;LB;77;GER;94;L
Dodô;RB;78;BRA;98
Fabiano Parisi/Parisi;LB;72;ITA;00;L
Nicolò Fagioli/Fagioli;CM;76;ITA;01
Rolando Mandragora/Mandragora;CM;75;ITA;97;L
Albert Guðmundsson/Guðmundsson;CAM;78;ISL;97
Moise Kean/Kean;ST;81;ITA;00;f
Edin Džeko/Džeko;ST;75;BIH;86;s
@BOL
Łukasz Skorupski/Skorupski;GK;78;POL;91
Jhon Lucumí/Lucumí;CB;79;COL;98;L
Juan Miranda/Miranda;LB;75;ESP;00;L
Remo Freuler/Freuler;CDM;77;SUI;92
Lewis Ferguson/L. Ferguson;CM;78;SCO;99
Jens Odgaard/Odgaard;CAM;74;DEN;99
Riccardo Orsolini/Orsolini;RW;79;ITA;97;L
Federico Bernardeschi/Bernardeschi;RW;75;ITA;94;L
Nicolò Cambiaghi/Cambiaghi;LW;73;ITA;00
Santiago Castro/Castro;ST;76;ARG;04
Ciro Immobile/Immobile;ST;75;ITA;90;k
@COM
Jean Butez/Butez;GK;76;FRA;95
Marc-Oliver Kempf/Kempf;CB;75;GER;95;L
Jacobo Ramón/Ramón;CB;71;ESP;05
Máximo Perrone/Perrone;CM;76;ARG;03
Sergi Roberto/Sergi Roberto;CM;74;ESP;92
Lucas Da Cunha/Da Cunha;CM;75;FRA;01
Nico Paz/Paz;CAM;80;ARG;04;dL
Jesús Rodríguez/Jesús R.;LW;72;ESP;05;L
Assane Diao/Diao;RW;73;SEN;05
Álvaro Morata/Morata;ST;77;ESP;92
@PSG
Lucas Chevalier/Chevalier;GK;82;FRA;01
Marquinhos;CB;85;BRA;94
Willian Pacho/Pacho;CB;84;ECU;01;L
Illia Zabarnyi/Zabarnyi;CB;79;UKR;02
Lucas Beraldo/Beraldo;CB;76;BRA;03;L
Lucas Hernández/L. Hernández;CB;80;FRA;96;L
Achraf Hakimi/Hakimi;RB;88;MAR;98;f
Nuno Mendes/N. Mendes;LB;87;POR;02;fL
Vitinha;CM;88;POR;00;p
João Neves/J. Neves;CM;86;POR;04;w
Fabián Ruiz/Fabián;CM;84;ESP;96;pL
Warren Zaïre-Emery/Zaïre-Emery;CM;80;FRA;06
Senny Mayulu/Mayulu;CM;70;FRA;06
Lee Kang-in/Lee;CAM;79;KOR;01;L
Désiré Doué/Doué;LW;85;FRA;05;d
Khvicha Kvaratskhelia/Kvaratskhelia;LW;87;GEO;01;d
Bradley Barcola/Barcola;LW;83;FRA;02;f
Ousmane Dembélé/Dembélé;RW;89;FRA;97;fd
Gonçalo Ramos/G. Ramos;ST;79;POR;01
Ibrahim Mbaye/Mbaye;LW;64;SEN;08;f
@OLM
Gerónimo Rulli/Rulli;GK;81;ARG;92
Leonardo Balerdi/Balerdi;CB;79;ARG;99
Nayef Aguerd/Aguerd;CB;78;MAR;96;L
Facundo Medina/Medina;CB;77;ARG;99;L
CJ Egan-Riley/Egan-Riley;CB;70;ENG;03
Emerson Palmieri/Emerson;LB;75;ITA;94;L
Pierre-Emile Højbjerg/Højbjerg;CDM;80;DEN;95
Angel Gomes/A. Gomes;CAM;77;ENG;00
Matt O'Riley/O'Riley;CM;77;DEN;00;L
Mason Greenwood/Greenwood;RW;82;ENG;01;k
Igor Paixão/Paixão;LW;77;BRA;00;L
Timothy Weah/Weah;RW;75;USA;00
Amine Gouiri/Gouiri;ST;79;ALG;00
Pierre-Emerick Aubameyang/Aubameyang;ST;78;GAB;89;f
@ASM
Philipp Köhn/Köhn;GK;75;SUI;98
Mohammed Salisu/Salisu;CB;78;GHA;99;L
Thilo Kehrer/Kehrer;CB;76;GER;96
Eric Dier/Dier;CB;75;ENG;94
Vanderson;RB;78;BRA;01
Caio Henrique/Caio Henrique;LB;76;BRA;97;L
Denis Zakaria/Zakaria;CDM;79;SUI;96
Lamine Camara/Camara;CM;77;SEN;04
Paul Pogba/Pogba;CM;75;FRA;93
Takumi Minamino/Minamino;CAM;77;JPN;95
Maghnes Akliouche/Akliouche;RW;79;FRA;02;L
Ansu Fati/Ansu Fati;LW;75;ESP;02
Folarin Balogun/Balogun;ST;77;USA;01
@LIL
Berke Özer/Özer;GK;74;TUR;00
Aïssa Mandi/Mandi;CB;74;ALG;91
Nathan Ngoy/Ngoy;CB;71;BEL;03
Romain Perraud/Perraud;LB;74;FRA;97;L
Benjamin André/André;CDM;77;FRA;90;w
Ayyoub Bouaddi/Bouaddi;CM;70;FRA;07
Hákon Arnar Haraldsson/Haraldsson;CAM;77;ISL;03
Matías Fernández-Pardo/Fernández-Pardo;RW;71;BEL;05
Hamza Igamane/Igamane;ST;72;MAR;02
Olivier Giroud/Giroud;ST;75;FRA;86;s
@LYO
Dominik Greif/Greif;GK;74;SVK;97
Moussa Niakhaté/Niakhaté;CB;77;SEN;96;L
Nicolás Tagliafico/Tagliafico;LB;77;ARG;92;L
Tanner Tessmann/Tessmann;CM;74;USA;01
Corentin Tolisso/Tolisso;CM;77;FRA;94
Pavel Šulc/Šulc;CAM;74;CZE;00
Malick Fofana/M. Fofana;LW;77;BEL;05;f
Ernest Nuamah/Nuamah;RW;74;GHA;03
Martín Satriano/Satriano;ST;71;URU;01
@LEN
Robin Risser/Risser;GK;72;FRA;04
Saud Abdulhamid/Abdulhamid;RB;73;KSA;99
Adrien Thomasson/Thomasson;CM;75;FRA;93
Florian Thauvin/Thauvin;RW;77;FRA;93;L
Wesley Saïd/Saïd;ST;73;FRA;95
@PSV
Walter Benítez/Benítez;GK;79;ARG;93
Ryan Flamingo/Flamingo;CB;75;NED;02
Armando Obispo/Obispo;CB;73;NED;99
Sergiño Dest/Dest;RB;76;USA;00
Mauro Júnior/Mauro Júnior;LB;74;BRA;99;L
Joey Veerman/Veerman;CM;79;NED;98;p
Jerdy Schouten/Schouten;CDM;76;NED;97
Ismael Saibari/Saibari;CAM;77;MAR;01
Guus Til/Til;CAM;75;NED;97
Paul Wanner/Wanner;CAM;72;GER;05;L
Ivan Perišić/Perišić;LW;76;CRO;89
Couhaib Driouech/Driouech;LW;72;MAR;02
Ricardo Pepi/Pepi;ST;74;USA;03
@AJA
Vítězslav Jaroš/Jaroš;GK;72;CZE;01
Remko Pasveer/Pasveer;GK;71;NED;83
Josip Šutalo/Šutalo;CB;76;CRO;00
Youri Baas/Baas;CB;73;NED;03;L
Anton Gaaei/Gaaei;RB;71;DEN;02
Jorthy Mokio/Mokio;CB;62;BEL;08
Kenneth Taylor/Taylor;CM;77;NED;02;L
Davy Klaassen/Klaassen;CM;73;NED;93
Youri Regeer/Regeer;CM;71;NED;03
Kian Fitz-Jim/Fitz-Jim;CM;66;NED;03
Oscar Gloukh/Gloukh;CAM;75;ISR;04;d
Rayane Bounida/Bounida;CAM;62;BEL;06
Steven Berghuis/Berghuis;RW;75;NED;91;L
Mika Godts/Godts;LW;73;BEL;05;dL
Wout Weghorst/Weghorst;ST;74;NED;92;s
@FEY
Timon Wellenreuther/Wellenreuther;GK;74;GER;95
Gernot Trauner/Trauner;CB;76;AUT;92
Tsuyoshi Watanabe/Watanabe;CB;72;JPN;97
Givairo Read/Read;RB;66;NED;06
Quinten Timber/Q. Timber;CM;77;NED;01
Hwang In-beom/Hwang In-beom;CM;76;KOR;96
Sem Steijn/Steijn;CAM;74;NED;01
Anis Hadj Moussa/Hadj Moussa;RW;74;ALG;02;L
Gonçalo Borges/Borges;RW;70;POR;01
Ayase Ueda/Ueda;ST;75;JPN;98
@BEN
Anatoliy Trubin/Trubin;GK;80;UKR;01
Nicolás Otamendi/Otamendi;CB;78;ARG;88;s
António Silva/A. Silva;CB;78;POR;03
Tomás Araújo/T. Araújo;CB;76;POR;02
Samuel Dahl/Dahl;LB;72;SWE;03;L
Amar Dedić/Dedić;RB;76;BIH;02
Enzo Barrenechea/Barrenechea;CDM;75;ARG;01
Fredrik Aursnes/Aursnes;CM;78;NOR;95
Richard Ríos/Ríos;CM;77;COL;00
Georgiy Sudakov/Sudakov;CAM;78;UKR;02
Andreas Schjelderup/Schjelderup;LW;74;DEN;04;L
Gianluca Prestianni/Prestianni;RW;70;ARG;06;L
Vangelis Pavlidis/Pavlidis;ST;79;GRE;98
Franjo Ivanović/Ivanović;ST;72;CRO;03
@POR
Diogo Costa/D. Costa;GK;85;POR;99
Jan Bednarek/Bednarek;CB;75;POL;96
Jakub Kiwior/Kiwior;CB;76;POL;00;L
Martim Fernandes/Martim;RB;72;POR;06
Francisco Moura/Moura;LB;72;POR;99;L
Alan Varela/Varela;CDM;78;ARG;01
Victor Froholdt/Froholdt;CM;72;DEN;06
Gabri Veiga/Gabri Veiga;CM;77;ESP;02
Rodrigo Mora/Mora;CAM;72;POR;07;d
Pepê;LW;76;BRA;97
Borja Sainz/Sainz;LW;73;ESP;01
William Gomes/W. Gomes;RW;70;BRA;06;L
Samu Aghehowa/Samu;ST;78;ESP;04;s
@SCP
Rui Silva/R. Silva;GK;79;POR;94
Ousmane Diomande/O. Diomande;CB;79;CIV;03
Gonçalo Inácio/Inácio;CB;80;POR;01;L
Zeno Debast/Debast;CB;75;BEL;03
Maximiliano Araújo/M. Araújo;LB;76;URU;00;L
Iván Fresneda/Fresneda;RB;70;ESP;04
Morten Hjulmand/Hjulmand;CDM;81;DEN;99;w
Hidemasa Morita/Morita;CM;77;JPN;95
Pedro Gonçalves/Pote;CAM;79;POR;98
Francisco Trincão/Trincão;RW;80;POR;99;L
Geovany Quenda/Quenda;RW;74;POR;07;L
Luis Suárez/Lu. Suárez;ST;77;COL;97
@GAL
Uğurcan Çakır/Çakır;GK;79;TUR;96
Davinson Sánchez/D. Sánchez;CB;79;COL;96;s
Abdülkerim Bardakcı/Bardakcı;CB;76;TUR;94;L
Wilfried Singo/Singo;RB;77;CIV;00
Lucas Torreira/Torreira;CDM;78;URU;96;w
Gabriel Sara/Sara;CM;78;BRA;99
İlkay Gündoğan/Gündoğan;CM;80;GER;90;p
Barış Alper Yılmaz/Barış Alper;LW;77;TUR;00;f
Yunus Akgün/Akgün;RW;74;TUR;00;L
Leroy Sané/Sané;RW;81;GER;96;fL
Victor Osimhen/Osimhen;ST;86;NGA;98;fk
Mauro Icardi/Icardi;ST;77;ARG;93
@FEN
Ederson;GK;84;BRA;93;p
Milan Škriniar/Škriniar;CB;81;SVK;95
Çağlar Söyüncü/Söyüncü;CB;75;TUR;96
Archie Brown/A. Brown;LB;73;ENG;02;L
Nélson Semedo/Semedo;RB;75;POR;93
Edson Álvarez/E. Álvarez;CDM;78;MEX;97;w
Fred;CM;77;BRA;93
Sebastian Szymański/Szymański;CAM;77;POL;99;L
Marco Asensio/Asensio;CAM;80;ESP;96;L
Talisca;CAM;76;BRA;94;L
Kerem Aktürkoğlu/Aktürkoğlu;LW;78;TUR;98
Dorgeles Nene/Nene;RW;73;MLI;02
Youssef En-Nesyri/En-Nesyri;ST;78;MAR;97;s
Jhon Durán/Durán;ST;77;COL;03
@HIL
Yassine Bounou/Bounou;GK;84;MAR;91
Kalidou Koulibaly/Koulibaly;CB;81;SEN;91;s
Hassan Tambakti/Tambakti;CB;71;KSA;99
Ali Lajami/Lajami;CB;68;KSA;96
Theo Hernández/T. Hernández;LB;83;FRA;97;fL
Yasser Al-Shahrani/Al-Shahrani;LB;66;KSA;92;L
João Cancelo/Cancelo;RB;82;POR;94
Rúben Neves/R. Neves;CDM;81;POR;97;p
Sergej Milinković-Savić/Milinković-Savić;CM;82;SRB;95;s
Mohamed Kanno/Kanno;CM;70;KSA;94
Nasser Al-Dawsari/N. Al-Dawsari;CM;65;KSA;98
Malcom;RW;80;BRA;97;L
Salem Al-Dawsari/Al-Dawsari;LW;77;KSA;91
Darwin Núñez/Núñez;ST;80;URU;99;f
Marcos Leonardo/M. Leonardo;ST;76;BRA;03
Abdullah Al-Hamdan/Al-Hamdan;ST;64;KSA;99
@NAS
Bento;GK;78;BRA;99
Nawaf Al-Aqidi/Al-Aqidi;GK;66;KSA;00
Íñigo Martínez/Í. Martínez;CB;80;ESP;91;L
Mohamed Simakan/Simakan;CB;78;FRA;00
Abdulelah Al-Amri/Al-Amri;CB;66;KSA;97
Sultan Al-Ghannam/Al-Ghannam;RB;66;KSA;94
Nawaf Boushal/Boushal;LB;63;KSA;99;L
Marcelo Brozović/Brozović;CDM;80;CRO;92;p
João Félix/Félix;CAM;80;POR;99
Kingsley Coman/Coman;LW;81;FRA;96;f
Sadio Mané/Mané;LW;80;SEN;92
Ayman Yahya/Yahya;LW;64;KSA;01
Cristiano Ronaldo/C. Ronaldo;ST;84;POR;85;k
@ITT
Predrag Rajković/Rajković;GK;77;SRB;95
Danilo Pereira/Danilo P.;CB;76;POR;91
Fabinho;CDM;79;BRA;93;w
N'Golo Kanté/Kanté;CDM;80;FRA;91;w
Houssem Aouar/Aouar;CAM;77;ALG;98
Moussa Diaby/Diaby;RW;79;FRA;99;f
Steven Bergwijn/Bergwijn;LW;77;NED;97
Karim Benzema/Benzema;ST;84;FRA;87;kp
Abderrazak Hamdallah/Hamdallah;ST;72;MAR;90
Saleh Al-Shehri/Al-Shehri;ST;64;KSA;93
@AHL
Édouard Mendy/É. Mendy;GK;81;SEN;92
Merih Demiral/Demiral;CB;79;TUR;98;s
Roger Ibañez/Ibañez;CB;78;BRA;98
Ali Majrashi/Majrashi;RB;63;KSA;99
Franck Kessié/Kessié;CM;79;CIV;96;s
Enzo Millot/Millot;CAM;77;FRA;02
Riyad Mahrez/Mahrez;RW;82;ALG;91;dL
Galeno;LW;78;BRA;97
Ivan Toney/Toney;ST;82;ENG;96;k
Firas Al-Buraikan/Al-Buraikan;ST;68;KSA;00
@QAD
Koen Casteels/Casteels;GK;79;BEL;92
Nacho Fernández/Nacho;CB;77;ESP;90
Nahitan Nández/Nández;CM;77;URU;95;w
Christopher Bonsu Baah/Bonsu Baah;RW;70;GHA;04
Julián Quiñones/Quiñones;ST;77;MEX;97
Mateo Retegui/Retegui;ST;80;ITA;99;k
@MIA
Óscar Ustari/Ustari;GK;66;ARG;86
Maximiliano Falcón/Falcón;CB;67;URU;97
Noah Allen/Allen;LB;62;USA;04;L
Rodrigo De Paul/De Paul;CM;80;ARG;94;w
Telasco Segovia/Segovia;CM;71;VEN;03
Baltasar Rodríguez/Baltasar;CM;63;ARG;03
Benjamin Cremaschi/Cremaschi;CM;63;USA;05
Tadeo Allende/Allende;RW;72;ARG;99
Lionel Messi/Messi;RW;87;ARG;87;pdkL
Luis Suárez/Suárez;ST;77;URU;87;k
@LAF
Hugo Lloris/Lloris;GK;78;FRA;86
Aaron Long/Long;CB;67;USA;92
Ryan Hollingshead/Hollingshead;LB;64;USA;91;L
Mark Delgado/Delgado;CM;66;USA;95
Timothy Tillman/T. Tillman;CAM;70;USA;99
Denis Bouanga/Bouanga;LW;79;GAB;94;fL
Son Heung-min/Son;LW;84;KOR;92;fk
@LAG
Novak Mićović/Mićović;GK;64;SRB;01
Maya Yoshida/Yoshida;CB;66;JPN;88
Miki Yamane/Yamane;RB;65;JPN;93
John Nelson/Nelson;LB;61;USA;98;L
Edwin Cerrillo/Cerrillo;CDM;62;USA;00
Riqui Puig/Puig;CM;77;ESP;99;p
Marco Reus/Reus;CAM;76;GER;89
Gabriel Pec/Pec;RW;74;BRA;01
Joseph Paintsil/Paintsil;LW;74;GHA;97;f
@VAN
Yohei Takaoka/Takaoka;GK;70;JPN;96
Tristan Blackmon/Blackmon;CB;64;USA;96
Andrés Cubas/Cubas;CDM;70;PAR;96;w
Sebastian Berhalter/Berhalter;CM;65;USA;01
Ryan Gauld/Gauld;CAM;73;SCO;95
Thomas Müller/T. Müller;CAM;80;GER;89;p
Ali Ahmed/Ahmed;LW;63;CAN;00
Brian White/B. White;ST;70;USA;96
@CIN
Roman Celentano/Celentano;GK;68;USA;00
Miles Robinson/M. Robinson;CB;70;USA;97
Obinna Nwobodo/Nwobodo;CDM;67;NGA;96
Pavel Bucha/Bucha;CM;68;CZE;98
Evander;CAM;76;BRA;98;p
Luca Orellano/Orellano;LW;68;ARG;00
@CLB
Patrick Schulte/Schulte;GK;68;USA;01
Steven Moreira/Moreira;RB;63;CPV;94
Max Arfsten/Arfsten;LB;65;USA;01;L
Sean Zawadzki/Zawadzki;CDM;61;USA;99
Darlington Nagbe/Nagbe;CM;66;USA;90
Diego Rossi/Rossi;ST;72;URU;98
Wessam Abou Ali/Abou Ali;ST;70;EGY;99
@SEA
Stefan Frei/Frei;GK;67;SUI;86
Jackson Ragen/Ragen;CB;65;USA;98
Obed Vargas/O. Vargas;CM;65;MEX;05
Cristian Roldán/Roldán;CM;69;USA;95
Albert Rusnák/Rusnák;CAM;71;SVK;94
Pedro de la Vega/De la Vega;RW;67;ARG;01
Jordan Morris/Morris;ST;67;USA;94
@CEL
Kasper Schmeichel/K. Schmeichel;GK;76;DEN;86
Cameron Carter-Vickers/Carter-Vickers;CB;76;USA;97
Auston Trusty/Trusty;CB;72;USA;98;L
Liam Scales/Scales;CB;71;IRL;98;L
Alistair Johnston/Johnston;RB;73;CAN;98
Kieran Tierney/Tierney;LB;74;SCO;97;L
Callum McGregor/McGregor;CM;77;SCO;93;p
Arne Engels/Engels;CM;75;BEL;03
Reo Hatate/Hatate;CM;75;JPN;97
Luke McCowan/McCowan;CM;69;SCO;97
Daizen Maeda/Maeda;LW;78;JPN;97;f
Benjamin Nygren/Nygren;LW;73;SWE;01
Kelechi Iheanacho/Iheanacho;ST;72;NGA;96
Adam Idah/Idah;ST;71;IRL;01
@BRU
Simon Mignolet/Mignolet;GK;75;BEL;88
Nordin Jackers/Jackers;GK;71;BEL;97
Brandon Mechele/Mechele;CB;74;BEL;93
Joel Ordóñez/Ordóñez;CB;74;ECU;04;L
Joaquin Seys/Seys;LB;69;BEL;05;L
Raphael Onyedika/Onyedika;CDM;76;NGA;01;w
Hans Vanaken/Vanaken;CM;77;BEL;92;p
Hugo Vetlesen/Vetlesen;CM;73;NOR;00
Aleksandar Stanković/Stanković;CM;70;SRB;05
Christos Tzolis/Tzolis;LW;78;GRE;02;L
Carlos Forbs/Forbs;RW;73;POR;04;f
Nicolò Tresoldi/Tresoldi;ST;72;GER;04
@SAL
Alexander Schlager/A. Schlager;GK;71;AUT;96
Jacob Rasmussen/Rasmussen;CB;69;DEN;97
Stefan Lainer/Lainer;RB;67;AUT;92
Maurits Kjærgaard/Kjærgaard;CM;72;DEN;03
Mads Bidstrup/Bidstrup;CM;70;DEN;01
Kerim Alajbegović/Alajbegović;LW;67;BIH;07;L
Edmund Baidoo/Baidoo;LW;63;GHA;06
Petar Ratkov/Ratkov;ST;67;SRB;03
Karim Onisiwo/Onisiwo;ST;66;AUT;92
@OLY
Konstantinos Tzolakis/Tzolakis;GK;75;GRE;02
Panagiotis Retsos/Retsos;CB;74;GRE;98
Rodinei;RB;71;BRA;92
Francisco Ortega/Ortega;LB;72;ARG;99;L
Santiago Hezze/Hezze;CDM;74;ARG;01
Christos Mouzakitis/Mouzakitis;CM;66;GRE;06
Chiquinho;CAM;75;POR;95
Daniel Podence/Podence;LW;75;POR;95;d
Gelson Martins/Gelson;RW;75;POR;95;f
Ayoub El Kaabi/El Kaabi;ST;78;MAR;93;k
Mehdi Taremi/Taremi;ST;77;IRN;92
@FLA
Agustín Rossi/A. Rossi;GK;78;ARG;95
Léo Ortiz/Léo Ortiz;CB;77;BRA;96
Léo Pereira/Léo Pereira;CB;75;BRA;96;L
Danilo;CB;74;BRA;91
Alex Sandro/Alex Sandro;LB;74;BRA;91;L
Guillermo Varela/G. Varela;RB;72;URU;93
Jorginho;CDM;77;ITA;91;p
Saúl Ñíguez/Saúl;CM;75;ESP;94
Giorgian de Arrascaeta/Arrascaeta;CAM;81;URU;94;pL
Jorge Carrascal/Carrascal;CAM;76;COL;98
Luiz Araújo/Luiz Araújo;RW;75;BRA;96;L
Gonzalo Plata/Plata;RW;75;ECU;00
Samuel Lino/Lino;LW;76;BRA;99;L
Bruno Henrique/B. Henrique;LW;74;BRA;90
Pedro Guilherme/Pedro G.;ST;78;BRA;97;k
Wallace Yan/Wallace Yan;ST;63;BRA;04
@PAL
Weverton;GK;75;BRA;87
Carlos Miguel/C. Miguel;GK;72;BRA;98
Gustavo Gómez/G. Gómez;CB;77;PAR;93;s
Murilo Cerqueira/M. Cerqueira;CB;73;BRA;97
Joaquín Piquerez/Piquerez;LB;76;URU;98;L
Khellven;RB;70;BRA;01
Aníbal Moreno/A. Moreno;CDM;74;ARG;99
Andreas Pereira/A. Pereira;CAM;77;BRA;96
Raphael Veiga/R. Veiga;CAM;75;BRA;95;L
Maurício;CAM;73;BRA;01
Facundo Torres/F. Torres;LW;76;URU;00
Ramón Sosa/Sosa;LW;73;PAR;99
Vitor Roque/Vitor Roque;ST;76;BRA;05;f
José Manuel López/Flaco López;ST;75;ARG;00
Luighi;ST;62;BRA;06
@BOC
Agustín Marchesín/Marchesín;GK;72;ARG;88
Leandro Brey/Brey;GK;62;ARG;02
Marcos Rojo/Rojo;CB;70;ARG;90;L
Ayrton Costa/A. Costa;CB;68;ARG;99
Lautaro Blanco/Blanco;LB;69;ARG;99;L
Leandro Paredes/Paredes;CDM;78;ARG;94;p
Ander Herrera/A. Herrera;CM;71;ESP;89
Milton Delgado/M. Delgado;CDM;64;ARG;05
Exequiel Zeballos/Zeballos;LW;69;ARG;02
Carlos Palacios/C. Palacios;RW;70;CHI;00
Miguel Merentiel/Merentiel;ST;72;URU;96
Edinson Cavani/Cavani;ST;72;URU;87;k
@RIV
Franco Armani/Armani;GK;74;ARG;86
Germán Pezzella/Pezzella;CB;74;ARG;91
Lucas Martínez Quarta/Martínez Quarta;CB;74;ARG;96
Marcos Acuña/Acuña;LB;74;ARG;91;L
Gonzalo Montiel/Montiel;RB;74;ARG;97
Enzo Pérez/E. Pérez;CDM;69;ARG;86
Kevin Castaño/Castaño;CDM;72;COL;00
Giuliano Galoppo/Galoppo;CM;68;ARG;99
Juan Fernando Quintero/Quintero;CAM;74;COL;93;L
Ian Subiabre/Subiabre;RW;63;ARG;07;L
Maximiliano Salas/Salas;ST;72;ARG;97
Sebastián Driussi/Driussi;ST;73;ARG;96
Miguel Borja/Borja;ST;72;COL;93
@SAN
Gabriel Brazão/Brazão;GK;68;BRA;00
Luan Peres/Luan Peres;CB;64;BRA;94;L
Zé Rafael/Zé Rafael;CM;67;BRA;93
Gabriel Bontempo/Bontempo;CM;60;BRA;06
Thaciano;CAM;65;BRA;95
Álvaro Barreal/Barreal;LM;65;ARG;00;L
Robinho Jr./Robinho Jr.;RW;60;BRA;07
Guilherme;LW;65;BRA;95
Tiquinho Soares/Tiquinho;ST;65;BRA;91
Neymar;LW;80;BRA;92;dp
@SAD
Meshaal Barsham/Barsham;GK;67;QAT;98
Boualem Khoukhi/Khoukhi;CB;67;QAT;90
Pedro Miguel/P. Miguel;RB;64;QAT;90
Paulo Otávio/Paulo Otávio;LB;66;BRA;94;L
Hassan Al-Haydos/Al-Haydos;RW;67;QAT;90
Claudinho;CAM;74;BRA;97
Roberto Firmino/Firmino;CAM;77;BRA;91
Akram Afif/Afif;LW;79;QAT;96;d
Rafa Mújica/Mújica;ST;73;ESP;98
`;

/** Legends: retired greats. Name[/Short];POS;OVR;NATION;tags */
export const REAL_LEGENDS = `
Pelé;CAM;98;BRA;kd
Diego Maradona/Maradona;CAM;97;ARG;dL
Johan Cruyff/Cruyff;ST;96;NED;dp
Zinedine Zidane/Zidane;CAM;96;FRA;pd
Ronaldo Nazário/R9;ST;96;BRA;fk
Ronaldinho;LW;94;BRA;dp
Thierry Henry/Henry;ST;93;FRA;fk
Franz Beckenbauer/Beckenbauer;CB;94;GER;p
Paolo Maldini/Maldini;CB;94;ITA;wL
Franco Baresi/Baresi;CB;93;ITA;w
Ferenc Puskás/Puskás;ST;94;HUN;kL
Eusébio;ST;93;POR;fk
Alfredo Di Stéfano/Di Stéfano;ST;94;ARG;k
Michel Platini/Platini;CAM;93;FRA;p
Garrincha;RW;93;BRA;d
Zico;CAM;93;BRA;p
Gerd Müller/G. Müller;ST;93;GER;k
Marco van Basten/Van Basten;ST;93;NED;k
Romário;ST;92;BRA;k
Roberto Baggio/Baggio;CAM;92;ITA;d
Ruud Gullit/Gullit;CM;92;NED;s
Lothar Matthäus/Matthäus;CM;92;GER;w
Bobby Charlton/Charlton;CAM;92;ENG;k
George Best/Best;RW;92;NIR;d
Gianluigi Buffon/Buffon;GK;92;ITA
Xavi;CM;92;ESP;p
Andrés Iniesta/Iniesta;CM;92;ESP;dp
Kaká;CAM;91;BRA;f
Rivaldo;LW;91;BRA;L
Luís Figo/Figo;RW;91;POR;d
Andrea Pirlo/Pirlo;CM;91;ITA;p
Fabio Cannavaro/Cannavaro;CB;91;ITA;w
Dennis Bergkamp/Bergkamp;ST;91;NED;p
Gabriel Batistuta/Batistuta;ST;91;ARG;ks
Zlatan Ibrahimović/Ibrahimović;ST;91;SWE;ks
Bobby Moore/Moore;CB;91;ENG;w
Patrick Vieira/Vieira;CDM;90;FRA;ws
Peter Schmeichel/Schmeichel;GK;90;DEN
Oliver Kahn/Kahn;GK;90;GER
Iker Casillas/Casillas;GK;90;ESP
Steven Gerrard/Gerrard;CM;90;ENG;p
Didier Drogba/Drogba;ST;90;CIV;s
Samuel Eto'o/Eto'o;ST;90;CMR;f
George Weah/Weah;ST;90;LBR;f
Cafu;RB;90;BRA;f
Roberto Carlos/R. Carlos;LB;90;BRA;fL
Andriy Shevchenko/Shevchenko;ST;90;UKR;k
Philipp Lahm/Lahm;RB;90;GER;p
Alessandro Nesta/Nesta;CB;90;ITA;w
Francesco Totti/Totti;ST;90;ITA;p
Alessandro Del Piero/Del Piero;ST;90;ITA;d
Raúl;ST;90;ESP;k
Carles Puyol/Puyol;CB;90;ESP;w
Michael Laudrup/Laudrup;CAM;90;DEN;p
Pavel Nedvěd/Nedvěd;LM;90;CZE
Gheorghe Hagi/Hagi;CAM;90;ROU;L
Hristo Stoichkov/Stoichkov;LW;90;BUL;L
Arjen Robben/Robben;RW;90;NED;fL
Sócrates;CM;90;BRA;p
Edwin van der Sar/Van der Sar;GK;89;NED
Gordon Banks/Banks;GK;89;ENG
Dino Zoff/Zoff;GK;89;ITA
Frank Lampard/Lampard;CM;89;ENG;k
Paul Scholes/Scholes;CM;89;ENG;p
Yaya Touré/Y. Touré;CM;89;CIV;s
Lilian Thuram/L. Thuram;CB;89;FRA
Marcel Desailly/Desailly;CB;89;FRA;s
Rio Ferdinand/Ferdinand;CB;89;ENG
John Terry/Terry;CB;89;ENG;w
Eric Cantona/Cantona;ST;89;FRA
Wayne Rooney/Rooney;ST;89;ENG
Alan Shearer/Shearer;ST;89;ENG;k
Jürgen Klinsmann/Klinsmann;ST;89;GER
Kenny Dalglish/Dalglish;ST;89;SCO
Ryan Giggs/Giggs;LM;89;WAL;L
David Beckham/Beckham;RM;89;ENG;p
Clarence Seedorf/Seedorf;CM;89;NED
Wesley Sneijder/Sneijder;CAM;89;NED;p
Javier Zanetti/Zanetti;RB;89;ARG
Juan Román Riquelme/Riquelme;CAM;89;ARG;p
Enzo Francescoli/Francescoli;CAM;89;URU
Sergio Agüero/Agüero;ST;89;ARG;k
Eden Hazard/Hazard;LW;89;BEL;d
Petr Čech/Čech;GK;88;CZE
Claude Makélélé/Makélélé;CDM;88;FRA;w
Xabi Alonso/X. Alonso;CDM;88;ESP;p
Bastian Schweinsteiger/Schweinsteiger;CM;88;GER
Michael Ballack/Ballack;CM;88;GER;s
Vincent Kompany/Kompany;CB;88;BEL;s
Davor Šuker/Šuker;ST;88;CRO;L
David Villa/Villa;ST;88;ESP;k
Hugo Sánchez/H. Sánchez;ST;88;MEX;k
Diego Forlán/Forlán;ST;88;URU
Mario Kempes/Kempes;ST;88;ARG;L
Rui Costa/Rui Costa;CAM;88;POR;p
Jay-Jay Okocha/Okocha;CAM;87;NGA;d
Carlos Valderrama/Valderrama;CAM;87;COL;p
Fernando Torres/F. Torres;ST;87;ESP;f
Ian Rush/Rush;ST;87;WAL;k
Deco;CAM;87;POR;p
Gianfranco Zola/Zola;CAM;87;ITA;d
Michael Essien/Essien;CM;86;GHA;s
Roger Milla/Milla;ST;86;CMR
Rafael Márquez/R. Márquez;CB;86;MEX;p
Cha Bum-kun/Cha;ST;86;KOR
Park Ji-sung/Park;CM;85;KOR;w
Hidetoshi Nakata/Nakata;CAM;85;JPN
Nwankwo Kanu/Kanu;ST;85;NGA
Abedi Pelé/Abedi Pelé;CAM;85;GHA
Shunsuke Nakamura/Nakamura;CAM;84;JPN;pL
Mohamed Aboutrika/Aboutrika;CAM;84;EGY
Ali Daei/Daei;ST;83;IRN;s
Landon Donovan/Donovan;RW;83;USA;f
Sami Al-Jaber/Al-Jaber;ST;82;KSA
`;
