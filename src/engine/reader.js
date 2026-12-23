// The reader of plays: what the board lets each side do next. For the Shadow and for the player, the Settlements of the
// enemy they can walk into with one army or two actions away, whom they can attack and how the dice compare, and what it
// would give them; which of the player's armies threaten the bot, and where the last moves seem to be heading. It explains
// the board to the player: the bot's decisions never look at it (they follow the diagrams), and it says nothing of the
// cards in its hand. Pure.
import { REGIONS } from "../ref/map.js";
import { FP_VP_TO_WIN, SHADOW_VP_TO_WIN } from "./constants.js";
import { battleValue, possibleBattles } from "./battle-map.js";
import { barTo } from "./legal.js";
import {
  SIDE,
  SITE_POINTS,
  STACKING_LIMIT,
  armyAt,
  armyUnits,
  controller,
  distancesFrom,
  figuresOf,
  isKeep,
  keepOf,
  neighboursOf,
  regionOf,
  sideOf,
  victoryPoints,
} from "./map.js";
import { mobile } from "./mobile.js";
import { PLAY } from "./plays.js";
import {
  aggressive,
  armiesOf,
  atWar,
  combatDice,
  nearestTargets,
  threats,
  unitNations,
} from "./sense.js";

const SETTLEMENTS = new Set(["town", "city", "stronghold"]);
const POINTS_TO_WIN = {
  [SIDE.SHADOW]: SHADOW_VP_TO_WIN,
  [SIDE.FP]: FP_VP_TO_WIN,
};
const POINTS_FIELD = { [SIDE.SHADOW]: "shadowVP", [SIDE.FP]: "fpVP" };
// The Victory Points of a side: the tracker's, which the player may have corrected, when it knows of more than the map.
const pointsOf = ({ settings, board }, map, side) =>
  Math.max(
    victoryPoints(map, side),
    settings.tracker ? (board[POINTS_FIELD[side]] ?? 0) : 0,
  );
const unitsIn = (nations) =>
  Object.values(nations).reduce((sum, counts) => sum + armyUnits(counts), 0);

// ---- What a side can take without a fight

// The units of an army that may enter a region next to where they are: {nation: counts}.
const mayGo = (state, map, { side, nations }, to) =>
  Object.fromEntries(
    Object.entries(nations).filter(
      ([nation, counts]) =>
        armyUnits(counts) > 0 &&
        !barTo(state, map, { side, nations: { [nation]: { regular: 1 } } }, to),
    ),
  );
// A Settlement in the enemy's hands with no army in it, neither in the region nor in its Stronghold.
const isOpen = (map, id, side) => {
  const { nation, site } = REGIONS[id];
  return (
    !!nation &&
    SETTLEMENTS.has(site) &&
    controller(map, id) !== side &&
    !armyAt(map, id)?.units &&
    !armyAt(map, keepOf(id))?.units
  );
};
// What taking a region does to the Victory Points: `gain` for who takes it, or `back` when it is one of their own that they
// recover, which the enemy loses; `wins` when the points it gives are enough at the end of the turn.
function worth(state, map, id, side) {
  const points = SITE_POINTS[REGIONS[id].site] ?? 0;
  if (sideOf(REGIONS[id].nation) === side)
    return { gain: 0, back: points, wins: false };
  return {
    gain: points,
    back: 0,
    wins:
      points > 0 && pointsOf(state, map, side) + points >= POINTS_TO_WIN[side],
  };
}
const roomIn = (map, id, side) =>
  STACKING_LIMIT - (figuresOf(map, id, side)?.units ?? 0);
// The open Settlements a side reaches: [{to, steps, gain, back, wins, from: [{region, units}]}], one move away or two (two
// actions with the same army); the nearest first, and of these the ones worth more.
function takesOf(state, map, side) {
  const out = new Map();
  const add = (to, steps, region, units) => {
    if (units <= 0) return;
    const known = out.get(to);
    if (known && known.steps < steps) return;
    const entry = known ?? {
      to,
      steps,
      ...worth(state, map, to, side),
      from: [],
    };
    const same = entry.from.find((each) => each.region === region);
    if (same) same.units = Math.max(same.units, units);
    else entry.from.push({ region, units });
    out.set(to, entry);
  };
  const go = (nations, to, most) =>
    Math.min(most, unitsIn(nations), roomIn(map, to, side));
  const steps = armiesOf(map, side)
    .filter(({ inside }) => !inside)
    .flatMap(({ region, army }) =>
      neighboursOf(region).map((to) => {
        const nations = mayGo(state, map, { side, nations: army.nations }, to);
        return { region, to, nations, units: go(nations, to, STACKING_LIMIT) };
      }),
    );
  for (const { region, to, units } of steps)
    if (isOpen(map, to, side)) add(to, 1, region, units);
  for (const { region, to: middle, nations, units } of steps)
    if (units > 0)
      for (const to of neighboursOf(middle))
        if (to !== region && isOpen(map, to, side)) {
          const able = mayGo(state, map, { side, nations }, to);
          add(to, 2, region, go(able, to, units));
        }
  for (const { from } of out.values()) from.sort((a, b) => b.units - a.units);
  return [...out.values()].sort(
    (a, b) =>
      a.steps - b.steps ||
      b.gain + b.back - (a.gain + a.back) ||
      b.from[0].units - a.from[0].units,
  );
}

