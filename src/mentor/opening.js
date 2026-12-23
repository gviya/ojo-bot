// The prepared opening of the learning game (ref/opening.js): five turns whose dice and cards are set for both sides,
// with every action of the player's told step by step and every answer to the bot's questions given beforehand.
// state.mentor.opening holds where it stands: {on, action, beat, ended}. The engine plays its normal rules: only the
// order of the decks and the numbers it draws while `scripted` runs come from here. Whatever does not follow the script
// (another answer, another action) ends it, and the ordinary mentor goes on from the board as it is.
import {
  CORRUPTION_TO_WIN,
  DECK,
  PHASE,
  REGION_NAME,
  SHADOW_FACES,
  STEP_LIMITS,
  discardCard,
  loadRolls,
  log,
  rollTie,
} from "../engine/index.js";
import {
  OPENING,
  OPENING_DECKS,
  OPENING_ENDS,
  OPENING_SETUP,
  OPENING_STRATEGY_ROLL,
  OPENING_TURNS,
} from "../ref/opening.js";
import { LESSONS } from "../ref/lessons.js";
import { PROMPT, WALK_RESULT, normalizeText, planFor } from "../walk/index.js";
import { PLACE, sendAway } from "./company.js";
import { boardMark, putOnBoard } from "./opening-board.js";
import { spendRing } from "./ring.js";
import { SIDE, newOpening, openMemory } from "./state.js";
import { OPTION, STAGE, newTask } from "./task.js";

const ENDED = { FINISHED: "finished", LEFT: "left" };
const WALK_ANSWERS_MAX = 60; // more than any walk of the script asks
const HUNT_ROLL = 1; // Phase 3: the lowest result, so the bot sets aside only the dice it must
// Set the decks and start the script on a new game.
export function prepareOpening(state) {
  const { decks } = state.cards;
  for (const [deck, first] of Object.entries(OPENING_DECKS))
    decks[DECK_KEY[deck]] = [
      ...first,
      ...decks[DECK_KEY[deck]].filter((id) => !first.includes(id)),
    ];
  openMemory(state).opening = newOpening();
}
const DECK_KEY = { C: DECK.CHARACTER, S: DECK.STRATEGY };
const openingOf = (state) =>
  state.mentor?.opening?.on ? state.mentor.opening : null;
const turnScript = (state) => (openingOf(state) ? OPENING[state.turn] : null);
// The script's actions now being played in Phase 5: {fp, shadow}, the player's and the one that follows it, or null. One
// of them is missing once that side has no dice left.
const actionScript = (state) =>
  turnScript(state)?.actions[openingOf(state).action] ?? null;

// The key of an open prompt in a script's hints: the box, the part, card or situation it asks about, and "@2" for the
// second move of an Army die.
export function promptKey(walk) {
  const { prompt } = walk;
  return (
    walk.page +
    "." +
    walk.node +
    (prompt.part ? "#" + prompt.part.split(".").pop() : "") +
    (prompt.card ? ":" + prompt.card : "") +
    (prompt.key ? "=" + prompt.key : "") +
    (walk.armyMoves ? "@2" : "")
  );
}
const READ = "ok"; // what the button of a priority list answers
export const inPhase5 = (walk) => normalizeText(walk.entry.start) === "Fase 5";
// What to answer to the open question: {answer, why, key}, or null outside the script. A box with no entry is an action
// to carry out, told once the walk is over.
export function openingHint(state) {
  const script = turnScript(state),
    { walk } = state;
  if (!script || !walk || walk.done || walk.entry.page === "BA") return null;
  const key = promptKey(walk);
  const hints = inPhase5(walk)
    ? actionScript(state)?.shadow?.hints
    : script.hints;
  const hint = hints?.[key] ?? hints?.[key.replace("@2", "")];
  if (hint)
    return {
      ...hint,
      answer: walk.prompt.type === PROMPT.PRIORITY ? READ : hint.answer,
      key,
    };
  return walk.prompt.type === PROMPT.ACTION && !walk.prompt.pass
    ? { answer: "done", why: "", key }
    : null;
}
// Whether an answer is the script's. A priority list is only read, so any button goes on with it.
const follows = (hint, prompt, answer) =>
  prompt.type === PROMPT.PRIORITY || hint.answer === answer;

