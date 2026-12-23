// The components a player has to find on the table, drawn for this app: {label, body} with the body in a 64 × 64 box
// (the wider ones give `width`). The colours are the components' own, so they do not follow the theme.
import {
  banner,
  dagger,
  eye,
  gemRing,
  helm,
  palantir,
  palantirEye,
  pennant,
  ring,
  rune,
  spikedHelm,
  sword,
} from "./glyphs.js";

const BLUE = "#1f3f78",
  BLUE_DARK = "#14294f",
  BLUE_PALE = "#a9c9e4",
  RED = "#b3221c",
  RED_DARK = "#6d120f",
  GOLD = "#e8c35a",
  BLACK = "#1a1413",
  CREAM = "#ead9b3",
  CREAM_DARK = "#8a7144",
  BROWN_INK = "#4a3212",
  GREY = "#8c8c8c",
  GREY_DARK = "#4c4c4c",
  WHITE = "#fbf8f0",
  LAND = "#c9c08a",
  LAND_DARK = "#7d7749";

// A symbol drawn smaller, centred on (x, y).
const at = (glyph, x, y, scale) =>
  '<g transform="translate(' +
  (x - 32 * scale) +
  " " +
  (y - 32 * scale) +
  ") scale(" +
  scale +
  ')">' +
  glyph +
  "</g>";
const rect = (x, y, width, height, radius, fill, stroke, strokeWidth = 2) =>
  '<rect x="' +
  x +
  '" y="' +
  y +
  '" width="' +
  width +
  '" height="' +
  height +
  '" rx="' +
  radius +
  '" fill="' +
  fill +
  '" stroke="' +
  stroke +
  '" stroke-width="' +
  strokeWidth +
  '"/>';
const path = (d, fill, stroke = "none", strokeWidth = 2) =>
  '<path d="' +
  d +
  '" fill="' +
  fill +
  '" stroke="' +
  stroke +
  '" stroke-width="' +
  strokeWidth +
  '" stroke-linejoin="round" stroke-linecap="round"/>';
const text = (value, x, y, size, fill) =>
  '<text x="' +
  x +
  '" y="' +
  y +
  '" font-size="' +
  size +
  '" font-weight="700" font-family="Georgia, serif" style="font-variant-numeric:lining-nums" text-anchor="middle" fill="' +
  fill +
  '">' +
  value +
  "</text>";
const DIAMOND = "M32 4l28 28-28 28L4 32z";

// Dice: the Free Peoples' are blue with golden symbols, the Shadow's red with black ones, the Combat dice white.
const dieFace = (fill, edge, glyph) =>
  rect(4, 4, 56, 56, 11, fill, edge, 3) + glyph;
const fpDie = (glyph) =>
  dieFace(BLUE, BLUE_DARK, at(glyph(GOLD), 32, 32, 0.78));
const shadowDie = (glyph) =>
  dieFace(RED, RED_DARK, at(glyph(BLACK), 32, 32, 0.78));
// Two symbols on one face: one above on the left, the other below on the right.
const both = (first, second) =>
  at(first, 22, 23, 0.64) + at(second, 46, 42, 0.6);
const pips = [
  [19, 18],
  [19, 32],
  [19, 46],
  [45, 18],
  [45, 32],
  [45, 46],
]
  .map(
    ([x, y]) =>
      '<circle cx="' + x + '" cy="' + y + '" r="4.500" fill="' + BLACK + '"/>',
  )
  .join("");

// Hunt tiles: square with rounded corners; the number in the middle, the Reveal icon (the Fellowship's ring turning into
// the Eye) below and the Stop icon at the lower right.
const tile = (fill, edge, value, marks = "") =>
  rect(4, 4, 56, 56, 9, fill, edge, 3) + value + marks;
const revealIcon =
  rect(14, 44, 11, 11, 2, BLUE, WHITE, 1) +
  at(ring(GOLD), 19.5, 49.5, 0.17) +
  path(
    "M27 49.500h6m-2.500-2.500l2.500 2.500-2.500 2.500",
    "none",
    BLACK,
    1.6,
  ) +
  rect(35, 44, 11, 11, 2, RED, WHITE, 1) +
  at(eye(GOLD, { ring: RED_DARK, slit: BLACK }), 40.5, 49.5, 0.15);
