// The Map window's drawn map, of this app's own: every region of src/ref/map.js is its own piece of land (map-chains.js
// draws its lines), with the coast, lakes, rivers, woods and mountain ranges, hills and marshes, a coloured band inside
// the edge of each nation, big place names and every region's name. A region shows its Settlement as small buildings, its
// army as a pin with the number of units (coloured by side), its Leaders and Nazgûl, the units shut inside a besieged
// Stronghold, who captured it and the Fellowship. Each region is a button that opens it below the map. Pure: builds SVG
// text only.
import { REGIONS } from "../ref/map.js";
import { LABEL_AT, REALMS, WATERS } from "../ref/map-layout.js";
import { CRESTS, PLACES, SHEET } from "../ref/map-shapes.js";
import * as engine from "../game.js";
import { escapeHTML as esc } from "../ui/dom.js";
import { bandLines, mapLines, onDrawnLand, pathOf } from "./map-chains.js";
import {
  ASHEN,
  compassSVG,
  landmarksSVG,
  peaksSVG,
  ripplesSVG,
  siteSVG,
  stainsSVG,
} from "./map-ink.js";
import { LABEL_SIZE, nameLines } from "./map-names.js";
import { figuresText } from "../ui/map-words.js";

const SHEET_BOX = [0, 0, ...SHEET];
export const ZOOMS = [1, 1.6, 2.4, 3.2];
const SIDE_WORD = { fp: "tú", shadow: "el Ojo" };
const SITE_WORD = {
  town: "Villa",
  city: "Ciudad",
  stronghold: "Baluarte",
  fortification: "Fortificación",
};
// What a region's button says to a screen reader: its name (as drawn), Settlement, armies and the Fellowship.
function regionLabel(map, id) {
  const parts = [REGIONS[id].name];
  const site = REGIONS[id].site;
  if (site) parts.push(SITE_WORD[site]);
  if (map.control[id])
    parts.push(
      "capturada por " +
        (map.control[id] === "fp" ? "los Pueblos Libres" : "la Sombra"),
    );
  const army = engine.armyAt(map, id);
  const inside = engine.armyAt(map, engine.keepOf(id));
  const over = engine.nazgulOver(map, id);
  if (army) parts.push(SIDE_WORD[army.side] + ": " + figuresText(army.totals));
  if (over) parts.push("sobre él, " + figuresText(over.totals));
  if (inside)
    parts.push(
      "dentro del Baluarte, " +
        SIDE_WORD[inside.side] +
        ": " +
        figuresText(inside.totals),
    );
  if (map.fellowship === id) parts.push("la Comunidad");
  return parts.join(". ");
}
// Where a region's name starts: under its Settlement, or around its place when it has none; LABEL_AT moves a few.
export function labelAt(id) {
  const [x, y] = PLACES[id];
  const [dx, dy] = LABEL_AT[id] ?? [0, 0];
  const lines = nameLines(id).length;
  const top = REGIONS[id].site
    ? y + 12
    : y - ((lines - 1) * LABEL_SIZE) / 2 + LABEL_SIZE / 3;
  return [x + dx, top + dy];
}
const shadowNation = (nation) => engine.SHADOW_NATIONS.includes(nation);
// A region's side, from its nation: fp, shadow or free (none).
function sideOf(id) {
  const { nation } = REGIONS[id];
  if (!nation) return "free";
  return shadowNation(nation) ? "shadow" : "fp";
}
// The drawing, worked out once: its lines (map-chains.js), every nation's band, the ranges and the little
// drawings. The peaks stand along the crests of CRESTS, clear of the places, pieces and names; where two regions that
// are not neighbours meet, a thick toothed line parts them (map-chains.js).
let inked = null;
function drawn() {
  if (inked) return inked;
  const lines = mapLines();
  const nationOf = (id) => REGIONS[id]?.nation ?? null;
  const bandPaths = {};
  for (const id of Object.keys(REGIONS)) {
    const band = bandLines(id, nationOf);
    if (band) bandPaths[id] = band;
  }
  // the little drawings keep clear of each region's Settlement, pieces and name: an ellipse [x, y, rx, ry] round each
  const clear = (id) => {
    const [x, y] = PLACES[id];
    const [lx, ly] = labelAt(id);
    const lines = nameLines(id);
    const half =
      (Math.max(...lines.map((line) => line.length)) * LABEL_SIZE) / 4;
    const [tx, ty] = REGIONS[id].site ? [x, y - 16] : [lx, ly - 20];
    return [
      [x, y, 10, 10],
      [tx, ty, 15, 15],
      [
        lx,
        ly + ((lines.length - 1) * LABEL_SIZE) / 2 - 2.5,
        half + 4,
        (lines.length * LABEL_SIZE) / 2 + 3,
      ],
    ];
  };
  inked = {
    ...lines,
    bandPaths,
    ranges: CRESTS.filter((line) => line.length > 1)
      .map((line) => pathOf(line, false))
      .join(""),
    peaks: peaksSVG(
      CRESTS,
      onDrawnLand,
      Object.keys(REGIONS).flatMap((id) => clear(id)),
    ),
    landmarks: landmarksSVG(lines.rings, lines.woods, clear),
  };
  return inked;
}
function regionSVG(map, id, { selected, target, near }) {
  const picked = id === target && id !== selected;
  return (
    '<g class="mapArea l-' +
    sideOf(id) +
    (ASHEN.includes(id) ? " ash" : "") +
    (id === selected ? " on" : "") +
    (picked ? " to" : near.includes(id) ? " near" : "") +
    '" role="button" tabindex="0" data-map-region="' +
    id +
    '" aria-label="' +
    esc(regionLabel(map, id)) +
    (picked ? ". Elegida" : near.includes(id) ? ". Se puede elegir" : "") +
    '"' +
    (id === selected ? ' aria-current="true"' : "") +
    '><use class="mapCell" href="#mapR-' +
    id +
    '"/></g>'
  );
}
// A region's Settlement and name.
function nameSVG(id) {
  const [lx, ly] = labelAt(id);
  return (
    siteSVG(REGIONS[id].site, sideOf(id), PLACES[id]) +
    '<text class="mapLabel" x="' +
    lx +
    '" y="' +
    ly +
    '">' +
    nameLines(id)
      .map(
        (line, i) =>
          '<tspan x="' +
          lx +
          '"' +
          (i ? ' dy="' + LABEL_SIZE + '"' : "") +
          ">" +
          esc(line) +
          "</tspan>",
      )
      .join("") +
    "</text>"
  );
}
// An army's token: a pin, its point on the place.
const PIN =
  "M-7.5-10.5h15a3.5 3.5 0 0 1 3.5 3.5v9a3.5 3.5 0 0 1-3.5 3.5h-4l-3.5 5l-3.5-5h-4a3.5 3.5 0 0 1-3.5-3.5v-9a3.5 3.5 0 0 1 3.5-3.5z";
