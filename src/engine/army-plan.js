// What the bot does with its armies, worked out on the board copy: every red box of the Army page, and the attack and
// move boxes of the Phase 5 and Character pages, read the way src/ref/deeds.js explains them to the player. A plan is
// {moves: [{entry, to, part, left, whole}], target, why} for one move (two when an Army die joins two armies),
// {attack: {entry, to, at}, target, why} for an attack, {tie} when a die has to choose first (rule 3), {unsure: reason}
// when the map cannot settle it and the player decides as before, or {none: reason} when the map is sure that bot
// cannot do it (rule 36). The boxes that lead here read the same options (walk/decisions), so a Yes always has a plan.
// Pure: walk/carry-out.js puts the plans on the board.
import { REGIONS } from "../ref/map.js";
import { planLine } from "./campaign.js";
import { filterList, settle } from "./choice.js";
import { FP_STANCE, SHADOW_NATION_WORDS } from "./constants.js";
import {
  SIDE,
  STACKING_LIMIT,
  armyAt,
  controller,
  distance,
  distancesFrom,
  isKeep,
  keepOf,
  neighboursOf,
  regionOf,
  sideOf,
} from "./map.js";
import {
  enemyIn,
  entryAt,
  leftOf,
  mobile,
  moveInto,
  movedMap,
  partMayMove,
  stepsTowards,
} from "./mobile.js";
import {
  ROLE,
  aggressive,
  all3,
  any3,
  armiesOf,
  armyValue,
  exposedTargets,
  garrisonPlace,
  hasArmyOf,
  isLed,
  isStronghold,
  mayEnterRoute,
  nearestTargets,
  nextTo,
  not3,
  same3,
  shortOfLeadership,
  siegeOf,
  targetDie,
  targetStance,
  targetsOf,
  threats,
  withinBorders,
} from "./sense.js";
import { trackKnown, trackSteps } from "./track.js";

const UNSURE = (why) => ({ unsure: why });
const NONE = (why) => ({ none: why });
const NAME = (id) => REGIONS[regionOf(id)].name;
const SETTLEMENTS = new Set(["town", "city", "stronghold"]);
const isFp = (nation) => !!nation && sideOf(nation) === SIDE.FP;

// What the die in use lets an army do (walk/map-plans.js fills it in). led: a Character die, only for an army with a
// Leader or a Character. moves: 2 with an Army die that has not moved yet (rule 9). attacks: false for its second move.
// moved: where the armies that have moved are, no candidates any more, also when they have joined another one; "unknown"
// when the app did not see one.
// only: whom the army has to contain, when a card moves it (ONLY).
export const ANY_DIE = {
  led: false,
  moves: 1,
  attacks: true,
  moved: [],
  only: null,
};
const ONLY = {
  witchKing: (map, { region }) => map.chars.witchKing === region,
  // on the Event cards he is a Nazgûl too (rulebook page 24)
  nazgul: (map, { region, army }) =>
    (army.nations.sauron?.nazgul ?? 0) > 0 || map.chars.witchKing === region,
};
const NO_ATTACK =
  "al dado de Ejército le queda un movimiento, y no un ataque (regla 9)";
// The Shadow armies that may act: [{entry, free}], free null when it may be the one that has moved.
export function actors(map, die) {
  const free = die.moved === "unknown" ? null : true;
  return armiesOf(map, SIDE.SHADOW)
    .filter(
      (entry) =>
        (!die.only || ONLY[die.only](map, entry)) &&
        !(free && die.moved.includes(entry.region)),
    )
    .map((entry) => ({ entry, free }));
}
// The options a plan chooses among, the ones the map cannot settle included, or why there is no plan. An option is {entry,
// to, value, …}: value true or null, unsure (why it is null) and tie, the die that has to say first which of the targets
// equally near is the nearest one of its army.
function open(options, none) {
  const list = options.filter((option) => option.value !== false);
  return list.length ? { list } : NONE(none);
}
const doubtOf = ({ entry, unsure }) =>
  UNSURE(
    unsure ??
      "no sabe si el Ejército de " + NAME(entry.region) + " puede hacerlo",
  );
// A die between groups of options (rule 3). A group with no option the map is sure of leaves it to the player.
function settleGroups(state, role, options, of) {
  const ids = [...new Set(options.map(of))];
  if (ids.length > 1)
    for (const id of ids) {
      const group = options.filter((option) => of(option) === id);
      if (!group.some((option) => option.value)) return doubtOf(group[0]);
    }
  return settle(state, role, ids);
}
// One option by a list and then a die: first its army, then where it goes (`role`). A list ranks the options whatever
// the others are, so an option the map cannot settle, or one that waits for a die, only matters when the list prefers it
// or ties it with the best.
export function choose(state, options, lines, why, role = "destino", tieOf) {
  const list = filterList(options, lines, why, tieOf);
  if (!list.kept) return list;
  let kept = list.kept;
  const doubt = kept.find((option) => option.value === null);
  if (doubt) return doubtOf(doubt);
  const waiting = kept.find((option) => option.tie);
  if (waiting) return { tie: waiting.tie };
  for (const [each, of] of [
    ["ejercito", (option) => option.entry.region],
    [role, (option) => option.to],
  ]) {
    const pick = settle(state, each, kept.map(of));
    if (pick.tie) return pick;
    if (pick.rolled) why.push("lo eligió el dado");
    kept = kept.filter((option) => of(option) === pick.id);
  }
  return { option: kept[0] };
}
const moveOf = ({ entry, to, move, through = [] }) => ({
  entry,
  to,
  through,
  part: move.part,
  left: move.left,
  whole: move.whole,
});
// A plan of one move, unless its figures depend on something the map does not know.
const movePlan = (option, why, extra = {}) =>
  option.move.doubt
    ? UNSURE(option.move.doubt)
    : {
        moves: [moveOf(option)],
        why: [...why, ...option.move.why],
        ...extra,
      };
