// What the map says about the boxes that ask what a Shadow army can do: the threat column, the Army page, the armies of
// the Character page and the target of both Phase 5 pages. Each one looks through the same options that the plan of the
// action it leads to chooses from (engine/army-plan.js), so a Yes always has a plan and a No never hides one. A reading
// is {answer, why}, {tie} when a die has to say first which target is an army's nearest one (rule 3), or null when the
// map cannot tell and the player answers. map-reading.js picks the reading of the box the walk stands at.
import * as engine from "../../engine/index.js";
import { REGIONS } from "../../ref/map.js";
import { LED_DIE, aloneMayReinforce } from "../map-plans.js";

const { SHADOW, FP } = engine.SIDE;
export const name = engine.REGION_NAME;
export const yes = (why) => ({ answer: true, why });
export const no = (why) => ({ answer: false, why });
const inside = (entry) => (entry.inside ? " (dentro del Baluarte)" : "");
export const armyName = (entry) =>
  "el Ejército de la Sombra de " + name(entry.region) + inside(entry);

// The answer that a box's options give: Yes with one the map is sure of, No when none is left, else a die or the player.
export function verdict(state, map, options, whyYes, whyNo) {
  const sure = options.find((o) => o.value === true && !o.tie);
  if (sure) return yes(whyYes(sure));
  const open = options.filter((o) => o.value !== false);
  if (!open.length) return no(whyNo);
  const dieOf = (o) =>
    o.tie ??
    [o.entry, o.other]
      .filter(Boolean)
      .map((entry) => engine.targetDie(state, map, entry))
      .find(Boolean);
  const tie = open.map(dieOf).find(Boolean);
  return tie ? { tie } : null;
}

// ---- The threat column (the Army page and both Phase 5 pages)

// Surely no threat: every box of the column is No. A box about the army that threatens leaves the player the threat
// that no army makes (Saruman alone in Orthanc), unless an army already gives the Yes.
const column =
  (read, { ofArmies = false } = {}) =>
  (state, map, die) => {
    const list = engine.threats(state, map);
    if (!list.length)
      return no("ningún Baluarte de la Sombra está bajo amenaza.");
    const reading = read(state, map, die);
    return ofArmies &&
      reading?.answer === false &&
      list.some((threat) => !threat.army)
      ? null
      : reading;
  };
const nextToThreat = column(
  (state, map, die) =>
    verdict(
      state,
      map,
      engine
        .threatAttacks(state, map, die)
        .map((option) => ({ ...option, value: option.near })),
      ({ entry }) => armyName(entry) + " es móvil y está junto a la amenaza.",
      "ningún Ejército móvil de la Sombra está junto al Ejército que amenaza.",
    ),
  { ofArmies: true },
);
const makesMobile = (state, map, die) =>
  verdict(
    state,
    map,
    engine.mobileMakers(state, map, die),
    ({ entry, second, to }) =>
      (second
        ? "si los Ejércitos de " +
          name(entry.region) +
          " y " +
          name(second.entry.region) +
          " se juntan en "
        : "si " + armyName(entry) + " va a ") +
      name(to) +
      ", allí queda un Ejército móvil junto a la amenaza.",
    "ningún movimiento forma un Ejército móvil junto al Ejército que amenaza.",
  );
const reinforces = (state, map, die) =>
  verdict(
    state,
    map,
    engine.reinforcements(state, map, die),
    ({ entry, to }) => armyName(entry) + " puede entrar en " + name(to) + ".",
    "ningún Ejército de la Sombra puede entrar a reforzar el Baluarte amenazado.",
  );
const towardsThreat = column(
  (state, map, die) =>
    verdict(
      state,
      map,
      engine.stepsToThreat(state, map, die),
      ({ entry }) =>
        armyName(entry) +
        " se acerca al Ejército que amenaza camino de su objetivo.",
      "ningún Ejército móvil se acerca al Ejército que amenaza camino de su objetivo.",
    ),
  { ofArmies: true },
);
// On the Phase 5 pages the boxes say "a move", and the Army die that may come makes two (rule 9); and there a Nazgûl or a
// minion on its own counts too with a Character die (rule 10), which the map does not choose. Such a No is the player's.
const makesMobileInOne = (state, map, die) => {
  const reading = makesMobile(state, map, die);
  if (reading?.answer !== false) return reading;
  const both = engine.mobileMakers(state, map, { ...die, moves: 2 });
  return both.some((option) => option.value !== false) ? null : reading;
};
const reinforcesOrFlies = (state, map, die) => {
  const reading = reinforces(state, map, die);
  return reading?.answer === false && aloneMayReinforce(state, map) !== false
    ? null
    : reading;
};
// "Can move towards an exposed target" (rule 11), with any die or, for the player's question about it, a Character die.
const towardsExposed = (state, map, die) =>
  verdict(
    state,
    map,
    engine.exposedMoves(state, map, die),
    ({ entry, target }) =>
      armyName(entry) + " puede dar un paso hacia " + name(target.id) + ".",
    "el Ejército más cercano no puede dar un paso hacia ningún objetivo expuesto.",
  );