const pinSVG = (side, text, at) =>
  '<g class="mapToken s-' +
  side +
  '" transform="' +
  at +
  '"><path d="' +
  PIN +
  '"/><text dy="3">' +
  text +
  "</text></g>";
// What an army's pin says: its units; an "N" (or "L") and how many for Nazgûl (or Leaders) on their own.
const pinText = ({ units, totals: { nazgul = 0, leader = 0 } }) =>
  units || (nazgul ? "N" : "L") + (nazgul + leader > 1 ? nazgul + leader : "");
// The pieces on a region: the army token (units, then Leaders and Nazgûl), the Nazgûl over it, the units inside a
// besieged Stronghold, a control flag and the Fellowship, just above its Settlement or name, `grow` times their size.
// Transparent to a press; the button's name says the same.
function marksSVG(map, id, grow) {
  const [x, y] = REGIONS[id].site
    ? [PLACES[id][0], PLACES[id][1] - 4]
    : [labelAt(id)[0], labelAt(id)[1] - 8];
  const army = engine.armyAt(map, id);
  const inside = engine.armyAt(map, engine.keepOf(id));
  const over = engine.nazgulOver(map, id);
  const out = [];
  if (over)
    out.push(pinSVG(over.side, pinText(over), "translate(15 -21) scale(0.72)"));
  if (army) {
    const extra = (army.totals.leader ?? 0) + (army.totals.nazgul ?? 0);
    out.push(pinSVG(army.side, pinText(army), "translate(0 -12)"));
    if (army.units && extra && !over)
      out.push(
        '<g class="mapExtra" transform="translate(13 -18)"><circle r="6"/><text dy="3">+' +
          extra +
          "</text></g>",
      );
  }
  if (inside)
    out.push(
      '<g class="mapToken keep s-' +
        inside.side +
        '" transform="translate(' +
        (army ? -19 : 0) +
        ' -12)"><rect x="-7" y="-7" width="14" height="14" rx="3.5"/><text dy="3.5">' +
        inside.units +
        "</text></g>",
    );
  if (map.control[id])
    out.push(
      '<g class="mapFlag s-' +
        map.control[id] +
        '" transform="translate(-11 2)"><path d="M0 6V-8"/><path class="cloth" d="M0-8L8-5L0-2z"/></g>',
    );
  if (map.fellowship === id)
    out.push(
      '<g class="mapFs" transform="translate(12 2)"><circle r="6"/><text dy="3">C</text></g>',
    );
  if (!out.length) return "";
  return (
    '<g class="mapMarks" transform="translate(' +
    x +
    " " +
    y +
    ")" +
    (grow === 1 ? "" : " scale(" + grow + ")") +
    '">' +
    out.join("") +
    "</g>"
  );
}
// The paper: a fine grain and darker edges, laid over the land and the sea (under the names and the pieces); the stains
// of age on the land; and the sea, darker out in the deep west.
const PAPER_DEFS =
  '<filter id="mapNoise" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 0.35 0 0 0 0 0.25 0 0 0 0 0.12 0 0 0 0.9 -0.35"/></filter>' +
  '<pattern id="mapGrain" width="140" height="140" patternUnits="userSpaceOnUse"><rect width="140" height="140" filter="url(#mapNoise)"/></pattern>' +
  '<radialGradient id="mapAge" cx="50%" cy="50%" r="72%"><stop offset="62%" stop-color="#5a3b12" stop-opacity="0"/><stop offset="100%" stop-color="#5a3b12" stop-opacity="0.32"/></radialGradient>' +
  '<radialGradient id="mapStain"><stop class="mapStainCore" offset="0"/><stop class="mapStainRim" offset="1"/></radialGradient>' +
  '<linearGradient id="mapDeepSea" x1="0" x2="1" y1="0" y2="0"><stop class="mapDeepCore" offset="0"/><stop class="mapDeepRim" offset="0.42"/></linearGradient>';
