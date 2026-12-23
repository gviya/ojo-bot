// «Las Sombras se Reúnen» and «La Sombra se Extiende»: an army, or two, goes several regions to join another one that is
// not besieged, across regions free for the Shadow. Which ones, the list of the Army page for joining two armies says
// (rules 16 and 17); how each open point is read, docs/mapa.md. Pure.
import { REGIONS } from "../ref/map.js";
import { chooseMerge, mobileCount, weigh } from "./army-plan.js";
import { freeFor } from "./battle-plan.js";
import { FP_STANCE } from "./constants.js";
import { SIDE, STACKING_LIMIT, neighboursOf } from "./map.js";
import { mobile, moveInto, movedMap } from "./mobile.js";
import { all3, any3, armiesOf, mayEnter, not3 } from "./sense.js";

const GATHERINGS = {
  sa032: { armies: 1, reach: 3 },
  sa049: { armies: 2, reach: 2 },
};
export const isGatheringCard = (id) => Object.hasOwn(GATHERINGS, id);

// The ways from a region to the others within `reach`, across free regions: {region: [through]}, the shortest first.
function waysFrom(map, from, reach) {
  const out = {};
  let ways = [[from]];
  for (let step = 1; step <= reach; step++) {
    const next = [];
    for (const way of ways)
      for (const to of neighboursOf(way.at(-1))) {
        if (way.includes(to)) continue;
        (out[to] ??= []).push(way.slice(1));
        if (step < reach && freeFor(map, to, SIDE.SHADOW))
          next.push([...way, to]);
      }
    ways = next;
  }
  return out;
}
// The way an army takes when several lead there: one that the whole army may take, then the one that wakes up fewer
// nations of the player's, then the shortest.
function bestWay(state, entry, ways) {
  const wakes = (through) =>
    new Set(
      through
        .map((id) => REGIONS[id].nation)
        .filter((nation) => state.board.nations[nation] === FP_STANCE.PASSIVE),
    ).size;
  const rank = (through) => [
    +(all3(through.map((id) => mayEnter(state, entry.army, id))) !== true),
    wakes(through),
    through.length,
  ];
  return ways
    .map((through) => ({ through, rank: rank(through) }))
    .reduce((best, way) => {
      const i = way.rank.findIndex((n, at) => n !== best.rank[at]);
      return i >= 0 && way.rank[i] < best.rank[i] ? way : best;
    }).through;
}
// Every move of the card: [{entry, to, through, other, move, far}], `other` being the army it joins, `move` the figures
// (null when the map cannot tell) and `far` whether it is more than a die does, which takes an army one region.
// `moved`: where the army that has moved already is.
function movesOf(state, map, { reach }, moved = null) {
  const armies = armiesOf(map, SIDE.SHADOW).filter((entry) => !entry.inside);
  return armies
    .filter(({ region }) => region !== moved)
    .flatMap((entry) => {
      const ways = waysFrom(map, entry.region, reach);
      const near = neighboursOf(entry.region);
      return armies.flatMap((other) => {
        const to = other.region;
        if (to === entry.region || !ways[to]) return [];
        const through = bestWay(state, entry, ways[to]);
        const move = moveInto(state, map, entry, to, { through });
        return move === false
          ? []
          : [{ entry, to, through, other, move, far: !near.includes(to) }];
      });
    });
}
export const gatheringMoves = (state, map, id) =>
  movesOf(state, map, GATHERINGS[id]);

// The move the list picks. First among the ones the Army page would ask it about: two armies that fit together, one of
// them not mobile, worth joining. The card is played for what it does, though: with none of those, any of its moves.
function pickMove(state, map, moves) {
  const before = mobileCount(state, map);
  const isMobile = new Map(
    armiesOf(map, SIDE.SHADOW).map((e) => [e.place, mobile(state, map, e)]),
  );
  const all = moves.map((option) => {
    const { entry, other, to, move } = option;
    const { after, good } = weigh(state, map, {
      parts: [{ entry, move }],
      to,
      a: entry,
      b: other,
      isMobile,
      before,
    });
    return {
      ...option,
      after,
      value: move ? true : null,
      good: all3([
        entry.army.units + other.army.units <= STACKING_LIMIT,
        any3([
          not3(isMobile.get(entry.place)),
          not3(isMobile.get(other.place)),
        ]),
        good,
      ]),
    };
  });
  const worth = all.filter(({ good }) => good !== false);
  return worth.length
    ? chooseMerge(
        state,
        map,
        worth.map((o) => ({ ...o, value: all3([o.value, o.good]) })),
      )
    : chooseMerge(state, map, all);
}
// What the card does: {moves, why}, or {tie}, {unsure} or {none}. While there is a move that a die cannot do, the first
// one is of those: a card that does the same as a die is not played (rule 21).
export function gatheringPlan(state, map, id) {
  const card = GATHERINGS[id];
  const moves = movesOf(state, map, card);
  if (!moves.length)
    return {
      none: "ningún Ejército de la Sombra llega hasta otro por regiones libres",
    };
  const far = moves.filter((option) => option.far);
  const first = pickMove(state, map, far.length ? far : moves);
  if (!first.moves || card.armies < 2) return first;
  const [{ entry, to, part }] = first.moves;
  const after = movedMap(map, entry.place, to, part);
  const next = movesOf(state, after, card, to);
  if (!next.length) return first;
  const second = pickMove(state, after, next);
  return second.moves
    ? {
        ...first,
        moves: [...first.moves, ...second.moves],
        why: [...new Set([...first.why, ...second.why])],
      }
    : second;
}
