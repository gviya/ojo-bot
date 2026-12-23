// The Hunt for the Ring (rulebook, pages 40 and 41): how many dice the bot rolls when the Fellowship moves, what finds
// it and how many failed dice it rolls again. The mentor guides it box by box (mentor/hunt.js); in an ordinary game
// engine/fellowship.js does it all at once.
import { REGIONS } from "../ref/map.js";
import { CARD } from "./constants.js";
import { SIDE, controller } from "./map.js";
import { randomBelow } from "./random.js";
import { hasArmyOf, nazgulIn } from "./sense.js";
import { onTable } from "./triggers.js";

export const HUNT_DICE_MAX = 5;
export const REROLLS_MAX = 3;
const SUCCESS = 6;
const ALWAYS_FAILS = 1; // a 1 is a failure whatever the modifiers

export const huntDice = (state) => Math.min(HUNT_DICE_MAX, state.dice.hunt);
// The lowest roll that finds the Fellowship: 6, less one for each of the player's dice in the Hunt Box and for Flocks of
// Crebain discarded before the roll.
export const huntTarget = (inHunt, crebain = false) =>
  Math.max(ALWAYS_FAILS + 1, SUCCESS - inHunt - (crebain ? 1 : 0));
export const crebainOnTable = (state) => onTable(state, CARD.FLOCKS_OF_CREBAIN);
// What gives the bot a failed die to roll again in the region of the Ring-bearers' figure.
export const huntersAt = (map, id) => ({
  stronghold:
    REGIONS[id].site === "stronghold" && controller(map, id) === SIDE.SHADOW,
  army: hasArmyOf(map, id, SIDE.SHADOW),
  nazgul: nazgulIn(map, id, { witchKing: true }) > 0,
});
// How many it may roll again for them.
export const rerollsFor = (hunters) =>
  Object.values(hunters).filter(Boolean).length;
const rollDice = (count) =>
  Array.from({ length: count }, () => randomBelow(SUCCESS) + 1);
// Every die, then one failed die again for each re-roll: {rolls, again, hits}.
export function rollHunt(dice, target, rerolls) {
  const hits = (rolls) => rolls.filter((roll) => roll >= target).length;
  const rolls = rollDice(dice);
  const again = rollDice(Math.min(dice - hits(rolls), rerolls));
  return { rolls, again, hits: hits(rolls) + hits(again) };
}
// The chance, from 0 to 1, that a roll finds the Fellowship.
export function huntOdds(dice, target, rerolls) {
  const miss = (target - 1) / SUCCESS;
  return 1 - miss ** (dice + Math.min(dice, rerolls));
}
