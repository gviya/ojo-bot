// A battle on the board copy, round by round: where the player's army may go instead of fighting on, what each side
// rolls, which figures it loses, and the bot's own moves of the Battle page (shut in, retreat, swap an Elite to go on
// with an assault, advance), read the way src/ref/deeds.js explains them to the player. Plans are like those of
// army-plan.js: {moves, why}, {tie}, {unsure} or {none}. Rulebook: chapter VI. Pure: engine/consequences.js and
// walk/carry-out.js change the board.
import { REGIONS } from "../ref/map.js";
import {
  above,
  choose,
  figuresWords,
  mobileCount,
  plain,
} from "./army-plan.js";
import {
  battleOf,
  foughtBattle,
  nextRound,
  roundByCard,
} from "./battle-map.js";
import { settle } from "./choice.js";
import { SHADOW_NATION_WORDS } from "./constants.js";
import {
  SIDE,
  STACKING_LIMIT,
  armyAt,
  controller,
  copyMap,
  distance,
  isKeep,
  keepOf,
  neighboursOf,
  regionOf,
  removeLosses,
} from "./map.js";
import { entryAt, moveInto, movedMap } from "./mobile.js";
import {
  ROLE,
  aggressive,
  any3,
  armiesOf,
  armyValue,
  atWar,
  combatDice,
  exposedTargets,
  holdsFirm,
  isStronghold,
  nearestTargets,
  newThreat,
  not3,
  same3,
  siegeOf,
  targetDie,
  threats,
} from "./sense.js";

const UNSURE = (why) => ({ unsure: why });
const NONE = (why) => ({ none: why });
const NAME = (id) => REGIONS[regionOf(id)].name;
const SETTLEMENTS = new Set(["town", "city", "stronghold"]);
export const BESIEGED_LIMIT = 5; // units a besieged Stronghold holds, with any number of Leaders

// ---- Leaving the battle

// A region is free for a side with no enemy army in it and no Settlement the enemy holds, unless that side besieges its
// Stronghold (rulebook page 10).
export function freeFor(map, id, side) {
  const here = armyAt(map, id);
  if (here?.units && here.side !== side) return false;
  const siege = siegeOf(map, id);
  if (siege) return siege.besieger === side;
  return !SETTLEMENTS.has(REGIONS[id].site) || controller(map, id) === side;
}
// The places the player's army may go to at the start of a round in which the bot attacks it in the field: into its
// Stronghold in any round, or to a free region next to it from the second one on (rulebook pages 30 and 31).
export function waysOut(map, round) {
  const battle = battleOf(map);
  if (!battle?.shadowAttacks || isKeep(battle.fp)) return [];
  const region = battle.fp;
  const shuts =
    isStronghold(region) &&
    controller(map, region) === SIDE.FP &&
    !isKeep(battle.shadow);
  return [
    ...(shuts ? [keepOf(region)] : []),
    ...(round > 1
      ? neighboursOf(region).filter((id) => freeFor(map, id, SIDE.FP))
      : []),
  ];
}
const unitsIn = (counts) => (counts?.regular ?? 0) + (counts?.elite ?? 0);
// Every way to choose `n` units of an army: [{nation: {regular, elite}}].
function waysToTake(army, n) {
  const piles = Object.entries(army.nations).flatMap(([nation, counts]) =>
    ["regular", "elite"]
      .filter((kind) => counts[kind] > 0)
      .map((kind) => ({ nation, kind, most: counts[kind] })),
  );
  const out = [];
  const walk = (i, left, taken) => {
    if (!left || i === piles.length) {
      if (!left) out.push(taken);
      return;
    }
    const { nation, kind, most } = piles[i];
    for (let k = 0; k <= Math.min(most, left); k++)
      walk(
        i + 1,
        left - k,
        k ? { ...taken, [nation]: { ...taken[nation], [kind]: k } } : taken,
      );
  };
  walk(0, n, {});
  return out;
}
const afterLosses = (map, place, losses) => {
  const copy = copyMap(map);
  removeLosses(copy, place, losses);
  return copy;
};
const NOTHING = { lo: 0, hi: 0 };
// The ones that keep the most value and, after that, a unit of each nation if they can.
function keepMost(ways, army, worth) {
  const top = Math.max(...ways.map((way) => worth(way).hi));
  const kept = ways.filter((way) => worth(way).hi === top);
  const all = kept.filter((way) =>
    Object.entries(army.nations).every(
      ([nation, counts]) =>
        !unitsIn(counts) || unitsIn(counts) > unitsIn(way[nation]),
    ),
  );
  return all.length ? all : kept;
}
// The units over five that a Stronghold cannot hold when its siege begins (rulebook page 31): every way to choose them,
// the ones that keep the best garrison first.
export function leftOutside(state, map, place) {
  const army = armyAt(map, place);
  const over = (army?.units ?? 0) - BESIEGED_LIMIT;
  if (over <= 0) return { best: [], ways: [] };
  const ways = waysToTake(army, over);
  const values = new Map(
    ways.map((way) => [
      way,
      armyValue(state, afterLosses(map, place, way), place, {
        role: ROLE.DEFEND,
        stronghold: true,
      }),
    ]),
  );
  const best = keepMost(ways, army, (way) => values.get(way));
  return {
    best,
    ways: [...best, ...ways.filter((way) => !best.includes(way))],
  };
}

