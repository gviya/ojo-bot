// An automatic Free Peoples player for the simulator (test/simulate.js): it plays the board copy through the engine's own
// functions for the player's turn, so it can only do what the app would let a person do. It is not meant to be good: it
// has to press the bot in different ways, by its style, and to play the same way whatever the bot does differently.
// What it leaves out is in docs/testing.md (Event cards, Combat cards, Elven Rings and Saruman's voice, among others).
import { OJO as engine, REGIONS, distancesFrom, movesOf } from "../load.js";

const { FP_FACE, SIDE } = engine;
const { CHARACTER, MUSTER, ARMY_MUSTER, EVENT, WEST } = FP_FACE;
const GATES = ["morannon", "minasMorgul"];
// How much each style wants each thing. `steps`: the moves of the Fellowship it tries in a turn.
export const STYLES = {
  ring: { fellowship: 9, politics: 4, muster: 5, move: 3, attack: 2, steps: 4 },
  defend: {
    fellowship: 5,
    politics: 7,
    muster: 8,
    move: 6,
    attack: 2,
    steps: 1,
  },
  attack: {
    fellowship: 3,
    politics: 8,
    muster: 6,
    move: 7,
    attack: 9,
    steps: 1,
  },
};
// The Companions still with the Ring-bearers: the level that takes damage away and those who may wake any nation. The
// levels of Boromir and Pippin are a guess: they are not in the rulebook, only on their cards.
const COMPANY = {
  gandalf: { level: 3 },
  strider: { level: 3 },
  legolas: { level: 2 },
  gimli: { level: 2 },
  boromir: { level: 2 },
  merry: { level: 1, wakesAny: true },
  pippin: { level: 1, wakesAny: true },
};
export const newPlayer = (style, rnd) => ({
  style,
  wants: STYLES[style],
  rnd,
  company: Object.keys(COMPANY),
  gandalfFell: false,
  mordorStep: 0,
  acted: false, // the Fellowship has moved or hidden this turn, for the Mordor Track
});
const pick = (me, list) => list[Math.floor(me.rnd() * list.length)];
const best = (me, options) => {
  // a little noise, so that it does not always do the same with the same board
  const scored = options.map((option) => [option.score + me.rnd(), option]);
  scored.sort((a, b) => b[0] - a[0]);
  return scored[0]?.[1] ?? null;
};
const unitsAt = (map, id, side) => engine.figuresOf(map, id, side)?.units ?? 0;
const holds = (map, id) => engine.controller(map, id) === SIDE.FP;
const points = (id) => ({ stronghold: 2, city: 1 })[REGIONS[id].site] ?? 0;
// The Shadow's units one or two regions away from a place, the nearer ones counted twice.
function pressure(map, id) {
  let sum = 0;
  const far = distancesFrom(id);
  for (const army of engine.allArmies(map))
    if (army.side === SIDE.SHADOW && army.units && !army.inside) {
      const steps = far[army.place];
      if (steps <= 1) sum += 2 * army.units;
      else if (steps === 2) sum += army.units;
    }
  return sum;
}
// How much a place of the Free Peoples needs troops.
const need = (map, id) =>
  points(id) && holds(map, id)
    ? points(id) * Math.max(0, pressure(map, id) - unitsAt(map, id, SIDE.FP))
    : 0;

// ---- The Fellowship

