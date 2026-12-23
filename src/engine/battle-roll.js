// The dice of a Combat round when the player has the app roll them, for both sides at once: state.walk.rolled = {first,
// again, add}. `first` and `again` (the Leader re-roll) are {shadow: [rolls], fp: [rolls]}, null until they are rolled, and
// `add` holds what a Combat card adds to each die of a side in each of them. A 6 always hits and a 1 always misses,
// whatever is added (rulebook, page 29). Each round is a walk of its own, so the dice go with it.
import { battleDice } from "./battle-plan.js";
import { log } from "./log.js";
import { SIDE } from "./map.js";
import { randomBelow } from "./random.js";

export const COMBAT_ROLL = { FIRST: "first", AGAIN: "again" };
const { FIRST, AGAIN } = COMBAT_ROLL;
const SIDES = [SIDE.SHADOW, SIDE.FP];
export const MOST_ADDED = 3;
const DIE_SIDES = 6;
const nothing = () => ({ [SIDE.SHADOW]: 0, [SIDE.FP]: 0 });
const lands = (roll, add, target) =>
  roll === DIE_SIDES || (roll !== 1 && roll + add >= target);
const diceNow = (state) => battleDice(state, state.map, state.walk.battleRound);

// What each side has rolled, die by die, and its hits: {shadow, fp}, each {first: [{roll, hit}], again, hits, misses}; null
// when the app has not rolled.
export function combatRolls(state) {
  const { rolled } = state.walk ?? {};
  const dice = rolled && diceNow(state);
  if (!dice) return null;
  const read = (which, side) =>
    (rolled[which]?.[side] ?? []).map((roll) => ({
      roll,
      hit: lands(roll, rolled.add[which][side], dice[side].hits),
    }));
  return Object.fromEntries(
    SIDES.map((side) => {
      const first = read(FIRST, side);
      const again = read(AGAIN, side);
      return [
        side,
        {
          first,
          again,
          hits: [...first, ...again].filter(({ hit }) => hit).length,
          misses: first.filter(({ hit }) => !hit).length,
        },
      ];
    }),
  );
}
const roll = (count) =>
  Array.from({ length: count }, () => randomBelow(DIE_SIDES) + 1);
// The Combat roll or, after it, the misses that the Leadership of each side rolls again.
export function rollCombat(state, which) {
  const { walk } = state;
  const dice = diceNow(state);
  if (!dice) throw new Error("no hay una batalla en el mapa");
  if (which === FIRST)
    walk.rolled = {
      first: Object.fromEntries(
        SIDES.map((side) => [side, roll(dice[side].dice)]),
      ),
      again: null,
      add: { [FIRST]: nothing(), [AGAIN]: nothing() },
    };
  else {
    const before = combatRolls(state);
    if (!before || walk.rolled.again)
      throw new Error("no hay dados que repetir");
    walk.rolled.again = Object.fromEntries(
      SIDES.map((side) => [
        side,
        roll(Math.min(before[side].misses, dice[side].again.lo)),
      ]),
    );
  }
  const words = (side) => walk.rolled[which][side].join(", ") || "nada";
  log(
    state,
    (which === FIRST ? "Tirada de Combate" : "Repetición del Líder") +
      ": el Ojo, " +
      words(SIDE.SHADOW) +
      "; tú, " +
      words(SIDE.FP) +
      ".",
  );
}
// A card adds to every die of a side in a roll, or takes from it.
export function addToRoll(state, which, side, by) {
  const add = state.walk?.rolled?.add[which];
  if (!add || !(side in add)) throw new Error("tirada no válida");
  add[side] = Math.max(-MOST_ADDED, Math.min(MOST_ADDED, add[side] + by));
}
