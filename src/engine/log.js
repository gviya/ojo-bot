// The game log kept in the state.
import { LOG_CAP } from "./constants.js";

// An entry about something the rules make happen by themselves, which the player has to do on the table too
// (engine/consequences.js, track.js): the walkthrough shows those of the last action (ui/walkthrough.js).
export const NEWS = { news: true };

export function log(state, text, extra) {
  state.log.push({ text, turn: state.turn, ...extra });
  if (state.log.length > LOG_CAP) state.log.shift();
}
