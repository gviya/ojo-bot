// The plays of both sides as they are made on the board copy: state.map.plays = [{turn, side, what, from, to, units}], the
// oldest first. An army that moves, leaves a battle or advances after it, an attack when it begins, the units mustered in
// a region and each step of the Fellowship. What the player only puts right on the map is not a play. The reader of plays
// (engine/reader.js) looks at them; the bot's decisions do not.
export const PLAY = {
  MOVE: "move",
  RETREAT: "retreat",
  ADVANCE: "advance",
  ATTACK: "attack",
  MUSTER: "muster",
  FELLOWSHIP: "fellowship",
};
export const PLAYS_KEPT = 60;
// `from` and `to` are places, null when the play has none. Figures mustered one by one in a region are one play.
export function notePlay(state, { side, what, from = null, to = null, units }) {
  const { plays } = state.map;
  const last = plays.at(-1);
  if (
    what === PLAY.MUSTER &&
    last?.what === what &&
    last.turn === state.turn &&
    last.side === side &&
    last.to === to
  ) {
    last.units += units;
    return;
  }
  plays.push({ turn: state.turn, side, what, from, to, units: units ?? 0 });
  plays.splice(0, plays.length - PLAYS_KEPT);
}