// The figures of the attacker that take no part: the units and Leaders of a nation not At War stay behind as its rearguard,
// while the defender fights with everything (rulebook page 28). {nation: counts}, or null when the map cannot tell.
export function rearGuard(state, map) {
  const battle = foughtBattle(map);
  if (!battle) return null;
  const { shadow, fp, shadowAttacks } = battle;
  const behind = {};
  for (const [nation, counts] of Object.entries(
    armyAt(map, shadowAttacks ? shadow : fp)?.nations ?? {},
  )) {
    const { regular = 0, elite = 0, leader = 0 } = counts;
    if (!(regular + elite + leader)) continue;
    const war = atWar(state, nation);
    if (war === null) return null;
    if (!war) behind[nation] = { regular, elite, leader };
  }
  return behind;
}

// ---- What each side rolls

const WALLS = new Set(["city", "fortification"]);
// {shadow, fp}, each {dice, again: {lo, hi}, hits}: its dice, the misses its Leaders roll again and the result that hits.
// The attacker needs a 6 against a besieged Stronghold, and in the first round against a City or a Fortification.
export function battleDice(state, map, round) {
  const battle = battleOf(map);
  if (!battle) return null;
  const { shadow, fp, shadowAttacks } = battle;
  const defender = shadowAttacks ? fp : shadow;
  const walls =
    isKeep(defender) || (round === 1 && WALLS.has(REGIONS[defender].site));
  const side = (place, attacks) => ({
    ...combatDice(state, map, place, attacks),
    hits: attacks && walls ? 6 : 5,
  });
  return { shadow: side(shadow, shadowAttacks), fp: side(fp, !shadowAttacks) };
}

// ---- Casualties (BA.casualties, BA.removeCas)

