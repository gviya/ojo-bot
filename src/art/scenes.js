// Small scenes for the questions: a strip of regions with the two sides' pieces, and what the answer would be there.
// {label, width, height, body} like the pieces; the answer is written in the label too, never only in colour.
import { PIECES } from "./pieces.js";

const WIDTH = 190,
  HEIGHT = 72,
  GAP = 4;
const FP = "#1f3f78",
  SHADOW = "#b3221c",
  INK = "#1a1413",
  PAPER = "#fbf8f0",
  YES = "#244f2b",
  NO = "#7e2419";

const text = (value, x, y, size, fill, anchor = "middle") =>
  '<text x="' +
  x +
  '" y="' +
  y +
  '" font-size="' +
  size +
  '" font-weight="700" font-family="Georgia, serif" style="font-variant-numeric:lining-nums" text-anchor="' +
  anchor +
  '" fill="' +
  fill +
  '">' +
  value +
  "</text>";
// A component of pieces.js, drawn `size` wide with its top left corner on (x, y).
const piece = (id, x, y, size) =>
  '<svg x="' +
  x +
  '" y="' +
  y +
  '" width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 64 64">' +
  PIECES[id].body +
  "</svg>";
const ARMY = { fp: ["figRegular", FP], shadow: ["shRegular", SHADOW] };
// An Army: one figure and a round badge with how many units it has.
const armyAt = ([side, units], x, y) =>
  piece(ARMY[side][0], x, y, 28) +
  '<circle cx="' +
  (x + 25) +
  '" cy="' +
  (y + 7) +
  '" r="7.500" fill="' +
  ARMY[side][1] +
  '" stroke="' +
  PAPER +
  '" stroke-width="1.500"/>' +
  text(units, x + 25, y + 10.5, 10, PAPER);
// An Army shut in the Stronghold: the symbol's own green walls, drawn wide enough for both.
const WALLS = { width: 74, height: 30 };
const besiegedAt = (army, x, y) =>
  '<rect x="' +
  x +
  '" y="' +
  y +
  '" width="' +
  WALLS.width +
  '" height="' +
  WALLS.height +
  '" rx="2" fill="#9dbf7e" stroke="' +
  FP +
  '" stroke-width="2.500"/>' +
  '<path d="M' +
  (x + 6) +
  " " +
  (y + 26) +
  'v-11h3v-5h4v5h4v-9h5v7h4v13z" fill="#5e6b52" stroke="' +
  PAPER +
  '"/>' +
  armyAt(army, x + 34, y + 1);
// One region: {place?, of?, army?, inside?, figures?}. `inside` is an Army shut in the Stronghold.
function regionAt({ place, of, army, inside, figures = [] }, x, width) {
  const middle = x + width / 2;
  return (
    '<rect x="' +
    x +
    '" y="14" width="' +
    width +
    '" height="56" rx="5" fill="#c9c08a" stroke="' +
    (of === "shadow" ? SHADOW : of === "fp" ? FP : "#7d7749") +
    '" stroke-width="' +
    (of ? 2.5 : 1.2) +
    '"/>' +
    (inside
      ? besiegedAt(inside, x + 14, 27)
      : place
        ? piece(place, x + 2, 40, 28)
        : "") +
    (army
      ? inside
        ? armyAt(army, x + 118, 28)
        : armyAt(army, Math.min(middle - (place ? 4 : 15), x + width - 34), 17)
      : "") +
    figures
      .map((id, index) =>
        piece(id, (place ? x + 29 : middle - 14) + index * 16, 40, 28),
      )
      .join("")
  );
}
// Drawn above the regions, on the page itself, so it takes the ink of the text around it.
const arrowAt = (from, to) =>
  '<path d="M' +
  from +
  " 8H" +
  to +
  "m" +
  (to > from ? "-6 -4l6 4-6 4" : "6 -4l-6 4 6 4") +
  '" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"/>';