const stopIcon =
  '<circle cx="52" cy="50" r="6" fill="' +
  WHITE +
  '" stroke="' +
  RED_DARK +
  '" stroke-width="2.500"/>' +
  path("M48 54l8-8", "none", RED_DARK, 2.5);
const eyeMark = at(eye(RED, { ring: GOLD, slit: BLACK }), 32, 30, 0.7);

// Settlements, as the map marks them: the diamond is the crest of all three.
const crest = (x, y, size) =>
  path(
    "M" +
      x +
      " " +
      (y - size) +
      "l" +
      size +
      " " +
      size +
      "-" +
      size +
      " " +
      size +
      "-" +
      size +
      "-" +
      size +
      "z",
    BLUE,
    WHITE,
    2,
  ) +
  '<circle cx="' +
  x +
  '" cy="' +
  y +
  '" r="' +
  size / 3 +
  '" fill="' +
  RED +
  '" stroke="' +
  WHITE +
  '"/>';
const land = rect(2, 2, 60, 60, 6, LAND, LAND_DARK, 1.5);
const towers = (ink) =>
  path("M18 50V30h5v-7h6v7h6V18h7v12h5v20z", ink, WHITE, 1.2);
// Two regions and the border between them.
const border = (stroke, width, extra = "") =>
  land + path("M33 3c-8 10 7 17-2 28s5 18-1 30", "none", stroke, width) + extra;

// Figures, seen from the front on their round base.
const base = (ink) =>
  '<ellipse cx="32" cy="55" rx="19" ry="5.500" fill="' + ink + '"/>';
const soldier = (ink, dark) =>
  base(dark) +
  path(
    "M26 52l2-16h8l2 16zM24 34c0-7 3-10 8-10s8 3 8 10l-2 6H26z",
    ink,
    dark,
    1.5,
  ) +
  '<circle cx="32" cy="18" r="6.500" fill="' +
  ink +
  '" stroke="' +
  dark +
  '" stroke-width="1.500"/>' +
  path("M45 10v42", "none", dark, 2.5) +
  path("M17 28h10v13l-5 5-5-5z", ink, dark, 1.5);
const rider = (ink, dark) =>
  base(dark) +
  path(
    "M12 34c0-5 4-8 9-8l14 2 7-9 8-1 5 6-2 4-6-1-3 10 2 15h-4l-3-13H25l-3 13h-4l1-12c-5 0-7-2-7-6z",
    ink,
    dark,
    1.5,
  ) +
  path("M26 27l1-9h7l2 10z", ink, dark, 1.5) +
  '<circle cx="31" cy="12" r="5" fill="' +
  ink +
  '" stroke="' +
  dark +
  '" stroke-width="1.500"/>' +
  path("M42 5v17", "none", dark, 2.5);
const troll = (ink, dark) =>
  base(dark) +
  path(
    "M20 52l3-14c-7-2-9-8-8-16l7-5c3-6 17-6 20 0l7 5c1 8-1 14-8 16l3 14h-8l-4-10-4 10z",
    ink,
    dark,
    1.5,
  ) +
  '<circle cx="32" cy="13" r="6" fill="' +
  ink +
  '" stroke="' +
  dark +
  '" stroke-width="1.500"/>' +
  path("M50 10l4 26", "none", dark, 4);
const leader = (ink, dark) =>
  base(dark) +
  path("M25 52l2-18c-2-6 1-10 5-10s7 4 5 10l2 18z", ink, dark, 1.5) +
  '<circle cx="32" cy="18" r="6" fill="' +
  ink +
  '" stroke="' +
  dark +
  '" stroke-width="1.500"/>' +
  path("M45 6v46", "none", dark, 2.5) +
  path("M45 7c6-3 8 2 14 0v13c-6 2-8-3-14 0z", ink, dark, 1.5);
const mirrored = (half) =>
  half + '<g transform="matrix(-1 0 0 1 64 0)">' + half + "</g>";
