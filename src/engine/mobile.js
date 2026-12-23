// Whether a Shadow army is mobile (glossary: móvil) and which of its figures take the step, worked out on the board copy
// and three-valued like engine/sense.js. An army moves whole when nothing stops it. When another nation's borders, the
// stacking limit or one of the bot's rules (2, 4 and 6) does, it is split, as rule 4 says: the part worth the most that
// breaks none of them moves and the rest stays. Nothing here changes the board.
import { REGIONS } from "../ref/map.js";
import {
  SIDE,
  STACKING_LIMIT,
  armyAt,
  charactersWith,
  controller,
  copyMap,
  distance,
  distancesFrom,
  isKeep,
  keepOf,
  moveArmy,
  neighboursOf,
  victoryPoints,
  SITE_POINTS,
} from "./map.js";
import { once } from "./memo.js";
import {
  ROLE,
  aggressive,
  all3,
  any3,
  armiesOf,
  armyValue,
  atWar,
  besieging,
  figuresValue,
  garrisonCheck,
  garrisonPlace,
  isLed,
  isShadowRegion,
  isStronghold,
  nationMayEnter,
  nearestTargets,
  not3,
  same3,
  siegeOf,
  targetsOf,
  unitNations,
} from "./sense.js";

// The board after an army, or some of its figures, moves to a region with its Characters.
export function movedMap(map, from, to, part = null) {
  const copy = copyMap(map);
  moveArmy(copy, from, to, part);
  return copy;
}
const unitsOf = (nations) =>
  Object.values(nations).reduce(
    (sum, c) => sum + (c.regular ?? 0) + (c.elite ?? 0),
    0,
  );
// The enemy army that holds a region against the Shadow: the one in it, or one in its Stronghold with nobody besieging.
// An army shut in by a siege holds nothing: the besieger can be joined, and its region crossed.
export function enemyIn(map, id) {
  const here = armyAt(map, id);
  if (here?.units) return here.side === SIDE.FP ? id : null;
  const inside = armyAt(map, keepOf(id));
  return inside?.side === SIDE.FP && inside.units ? keepOf(id) : null;
}

// Rule 2: must a Shadow City or Stronghold not be left empty, because a Free Peoples army next to it could then take it
// and win with those Victory Points?
const FP_POINTS_TO_WIN = 4;
function givesTheGame(state, map, entry) {
  const id = entry.region;
  const points = SITE_POINTS[REGIONS[id].site];
  if (!points || !isShadowRegion(id)) return false;
  if (controller(map, id) !== SIDE.SHADOW) return false;
  if (!state.settings.tracker) return null;
  const now = Math.max(state.board.fpVP ?? 0, victoryPoints(map, SIDE.FP));
  if (now + points < FP_POINTS_TO_WIN) return false;
  return any3(
    neighboursOf(id)
      .filter((next) => armyAt(map, next)?.side === SIDE.FP)
      .flatMap((next) =>
        unitNations(armyAt(map, next)).map((nation) =>
          nationMayEnter(state, nation, id),
        ),
      ),
  );
}
// Rule 6: does the army leave hunters behind when it leaves the Fellowship's region? With dice in the Hunt Box and the
// Fellowship outside Mordor by its Progress.
const MORDOR_GATES = ["morannon", "minasMorgul"];
export function outsideMordor(state, map) {
  if (!state.settings.tracker || !map.fellowship) return null;
  if (state.board.fs.mordor) return false;
  return (
    state.board.fs.progress <
    Math.min(...MORDOR_GATES.map((gate) => distance(map.fellowship, gate)))
  );
}
function leavesHunters(state, map, entry) {
  if (map.fellowship !== entry.region) return false;
  const out = outsideMordor(state, map);
  if (out === false) return false;
  if (!state.settings.dice || out === null) return null;
  return state.dice.hunt > 0;
}