// Seen whole (the first of ZOOMS), the pieces are drawn bigger, so that their numbers can still be read.
const MARKS_GROW = 1.6;
// The whole map. `zoom` is one of ZOOMS: the drawing grows and the frame scrolls. Each region's land is drawn once (in
// the defs) and used by its button and its band.
export function boardHTML(
  map,
  { selected = null, target = null, near = [], zoom = 1 } = {},
) {
  const [bx, by, bw, bh] = SHEET_BOX;
  const lines = drawn();
  const ids = Object.keys(REGIONS);
  const banded = ids.filter((id) => lines.bandPaths[id]);
  const sheet = (name) =>
    '<rect class="' +
    name +
    '" x="' +
    bx +
    '" y="' +
    by +
    '" width="' +
    bw +
    '" height="' +
    bh +
    '"/>';
  const use = (href, name) =>
    '<use href="#' + href + '"' + (name ? ' class="' + name + '"' : "") + "/>";
  const grow = zoom < ZOOMS[1] ? MARKS_GROW : 1;
  const regions = ids
    .map((id) => '<path id="mapR-' + id + '" d="' + lines.regions[id] + '"/>')
    .join("");
  const buttons = ids
    .map((id) => regionSVG(map, id, { selected, target, near }))
    .join("");
  const marks = ids.map((id) => marksSVG(map, id, grow)).join("");
  const frame =
    '<div class="mapBoard" data-zoom="' +
    zoom +
    '"><svg class="mapSvg" viewBox="' +
    [bx, by, bw, bh].join(" ") +
    '" style="width:' +
    Math.round(zoom * 100) +
    '%" role="group" aria-label="Mapa: toca una región para verla y apuntar en ella">';
  return (
    frame +
    '<defs><path id="mapCoastLine" d="' +
    lines.land +
    '"/><clipPath id="mapLand"><use href="#mapCoastLine" clip-rule="evenodd"/></clipPath><path id="mapRidgeLine" d="' +
    lines.ridges +
    '"/><path id="mapRangeLine" d="' +
    lines.ranges +
    '"/>' +
    regions +
    banded
      .map(
        (id) =>
          '<clipPath id="mapIn-' +
          id +
          '">' +
          use("mapR-" + id) +
          "</clipPath>",
      )
      .join("") +
    PAPER_DEFS +
    '</defs><g aria-hidden="true">' +
    sheet("mapSea") +
    sheet("mapDeep") +
    use("mapCoastLine", "mapShallow") +
    ripplesSVG("mapCoastLine") +
    compassSVG() +
    use("mapCoastLine", "mapLand") +
    '<g clip-path="url(#mapLand)">' +
    stainsSVG(SHEET_BOX) +
    '</g></g><g clip-path="url(#mapLand)">' +
    buttons +
    '</g><g class="mapLines" aria-hidden="true" clip-path="url(#mapLand)">' +
    '<path class="mapWood" d="' +
    lines.woodland +
    '"/>' +
    lines.landmarks +
    banded
      .map(
        (id) =>
          '<g class="mapBand n-' +
          REGIONS[id].nation +
          '" clip-path="url(#mapIn-' +
          id +
          ')"><path d="' +
          lines.bandPaths[id] +
          '"/>' +
          use("mapCoastLine") +
          "</g>",
      )
      .join("") +
    '<path class="mapBorder" d="' +
    lines.borders +
    '"/><path class="mapRiver" d="' +
    lines.rivers.map((river) => river.path).join("") +
    '"/>' +
    use("mapRangeLine", "mapRelief") +
    use("mapRangeLine", "mapRelief near") +
    use("mapRidgeLine", "mapRidge") +
    lines.peaks +
    '</g><g class="mapMarks" aria-hidden="true">' +
    sheet("mapPaper") +
    sheet("mapAge") +
    use("mapCoastLine", "mapCoast") +
    REALMS.map(
      ({ at, name, turn = 0 }) =>
        '<text class="mapRealm" transform="translate(' +
        at.join(" ") +
        ") rotate(" +
        turn +
        ')">' +
        esc(name) +
        "</text>",
    ).join("") +
    WATERS.map(
      ({ at, name }) =>
        '<text class="mapPlace" x="' +
        at[0] +
        '" y="' +
        at[1] +
        '">' +
        esc(name) +
        "</text>",
    ).join("") +
    ids.map(nameSVG).join("") +
    marks +
    "</g></svg></div>"
  );
}
// The key under the map: what the colours, icons and pieces mean, in words.
export const BOARD_KEY =
  '<details class="mapKey"><summary>¿Qué es cada cosa en el mapa?</summary><ul class="mapKeyList">' +
  '<li>Cada Nación lleva su color por dentro del borde de sus regiones: <span class="mapSwatch n-gondor"></span> Gondor, <span class="mapSwatch n-rohan"></span> Rohan, <span class="mapSwatch n-north"></span> el Norte, <span class="mapSwatch n-elves"></span> Elfos, <span class="mapSwatch n-dwarves"></span> Enanos, <span class="mapSwatch n-sauron"></span> Sauron, <span class="mapSwatch n-isengard"></span> Isengard y <span class="mapSwatch n-se"></span> Hombres del Sur y Hombres del Este. Una región sin color no es de ninguna Nación.</li>' +
  '<li><span class="mapSwatch s-fp"></span> es un Ejército tuyo y <span class="mapSwatch s-shadow"></span> uno del Ojo. El número son sus unidades (Regulares y Élites), y el círculo «+», sus Líderes o Nazgûl. Una «N» son Nazgûl sin Ejército.</li>' +
  "<li>Un castillo es un Baluarte; una torre entre casas, una Ciudad; una casa, una Villa; una torre sola, una Fortificación. Los edificios oscuros son de la Sombra.</li>" +
  "<li>La banderita señala una plaza capturada, con el color de quien la tiene. El cuadradito al lado de un Ejército son las unidades de dentro de un Baluarte asediado. La «C» es la Comunidad.</li>" +
  "<li>Un Ejército solo pasa de una región a otra que comparte borde con ella: la línea de puntos, o el río, que las separa. La línea gruesa y dentada separa dos regiones que no son vecinas: por ahí no se pasa.</li>" +
  "<li>Este mapa es un dibujo propio: las regiones, sus nombres y las que se tocan son las del juego, pero las formas y los tamaños no copian los del tablero. Los bosques, las montañas, las colinas, las ciénagas y la ceniza de Mordor solo lo adornan: no cambian nada.</li></ul></details>";