// `arrows` join two regions by their place in the strip.
function strip(answer, label, regions, arrows = []) {
  const width = (WIDTH - 2 - GAP * (regions.length - 1)) / regions.length;
  const left = (index) => 1 + index * (width + GAP);
  return {
    label: (answer ? "SÍ: " : "NO: ") + label,
    width: WIDTH,
    height: HEIGHT,
    body:
      regions
        .map((region, index) => regionAt(region, left(index), width))
        .join("") +
      arrows
        .map(([from, to]) =>
          arrowAt(left(from) + width / 2, left(to) + width / 2),
        )
        .join("") +
      '<rect x="164" y="0" width="26" height="13" rx="3" fill="' +
      (answer ? YES : NO) +
      '"/>' +
      text(answer ? "SÍ" : "NO", 177, 10, 9.5, PAPER),
  };
}
// The Political Track, with one Nation's counter on one of its four boxes.
const track = (label, step) => ({
  label,
  width: WIDTH,
  height: 48,
  body:
    ["", "", "", "EN GUERRA"]
      .map(
        (name, index) =>
          '<rect x="' +
          (2 + index * 45) +
          '" y="3" width="' +
          (index === 3 ? 51 : 42) +
          '" height="42" rx="4" fill="' +
          (index === 3 ? "#d98678" : "#ded3b4") +
          '" stroke="#4a3212" stroke-width="1.500"/>' +
          (name ? text(name, 162, 13, 7.5, INK) : ""),
      )
      .join("") + piece("nationShadow", 9 + step * 46, 14, 28),
});
const trackFp = (label, step) => {
  const scene = track(label, step);
  const own = piece("nationActive", 9 + step * 46, 14, 28);
  return {
    ...scene,
    body:
      scene.body.slice(
        0,
        -piece("nationShadow", 9 + step * 46, 14, 28).length,
      ) + own,
  };
};
// A sum of Victory Points.
const sum = (label, had, gains, total) => ({
  label,
  width: WIDTH,
  height: 44,
  body:
    piece("vpShadow", 4, 2, 40) +
    text(had + " + " + gains + " = " + total, 116, 31, 26, "currentColor"),
});

const shadowStronghold = (more = {}) => ({
  place: "stronghold",
  of: "shadow",
  ...more,
});
const fpStronghold = (more = {}) => ({
  place: "stronghold",
  of: "fp",
  ...more,
});
const fpCity = (more = {}) => ({ place: "city", of: "fp", ...more });