// What an army is worth with no bonus of where it stands.
export const plain = (state, map, place) =>
  armyValue(state, map, place, { role: ROLE.PLAIN });
const attackValue = (state, map, place) =>
  armyValue(state, map, place, { role: ROLE.ATTACK }) ?? { lo: -1, hi: -1 };

// ---- Towards the nearest target (AR.mobTowards, AR.movePri, AR.moveAttack)

// Can an army take a step towards its nearest target with this die (three-valued)?
export function canStep(state, map, { entry, free }, die) {
  const nearest = nearestTargets(state, map, entry.place);
  if (!nearest.length) return false;
  return all3([
    free,
    same3(
      nearest.map((target) =>
        any3(stepsTowards(state, map, entry, target, die).map((o) => o.value)),
      ),
    ),
  ]);
}
// Its steps, an option for every way there: {entry, target, step, to, move, value, tie}.
function stepsOf(state, map, { entry, free }, die) {
  const nearest = nearestTargets(state, map, entry.place);
  const sure = nearest.every((target) => target.sure);
  const tie = targetDie(state, map, entry);
  let unsure = "no sabe si el Ejército de " + NAME(entry.region) + " es móvil";
  if (!sure)
    unsure =
      "no sabe cuál es el objetivo más cercano del Ejército de " +
      NAME(entry.region);
  if (free === null)
    unsure = "no sabe qué Ejército ha hecho el primer movimiento";
  return nearest.flatMap((target) =>
    stepsTowards(state, map, entry, target, die)
      .filter((step) => step.value !== false)
      .map((step) => ({
        entry,
        target,
        step,
        to: step.to,
        move: step.move,
        tie,
        unsure,
        value: all3([free, step.value, sure ? true : null]),
      })),
  );
}
// The Free Peoples nations a step touches: those of the army it attacks, or the one whose region it enters.
function nationsTouched(map, step) {
  if (step.attack)
    return Object.keys(armyAt(map, step.at)?.nations ?? {}).filter(isFp);
  const nation = REGIONS[step.to].nation;
  return isFp(nation) ? [nation] : [];
}
// An empty Free Peoples Settlement that a move captures.
const captures = (map, to) =>
  SETTLEMENTS.has(REGIONS[to].site) &&
  isFp(REGIONS[to].nation) &&
  controller(map, to) === SIDE.FP &&
  !armyAt(map, keepOf(to));
// «Pone En Guerra a una Nación»: an attacked nation advances one box (and wakes up); a capture advances an active nation
// one box. null while the app does not know the boxes.
function putsAtWar(state, map, step) {
  const nations =
    step.attack || captures(map, step.to) ? nationsTouched(map, step) : [];
  if (!nations.length) return false;
  if (!trackKnown(state)) return null;
  return nations.some((nation) => {
    const stance = state.board.nations[nation];
    if (stance === FP_STANCE.WAR) return false;
    if (!step.attack && stance === FP_STANCE.PASSIVE) return false;
    return trackSteps(state, nation) === 1;
  });
}
// Would the figures end where another mobile army has to pass on its way, with no room for both, and no other way as
// short? An attack stays where it is.
function obstructs(state, map, { entry, step }) {
  if (step.attack) return false;
  if (!step.move) return null;
  const after = movedMap(map, entry.place, step.to, step.move.part);
  const units = armyAt(after, step.to).units;
  return any3(
    armiesOf(map, SIDE.SHADOW)
      .filter(
        (other) =>
          other.place !== entry.place &&
          !other.inside &&
          other.region !== step.to &&
          other.army.units + units > STACKING_LIMIT,
      )
      .map((other) => {
        const moves = mobile(state, map, other);
        if (moves === false) return false;
        const blocked = nearestTargets(state, map, other.place).map(
          (target) =>
            target.id !== step.to &&
            distancesFrom(other.region)[target.id] <
              (distancesFrom(other.region, (id) => id !== step.to)[target.id] ??
                Infinity),
        );
        return all3([moves, same3(blocked)]);
      }),
  );
}
export function towardsTargetPlan(state, map, die) {
  const options = open(
    actors(map, die).flatMap((actor) => stepsOf(state, map, actor, die)),
    "ningún Ejército de la Sombra " +
      (die.led ? "con un Nazgûl o un Servidor " : "") +
      "es móvil y puede " +
      (die.attacks ? "mover o atacar" : "mover") +
      " hacia su objetivo",
  );
  if (!options.list) return options;
  const stance = (nation) => state.board.nations[nation];
  const why = [];
  const picked = choose(
    state,
    options.list,
    [
      [
        "ya está junto a su objetivo",
        ({ entry, target }) => nextTo(map, entry.place, target.id),
      ],
      [
        "su objetivo es de una Nación En Guerra",
        ({ target }) => targetStance(state, target) === FP_STANCE.WAR,
      ],
      [
        "no activa una Nación pasiva",
        ({ step }) =>
          !nationsTouched(map, step).some(
            (nation) => stance(nation) === FP_STANCE.PASSIVE,
          ),
      ],
      [
        "no pone En Guerra a una Nación",
        ({ step }) => not3(putsAtWar(state, map, step)),
      ],
      [
        "su objetivo va antes en la lista",
        ({ target }) => target.type * 10 + target.rank,
        "least",
      ],
      ...planLine(state, map, ({ target }) => target.id),
      [
        "es el Ejército de más valor",
        ({ entry }) => attackValue(state, map, entry.place),
        "most",
      ],
      [
        "no estorba a otro Ejército móvil",
        (option) => not3(obstructs(state, map, option)),
      ],
      ["termina con la Comunidad", ({ step }) => step.to === map.fellowship],
    ],
    why,
    "camino",
  );
  if (!picked.option) return picked;
  const { entry, target, step, to } = picked.option;
  return step.attack
    ? { attack: { entry, to, at: step.at }, target, why }
    : movePlan(picked.option, why, { target });
}