// A Companion falls for the damage of a tile, or the Ring-bearers take it as Corruption.
export function takeDamage(state, me, damage) {
  const { board } = state;
  if (damage <= 0) return;
  let left = damage;
  if (me.company.length && (board.corruption + damage > 8 || damage >= 3)) {
    const one = pick(me, me.company);
    me.company = me.company.filter((id) => id !== one);
    if (one === "gandalf") me.gandalfFell = true;
    board.fs.companions = me.company.length;
    board.fs.guideGollum = !me.company.length;
    left -= COMPANY[one].level;
  }
  if (left > 0) board.corruption = Math.min(12, board.corruption + left);
}
// Where it goes when it is declared or revealed: nearer to Mordor, away from the Shadow's armies.
export function whereTo(state, places) {
  const { map } = state;
  const cost = (id) =>
    3 * Math.min(...GATES.map((gate) => engine.distance(id, gate))) +
    (unitsAt(map, id, SIDE.SHADOW) ? 2 : 0) +
    (REGIONS[id].site === "stronghold" && !holds(map, id) ? 2 : 0);
  return places.toSorted((a, b) => cost(a) - cost(b))[0];
}
export function phaseTwo(state, me) {
  const { board, map } = state;
  const { fs } = board;
  if (engine.worthDeclaring(state)) {
    const places = engine.declarePlaces(state);
    const refuges = places.filter((id) => engine.isRefuge(map, id));
    const gate = places.find((id) => GATES.includes(id));
    if (gate) engine.declareFellowship(state, gate);
    else if (board.corruption >= 4 && refuges.length)
      engine.declareFellowship(state, whereTo(state, refuges));
  }
  if (engine.mayEnterMordor(state) && !fs.mordor) {
    engine.enterMordor(state);
    me.mordorStep = 0;
  }
}

// ---- What each die may do

