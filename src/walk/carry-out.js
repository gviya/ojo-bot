// The bot's plans put on the board copy (walk/map-plans.js says what each one is): when the player answers a step, its
// figures move there in the same change, an attack is noted as the battle to come, and a press on what the walkthrough
// says of the map (a tie to roll, a battle to pick, a figure to muster by hand…) does its part. No screen here: whoever
// asks (ui/, the mentor, a test) gives the answer and, for a round of battle, the casualties. The flowchart still decides
// what the bot does. Every function changes the state it is given; the caller takes the copy for Undo.
import * as engine from "../engine/index.js";
import { TRAIL } from "../engine/index.js";
import { REGIONS } from "../ref/map.js";
import { answer as answerPrompt } from "./answers.js";
import { mapUsable, noteArmyMoved, planFor, planSays } from "./map-plans.js";
import { SHADOW_PEOPLE, ofNation } from "./nations.js";
import { afterWalk } from "./phases.js";
import { PROMPT } from "./prompt.js";

export const ONE_FIGURE = {
  regular: "1 Regular",
  elite: "1 Élite",
  nazgul: "1 Nazgûl",
};
// The plan of the box, when the map is sure of what the bot does there.
export function surePlan(state, key) {
  const plan = mapUsable(state) ? planFor(state, key) : null;
  return plan && !plan.tie && !plan.unsure && !plan.none ? plan : null;
}

// ---- the bot's own figures

// The boxes of the Battle page that move its army out of the battle, or on after it: how the move is remembered.
const BATTLE_MOVES = {
  "BA.retreatIn": engine.PLAY.RETREAT,
  "BA.retreat": engine.PLAY.RETREAT,
  "BA.moveMax": engine.PLAY.ADVANCE,
};
// The first army of a plan that moves, or both when the player says that two did (rule 9); all of them with a card.
function moveArmies(state, plan, answer, key) {
  const moves =
    plan.card || answer === "movedBoth" ? plan.moves : plan.moves.slice(0, 1);
  for (const { entry, to, part, whole, through } of moves) {
    engine.march(state, entry.place, to, {
      part: whole ? null : part,
      through,
      play: BATTLE_MOVES[key],
    });
    noteArmyMoved(state, to);
  }
  return { ...plan, moves };
}
// The casualties of a round as they have been counted: {shadow, fp}, each {place, losses}; only the bot's when the battle
// is not on the map. What the map could not settle comes without losses: the player takes it off the map.
function removeCasualties(state, { shadow, fp }) {
  for (const [who, side] of [
    ["bajas del Ojo", shadow],
    ["tus bajas", fp],
  ])
    if (side?.losses && Object.keys(side.losses).length)
      engine.log(
        state,
        "Mapa: " +
          who +
          " en " +
          engine.REGION_NAME(side.place) +
          ": " +
          engine.casualtyWords(side.losses, ofNation) +
          ".",
      );
  if (engine.battleOf(state.map))
    engine.roundLosses(state, { shadow: shadow?.losses, fp: fp?.losses });
  else if (shadow?.losses)
    engine.takeLosses(state, shadow.place, shadow.losses);
}
// The bot attacks: that is the battle to come (engine/battle-map.js).
function noteAttack(state, { attack: { entry, at }, card }) {
  engine.noteBattle(state.map, { attacker: entry.place, defender: at, card });
  engine.log(
    state,
    "Mapa: " + engine.battleWords(state.map, state.map.battle) + ".",
  );
}
function musterFigure(state, { to, nation, kind }) {
  engine.shift(state.map, engine.MAP_PLACE.RESERVE, to, nation, { [kind]: 1 });
  if (kind !== "nazgul")
    engine.notePlay(state, {
      side: engine.SIDE.SHADOW,
      what: engine.PLAY.MUSTER,
      to,
      units: 1,
    });
}
function putPlan(state, plan, answer, key) {
  const { map, walk } = state;
  if (plan.attack) {
    if (answer === "attacked" || !walk.prompt?.armyMove)
      noteAttack(state, plan);
    return;
  }
  if (answer === "attacked") return;
  let put = plan;
  // the player's Leader that a card removes, and the Witch-king that another one brings (engine/card-plan.js)
  if (plan.leader) {
    const { place, nation } = plan.leader;
    engine.shift(map, place, engine.casualtyPlace(nation), nation, {
      leader: 1,
    });
  } else if (plan.figures) {
    if (plan.witchKing) map.chars.witchKing = plan.witchKing;
    for (const figure of plan.figures) musterFigure(state, figure);
  } else if (plan.upgrade) engine.swapUp(map, plan.upgrade);
  else if (plan.char) map.chars[plan.char] = plan.to;
  else if (plan.board) {
    if (!plan.moves.length && !plan.witchKing) return;
    if (plan.witchKing) map.chars.witchKing = plan.witchKing;
    for (const { from, to } of plan.moves)
      engine.shift(map, from, to, "sauron", { nazgul: 1 });
  } else if (plan.hits) engine.takeLosses(state, plan.place, plan.losses);
  else if (plan.reduce)
    engine.takeLosses(
      state,
      plan.reduce.place,
      engine.swapOf(plan.reduce.nation),
    );
  else put = moveArmies(state, plan, answer, key);
  engine.log(state, "Mapa: el Ojo " + planSays(put) + ".");
  // the dice rolled for this move are spent
  map.ties = {};
}
// What the map puts down by itself when the player confirms a step. Nothing when the map cannot settle it, the step was
// not possible, or the player has already changed the bot's figures on the map by hand (walk.prompt.byHand).
const CARRIED_OUT = new Set(["done", "movedBoth", "attacked"]);
// A plan the map cannot put down after all (a figure the reinforcements no longer have…) leaves the board as it was and
// says so in the log: the step itself still goes on. `lost`: the casualties counted, for the box that removes them.
export function carryOut(state, key, answer, lost = {}) {
  if (
    !mapUsable(state) ||
    !CARRIED_OUT.has(answer) ||
    state.walk?.prompt?.byHand
  )
    return;
  const error = engine.attempt(state, () => {
    if (key === "BA.removeCas") return removeCasualties(state, lost);
    const plan = surePlan(state, key);
    if (plan) putPlan(state, plan, answer, key);
  });
  if (error)
    engine.log(
      state,
      "Mapa: no se ha podido apuntar solo lo que hace el Ojo (" +
        error.message +
        "); apúntalo tú en el mapa.",
    );
}
// The player's answer to what the bot asks, whole: its figures on the map first, then the walk and what follows it.
export function answerAndCarryOut(state, value, lost) {
  const { page, node } = state.walk;
  carryOut(state, page + "." + node, value, lost);
  answerPrompt(state, value);
  afterWalk(state);
}

