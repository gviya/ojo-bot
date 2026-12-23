// The table of the simulator (test/simulate.js): whole games of the bot with the map answering for it («Responder»)
// against the automatic Free Peoples of free-peoples.js, from the setup to a victory. Every step goes through what the app
// does when somebody presses its buttons; what nobody can see on the map is answered here. docs/testing.md says what the
// table leaves out, and why its figures compare one bot with another but say nothing of real games.
import {
  OJO as engine,
  REGIONS,
  giveAnswer,
  settleCasualtyDraft,
} from "../load.js";
import { rnd, seedRandom } from "../play.js";
import {
  chooseAction,
  goesOn,
  newPlayer,
  phaseTwo,
  takeDamage,
  wayOut,
  whereTo,
} from "./free-peoples.js";

const { PHASE, PROMPT, SIDE } = engine;
const MOST_TURNS = 25;
const MOST_ACTIONS = 40; // in a turn: more is a game that does not go on
const MOST_PROMPTS = 80; // in a walk
const MOST_ROUNDS = 12;
const MORDOR_STEPS = 5;
// The Hunt Pool. The rulebook counts 16 standard tiles and does not list them, so this one is made up: enough to end the
// games, and the same for every the bot that is compared. {damage, reveal}; `eye` does as much damage as the Hunt says.
const HUNT_POOL = [
  ...new Array(4).fill({ eye: true, reveal: true }),
  { damage: 0, reveal: true },
  { damage: 0, reveal: true },
  { damage: 1 },
  { damage: 1 },
  { damage: 1, reveal: true },
  { damage: 1, reveal: true },
  { damage: 2 },
  { damage: 2 },
  { damage: 2 },
  { damage: 3 },
  { damage: 3 },
  { damage: 3 },
];
const pick = (list) => list[Math.floor(rnd() * list.length)];

// ---- One change to the game, as ui/actions.js makes it

function act(table, change) {
  const { state } = table;
  const before = engine.boardFacts(state);
  const result = change(state);
  engine.followMap(state, before);
  engine.keepTurns(state);
  return result;
}

// ---- the bot's walks

const DONE = new Set([PROMPT.ACTION, PROMPT.STEP]);
function actionAnswer(state, key, prompt) {
  const plan = engine.surePlan(state, key);
  if (plan) {
    if (plan.attack && prompt.moveOrAttack) return "attacked";
    return prompt.armyMove && plan.moves?.length > 1 ? "movedBoth" : "done";
  }
  // a box of the map without a plan it is sure of is not possible: the table does not decide for the bot
  return engine.hasPlan(key) ? "no" : "done";
}
function battleAnswer(state, prompt) {
  const { map } = state;
  const facts = engine.battleFacts(state, map) ?? {};
  const battle = engine.battleOf(map);
  const swap =
    prompt.round > 1 && battle && !battle.shadowAttacks
      ? engine.elitesToSwap(state, map)[0]
      : null;
  const way = battle?.shadowAttacks ? wayOut(state, prompt.round) : "";
  return {
    ...facts,
    figures: { corsairs: false, dunlendings: false, spiders: false },
    ...(way && { way }),
    ...(swap && { swap }),
  };
}
// What the bot asks and the map does not settle. The questions are counted: they are the ones a person still answers.
function answerFor(table) {
  const { state, asked } = table;
  const { prompt, page, node } = state.walk;
  const key = page + "." + node;
  if (DONE.has(prompt.type)) return actionAnswer(state, key, prompt);
  switch (prompt.type) {
    case PROMPT.BATTLE_FORM:
      return battleAnswer(state, prompt);
    case PROMPT.PLAY_CARD:
      return "done";
    case PROMPT.PRIORITY:
      return "ok";
    case PROMPT.BLOCKED:
      return "no";
    case PROMPT.CHOICE:
      asked[key] = (asked[key] ?? 0) + 1;
      return pick(prompt.options).value;
    case PROMPT.ROLL: {
      const roll = 1 + Math.floor(rnd() * 6);
      return prompt.options.find((range) => {
        const [lo, hi = lo] = String(range).split("-").map(Number);
        return roll >= lo && roll <= hi;
      });
    }
    default:
      asked[key + (prompt.card ? " " + prompt.card : "")] =
        (asked[key + (prompt.card ? " " + prompt.card : "")] ?? 0) + 1;
      return rnd() < 0.5;
  }
}
function rollDice(table) {
  const { state } = table;
  const { walk } = state;
  if (walk.page !== "BA" || walk.rolled || !engine.battleOf(state.map)) return;
  if ([PROMPT.BATTLE_FORM, PROMPT.PLAY_CARD].includes(walk.prompt.type)) return;
  for (const which of ["first", "again"])
    act(table, () => engine.pressOnMap(state, { bot: "roll", which }));
}
function walkOn(table) {
  const { state } = table;
  for (let prompts = 0; state.walk && !state.walk.done; prompts++) {
    if (!state.walk.prompt || prompts > MOST_PROMPTS)
      throw new Error("a walk that never ends at " + state.walk.node);
    rollDice(table);
    settleCasualtyDraft(state);
    const answer = answerFor(table);
    act(table, () => {
      giveAnswer(state, answer);
      engine.goOn(state);
    });
  }
}
function phase(table, id) {
  const { state } = table;
  act(table, () => {
    const finishedBefore = state.walk?.done ? state.walk : null;
    engine.startPhase(state, id);
    engine.afterWalk(state, finishedBefore);
    engine.goOn(state);
  });
  walkOn(table);
}

