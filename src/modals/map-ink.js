// The little drawings of the Map window's board, as an old map draws them: the crowns of the trees in the woods, hills,
// tufts in the marshes, the peaks along the crests of the ranges, the small buildings of each Settlement,
// stains of age on the paper, and in the sea the ripples along the shore and a compass rose. The same place always gets
// the same drawing. Pure: builds SVG text only.
import { REGIONS } from "../ref/map.js";
import { hash, insideRings, pathOf, pt, round } from "./map-chains.js";

// The hills and marshes, and the ash of Mordor, by region (their names say what they are). The woods come with the land
// (src/ref/map-shapes.js).
const HILLS = [
  "towerHills",
  "weatherHills",
  "northDowns",
  "southDowns",
  "evendim",
  "lossarnach",
  "westernEmynMuil",
  "easternEmynMuil",
];
const MARSHES = ["deadMarshes", "gladdenFields"];
export const ASHEN = [
  "gorgoroth",
  "baradDur",
  "morannon",
  "minasMorgul",
  "nurn",
];
const n = (value) => String(round(value));

// ---- Little drawings on the land

// Places for little drawings inside a piece of land (a region, or a wood): the rows of a staggered grid, each spot a
// little out of line, far enough inside for the whole drawing and clear of the places, pieces and names (`keep`:
// ellipses [x, y, rx, ry]). `id` makes each piece's spots its own.
const clearOf = (p, keep) =>
  keep.every(
    ([kx, ky, rx, ry]) => ((p[0] - kx) / rx) ** 2 + ((p[1] - ky) / ry) ** 2 > 1,
  );
function spotsIn(id, rings, gap, keep) {
  const all = rings.flat();
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  const [right, bottom] = [Math.max(...xs), Math.max(...ys)];
  const margin = gap * 0.45;
  const around = [
    [0, 0],
    [margin, 0],
    [-margin, 0],
    [0, margin],
    [0, -margin],
  ];
  const spots = [];
  let row = 0;
  for (let y = Math.min(...ys) + gap / 2; y < bottom; y += gap * 0.8, row++)
    for (let x = Math.min(...xs) + (row % 2) * (gap / 2); x < right; x += gap) {
      const seed = id + pt([x, y]);
      const p = [
        x + (hash(seed) - 0.5) * gap * 0.3,
        y + (hash(seed + "y") - 0.5) * gap * 0.2,
      ];
      const whole = around.every(([dx, dy]) =>
        insideRings([p[0] + dx, p[1] + dy], rings),
      );
      if (whole && clearOf(p, keep)) spots.push(p);
    }
  return spots;
}
// A tree of the woods seen from above: a round crown, a crescent of shade on its lower right and a fleck of light on its
// upper left.
function tree([x, y], s) {
  const [rx, ry] = [2.7 * s, 2.4 * s];
  return {
    crown:
      "M" +
      pt([x - rx, y]) +
      "a" +
      n(rx) +
      " " +
      n(ry) +
      " 0 1 1 " +
      n(2 * rx) +
      " 0a" +
      n(rx) +
      " " +
      n(ry) +
      " 0 1 1 " +
      n(-2 * rx) +
      " 0z",
    shade:
      "M" +
      pt([x + rx, y]) +
      "a" +
      n(rx) +
      " " +
      n(ry) +
      " 0 0 1 " +
      n(-1.64 * rx) +
      " " +
      n(0.77 * ry) +
      "q" +
      n(0.84 * rx) +
      " " +
      n(-0.67 * ry) +
      " " +
      n(1.64 * rx) +
      " " +
      n(-0.77 * ry) +
      "z",
    light:
      "M" +
      pt([x - 1.5 * s, y - 0.8 * s]) +
      "a" +
      n(0.8 * s) +
      " " +
      n(0.6 * s) +
      " 0 1 1 " +
      n(1.6 * s) +
      " 0a" +
      n(0.8 * s) +
      " " +
      n(0.6 * s) +
      " 0 1 1 " +
      n(-1.6 * s) +
      " 0z",
  };
}
// A hill: its curve, and a stroke of shade on its far side.
const hill = ([x, y], s) => [
  "M" +
    pt([x - 6 * s, y + 2 * s]) +
    "q" +
    n(6 * s) +
    " " +
    n(-9 * s) +
    " " +
    n(12 * s) +
    " 0",
  "M" +
    pt([x + s, y - 2.5 * s]) +
    "q" +
    n(2.5 * s) +
    " " +
    n(1.5 * s) +
    " " +
    n(3.5 * s) +
    " " +
    n(4 * s),
];
// A tuft of reeds on the water line.
const tuft = ([x, y], s) =>
  "M" +
  pt([x - 5 * s, y]) +
  "h" +
  n(10 * s) +
  "M" +
  pt([x - 2 * s, y]) +
  "l" +
  n(-s) +
  " " +
  n(-3 * s) +
  "M" +
  pt([x, y]) +
  "v" +
  n(-3.5 * s) +
  "M" +
  pt([x + 2 * s, y]) +
  "l" +
  n(s) +
  " " +
  n(-3 * s);