// ---- One press

// The card the bot has played to assault a Stronghold in this walk, or null (engine/battle-map.js).
export function siegeCard(walk) {
  if (!walk || walk.entry?.page === "BA") return null;
  const card = walk.trail.findLast(({ kind }) => kind === TRAIL.ACTION)?.card;
  return card && engine.isSiegeCard(card) ? card : null;
}
// The battle being walked, or left open for another round: picking it on the map now does not begin it again.
const battleGoesOn = ({ walk, battleOpen }) =>
  battleOpen || (walk?.page === "BA" && !walk.done);
const PRESSES = {
  battle(state, { battle }) {
    const { map } = state;
    if (!battle) {
      map.battle = null;
      return;
    }
    const picked = engine
      .possibleBattles(map)
      .find((b) => engine.battleValue(b) === battle);
    if (!picked) throw new Error("batalla no válida");
    engine.noteBattle(
      map,
      { ...picked, card: map.battle?.card ?? siegeCard(state.walk) },
      battleGoesOn(state),
    );
    engine.log(state, "Mapa: " + engine.battleWords(map, picked) + ".");
    // picked once the round has begun: the attack counts now (before it, when the round begins: walk/phases.js)
    if (battleGoesOn(state) && state.walk?.prompt?.type !== PROMPT.BATTLE_FORM)
      engine.countAttack(state);
  },
  // the dice of the round, rolled by the app for both sides (engine/battle-roll.js)
  roll: (state, { which }) => engine.rollCombat(state, which),
  add: (state, { which, side, d }) =>
    engine.addToRoll(state, which, side, Number(d)),
  auto({ walk }) {
    if (walk?.prompt) walk.prompt.byHand = false;
  },
  // what the player reads on Saruman's card (engine/sense.js)
  saruman(state, { lead }) {
    if (!engine.SARUMAN_LEADERSHIP.includes(Number(lead)))
      throw new Error("Liderazgo no válido");
    state.map.sarumanLead = Number(lead);
    engine.log(
      state,
      "Mapa: la carta de Saruman tiene Liderazgo " + lead + ".",
    );
  },
  // the player goes into the region of the battle they have won, or not
  advance(state) {
    if (!state.map.advance) throw new Error("no hay adonde avanzar");
    engine.takeAdvance(state);
  },
  stay(state) {
    engine.leaveAdvance(state);
  },
  tie(state, data) {
    const among = String(data.among ?? "").split(",");
    const known = (id) =>
      Object.hasOwn(SHADOW_PEOPLE, id) ||
      Object.hasOwn(REGIONS, engine.regionOf(id));
    if (among.length < 2 || !among.every(known) || !engine.tieRole(data.role))
      throw new Error("empate no válido");
    engine.rollTie(state, { role: data.role, among }, engine.REGION_NAME);
  },
  muster(state, data) {
    const { map } = state;
    const { kind } = data;
    if (!ONE_FIGURE[kind] || !SHADOW_PEOPLE[data.nation])
      throw new Error("botón del mapa no válido");
    const place = engine
      .musterPlaces(state, map)
      .find((each) => each.id === data.to && each.nation === data.nation);
    if (!place) throw new Error("ahí no puede reclutar");
    if (kind === "nazgul" ? !place.nazgul : place.room < 1)
      throw new Error("ahí no cabe esa figura");
    musterFigure(state, { to: data.to, nation: data.nation, kind });
    engine.log(
      state,
      "Mapa: el Ojo recluta " +
        ONE_FIGURE[kind] +
        " de " +
        SHADOW_PEOPLE[data.nation] +
        " en " +
        engine.REGION_NAME(data.to) +
        ".",
    );
  },
};
export function pressOnMap(state, data) {
  if (!Object.hasOwn(PRESSES, data.bot))
    throw new Error("botón del mapa no válido");
  PRESSES[data.bot](state, data);
}