function fellowshipOption(state, me) {
  const { fs } = state.board;
  const { inHunt } = engine.turnsNow(state);
  if (fs.revealed)
    return {
      score: me.wants.fellowship + 1,
      run: () => {
        engine.hideFellowship(state);
        me.acted = true;
      },
    };
  if (inHunt >= me.wants.steps && !(fs.mordor && inHunt < 2)) return null;
  return {
    score: me.wants.fellowship + (fs.mordor ? 4 : 0) - 1.5 * inHunt,
    run: () => {
      me.acted = true;
      engine.advanceFellowship(
        state,
        engine.huntersAt(state.map, state.map.fellowship),
      );
      return { hunt: true };
    },
  };
}
// The nations nearer to being attacked first; the attacker's own plans with Gondor and Rohan.
function politicsOption(state, me) {
  const nations = engine.nationsToAdvance(state);
  if (!nations.length) return null;
  const threatened = (nation) =>
    Object.keys(REGIONS).reduce(
      (sum, id) =>
        REGIONS[id].nation === nation ? sum + need(state.map, id) : sum,
      0,
    );
  const nation = best(
    me,
    nations.map((id) => ({ id, score: threatened(id) / 4 })),
  ).id;
  return {
    score: me.wants.politics,
    run: () => void engine.advanceByDie(state, nation),
  };
}
function musterOption(state, me) {
  const { map } = state;
  const places = engine.recruitsAt(state, map, SIDE.FP);
  if (!places.length) return null;
  const ranked = places
    .map((id) => ({ id, score: need(map, id) + points(id) + me.rnd() }))
    .sort((a, b) => b.score - a.score);
  return {
    score: me.wants.muster + Math.min(3, ranked[0].score / 4),
    run: () => {
      const [first, second] = ranked;
      const nation = REGIONS[first.id].nation;
      const reserve = map.reserve[nation];
      const room = engine.STACKING_LIMIT - unitsAt(map, first.id, SIDE.FP);
      if (reserve.elite && room > 0) {
        engine.shift(map, "reserve", first.id, nation, { elite: 1 });
        return;
      }
      for (const place of [first, second])
        if (place) {
          const of = REGIONS[place.id].nation;
          const free = engine.STACKING_LIMIT - unitsAt(map, place.id, SIDE.FP);
          const kind = ["regular", "leader"].find(
            (each) =>
              map.reserve[of]?.[each] > 0 && (each === "leader" || free > 0),
          );
          if (kind) engine.shift(map, "reserve", place.id, of, { [kind]: 1 });
        }
    },
  };
}
// What a move of a whole army is worth: an open Settlement now or next, a place that needs troops, the way to the enemy.
function moveWorth(state, me, reading, from, to) {
  const { map } = state;
  const bold = me.wants.attack / 9;
  let score = need(map, to) / 3 - need(map, from) / 2;
  if (points(from) && holds(map, from) && pressure(map, from)) score -= 2;
  for (const { to: goal, steps, gain, back, from: who } of reading.fp.takes) {
    if (!who.some(({ region }) => region === from)) continue;
    const prize = (gain * 3 + back * 2) * (0.4 + bold);
    if (steps === 1 && goal === to) score += 3 + prize;
    else if (steps === 2 && engine.adjacent(to, goal)) score += prize / 2;
  }
  return score;
}
function moveOption(state, me, face, reading) {
  const { map } = state;
  const moves = engine
    .moversOf(state, map, SIDE.FP, face)
    .flatMap((from) =>
      movesOf(state, map, from).map((to) => ({
        from,
        to,
        score: moveWorth(state, me, reading, from, to),
      })),
    )
    .filter(({ score }) => score > 0.5);
  if (!moves.length) return null;
  const move = best(me, moves);
  return {
    score: me.wants.move + Math.min(6, move.score) - 2,
    run() {
      engine.march(state, move.from, move.to);
      if (face !== ARMY_MUSTER) return;
      // an Army result moves two different armies
      const other = best(
        me,
        moves.filter(
          ({ from, to }) =>
            from !== move.from &&
            from !== move.to &&
            to !== move.to &&
            movesOf(state, map, from).includes(to),
        ),
      );
      if (other) engine.march(state, other.from, other.to);
    },
  };
}
function attackOption(state, me, face, reading) {
  const { map } = state;
  const able = engine.attackersOf(state, map, SIDE.FP, face);
  const options = reading.fp.attacks
    .filter(({ from }) => able.includes(from))
    .map((attack) => {
      const mine = engine.armyAt(map, attack.from).units;
      const theirs = engine.armyAt(map, attack.to)?.units ?? 0;
      const keep = engine.isKeep(attack.to) ? 2.5 : 1;
      return {
        attack,
        score:
          4 * (mine / Math.max(1, theirs * keep) - 1.2) +
          2 * attack.gain +
          2 * attack.back,
      };
    })
    .filter(({ score }) => score > 0);
  if (!options.length) return null;
  const { attack, score } = best(me, options);
  return {
    score: me.wants.attack + Math.min(5, score) - 3,
    run: () => ({ battle: attack.battle }),
  };
}
// Merry and Pippin wake a sleeping nation; Strider goes to be crowned. Only while nobody has better things to do.
function companionsOption(state, me) {
  const { map } = state;
  if (state.board.fs.mordor || state.turn < 2) return null;
  const crown = ["minasTirith", "dolAmroth", "pelargir"];
  const options = [];
  const reach = (id) => engine.separatePlaces(state, [id]);
  if (me.company.includes("strider")) {
    const to = reach("strider").find(
      (id) => crown.includes(id) && holds(map, id),
    );
    if (to) options.push({ who: "strider", to, score: 4 });
  }
  for (const who of ["merry", "pippin"])
    if (me.company.includes(who)) {
      const to = reach(who).find(
        (id) => holds(map, id) && engine.wokenIn(state, id) && points(id) > 0,
      );
      if (to) options.push({ who, to, score: 2 });
    }
  if (!options.length) return null;
  const { who, to, score } = best(me, options);
  return {
    score: score + me.wants.politics / 2,
    run() {
      me.company = me.company.filter((id) => id !== who);
      map.chars[who] = to;
      engine.companionLeaves(state, who);
      const nation = engine.wokenIn(state, to);
      if (nation && COMPANY[who].wakesAny) engine.companionWakes(state, nation);
    },
  };
}
// A Will of the West crowns Aragorn, or brings Gandalf the White back when a minion is in play.
function returnOption(state, me) {
  const { board, map } = state;
  if (
    map.chars.strider &&
    ["minasTirith", "dolAmroth", "pelargir"].includes(map.chars.strider) &&
    holds(map, map.chars.strider)
  )
    return {
      score: 20,
      run() {
        map.chars.aragorn = map.chars.strider;
        delete map.chars.strider;
        board.chars.aragorn = true;
      },
    };
  const shelters = ["lorien", "rivendell", "greyHavens", "woodlandRealm"];
  const shelter = shelters.find((id) => holds(map, id));
  if (
    me.gandalfFell &&
    !board.chars.gandalfWhite &&
    shelter &&
    engine.MINIONS.some((key) => engine.minionInPlay(state, key))
  )
    return {
      score: 20,
      run() {
        map.chars.gandalfWhite = shelter;
        board.chars.gandalfWhite = true;
      },
    };
  return null;
}
const MAY = {
  [CHARACTER]: ["fellowship", "move", "attack", "companions"],
  [MUSTER]: ["politics", "muster"],
  [ARMY_MUSTER]: ["politics", "muster", "move", "attack"],
  [EVENT]: [],
  [WEST]: ["return", "fellowship", "move", "attack", "politics", "muster"],
};
const OPTIONS = {
  fellowship: fellowshipOption,
  politics: politicsOption,
  muster: musterOption,
  move: (state, me, face, reading) => moveOption(state, me, face, reading),
  attack: (state, me, face, reading) => attackOption(state, me, face, reading),
  companions: companionsOption,
  return: returnOption,
};
// The best thing to do with the dice left: {face, run}, or {pass} when no die does anything useful and it may pass, else
// an unused die. run() may give {battle} to fight or {hunt} when the Hunt has rolled.
export function chooseAction(state, me) {
  const { faces } = engine.turnsNow(state);
  const reading = engine.reading(() => engine.readPlays(state));
  const options = Object.keys(faces)
    .filter((face) => faces[face] > 0)
    .flatMap((face) =>
      MAY[face]
        .map((deed) => [deed, OPTIONS[deed](state, me, face, reading)])
        .filter(([, option]) => option)
        .map(([deed, option]) => ({
          ...option,
          deed,
          face,
          // a Will of the West is kept for when nothing else does
          score: option.score - (face === WEST && deed !== "return" ? 1 : 0),
        })),
    );
  const choice = best(me, options);
  if (choice) return choice;
  if (engine.mayPass(state, SIDE.FP)) return { pass: true, deed: "pass" };
  // an Event card drawn, or a die for nothing
  const [face] = Object.keys(faces).filter((each) => faces[each] > 0);
  return { face, deed: "nothing", run: () => undefined };
}

// ---- In a battle

// Attacked in the field: into the Stronghold if there is one and the enemy is stronger; else back, when it is much stronger.
export function wayOut(state, round) {
  const { map } = state;
  const ways = engine.waysOut(map, round);
  if (!ways.length) return "";
  const { shadow, fp } = engine.battleOf(map);
  const theirs = engine.armyAt(map, shadow).units;
  const mine = engine.armyAt(map, fp).units;
  const keep = ways.find(engine.isKeep);
  if (keep) return theirs > mine ? keep : "";
  if (theirs < 2 * mine) return "";
  const room = ways.filter(
    (id) => unitsAt(map, id, SIDE.FP) + mine <= engine.STACKING_LIMIT,
  );
  return room.toSorted((a, b) => pressure(map, a) - pressure(map, b))[0] ?? "";
}
// Attacking, it goes on while it is not the weaker one.
export function goesOn(state) {
  const { map } = state;
  const battle = engine.battleOf(map);
  if (!battle) return false;
  const mine = engine.armyAt(map, battle.fp).units;
  const theirs = engine.armyAt(map, battle.shadow).units;
  return mine >= theirs * (engine.isKeep(battle.shadow) ? 2 : 1);
}
