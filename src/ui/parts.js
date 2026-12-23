// The controls the cards about the player's turn are made of (ui/next-step.js, ui/fellowship.js, ui/mentor-task.js): the
// phases, what the player has done, a list to choose from and the ways into the Map window.
import { REGIONS } from "../ref/map.js";
import { MODAL } from "./constants.js";
import { escapeHTML } from "./dom.js";

// A phase to start, or one of PHASE_ACTION (ui/next-step.js).
export const phaseBtn = (id, label, primary) =>
  '<button type="button" class="btn' +
  (primary ? " primary" : "") +
  '" data-phase="' +
  id +
  '">' +
  label +
  "</button>";
// Something the player has done (turnAct in ui/next-step.js); `from` is the control its value comes from.
export const turnButton = (deed, label, { from, small, primary } = {}) =>
  '<button type="button" class="btn' +
  (small ? " small" : "") +
  (primary ? " primary" : "") +
  '" data-turn="' +
  deed +
  '"' +
  (from ? ' data-from="' + from + '"' : "") +
  ">" +
  label +
  "</button>";
// The Map window, on whatever `data` asks for: a form, a tab.
export const mapButton = (label, data = "", primary = false) =>
  '<button type="button" class="btn' +
  (primary ? " primary" : "") +
  '" data-modal="' +
  MODAL.MAP +
  '"' +
  data +
  ">" +
  label +
  "</button>";
// It opens for the player's own action (data-mine): the map marks what the die allows.
export const formButton = (label, form, primary) =>
  mapButton(label, ' data-form="' + form + '" data-mine="1"', primary);
// A list to choose from, [{value, words}], and the button that takes what is chosen in it: the button names the list in its
// data-from, and does nothing until something is (ui/wire.js).
export const pickHTML = ({ id, label, empty, options, button }) =>
  '<div class="placePick"><label for="' +
  id +
  '">' +
  label +
  '</label><select id="' +
  id +
  '" class="askctl"><option value="">' +
  empty +
  "</option>" +
  options
    .map(
      ({ value, words }) =>
        '<option value="' + value + '">' + escapeHTML(words) + "</option>",
    )
    .join("") +
  "</select>" +
  button +
  "</div>";
// Regions by name, each with what being there does (`note`).
export const regionOptions = (places, note = () => "") =>
  places
    .map((id) => ({ value: id, words: REGIONS[id].name + note(id) }))
    .toSorted((a, b) => a.words.localeCompare(b.words, "es"));