// ---- Answering a threat (rule 10): AR.attackT, C5/M5.atkChar, C5/M5.atkArmy, AR.moveT, C5/M5.moveChar

// The order in which the bot answers the threats of these options: the Stronghold first, then its strongest threat.
function firstThreat(state, map, options, why) {
  const strongholds = [...new Set(options.map((o) => o.threat.stronghold))];
  const mobiles = armiesOf(map, SIDE.SHADOW).filter(
    (entry) => mobile(state, map, entry) === true,
  );
  const gap = (id) =>
    options
      .filter((o) => o.threat.stronghold === id)
      .map((o) => o.threat.gap)
      .reduce((a, b) => ({
        lo: Math.max(a.lo, b.lo),
        hi: Math.max(a.hi, b.hi),
      }));
  const order = filterList(
    strongholds,
    [
      [
        "es el Baluarte que asedias",
        (id) => siegeOf(map, id)?.besieger === SIDE.FP,
      ],
      ["es el Baluarte en más peligro", gap, "most"],
      [
        "es el Baluarte más cerca de un Ejército móvil",
        (id) =>
          Math.min(99, ...mobiles.map((entry) => distance(id, entry.region))),
        "least",
      ],
    ],
    why,
  );
  if (!order.kept) return order;
  const stronghold = settleGroups(
    state,
    "baluarte",
    options.filter((o) => order.kept.includes(o.threat.stronghold)),
    (o) => o.threat.stronghold,
  );
  if (!stronghold.id) return stronghold;
  const strongest = filterList(
    options.filter((o) => o.threat.stronghold === stronghold.id),
    [["responde a tu Ejército de más valor", (o) => o.threat.value, "most"]],
    why,
  );
  if (!strongest.kept) return strongest;
  const region = (o) => o.threat.army?.region ?? o.threat.stronghold;
  const enemy = settleGroups(state, "amenaza", strongest.kept, region);
  if (!enemy.id) return enemy;
  return { options: strongest.kept.filter((o) => region(o) === enemy.id) };
}
// The attacks on an army that makes a threat: a mobile army next to it, and aggressive against it (rule 15).
export function threatAttacks(state, map, die) {
  return threats(state, map)
    .filter((threat) => threat.army)
    .flatMap((threat) =>
      actors(map, die)
        .filter(({ entry }) => nextTo(map, entry.place, threat.army.region))
        .map(({ entry, free }) => {
          const near = all3([free, threat.threat, mobile(state, map, entry)]);
          const at = threat.army.place;
          return {
            threat,
            entry,
            to: threat.army.region,
            at,
            near,
            value: all3([
              near,
              die.attacks,
              !die.led || isLed(map, entry.place, false),
              aggressive(state, map, entry.place, at, {
                sortie: entry.inside,
              }),
            ]),
          };
        }),
    );
}
export function threatAttackPlan(state, map, die) {
  if (!die.attacks) return NONE(NO_ATTACK);
  const options = open(
    threatAttacks(state, map, die),
    "ningún Ejército móvil y agresivo " +
      (die.led ? "con un Nazgûl o un Servidor " : "") +
      "está junto al Ejército que amenaza",
  );
  if (!options.list) return options;
  const why = [];
  const first = firstThreat(state, map, options.list, why);
  if (!first.options) return first;
  const picked = choose(state, first.options, [], why);
  if (!picked.option) return picked;
  const { entry, to, at, threat } = picked.option;
  return { attack: { entry, to, at }, threat, why };
}
// "A move can make a mobile army next to the threat": every move that does, by one army, or by two that meet there when
// an Army die has both moves left (rule 9): [{threat, entry, to, move, second, value}].
export function mobileMakers(state, map, die) {
  const out = [];
  const able = actors(map, die).filter(({ entry }) => !entry.inside);
  const makes = (board, entry, to) =>
    moveInto(state, board, entry, to, {
      led: die.led,
      ok: ({ nations }) => {
        const after = movedMap(board, entry.place, to, nations);
        return mobile(state, after, entryAt(after, to));
      },
    });
  for (const threat of threats(state, map)) {
    if (!threat.army) continue;
    for (const to of neighboursOf(threat.army.region)) {
      if (enemyIn(map, to)) continue;
      const near = able.filter(({ entry }) =>
        neighboursOf(entry.region).includes(to),
      );
      for (const { entry, free } of near) {
        const move = makes(map, entry, to);
        out.push({
          threat,
          entry,
          to,
          move,
          value: all3([threat.threat, free, move ? true : move]),
        });
        if (die.moves < 2 || move) continue;
        const first = moveInto(state, map, entry, to);
        if (first === false) continue;
        for (const other of near) {
          if (other.entry.place <= entry.place) continue;
          const second =
            first &&
            makes(movedMap(map, entry.place, to, first.part), other.entry, to);
          out.push({
            threat,
            entry,
            to,
            move: first,
            second: { entry: other.entry, to, move: second },
            value: all3([threat.threat, second ? true : second]),
          });
        }
      }
    }
  }
  // two armies are needed only where one is not enough
  return out.some((o) => !o.second && o.value === true)
    ? out.filter((o) => !o.second)
    : out;
}
// "A move can raise the value of the garrison of the Stronghold under threat": an army next to it that goes in. One that
// is besieged cannot be reached by an army.
export function reinforcements(state, map, die) {
  return threats(state, map).flatMap((threat) => {
    const id = threat.stronghold;
    if (siegeOf(map, id)) return [];
    const place = garrisonPlace(map, id);
    const worth = (board, at) =>
      at
        ? armyValue(state, board, at, { role: ROLE.DEFEND, stronghold: true })
        : { lo: 0, hi: 0 };
    const before = worth(map, place);
    return actors(map, die)
      .filter(({ entry }) => neighboursOf(entry.region).includes(id))
      .map(({ entry, free }) => {
        const move = moveInto(state, map, entry, id, {
          led: die.led,
          ok: ({ nations }) => {
            const after = worth(movedMap(map, entry.place, id, nations), id);
            return after.lo > before.lo;
          },
        });
        return {
          threat,
          entry,
          to: id,
          move,
          value: all3([threat.threat, free, move ? true : move]),
        };
      });
  });
}
// "The way of a mobile army to its nearest target takes it towards the threat": its next step gets nearer to the army
// that makes it. An attack on an army that blocks the way counts as a move towards the target (glossary: bloquear), but
// the box leads to «Mover»: it is only an option when no army can move.
export function stepsToThreat(state, map, die) {
  const list = threats(state, map).filter((threat) => threat.army);
  if (!list.length) return [];
  const out = actors(map, die)
    .flatMap((actor) => stepsOf(state, map, actor, die))
    .flatMap((option) =>
      list.map((threat) => {
        const reach = distancesFrom(threat.army.region);
        return {
          ...option,
          threat,
          value: all3([
            threat.threat,
            option.value,
            reach[option.to] < reach[option.entry.region],
          ]),
        };
      }),
    );
  const moves = out.filter((option) => !option.step.attack);
  return moves.some((option) => option.value === true) ? moves : out;
}
const THREAT_MOVES = {
  form: [
    mobileMakers,
    "ningún movimiento forma un Ejército móvil junto al Ejército que amenaza",
  ],
  reinforce: [
    reinforcements,
    "ningún Ejército puede entrar a reforzar el Baluarte bajo amenaza",
  ],
  towards: [
    stepsToThreat,
    "ningún Ejército móvil se acerca al Ejército que amenaza camino de su objetivo",
  ],
};
// The move that answers a threat, by the box that was answered Yes: "form", "reinforce" or "towards".
export function threatMovePlan(state, map, die, box) {
  const [optionsOf, none] = THREAT_MOVES[box];
  const options = open(optionsOf(state, map, die), none);
  if (!options.list) return options;
  const why = [];
  const first = firstThreat(state, map, options.list, why);
  if (!first.options) return first;
  const picked = choose(state, first.options, [], why);
  if (!picked.option) return picked;
  const { second, threat, step } = picked.option;
  if (step?.attack) {
    const { entry, to, target } = picked.option;
    return { attack: { entry, to, at: step.at }, target, threat, why };
  }
  const plan = movePlan(picked.option, why, { threat });
  if (!second || !plan.moves) return plan;
  return second.move.doubt
    ? UNSURE(second.move.doubt)
    : { ...plan, moves: [...plan.moves, moveOf(second)] };
}