export const SCENES = {
  threatYes: strip(
    true,
    "tu Ejército está a 2 regiones y vale más que la guarnición",
    [{ army: ["fp", 8] }, {}, shadowStronghold({ army: ["shadow", 3] })],
    [[0, 2]],
  ),
  threatNo: strip(false, "tu Ejército está a 3 regiones: queda lejos", [
    { army: ["fp", 8] },
    {},
    {},
    shadowStronghold({ army: ["shadow", 3] }),
  ]),
  exposedYes: strip(
    true,
    "la Ciudad está vacía y nadie corta el camino",
    [{ army: ["shadow", 4] }, {}, fpCity()],
    [[0, 2]],
  ),
  exposedNo: strip(false, "un Ejército tuyo corta el camino", [
    { army: ["shadow", 4] },
    { army: ["fp", 2] },
    fpCity(),
  ]),
  mobileYes: strip(
    true,
    "puede avanzar y tiene fuerza para tomar el Baluarte",
    [{ army: ["shadow", 10] }, {}, fpStronghold({ army: ["fp", 4] })],
    [[0, 1]],
  ),
  mobileNo: strip(false, "es demasiado débil para ese Baluarte", [
    { army: ["shadow", 2] },
    {},
    fpStronghold({ army: ["fp", 5] }),
  ]),
  aggressiveYes: strip(
    true,
    "el Ejército de la Sombra vale lo mismo o más que el tuyo",
    [{ army: ["shadow", 8] }, { army: ["fp", 4] }],
    [[0, 1]],
  ),
  aggressiveNo: strip(false, "el tuyo vale más", [
    { army: ["shadow", 3] },
    { army: ["fp", 6] },
  ]),
  adjacentYes: strip(
    true,
    "las dos regiones se tocan",
    [{ army: ["shadow", 10] }, fpStronghold({ army: ["fp", 4] })],
    [[0, 1]],
  ),
  adjacentNo: strip(false, "hay una región en medio", [
    { army: ["shadow", 10] },
    {},
    fpStronghold({ army: ["fp", 4] }),
  ]),
  blockedYes: strip(
    true,
    "tu Ejército corta el camino y la Sombra lo tiene al lado",
    [
      { army: ["shadow", 10] },
      { army: ["fp", 3] },
      fpStronghold({ army: ["fp", 4] }),
    ],
    [[0, 1]],
  ),
  mergeYes: strip(
    true,
    "se juntan dos grupos: 5 + 5 = 10 unidades",
    [{ army: ["shadow", 5] }, { army: ["shadow", 5] }, { army: ["fp", 6] }],
    [[0, 1]],
  ),
  mergeNo: strip(false, "juntos pasan de 10 unidades", [
    { army: ["shadow", 7] },
    { army: ["shadow", 6] },
  ]),
  garrisonYes: strip(
    true,
    "esas tropas pueden entrar a reforzar el Baluarte",
    [
      { army: ["shadow", 3] },
      shadowStronghold({ army: ["shadow", 2] }),
      { army: ["fp", 6] },
    ],
    [[0, 1]],
  ),
  siegeYes: strip(true, "tus tropas están encerradas en el Baluarte", [
    fpStronghold({ army: ["shadow", 8], inside: ["fp", 4] }),
  ]),
  siegeNo: strip(false, "la Sombra todavía está fuera, en otra región", [
    { army: ["shadow", 8] },
    fpStronghold({ army: ["fp", 4] }),
  ]),
  freeYes: strip(true, "nadie asedia el Baluarte", [
    { army: ["shadow", 8] },
    fpStronghold({ army: ["fp", 4] }),
  ]),
  freeNo: strip(false, "ya está asediado", [
    fpStronghold({ army: ["shadow", 8], inside: ["fp", 4] }),
  ]),
  recruitYes: strip(true, "es suyo y nadie lo asedia", [
    shadowStronghold({ army: ["shadow", 3] }),
  ]),
  recruitNo: strip(false, "lo tienes asediado", [
    shadowStronghold({ army: ["fp", 6], inside: ["shadow", 3] }),
  ]),
  nazgulYes: strip(
    true,
    "no hay ningún Nazgûl con la Comunidad y puede volar hasta allí",
    [{ figures: ["figNazgul"] }, {}, { figures: ["figBearers"] }],
    [[0, 2]],
  ),
  nazgulNo: strip(false, "la Comunidad está en un Baluarte tuyo sin asediar", [
    { figures: ["figNazgul"] },
    {},
    fpStronghold({ figures: ["figBearers"] }),
  ]),
  progress: {
    label:
      "La figura marca la última posición conocida; con Avance 2, la Comunidad está 2 regiones más allá",
    width: WIDTH,
    height: HEIGHT,
    body: strip(
      true,
      "",
      [{ figures: ["figBearers"] }, {}, { figures: ["progressHidden"] }],
      [
        [0, 1],
        [1, 2],
      ],
    ).body.replace(/<rect x="164"[\s\S]*$/, ""),
  },
  atWarYes: track("En Guerra: en la última casilla", 3),
  atWarNo: track("Todavía no está En Guerra", 1),
  fpAtWarYes: trackFp("Tu Nación, En Guerra", 3),
  fpAtWarNo: trackFp("Tu Nación, todavía no", 1),
  vpWin: sum("Un Baluarte más y llega a 10: SÍ", 8, 2, 10),
  vpNotWin: sum("Una Ciudad más y se queda en 9: NO", 8, 1, 9),
};