// ---- Whom a side can attack

// [{battle, from, to, mine, theirs, gain, back, wins, strong}]: the places of both armies, the dice each rolls ({dice,
// again}), what the Settlement is worth and, for the Shadow, whether its army is aggressive (rule 15 lets no other attack).
function attacksBy(state, map, side) {
  return possibleBattles(map)
    .filter(
      ({ attacker }) =>
        armyAt(map, attacker).side === side &&
        unitNations(armyAt(map, attacker)).some(
          (nation) => atWar(state, nation) !== false,
        ),
    )
    .map((battle) => {
      const { attacker, defender } = battle;
      const region = regionOf(defender);
      const { nation, site } = REGIONS[region];
      const prize =
        nation && SETTLEMENTS.has(site) && controller(map, region) !== side;
      return {
        battle: battleValue(battle),
        from: attacker,
        to: defender,
        mine: combatDice(state, map, attacker, true),
        theirs: combatDice(state, map, defender, false),
        ...(prize
          ? worth(state, map, region, side)
          : { gain: 0, back: 0, wins: false }),
        strong:
          side === SIDE.SHADOW
            ? aggressive(state, map, attacker, defender, {
                sortie: isKeep(attacker),
              })
            : null,
      };
    })
    .sort(
      (a, b) =>
        +(b.strong === true) - +(a.strong === true) ||
        b.gain + b.back - (a.gain + a.back) ||
        b.mine.dice - b.theirs.dice - (a.mine.dice - a.theirs.dice),
    );
}

// ---- Where they are going

// The bot's armies that are strong enough to advance (mobile), each with the target its diagrams send it to.
const marchesOf = (state, map) =>
  armiesOf(map, SIDE.SHADOW)
    .filter((entry) => !entry.inside && mobile(state, map, entry) === true)
    .flatMap(({ place, region }) => {
      const [target, ...others] = nearestTargets(state, map, place);
      return target && !others.length && target.sure && target.id !== region
        ? [{ from: region, to: target.id, distance: target.distance }]
        : [];
    });
// The player's armies that have moved this turn or the last one and stand where they went: the Settlement of the Shadow they
// are nearer to now. A guess from their moves, never a fact.
const RECENT = 1; // turns back
function headingsOf(state, map) {
  const last = new Map();
  for (const play of map.plays)
    if (
      play.side === SIDE.FP &&
      play.what === PLAY.MOVE &&
      play.turn >= state.turn - RECENT &&
      !isKeep(play.to)
    ) {
      // a march of several moves is told from where it began
      const from = last.get(play.from)?.from ?? play.from;
      last.delete(play.from);
      last.set(play.to, { from: regionOf(from), to: play.to });
    }
  const goals = Object.keys(REGIONS).filter(
    (id) =>
      REGIONS[id].nation &&
      SITE_POINTS[REGIONS[id].site] &&
      controller(map, id) === SIDE.SHADOW,
  );
  return [...last.values()].flatMap(({ from, to }) => {
    const army = armyAt(map, to);
    if (from === to || army?.side !== SIDE.FP || !army.units) return [];
    const now = distancesFrom(to);
    const before = distancesFrom(from);
    const [goal] = goals
      .filter((id) => now[id] < before[id])
      .sort((a, b) => now[a] - now[b]);
    return goal
      ? [{ from, to, goal, distance: now[goal], units: army.units }]
      : [];
  });
}

// ---- The whole reading

const sideReading = (state, map, side) => ({
  points: pointsOf(state, map, side),
  toWin: POINTS_TO_WIN[side],
  takes: takesOf(state, map, side),
  attacks: attacksBy(state, map, side),
});
// {shadow, fp}: each {points, toWin, takes, attacks}; `marches` of the bot's armies, the `threats` it sees ([{army,
// stronghold}], the place of the player's army and the Stronghold in danger) and the player's `headings`.
export function readPlays(state) {
  const { map } = state;
  return {
    [SIDE.SHADOW]: sideReading(state, map, SIDE.SHADOW),
    [SIDE.FP]: sideReading(state, map, SIDE.FP),
    marches: marchesOf(state, map),
    threats: threats(state, map)
      .filter(({ army, threat }) => army && threat === true)
      .map(({ army, stronghold }) => ({ army: army.place, stronghold })),
    headings: headingsOf(state, map),
  };
}
