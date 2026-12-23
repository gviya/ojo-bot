// What the rules let either side do on the board copy with one action: where an army may move, which ones can move or
// attack at all and where troops may arrive. The Map window marks these places (modals/map-forms.js) and the reader of
// plays starts from them (reader.js). Rulebook, pages 26 to 28 and 35. What the app does not know (a nation's stance
// without the tracker) forbids nothing.
import { REGIONS } from "../ref/map.js";
import { asksForLeader } from "./fp-dice.js";
import { possibleBattles } from "./battle-map.js";
import {
  SIDE,
  STACKING_LIMIT,
  armyAt,
  armyUnits,
  controller,
  figuresOf,
  isKeep,
  keepOf,
  neighboursOf,
  sideOf,
} from "./map.js";
import {
  armiesOf,
  atWar,
  isLed,
  musterPlaces,
  nationMayEnter,
  unitNations,
} from "./sense.js";

const rivalOf = (side) => (side === SIDE.FP ? SIDE.SHADOW : SIDE.FP);
const unitsOf = (nations) =>
  Object.values(nations).reduce((sum, counts) => sum + armyUnits(counts), 0);
const nationsWithUnits = (nations) =>
  Object.keys(nations).filter((nation) => armyUnits(nations[nation]) > 0);

// Whether the enemy of a side holds a region, so that entering it is an attack: its army is there, or in its Stronghold
// with nobody besieging it.
export function enemyHolds(map, id, side) {
  const foe = rivalOf(side);
  if (figuresOf(map, id, foe)?.units) return true;
  return (
    !!figuresOf(map, keepOf(id), foe)?.units && !figuresOf(map, id, side)?.units
  );
}
// Why the units of `nations` may not move into the region next to them: null when they may.
export const BAR = { ENEMY: "enemy", BORDER: "border", FULL: "full" };
export function barTo(state, map, { side, nations }, to) {
  if (enemyHolds(map, to, side)) return { why: BAR.ENEMY };
  const held = nationsWithUnits(nations).filter(
    (nation) => nationMayEnter(state, nation, to) === false,
  );
  if (held.length) return { why: BAR.BORDER, nations: held };
  const room = STACKING_LIMIT - (figuresOf(map, to, side)?.units ?? 0);
  return unitsOf(nations) > room ? { why: BAR.FULL, room } : null;
}
// The regions the whole army in a place may move to, or, when `part` is true, at least one of its units.
export function movesOf(state, map, place, part = false) {
  if (isKeep(place)) return [];
  const army = armyAt(map, place);
  if (!army?.units) return [];
  const { side, nations } = army;
  return neighboursOf(place).filter((to) =>
    part
      ? unitNations(army).some(
          (nation) =>
            !barTo(
              state,
              map,
              { side, nations: { [nation]: { regular: 1 } } },
              to,
            ),
        )
      : !barTo(state, map, { side, nations }, to),
  );
}
// The places the army in one may attack: an enemy next to it, or the other side of a siege. Only the units of a nation At
// War attack; the rest stay as the rearguard.
export const attacksOf = (state, map, place) =>
  unitNations(armyAt(map, place) ?? { nations: {} }).some(
    (nation) => atWar(state, nation) !== false,
  )
    ? possibleBattles(map)
        .filter(({ attacker }) => attacker === place)
        .map(({ defender }) => defender)
    : [];
// The places of a side's armies that can move, or attack, with a die of that result (null: any).
const ableWith = (map, side, face, moving) =>
  armiesOf(map, side).filter(
    ({ place }) => !asksForLeader(face) || isLed(map, place, moving),
  );
export const moversOf = (state, map, side, face = null) =>
  ableWith(map, side, face, true)
    .filter(({ place }) => movesOf(state, map, place, true).length > 0)
    .map(({ place }) => place);
export const attackersOf = (state, map, side, face = null) =>
  ableWith(map, side, face, false)
    .filter(({ place }) => attacksOf(state, map, place).length > 0)
    .map(({ place }) => place);

// The regions where a side may muster with a die: with figures of the nation left to arrive, and room for them, which a
// Leader or a Nazgûl does not need (rulebook page 26).
const UNITS = ["regular", "elite"];
const LEADERS = ["leader", "nazgul"];
export const recruitsAt = (state, map, side) =>
  musterPlaces(state, map, side)
    .filter(({ nation, room }) =>
      [...(room > 0 ? UNITS : []), ...LEADERS].some(
        (kind) => (map.reserve[nation]?.[kind] ?? 0) > 0,
      ),
    )
    .map(({ id }) => id);
// Why a nation may not muster in a region with a die: null when it may. A card may still allow it.
export const NO_MUSTER = {
  PLACE: "place", // not a Settlement of that nation
  PEACE: "peace",
  CAPTURED: "captured",
  BESIEGED: "besieged",
  ENEMY: "enemy",
  FULL: "full",
};
const SETTLEMENTS = new Set(["town", "city", "stronghold"]);
export function musterBar(state, map, nation, id) {
  const region = REGIONS[id];
  const side = sideOf(nation);
  if (region.nation !== nation || !SETTLEMENTS.has(region.site))
    return NO_MUSTER.PLACE;
  if (atWar(state, nation) === false) return NO_MUSTER.PEACE;
  if (figuresOf(map, keepOf(id), side)?.units) return NO_MUSTER.BESIEGED;
  if (controller(map, id) !== side) return NO_MUSTER.CAPTURED;
  if (figuresOf(map, id, rivalOf(side))?.units) return NO_MUSTER.ENEMY;
  return (figuresOf(map, id, side)?.units ?? 0) < STACKING_LIMIT
    ? null
    : NO_MUSTER.FULL;
}