// ---- A battle, whoever attacks

function fight(table) {
  const { state } = table;
  const first = engine.battleOf(state.map);
  table.onBattle?.(first);
  for (let round = 1; round <= MOST_ROUNDS; round++) {
    act(table, () => {
      const finishedBefore = state.walk?.done ? state.walk : null;
      engine.startBattle(state, Math.min(round, 2));
      engine.afterWalk(state, finishedBefore);
    });
    walkOn(table);
    if (!state.battleOpen) break;
    if (!first.shadowAttacks && !goesOn(state)) break;
  }
  if (state.battleOpen)
    act(table, () => engine.stopBattle(state, "La batalla ha terminado."));
  if (!state.map.advance) return;
  act(table, () =>
    engine.advancing(state).fits
      ? engine.takeAdvance(state)
      : engine.leaveAdvance(state),
  );
}

// ---- The Hunt

function drawTile(table, eye) {
  if (!table.pool.length) table.pool = [...HUNT_POOL];
  const [tile] = table.pool.splice(Math.floor(rnd() * table.pool.length), 1);
  return { ...tile, damage: tile.eye ? eye : tile.damage };
}
function hunted(table) {
  const { state, me } = table;
  const { search } = engine.turnsNow(state);
  const { fs } = state.board;
  if (fs.mordor) me.mordorStep++;
  if (!search?.hits) return;
  const { damage, reveal } = drawTile(table, search.eye);
  act(table, () => {
    takeDamage(state, me, damage);
    if (reveal && !fs.revealed)
      engine.revealFellowship(
        state,
        fs.mordor ? null : whereTo(state, engine.revealPlaces(state)),
      );
  });
}

// ---- The turn

function playerActs(table) {
  const { state, me } = table;
  const choice = chooseAction(state, me);
  table.deeds[choice.deed] = (table.deeds[choice.deed] ?? 0) + 1;
  if (choice.pass) {
    act(table, () => engine.fpActed(state, { passed: true }));
    return;
  }
  const done = act(table, () => {
    engine.chooseDie(state, choice.face);
    return choice.run();
  });
  if (done?.hunt) hunted(table);
  if (done?.battle) {
    act(table, () =>
      engine.pressOnMap(state, { bot: "battle", battle: done.battle }),
    );
    fight(table);
  }
  act(table, () => {
    engine.chooseDie(state, choice.face);
    engine.fpActed(state);
  });
}
function botActs(table) {
  const { state } = table;
  table.beforeBot?.(state);
  phase(table, PHASE.P5);
  table.afterBot?.(state);
  if (engine.battleOf(state.map)?.shadowAttacks) fight(table);
}
const ringResult = ({ state, me }) => {
  if (state.board.corruption >= 12) return "corruption";
  return me.mordorStep >= MORDOR_STEPS ? "ring" : null;
};
function actions(table) {
  const { state } = table;
  for (let n = 0; ; n++) {
    const side = engine.sideToAct(state);
    if (!side) return null;
    if (n > MOST_ACTIONS) throw new Error("a turn that never ends");
    if (side === SIDE.FP) playerActs(table);
    else botActs(table);
    const over = ringResult(table);
    if (over) return over;
  }
}
function turn(table) {
  const { state, me } = table;
  me.acted = false;
  phase(table, PHASE.P1);
  act(table, () => phaseTwo(state, me));
  // Phase 2 or, under the Military strategy, Phase 3; and on to Phase 5 by itself (goOn)
  phase(table, state.phase);
  if (state.phase !== PHASE.P5)
    throw new Error("the turn stops at " + state.phase);
  const over = actions(table);
  if (over) return over;
  if (state.board.fs.mordor && !me.acted)
    state.board.corruption = Math.min(12, state.board.corruption + 1);
  if (ringResult(table)) return ringResult(table);
  // the Shadow's victory is checked first (rulebook, page 44)
  if (state.board.shadowVP >= engine.SHADOW_VP_TO_WIN) return "shadow";
  if (state.board.fpVP >= engine.FP_VP_TO_WIN) return "fp";
  act(table, () => engine.nextTurn(state));
  return null;
}
// One whole game: {end, turn, state, asked, deeds}. `watch` gets the table before the first turn, to hang its hooks on.
export function playGame(seed, { style, level = "normal", settings }, watch) {
  seedRandom(seed);
  const state = engine.newState({
    dice: true,
    cards: true,
    tracker: true,
    wome: false,
  });
  Object.assign(state.settings, {
    map: engine.MAP_MODE.AUTO,
    level,
    fpDice: "rolled",
    ...settings,
  });
  state.map.sarumanLead = 1;
  const table = {
    state,
    me: newPlayer(style, rnd),
    pool: [...HUNT_POOL],
    asked: {},
    deeds: {},
  };
  watch?.(table);
  phase(table, PHASE.SETUP);
  let end = null;
  while (!end && state.turn <= MOST_TURNS) end = turn(table);
  return { ...table, end: end ?? "endless", turn: state.turn };
}
export const nameOf = (id) => REGIONS[engine.regionOf(id)].name;