// ---- Attacking a target (AR.mobAdjTgt, AR.notSiege, AR.atkPri, AR.attackA; CH.aggr, CH.attack)

// The targets an army stands next to and can attack: [{target, at}]. An empty one is not attacked, it is entered.
const attackable = (state, map, entry) =>
  targetsOf(state, map, entry.place)
    .filter((target) => nextTo(map, entry.place, target.id))
    .map((target) => ({
      target,
      at: target.army ?? garrisonPlace(map, target.id),
    }))
    .filter(({ at }) => at && armyAt(map, at)?.side === SIDE.FP)
    // a garrison under siege is adjacent to its besieger only (rule 5)
    .filter(({ at }) => !isKeep(at) || regionOf(at) === entry.region);
// The attacks of a mobile army on a target next to it that is not under siege.
function targetAttacks(state, map, die) {
  return actors(map, die).flatMap(({ entry, free }) =>
    attackable(state, map, entry)
      .filter(({ target }) => !siegeOf(map, target.id))
      .map(({ target, at }) => ({
        entry,
        target,
        to: target.id,
        at,
        value: all3([
          free,
          die.attacks,
          target.sure ? true : null,
          mobile(state, map, entry),
          !die.led || isLed(map, entry.place, false),
          aggressive(state, map, entry.place, at),
        ]),
      })),
  );
}
// The list for attacks (AR.atkPri) over these options.
function pickAttack(state, map, list) {
  const why = [];
  const step = ({ to, at }) => ({ attack: true, to, at });
  const picked = choose(
    state,
    list,
    [
      [
        "su objetivo es de una Nación En Guerra",
        ({ target }) => targetStance(state, target) === FP_STANCE.WAR,
      ],
      [
        "no pone En Guerra a la Nación",
        (option) => not3(putsAtWar(state, map, step(option))),
      ],
      [
        "su objetivo es de una Nación activa",
        ({ target }) => targetStance(state, target) === FP_STANCE.ACTIVE,
      ],
      ...planLine(state, map, ({ target }) => target.id),
      [
        "es el Ejército de más valor",
        ({ entry }) => attackValue(state, map, entry.place),
        "most",
      ],
    ],
    why,
    "blanco",
  );
  if (!picked.option) return picked;
  const { entry, to, at, target } = picked.option;
  return { attack: { entry, to, at }, target, why };
}
export function targetAttackPlan(state, map, die) {
  if (!die.attacks) return NONE(NO_ATTACK);
  const options = open(
    targetAttacks(state, map, die),
    "ningún Ejército móvil y agresivo está junto a un objetivo sin asediar",
  );
  return options.list ? pickAttack(state, map, options.list) : options;
}
// A card that makes one of these besieging armies assault its Stronghold (engine/card-plan.js): only an aggressive one
// attacks (rule 15), and with several the list for attacks says which (rule 16).
export function siegeAttackPlan(state, map, besiegers) {
  const options = open(
    besiegers.flatMap((entry) =>
      attackable(state, map, entry)
        .filter(({ target }) => target.id === entry.region)
        .map(({ target, at }) => ({
          entry,
          target,
          to: target.id,
          at,
          value: aggressive(state, map, entry.place, at),
        })),
    ),
    "el Ejército que tendría que atacar es pasivo (regla 15)",
  );
  return options.list ? pickAttack(state, map, options.list) : options;
}
// "An aggressive army against an adjacent target, with the Witch-king or all the Leadership it can use".
export function characterAttacks(state, map, die) {
  return actors(map, die).flatMap(({ entry, free }) => {
    const led =
      map.chars.witchKing === entry.region
        ? true
        : not3(shortOfLeadership(map, entry.place));
    return attackable(state, map, entry).map(({ target, at }) => ({
      entry,
      target,
      to: target.id,
      at,
      value: all3([
        free,
        target.sure ? true : null,
        led,
        aggressive(state, map, entry.place, at, { sortie: entry.inside }),
      ]),
    }));
  });
}
export function characterAttackPlan(state, map, die) {
  const options = open(
    characterAttacks(state, map, die),
    "ningún Ejército agresivo con el Rey Brujo o todo su Liderazgo está junto a un objetivo",
  );
  if (!options.list) return options;
  const why = [];
  const picked = choose(state, options.list, [], why, "blanco");
  if (!picked.option) return picked;
  const { entry, to, at, target } = picked.option;
  return { attack: { entry, to, at }, target, why };
}