// The numbers the engine will draw for a phase: the strategy roll, the dice for the Hunt Box, the Action dice.
function phaseRolls(state, phase) {
  if (phase === PHASE.SETUP) return [OPENING_STRATEGY_ROLL - 1];
  if (phase === PHASE.P3) return [HUNT_ROLL - 1];
  if (phase === PHASE.P4)
    return turnScript(state).faces.map((face) => SHADOW_FACES.indexOf(face));
  return [];
}
function endOpening(state, ended) {
  const { opening } = openMemory(state);
  opening.on = false;
  opening.ended = ended;
}
export function leaveOpening(state) {
  if (openingOf(state)) endOpening(state, ENDED.LEFT);
}
// What a finished walk leaves for the script: the player's dice after Phase 4, the battle form after the attack, or the
// end of the script when the bot did something else.
function afterScriptedWalk(state) {
  const { walk } = state;
  const action = actionScript(state);
  if (walk.entry.page !== "BA" && inPhase5(walk)) {
    const ended = walk.page + "." + walk.node;
    if (!action?.shadow || walk.result !== WALK_RESULT.ACTION)
      leaveOpening(state);
    else if (action.shadow.ends !== ended) leaveOpening(state);
    else if (action.shadow.battle) state.battle = { ...action.shadow.battle };
  } else if (state.phase === PHASE.P5 && walk.entry.page !== "BA") {
    const memory = openMemory(state);
    for (const face in memory.dice)
      memory.dice[face] = turnScript(state).dice[face] || 0;
    memory.diceReady = true;
    memory.opening.mark = boardMark(state);
  }
}
// The dice for what the board leaves tied between the bot's options (rule 3) are prepared too: `picks` has the one each
// of them chooses.
function rollPicks(state) {
  const picks = actionScript(state)?.shadow?.picks ?? {};
  for (;;) {
    const { walk } = state;
    if (!walk?.prompt) return;
    const tie = planFor(state, walk.page + "." + walk.node)?.tie;
    const pick = tie ? tie.among.indexOf(picks[tie.role]) : -1;
    if (pick < 0) return;
    loadRolls([pick]);
    rollTie(state, tie, REGION_NAME);
  }
}
// Run one change of the game under the script: the player's `answer`, or the start of a `phase` by its button. Outside
// the opening it only runs the change.
export function scripted(state, change, { answer, phase } = {}) {
  if (!openingOf(state)) return change();
  const before = state.walk;
  const wasDone = before?.done;
  const hint = answer === undefined ? null : openingHint(state);
  if (hint && !follows(hint, before.prompt, answer)) leaveOpening(state);
  if (phase === PHASE.P2 && state.phase === PHASE.P2)
    applyEffect(state, openMemory(state), turnScript(state)?.declares);
  loadRolls(openingOf(state) ? phaseRolls(state, phase ?? state.phase) : []);
  try {
    change();
    if (openingOf(state)) rollPicks(state);
  } finally {
    loadRolls([]);
  }
  if (!openingOf(state)) return;
  if (state.turn > OPENING_TURNS) endOpening(state, ENDED.FINISHED);
  else if (state.walk?.done && !(wasDone && state.walk === before))
    afterScriptedWalk(state);
}
// The answers of the script to everything the bot still asks in this walk, given at once by `giveAnswer`, the function
// behind the buttons (ui/bot-map.js).
export function answerByScript(state, giveAnswer) {
  for (let i = 0; i < WALK_ANSWERS_MAX; i++) {
    const { answer } = openingHint(state) ?? {};
    if (answer === undefined) return;
    scripted(state, () => giveAnswer(state, answer), { answer });
  }
}

