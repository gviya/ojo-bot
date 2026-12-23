// What the mentor's buttons change in the game: the lesson, the player's dice, the action being guided and its effect on
// the board tracker. mentorAct is the one entry point: (state, action, value), each action a key of MENTOR_ACTIONS.
import {
  CORRUPTION_TO_WIN,
  PLAY,
  STEP_LIMITS,
  advanceByDie,
  companionWakes,
  declaredNow,
  enterMordor as entersMordor,
  hideFellowship,
  huntersAt,
  log,
  notePlay,
  revealFellowship,
} from "../engine/index.js";
import { fpDiceWords } from "../engine/fp-dice.js";
import {
  abandonWalk,
  mapUsable,
  settledOnTable,
  stopBattle,
} from "../walk/index.js";
import {
  PLACE,
  chooseGuide,
  companionById,
  companyPlaced,
  guideName,
  placeCompanion,
  sendAway,
} from "./company.js";
import { eyeDamage, rollHunt } from "./hunt.js";
import { putCompanions, takePlace, taskChoices } from "./on-map.js";
import {
  answerByScript,
  leaveOpening,
  openingBeat,
  openingBotDone,
} from "./opening.js";
import { settleOutcome } from "./outcome.js";
import { spendRing } from "./ring.js";
import { currentLesson } from "./story.js";
import { MENTOR, MORDOR_STEPS, SIDE, openMemory, rollFPDice } from "./state.js";
import { OPTION, STAGE, TILE_LIMITS, newTask } from "./task.js";

const FP_DICE_LIMIT = 6;
const clamp = (value, [min, max]) => Math.min(max, Math.max(min, value));
// Any change to the board may make a card playable or not (as ui/tracker.js does for its own changes).
const boardChanged = (state) => (state.playable = {});
function finishLesson(memory, state, lesson) {
  memory.seen[lesson.group] ??= state.turn;
}
// Lessons: one step on or back; after the last one the group is done.
function nextLesson(state, memory) {
  const lesson = currentLesson(state, memory);
  if (!lesson) return;
  const last = lesson.index === lesson.count - 1;
  if (last) finishLesson(memory, state, lesson);
  memory.lesson = {
    key: lesson.key,
    index: last ? lesson.index : lesson.index + 1,
  };
}
function previousLesson(state, memory) {
  const lesson = currentLesson(state, memory);
  if (lesson)
    memory.lesson = { key: lesson.key, index: Math.max(0, lesson.index - 1) };
}
function skipLessons(state, memory) {
  const lesson = currentLesson(state, memory);
  if (!lesson) return;
  finishLesson(memory, state, lesson);
  memory.lesson = { key: lesson.key, index: lesson.count - 1 };
}
function conceptTold(state, memory, id) {
  memory.seen[id] = state.turn;
  memory.tell = "";
}
// The player's dice: a face up or down ("character.1"), a roll by the app, and done.
function changeDie(state, memory, value) {
  const [face, step] = value.split(".");
  if (face in memory.dice)
    memory.dice[face] = clamp(memory.dice[face] + +step, [0, FP_DICE_LIMIT]);
}
function rollDice(state, memory) {
  memory.dice = rollFPDice(state);
  log(state, "Tus dados: " + fpDiceWords(memory.dice) + ".");
}
function diceDone(state, memory) {
  memory.diceReady = true;
}
function diceAgain(state, memory) {
  memory.diceReady = false;
}
// An Elven Ring on a die: "event>character".
function useRing(state, memory, value) {
  const [from, to] = value.split(">");
  spendRing(state, memory, from, to);
}
// Choosing an option: "move.character" (the option and the face that pays for it; passing has none).
function chooseOption(state, memory, value) {
  const [id, face] = value.split(".");
  let stage = STAGE.DO;
  if (id === OPTION.MOVE) {
    if (state.board.fs.mordor) stage = STAGE.TILE;
    else stage = state.dice.hunt ? STAGE.ROLL : STAGE.MOVED;
  }
  memory.task = newTask(id, face || null, stage);
  // what the map knows of the figure's region is ticked beforehand
  if (stage === STAGE.ROLL && mapUsable(state))
    memory.task.foes = huntersAt(state.map, state.map.fellowship);
  if (
    id === OPTION.ATTACK &&
    memory.seen.attack === undefined &&
    state.settings.mentor === MENTOR.FULL
  )
    memory.tell = "attack";
}
function cancelTask(state, memory) {
  memory.task = null;
}
const toggleTask = (key) => (state, memory) => {
  const holder = key in memory.task.foes ? memory.task.foes : memory.task;
  holder[key] = !holder[key];
};
// The Hunt roll: made by the app, or on the table with its successes.
function afterRoll(task) {
  task.stage = task.successes ? STAGE.TILE : STAGE.MOVED;
}
function rollForBot(state, memory) {
  rollHunt(state, memory, memory.task);
  afterRoll(memory.task);
}
function rolledOnTable(state, memory, value) {
  memory.task.rolls = [];
  memory.task.rerolls = [];
  memory.task.successes = +value;
  afterRoll(memory.task);
}
// Once the damage is settled, a Reveal icon makes the figure move; on the Mordor Track there is nowhere to move it.
const afterDamage = (state, task) =>
  (task.stage =
    task.reveal && !state.board.fs.mordor ? STAGE.REVEALED : STAGE.MOVED);
