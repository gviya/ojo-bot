// The player's Action dice by their result. The app keeps them when the player tells it what they rolled or has it roll
// for them (turns.js), and so does the mentor (mentor/state.js). Rulebook, table of the Action dice (pages 20 and 21).
import { randomBelow } from "./random.js";

// The faces of a Free Peoples die, with the names the screen shows. Two of the six sides show Character.
export const FP_FACE = {
  CHARACTER: "character",
  MUSTER: "muster",
  ARMY_MUSTER: "armyMuster",
  EVENT: "event",
  WEST: "west",
};
export const FP_FACE_NAME = {
  [FP_FACE.CHARACTER]: "Personaje",
  [FP_FACE.MUSTER]: "Alistar",
  [FP_FACE.ARMY_MUSTER]: "Alistar/Ejército",
  [FP_FACE.EVENT]: "Evento",
  [FP_FACE.WEST]: "Voluntad del Oeste",
};
const DIE_SIDES = [
  FP_FACE.CHARACTER,
  FP_FACE.CHARACTER,
  FP_FACE.MUSTER,
  FP_FACE.ARMY_MUSTER,
  FP_FACE.EVENT,
  FP_FACE.WEST,
];
export const noFpDice = () =>
  Object.fromEntries(Object.values(FP_FACE).map((face) => [face, 0]));
export function rollFpDice(count) {
  const dice = noFpDice();
  for (let i = 0; i < count; i++)
    dice[DIE_SIDES[randomBelow(DIE_SIDES.length)]]++;
  return dice;
}
export const countFpDice = (dice) =>
  Object.values(dice).reduce((sum, count) => sum + count, 0);
// "2 × Personaje, 1 × Evento"
export const fpDiceWords = (dice) =>
  Object.entries(dice)
    .filter(([, count]) => count)
    .map(([face, count]) => count + " × " + FP_FACE_NAME[face])
    .join(", ");

// What the player can do on the map with an action, and the results that pay for it.
export const FP_DEED = {
  FELLOWSHIP: "fellowship", // move it, or hide it
  MOVE: "move",
  ATTACK: "attack",
  MUSTER: "muster",
  POLITICS: "politics",
  COMPANIONS: "companions",
};
const { CHARACTER, MUSTER, ARMY_MUSTER, WEST } = FP_FACE;
const PAYS = {
  [FP_DEED.FELLOWSHIP]: [CHARACTER, WEST],
  [FP_DEED.MOVE]: [ARMY_MUSTER, CHARACTER, WEST],
  [FP_DEED.ATTACK]: [ARMY_MUSTER, CHARACTER, WEST],
  [FP_DEED.MUSTER]: [MUSTER, ARMY_MUSTER, WEST],
  [FP_DEED.POLITICS]: [MUSTER, ARMY_MUSTER, WEST],
  [FP_DEED.COMPANIONS]: [CHARACTER, WEST],
};
// Whether a result pays for an action; when the app does not know the result (null), any may.
export const paysFor = (face, deed) => !face || PAYS[deed].includes(face);
// A Character result moves or attacks with one army only, which must have a Leader or a Character with it.
export const asksForLeader = (face) => face === CHARACTER;