// ---- An empty place of the player's (AR.moveExposed; AR.emptySet, AR.incDist, AR.move1, AR.moveSet)

// One unit of an army, as the part that moves: a Regular when it has one (it weakens the army least), with a Nazgûl when
// a Character die needs a Leader in what moves.
function oneUnit(state, map, entry, to, die) {
  const nations = entry.army.nations;
  let unsure = false;
  for (const kind of ["regular", "elite"])
    for (const nation of Object.keys(nations)) {
      if (!nations[nation][kind]) continue;
      const part = { [nation]: { [kind]: 1 } };
      if (die.led && nations.sauron?.nazgul)
        part.sauron = { ...part.sauron, nazgul: 1 };
      const may = partMayMove(state, map, entry, to, part, { led: die.led });
      if (may === null) unsure = true;
      if (may)
        return { part, left: leftOf(nations, part), whole: false, why: [] };
    }
  return unsure ? null : false;
}
// The nearest army to each exposed target and its first steps there (rule 11): [{target, entry, to, move, value}].
export function exposedMoves(state, map, die) {
  const out = [];
  const able = actors(map, die).filter(({ entry }) => !entry.inside);
  for (const { target, exposed } of exposedTargets(state, map)) {
    if (exposed === false) continue;
    const reach = able
      .filter(({ entry }) => mayEnterRoute(state, entry, target.id) !== false)
      .map((actor) => ({
        ...actor,
        d: distancesFrom(actor.entry.region, withinBorders(state, actor.entry))[
          target.id
        ],
      }))
      .filter(({ d }) => d !== undefined);
    const nearest = Math.min(...reach.map(({ d }) => d));
    for (const { entry, free } of reach.filter(({ d }) => d === nearest)) {
      const within = withinBorders(state, entry);
      const clear = distancesFrom(
        target.id,
        (id) => within(id) && !hasArmyOf(map, id, SIDE.FP),
      );
      for (const to of neighboursOf(entry.region)) {
        if (clear[to] !== nearest - 1 || hasArmyOf(map, to, SIDE.FP)) continue;
        if (to !== target.id && !within(to)) continue;
        const move = oneUnit(state, map, entry, to, die);
        out.push({
          target,
          entry,
          to,
          move,
          value: all3([exposed, free, move ? true : move]),
        });
      }
    }
  }
  return out;
}
export function exposedPlan(state, map, die) {
  const options = open(
    exposedMoves(state, map, die),
    "el Ejército más cercano no puede dar un paso hacia ningún objetivo expuesto",
  );
  if (!options.list) return options;
  const why = [];
  const target = settleGroups(
    state,
    "expuesto",
    options.list,
    (o) => o.target.id,
  );
  if (!target.id) return target;
  const picked = choose(
    state,
    options.list.filter((o) => o.target.id === target.id),
    [],
    why,
    "camino",
  );
  if (!picked.option) return picked;
  return movePlan(picked.option, why, { target: picked.option.target });
}
// A Free Peoples Settlement of a nation At War, with no enemy units and no Shadow Control marker, that an army next to it
// may enter: [{entry, to, move, one, value}], with the whole army's move and one unit's.
export function settlementMoves(state, map, die) {
  const out = [];
  for (const { entry, free } of actors(map, die)) {
    if (entry.inside) continue;
    for (const to of neighboursOf(entry.region)) {
      const { site, nation } = REGIONS[to];
      if (!SETTLEMENTS.has(site) || !isFp(nation)) continue;
      if (state.board.nations[nation] !== FP_STANCE.WAR) continue;
      if (controller(map, to) !== SIDE.FP) continue;
      if (hasArmyOf(map, to, SIDE.FP)) continue;
      const move = moveInto(state, map, entry, to, { led: die.led });
      const one = oneUnit(state, map, entry, to, die);
      out.push({
        entry,
        to,
        move,
        one,
        value: all3([free, any3([move ? true : move, one ? true : one])]),
      });
    }
  }
  return out;
}
// The army and the Settlement: with several, a die (the box gives no order). Then whether going there takes it away from
// its nearest target (AR.incDist), which decides between the whole army and one unit.
export function settlementPick(state, map, die) {
  const options = open(
    settlementMoves(state, map, die),
    "ningún Ejército puede entrar en un Asentamiento tuyo vacío de una Nación En Guerra",
  );
  if (!options.list) return options;
  const why = [];
  const picked = choose(state, options.list, [], why);
  if (!picked.option) return picked;
  const { entry, to } = picked.option;
  const nearest = nearestTargets(state, map, entry.place);
  const farther = same3(
    nearest.map((target) => {
      const reach = distancesFrom(target.id);
      return target.sure ? reach[to] > reach[entry.region] : null;
    }),
  );
  const tie = targetDie(state, map, entry);
  if (farther === null && tie) return { tie };
  return {
    option: picked.option,
    farther: nearest.length ? farther : false,
    why,
  };
}
export function settlementPlan(state, map, die, whole) {
  const picked = settlementPick(state, map, die);
  if (!picked.option) return picked;
  const { option, why } = picked;
  const move = whole ? option.move : option.one;
  return move
    ? movePlan({ ...option, move }, why)
    : UNSURE("no sabe qué parte del Ejército puede entrar");
}

