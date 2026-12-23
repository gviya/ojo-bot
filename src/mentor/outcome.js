// What a battle or a march has left behind: a siege, or a Settlement that changes hands. With the app's map in use both
// are read off it; without it the player says so, the Victory Points go to the tracker and the idea that explains it is
// told (ref/lessons.js).
import { STEP_LIMITS, log } from "../engine/index.js";

const CITY = 1,
  STRONGHOLD = 2;
const PLACES = { [CITY]: "una Ciudad", [STRONGHOLD]: "un Baluarte" };
const points = (count) =>
  count === 1 ? "1 Punto de Victoria" : count + " Puntos de Victoria";
const captured = (field, tell, label, who) =>
  [CITY, STRONGHOLD].map((value) => ({
    id: tell + value,
    tell,
    field,
    change: value,
    label: label + " " + PLACES[value],
    text: who + " " + PLACES[value] + ": +" + points(value) + ".",
  }));
// A button each: `tell` is the idea it explains, `field` the points it changes.
export const OUTCOMES = [
  { id: "siege", tell: "siege", label: "Empieza un asedio" },
  ...captured("shadowVP", "lost", "La Sombra conquista", "La Sombra conquista"),
  ...captured("fpVP", "taken", "Conquisto yo", "Los Pueblos Libres conquistan"),
];
export function settleOutcome(state, memory, id) {
  const outcome = OUTCOMES.find((entry) => entry.id === id);
  if (!outcome) return;
  memory.tell = outcome.tell;
  if (!outcome.field) return;
  const [min, max] = STEP_LIMITS[outcome.field];
  const { board } = state;
  board[outcome.field] = Math.min(
    max,
    Math.max(min, board[outcome.field] + outcome.change),
  );
  log(state, outcome.text);
}
