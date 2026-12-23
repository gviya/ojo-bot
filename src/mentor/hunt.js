// The Hunt for the Ring as the mentor plays it out: the roll and its odds, the tile, and advice on the damage.
import * as engine from "../engine/index.js";

const CORRUPTION_WORRY = 5; // above this after the damage, a Companion is the cheaper price
const CORRUPTION_LOSES = 12;

// The lowest roll that finds the Fellowship.
export const huntTarget = (memory, crebain = false) =>
  engine.huntTarget(memory.fpHunt, crebain);
// The chance, from 0 to 1, that a roll finds the Fellowship.
export const huntChance = (
  state,
  memory,
  { foes = {}, crebain = false } = {},
) =>
  engine.huntOdds(
    engine.huntDice(state),
    huntTarget(memory, crebain),
    engine.rerollsFor(foes),
  );
// Rolls for the bot and writes the dice and the successes on the task.
export function rollHunt(state, memory, task) {
  const { rolls, again, hits } = engine.rollHunt(
    engine.huntDice(state),
    huntTarget(memory, task.crebain),
    engine.rerollsFor(task.foes),
  );
  Object.assign(task, { rolls, rerolls: again, successes: hits });
}
// What an Eye tile does: the successes rolled; in Mordor, every die in the Hunt Box; nothing for an extra tile.
export function eyeDamage(state, memory, task) {
  if (task.extra) return 0;
  if (state.board.fs.mordor) return state.dice.hunt + memory.fpHunt;
  return task.successes;
}
// Whether the mentor would take the damage as Corruption ("ring") or lose a Companion ("companion"), and why. Past
// CORRUPTION_WORRY it is the mentor's own advice ("tip"), not a rule.
export function damageAdvice(state, damage) {
  const { corruption, fs } = state.board;
  const after = corruption + damage;
  if (!fs.companions)
    return {
      choice: "ring",
      tip: false,
      why: "Ya no quedan Compañeros: solo puedes sumar Corrupción.",
    };
  if (after >= CORRUPTION_LOSES)
    return {
      choice: "companion",
      tip: false,
      why:
        "Si sumas " +
        damage +
        " de Corrupción llegas a " +
        after +
        " y pierdes la partida. Necesitas perder a un Compañero.",
    };
  if (after > CORRUPTION_WORRY || damage >= 3)
    return {
      choice: "companion",
      tip: true,
      why:
        "Te quedarías con " +
        after +
        " de Corrupción, y para Mordor te conviene llegar con poca. Un Compañero absorbe tanto daño como su Nivel: lo pone en su carta.",
    };
  return {
    choice: "ring",
    tip: true,
    why:
      "Te quedarías con " +
      after +
      " de Corrupción: todavía es poco, y 1 punto se cura declarando la Comunidad en una Ciudad o un Baluarte tuyo. Guarda a los Compañeros para cuando el golpe sea peor.",
  };
}