// A hooded rider on a winged beast: the wings raised, its neck and head hanging in front.
const nazgul =
  base(BLACK) +
  mirrored(
    path(
      "M29 35L21 19 4 4c1 9 1 17-2 27 4-3 8-2 10 2 3-3 7-2 9 2 2-1 5 0 8 4z",
      GREY_DARK,
      BLACK,
      1.5,
    ) + path("M21 19L12 33M21 19l0 16", "none", BLACK, 1.5),
  ) +
  path("M23 32h18l4 12-6 10H25l-6-10z", GREY_DARK, BLACK, 1.5) +
  path("M42 25L50 4M42 19l7 3", "none", BLACK, 2.2) +
  path("M22 35l5-17c1-7 3-11 5-11s4 4 5 11l5 17z", GREY, BLACK, 1.5) +
  '<ellipse cx="32" cy="17" rx="2.800" ry="4" fill="' +
  BLACK +
  '"/>' +
  path("M28 31c-2 6 0 9-1 13l5 12 5-12c-1-4 1-7-1-13z", GREY_DARK, BLACK, 1.5) +
  path("M30 48h.1M34 48h.1", "none", RED, 2.4);
// A hobbit: short, curly-headed, barefoot and in a cloak.
const hobbit = (x, y, ink) =>
  '<g transform="translate(' +
  x +
  " " +
  y +
  ')">' +
  '<ellipse cx="-4" cy="30" rx="4" ry="2" fill="' +
  ink +
  '" stroke="' +
  BLACK +
  '"/><ellipse cx="4" cy="30" rx="4" ry="2" fill="' +
  ink +
  '" stroke="' +
  BLACK +
  '"/>' +
  path("M-9 28c0-9 2-16 5-19h8c3 3 5 10 5 19z", ink, BLACK, 1.5) +
  path("M0 11c-2 6-3 11-3 17M0 11c2 6 3 11 3 17", "none", BLACK, 1.2) +
  '<circle cy="4" r="6" fill="' +
  ink +
  '" stroke="' +
  BLACK +
  '" stroke-width="1.500"/>' +
  path(
    "M-6 6c-4-3-2-7 0-7-1-4 4-5 5-3 2-3 6-1 6 1 4 0 4 5 1 9 0-3-1-4-3-4-3 1-5 1-7 0-1 1-2 2-2 4z",
    GREY_DARK,
    BLACK,
    1.2,
  ) +
  "</g>";
const wizard =
  base(GREY_DARK) +
  path("M22 53l5-27h10l5 27z", GREY, BLACK, 1.5) +
  '<circle cx="32" cy="21" r="6" fill="' +
  GREY +
  '" stroke="' +
  BLACK +
  '" stroke-width="1.500"/>' +
  path("M47 8v45M44 8h6", "none", BLACK, 3) +
  path("M26 18l2-9 4 4 4-4 2 9z", GREY_DARK, BLACK, 1.2);
const companion =
  base(GREY_DARK) +
  path("M24 53l3-27h10l3 27z", GREY, BLACK, 1.5) +
  '<circle cx="32" cy="19" r="6.500" fill="' +
  GREY +
  '" stroke="' +
  BLACK +
  '" stroke-width="1.500"/>' +
  path("M46 14v30M41 36h10", "none", BLACK, 3);

// Cards, upright: the Free Peoples' pale blue in a teal frame, the Shadow's red in an orange one.
const CARD =
  "M14 2h36c3 0 5 2 5 5v50c0 3-2 5-5 5H14c-3 0-5-2-5-5V7c0-3 2-5 5-5z";
const lines = (from, count, ink) =>
  Array.from({ length: count }, (_, i) =>
    path("M18 " + (from + i * 4) + "h28", "none", ink, 1.4),
  ).join("");
const cardFace = (paper, frame, ink, symbol) =>
  path(CARD, paper, frame, 3) +
  path("M16 9h20", "none", ink, 2.4) +
  symbol +
  lines(17, 4, ink) +
  path("M13 36h38", "none", frame, 2) +
  path("M20 42h24", "none", ink, 2.4) +
  lines(47, 2, ink) +
  text("3", 17, 59, 7, ink);