// Every little drawing on the land, from each region's rings and the woods' (map-chains.js). `clear(id)` gives the
// spots each region keeps free (its place and its name); the woods keep clear of every region's.
export function landmarksSVG(rings, woods, clear) {
  const spots = (list, gap) =>
    list
      .filter((id) => rings[id] && REGIONS[id])
      .flatMap((id) => spotsIn(id, rings[id], gap, clear(id)));
  const keepAll = Object.keys(REGIONS).flatMap((id) => clear(id));
  const size = (p, low, high) => low + (high - low) * hash(pt(p) + "s");
  // the crowns row by row, from the back: each row stands in front of the one above it; the shade and the light go over
  // them all, so the shade also falls between the crowns
  const rows = new Map();
  let shade = "";
  let light = "";
  for (const p of woods.flatMap((ring, i) =>
    spotsIn("wood" + i, [ring], 6, keepAll),
  )) {
    const row = Math.round(p[1] / 5);
    const one = tree(p, size(p, 0.85, 1.12));
    if (!rows.has(row)) rows.set(row, []);
    rows.get(row).push(one.crown);
    shade += one.shade;
    light += one.light;
  }
  const trees = [...rows.keys()]
    .sort((a, b) => a - b)
    .map((row) => '<path class="mapTree" d="' + rows.get(row).join("") + '"/>')
    .concat([
      '<path class="mapTreeShade" d="' + shade + '"/>',
      '<path class="mapTreeLight" d="' + light + '"/>',
    ]);
  const hills = spots(HILLS, 15).map((p) => hill(p, size(p, 0.95, 1.2)));
  const tufts = spots(MARSHES, 11).map((p) => tuft(p, size(p, 0.85, 1.05)));
  return (
    trees.join("") +
    '<path class="mapHill" d="' +
    hills.map(([curve]) => curve).join("") +
    '"/><path class="mapHillShade" d="' +
    hills.map(([, shade]) => shade).join("") +
    '"/><path class="mapTuft" d="' +
    tufts.join("") +
    '"/>'
  );
}
// The peaks of a mountain range along each line, as an old map draws one: two rows of smaller peaks behind (to the north,
// or the west of a range that runs north to south) and the big ones on the crest, every third one a step further forward
// (so each stands in front of the one before it and behind the next); a line of one point is a lone mountain. None stands
// in the sea (`onLand`), nor on a Settlement, a piece or a name (`keep`: ellipses, as for the little drawings).
const PEAK_STEP = 6.5;
function peakSpots(lines, onLand, keep) {
  const fits = (p) => onLand(p) && clearOf(p, keep);
  const rows = [[], [], [], [], [], []];
  let count = 0;
  for (const line of lines) {
    if (line.length === 1) {
      if (fits(line[0])) rows[3 + (count++ % 3)].push([line[0], 1.55]);
      continue;
    }
    let carry = PEAK_STEP / 2;
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      // across the range, towards its back
      let [bx, by] = [(a[1] - b[1]) / length, (b[0] - a[0]) / length];
      if (by > 0.2 || (by > -0.2 && bx > 0)) [bx, by] = [-bx, -by];
      for (; carry <= length; carry += PEAK_STEP) {
        const t = (carry + (hash(pt(a) + carry) - 0.5) * 2.4) / length;
        const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        const behind = (reach, shift) => [
          p[0] + bx * reach + ((b[0] - a[0]) / length) * shift,
          p[1] + by * reach + ((b[1] - a[1]) / length) * shift,
        ];
        const far = behind(8.5, PEAK_STEP * 0.25);
        const back = behind(4.5, PEAK_STEP / 2);
        if (fits(far) && hash(pt(far)) < 0.55) rows[0].push([far, 0.62]);
        if (fits(back) && hash(pt(back)) < 0.8)
          rows[1 + (count % 2)].push([back, 0.78]);
        if (fits(p)) rows[3 + (count % 3)].push([p, 1.15]);
        count++;
      }
      carry -= length;
    }
  }
  return rows;
}
const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
// A smooth random value in [0, 1] that changes slowly across the sheet: neighbouring peaks grow alike, so a range has
// its high stretches and its low ones.
function swell(x, y) {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const ease = (t) => t * t * (3 - 2 * t);
  const [fx, fy] = [ease(x - i), ease(y - j)];
  const at = (a, b) => hash("swell" + a + "," + b);
  const top = at(i, j) + (at(i + 1, j) - at(i, j)) * fx;
  const bottom = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * fx;
  return top + (bottom - top) * fy;
}
// One peak standing on [x, y]: its lit side, its side in shade, and the ink over its crest with two strokes of hatching
// down the shade. Each is a little different: its height, where its top leans, how high its shoulders are; one in three
// has a second, lower top on its shaded side.
function peak([px, py], scale) {
  const u = hash(pt([px, py]));
  const v = hash(pt([px, py]) + "v");
  const s = (0.7 + 0.6 * swell(px / 26, py / 26)) * (0.9 + 0.2 * u) * scale;
  const [w, h] = [5.4 * s, (8.6 + 2.4 * v) * s];
  const [x, y] = [px + (u - 0.5) * 2, py + 3];
  const top = [x + (v - 0.5) * w * 0.3, y - h];
  const left = [x - w * 0.5, y - h * (0.5 + 0.12 * u)];
  const twin = hash(pt([px, py]) + "t") < 0.33;
  const right = twin
    ? [x + w * 0.52, y - h * 0.74]
    : [x + w * 0.45, y - h * (0.46 + 0.1 * v)];
  const crest = twin
    ? [top, [x + w * 0.26, y - h * 0.58], right]
    : [top, right];
  const foot = [x + w * 0.15, y];
  const [a, b] = [
    [x - w, y],
    [x + w, y],
  ];
  return {
    lit: pathOf([a, left, top, foot], true),
    shade: pathOf([...crest, b, foot], true),
    ink:
      pathOf([a, left, ...crest, b], false) +
      pathOf([lerp(top, foot, 0.32), lerp(right, b, 0.45)], false) +
      pathOf([lerp(top, foot, 0.62), lerp(b, foot, 0.3)], false),
  };
}
export function peaksSVG(lines, onLand, keep) {
  return peakSpots(lines, onLand, keep)
    .map((row, r) => {
      let lit = "";
      let shade = "";
      let ink = "";
      for (const [p, scale] of row) {
        const one = peak(p, scale);
        lit += one.lit;
        shade += one.shade;
        ink += one.ink;
      }
      const back = r < 3 ? " back" : "";
      return (
        '<path class="mapPeak' +
        back +
        '" d="' +
        lit +
        '"/><path class="mapPeakShade' +
        back +
        '" d="' +
        shade +
        '"/><path class="mapPeakInk' +
        back +
        '" d="' +
        ink +
        '"/>'
      );
    })
    .join("");
}
// Stains of age on the paper: big soft blots spread over the sheet, the same on every map.
export function stainsSVG([bx, by, bw, bh]) {
  let out = "";
  for (let i = 0; i < 28; i++) {
    const key = "stain" + i;
    out +=
      '<ellipse cx="' +
      n(bx + hash(key) * bw) +
      '" cy="' +
      n(by + hash(key + "y") * bh) +
      '" rx="' +
      n(40 + 90 * hash(key + "r")) +
      '" ry="' +
      n(30 + 60 * hash(key + "q")) +
      '"/>';
  }
  return '<g class="mapStains">' + out + "</g>";
}
// A Settlement's small buildings, drawn at its place: a castle for a Stronghold, a tower among houses for a City, a house
// for a Town, a watchtower for a Fortification, each with its door. `side` colours them: fp, shadow or free (no nation).
const SITE_DRAWING = {
  stronghold: [
    "M-6 5V-4.8h1v1.3h1v-1.3h1V-1h1.5v-6.3h1v1.3h1v-1.3h1V-1H3v-3.8h1v1.3h1v-1.3h1V5z",
    "M-1 5V2.6q1-1.2 2 0V5z",
  ],
  city: [
    "M-6 5V0l1.9-2.6L-2.2 0V5zM-1.6 5V-5L0-7.6l1.6 2.6V5zM2.2 5V-.6l1.9-2.4L6-.6V5z",
    "M-.6 5V2.4h1.2V5z",
  ],
  town: ["M-4 5V.4L0-3.4l4 3.8V5z", "M-.9 5V2.4h1.8V5z"],
  fortification: [
    "M-2.8 5l.6-8.2h-.8v-2.2h1.4v1h.9v-1h1.4v1h.9v-1h1.4v2.2h-.8l.6 8.2z",
    "M-.8 5V2.8h1.6V5z",
  ],
};
export function siteSVG(site, side, [x, y]) {
  const drawing = SITE_DRAWING[site];
  if (!drawing) return "";
  return (
    '<g class="mapSite s-' +
    side +
    '" transform="translate(' +
    x +
    " " +
    y +
    ')"><path d="' +
    drawing[0] +
    '"/><path class="door" d="' +
    drawing[1] +
    '"/></g>'
  );
}

