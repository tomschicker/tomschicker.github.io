'use strict';
// Spieldaten: Vereine, Berufe, Geräte, Beete, Sprüche.

const SLOTS = [1, 2, 3, 4, 5]; // Spielerplätze, je einer pro Verein und Handy
const TEAMS = {
  sau:     { name: 'Rotte Wühlwald',     tier: 'Wildschweine', motto: 'Wir graben um. Alles.',        col: '#12a594' },
  dachs:   { name: 'Dachsbau 04',        tier: 'Dachse',     motto: 'Ruhezeit ist, wenn wir es sagen.', col: '#e5392a' },
  wasch:   { name: 'Tonnenbande e. V.',  tier: 'Waschbären', motto: 'Wir trennen Müll. Von euch.',      col: '#2f7de1' },
  igel:    { name: 'Stachelfreunde',     tier: 'Igel',       motto: 'Kuscheln nur nach Anmeldung.',     col: '#ff9f1c' },
  maul:    { name: 'Tiefbau Süd',        tier: 'Maulwürfe',  motto: 'Wir sehen nichts. Wir treffen trotzdem.', col: '#b14be0' },
};

const NAMES = {
  sau: ['Berta', 'Eberhard', 'Frieda', 'Kunibert', 'Hilde', 'Ottokar'],
  dachs: ['Gerda', 'Holger', 'Uschi', 'Detlef', 'Roswitha', 'Manni'],
  wasch: ['Klausi', 'Biggi', 'Ronny', 'Chantal', 'Fiete', 'Moni'],
  igel:  ['Traudl', 'Sepp', 'Vroni', 'Alois', 'Resi', 'Xaver'],
  maul:  ['Bodo', 'Hedwig', 'Schorsch', 'Elfi', 'Knut', 'Waltraud'],
};