// The Strongholds under threat where a Regular or an Elite may be mustered now, each with its three-valued answer.
export function threatenedMusters(state, map) {
  const valid = new Set(
    engine.dieMuster(state, map).places.map((place) => place.id),
  );
  return engine.threats(state, map).map(({ stronghold, threat }) => ({
    stronghold,
    value: valid.has(stronghold) ? threat : false,
  }));
}
// "The threatened Stronghold is valid for mustering".
function threatenedMayMuster(state, map) {
  if (!state.settings.tracker) return null;
  return verdict(
    state,
    map,
    threatenedMusters(state, map),
    ({ stronghold }) => "la Sombra puede reclutar en " + name(stronghold) + ".",
    "la Sombra no puede reclutar en el Baluarte amenazado (asediado, capturado, sin Nación En Guerra, sin sitio o sin refuerzos).",
  );
}
// "The threat besieges a Shadow Stronghold that can use more Leadership".
const besiegedShortOfLeaders = (state, map) =>
  verdict(
    state,
    map,
    engine
      .threats(state, map)
      .filter(({ stronghold, army }) => army?.region === stronghold)
      .map(({ stronghold, threat }) => ({
        stronghold,
        value: engine.all3([
          threat,
          !!engine.siegeAt(map, stronghold),
          engine.shortOfLeadership(map, engine.keepOf(stronghold)),
        ]),
      })),
    ({ stronghold }) =>
      "asedias " + name(stronghold) + " y dentro falta Liderazgo.",
    "ninguna amenaza asedia un Baluarte de la Sombra al que le falte Liderazgo.",
  );

// ---- Mobile armies and their targets (C5, M5, the Army and the Character pages)

// Each mobile army with each of its targets next to it; with `blockers`, also with its nearest target when an army that
// blocks the way is the one next to it.
function pairsOf(state, map, die, { blockers = false } = {}) {
  return engine.actors(map, die).flatMap(({ entry, free }) => {
    const mobile = engine.mobile(state, map, entry);
    if (mobile === false) return [];
    const next = engine
      .targetsOf(state, map, entry.place)
      .filter((target) => engine.nextTo(map, entry.place, target.id))
      .map((target) => ({
        entry,
        target,
        value: engine.all3([free, mobile, target.sure ? true : null]),
      }));
    const blocked = blockers && engine.blockerNextTo(state, map, entry);
    if (blocked === false) return next;
    const past = engine
      .nearestTargets(state, map, entry.place)
      .map((target) => ({
        entry,
        target,
        blocked,
        tie: engine.targetDie(state, map, entry),
        value: engine.all3([free, mobile, blocked, target.sure ? true : null]),
      }));
    return [...next, ...past];
  });
}
const besieged = (map, { target }) => !!engine.siegeAt(map, target.id);
const only = (pairs, test) =>
  pairs.map((pair) => ({
    ...pair,
    value: engine.all3([pair.value, test(pair)]),
  }));
const nextToTarget = (state, map, die) =>
  verdict(
    state,
    map,
    pairsOf(state, map, die),
    ({ entry, target }) =>
      armyName(entry) +
      " es móvil y está junto a un objetivo, " +
      name(target.id) +
      ".",
    "ningún Ejército móvil de la Sombra está junto a un objetivo.",
  );
const nextToFreeTarget = (state, map, die) =>
  verdict(
    state,
    map,
    only(pairsOf(state, map, die), (pair) => !besieged(map, pair)),
    ({ entry, target }) =>
      armyName(entry) +
      " es móvil y está junto a " +
      name(target.id) +
      ", un objetivo sin asediar.",
    "ningún Ejército móvil de la Sombra está junto a un objetivo sin asediar.",
  );
const nextToTargetOrBlocker = (state, map, die) =>
  verdict(
    state,
    map,
    pairsOf(state, map, die, { blockers: true }),
    ({ entry, target, blocked }) =>
      armyName(entry) +
      " es móvil y está junto a un " +
      (blocked ? "Ejército que bloquea su camino a " : "objetivo, ") +
      name(target.id) +
      ".",
    "ningún Ejército móvil de la Sombra está junto a un objetivo ni a un Ejército que bloquee el camino.",
  );