// Every way an army can take its hits, with the army each one leaves: [{losses, after, units, value}], losses {nation:
// {regular, elite, reduce}}. A hit removes a Regular or swaps an Elite for one; two hits may remove an Elite (rulebook
// page 30). Attacking, the units of a nation not At War are the rearguard and lose nothing.
function waysToLose(state, map, place, hits, attacking) {
  const army = armyAt(map, place);
  const nations = Object.entries(army.nations).filter(
    ([nation, counts]) =>
      unitsIn(counts) && (!attacking || atWar(state, nation) !== false),
  );
  const most = nations.reduce(
    (sum, [, c]) => sum + (c.regular ?? 0) + 2 * (c.elite ?? 0),
    0,
  );
  const ways = [];
  const walk = (i, left, losses) => {
    if (i === nations.length) {
      if (!left) ways.push(losses);
      return;
    }
    const [nation, { regular = 0, elite = 0 }] = nations[i];
    for (let gone = 0; gone <= elite; gone++)
      for (let reduce = 0; reduce <= elite - gone; reduce++)
        for (let lost = 0; lost <= regular + reduce; lost++) {
          const used = lost + reduce + 2 * gone;
          if (used <= left)
            walk(i + 1, left - used, {
              ...losses,
              ...(used
                ? { [nation]: { regular: lost, elite: gone, reduce } }
                : {}),
            });
        }
  };
  walk(0, Math.min(hits, most), {});
  const role = attacking ? ROLE.ATTACK : ROLE.DEFEND;
  const stronghold = !attacking && isKeep(place);
  return ways.map((losses) => {
    const after = afterLosses(map, place, losses);
    const left = armyAt(after, place);
    return {
      losses,
      after,
      units: left?.units ?? 0,
      left: JSON.stringify(left?.nations ?? {}),
      value: armyValue(state, after, place, { role, stronghold }) ?? NOTHING,
    };
  });
}
// Rule 13: an army gives its units one by one for what a card asks, while it stays aggressive. Does the bot's stay so on
// the board `after` some casualties (three-valued)?
function standsFirm(state, after, { shadow, fp, shadowAttacks }) {
  if (!armyAt(after, shadow)?.units) return false;
  return shadowAttacks
    ? aggressive(state, after, shadow, fp, {
        sortie: isKeep(shadow),
        open: !isKeep(fp),
      })
    : holdsFirm(state, after, shadow, fp);
}
// Can it take a first hit so (three-valued)?
export function maySpare(state, map) {
  const battle = battleOf(map);
  return any3(
    waysToLose(state, map, battle.shadow, 1, battle.shadowAttacks).map(
      ({ after }) => standsFirm(state, after, battle),
    ),
  );
}
// The hits, up to `most`, that it takes on itself so, with the casualties chosen as any others: {hits, place, losses, why}.
export function ownHitsPlan(state, map, most) {
  const battle = battleOf(map);
  const { shadow, shadowAttacks } = battle;
  for (let hits = most; hits > 0; hits--) {
    const { unsure, losses, why } = casualtyPlan(
      state,
      map,
      shadow,
      hits,
      shadowAttacks,
    );
    if (unsure) return UNSURE(unsure);
    const firm = standsFirm(state, afterLosses(map, shadow, losses), battle);
    if (firm === null)
      return UNSURE("no sabe si su Ejército sigue siendo agresivo");
    if (firm) return { hits, place: shadow, losses, why };
  }
  return NONE("con una baja más, su Ejército sería pasivo (regla 13)");
}
export const ownHitsWords = ({ hits, losses }) =>
  "se hace " +
  hits +
  (hits === 1 ? " impacto" : " impactos") +
  " y pierde " +
  casualtyWords(losses, (nation) => "de " + SHADOW_NATION_WORDS[nation]) +
  ": suma " +
  hits +
  " a los dados de su Tirada de Combate";
const swaps = ({ losses }) =>
  Object.values(losses).reduce((sum, l) => sum + l.reduce * 2 + l.regular, 0);
// What the bot loses: {losses, why}. The cards of the round come first in its list and are the player's to apply; then the
// army of highest value with the fewest units, and a unit of each nation. `die`, any whole number, settles a tie (rule 3).
export function casualtyPlan(state, map, place, hits, attacking, die = null) {
  const army = armyAt(map, place);
  if (army?.side !== SIDE.SHADOW)
    return UNSURE("no hay un Ejército de la Sombra en " + NAME(place));
  if (!hits) return { losses: {}, why: [] };
  if (
    attacking &&
    Object.keys(army.nations).some((n) => atWar(state, n) === null)
  )
    return UNSURE("no sabe qué Naciones están En Guerra");
  const ways = waysToLose(state, map, place, hits, attacking);
  if (ways.some(({ value }) => value.lo !== value.hi))
    return UNSURE("no sabe el valor exacto del Ejército");
  const top = Math.max(...ways.map(({ value }) => value.hi));
  let kept = ways.filter(({ value }) => value.hi === top);
  const fewest = Math.min(...kept.map(({ units }) => units));
  kept = kept.filter(({ units }) => units === fewest);
  const why = ["conserva el mayor valor con menos unidades"];
  const each = kept.filter(({ after }) =>
    Object.entries(army.nations).every(
      ([nation, counts]) =>
        !unitsIn(counts) || unitsIn(armyAt(after, place)?.nations[nation]),
    ),
  );
  if (each.length && each.length < kept.length) {
    kept = each;
    why.push("conserva una unidad de cada Nación");
  }
  // ways that leave the same army are the same casualties on the table: the one with fewest swaps is taken
  const armies = [...new Set(kept.map(({ left }) => left))].sort();
  if (armies.length > 1) {
    if (die === null)
      return UNSURE("hay varias formas igual de buenas de repartir las bajas");
    kept = kept.filter(({ left }) => left === armies[die % armies.length]);
    why.push("entre formas iguales, lo ha decidido un dado");
  }
  kept.sort((a, b) => swaps(a) - swaps(b));
  return { losses: kept[0].losses, why };
}
// What the player may lose, one for each army it can leave, the ones that keep the most value first: [losses].
export function casualtyChoices(state, map, place, hits, attacking) {
  if (!hits || !armyAt(map, place)?.units) return [];
  const seen = new Set();
  return waysToLose(state, map, place, hits, attacking)
    .sort(
      (a, b) =>
        b.value.hi - a.value.hi || a.units - b.units || swaps(a) - swaps(b),
    )
    .filter(({ left }) => !seen.has(left) && seen.add(left))
    .map(({ losses }) => losses);
}
const LOSS_WORDS = {
  regular: ["Regular", "Regulares"],
  elite: ["Élite", "Élites"],
  reduce: ["Élite", "Élites"],
};
const SWAPPED = [" cambiada por un Regular", " cambiadas por Regulares"];
// "1 Regular de Sauron, 1 Élite de Isengard cambiada por un Regular".
export function casualtyWords(losses, ofNation) {
  const parts = Object.entries(losses).flatMap(([nation, counts]) =>
    Object.keys(LOSS_WORDS)
      .filter((kind) => counts[kind])
      .map((kind) => {
        const one = counts[kind] === 1 ? 0 : 1;
        return (
          counts[kind] +
          " " +
          LOSS_WORDS[kind][one] +
          " " +
          ofNation(nation) +
          (kind === "reduce" ? SWAPPED[one] : "")
        );
      }),
  );
  return parts.length ? parts.join(", ") : "ninguna baja";
}