const cardBack = (paper, frame, symbol) =>
  path(CARD, paper, frame, 3) +
  '<circle cx="32" cy="32" r="16" fill="none" stroke="' +
  GOLD +
  '" stroke-width="2"/>' +
  symbol;
// A Shadow card with its die symbol, in the top right corner, drawn large enough to tell apart.
const shadowCard = (label, glyph) => ({
  label,
  body:
    cardFace("#d98678", "#c2661d", BLACK, "") +
    rect(37, 4, 17, 17, 3, WHITE, RED_DARK, 1.5) +
    at(glyph(BLACK), 45.5, 12.5, 0.23),
});
// The parts of an Event card, with a number on each.
const PART_WIDTH = 212;
const callout = (number, y, label, x) =>
  path("M" + x + " " + y + "H92", "none", "currentColor", 1) +
  '<circle cx="98" cy="' +
  y +
  '" r="6" fill="' +
  BLUE +
  '"/>' +
  text(number, 98, y + 3, 8.5, WHITE) +
  '<text x="107" y="' +
  (y + 3) +
  '" font-size="8.500" fill="currentColor">' +
  label +
  "</text>";
const cardParts =
  '<g transform="translate(-6 0) scale(1.450)">' +
  cardFace(BLUE_PALE, "#2d7d84", BLACK, at(sword(BLACK), 46, 9, 0.16)) +
  "</g>" +
  callout("1", 13, "Título y dado", 64) +
  callout("2", 33, "Evento: cuesta un dado", 64) +
  callout("3", 60, "Combate: no cuesta", 64) +
  callout("4", 83, "Iniciativa", 22);

const token = (fill, edge, glyph) =>
  rect(6, 6, 52, 52, 7, fill, edge, 3) + glyph;
const diamondToken = (fill, edge, glyph) =>
  path(DIAMOND, fill, edge, 4) + glyph;
const stars = (ink) =>
  path("M32 18l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z", ink);

