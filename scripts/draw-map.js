// Draws the land of the map: `npm run map` writes src/ref/map-shapes.js from the sketch in map-sketch.js, always the same
// for the same sketch. The regions behave like bubbles pressed together on the sheet: each one pushes until it has its
// share of the room and pulls its outline tight, while the ones the sketch gives a rough place are drawn towards it.
// What comes out is which region touches which, as the game says, with shapes that belong to this map alone. Then each
// line gets the bends a hand would give it, the coast more than the rest, and each region the best spot for its
// Settlement, its pieces and its name.
import { writeFileSync } from "node:fs";
import path from "node:path";
import { BORDERS, REGIONS } from "../src/ref/map.js";
import { RANGES } from "../src/ref/map-layout.js";
import { LABEL_SIZE, nameLines } from "../src/modals/map-names.js";
import {
  AROUND,
  CRESTS,
  EDGE,
  ISLAND,
  ROUGHLY,
  SHEET,
  SIZE,
  WOODED,
} from "./map-sketch.js";

const OUT = path.join(import.meta.dirname, "..", "src", "ref", "map-shapes.js");
const SEA = "~sea";
const FRAME = "~frame";
const [WIDE, HIGH] = SHEET;
const isRegion = (side) => !side.startsWith("~");
const pairKey = (a, b) => (a < b ? a + "|" + b : b + "|" + a);
const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const neighbours = new Set(BORDERS.map(([a, b]) => pairKey(a, b)));
// A number in [0, 1) from a string: the same string, the same number.
function hash(text) {
  let h = 2166136261;
  for (const letter of text) {
    h ^= letter.codePointAt(0);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 15;
  return ((h >>> 0) % 100000) / 100000;
}

// ---- The sides: one line for each time two lands touch, between two joints where three lands meet

// Each region's sides in order: {id, turn}, with the line's number and whether it runs clockwise round the region.
function readSketch() {
  const around = Object.fromEntries(
    Object.entries(AROUND).map(([id, text]) => [id, text.split(" ")]),
  );
  // the edge of the sheet goes round the other way: what touches it, anticlockwise from the sea
  around[FRAME] = [SEA];
  for (;;) {
    const last = around[FRAME].at(-1);
    const list = around[last];
    const at = list.indexOf(FRAME);
    const next = list[(at - 1 + list.length) % list.length];
    if (next === SEA) break;
    around[FRAME].push(next);
  }
  const at = (id, i) => around[id][(i + around[id].length) % around[id].length];
  const lines = [];
  const sides = {};
  for (const id of Object.keys(around)) sides[id] = [];
  // the place in `other`'s list that is the same line as place i in `id`'s: the lands on either side come swapped round
  const matching = (id, i) => {
    const other = at(id, i);
    const found = around[other].flatMap((name, j) =>
      name === id &&
      at(other, j - 1) === at(id, i + 1) &&
      at(other, j + 1) === at(id, i - 1)
        ? [j]
        : [],
    );
    if (found.length === 1) return found[0];
    // where four lands meet, the lands on either side are not the same ones
    const loose = around[other].flatMap((name, j) => (name === id ? [j] : []));
    if (loose.length === 1) return loose[0];
    throw new Error(
      "the sketch does not close between " + id + " and " + other,
    );
  };
  for (const id of Object.keys(around))
    around[id].forEach((other, i) => {
      if (sides[id][i]) return;
      const line = lines.length;
      lines.push({ sides: [id, other] });
      sides[id][i] = { line, turn: 1 };
      sides[other][matching(id, i)] = { line, turn: -1 };
    });
  // the joints: from the end of a side of a region to the start of its next one
  const joints = [];
  const ends = lines.map(() => [null, null]);
  for (const id of Object.keys(around))
    sides[id].forEach((side, i) => {
      if (ends[side.line][side.turn > 0 ? 1 : 0] !== null) return;
      const joint = joints.length;
      joints.push([]);
      let [land, k] = [id, i];
      do {
        const here = sides[land][k];
        ends[here.line][here.turn > 0 ? 1 : 0] = joint;
        joints[joint].push(land);
        const next = (k + 1) % sides[land].length;
        const out = sides[land][next];
        ends[out.line][out.turn > 0 ? 0 : 1] = joint;
        land = at(land, next);
        k = sides[land].findIndex(
          ({ line, turn }) => line === out.line && turn === -out.turn,
        );
      } while (land !== id);
    });
  lines.forEach((line, i) => (line.ends = ends[i]));
  return { sides, lines, joints };
}

const LAND = WIDE * HIGH * 0.765; // the room for the lands; the rest is the sea
const shares = Object.keys(AROUND).filter((id) => id !== SEA);
const allShares = shares.reduce((sum, id) => sum + (SIZE[id] ?? 1), 0);
const shareOf = (id) =>
  id === SEA ? WIDE * HIGH - LAND : (LAND * (SIZE[id] ?? 1)) / allShares;
// The edge of the sheet: the corners it passes on its way round, clockwise, from one point on it to another.
const placeOnEdge = ([x, y]) => {
  if (y === 0) return x;
  if (x === WIDE) return WIDE + y;
  return y === HIGH ? 2 * WIDE + HIGH - x : 2 * (WIDE + HIGH) - y;
};
function cornersBetween(from, to) {
  const round = 2 * (WIDE + HIGH);
  const way = (p) => (placeOnEdge(p) - placeOnEdge(from) + round) % round;
  return [
    [WIDE, 0],
    [WIDE, HIGH],
    [0, HIGH],
    [0, 0],
  ]
    .filter((corner) => way(corner) < way(to))
    .sort((p, q) => way(p) - way(q));
}

// ---- The first layout: every joint in the middle of the ones it is joined to, those on the edge of the sheet held

// (Tutte's drawing: with every pull positive no two lines can cross). Lines beside a land that comes out too big pull
// harder the next time, so the lands start with about their share.
function firstLayout({ sides, lines, joints }) {
  const at = joints.map(() => null);
  for (const [names, point] of Object.entries(EDGE)) {
    const [a, b] = names.split(" ");
    const joint = joints.findIndex(
      (lands) =>
        lands.includes(FRAME) && lands.includes(a) && lands.includes(b),
    );
    if (joint < 0) throw new Error("no line reaches the edge between " + names);
    at[joint] = point;
  }
  const held = at.map((point) => point !== null);
  const pulls = lines.map(() => 1);
  const joined = joints.map(() => []);
  lines.forEach(({ ends }, i) => {
    joined[ends[0]].push([ends[1], i]);
    joined[ends[1]].push([ends[0], i]);
  });
  for (let i = 0; i < at.length; i++) at[i] ??= [WIDE / 2, HIGH / 2];
  const areaOf = (id) => {
    const ring = sides[id].flatMap(({ line, turn }) => {
      const start = at[lines[line].ends[turn > 0 ? 0 : 1]];
      return lines[line].sides.includes(FRAME)
        ? [
            start,
            ...cornersBetween(start, at[lines[line].ends[turn > 0 ? 1 : 0]]),
          ]
        : [start];
    });
    return ring.reduce((sum, p, i) => {
      const q = ring[(i + 1) % ring.length];
      return sum + (p[0] * q[1] - q[0] * p[1]) / 2;
    }, 0);
  };
  for (let round = 0; round < 90; round++) {
    for (let sweep = 0; sweep < (round ? 120 : 3000); sweep++)
      for (let i = 0; i < at.length; i++) {
        if (held[i]) continue;
        let [x, y, all] = [0, 0, 0];
        for (const [j, line] of joined[i]) {
          x += at[j][0] * pulls[line];
          y += at[j][1] * pulls[line];
          all += pulls[line];
        }
        at[i] = [x / all, y / all];
      }
    const heavy = Object.fromEntries(
      Object.keys(sides).map((id) => [
        id,
        id === FRAME
          ? 1
          : Math.min(3, Math.max(0.4, areaOf(id) / shareOf(id))) ** 0.3,
      ]),
    );
    for (const [
      i,
      {
        sides: [one, two],
      },
    ] of lines.entries())
      pulls[i] = Math.min(
        400,
        Math.max(0.002, pulls[i] * heavy[one] * heavy[two]),
      );
  }
  return { at, held };
}

// ---- The bubbles

const BENDS = 3; // points that bend each line, between its two joints
function press({ sides, lines, joints }) {
  const { at, held } = firstLayout({ sides, lines, joints });
  const X = at.map((p) => p[0]);
  const Y = at.map((p) => p[1]);
  const fixed = held.slice();
  for (const [i, line] of lines.entries()) {
    const [u, v] = line.ends;
    line.points = [u];
    if (line.sides.includes(FRAME)) {
      for (const c of cornersBetween(at[u], at[v])) {
        line.points.push(X.length);
        X.push(c[0]);
        Y.push(c[1]);
        fixed.push(true);
      }
    } else {
      const bow = (hash("bow" + i) - 0.5) * 0.02;
      for (let k = 1; k <= BENDS; k++) {
        const t = k / (BENDS + 1);
        const lift = bow * Math.sin(Math.PI * t);
        line.points.push(X.length);
        X.push(X[u] + (X[v] - X[u]) * t - (Y[v] - Y[u]) * lift);
        Y.push(Y[u] + (Y[v] - Y[u]) * t + (X[v] - X[u]) * lift);
        fixed.push(false);
      }
    }
    line.points.push(v);
  }
  const lands = Object.keys(sides).filter((id) => id !== FRAME);
  const ring = Object.fromEntries(
    lands.map((id) => [
      id,
      sides[id].flatMap(({ line, turn }) =>
        turn > 0
          ? lines[line].points.slice(0, -1)
          : lines[line].points.slice(1).reverse(),
      ),
    ]),
  );
  const areaOf = (id) => {
    const r = ring[id];
    let sum = 0;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++)
      sum += X[r[j]] * Y[r[i]] - X[r[i]] * Y[r[j]];
    return sum / 2;
  };
  const want = Object.fromEntries(lands.map((id) => [id, shareOf(id)]));
  return { X, Y, fixed, lines, ring, lands, areaOf, want, joints, sides };
}
// `grow`: the lands go little by little from the size they have to the one they want, so that no line jumps over another.
function relax(world, rounds, { pull, grow = false }) {
  const { X, Y, fixed, lines, ring, lands, areaOf } = world;
  const n = X.length;
  const GX = new Float64Array(n);
  const GY = new Float64Array(n);
  const VX = new Float64Array(n);
  const VY = new Float64Array(n);
  const unit = Math.sqrt(LAND / shares.length);
  const first = Object.fromEntries(lands.map((id) => [id, areaOf(id)]));
  const want = { ...world.want };
  for (let round = 0; round < rounds; round++) {
    const grown = grow ? Math.min(1, (1.25 * round) / rounds) : 1;
    for (const id of lands)
      want[id] = Math.max(
        world.want[id] * 0.05,
        first[id] + (world.want[id] - first[id]) * grown,
      );
    GX.fill(0);
    GY.fill(0);
    for (const id of lands) {
      const r = ring[id];
      const area = areaOf(id);
      const push =
        ((area / want[id] - 1) * (id === SEA ? 0.5 : 1.6) * unit) / want[id];
      let length = 0;
      for (let i = 0, j = r.length - 1; i < r.length; j = i++)
        length += Math.hypot(X[r[i]] - X[r[j]], Y[r[i]] - Y[r[j]]);
      // the coast is pulled from the sea's side too, so that it does not come out as a row of bubbles
      const tight =
        (0.05 * unit * (id === SEA ? unit * 5 : length)) /
        (id === SEA ? unit * unit : want[id]);
      for (let i = 0; i < r.length; i++) {
        const [p, a, b] = [
          r[i],
          r[(i - 1 + r.length) % r.length],
          r[(i + 1) % r.length],
        ];
        GX[p] += (push * unit * (Y[b] - Y[a])) / 2;
        GY[p] += (push * unit * (X[a] - X[b])) / 2;
        for (const q of [a, b]) {
          const d = Math.hypot(X[p] - X[q], Y[p] - Y[q]) || 1e-6;
          GX[p] += (tight * (X[p] - X[q])) / d;
          GY[p] += (tight * (Y[p] - Y[q])) / d;
        }
      }
      const goal = ROUGHLY[id];
      if (goal && pull) {
        const firm = (goal[2] ?? 1) * grown;
        let [mx, my] = [0, 0];
        for (const p of r) {
          mx += X[p] / r.length;
          my += Y[p] / r.length;
        }
        for (const p of r) {
          GX[p] += ((mx - goal[0]) * pull * firm) / unit;
          GY[p] += ((my - goal[1]) * pull * firm) / unit;
        }
      }
    }
    for (const line of lines) {
      const list = line.points;
      if (line.sides.includes(FRAME)) continue;
      // the points of a line keep evenly apart, and a border of the game is never too short to see
      let length = 0;
      for (let i = 1; i < list.length; i++)
        length += Math.hypot(
          X[list[i]] - X[list[i - 1]],
          Y[list[i]] - Y[list[i - 1]],
        );
      const least =
        (line.sides.includes(SEA)
          ? 44
          : neighbours.has(pairKey(...line.sides))
            ? 30
            : 16) * grown;
      const each = Math.max(length, least) / (list.length - 1);
      for (let i = 1; i < list.length; i++) {
        const [a, b] = [list[i - 1], list[i]];
        const d = Math.hypot(X[b] - X[a], Y[b] - Y[a]) || 1e-6;
        const force = ((d - each) / each) * 0.9;
        GX[b] += (force * (X[b] - X[a])) / d;
        GY[b] += (force * (Y[b] - Y[a])) / d;
        GX[a] -= (force * (X[b] - X[a])) / d;
        GY[a] -= (force * (Y[b] - Y[a])) / d;
      }
    }
    for (let i = 0; i < n; i++) {
      if (fixed[i]) continue;
      VX[i] = 0.9 * VX[i] - 0.04 * GX[i];
      VY[i] = 0.9 * VY[i] - 0.04 * GY[i];
      const speed = Math.hypot(VX[i], VY[i]);
      const cap = 0.3;
      const k = speed > cap ? cap / speed : 1;
      X[i] = Math.min(WIDE - 4, Math.max(4, X[i] + VX[i] * k));
      Y[i] = Math.min(HIGH - 4, Math.max(4, Y[i] + VY[i] * k));
    }
  }
}
// How many times the outline of a land crosses itself.
function crossings(points) {
  let count = 0;
  const n = points.length;
  const turn = (a, b, c) =>
    (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let i = 0; i < n; i++)
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const [a, b, c, d] = [
        points[i],
        points[i + 1],
        points[j],
        points[(j + 1) % n],
      ];
      if (
        turn(a, b, c) * turn(a, b, d) < 0 &&
        turn(c, d, a) * turn(c, d, b) < 0
      )
        count++;
    }
  return count;
}