// ---- the bot goes on with an assault (BA.downgrade)

// An assault on a Stronghold lasts one round, or the ones a card gives it (engine/battle-map.js), and one more for each
// fighting Elite the attacker swaps for a Regular (rulebook page 32). The nations with one to swap in the army that
// assaults, the player's or the bot's; none in any other battle.
export function elitesToSwap(state, map) {
  const battle = battleOf(map);
  if (!battle) return [];
  const [attacker, defender] = battle.shadowAttacks
    ? [battle.shadow, battle.fp]
    : [battle.fp, battle.shadow];
  return isKeep(defender)
    ? Object.entries(armyAt(map, attacker).nations)
        .filter(
          ([nation, { elite }]) => elite && atWar(state, nation) !== false,
        )
        .map(([nation]) => nation)
    : [];
}
export const swapOf = (nation) => ({
  [nation]: { regular: 0, elite: 0, reduce: 1 },
});
// The bot's: the one whose loss leaves the army of highest value, and a die between nations alike (rule 3). `round`: the
// one it is for, the round that begins unless it says so; `needless`: the card gives it.
export function downgradePlan(state, map, round = map.battle?.round) {
  const battle = battleOf(map);
  if (!battle) return UNSURE("no sabe qué batalla es");
  if (!battle.shadowAttacks || !isKeep(battle.fp))
    return NONE("no es un asalto del Ojo a un Baluarte");
  if (roundByCard(map, round))
    return {
      ...NONE("esta ronda la da la carta con la que ataca"),
      needless: true,
    };
  const place = battle.shadow;
  const ways = elitesToSwap(state, map).map((nation) => ({
    nation,
    value:
      armyValue(state, afterLosses(map, place, swapOf(nation)), place, {
        role: ROLE.ATTACK,
      }) ?? NOTHING,
  }));
  if (!ways.length) return NONE("no le queda ninguna Élite que reducir");
  if (ways.some(({ value }) => value.lo !== value.hi))
    return UNSURE("no sabe el valor exacto del Ejército");
  const top = Math.max(...ways.map(({ value }) => value.hi));
  const best = ways.filter(({ value }) => value.hi === top);
  const pick = settle(
    state,
    "elite",
    best.map(({ nation }) => nation),
  );
  if (pick.tie) return { tie: pick.tie };
  return { reduce: { place, nation: pick.id }, why: [] };
}
export const downgradeWords = ({ reduce }) =>
  "cambia una Élite de " +
  SHADOW_NATION_WORDS[reduce.nation] +
  " por un Regular";
// "Aggressive if the battle goes on" (BA.aggrCont), after the casualties; an assault goes on only by swapping an Elite.
export function mayGoOn(state, map) {
  const battle = battleOf(map);
  if (!battle) return null;
  const { shadow, fp, shadowAttacks } = battle;
  if (!shadowAttacks) return true;
  if (!isKeep(fp))
    return aggressive(state, map, shadow, fp, {
      sortie: isKeep(shadow),
      open: true,
    });
  const plan = downgradePlan(state, map, nextRound(map));
  if (plan.needless) return aggressive(state, map, shadow, fp);
  if (plan.none) return false;
  if (plan.unsure) return null;
  // which of the nations alike gives the Elite makes no difference to the value
  const losses = swapOf(plan.reduce?.nation ?? plan.tie.among[0]);
  return aggressive(state, afterLosses(map, shadow, losses), shadow, fp);
}