function changeCorruption(state, change) {
  state.board.corruption = clamp(
    state.board.corruption + change,
    STEP_LIMITS.corruption,
  );
}
// The tile drawn: a number, or "eye". A negative one heals.
function drewTile(state, memory, value) {
  const task = memory.task;
  task.damage = value === "eye" ? eyeDamage(state, memory, task) : +value;
  if (task.damage > 0) {
    task.stage = STAGE.DAMAGE;
    return;
  }
  if (task.damage < 0) changeCorruption(state, task.damage);
  afterDamage(state, task);
}
function changeDamage(state, memory, value) {
  memory.task.damage = clamp(memory.task.damage + +value, [0, TILE_LIMITS[1]]);
}
// The damage: all of it as Corruption, or a Companion ("gimli.2": who, and the level) with the rest as Corruption. When
// the Guide falls the rest waits, since the new Guide's ability can be used at once (rulebook, p. 42).
function takeCorruption(state, memory) {
  const task = memory.task;
  if (task.damage) {
    changeCorruption(state, task.damage);
    log(
      state,
      "La Comunidad recibe " +
        task.damage +
        " de Corrupción (" +
        state.board.corruption +
        "/" +
        CORRUPTION_TO_WIN +
        ").",
    );
  }
  afterDamage(state, task);
}
function loseCompanion(state, memory, value) {
  const task = memory.task;
  const [id, level] = value.split(".");
  if (memory.company[id] !== PLACE.WITH) return;
  const wasGuide = memory.guide === id;
  sendAway(state, memory, [id], PLACE.FALLEN);
  log(state, "Cae " + companionById(id).name + " para proteger el Anillo.");
  task.damage = Math.max(0, task.damage - +level);
  task.casualty = true;
  if (!task.damage || !wasGuide) takeCorruption(state, memory);
}
// Who leaves with the group being separated.
function toggleLeaving(state, memory, id) {
  const { leaving } = memory.task;
  if (leaving.includes(id)) leaving.splice(leaving.indexOf(id), 1);
  else if (memory.company[id] === PLACE.WITH) leaving.push(id);
}
// The Guide, and where everybody is.
function newGuide(state, memory, id) {
  chooseGuide(memory, id);
  log(state, "El Guía de la Comunidad es " + guideName(memory) + ".");
}
function askCompany(state, memory) {
  memory.askCompany = true;
}
function drawExtraTile(state, memory) {
  memory.task.extra = true;
  memory.task.stage = STAGE.TILE;
}
// The Fellowship has moved. Revealed, its figure goes to the `region` the player has said, if the app keeps the map.
function settleMove(state, memory, task, region) {
  const fs = state.board.fs;
  memory.fellowshipActed = true;
  if (fs.mordor) {
    if (!task.stop)
      memory.mordorStep = Math.min(MORDOR_STEPS, memory.mordorStep + 1);
    if (task.reveal) fs.revealed = true;
    log(
      state,
      "La Comunidad está en el paso " + memory.mordorStep + " de Mordor.",
    );
  } else if (task.reveal) {
    // without the region these are the player's to put right in the tracker
    if (!region)
      Object.assign(fs, {
        atStart: false,
        inFPSettlement: false,
        inStrongholdOrSea: false,
      });
    revealFellowship(state, region);
  } else {
    fs.progress = clamp(fs.progress + 1, STEP_LIMITS["fs.progress"]);
    log(
      state,
      "La Comunidad avanza sin ser descubierta (" + fs.progress + ").",
    );
  }
  memory.fpHunt++;
  notePlay(state, { side: SIDE.FP, what: PLAY.FELLOWSHIP, units: 0 });
}
// A battle still noted on the map has been fought on the table, not on the Battle page.
function settleBattle(state) {
  if (mapUsable(state) && state.map.battle) settledOnTable(state);
}
// What each option changes on the tracker and the map by itself, with the region or the nation the card has asked for; the
// rest is the player's to note.
const EFFECT = {
  [OPTION.MOVE]: settleMove,
  [OPTION.HIDE]: (state, memory) => {
    hideFellowship(state);
    memory.fellowshipActed = true;
  },
  [OPTION.SEPARATE]: (state, memory, task, region) => {
    sendAway(state, memory, task.leaving, PLACE.MAP);
    log(
      state,
      "Dejan la Comunidad: " +
        task.leaving.map((id) => companionById(id).name).join(", ") +
        ".",
    );
    if (region) putCompanions(state, task, region);
  },
  [OPTION.GANDALF]: (state, memory, task, region) => {
    memory.company.gandalf = PLACE.CHANGED;
    state.board.chars.gandalfWhite = true;
    takePlace(state, "gandalf", "gandalfWhite", region);
    log(state, "Entra en juego Gandalf el Blanco.");
  },
  [OPTION.ARAGORN]: (state, memory, task, region) => {
    memory.company.strider = PLACE.CHANGED;
    state.board.chars.aragorn = true;
    takePlace(state, "strider", "aragorn", region);
    log(state, "Trancos se convierte en Aragorn, Heredero de Isildur.");
  },
  [OPTION.POLITICS]: (state, memory, task, nation) => {
    if (nation) advanceByDie(state, nation);
  },
  [OPTION.ATTACK]: settleBattle,
};
// The action is done: its die is spent and the bot is next. `answer` is what the card has asked, if anything (on-map.js).
// The walk shown until now has been read, so it goes.
function taskDone(state, memory, answer) {
  const { task } = memory;
  if (task.id === OPTION.SEPARATE && !task.leaving.length) return;
  if (task.stage === STAGE.WAKE) {
    if (answer === task.wakes) companionWakes(state, task.wakes);
  } else {
    const where = taskChoices(state, memory).includes(answer) ? answer : null;
    EFFECT[task.id]?.(state, memory, task, where);
    if (task.stage === STAGE.WAKE) return; // one more question
  }
  if (task.face && memory.dice[task.face]) memory.dice[task.face]--;
  memory.task = null;
  memory.side = SIDE.SHADOW;
  boardChanged(state);
  abandonWalk(state);
}
// The bot's action has been carried out on the board: the player is next.
function botDone(state, memory) {
  openingBotDone(state, memory);
  settleBattle(state);
  memory.side = SIDE.FP;
  abandonWalk(state);
}
// The prepared opening: the next step of the player's action (after the last one bot is next), the one before, the
// way out of the script and the card that says it is over.
function openingNext(state, memory) {
  if (openingBeat(state, memory, 1)) abandonWalk(state);
}
function openingBack(state, memory) {
  openingBeat(state, memory, -1);
}
function openingLeave(state) {
  leaveOpening(state);
}
function openingTold(state, memory) {
  if (memory.opening) memory.opening.ended = "";
}
// No more rounds: the battle walked last is closed, with its walk done, so what follows it comes next.
function battleOver(state) {
  stopBattle(state, "La batalla ha terminado.");
}
// The order of play set by hand, when the mentor and the table disagree.
function swapSide(state, memory) {
  memory.side = memory.side === SIDE.FP ? SIDE.SHADOW : SIDE.FP;
}
// Entering Mordor (Phase 2), when the app does not know where the figure is; with the map, the page's own button does it.
function enterMordor(state, memory) {
  entersMordor(state);
  memory.mordorStep = 0;
}
// Declaring in a City or Stronghold of the player's (Phase 2), when the app does not know where the figure is: the counter
// goes to 0 and 1 Corruption is healed. With the map the player says the region, and the engine does the rest.
function declared(state) {
  if (declaredNow(state)) return;
  state.map.declared = state.turn;
  const fs = state.board.fs;
  Object.assign(fs, {
    atStart: fs.atStart && !fs.progress,
    progress: 0,
    inFPSettlement: true,
  });
  changeCorruption(state, -1);
  boardChanged(state);
  log(
    state,
    "Declaras la Comunidad en una plaza tuya y curas 1 de Corrupción.",
  );
}
function mordorIdle(state, memory) {
  memory.fellowshipActed = true;
  changeCorruption(state, 1);
  log(state, "La Comunidad no se ha movido en Mordor: +1 de Corrupción.");
}
// Whether the Fellowship has reached the Crack of Doom with the Ring's bearers still themselves: the player wins.
export const ringDestroyed = (state, memory) =>
  state.board.fs.mordor &&
  memory.mordorStep >= MORDOR_STEPS &&
  state.board.corruption < CORRUPTION_TO_WIN;