// ---- Into the Fellowship's region (AR.intoFs, AR.moveFs)

// The armies next to the Fellowship's region that may go in without getting further from their nearest target.
export function fellowshipMoves(state, map, die) {
  const to = map.fellowship;
  if (!to || state.board.fs?.mordor) return [];
  return actors(map, die)
    .filter(
      ({ entry }) => !entry.inside && neighboursOf(entry.region).includes(to),
    )
    .map(({ entry, free }) => {
      const move = moveInto(state, map, entry, to, { led: die.led });
      const closer = same3(
        nearestTargets(state, map, entry.place).map((target) => {
          const reach = distancesFrom(target.id);
          return target.sure ? reach[to] <= reach[entry.region] : null;
        }),
      );
      return {
        entry,
        to,
        move,
        value: all3([free, move ? true : move, closer]),
      };
    });
}
export function fellowshipPlan(state, map, die) {
  if (!map.fellowship) return UNSURE("el mapa no sabe dónde está la Comunidad");
  const options = open(
    fellowshipMoves(state, map, die),
    "ningún Ejército puede entrar en la región de la Comunidad sin alejarse de su objetivo",
  );
  if (!options.list) return options;
  const why = [];
  const picked = choose(state, options.list, [], why);
  return picked.option ? movePlan(picked.option, why) : picked;
}

// ---- Two armies that join (AR.merge, AR.mergeGood, AR.mergePri, AR.moveM)

// How many Shadow armies are mobile, as a range: the unknown ones may be either.
export function mobileCount(state, map) {
  const values = armiesOf(map, SIDE.SHADOW).map((e) => mobile(state, map, e));
  return {
    lo: values.filter((value) => value === true).length,
    hi: values.filter((value) => value !== false).length,
  };
}
export const above = (a, b) =>
  a.lo > b.hi ? true : a.hi <= b.lo ? false : null;