// ---- the bot leaves the battle (BA.retreatIn, BA.regionPri, BA.retreat)

const wholeMove = (entry, to) => ({
  entry,
  to,
  part: entry.army.nations,
  left: {},
  whole: true,
});
// Into its Stronghold: the whole army; what does not fit goes when the enemy comes in (engine/consequences.js).
export function shutInPlan(state, map) {
  const battle = battleOf(map);
  if (!battle) return UNSURE("no sabe qué batalla es");
  if (isKeep(battle.shadow)) return NONE("ya está dentro del Baluarte");
  const entry = entryAt(map, battle.shadow);
  return {
    ends: "shutIn",
    moves: [wholeMove(entry, keepOf(entry.region))],
    why: [],
  };
}
// The Shadow armies that can beat a Free Peoples army ({lo, hi}, as mobileCount counts the mobile ones).
function aggressiveCount(state, map) {
  const rivals = armiesOf(map, SIDE.FP);
  const values = armiesOf(map, SIDE.SHADOW).map((entry) =>
    any3(
      rivals.map((rival) =>
        aggressive(state, map, entry.place, rival.place, {
          sortie: entry.inside,
        }),
      ),
    ),
  );
  return {
    lo: values.filter((value) => value === true).length,
    hi: values.filter((value) => value !== false).length,
  };
}
// Is a region nearer than the army to its nearest target, or to the nearest exposed one?
function nearerCheck(state, map, entry) {
  const nearest = nearestTargets(state, map, entry.place);
  const exposed = exposedTargets(state, map)
    .filter((item) => item.exposed !== false)
    .map((item) => ({
      id: item.target.id,
      sure: item.exposed === true,
      far: distance(entry.region, item.target.id),
    }));
  const first = Math.min(
    ...exposed.filter(({ sure }) => sure).map(({ far }) => far),
  );
  const closest = exposed.filter(({ far }) => far <= first);
  return (to) =>
    any3([
      nearest.length
        ? same3(
            nearest.map((target) =>
              target.sure ? distance(to, target.id) < target.distance : null,
            ),
          )
        : false,
      ...closest.map(({ id, far, sure }) =>
        distance(to, id) < far ? sure || null : false,
      ),
    ]);
}
// To a region next to it that is free for the Shadow, by the list of the page. The whole army goes, the units of a nation
// not At War too (rulebook page 35), and Saruman stays.
export function retreatPlan(state, map) {
  const battle = battleOf(map);
  if (!battle) return UNSURE("no sabe qué batalla es");
  if (isKeep(battle.shadow))
    return NONE("un Ejército asediado no puede retirarse");
  const entry = entryAt(map, battle.shadow);
  const options = neighboursOf(entry.region)
    .filter((to) => freeFor(map, to, SIDE.SHADOW))
    .map((to) => {
      const after = movedMap(map, entry.place, to);
      return {
        entry,
        to,
        after,
        value: armyAt(after, to).units > STACKING_LIMIT ? null : true,
        unsure: "en " + NAME(to) + " no caben todas sus unidades",
      };
    });
  if (!options.length)
    return NONE("no hay ninguna región libre adyacente adonde retirarse");
  const nearer = nearerCheck(state, map, entry);
  const mobiles = mobileCount(state, map);
  const beaters = aggressiveCount(state, map);
  const others = armiesOf(map, SIDE.SHADOW).filter(
    (other) => other.place !== entry.place,
  );
  const why = [];
  const picked = choose(
    state,
    options,
    [
      [
        "no crea una amenaza",
        ({ to, after }) =>
          not3(newThreat(state, map, after, { from: entry.region, to })),
      ],
      ["se acerca a su objetivo o a uno expuesto", ({ to }) => nearer(to)],
      [
        "así hay más Ejércitos móviles",
        ({ after }) => above(mobileCount(state, after), mobiles),
      ],
      [
        "así hay más Ejércitos agresivos",
        ({ after }) => above(aggressiveCount(state, after), beaters),
      ],
      ["es un Asentamiento", ({ to }) => SETTLEMENTS.has(REGIONS[to].site)],
      [
        "forma el Ejército de más valor",
        ({ to, after }) => plain(state, after, to),
        "most",
      ],
      [
        "queda al lado del Ejército de más valor",
        ({ to }) =>
          others
            .filter(
              (other) =>
                !other.inside && neighboursOf(to).includes(other.region),
            )
            .map((other) => plain(state, map, other.place))
            .reduce(
              (a, b) => ({
                lo: Math.max(a.lo, b.lo),
                hi: Math.max(a.hi, b.hi),
              }),
              NOTHING,
            ),
        "most",
      ],
    ],
    why,
    "retirada",
    () => targetDie(state, map, entry),
  );
  return picked.option
    ? { ends: "retreat", moves: [wholeMove(entry, picked.option.to)], why }
    : picked;
}