export const MENTOR_ACTIONS = {
  next: nextLesson,
  back: previousLesson,
  skip: skipLessons,
  told: conceptTold,
  die: changeDie,
  roll: rollDice,
  diceDone,
  diceAgain,
  ring: useRing,
  choose: chooseOption,
  cancel: cancelTask,
  stronghold: toggleTask("stronghold"),
  army: toggleTask("army"),
  nazgul: toggleTask("nazgul"),
  crebain: toggleTask("crebain"),
  reveal: toggleTask("reveal"),
  stop: toggleTask("stop"),
  huntRoll: rollForBot,
  huntHits: rolledOnTable,
  tile: drewTile,
  damage: changeDamage,
  corruption: takeCorruption,
  companion: loseCompanion,
  leaves: toggleLeaving,
  guide: newGuide,
  askCompany,
  place: (state, memory, value) => placeCompanion(memory, value),
  companyPlaced,
  extraTile: drawExtraTile,
  done: taskDone,
  botDone,
  openingNext,
  openingBack,
  openingLeave,
  openingTold,
  openingAnswers: (state, memory, value, { giveAnswer }) =>
    answerByScript(state, giveAnswer),
  outcome: settleOutcome,
  battleOver,
  swapSide,
  enterMordor,
  declared,
  mordorIdle,
};
// Actions on the action being guided: a stale button does nothing once there is none.
const NEEDS_TASK = new Set([
  "stronghold",
  "army",
  "nazgul",
  "crebain",
  "reveal",
  "stop",
  "huntRoll",
  "huntHits",
  "tile",
  "damage",
  "corruption",
  "companion",
  "leaves",
  "extraTile",
  "done",
]);
// The ordinary turn's buttons: using one is doing something else than the prepared opening says.
const LEAVES_OPENING = new Set([
  "choose",
  "cancel",
  "ring",
  "die",
  "roll",
  "swapSide",
]);
// `page`: what the page lends the mentor, the function that gives an answer to the bot as its buttons do.
export function mentorAct(state, action, value = "", page = {}) {
  if (!Object.hasOwn(MENTOR_ACTIONS, action)) return;
  const memory = openMemory(state);
  if (NEEDS_TASK.has(action) && !memory.task) return;
  if (LEAVES_OPENING.has(action)) leaveOpening(state);
  MENTOR_ACTIONS[action](state, memory, value, page);
}