// ---- The sea: ripples along the shore and a compass rose

// Lines that follow the coast out to sea, as an engraver draws water: the coast (the path with id `href`) stroked wide in
// the sea's colour over a stroke a little wider in ink leaves a thin line at that distance.
export function ripplesSVG(href) {
  return [34, 22, 12]
    .map(
      (w) =>
        '<use href="#' +
        href +
        '" class="mapRippleInk" style="stroke-width:' +
        (w + 1.4) +
        'px"/><use href="#' +
        href +
        '" class="mapRippleSea" style="stroke-width:' +
        w +
        'px"/>',
    )
    .join("");
}
// A compass rose in the open sea, west of the coast of Andrast.
const ROSE_AT = [270, 570];
export function compassSVG() {
  const [x, y] = ROSE_AT;
  const ray = (angle, long) => {
    const r = long ? 22 : 13;
    const w = long ? 4 : 3;
    const a = (angle * Math.PI) / 180;
    const tip = [x + Math.sin(a) * r, y - Math.cos(a) * r];
    const left = [
      x + Math.sin(a - Math.PI / 2) * w,
      y - Math.cos(a - Math.PI / 2) * w,
    ];
    const right = [
      x + Math.sin(a + Math.PI / 2) * w,
      y - Math.cos(a + Math.PI / 2) * w,
    ];
    return (
      '<path class="mapRoseDark" d="M' +
      pt([x, y]) +
      "L" +
      pt(tip) +
      "L" +
      pt(left) +
      'Z"/>' +
      '<path class="mapRoseLight" d="M' +
      pt([x, y]) +
      "L" +
      pt(tip) +
      "L" +
      pt(right) +
      'Z"/>'
    );
  };
  return (
    '<g class="mapRose"><circle cx="' +
    x +
    '" cy="' +
    y +
    '" r="16"/><circle cx="' +
    x +
    '" cy="' +
    y +
    '" r="18.5"/>' +
    [45, 135, 225, 315].map((a) => ray(a, false)).join("") +
    [0, 90, 180, 270].map((a) => ray(a, true)).join("") +
    '<text x="' +
    x +
    '" y="' +
    (y - 26) +
    '">N</text></g>'
  );
}