// ---- the bot advances (BA.anyCond, BA.moveMax)

// The part worth the most of the army that has won a field battle, into the region of the battle. The rules of any other
// move hold for it (rule 4, the stacking limit), but not rule 6: it is part of an attack.
export function advancePlan(state, map) {
  const battle = foughtBattle(map);
  if (!battle) return UNSURE("no sabe qué batalla es");
  const { shadow, fp, shadowAttacks } = battle;
  if (!shadowAttacks) return NONE("El Ojo defendía");
  if (!armyAt(map, shadow)?.units || armyAt(map, shadow).side !== SIDE.SHADOW)
    return NONE("al Ojo no le quedan unidades");
  if (regionOf(shadow) === regionOf(fp))
    return NONE("ya está en la región de la batalla");
  const move = moveInto(state, map, entryAt(map, shadow), fp, {
    advance: true,
  });
  if (move === null)
    return UNSURE("no sabe qué unidades pueden entrar en " + NAME(fp));
  if (!move) return NONE("ninguna unidad puede entrar en " + NAME(fp));
  return {
    ends: "advance",
    moves: [
      {
        entry: entryAt(map, shadow),
        to: fp,
        part: move.part,
        left: move.left,
        whole: move.whole,
      },
    ],
    why: move.why,
  };
}
// How a battle ends for the bot, in words, after «the bot».
export function battleMoveWords({ ends, moves: [{ entry, to, part, whole }] }) {
  if (ends === "shutIn")
    return "encierra su Ejército en el Baluarte de " + NAME(to);
  if (ends === "retreat")
    return "retira su Ejército de " + NAME(entry.region) + " a " + NAME(to);
  return (
    "avanza a " +
    NAME(to) +
    " con " +
    (whole
      ? "todo el Ejército de " + NAME(entry.region)
      : figuresWords(part) + ", desde " + NAME(entry.region))
  );
}
// Why it should advance, one of the reasons of the box: {yes, why}, {tie} when a die has to say first which target is the
// nearest one, or null when the map cannot tell. `wins`: would the Settlement of a region give the Shadow the game?
export function advanceReason(state, map, wins) {
  const plan = advancePlan(state, map);
  if (plan.none) return { yes: false, why: plan.none };
  if (plan.unsure) return null;
  const [{ entry, to, part, whole }] = plan.moves;
  if (armyAt(map, keepOf(to))?.side === SIDE.FP)
    return { yes: true, why: "tu Ejército se ha encerrado en su Baluarte" };
  if (wins(to)) return { yes: true, why: "así gana la partida" };
  const nearest = nearestTargets(state, map, entry.place);
  const nearer = nearest.length
    ? same3(
        nearest.map((target) =>
          target.sure ? distance(to, target.id) < target.distance : null,
        ),
      )
    : false;
  if (nearer) return { yes: true, why: "se acerca a su objetivo" };
  const after = movedMap(map, entry.place, to, whole ? null : part);
  const still = threats(state, after);
  const ends = threats(state, map)
    .filter(({ threat }) => threat === true)
    .some(
      ({ stronghold, army }) =>
        !still.some(
          (item) =>
            item.stronghold === stronghold && item.army?.place === army?.place,
        ),
    );
  if (ends) return { yes: true, why: "acaba con una amenaza" };
  if (nearer === null) {
    const tie = targetDie(state, map, entry);
    return tie ? { tie } : null;
  }
  return {
    yes: false,
    why: "no gana la partida, no se acerca a su objetivo ni acaba con una amenaza",
  };
}