// Every way to split an army into the figures that move ({nation: {regular, elite, nazgul}}) and those that stay.
const KINDS = ["regular", "elite", "nazgul"]; // the Shadow has no Leader figures of its own (rulebook, Leaders)
function splits(army, barred) {
  const piles = Object.entries(army.nations).flatMap(([nation, counts]) =>
    KINDS.filter((kind) => counts[kind] > 0).map((kind) => ({
      nation,
      kind,
      n: counts[kind],
      max: barred.has(nation) && kind !== "nazgul" ? 0 : counts[kind],
    })),
  );
  const out = [];
  const walk = (i, part, left) => {
    if (i === piles.length) {
      out.push({ part, left });
      return;
    }
    const { nation, kind, n, max } = piles[i];
    for (let k = 0; k <= max; k++)
      walk(
        i + 1,
        k ? { ...part, [nation]: { ...part[nation], [kind]: k } } : part,
        k < n
          ? { ...left, [nation]: { ...left[nation], [kind]: n - k } }
          : left,
      );
  };
  walk(0, {}, {});
  return out;
}
const has = (nations, kind) =>
  Object.values(nations).some((counts) => counts[kind] > 0);

// The figures of an army that stay when a part of it goes.
export function leftOf(nations, part) {
  const out = {};
  for (const [nation, counts] of Object.entries(nations))
    for (const [kind, n] of Object.entries(counts)) {
      const stays = n - (part[nation]?.[kind] ?? 0);
      if (stays > 0) out[nation] = { ...out[nation], [kind]: stays };
    }
  return out;
}
// The rules a move into a region next to the army answers to: the borders of the nations, the stacking limit, rules 2 and
// 4, the Leader or Character a Character die asks for (`led`) and the unit that has to stay (`keepOne`). `advance`: into
// the region of a battle just won, where the enemy may have shut itself in the Stronghold, by the units that fought: the
// ones of a nation not At War stay as the rearguard. `through`: the regions a card takes it across on the way. false when no figure may go in, null when the map cannot tell, else
// {legal({part, left}), …} to try a way to split the army.
function moveRules(
  state,
  map,
  entry,
  to,
  { led, keepOne, advance, through = [] },
) {
  const enemy = enemyIn(map, to);
  if (entry.inside || (enemy && !(advance && isKeep(enemy)))) return false;
  const barred = [];
  for (const nation of unitNations(entry.army)) {
    const may = advance
      ? atWar(state, nation)
      : all3([...through, to].map((id) => nationMayEnter(state, nation, id)));
    if (may === null) return null;
    if (!may) barred.push(nation);
  }
  const room = STACKING_LIMIT - (armyAt(map, to)?.units ?? 0);
  if (room < 1 || barred.length === unitNations(entry.army).length)
    return false;
  const chars = charactersWith(map, entry.place);
  const along = chars.filter((key) => key !== "saruman");
  const behind = chars.filter((key) => key === "saruman");
  const givesGame = givesTheGame(state, map, entry);
  const risky = besieging(map, entry.place)
    ? () => false
    : garrisonCheck(state, map, entry.region, to);
  const threatens = (left) => risky({ nations: left, chars: behind });
  const leads = (part) =>
    along.length > 0 ||
    has(part, "nazgul") ||
    (!!map.chars.saruman && (part.isengard?.elite ?? 0) > 0);
  return {
    barred,
    room,
    along,
    behind,
    givesGame,
    threatens,
    legal: ({ part, left }) =>
      all3([
        unitsOf(part) > 0 && unitsOf(part) <= room,
        !barred.some((nation) => unitsOf({ [nation]: part[nation] ?? {} })),
        !led || leads(part),
        unitsOf(left) > 0 ? true : not3(any3([givesGame, keepOne])),
        not3(threatens(left)),
      ]),
  };
}
// May exactly these figures of an army move into a region next to it?
export function partMayMove(
  state,
  map,
  entry,
  to,
  part,
  { led = false, keepOne = false } = {},
) {
  const rules = moveRules(state, map, entry, to, { led, keepOne });
  return rules && rules.legal({ part, left: leftOf(entry.army.nations, part) });
}
// Why an army is split, in words.
function splitWhy(entry, { barred, room, behind, givesGame, threatens }, how) {
  const why = [];
  if (barred.length)
    why.push(
      how.advance
        ? "las unidades que no están En Guerra se quedan en la retaguardia"
        : "los demás no pueden cruzar esa frontera",
    );
  if (entry.army.units > room) why.push("no caben más de 10 unidades");
  if (givesGame) why.push("no deja vacía una plaza que te daría la victoria");
  if (how.keepOne) why.push("no deja la plaza vacía");
  if (threatens({}, behind) !== false)
    why.push("así no crea una amenaza (regla 4)");
  if (how.hunters) why.push("deja cazadores con la Comunidad (regla 6)");
  return why;
}
// The figures of an army that may move into a region next to it, breaking none of those rules, for a move that must keep
// `ok({nations, chars, region})` true (being mobile, making an army mobile…). false: none; null: the map cannot tell;
// else {part, left, whole, hunters, doubt, why}: the figures that move and stay, whether hunters stay with the
// Fellowship, what the player still has to check, and what the split answers to.
export function moveInto(
  state,
  map,
  entry,
  to,
  {
    led = false,
    keepOne = false,
    advance = false,
    through = [],
    ok = () => true,
  } = {},
) {
  const rules = moveRules(state, map, entry, to, {
    led,
    keepOne,
    advance,
    through,
  });
  if (!rules) return rules;
  const { barred, room, along, behind, legal } = rules;
  const region = entry.region;
  const army = entry.army.nations;
  const fits = ({ part }) => ok({ nations: part, chars: along, region });
  // rule 6 is not for an attack, and an advance ends one
  const wantsHunters = !advance && leavesHunters(state, map, entry);
  const all = { part: army, left: {} };
  const done = ({ part, left }, hunters) => ({
    part,
    left,
    whole: part === army,
    hunters,
    doubt:
      wantsHunters === null
        ? "sale de la región de la Comunidad y puede tener que dejar cazadores (regla 6)"
        : null,
    why:
      part === army
        ? []
        : splitWhy(entry, rules, { keepOne, advance, hunters }),
  });
  const whole = () => {
    const fine = fits(all);
    return fine ? done(all, false) : fine;
  };
  const wholeMay = !barred.length && legal(all) === true;
  // the whole army, when it may go and leaves no hunters behind
  if (wholeMay && !wantsHunters) return whole();
  const worth = (nations, chars, role) =>
    figuresValue(
      state,
      map,
      { nations, chars, region },
      { role, noSaruman: true, stronghold: isStronghold(region) },
    )?.hi ?? -1;
  const options = splits(entry.army, new Set(barred))
    .filter(({ part }) => unitsOf(part) > 0 && unitsOf(part) <= room)
    .map((choice) => ({
      ...choice,
      rank: [
        worth(choice.part, along, ROLE.ATTACK),
        worth(choice.part, along, ROLE.PLAIN),
        worth(choice.left, behind, ROLE.DEFEND),
      ],
    }))
    .sort(
      (a, b) =>
        b.rank[0] - a.rank[0] || b.rank[1] - a.rank[1] || b.rank[2] - a.rank[2],
    );
  // the parts from the most valuable down: the first legal one decides, as a weaker part does no better
  const best = (list) => {
    let unsure = false;
    for (const choice of list) {
      const allowed = legal(choice);
      if (allowed === false) continue;
      const fine = all3([allowed, fits(choice)]);
      if (fine === true) return choice;
      if (fine === false) break;
      unsure = true;
      if (allowed === true) break;
    }
    return unsure ? null : false;
  };
  if (wantsHunters) {
    const leaves = ({ left }) =>
      (!has(army, "nazgul") || has(left, "nazgul")) &&
      (!has(army, "regular") || has(left, "regular"));
    const choice = best(options.filter(leaves));
    if (choice === null) return null;
    if (choice) return done(choice, true);
    if (wholeMay) return whole();
  }
  const choice = best(options);
  return choice ? done(choice, false) : choice;
}

