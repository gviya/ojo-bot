// The drawn map's lines as a hand would draw them, on this map's own shapes (src/ref/map-shapes.js): each line between
// two lands runs from one meeting point of three lands to the next, is smoothed a little and given a slight tremor,
// always the same, and each region's land is the ring of its lines, so two neighbours share the very same line. The
// rivers run along the borders that they mark in the game.
// Which regions meet, and what test/map.js checks of it (meetings), comes from the same lines. Pure; worked out once.
import { BORDERS } from "../ref/map.js";
import { RIVERS } from "../ref/map-layout.js";
import { CHAINS, UNIT, WOODLAND } from "../ref/map-shapes.js";

const SEA = "~sea";
const FRAME = "~frame"; // the edge of the sheet
const ISLE = "~isle";
const isLake = (side) => side.startsWith("~lake");
const isRegion = (side) => !side.startsWith("~");
const isLand = (side) => isRegion(side) || side === ISLE;
export const round = (n) => Math.round(n * 10) / 10;
export const pt = (p) => round(p[0]) + "," + round(p[1]);
const keyOf = (p) => p[0] + "," + p[1]; // exact: every point is rounded to a tenth already
const pairKey = (a, b) => (a < b ? a + "|" + b : b + "|" + a);
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
// A number in [0, 1) from a string: the same string, the same number.
export function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 100000;
}
// Is p inside the land that the rings make? Inside two of them (a ring within a ring) is a hole.
export function insideRings(p, rings) {
  let hit = false;
  for (const ring of rings)
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (
        yi > p[1] !== yj > p[1] &&
        p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi
      )
        hit = !hit;
    }
  return hit;
}
// A path in tenths of a unit, every point after the first written as a step from the one before: short, and exact.
const tenth = (n) => {
  const text = String(n / 10);
  if (text.startsWith("0.")) return text.slice(1);
  if (text.startsWith("-0.")) return "-" + text.slice(2);
  return text;
};
export function pathOf(points, closed) {
  let out = "";
  let steps = 0;
  let [px, py] = [0, 0];
  points.forEach((p, i) => {
    const [x, y] = [Math.round(p[0] * 10), Math.round(p[1] * 10)];
    if (i === 0) out = "M" + tenth(x) + " " + tenth(y);
    else if (x !== px || y !== py) {
      const [dx, dy] = [tenth(x - px), tenth(y - py)];
      const space = (text) => (text.startsWith("-") ? "" : " ");
      out += (steps++ ? space(dx) : "l") + dx + space(dy) + dy;
    }
    [px, py] = [x, y];
  });
  return out + (closed ? "z" : "");
}
// A written path ("x,y dx,dy … [z]", in steps of UNIT) in map units.
function decode(text) {
  const parts = text.split(" ");
  const closed = parts.at(-1) === "z";
  const points = [];
  let [x, y] = [0, 0];
  for (const part of closed ? parts.slice(0, -1) : parts) {
    const [a, b] = part.split(",").map(Number);
    [x, y] = points.length ? [x + a, y + b] : [a, b];
    points.push([x, y]);
  }
  return {
    points: points.map(([px, py]) => [round(px * UNIT), round(py * UNIT)]),
    closed,
  };
}
// Corner cutting (Chaikin): each round replaces every corner by two points a quarter of the way along its sides; an open
// line keeps its two ends.
function smooth(points, closed, rounds) {
  let line = points;
  for (let r = 0; r < rounds; r++) {
    const n = line.length;
    if (n < 3) return line;
    const out = closed ? [] : [line[0]];
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const [p, q] = [line[i], line[(i + 1) % n]];
      out.push(
        [0.75 * p[0] + 0.25 * q[0], 0.75 * p[1] + 0.25 * q[1]],
        [0.25 * p[0] + 0.75 * q[0], 0.25 * p[1] + 0.75 * q[1]],
      );
    }
    if (!closed) out.push(line[n - 1]);
    line = out;
  }
  return line;
}
// The same line with a point about every `step` along it.
function resample(points, closed, step) {
  const n = points.length;
  const out = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b] = [points[i], points[(i + 1) % n]];
    const parts = Math.max(1, Math.round(dist(a, b) / step));
    for (let k = 0; k < parts; k++)
      out.push([
        a[0] + ((b[0] - a[0]) * k) / parts,
        a[1] + ((b[1] - a[1]) * k) / parts,
      ]);
  }
  if (!closed) out.push(points[n - 1]);
  return out;
}
// The same line without the points that come closer than `step` after the last one kept (its ends stay).
function thin(points, step) {
  const out = [points[0]];
  for (let i = 1; i < points.length - 1; i++)
    if (dist(out.at(-1), points[i]) >= step) out.push(points[i]);
  out.push(points.at(-1));
  return out;
}
// The pen's tremor: every point moves a little across the line, by two slow waves that fade out at the ends of an open
// line (a ring has no ends: its waves fit its length).
function tremble(points, closed, reach, seed) {
  const n = points.length;
  if (n < 3) return points;
  const along = [0];
  for (let i = 1; i < n; i++)
    along.push(along[i - 1] + dist(points[i - 1], points[i]));
  const length = along[n - 1] + (closed ? dist(points[n - 1], points[0]) : 0);
  if (length < 4) return points;
  const fit = (wave) =>
    closed ? length / Math.max(1, Math.round(length / wave)) : wave;
  const [slow, quick] = [fit(26), fit(9)];
  const [phase1, phase2] = [hash(seed) * 6.283, hash(seed + "q") * 6.283];
  return points.map((p, i) => {
    if (!closed && (i === 0 || i === n - 1)) return p;
    const before = points[(i - 1 + n) % n];
    const after = points[(i + 1) % n];
    const [tx, ty] = [after[0] - before[0], after[1] - before[1]];
    const size = Math.hypot(tx, ty) || 1;
    const s = along[i];
    const fade = closed ? 1 : Math.min(1, s / 7, (length - s) / 7);
    const wave =
      0.65 * Math.sin((6.283 * s) / slow + phase1) +
      0.35 * Math.sin((6.283 * s) / quick + phase2);
    const shift = reach * fade * wave;
    return [p[0] - (ty / size) * shift, p[1] + (tx / size) * shift];
  });
}
// The line between two regions that a range keeps apart: a thick line with teeth, every other point of it
// pushed out to one side.
function toothed(points) {
  const line = resample(points, false, 2.6);
  return line.map((p, i) => {
    if (i === 0 || i === line.length - 1 || i % 2 === 0) return p;
    const [a, b] = [line[i - 1], line[i + 1]];
    const size = dist(a, b) || 1;
    return [
      p[0] - ((b[1] - a[1]) / size) * 1.4,
      p[1] + ((b[0] - a[0]) / size) * 1.4,
    ];
  });
}
// A line that widens from `start` to `end` across, as a river does on its way to the sea.
function taperedPath(points, start, end) {
  const n = points.length;
  const along = [0];
  for (let i = 1; i < n; i++)
    along.push(along[i - 1] + dist(points[i - 1], points[i]));
  const length = along[n - 1] || 1;
  const left = [];
  const right = [];
  points.forEach((p, i) => {
    const before = points[Math.max(0, i - 1)];
    const after = points[Math.min(n - 1, i + 1)];
    const [tx, ty] = [after[0] - before[0], after[1] - before[1]];
    const size = Math.hypot(tx, ty) || 1;
    const half = (start + ((end - start) * along[i]) / length) / 2;
    const [nx, ny] = [(-ty / size) * half, (tx / size) * half];
    left.push([p[0] + nx, p[1] + ny]);
    right.push([p[0] - nx, p[1] - ny]);
  });
  return pathOf(left.concat(right.reverse()), true);
}
// The rings that the given lines make, each joined end to end (a line that closes on itself is a ring of its own).
function ringsOf(lines) {
  const rings = lines.filter((line) => line.closed).map((l) => l.drawn);
  const open = lines.filter((line) => !line.closed);
  const byEnd = new Map();
  for (const line of open)
    for (const end of [line.drawn[0], line.drawn.at(-1)]) {
      const key = keyOf(end);
      if (!byEnd.has(key)) byEnd.set(key, []);
      byEnd.get(key).push(line);
    }
  const used = new Set();
  for (const start of open) {
    if (used.has(start)) continue;
    used.add(start);
    let ring = start.drawn.slice();
    const first = keyOf(ring[0]);
    let end = keyOf(ring.at(-1));
    for (let guard = 0; end !== first && guard < 600; guard++) {
      const next = (byEnd.get(end) ?? []).find((line) => !used.has(line));
      if (!next) break;
      used.add(next);
      const way =
        keyOf(next.drawn[0]) === end
          ? next.drawn
          : next.drawn.slice().reverse();
      ring = ring.concat(way.slice(1));
      end = keyOf(ring.at(-1));
    }
    rings.push(ring.slice(0, -1));
  }
  return rings;
}
// A river's course: the borders it runs along, each taken from the end nearer to where the river is.
function courseOf(river, byPair) {
  let line = [];
  const piecesOf = ([a, b]) => byPair.get(pairKey(a, b)) ?? [];
  // it rises at the end of its first border that is further from the next one
  const [first, second] = river.course;
  const ends = piecesOf(first).flatMap(({ drawn }) => [drawn[0], drawn.at(-1)]);
  const onwards = second
    ? piecesOf(second).flatMap(({ drawn }) => [drawn[0], drawn.at(-1)])
    : ends.slice(-1);
  const away = (p) => Math.min(...onwards.map((q) => dist(p, q)));
  const source = ends.reduce((one, two) => (away(two) > away(one) ? two : one));
  for (const step of river.course) {
    // a border drawn in several pieces gives them all, nearest first, unless the step says how many ([a, b, 1])
    const chains = piecesOf(step).slice();
    let left = step[2] ?? chains.length;
    while (chains.length && left-- > 0) {
      const here = line.at(-1) ?? source;
      const gap = (chain) =>
        Math.min(dist(here, chain.drawn[0]), dist(here, chain.drawn.at(-1)));
      chains.sort((one, two) => gap(one) - gap(two));
      const chain = chains.shift();
      chain.underRiver = true;
      const points =
        dist(here, chain.drawn[0]) <= dist(here, chain.drawn.at(-1))
          ? chain.drawn
          : chain.drawn.slice().reverse();
      line = line.concat(
        line.length && dist(line.at(-1), points[0]) < 0.2
          ? points.slice(1)
          : points,
      );
    }
  }
  return thin(smooth(resample(line, false, 3), false, 2), 2.4);
}
let memo = null;
// The lines of the drawing, in map units: {chains, regions: {id: path}, rings: {id: [points]}, borders and ridges
// (paths), ridgeLines ([points]), coast and lakes (the drawn shores, as rings), land (their path), woods (rings) and
// woodland (their path), rivers ([{name, path}])}.
export function mapLines() {
  if (memo) return memo;
  const neighbours = new Set(BORDERS.map(([a, b]) => pairKey(a, b)));
  const chains = CHAINS.map((text) => {
    const [one, two, ...path] = text.split(" ");
    return {
      sides: [one, two],
      pair: pairKey(one, two),
      ...decode(path.join(" ")),
    };
  });
  for (const chain of chains)
    chain.drawn = chain.sides.includes(FRAME)
      ? chain.points // the edge of the sheet stays straight
      : tremble(
          resample(smooth(chain.points, chain.closed, 2), chain.closed, 3),
          chain.closed,
          0.5,
          chain.pair + keyOf(chain.points[0]),
        );
  const byPair = new Map();
  for (const chain of chains) {
    if (!byPair.has(chain.pair)) byPair.set(chain.pair, []);
    byPair.get(chain.pair).push(chain);
  }
  const rivers = RIVERS.map((river) => ({
    name: river.name,
    path: taperedPath(courseOf(river, byPair), ...river.width),
  }));
  const rings = {};
  for (const chain of chains)
    for (const id of chain.sides.filter(isRegion)) rings[id] ??= [];
  for (const id of Object.keys(rings))
    rings[id] = ringsOf(chains.filter((chain) => chain.sides.includes(id)));
  const regions = {};
  for (const [id, list] of Object.entries(rings))
    regions[id] = list.map((ring) => pathOf(ring, true)).join("");
  const borders = [];
  const ridgeLines = [];
  for (const chain of chains) {
    if (!chain.sides.every(isRegion)) continue;
    const line = chain.closed
      ? chain.drawn.concat([chain.drawn[0]])
      : chain.drawn;
    if (neighbours.has(chain.pair)) {
      if (!chain.underRiver) borders.push(line);
    } else ridgeLines.push(line);
  }
  // the land: whatever lies on one side of the sea or of the sheet's edge; the lakes are holes in it
  const shore = ({ sides: [one, two] }) =>
    (isLand(one) && (two === SEA || two === FRAME)) ||
    (isLand(two) && (one === SEA || one === FRAME));
  const coast = ringsOf(chains.filter(shore));
  const lakeNames = new Set(chains.flatMap((chain) => chain.sides));
  const lakes = [...lakeNames]
    .filter(isLake)
    .flatMap((name) =>
      ringsOf(chains.filter((chain) => chain.sides.includes(name))),
    );
  const woods = WOODLAND.map((text, i) =>
    tremble(
      resample(smooth(decode(text).points, true, 2), true, 3),
      true,
      0.6,
      "wood" + i,
    ),
  );
  memo = {
    chains,
    regions,
    rings,
    borders: borders.map((line) => pathOf(line, false)).join(""),
    ridges: ridgeLines.map((line) => pathOf(toothed(line), false)).join(""),
    ridgeLines,
    coast,
    lakes,
    land: [...coast, ...lakes].map((ring) => pathOf(ring, true)).join(""),
    woods,
    woodland: woods.map((ring) => pathOf(ring, true)).join(""),
    rivers,
  };
  return memo;
}
// Is p on the drawn land (inside the coast, out of the lakes)?
export function onDrawnLand(p) {
  const { coast, lakes } = mapLines();
  return insideRings(p, coast) && !lakes.some((lake) => insideRings(p, [lake]));
}
// Every pair of regions whose land meets, with the line between them as segments [[x, y], [x, y]]: for test/map.js.
export function meetings() {
  const out = new Map();
  for (const chain of mapLines().chains) {
    if (!chain.sides.every(isRegion)) continue;
    const points = chain.closed
      ? chain.points.concat([chain.points[0]])
      : chain.points;
    const segments = points.slice(1).map((p, i) => [points[i], p]);
    out.set(chain.pair, (out.get(chain.pair) ?? []).concat(segments));
  }
  return out;
}
// The lines of a region where its nation's band runs: wherever the land on the other side is of another nation, or of
// none, or is the sea or a lake (never along the sheet's edge). `nationOf(id)` gives a region's nation.
export function bandLines(id, nationOf) {
  const { chains } = mapLines();
  const own = nationOf(id);
  if (!own) return "";
  return chains
    .filter((chain) => {
      if (!chain.sides.includes(id) || chain.sides.includes(FRAME))
        return false;
      const other = chain.sides[0] === id ? chain.sides[1] : chain.sides[0];
      return own !== nationOf(other);
    })
    .map((chain) => pathOf(chain.drawn, chain.closed))
    .join("");
}