// The lessons of the script for a group (a phase), or null when the ordinary ones apply.
export function openingLessons(state, group) {
  if (!openingOf(state)) return null;
  if (group === PHASE.SETUP)
    return [...LESSONS.setup.slice(0, -1), OPENING_SETUP, LESSONS.setup.at(-1)];
  return turnScript(state)?.lessons[group] ?? null;
}
// What to tell in Phase 5: {kind: SIDE.FP, beat, index, count, onMap…} for the player's action, {kind: SIDE.SHADOW, after,
// battle} for what the bot has just done (`battle`: it is still to be fought), or null (its walk is next, the player's
// attack is being walked, or the script has nothing for this moment).
export function openingStep(state) {
  const action = actionScript(state);
  if (!action || state.phase !== PHASE.P5 || state.mentor.task) return null;
  const { walk } = state;
  if (walk && (walk.entry.page === "BA" || !walk.done)) return null;
  if (walk && inPhase5(walk))
    return (
      action.shadow && {
        kind: SIDE.SHADOW,
        after: action.shadow.after,
        battle: !!action.shadow.battle && !walk.fought,
      }
    );
  if (!action.fp || state.mentor.side !== SIDE.FP) return null;
  const { beats, face, ring } = action.fp;
  if (!state.mentor.dice[ring || face]) return null;
  const index = Math.min(openingOf(state).beat, beats.length - 1);
  return {
    kind: SIDE.FP,
    beat: beats[index],
    index,
    count: beats.length,
    face,
    ring,
    attack: !!action.fp.attack,
    onMap: !!action.fp.effect?.map, // the app puts it on its map (opening-board.js)
    number: openingOf(state).action + 1,
    actions: turnScript(state).actions.filter(({ fp }) => fp).length,
  };
}
export const openingEnd = (memory) =>
  memory.opening?.ended ? OPENING_ENDS[memory.opening.ended] : null;

// What an action of the script changes on the map and on the tracker.
function applyEffect(state, memory, effect = {}, mark = null) {
  putOnBoard(state, effect.map, mark);
  const { board } = state;
  if (effect.fs) {
    Object.assign(board.fs, effect.fs);
    memory.fellowshipActed = true;
  }
  if (effect.corruption) {
    board.corruption = Math.min(
      STEP_LIMITS.corruption[1],
      board.corruption + effect.corruption,
    );
    log(
      state,
      "La Comunidad " +
        (effect.corruption > 0 ? "recibe " : "se cura ") +
        Math.abs(effect.corruption) +
        " de Corrupción (" +
        board.corruption +
        "/" +
        CORRUPTION_TO_WIN +
        ").",
    );
  }
  if (effect.nations) Object.assign(board.nations, effect.nations);
  if (effect.leaves) sendAway(state, memory, effect.leaves, PLACE.MAP);
  if (effect.discards)
    discardCard(state, effect.discards, "la Comunidad se ha declarado");
  memory.fpHunt += effect.fpHunt || 0;
  state.playable = {};
}
// The mentor's buttons on the script. The player's action: one beat on or back, then done (its die is spent and the bot
// is next) or, for an attack, the ordinary guided action with its battle. Answers whether the action is over.
export function openingBeat(state, memory, change) {
  const step = openingStep(state);
  if (step?.kind !== SIDE.FP) return false;
  const next = step.index + change;
  if (next < step.count) {
    memory.opening.beat = Math.max(0, next);
    return false;
  }
  const { face, ring, effect, beats, attack } = actionScript(state).fp;
  if (ring) spendRing(state, memory, ring, face);
  applyEffect(state, memory, effect, memory.opening.mark);
  log(state, "Tu acción: " + beats[0].title + ".");
  if (attack) {
    memory.task = newTask(OPTION.ATTACK, face, STAGE.DO);
    memory.seen.attack = state.turn; // the script has just taught it
    state.battle = { ...attack };
    return false;
  }
  memory.dice[face]--;
  memory.side = SIDE.SHADOW;
  return true;
}
// The bot's action has been carried out: the script's next action follows.
export function openingBotDone(state, memory) {
  const action = actionScript(state);
  if (!action) return;
  applyEffect(state, memory, action.shadow.effect);
  memory.opening.action++;
  memory.opening.beat = 0;
  memory.opening.mark = boardMark(state);
}
