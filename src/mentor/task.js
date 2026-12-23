// The action the mentor is guiding (state.mentor.task). Moving the Fellowship has stages, since the Hunt follows it; every
// other action has the single stage DO, but for a question about the Companions who have just been separated.
import { HUNT_DICE_MAX, REROLLS_MAX } from "../engine/hunt.js";
import { FP_NATIONS } from "../engine/index.js";
import { COMPANIONS } from "./company.js";

export const STAGE = {
  DO: "do", // the steps of the action, then Done
  ROLL: "roll", // the Hunt roll
  TILE: "tile", // the Hunt tile drawn from the bag
  DAMAGE: "damage", // who takes the damage
  REVEALED: "revealed", // the figure moves to where the Fellowship is
  MOVED: "moved", // nothing else happens: the counter advances
  WAKE: "wake", // the Companions have arrived: may one of them activate the nation?
};
export const OPTION = {
  HIDE: "hide",
  MOVE: "move",
  GANDALF: "gandalf",
  ARAGORN: "aragorn",
  POLITICS: "politics",
  RECRUIT: "recruit",
  ARMY: "army",
  ATTACK: "attack",
  DRAW: "draw",
  CARD: "card",
  SEPARATE: "separate",
  COMPANIONS: "companions",
  PASS: "pass",
  SKIP: "skip",
};
export const TILE_LIMITS = [-2, 20]; // a special tile heals 2; an Eye in Mordor counts every die in the Hunt Box
const DIE_SIDES = 6;
export const newTask = (id, face, stage) => ({
  id,
  face,
  stage,
  // what gives the Shadow a reroll in the figure's region, and Flocks of Crebain discarded for +1
  foes: { stronghold: false, army: false, nazgul: false },
  crebain: false,
  rolls: [],
  rerolls: [],
  successes: 0,
  reveal: false, // the tile shows the Reveal icon
  stop: false, // the tile shows the Stop icon (Mordor)
  damage: 0,
  extra: false, // a second tile, for passing through a Shadow Stronghold
  casualty: false, // a Companion has already fallen to this damage
  leaving: [], // the Companions who are separated together
  wakes: "", // the nation their cards may let them activate
});
const among = (values, value) => Object.values(values).includes(value);
const clamp = (value, min, max) =>
  Number.isInteger(value) ? Math.min(max, Math.max(min, value)) : 0;
const cleanRolls = (rolls, max) =>
  (Array.isArray(rolls) ? rolls : [])
    .slice(0, max)
    .map((roll) => clamp(roll, 1, DIE_SIDES) || 1);
// A saved task brought back to what newTask writes, or null; `faces` holds the Free Peoples die faces.
export function cleanTask(saved, faces) {
  if (!saved || typeof saved !== "object") return null;
  if (!among(OPTION, saved.id) || !among(STAGE, saved.stage)) return null;
  if (saved.face != null && !Object.hasOwn(faces, saved.face)) return null;
  const wakes = FP_NATIONS.includes(saved.wakes) ? saved.wakes : "";
  if (saved.stage === STAGE.WAKE && !wakes) return null;
  const task = newTask(saved.id, saved.face ?? null, saved.stage);
  for (const key in task.foes) task.foes[key] = saved.foes?.[key] === true;
  for (const key of ["crebain", "reveal", "stop", "extra", "casualty"])
    task[key] = saved[key] === true;
  task.rolls = cleanRolls(saved.rolls, HUNT_DICE_MAX);
  task.rerolls = cleanRolls(saved.rerolls, REROLLS_MAX);
  task.successes = clamp(saved.successes, 0, HUNT_DICE_MAX);
  task.damage = clamp(saved.damage, ...TILE_LIMITS);
  task.leaving = COMPANIONS.map(({ id }) => id).filter((id) =>
    (saved.leaving ?? []).includes(id),
  );
  task.wakes = wakes;
  return task;
}
