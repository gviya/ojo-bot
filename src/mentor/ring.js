// The player's Elven Rings: a die becomes another face (never Will of the West), and the ring goes to the Shadow.
import { STEP_LIMITS, log } from "../engine/index.js";
import { FP_FACE, FP_FACE_NAME } from "../engine/fp-dice.js";

// Spend a ring on a die: `from` and `to` are faces. Nothing happens when the rules do not allow it.
export function spendRing(state, memory, from, to) {
  if (!memory.rings || memory.ringUsed || !memory.dice[from]) return;
  if (!(to in memory.dice) || to === FP_FACE.WEST) return;
  memory.dice[from]--;
  memory.dice[to]++;
  memory.rings--;
  memory.ringUsed = true;
  state.board.rings = Math.min(STEP_LIMITS.rings[1], state.board.rings + 1);
  state.playable = {}; // a change to the board may make a card playable or not
  log(
    state,
    "Usas un Anillo Élfico: un dado de " +
      FP_FACE_NAME[from] +
      " pasa a " +
      FP_FACE_NAME[to] +
      ". La Sombra recibe el Anillo.",
  );
}