// kind: arc = fliegt und platzt, bounce = hüpft mit Zünder, pellet = Sofortschuss, melee, trap, mower, heal, jet, rest
const WEAPONS = {
  kartoffel: { name: 'Kartoffelkanone', info: 'Fliegt im Bogen, platzt beim Aufprall', kind: 'arc', vmin: 9, vmax: 38, r: 4.2, dmg: 38, knock: 11 },
  zwerg:     { name: 'Gartenzwerg', info: 'Hüpft weiter und platzt nach 3 Sekunden', kind: 'bounce', vmin: 6, vmax: 25, r: 5, dmg: 46, knock: 13, fuse: 3 },
  erbse:     { name: 'Erbsenflinte', info: 'Schießt geradeaus, stark aus der Nähe', kind: 'pellet', range: 26, dmg: 8, n: 6, knock: 3 },
  schaufel:  { name: 'Feldspaten', info: 'Nur direkt daneben, schleudert weit', kind: 'melee', dmg: 30, knock: 15 },
  moerser:   { name: 'Kompostmörser', info: 'Sehr weit, sehr große Sauerei', kind: 'arc', vmin: 12, vmax: 47, r: 6.6, dmg: 58, knock: 16 },
  bienen:    { name: 'Bienenkorb', info: 'Platzt und verteilt sechs Brummer', kind: 'arc', vmin: 9, vmax: 32, r: 2.6, dmg: 16, knock: 6, split: 6 },
  rechen:    { name: 'Harkenfalle', info: 'Hinlegen und warten, bis jemand drauftritt', kind: 'trap', dmg: 40, knock: 15 },
  maeher:    { name: 'Mähroboter', info: 'Fährt geradeaus und knallt am Hindernis', kind: 'mower', r: 5, dmg: 50, knock: 14, speed: 9.5, life: 5 },
  tee:       { name: 'Kräutertee', info: 'Heilt dich oder ein Tier neben dir', kind: 'heal', heal: 40 },
  blaeser:   { name: 'Laubbläser', info: 'Halten zum Fliegen. Kostet den Zug nicht', kind: 'jet', fuel: 2.6 },
  kaffee:    { name: 'Kaffeepause', info: 'Zug beenden und etwas verschnaufen', kind: 'rest', heal: 8 },
  gurke:     { name: 'Gurkenrakete', info: 'Schnell und fast geradeaus', kind: 'arc', g: .25, vmin: 16, vmax: 42, r: 4.6, dmg: 44, knock: 13 },
  schnecke:  { name: 'Klebeschnecke', info: 'Bleibt kleben, wo sie landet, und knallt dann', kind: 'bounce', sticky: true, vmin: 8, vmax: 30, r: 4.8, dmg: 52, knock: 12, fuse: 3.4 },
  melone:    { name: 'Kernmelone', info: 'Kullert los, platzt und spuckt acht Kerne', kind: 'bounce', vmin: 6, vmax: 24, r: 4.4, dmg: 34, knock: 11, fuse: 3.2, split: 8, sub: 'kern' },
  tauben:    { name: 'Taubenpost', info: 'Halten für die Entfernung, dann fallen fünf Blumentöpfe', kind: 'air', vmin: 0, vmax: 1, r: 3.6, dmg: 26, knock: 9 },
  schlauch:  { name: 'Gartenschlauch', info: 'Kaum Schaden, spült aber alles weg', kind: 'pellet', wet: true, range: 17, dmg: 1, n: 11, knock: 2.7 },
  ruebe:     { name: 'Bohrrübe', info: 'Gräbt sich ein und reißt einen riesigen Krater', kind: 'arc', vmin: 9, vmax: 38, r: 4.4, dmg: 34, knock: 17, dig: 1.9 },
  pusteblume:{ name: 'Pusteblume', info: 'Platzt am höchsten Punkt, neun Schirmchen segeln herab', kind: 'arc', vmin: 12, vmax: 42, r: 2.2, dmg: 10, knock: 5, split: 9, sub: 'schirmchen', apex: true },
  chili:     { name: 'Chilischote', info: 'Setzt den Boden in Brand, der brennt vier Züge', kind: 'arc', vmin: 9, vmax: 36, r: 3.4, dmg: 16, knock: 5, fire: 4 },
  gans:      { name: 'Wachgans', info: 'Rennt schnatternd zum nächsten Gegner', kind: 'mower', seek: true, r: 4.6, dmg: 46, knock: 13, speed: 9, life: 8 },
  rohrpost:  { name: 'Rohrpost', info: 'Halten für die Entfernung, dann landest du dort. Kostet den Zug nicht', kind: 'tele', vmin: 0, vmax: 1 },
  wall:      { name: 'Sandsäcke', info: 'Baut Deckung vor dir auf. Kostet den Zug nicht', kind: 'wall' },
  riese:     { name: 'Riesenkürbis', info: 'Legendär groß. Halte sehr viel Abstand', kind: 'arc', vmin: 8, vmax: 34, r: 9.5, dmg: 80, knock: 22 },
  schirmchen:{ name: 'Schirmchen', kind: 'arc', g: .3, r: 2.7, dmg: 14, knock: 6, hidden: true },
  granatwerfer: { name: 'Granatwerfer', info: 'Fliegt im Bogen, platzt beim Aufprall', kind: 'arc', nose: true, vmin: 9, vmax: 48, r: 4.2, dmg: 38, knock: 11 },
  pistole:   { name: 'Pistole', info: 'Ein genauer Schuss auf mittlere Entfernung', kind: 'pellet', snd: 'pistole', range: 45, dmg: 24, n: 1, spread: .012, knock: 2, head: true },
  schrot:    { name: 'Schrotflinte', info: 'Neun Kugeln, aus der Nähe verheerend', kind: 'pellet', snd: 'schrot', range: 22, dmg: 7, n: 9, spread: .13, knock: 2.6 },
  mg:        { name: 'Maschinen\u00ADgewehr', info: 'Langer Feuerstoß, streut mit jedem Schuss mehr', kind: 'burst', snd: 'mg', range: 55, dmg: 5, n: 16, gap: .085, spread: .05, knock: 1.1 },
  sniper:    { name: 'Scharfschützen\u00ADgewehr', info: 'Zoomt langsam heran, aber dein Arm wird müde. Kopftreffer zählen anderthalbfach', kind: 'scope', snd: 'sniper', range: 200, dmg: 55, knock: 7, head: true },
  rakete:    { name: 'Raketenwerfer', info: 'Fliegt schnell und fast geradeaus', kind: 'arc', nose: true, snd: 'rakete', g: .22, vmin: 20, vmax: 54, r: 5.2, dmg: 54, knock: 15 },
  granate:   { name: 'Handgranate', info: 'Springt weiter und explodiert nach 3 Sekunden', kind: 'bounce', vmin: 6, vmax: 27, r: 5, dmg: 46, knock: 13, fuse: 3 },
  dynamit:   { name: 'Dynamit', info: 'Kurz werfen und Abstand halten, 4 Sekunden Zünder', kind: 'bounce', vmin: 2, vmax: 13, r: 7.5, dmg: 72, knock: 19, fuse: 4 },
  moersergr: { name: 'Mörser', info: 'Sehr weit und mit großem Krater', kind: 'arc', nose: true, vmin: 12, vmax: 59, r: 6.6, dmg: 58, knock: 16 },
  flammen:   { name: 'Flammenwerfer', info: 'Kurze Reichweite, der Boden brennt drei Züge weiter', kind: 'burst', flame: true, range: 10, dmg: 4, n: 22, gap: .06, knock: 0 },
  luft:      { name: 'Luftangriff', info: 'Halten für die Entfernung, ein Flugzeug wirft fünf Bomben', kind: 'air', sub: 'fliegerbombe', n: 5, vmin: 0, vmax: 1, r: 4, dmg: 30, knock: 10 },
  bombe:     { name: 'Schwere Bombe', info: 'Ein Flugzeug, eine riesige Bombe', kind: 'air', sub: 'grossbombe', n: 1, vmin: 0, vmax: 1, r: 10, dmg: 85, knock: 22 },
  mine:      { name: 'Landmine', info: 'Hinlegen, explodiert unter dem Nächsten, der drauftritt', kind: 'trap', r: 4.4, dmg: 48, knock: 17 },
  verband:   { name: 'Verbandskasten', info: 'Heilt dich oder ein Tier neben dir', kind: 'heal', heal: 45 },
  karabiner: { name: 'Karabiner', info: 'Einzelschuss, genau und auch weit weg noch stark', kind: 'pellet', snd: 'karabiner', range: 95, dmg: 34, n: 1, spread: .008, knock: 3, head: true },
  messer:    { name: 'Kampfmesser', info: 'Nur direkt daneben, dafür sehr viel Schaden', kind: 'melee', dmg: 46, knock: 5 },
  revolver:  { name: 'Revolver', info: 'Schwere Kugel auf mittlere Entfernung', kind: 'pellet', snd: 'revolver', range: 48, dmg: 42, n: 1, spread: .02, knock: 6, head: true },
  mp:        { name: 'Maschinen\u00ADpistole', info: 'Schneller Feuerstoß, gut aus der Nähe', kind: 'burst', snd: 'mp', range: 36, dmg: 5, n: 13, gap: .06, spread: .08, knock: .8 },
  molotow:   { name: 'Brandflasche', info: 'Zerplatzt und setzt den Boden in Brand', kind: 'arc', vmin: 8, vmax: 30, r: 3, dmg: 14, knock: 4, fire: 3 },
  sturm:     { name: 'Sturmgewehr', info: 'Kurzer, genauer Feuerstoß auf weite Entfernung', kind: 'burst', snd: 'sturm', range: 80, dmg: 8, n: 9, gap: .1, spread: .022, knock: 1.4 },
  haft:      { name: 'Haftladung', info: 'Bleibt kleben und explodiert nach kurzer Zeit', kind: 'bounce', sticky: true, vmin: 7, vmax: 28, r: 4.8, dmg: 56, knock: 13, fuse: 3.4 },
  panzerfaust: { name: 'Panzerfaust', info: 'Ein Schuss, enormer Schaden auf kurze bis mittlere Entfernung', kind: 'arc', nose: true, snd: 'rakete', g: .5, vmin: 16, vmax: 40, r: 5.8, dmg: 74, knock: 19 },
  streu:     { name: 'Streubombe', info: 'Zerlegt sich in sieben kleine Bomben', kind: 'arc', nose: true, vmin: 10, vmax: 44, r: 3.2, dmg: 20, knock: 7, split: 7, sub: 'streuteil' },
  artillerie:{ name: 'Artillerieschlag', info: 'Halten für die Entfernung, dann schlagen neun Granaten ein', kind: 'air', sub: 'artgranate', n: 9, noPlane: true, scatter: 15, vmin: 0, vmax: 1, r: 4.2, dmg: 30, knock: 11 },
  gatling:   { name: 'Drehrohr\u00ADkanone', info: 'Vier Sekunden Dauerfeuer, macht aus Deckung Kleinholz', kind: 'burst', snd: 'gatling', range: 75, dmg: 5, n: 60, gap: .06, spread: .045, knock: .9 },
  salve:     { name: 'Raketensalve', info: 'Acht Raketen hintereinander', kind: 'burst', rocket: true, snd: 'rakete', range: 80, dmg: 26, n: 8, gap: .2, spread: .1, knock: 9 },
  panzerb:   { name: 'Panzerbüchse', info: 'Riesiges Zielfernrohrgewehr, ein Treffer reicht fast immer', kind: 'scope', snd: 'panzerb', range: 240, dmg: 105, knock: 16, head: true },
  streuteil: { name: 'Streubombe', kind: 'arc', r: 2.8, dmg: 18, knock: 7, hidden: true },
  artgranate:{ name: 'Artillerie', kind: 'arc', nose: true, r: 4.2, dmg: 30, knock: 11, hidden: true },
  raketchen: { name: 'Rakete', kind: 'arc', nose: true, g: .15, r: 3.6, dmg: 26, knock: 9, hidden: true },
  fliegerbombe: { name: 'Bombe', kind: 'arc', nose: true, r: 4, dmg: 30, knock: 10, hidden: true },
  grossbombe:{ name: 'Schwere Bombe', kind: 'arc', nose: true, r: 10, dmg: 85, knock: 22, hidden: true },
  toepfchen: { name: 'Blumentopf', kind: 'arc', r: 3.6, dmg: 26, knock: 9, hidden: true },
  kern:      { name: 'Kern', kind: 'arc', r: 2, dmg: 11, knock: 5, hidden: true },
  brummer:   { name: 'Brummer', kind: 'arc', r: 2.7, dmg: 17, knock: 7, hidden: true },
};
// Seltenheit: Gewicht = Chance in der Waffenkiste. Legendäres steckt nie in einer Waffenkiste
const RARITY = [{ name: 'Standard', col: '#8f99a3', ink: '#dfe5ea', w: 42 }, { name: 'Gewöhnlich', col: '#3f9f4a', ink: '#9be39f', w: 32 }, { name: 'Selten', col: '#2f7de1', ink: '#9cc8ff', w: 18 }, { name: 'Episch', col: '#a344dd', ink: '#dfa8ff', w: 8 }, { name: 'Legendär', col: '#e0a100', ink: '#ffd34d', w: 0 }];
const TIERS = [
  ['granatwerfer', 'pistole', 'karabiner', 'granate', 'schaufel', 'messer', 'kaffee'],
  ['schrot', 'mp', 'revolver', 'molotow', 'mine', 'wall', 'verband'],
  ['mg', 'sturm', 'rakete', 'moersergr', 'dynamit', 'haft'],
  ['sniper', 'flammen', 'panzerfaust', 'streu', 'luft', 'artillerie'],
  ['gatling', 'salve', 'panzerb', 'bombe'],
];
// Echte Waffen zuerst, Gartengeräte gibt es nur noch in der Überraschungskiste
const REAL = TIERS.flat();
const GARDEN = ['kartoffel', 'zwerg', 'erbse', 'gurke', 'schnecke', 'melone', 'moerser', 'bienen', 'tauben', 'ruebe', 'pusteblume', 'chili', 'riese', 'schlauch', 'rechen', 'maeher', 'gans', 'rohrpost', 'tee', 'blaeser'];
const WORDER = [...REAL, ...GARDEN], DEFAULT = 'granatwerfer', LEGEND = [...TIERS[4], 'riese'];
const rarOf = w => { const i = TIERS.findIndex(T => T.includes(w)); return i >= 0 ? i : w === 'riese' ? 4 : ['bienen', 'melone', 'tauben', 'pusteblume', 'ruebe', 'rohrpost'].includes(w) ? 2 : 1; };
const LOOT0 = [['karabiner', 'granate', 'messer', 'karabiner'], TIERS[1], TIERS[2], TIERS[3]]; // was in Waffenkisten stecken kann
const AMOUNT = { schrot: 4, messer: 3, wall: 2, verband: 1, panzerb: 2, gatling: 1, salve: 1, bombe: 1, riese: 1 }, amountOf = w => AMOUNT[w] || [3, 3, 2, 1, 1][rarOf(w)];
function rollWeapon() { let r = Math.random() * 100, t = 0; while (t < 3 && (r -= RARITY[t].w) >= 0) t++; return pick(LOOT0[t]); }
// Kisten, die im Beet liegen oder am Salatblatt herabsegeln
const CRATES = {
  geraet: { name: 'Waffenkiste', p: 3, c: '#6fb4ff' }, vesper: { name: 'Vesperdose', p: 3, c: '#ffffff' }, duenger: { name: 'Düngersack', p: 2, c: '#c8ff8a' }, paket: { name: 'Überraschungskiste', p: 2, c: '#e79bff' }, gold: { name: 'Goldkiste', p: 0, c: '#ffd23a' },
};
const LOOTG = ['gurke', 'schnecke', 'melone', 'bienen', 'tauben', 'ruebe', 'pusteblume', 'chili', 'schlauch', 'rechen', 'maeher', 'gans', 'rohrpost', 'blaeser'];