// "The target is not under siege": of the mobile armies next to one. Without any, the Yes before it was the player's.
function targetNotBesieged(state, map, die) {
  const pairs = pairsOf(state, map, die).filter(({ value }) => value !== false);
  if (!pairs.length) return null;
  return verdict(
    state,
    map,
    only(pairs, (pair) => !besieged(map, pair)),
    ({ target }) => name(target.id) + " no está bajo asedio.",
    "el objetivo del Ejército móvil ya está bajo asedio (" +
      [...new Set(pairs.map(({ target }) => name(target.id)))].join(", ") +
      ").",
  );
}
const SETTLEMENT_POINTS = { city: 1, stronghold: 2 };
// The Victory Points of the Shadow once it takes a region: a City or a Stronghold the Free Peoples still hold.
export function pointsWith(state, map, id) {
  const { site, nation } = REGIONS[id];
  const now = Math.max(
    state.board.shadowVP ?? 0,
    engine.victoryPoints(map, SHADOW),
  );
  const taken =
    nation && engine.sideOf(nation) === FP && engine.controller(map, id) === FP;
  return now + (taken ? (SETTLEMENT_POINTS[site] ?? 0) : 0);
}
const wins = (state, map, { target }) => {
  const points = pointsWith(state, map, target.id);
  return (
    points > (state.board.shadowVP ?? 0) && points >= engine.SHADOW_VP_TO_WIN
  );
};
const atWar = (state, { target }) =>
  engine.targetStance(state, target) === engine.FP_STANCE.WAR;
const winsWords = (state, map, { target }) =>
  "al tomar " +
  name(target.id) +
  ", la Sombra tendría " +
  pointsWith(state, map, target.id) +
  " Puntos de Victoria: ganaría la partida.";
// "A mobile army next to a target that would win the game, or the Shadow has only 7 dice" (C14). The app counts its own dice
// (phases-1-4.js); with the bot's on the table, the map alone cannot say No.
export function nextToWinningTarget(state, map, die) {
  if (!state.settings.tracker) return null;
  const reading = verdict(
    state,
    map,
    only(pairsOf(state, map, die), (pair) => wins(state, map, pair)),
    (pair) => winsWords(state, map, pair),
    "ningún Ejército móvil está junto a un objetivo que le dé la victoria a la Sombra.",
  );
  return reading?.answer === false && !state.settings.dice ? null : reading;
}
// "Any condition: the target would win the game, it belongs to a nation At War, the Fellowship is in Mordor" (M5).
function targetWorthTheAttack(state, map, die) {
  if (!state.settings.tracker) return null;
  if (state.board.fs.mordor)
    return yes("la Comunidad está en el Marcador de Mordor.");
  const pairs = pairsOf(state, map, die, { blockers: true });
  if (!pairs.some(({ value }) => value !== false)) return null;
  return verdict(
    state,
    map,
    only(pairs, (pair) => wins(state, map, pair) || atWar(state, pair)),
    (pair) =>
      wins(state, map, pair)
        ? winsWords(state, map, pair)
        : name(pair.target.id) + " es de una Nación En Guerra.",
    "ningún objetivo de un Ejército móvil le daría la victoria a la Sombra ni es de una Nación En Guerra, y la Comunidad no está en Mordor.",
  );
}
// The two questions of C5.mordorWin when the Fellowship is not on the Mordor Track: 1, the target would win the game; 2,
// the target is not under siege and belongs to a nation At War.
const winPart = (test, words, whyNo) => (state, map, die) => {
  if (!state.settings.tracker) return null;
  const pairs = pairsOf(state, map, die);
  if (!pairs.some(({ value }) => value !== false)) return null;
  return verdict(
    state,
    map,
    only(pairs, (pair) => test(state, map, pair)),
    (pair) => words(state, map, pair),
    whyNo,
  );
};
export const MORDOR_WIN_PARTS = {
  1: winPart(
    wins,
    winsWords,
    "ningún objetivo junto a un Ejército móvil le daría la victoria a la Sombra.",
  ),
  2: winPart(
    (state, map, pair) => !besieged(map, pair) && atWar(state, pair),
    (state, map, { target }) =>
      name(target.id) + " no está bajo asedio y es de una Nación En Guerra.",
    "todos los objetivos junto a un Ejército móvil están bajo asedio o son de una Nación que no está En Guerra.",
  ),
};
// Rule 46: does the mobile army next to the target have a Nazgûl or a minion? When there are several such armies, only
// if they all have one or none has.
export function adjacentArmyLed(state, map, die, blockers) {
  const armies = [
    ...new Set(
      pairsOf(state, map, die, { blockers })
        .filter(({ value }) => value !== false)
        .map(({ entry }) => entry),
    ),
  ];
  const led = armies.map(
    ({ place, army }) =>
      army.totals.nazgul > 0 || engine.charactersWith(map, place).length > 0,
  );
  if (!armies.length || new Set(led).size > 1) return null;
  const who = armyName(armies[0]);
  return led[0]
    ? yes(who + " lleva un Nazgûl o un Servidor.")
    : no(who + " no lleva ningún Nazgûl ni Servidor.");
}
// Rule 11: may the army that moves towards the exposed target do it with a Character die?
export const ledMoveToExposed = (state, map) =>
  towardsExposed(state, map, LED_DIE);