// What joining two armies in a region changes: {after, more, good}. `more`: there are more mobile armies than `before`;
// `good`: that, or an army worth more than either with no mobile army further from its target.
export function weigh(state, map, { parts, to, a, b, isMobile, before }) {
  let after = map;
  for (const { entry, move } of parts)
    after = movedMap(after, entry.place, to, move?.part);
  const away = parts.map(({ entry }) => {
    if (isMobile.get(entry.place) === false) return false;
    return all3([
      isMobile.get(entry.place),
      same3(
        nearestTargets(state, map, entry.place).map((target) => {
          const reach = distancesFrom(target.id);
          return target.sure ? reach[to] > reach[entry.region] : null;
        }),
      ),
    ]);
  });
  const merged = plain(state, after, to);
  const worth = all3([
    above(merged, plain(state, map, a.place)),
    above(merged, plain(state, map, b.place)),
  ]);
  const more = above(mobileCount(state, after), before);
  return { after, more, good: any3([more, all3([worth, not3(any3(away))])]) };
}
// Every way two Shadow armies can join within the stacking limit, at least one not being mobile: one moves to the other
// or, with the two moves of an Army die, both to the region between them. `value`: whether they can; `good`: whether it is
// worth it (weigh).
// Nobody defends here, so the values carry no bonus of the region (glossary: valor).
export function mergers(state, map, die) {
  const armies = armiesOf(map, SIDE.SHADOW).filter((entry) => !entry.inside);
  const free = new Map(actors(map, die).map((a) => [a.entry.place, a.free]));
  const isMobile = new Map(armies.map((e) => [e.place, mobile(state, map, e)]));
  const before = mobileCount(state, map);
  const out = [];
  const consider = (moves, a, b) => {
    const parts = moves.map(({ entry, to }) => ({
      entry,
      to,
      move: moveInto(state, map, entry, to, { led: die.led }),
    }));
    const can = all3([
      ...parts.map(({ move }) => (move ? true : move)),
      ...moves.map(({ entry }) => free.get(entry.place) ?? false),
      any3([not3(isMobile.get(a.place)), not3(isMobile.get(b.place))]),
    ]);
    if (can === false) return;
    const to = moves[0].to;
    out.push({
      ...parts[0],
      second: parts[1] ?? null,
      value: can,
      ...weigh(state, map, { parts, to, a, b, isMobile, before }),
    });
  };
  for (let i = 0; i < armies.length; i++)
    for (let j = i + 1; j < armies.length; j++) {
      const a = armies[i];
      const b = armies[j];
      if (a.army.units + b.army.units > STACKING_LIMIT) continue;
      const near = neighboursOf(a.region);
      if (near.includes(b.region)) {
        consider([{ entry: a, to: b.region }], a, b);
        consider([{ entry: b, to: a.region }], a, b);
      } else if (die.moves > 1)
        for (const to of near.filter((id) =>
          neighboursOf(b.region).includes(id),
        ))
          consider(
            [
              { entry: a, to },
              { entry: b, to },
            ],
            a,
            b,
          );
    }
  return out;
}
export function mergePlan(state, map, die) {
  const list = mergers(state, map, die).map((o) => ({
    ...o,
    value: all3([o.value, o.good]),
  }));
  const options = open(
    list,
    "ninguna unión de dos Ejércitos de la Sombra le conviene",
  );
  return options.list ? chooseMerge(state, map, options.list) : options;
}
// The plan of the way to join that «Prioridad» picks (AR.mergePri), also for the cards that join armies
// (engine/gathering.js).
export function chooseMerge(state, map, list) {
  const movers = (o) => [o, ...(o.second ? [o.second] : [])];
  const targetOf = (entry) => {
    const nearest = nearestTargets(state, map, entry.place);
    return nearest.length === 1 && nearest[0].sure ? nearest[0] : null;
  };
  const tieOf = (o) =>
    movers(o)
      .map(({ entry }) => targetDie(state, map, entry))
      .find(Boolean) ?? null;
  const why = [];
  const picked = choose(
    state,
    list,
    [
      [
        // every army that moves ends nearer to its target
        "se acerca a su objetivo",
        (o) =>
          all3(
            movers(o).map(({ entry, to }) => {
              const target = targetOf(entry);
              if (!target) return null;
              return distance(to, target.id) < target.distance;
            }),
          ),
      ],
      ...planLine(state, map, ({ to }) => to),
      [
        "forma el Ejército de más valor",
        (o) => plain(state, o.after, o.to),
        "most",
      ],
      [
        "se mueve el Ejército más lejano a su objetivo",
        (o) => {
          const reach = movers(o).map(
            ({ entry }) => targetOf(entry)?.distance ?? null,
          );
          return reach.includes(null) ? null : Math.max(...reach);
        },
        "most",
      ],
      [
        "sobran menos unidades",
        (o) =>
          !movers(o).every(({ move }) => move)
            ? null
            : movers(o).reduce(
                (sum, { move }) =>
                  sum +
                  Object.values(move.left).reduce(
                    (n, c) => n + (c.regular ?? 0) + (c.elite ?? 0),
                    0,
                  ),
                0,
              ),
        "least",
      ],
      ["se juntan en un Baluarte", (o) => isStronghold(o.to)],
    ],
    why,
    "destino",
    tieOf,
  );
  if (!picked.option) return picked;
  const { second } = picked.option;
  const plan = movePlan(picked.option, why, { merge: true });
  if (!second || !plan.moves) return plan;
  return second.move.doubt
    ? UNSURE(second.move.doubt)
    : { ...plan, moves: [...plan.moves, moveOf(second)] };
}

// ---- The last resort (AR.anyArmy, AR.nonMobPri, AR.moveN)