// ---- The hand: every line gets its bends

// A line broken again and again at its middle, each time pushed a little to one side: big bends first, small ones after.
function bend(points, reach, seed) {
  let line = points;
  for (let round = 0; round < 5; round++) {
    const out = [line[0]];
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]];
      const long = dist(a, b);
      if (long > 7) {
        const push = (hash(seed + round + "." + i) - 0.5) * 2 * reach * long;
        out.push([
          (a[0] + b[0]) / 2 - ((b[1] - a[1]) / long) * push,
          (a[1] + b[1]) / 2 + ((b[0] - a[0]) / long) * push,
        ]);
      }
      out.push(b);
    }
    line = out;
  }
  return line;
}
const tidy = (points) =>
  points.map(([x, y]) => [Math.round(x / UNIT), Math.round(y / UNIT)]);
const UNIT = 0.5; // what one step of the written lines is worth, in map units
function draw({ X, Y, lines, sides, lands }) {
  const plain = lines.map((line) => line.points.map((p) => [X[p], Y[p]]));
  const reachOf = ({ sides: [a, b] }) => {
    if (a === FRAME || b === FRAME) return 0;
    if (a === SEA || b === SEA) return 0.24;
    if (!isRegion(a) || !isRegion(b)) return 0.16;
    return neighbours.has(pairKey(a, b)) ? 0.13 : 0.1;
  };
  const reach = lines.map(reachOf);
  const bent = lines.map((line, i) =>
    bend(plain[i], reach[i], line.sides + "/" + i),
  );
  const ringOf = (id) =>
    sides[id].flatMap(({ line, turn }) =>
      (turn > 0 ? bent[line] : bent[line].slice().reverse()).slice(0, -1),
    );
  // a land whose outline crosses itself gets gentler bends until it does not
  for (let round = 0; round < 12; round++) {
    const wrong = lands.filter((id) => crossings(ringOf(id)));
    if (!wrong.length) break;
    if (round === 11) throw new Error("lines cross: " + wrong.join(" "));
    for (const id of wrong)
      for (const { line } of sides[id]) {
        reach[line] *= 0.7;
        bent[line] = bend(
          plain[line],
          reach[line],
          lines[line].sides + "/" + line,
        );
      }
  }
  return { bent, ringOf };
}

