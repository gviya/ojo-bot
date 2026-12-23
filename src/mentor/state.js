// The learning game's memory (state.mentor): which lessons were seen and where the lesson stands, the player's Action
// dice this turn, whose action it is and the action being guided. Null until the mentor is first used.
import {
  FP_FACE,
  FP_FACE_NAME,
  countFpDice,
  noFpDice,
  rollFpDice,
} from "../engine/fp-dice.js";
import { MAX_FP_DICE, fpDiceCount, keepTurns } from "../engine/turns.js";
import {
  FIRST_GUIDE,
  cleanCompany,
  cleanGuide,
  newCompany,
} from "./company.js";
import { cleanTask } from "./task.js";

export const MENTOR = { FULL: "full", TIPS: "tips", OFF: "off" };
// The mentor looks after the player's side of the game: it is on, and the app keeps what it needs to advise.
export const mentorOn = ({ settings }) =>
  settings.mentor !== MENTOR.OFF && settings.dice && settings.tracker;
export const SIDE = { FP: "fp", SHADOW: "shadow" };
const FP_RINGS = 3;
export const MORDOR_STEPS = 5; // moves from the start of the Mordor Track to the Crack of Doom

// What the mentor knows about one turn.
const newTurnMemory = (turn) => ({
  turn,
  dice: noFpDice(),
  diceReady: false, // the player has said what they rolled
  side: SIDE.FP,
  fpHunt: 0, // the player's dice in the Hunt Box: one per Fellowship move this turn
  fellowshipActed: false, // moved or hidden this turn (asked at the end of a turn in Mordor)
  ringUsed: false,
  task: null, // the action being guided (mentor/task.js)
});
// The prepared opening (mentor/opening.js): the action of the turn it is at and the step of it, how it ended, and the
// board when the player's action began (opening-board.js).
export const newOpening = () => ({
  on: true,
  action: 0,
  beat: 0,
  ended: "",
  mark: null,
});
const newMemory = (turn) => ({
  lesson: { key: "", index: 0 },
  seen: {}, // lesson group or concept id → the turn it was finished in
  rings: FP_RINGS, // the player's unused Elven Rings
  mordorStep: 0,
  company: newCompany(), // where each Companion is (mentor/company.js)
  guide: FIRST_GUIDE, // the Guide's id; empty while the player has to choose another
  askCompany: false, // the player is saying where everybody is
  tell: "", // the idea of CONCEPTS the player has asked for, told before anything else
  opening: null,
  ...newTurnMemory(turn),
});
// The memory as it stands for the current turn, without changing the state: a new turn starts with nothing rolled.
export function mentorMemory(state) {
  const memory = state.mentor || newMemory(state.turn);
  return memory.turn === state.turn
    ? memory
    : {
        ...memory,
        opening: memory.opening && { ...memory.opening, action: 0, beat: 0 },
        ...newTurnMemory(state.turn),
      };
}
// The same memory, kept in the state so that it can be changed.
export function openMemory(state) {
  state.mentor = mentorMemory(state);
  return state.mentor;
}
export const diceLeft = (memory) => countFpDice(memory.dice);
export const rollFPDice = (state) => rollFpDice(fpDiceCount(state));
// What the mentor knows of the turn, for whoever asks whose action it is (engine/turns.js): nothing until the player
// has said what they rolled.
export function tellTurns(state) {
  const memory = mentorMemory(state);
  keepTurns(
    state,
    memory.diceReady
      ? {
          side: memory.side,
          dice: diceLeft(memory),
          west: memory.dice[FP_FACE.WEST],
          inHunt: memory.fpHunt,
          exact: true,
        }
      : null,
  );
}
const clamp = (value, max) =>
  Number.isInteger(value) ? Math.min(max, Math.max(0, value)) : 0;
const isObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const OPENING_ACTIONS = 9; // a turn's rows in the script, whoever acts in them
const OPENING_BEATS = 9;
const OPENING_ENDINGS = ["", "finished", "left"];
function cleanOpening(saved) {
  if (!isObject(saved)) return null;
  return {
    on: saved.on === true,
    action: clamp(saved.action, OPENING_ACTIONS),
    beat: clamp(saved.beat, OPENING_BEATS),
    ended: OPENING_ENDINGS.includes(saved.ended) ? saved.ended : "",
    mark: Number.isInteger(saved.mark) ? saved.mark : null,
  };
}
// A saved memory brought back to what this module writes; anything else starts afresh.
export function cleanMemory(saved, turn) {
  if (!isObject(saved)) return null;
  const memory = newMemory(turn);
  if (isObject(saved.lesson))
    memory.lesson = {
      key: String(saved.lesson.key),
      index: clamp(saved.lesson.index, 99),
    };
  if (isObject(saved.seen))
    for (const [id, seenTurn] of Object.entries(saved.seen))
      if (/^\w+$/.test(id)) memory.seen[id] = clamp(seenTurn, 99);
  memory.rings = clamp(saved.rings, FP_RINGS);
  memory.mordorStep = clamp(saved.mordorStep, MORDOR_STEPS);
  memory.company = cleanCompany(saved.company);
  memory.guide = cleanGuide(saved.guide);
  memory.askCompany = saved.askCompany === true;
  memory.tell = /^[a-z]+$/i.test(saved.tell) ? saved.tell : "";
  memory.opening = cleanOpening(saved.opening);
  if (saved.turn !== turn && memory.opening)
    Object.assign(memory.opening, { action: 0, beat: 0 });
  if (saved.turn !== turn || !isObject(saved.dice)) return memory;
  for (const face of Object.values(FP_FACE))
    memory.dice[face] = clamp(saved.dice[face], MAX_FP_DICE);
  memory.diceReady = saved.diceReady === true;
  memory.side = saved.side === SIDE.SHADOW ? SIDE.SHADOW : SIDE.FP;
  memory.fpHunt = clamp(saved.fpHunt, MAX_FP_DICE);
  memory.fellowshipActed = saved.fellowshipActed === true;
  memory.ringUsed = saved.ringUsed === true;
  memory.task = cleanTask(saved.task, FP_FACE_NAME);
  return memory;
}
