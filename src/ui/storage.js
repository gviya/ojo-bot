// localStorage that never throws, the options kept between games, and a save file parsed and migrated.
import * as engine from "../game.js";
import { STORAGE_KEY } from "./constants.js";
import { parseJSONOr } from "./dom.js";

export function storageGet(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
// false when storage is full, blocked or unavailable: the game goes on in memory.
export function storageSet(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}
// The New game options as last chosen, and what the player has told the app once (Saruman's Leadership).
export const storedOptions = () =>
  parseJSONOr(storageGet(STORAGE_KEY.OPTIONS) || "{}", {});
export const rememberOptions = (options) =>
  storageSet(
    STORAGE_KEY.OPTIONS,
    JSON.stringify({ ...storedOptions(), ...options }),
  );
export function loadJSON(text) {
  const save = JSON.parse(text);
  if (!save?.settings || !save.board)
    throw new Error("no es una partida guardada del Ojo");
  return engine.migrate(save);
}