// Vorräte: Infinity = unbegrenzt. l1 = Beruf, l2 = Meister
// Knapper Start: alles andere muss man finden
const BASE = { granatwerfer: Infinity, pistole: Infinity, schaufel: Infinity, granate: 1, kaffee: Infinity };
const CLASSES = {
  azubi:   { name: 'Azubi', info: 'Hat nur das Nötigste dabei.', hp: [80, 80], speed: 1, kit: [{}, {}] },
  boeller: { name: 'Kanonier', info: 'Startet mit Mörser.', hp: [95, 110], speed: .95, kit: [{ moersergr: 1 }, { moersergr: 2, rakete: 1 }] },
  kraut:   { name: 'Sanitäter', info: 'Startet mit Verbandskasten.', hp: [100, 125], speed: 1, kit: [{ verband: 1 }, { verband: 2, mg: 1 }] },
  tueftel: { name: 'Pionier', info: 'Startet mit Landmine.', hp: [95, 115], speed: 1, kit: [{ mine: 1 }, { mine: 2, dynamit: 1 }] },
  flitzer: { name: 'Späher', info: 'Schnell, startet mit Scharfschützen\u00ADgewehr.', hp: [90, 110], speed: 1.35, kit: [{ sniper: 1 }, { sniper: 3 }] },
};
const JOBS = ['boeller', 'kraut', 'tueftel', 'flitzer'];