// Every move of an army that ends no siege, empties no Stronghold nor captured Settlement and takes it no further from
// its nearest target.
export function otherMoves(state, map, die) {
  const out = [];
  for (const { entry, free } of actors(map, die)) {
    if (entry.inside || siegeOf(map, entry.region)) continue;
    const { site, nation } = REGIONS[entry.region];
    const keepOne =
      site === "stronghold" || (SETTLEMENTS.has(site) && isFp(nation));
    const nearest = nearestTargets(state, map, entry.place);
    for (const to of neighboursOf(entry.region)) {
      const near = same3(
        nearest.map((target) => {
          const reach = distancesFrom(target.id);
          return target.sure ? reach[to] <= reach[entry.region] : null;
        }),
      );
      if (near === false || enemyIn(map, to)) continue;
      const move = moveInto(state, map, entry, to, { led: die.led, keepOne });
      if (move === false) continue;
      out.push({
        entry,
        to,
        move,
        nearest,
        value: all3([free, near, move ? true : move]),
      });
    }
  }
  return out;
}
export function otherMovePlan(state, map, die) {
  const list = otherMoves(state, map, die);
  const tie = list
    .map(({ entry }) => targetDie(state, map, entry))
    .find(Boolean);
  if (tie) return { tie };
  const options = open(
    list,
    "ningún Ejército puede mover sin levantar un asedio, vaciar una plaza o alejarse de su objetivo",
  );
  if (!options.list) return options;
  const others = (entry) =>
    armiesOf(map, SIDE.SHADOW).filter((other) => other.place !== entry.place);
  const why = [];
  const picked = choose(
    state,
    options.list,
    [
      [
        "no pone En Guerra a una Nación",
        ({ to }) => not3(putsAtWar(state, map, { attack: false, to })),
      ],
      ...planLine(state, map, ({ to }) => to),
      [
        "forma el Ejército de más valor",
        ({ entry, to, move }) =>
          move && plain(state, movedMap(map, entry.place, to, move.part), to),
        "most",
      ],
      [
        "junto a su objetivo hay otro Ejército sin fuerza para tomarlo",
        ({ entry, nearest }) => {
          const target = nearest[0];
          if (!target) return false;
          const at = target.army ?? garrisonPlace(map, target.id) ?? target.id;
          return any3(
            others(entry)
              .filter((other) => nextTo(map, other.place, target.id))
              .map((other) =>
                not3(
                  aggressive(state, map, other.place, at, {
                    sortie: other.inside,
                  }),
                ),
              ),
          );
        },
      ],
      [
        "termina junto a otro Ejército de la Sombra",
        ({ entry, to }) =>
          others(entry).some(
            (other) => !other.inside && neighboursOf(to).includes(other.region),
          ),
      ],
      [
        "se acerca a su objetivo",
        ({ to, nearest }) =>
          !!nearest[0] && distance(to, nearest[0].id) < nearest[0].distance,
      ],
      [
        "es el Ejército de más valor",
        ({ entry }) => plain(state, map, entry.place),
        "most",
      ],
    ],
    why,
  );
  return picked.option ? movePlan(picked.option, why) : picked;
}

// ---- In words

const KIND_WORDS = {
  regular: ["Regular", "Regulares"],
  elite: ["Élite", "Élites"],
  nazgul: ["Nazgûl", "Nazgûl"],
};
// "3 Regulares y 1 Élite de Sauron, 2 Regulares de Isengard".
export function figuresWords(nations) {
  const all = Object.entries(nations).map(([nation, counts]) => {
    const parts = Object.keys(KIND_WORDS)
      .filter((kind) => counts[kind] > 0)
      .map(
        (kind) =>
          counts[kind] + " " + KIND_WORDS[kind][counts[kind] === 1 ? 0 : 1],
      );
    const words =
      parts.length > 1
        ? parts.slice(0, -1).join(", ") + " y " + parts[parts.length - 1]
        : (parts[0] ?? "");
    return words && words + " de " + SHADOW_NATION_WORDS[nation];
  });
  return all.filter(Boolean).join("; ");
}
const moveWords = ({ entry, to, part, whole, through }) =>
  "mueve " +
  (whole
    ? "el Ejército entero de " + NAME(entry.region)
    : figuresWords(part) + ", desde " + NAME(entry.region) + ",") +
  " a " +
  NAME(to) +
  (through?.length ? ", pasando por " + through.map(NAME).join(" y ") : "");
export function armyPlanWords(plan) {
  if (plan.attack) {
    const { entry, to } = plan.attack;
    if (entry.inside)
      return (
        "sale de " + NAME(entry.region) + " y ataca al Ejército que lo asedia"
      );
    return (
      "ataca " +
      NAME(to) +
      (to === entry.region ? " (el Baluarte que asedia)" : "") +
      " con el Ejército de " +
      NAME(entry.region)
    );
  }
  const last = plan.moves[plan.moves.length - 1];
  return (
    plan.moves.map(moveWords).join(" y ") +
    (plan.target && plan.target.id !== last.to
      ? ", hacia " + NAME(plan.target.id)
      : "")
  );
}
// What a plan is worth telling besides: the figures that stay behind.
export const stayWords = (plan) =>
  (plan.moves ?? [])
    .filter(({ left }) => Object.keys(left).length)
    .map(({ entry, left }) => figuresWords(left) + " en " + NAME(entry.region))
    .join(" y ");
