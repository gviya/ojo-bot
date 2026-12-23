// Whose action it is in Phase 5 and how many Action dice the player has left (state.turns), so that the app knows when
// the bot may pass and who goes next. Rulebook, pages 18 to 21: the two players take turns, the Free Peoples first; only
// the one with fewer unused dice may pass; when one has none left, the other does the rest of its actions in a row.
// The bot's dice are the app's own (state.dice). The player's are counted here, one less for each action
// (ui/handlers.js), and kept by their result too when the player wants (settings.fpDice), or they come from the mentor,
// which knows them one by one (mentor/state.js).
import { DIE_STATE, PHASE } from "./constants.js";
import {
  FP_FACE,
  countFpDice,
  fpDiceWords,
  noFpDice,
  rollFpDice,
} from "./fp-dice.js";
import { log } from "./log.js";
import { SIDE } from "./map.js";

const BASE_FP_DICE = 4;
export const MAX_FP_DICE = 6;
// settings.fpDice, what the app keeps of the player's dice: COUNT how many are left, NOTED the results they tell it,
// ROLLED the ones it rolls for them at the start of the actions.
export const FP_DICE = { COUNT: "count", NOTED: "noted", ROLLED: "rolled" };
// The dice the player rolls this turn. A Character gives its die from the turn after it enters play, so the count is
// taken once, when Phase 5 begins; the player can correct it.
export const fpDiceCount = (state) =>
  BASE_FP_DICE +
  (state.board.chars.aragorn ? 1 : 0) +
  (state.board.chars.gandalfWhite ? 1 : 0);
// The bot's unused dice, with the one it has set aside for a minion.
export const botDice = (state) =>
  state.dice.pool.filter(
    (die) =>
      die.status === DIE_STATE.AVAIL || die.status === DIE_STATE.RESERVED,
  ).length;
// Whose action comes next, given both sides' unused dice and whose turn it would be; null when nobody has any left.
export function whoActs(fp, shadow, side) {
  if (!fp && !shadow) return null;
  if (!fp) return SIDE.SHADOW;
  if (!shadow) return SIDE.FP;
  return side;
}

const newTurns = (state) => ({
  turn: state.turn,
  side: SIDE.FP,
  dice: fpDiceCount(state), // the player's unused Action dice
  faces: null, // the same by their result ({character: 2, …}, fp-dice.js), when the app knows them
  die: null, // the result the player acts with now, once they have said
  west: null, // the Wills of the West among them, when the app knows
  inHunt: 0, // the player's dice in the Hunt Box, one for each move of the Fellowship
  exact: false, // the mentor keeps the count, so a 0 is a 0
  search: null, // The bot's last roll for the Hunt (engine/fellowship.js), shown until the player's action is over
});
const counts = (state) =>
  state.settings.dice && state.phase === PHASE.P5 && state.dice.pool.length > 0;
// The count as it stands, or null when there is none: the bot's dice are rolled on the table, or it is not Phase 5.
export const turnsNow = (state) =>
  counts(state) && state.turns?.turn === state.turn ? state.turns : null;
// Open the count when Phase 5 begins. `known` is what somebody else knows of it (the mentor).
export function keepTurns(state, known = null) {
  if (!counts(state)) return;
  if (state.turns?.turn !== state.turn) {
    state.turns = newTurns(state);
    // the mentor rolls them on its own card
    if (state.settings.fpDice === FP_DICE.ROLLED && !known && mentorOff(state))
      rollFaces(state);
  }
  Object.assign(state.turns, known);
}
const mentorOff = ({ settings }) => settings.mentor === "off";

// ---- The player's dice by their result

// The results the player says are left: how many dice, and how many Wills of the West, follow from them.
export function setFaces(state, faces) {
  const turns = turnsNow(state);
  if (!turns) return;
  turns.faces = { ...noFpDice(), ...faces };
  turns.dice = countFpDice(turns.faces);
  turns.west = turns.faces[FP_FACE.WEST];
  if (!turns.faces[turns.die]) turns.die = null;
  // with one result left there is nothing to choose
  const left = Object.keys(turns.faces).filter((face) => turns.faces[face]);
  if (left.length === 1) [turns.die] = left;
}
export function rollFaces(state) {
  setFaces(state, rollFpDice(fpDiceCount(state)));
  log(
    state,
    "La aplicación tira tus dados: " + fpDiceWords(turnsNow(state).faces) + ".",
  );
}
// The results are no longer known: only how many dice are left.
export function forgetFaces(state) {
  const turns = turnsNow(state);
  if (turns) Object.assign(turns, { faces: null, die: null });
}
// The result the player acts with; none, or one they do not have, takes the choice back.
export function chooseDie(state, face) {
  const turns = turnsNow(state);
  if (turns) turns.die = turns.faces?.[face] ? face : null;
}
export function sideToAct(state) {
  const turns = turnsNow(state);
  return turns && whoActs(turns.dice, botDice(state), turns.side);
}
// Whether a side may pass now: only with fewer unused dice than the other (page 19). Null when the app does not know.
export function mayPass(state, side) {
  const turns = turnsNow(state);
  if (!turns) return null;
  const bot = botDice(state);
  return side === SIDE.FP ? turns.dice < bot : bot < turns.dice;
}
// The player's action is over: it has cost a die, or they have passed.
export function fpActed(state, { passed = false } = {}) {
  const turns = turnsNow(state);
  if (!turns) return;
  if (!passed) {
    const { faces, die } = turns;
    if (faces && die) {
      turns.die = null;
      setFaces(state, { ...faces, [die]: faces[die] - 1 });
    } else {
      // a die has gone and nobody has said which
      forgetFaces(state);
      turns.dice = Math.max(0, turns.dice - 1);
    }
  }
  turns.side = SIDE.SHADOW;
  turns.search = null;
}
export function botActed(state) {
  const turns = turnsNow(state);
  if (turns) turns.side = SIDE.FP;
}
// The order of play and the count set by hand, when the app and the table disagree.
export function setSide(state, side) {
  const turns = turnsNow(state);
  if (turns) turns.side = side;
}
export function setFpDice(state, dice) {
  const turns = turnsNow(state);
  if (!turns) return;
  forgetFaces(state);
  turns.dice = Math.min(MAX_FP_DICE, Math.max(0, dice));
}
// The Wills of the West the player has not used, or null when the app does not know. An Elven Ring cannot make one, so
// once there is none there will be none for the rest of the turn.
export function westLeft(state) {
  const turns = turnsNow(state);
  if (!turns) return null;
  return turns.dice === 0 ? 0 : turns.west;
}
export function noWestLeft(state) {
  const turns = turnsNow(state);
  if (turns) turns.west = 0;
}
// Whether the player took a die back from the Hunt Box at the start of this turn, for they moved the Fellowship in the
// last one: true, false, or null when the app cannot tell (they may have moved it without saying so).
export function tookHuntDieBack(state) {
  const { turns } = state;
  if (turns?.turn !== state.turn - 1) return null;
  if (turns.inHunt > 0) return true;
  return turns.exact ? false : null;
}