// ---- Places, woods and mountains

const inside = ([x, y], ring) => {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [[xi, yi], [xj, yj]] = [ring[i], ring[j]];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
      hit = !hit;
  }
  return hit;
};
// How far inside a ring a point is (less than nothing: outside).
function depth(p, ring) {
  let least = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = [ring[j], ring[i]];
    const [bx, by] = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(
      0,
      Math.min(
        1,
        ((p[0] - a[0]) * bx + (p[1] - a[1]) * by) / (bx * bx + by * by || 1),
      ),
    );
    least = Math.min(least, dist(p, [a[0] + t * bx, a[1] + t * by]));
  }
  return inside(p, ring) ? least : -least;
}
// The best place for a region's Settlement (or the middle of its name, when it has none): where the buildings, the name
// under them and an army's pin over them lie deepest inside its land.
function placeOf(id, ring) {
  const lines = nameLines(id);
  const half = (Math.max(...lines.map((line) => line.length)) * LABEL_SIZE) / 4;
  const down = (lines.length - 1) * LABEL_SIZE;
  const [top, bottom, roof] = REGIONS[id].site
    ? [6, 13 + down, -24]
    : [-down / 2 - 4, down / 2 + 4, -down / 2 - 26];
  const spots = [
    [-half, top, 0],
    [half, top, 0],
    [0, bottom, 0],
    [-half, bottom - 2, 0],
    [half, bottom - 2, 0],
    [-9, REGIONS[id].site ? -8 : top, 0],
    [9, REGIONS[id].site ? -8 : top, 0],
    [-11, roof, 7],
    [11, roof, 7],
  ];
  const [xs, ys] = [ring.map((p) => p[0]), ring.map((p) => p[1])];
  const score = (x, y) =>
    Math.min(
      ...spots.map(([dx, dy, slack]) => depth([x + dx, y + dy], ring) + slack),
      // never against the edge of the sheet
      x - half - 6,
      WIDE - 6 - x - half,
      y - (REGIONS[id].site ? 41 : 52), // the pins, drawn bigger when the map is seen whole
      HIGH - 5 - y - bottom,
    );
  let best = [-Infinity];
  for (let y = Math.min(...ys) + 4; y < Math.max(...ys); y += 4)
    for (let x = Math.min(...xs) + 4; x < Math.max(...xs); x += 4) {
      const s = score(x, y);
      if (s > best[0]) best = [s, x, y];
    }
  for (const step of [2, 1])
    for (const dx of [-step, 0, step])
      for (const dy of [-step, 0, step]) {
        const s = score(best[1] + dx, best[2] + dy);
        if (s > best[0]) best = [s, best[1] + dx, best[2] + dy];
      }
  return { at: [Math.round(best[1]), Math.round(best[2])], room: best[0] };
}
// A wood: the whole land of its region, or a patch round its middle that takes the given part of it.
function woodOf(id, part, ring) {
  if (part >= 1) return ring;
  const middle = [0, 1].map(
    (axis) => ring.reduce((sum, p) => sum + p[axis], 0) / ring.length,
  );
  return Array.from({ length: 22 }, (_, i) => {
    const turn = (i / 22) * 2 * Math.PI;
    const way = [Math.cos(turn), Math.sin(turn)];
    let far = 0;
    while (
      far < 400 &&
      depth([middle[0] + way[0] * far, middle[1] + way[1] * far], ring) > 3
    )
      far += 2;
    const reach = far * Math.sqrt(part) * (0.82 + 0.36 * hash(id + i));
    return [
      middle[0] + way[0] * Math.min(reach, far),
      middle[1] + way[1] * Math.min(reach, far),
    ];
  });
}
// The crests: one along every line that keeps two regions apart, joined into ranges, and the ones the sketch asks for.
function crestsOf({ lines, sides }, bent, ringOf) {
  const evenly = (line, step) => {
    const out = [line[0]];
    for (const p of line.slice(1)) if (dist(out.at(-1), p) >= step) out.push(p);
    return out;
  };
  const kept = new Set();
  for (const [one, two] of RANGES)
    for (const a of one)
      for (const b of two) if (a !== b) kept.add(pairKey(a, b));
  const left = lines.flatMap((line, i) =>
    line.sides.every(isRegion) && !neighbours.has(pairKey(...line.sides))
      ? [{ ends: line.ends.slice(), points: bent[i] }]
      : [],
  );
  const ranges = [];
  while (left.length) {
    let { ends, points } = left.shift();
    for (;;) {
      const next = left.findIndex((line) =>
        line.ends.some((end) => ends.includes(end)),
      );
      if (next < 0) break;
      const other = left.splice(next, 1)[0];
      if (other.ends.includes(ends[0]))
        [ends, points] = [[ends[1], ends[0]], points.slice().reverse()];
      const forward = other.ends[0] === ends[1];
      points = points.concat(
        (forward ? other.points : other.points.slice().reverse()).slice(1),
      );
      ends = [ends[0], other.ends[forward ? 1 : 0]];
    }
    ranges.push(evenly(points, 14));
  }
  for (const [id, other, deep] of CRESTS) {
    const ring = ringOf(id);
    if (!other) {
      const { at } = placeOf(id, ring);
      ranges.push([[at[0] + deep[0], at[1] + deep[1]]]);
      continue;
    }
    const side = sides[id].find(({ line }) =>
      lines[line].sides.includes(other),
    );
    const middle = [0, 1].map(
      (axis) => ring.reduce((sum, p) => sum + p[axis], 0) / ring.length,
    );
    const line = evenly(bent[side.line], 10)
      .slice(1, -1)
      .map((p) => {
        const far = dist(p, middle);
        return [
          p[0] + ((middle[0] - p[0]) / far) * deep,
          p[1] + ((middle[1] - p[1]) / far) * deep,
        ];
      });
    ranges.push(line.filter((p) => depth(p, ring) > 5));
  }
  return ranges;
}