const MAPS = [
  { id: 'radies', name: 'Radieschenrevier', text: 'Ein Frühbeet, zwei Meinungen.', shape: 'flach', seed: 11, n: 3, hp: .7, err: .13,
    sky: ['#3fa9e8', '#cdeffb'], sun: '#fff1cf', sunI: 1.25, hemi: .62, sunDir: [40, 60, 25], grass: '#6cb52d', grass2: '#4b9a2a', earth: '#7a4a2a', water: '#2f9fc4',
    props: { salat: 9, topf: 5, sonnenblume: 6, pilz: 5, kuerbis: 3, kanne: 2, zwergstatue: 1, kiste: 4 } },
  { id: 'kompost', name: 'Kompostkuppe', text: 'Wer oben sitzt, riecht am meisten.', shape: 'kuppe', seed: 23, n: 3, hp: .85, err: .1,
    sky: ['#4c9fd8', '#ffe9b8'], sun: '#ffe3a8', sunI: 1.3, hemi: .58, sunDir: [-45, 42, 30], grass: '#8fae2c', grass2: '#6a8f2a', earth: '#5d3a22', water: '#3a94a8',
    props: { salat: 6, topf: 4, sonnenblume: 5, pilz: 10, kuerbis: 4, kanne: 2, zwergstatue: 1, kiste: 6 } },
  { id: 'kuerbis', name: 'Kürbisfeld', text: 'Vorsicht, die Ernte gärt.', shape: 'furchen', seed: 37, n: 4, hp: .85, err: .085,
    sky: ['#5b8fc4', '#ffd9a0'], sun: '#ffcf8a', sunI: 1.35, hemi: .55, sunDir: [50, 34, -20], grass: '#c29a2e', grass2: '#a5762a', earth: '#6b3f20', water: '#3b8796',
    props: { salat: 3, topf: 3, sonnenblume: 6, pilz: 4, kuerbis: 16, kanne: 1, zwergstatue: 2, kiste: 4 } },
  { id: 'teich', name: 'Seerosenteich', text: 'Baden verboten. Reinfallen auch.', shape: 'ring', seed: 41, n: 4, hp: .95, err: .07,
    sky: ['#2f9fd0', '#d8fbef'], sun: '#fffbe0', sunI: 1.2, hemi: .68, sunDir: [20, 65, -40], grass: '#4fae4a', grass2: '#2f8c4c', earth: '#6d5233', water: '#1fa39a',
    props: { salat: 7, topf: 5, sonnenblume: 4, pilz: 9, kuerbis: 4, kanne: 3, zwergstatue: 1, kiste: 3 } },
  { id: 'terrasse', name: 'Tomatenterrassen', text: 'Drei Stufen bis zum Hausverbot.', shape: 'terrassen', seed: 58, n: 4, hp: 1.05, err: .055,
    sky: ['#d9583f', '#ffd27a'], sun: '#ffb070', sunI: 1.4, hemi: .55, sunDir: [-55, 26, -18], grass: '#93a332', grass2: '#6f8a30', earth: '#8a4a2c', water: '#a8584e',
    props: { salat: 4, topf: 8, sonnenblume: 3, pilz: 3, kuerbis: 6, kanne: 2, zwergstatue: 2, kiste: 7 } },
  { id: 'nacht', name: 'Mitternachtsmulch', text: 'Im Dunkeln ist gut mulchen.', shape: 'graben', seed: 73, n: 5, hp: 1.15, err: .045, night: true,
    sky: ['#131a4a', '#5a6fc0'], sun: '#b9ccff', sunI: 1.0, hemi: .72, sunDir: [-30, 55, 40], grass: '#3f8f62', grass2: '#2c7060', earth: '#4d3a4a', water: '#2b4f9e',
    props: { salat: 6, topf: 5, sonnenblume: 5, pilz: 12, kuerbis: 7, kanne: 2, zwergstatue: 3, kiste: 4, laterne: 9 } },
  // Weites Land: Hügel statt Zaun, gedeckte Farben, normale Größenverhältnisse
  { id: 'stoppel', name: 'Stoppelfeld', text: 'Ein Bach, zwei Ufer, viel Heu.', shape: 'bach', land: true, seed: 87, n: 4, hp: 1.1, err: .045,
    sky: ['#6f9fc0', '#efdcae'], sun: '#ffe2a6', sunI: 1.15, hemi: .6, sunDir: [48, 38, 22], grass: '#b59a45', grass2: '#86803a', earth: '#6e4d30', water: '#4d8fa0', hills: ['#a08f4c', '#7f8550', '#8c9a78'],
    props: { apfelbaum: 9, heuballen: 11, busch: 8, holzstapel: 4, vogelscheuche: 3, kuerbis: 4 } },
  { id: 'heide', name: 'Lila Heide', text: 'Schön hier. Noch.', shape: 'huegel', land: true, seed: 94, n: 5, hp: 1.1, err: .04,
    sky: ['#7d8fbf', '#f0cdbf'], sun: '#ffd5b0', sunI: 1.15, hemi: .62, sunDir: [-50, 30, 24], grass: '#94709c', grass2: '#7a7a58', earth: '#6a5046', water: '#5f7fa6', hills: ['#85688f', '#75708f', '#8f8aa8'],
    props: { apfelbaum: 7, heuballen: 5, busch: 14, holzstapel: 6, vogelscheuche: 2, kuerbis: 4, pilz: 6 } },
  { id: 'muehle', name: 'Mühlental', text: 'Es klappert, aber nicht die Mühle.', shape: 'tal', land: true, seed: 103, n: 5, hp: 1.2, err: .035,
    sky: ['#86aeb4', '#e6e3cd'], sun: '#fff0cc', sunI: 1.1, hemi: .66, sunDir: [30, 45, -40], grass: '#7f8f58', grass2: '#a08a4e', earth: '#75553a', water: '#55949a', hills: ['#76865a', '#8a9a80', '#a3b0a2'],
    props: { muehle: 1, apfelbaum: 12, heuballen: 8, busch: 9, holzstapel: 5, vogelscheuche: 3, kuerbis: 5 } },
  // Karg: nackte Erde, Trichter, Gräben, kaum Bewuchs
  { id: 'acker', name: 'Niemandsacker', text: 'Das Finale. Hier wächst nichts mehr.', shape: 'brache', land: true, bare: true, seed: 131, n: 5, hp: 1.25, err: .035,
    sky: ['#77777a', '#b3aca0'], sun: '#e6ddcf', sunI: .95, hemi: .62, sunDir: [35, 48, 30], grass: '#6f6253', grass2: '#5c5046', earth: '#4a3d33', water: '#5b5a50', hills: ['#6a6056', '#7d756b', '#918a81'],
    props: { mauer: 3, sandsack: 8, draht: 8, stumpf: 9, fass: 4 } },
];

const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function rng(seed) { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