// The defender at a target: its army, the garrison of its Stronghold, or the empty region.
const defenderAtTarget = (map, target) =>
  target.army ?? garrisonPlace(map, target.id) ?? target.id;
// Is there a shortest route to `goal` on which the figures beat every enemy army, each on its own? With several equally
// short, one is enough, as the glossary says of an exposed target. `first`: only the routes that start through it.
function winsTheWay(map, from, goal, first, beats) {
  const toGoal = distancesFrom(goal);
  const passes = (id) => {
    const enemy = enemyIn(map, id);
    if (enemy) return beats(enemy);
    // a garrison shut in by the Shadow is on the way but stops nobody: only when it is beaten too is it all the same
    const inside = armyAt(map, keepOf(id));
    if (inside?.side !== SIDE.FP || !inside.units) return true;
    return beats(keepOf(id)) === true ? true : null;
  };
  const known = new Map();
  const walk = (here) => {
    if (here === goal) return true;
    if (!known.has(here))
      known.set(
        here,
        any3(
          neighboursOf(here)
            .filter(
              (next) =>
                toGoal[next] === toGoal[here] - 1 &&
                (here !== from || !first || next === first),
            )
            .map((next) =>
              all3([next === goal ? true : passes(next), walk(next)]),
            ),
        ),
      );
    return known.get(here);
  };
  return walk(from);
}
// The three conditions of a mobile army, for the figures that would act ({nations, chars, region}) towards its nearest
// target, stepping into `to` when they move: one of them has to hold.
function meets(state, map, entry, target, figures, to) {
  if (unitsOf(figures.nations) === STACKING_LIMIT) return true;
  const beats = (place) =>
    aggressive(state, map, figures, place, {
      noSaruman: true,
      sortie: entry.inside,
    });
  const kin = targetsOf(state, map, entry.place).filter((t) =>
    t.nations.some((nation) => target.nations.includes(nation)),
  );
  const byNation = any3(
    kin.map((t) =>
      all3([
        t.sure ? true : null,
        beats(defenderAtTarget(map, t)),
        entry.inside ? beats(entry.region) : true,
        winsTheWay(
          map,
          entry.region,
          t.id,
          t.id === target.id ? to : null,
          beats,
        ),
      ]),
    ),
  );
  const siege = siegeOf(map, target.id);
  const joins =
    to === target.id &&
    siege?.besieger === SIDE.SHADOW &&
    siege.outside !== entry.place &&
    aggressive(
      state,
      movedMap(map, entry.place, to, figures.nations),
      siege.outside,
      siege.inside,
      { noSaruman: true },
    );
  return any3([byNation, joins]);
}
// The steps that take an army one region nearer to a target, or attack what is in the way (the besieger, the garrison it
// besieges, the target or a blocking army): [{to, at, attack, value, move}], value three-valued. Only aggressive armies
// attack (rule 15); at is the place attacked, move the figures of moveInto.
export function stepsTowards(
  state,
  map,
  entry,
  target,
  { led = false, attacks = true } = {},
) {
  const figures = {
    nations: entry.army.nations,
    chars: charactersWith(map, entry.place),
    region: entry.region,
  };
  const attack = (to, at) => ({
    to,
    at,
    attack: true,
    value: all3([
      attacks,
      armyValue(state, map, entry.place, { role: ROLE.ATTACK }) !== null,
      !led || isLed(map, entry.place, false),
      aggressive(state, map, entry.place, at, { sortie: entry.inside }),
      meets(state, map, entry, target, figures, to),
    ]),
  });
  if (entry.inside) return [attack(entry.region, entry.region)];
  if (target.id === entry.region)
    return [attack(target.id, defenderAtTarget(map, target))];
  const toTarget = distancesFrom(target.id);
  return neighboursOf(entry.region)
    .filter((next) => toTarget[next] === toTarget[entry.region] - 1)
    .map((to) => {
      const enemy = enemyIn(map, to);
      if (enemy) return attack(to, enemy);
      const move = moveInto(state, map, entry, to, {
        led,
        ok: (part) => meets(state, map, entry, target, part, to),
      });
      return { to, attack: false, value: move ? true : move, move };
    });
}
// Mobile: it can move or attack towards its nearest target, with one of the three conditions.
export const mobile = (state, map, entry) =>
  once(map, "mobile", entry.place, () => isMobile(state, map, entry));
function isMobile(state, map, entry) {
  if (!entry.army?.units) return false;
  const nearest = nearestTargets(state, map, entry.place);
  if (!nearest.length) return false;
  return same3(
    nearest.map((target) =>
      any3(stepsTowards(state, map, entry, target).map((step) => step.value)),
    ),
  );
}
// An army of the board copy by its place, as armiesOf lists them.
export const entryAt = (map, place) =>
  armiesOf(map, SIDE.SHADOW).find((entry) => entry.place === place) ?? {
    place,
    region: place,
    inside: false,
    army: armyAt(map, place),
  };