export const PIECES = {
  // dice
  dieFpCharacter: { label: "Personaje", body: fpDie(sword) },
  dieFpMuster: { label: "Alistar", body: fpDie(helm) },
  dieFpArmyMuster: {
    label: "Alistar/Ejército",
    body: dieFace(BLUE, BLUE_DARK, both(helm(GOLD), banner(GOLD))),
  },
  dieFpEvent: { label: "Evento", body: fpDie(palantir) },
  dieFpWest: { label: "Voluntad del Oeste", body: fpDie(rune) },
  dieShCharacter: { label: "Personaje (Sombra)", body: shadowDie(dagger) },
  dieShArmy: { label: "Ejército (Sombra)", body: shadowDie(pennant) },
  dieShMuster: { label: "Alistar (Sombra)", body: shadowDie(spikedHelm) },
  dieShArmyMuster: {
    label: "Alistar/Ejército (Sombra)",
    body: dieFace(RED, RED_DARK, both(spikedHelm(BLACK), pennant(BLACK))),
  },
  dieShEvent: { label: "Evento (Sombra)", body: shadowDie(palantirEye) },
  dieShEye: {
    label: "Ojo",
    body: dieFace(
      RED,
      RED_DARK,
      at(eye(BLACK, { ring: RED, slit: BLACK }), 32, 32, 0.78),
    ),
  },
  dieCombat: {
    label: "Dado de Combate",
    body: dieFace(WHITE, GREY, pips),
  },
  // Hunt tiles
  tile1: {
    label: "Loseta 1",
    body: tile(CREAM, CREAM_DARK, text("1", 32, 42, 34, "#a67c1e")),
  },
  tile1Reveal: {
    label: "Loseta 1 con Descubrir",
    body: tile(CREAM, CREAM_DARK, text("1", 32, 37, 32, "#a67c1e"), revealIcon),
  },
  tileEye: {
    label: "Loseta de Ojo",
    body: tile(CREAM, CREAM_DARK, eyeMark),
  },
  tileBlue: {
    label: "Especial de la Comunidad",
    body: tile(BLUE_PALE, BLUE, text("0", 32, 42, 32, BLUE_DARK)),
  },
  tileRed: {
    label: "Especial de la Sombra",
    body: tile(
      RED,
      RED_DARK,
      at(eye(GOLD, { ring: RED_DARK, slit: BLACK }), 32, 26, 0.6),
      revealIcon + stopIcon,
    ),
  },
  // counters
  progressHidden: {
    label: "Avance: Oculta",
    body: token(
      BLUE,
      BLUE_DARK,
      '<circle cx="32" cy="32" r="19" fill="#2f6b45"/>' +
        at(ring(GOLD), 32, 31, 0.8),
    ),
  },
  progressRevealed: {
    label: "Avance: Descubierta",
    body: token(
      RED,
      RED_DARK,
      path("M32 12l20 20-20 20-20-20z", BLACK, GOLD, 2) +
        at(eye(RED, { ring: GOLD, slit: BLACK }), 32, 32, 0.42),
    ),
  },
  corruption: {
    label: "Corrupción",
    body: diamondToken(
      BLACK,
      RED,
      at(eye(RED, { ring: GOLD, slit: BLACK }), 32, 32, 0.55),
    ),
  },
  ringFp: {
    label: "Anillo Élfico",
    body: token(
      BLUE_PALE,
      BLUE,
      '<circle cx="32" cy="32" r="21" fill="' +
        BLUE_DARK +
        '"/>' +
        at(gemRing(GOLD, BLUE_PALE), 32, 32, 0.68),
    ),
  },
  ringShadow: {
    label: "Anillo en manos de la Sombra",
    body: token(
      RED,
      RED_DARK,
      path("M32 12l20 20-20 20-20-20z", BLACK) +
        at(eye(GOLD, { ring: RED, slit: BLACK }), 32, 32, 0.42),
    ),
  },
  companionToken: {
    label: "Ficha de Compañero",
    body:
      '<circle cx="32" cy="32" r="27" fill="' +
      CREAM +
      '" stroke="' +
      BLUE +
      '" stroke-width="5"/>' +
      path("M18 50c1-12 7-16 14-16s13 4 14 16z", BROWN_INK) +
      '<circle cx="32" cy="25" r="8.500" fill="#b98a5a"/>' +
      path("M23 25c-1-9 4-12 9-12s10 3 9 12c-3-6-6-7-9-7s-6 1-9 7z", BROWN_INK),
  },
  nationActive: {
    label: "Nación activa",
    body: diamondToken(BLUE_PALE, BLUE, at(stars(BLUE_DARK), 32, 32, 0.9)),
  },
  nationPassive: {
    label: "Nación pasiva",
    body: diamondToken("#d4d2cc", GREY, at(stars(GREY), 32, 32, 0.9)),
  },
  nationShadow: {
    label: "Nación de la Sombra",
    body: diamondToken(
      "#d9b3ab",
      RED,
      at(eye(RED_DARK, { ring: GOLD, slit: BLACK }), 32, 32, 0.5),
    ),
  },
  vpFp: {
    label: "Puntos de los Pueblos Libres",
    body: token(BLUE, BLUE_DARK, at(sword(GOLD), 32, 32, 0.75)),
  },
  vpShadow: {
    label: "Puntos de la Sombra",
    body: token(RED, RED_DARK, at(dagger(GOLD), 32, 32, 0.75)),
  },
  controlFp: {
    label: "Control de los Pueblos Libres",
    body: diamondToken(BLUE, BLUE_DARK, at(stars(GOLD), 32, 32, 0.8)),
  },
  controlShadow: {
    label: "Control de la Sombra",
    body: diamondToken(
      RED,
      RED_DARK,
      at(eye(GOLD, { ring: RED_DARK, slit: BLACK }), 32, 32, 0.5),
    ),
  },
  // the map's symbols
  town: { label: "Villa", body: land + crest(32, 32, 14) },
  city: {
    label: "Ciudad",
    body:
      land + rect(14, 22, 38, 24, 2, "#d99a5b", BLUE, 4) + crest(15, 22, 10),
  },
  stronghold: {
    label: "Baluarte",
    body:
      land +
      rect(14, 14, 38, 38, 2, "#9dbf7e", BLUE, 4) +
      at(towers("#5e6b52"), 34, 34, 0.8) +
      crest(15, 15, 10),
  },
  fortification: {
    label: "Fortificación",
    body:
      land +
      rect(12, 20, 40, 25, 1, "#bdb6ab", WHITE, 3) +
      rect(17, 25, 30, 15, 1, "#a08c5c", GREY, 1.5),
  },
  borderFree: { label: "Frontera normal", body: border("#fffdf4", 2.5) },
  borderBlack: { label: "No se puede cruzar", body: border(BLACK, 6) },
  borderNation: {
    label: "Frontera de una Nación",
    body: border("#2f7a46", 5),
  },
  // figures
  figRegular: {
    label: "Regular",
    body: soldier("#4f79b8", BLUE_DARK),
  },
  figElite: { label: "Élite", body: rider("#4f79b8", BLUE_DARK) },
  figLeader: { label: "Líder", body: leader("#c9c9c6", GREY_DARK) },
  figBearers: {
    label: "Portadores del Anillo",
    body:
      base(GREY_DARK) +
      path("M12 14v39", "none", BLACK, 2.6) +
      hobbit(24, 19, "#a5a5a5") +
      hobbit(43, 22, GREY),
  },
  figCompanion: { label: "Compañero", body: companion },
  shRegular: {
    label: "Regular de la Sombra",
    body: soldier("#c2453c", RED_DARK),
  },
  shElite: { label: "Élite de la Sombra", body: troll("#c2453c", RED_DARK) },
  figNazgul: { label: "Nazgûl", body: nazgul },
  figMinion: { label: "Servidor", body: wizard },
  // cards
  cardBackCharacter: {
    label: "Mazo de Personaje",
    body: cardBack(BLUE_DARK, "#2d7d84", at(sword(GOLD), 32, 32, 0.42)),
  },
  cardBackStrategy: {
    label: "Mazo de Estrategia",
    body: cardBack(
      BLUE_DARK,
      "#2d7d84",
      at(helm(GOLD), 26, 33, 0.28) + at(banner(GOLD), 39, 32, 0.32),
    ),
  },
  cardBackShadowCharacter: {
    label: "Dorso de Personaje (Sombra)",
    body: cardBack(RED_DARK, "#c2661d", at(dagger(GOLD), 32, 32, 0.42)),
  },
  cardBackShadowStrategy: {
    label: "Dorso de Estrategia (Sombra)",
    body: cardBack(
      RED_DARK,
      "#c2661d",
      at(spikedHelm(GOLD), 25, 32, 0.28) + at(pennant(GOLD), 40, 32, 0.28),
    ),
  },
  cardShadowCharacter: shadowCard("Carta con la daga", dagger),
  cardShadowArmy: shadowCard("Carta con el pendón", pennant),
  cardShadowMuster: shadowCard("Carta con el yelmo", spikedHelm),
  cardShadow: {
    label: "Carta de la Sombra",
    body: cardFace("#d98678", "#c2661d", BLACK, at(dagger(BLACK), 46, 9, 0.16)),
  },
  cardCharacter: {
    label: "Carta de Personaje",
    body:
      path(CARD, CREAM, BROWN_INK, 3) +
      rect(15, 12, 22, 24, 2, BLUE_PALE, BROWN_INK, 1.5) +
      '<circle cx="26" cy="20" r="4.500" fill="#b98a5a"/>' +
      path("M18 35c1-8 4-10 8-10s7 2 8 10z", BROWN_INK) +
      path("M16 8h26", "none", BROWN_INK, 2.4) +
      text("3", 46, 20, 11, BROWN_INK) +
      at(stars(BROWN_INK), 46, 30, 0.3) +
      lines(42, 4, BROWN_INK),
  },
  cardParts: {
    label: "Cómo se lee una Carta de Evento",
    width: PART_WIDTH,
    height: 94,
    body: cardParts,
  },
};