// ---- The Army page

const goesTowards = (whyYes, whyNo) => (state, map, die) =>
  verdict(
    state,
    map,
    engine.actors(map, die).map((actor) => ({
      entry: actor.entry,
      value: engine.canStep(state, map, actor, die),
    })),
    ({ entry }) => armyName(entry) + whyYes,
    whyNo,
  );
// "An army can enter the Fellowship's region without increasing the distance to its target".
function intoFellowship(state, map, die) {
  const at = map.fellowship;
  if (state.settings.tracker && state.board.fs?.mordor)
    return no("la Comunidad está en el Marcador de Mordor.");
  if (!at) return null;
  if (engine.armyAt(map, at)?.side === FP)
    return no(
      "tu Ejército está en " +
        name(at) +
        ", con la Comunidad: un Ejército de la Sombra no puede entrar allí sin atacarlo.",
    );
  return verdict(
    state,
    map,
    engine.fellowshipMoves(state, map, die),
    ({ entry }) =>
      armyName(entry) +
      " puede entrar en " +
      name(at) +
      " sin alejarse de su objetivo.",
    "ningún Ejército de la Sombra junto a la Comunidad puede entrar sin alejarse de su objetivo.",
  );
}
// "There are dice in the Hunt Box, the Progress puts the Fellowship outside Mordor and no army is in its region".
function huntDiceAndFellowship(state, map) {
  const out = engine.outsideMordor(state, map);
  if (out === false) return no("con su Avance, la Comunidad llega a Mordor.");
  if (map.fellowship && engine.hasArmyOf(map, map.fellowship, SHADOW))
    return no("hay un Ejército de la Sombra en la región de la Comunidad.");
  if (!state.settings.dice || out === null) return null;
  const dice = state.dice.hunt;
  return dice > 0
    ? yes(
        (dice === 1 ? "hay 1 dado" : "hay " + dice + " dados") +
          " en la Casilla de Búsqueda, la Comunidad sigue fuera de Mordor y no hay Ejército en su región.",
      )
    : no("no hay dados en la Casilla de Búsqueda.");
}
// "An army can enter an empty Free Peoples Settlement of a nation At War".
const emptySettlement = (state, map, die) =>
  state.settings.tracker
    ? verdict(
        state,
        map,
        engine.settlementMoves(state, map, die),
        ({ entry, to }) =>
          armyName(entry) + " puede entrar en " + name(to) + ", vacía.",
        "ningún Ejército de la Sombra puede entrar en un Asentamiento tuyo vacío de una Nación En Guerra.",
      )
    : null;
// "It increases the distance to the target": for the army and the Settlement that the plan picks.
function settlementFarther(state, map, die) {
  if (!state.settings.tracker) return null;
  const { option, farther, tie } = engine.settlementPick(state, map, die);
  if (tie) return { tie };
  if (!option || farther === null) return null;
  const goes = "al entrar en " + name(option.to) + ", ";
  return farther
    ? yes(goes + armyName(option.entry) + " se aleja de su objetivo.")
    : no(goes + armyName(option.entry) + " no se aleja de su objetivo.");
}
// Two armies that join: whether they can, and whether it is worth it.
const joining = (map, option) => ({
  ...option,
  other: option.second?.entry ?? engine.entryAt(map, option.to),
});
const mayMerge = (state, map, die) =>
  verdict(
    state,
    map,
    engine.mergers(state, map, die).map((option) => joining(map, option)),
    ({ entry, other }) =>
      "los Ejércitos de " +
      name(entry.region) +
      " y " +
      name(other.region) +
      " pueden juntarse sin pasar de 10 unidades.",
    "no hay dos Ejércitos de la Sombra que puedan juntarse sin pasar de 10 unidades, con uno que no sea móvil.",
  );