// ---- Writing it down

const written = (points, closed) => {
  let [px, py] = [0, 0];
  const steps = [];
  for (const [x, y] of tidy(points)) {
    if (steps.length && x === px && y === py) continue;
    steps.push(steps.length ? x - px + "," + (y - py) : x + "," + y);
    [px, py] = [x, y];
  }
  return steps.join(" ") + (closed ? " z" : "");
};
export function makeMap() {
  const world = press(readSketch());
  relax(world, 6000, { pull: 0.02, grow: true });
  relax(world, 3500, { pull: 0.03 });
  const { bent, ringOf } = draw(world);
  const ids = Object.keys(REGIONS);
  const places = Object.fromEntries(
    ids.map((id) => [id, placeOf(id, ringOf(id))]),
  );
  return {
    world,
    bent,
    ringOf,
    places,
    crests: crestsOf(world, bent, ringOf),
    woods: Object.entries(WOODED).map(([id, part]) =>
      woodOf(id, part, ringOf(id)),
    ),
  };
}
function fileText({ world, bent, places, crests, woods }) {
  const list = (items) =>
    items.map((item) => "  " + JSON.stringify(item) + ",").join("\n");
  const chains = world.lines.map(
    (line, i) => line.sides.join(" ") + " " + written(bent[i], false),
  );
  chains.push("~sea ~isle " + written(ISLAND, true));
  const point = ([x, y]) => "[" + Math.round(x) + ", " + Math.round(y) + "]";
  return `// The land of the drawn map. Written by scripts/draw-map.js from the sketch in scripts/map-sketch.js (\`npm run map\`): not
// to be edited by hand. docs/mapa.md tells how it is made.
//  SHEET     the size of the sheet, in map units
//  UNIT      what one step of the written lines is worth, in map units
//  CHAINS    a line between two lands: "side side path". It runs from one meeting point of three lands to the next, or
//            round on itself when its path ends in "z". A side is a region of src/ref/map.js, ~sea, ~frame (the edge of
//            the sheet), ~isle (Tolfalas) or ~lake0, ~lake1, ~lake2 (Evendim, the Sea of Rhûn, the Sea of Núrnen). A
//            path is a point "x,y", then every point after it as its step from the one before
//  WOODLAND  the outline of each wood, a path in the same form
//  PLACES    each region's place: its Settlement, or the middle of its name when it has none
//  CRESTS    the crests of the mountains, each a line (a line of one point is a lone mountain)
export const SHEET = [${SHEET.join(", ")}];
export const UNIT = ${UNIT};
export const CHAINS = [
${list(chains)}
];
export const WOODLAND = [
${list(woods.map((ring) => written(ring, true)))}
];
export const PLACES = {
${Object.entries(places)
  .map(([id, { at }]) => "  " + id + ": " + point(at) + ",")
  .join("\n")}
};
export const CRESTS = [
${crests.map((line) => "  [" + line.map(point).join(", ") + "],").join("\n")}
];
`;
}
if (process.argv[1] && import.meta.filename === path.resolve(process.argv[1])) {
  const map = makeMap();
  writeFileSync(OUT, fileText(map));
  const tight = Object.entries(map.places).filter(([, { room }]) => room < 0);
  console.log(
    "src/ref/map-shapes.js written: " +
      map.world.lines.length +
      " lines, " +
      map.crests.length +
      " crests",
  );
  if (tight.length)
    console.log(
      "little room for: " +
        tight.map(([id, { room }]) => id + " " + room.toFixed(1)).join(", "),
    );
}