function mergeWorthIt(state, map, die) {
  if (!state.settings.tracker) return null;
  const reading = verdict(
    state,
    map,
    engine.mergers(state, map, die).map((option) => ({
      ...joining(map, option),
      value: engine.all3([option.value, option.good]),
    })),
    ({ entry, other, more }) =>
      "si se juntan los Ejércitos de " +
      name(entry.region) +
      " y " +
      name(other.region) +
      (more === true
        ? ", hay más Ejércitos móviles."
        : ", queda uno de más valor y ningún Ejército móvil se aleja de su objetivo."),
    "ninguna unión de dos Ejércitos de la Sombra deja más Ejércitos móviles, ni uno de más valor sin alejar a un Ejército móvil de su objetivo.",
  );
  if (reading) return reading;
  // how many armies are mobile may hang on the nearest target of any of them
  const tie = engine
    .armiesOf(map, SHADOW)
    .map((entry) => engine.targetDie(state, map, entry))
    .find(Boolean);
  return tie ? { tie } : null;
}
const anyArmyFree = (state, map, die) =>
  verdict(
    state,
    map,
    engine.otherMoves(state, map, die),
    ({ entry, to }) =>
      armyName(entry) +
      " puede ir a " +
      name(to) +
      " sin alejarse de su objetivo.",
    "ningún Ejército de la Sombra puede mover sin levantar un asedio, vaciar una plaza o alejarse de su objetivo.",
  );

// ---- The Character page

// "An aggressive army against an adjacent target, with the Witch-king or the most Leadership it can use".
const aggressiveLed = (state, map, die) =>
  verdict(
    state,
    map,
    engine.characterAttacks(state, map, die),
    ({ entry, target }) =>
      armyName(entry) +
      " es agresivo contra " +
      name(target.id) +
      " y lleva al Rey Brujo o todo el Liderazgo que puede usar.",
    "ningún Ejército de la Sombra junto a un objetivo es agresivo con el Rey Brujo o todo su Liderazgo.",
  );

const formsMobile = column(makesMobile, { ofArmies: true });
const createsMobile = column(makesMobileInOne, { ofArmies: true });
export const ARMY_READINGS = {
  "AR.mobAdjThreat": nextToThreat,
  "C5.mobAdjThreat": nextToThreat,
  "M5.mobAdjThreat": nextToThreat,
  "AR.formMob": formsMobile,
  "C5.createMob": createsMobile,
  "M5.createMob": createsMobile,
  "AR.incVal": column(reinforces),
  "C5.incTroops": column(reinforcesOrFlies),
  "M5.incTroops": column(reinforcesOrFlies),
  "AR.towardsThreat": towardsThreat,
  "C5.routeThreat": towardsThreat,
  "M5.routeThreat": towardsThreat,
  "C5.shValid": column(threatenedMayMuster),
  "M5.shValid": column(threatenedMayMuster),
  "C5.sieging": column(besiegedShortOfLeaders),
  "M5.sieging": column(besiegedShortOfLeaders),
  "C5.toExposed": towardsExposed,
  "M5.toExposed": towardsExposed,
  "C5.mobAdjTgt": nextToTarget,
  "M5.mobAdjTgt": nextToTarget,
  "AR.mobAdjTgt": nextToTarget,
  "C5.mobAdjNoSiege": nextToFreeTarget,
  "M5.mobAdjBlock": nextToTargetOrBlocker,
  "M5.anyCond": targetWorthTheAttack,
  "AR.notSiege": targetNotBesieged,
  "AR.intoFs": intoFellowship,
  "AR.huntDice": huntDiceAndFellowship,
  "AR.emptySet": emptySettlement,
  "AR.incDist": settlementFarther,
  "AR.merge": mayMerge,
  "AR.mergeGood": mergeWorthIt,
  "AR.mobTowards": goesTowards(
    " es móvil y puede acercarse a su objetivo más cercano o atacarlo.",
    "ningún Ejército de la Sombra es móvil y puede mover o atacar hacia su objetivo más cercano.",
  ),
  "AR.anyArmy": anyArmyFree,
  "CH.aggr": aggressiveLed,
  "CH.mobLead": goesTowards(
    " es móvil, tiene Liderazgo y puede acercarse a su objetivo más cercano o atacarlo.",
    "ningún Ejército móvil de la Sombra con Liderazgo puede mover o atacar hacia su objetivo.",
  ),
};
