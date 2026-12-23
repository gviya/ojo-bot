// The difficulty levels on screen: the choice (New game and Options) and the note under the questions it changes.
import { FAIR_PLAY, LEVELS } from "../ref/levels.js";
import * as engine from "../game.js";
import { formatText } from "./dom.js";
import { state } from "./session.js";

export const levelInfo = (id) => LEVELS.find((level) => level.id === id);
// The four levels as radio buttons, and folded under them what each one changes; `attribute` is the data- attribute the
// page's wiring reads.
export const levelChoiceHTML = (chosen, attribute) =>
  '<fieldset class="levels"><legend>Dificultad</legend><div class="levelRow">' +
  LEVELS.map(
    ({ id, name, summary }) =>
      '<label class="opt"><input type="radio" name="level" value="' +
      id +
      '" ' +
      attribute +
      (id === chosen ? " checked" : "") +
      "><div><b>" +
      name +
      "</b><span>" +
      summary +
      "</span></div></label>",
  ).join("") +
  '</div><details data-key="levels"><summary>Qué cambia en cada nivel</summary><p class="notice">' +
  FAIR_PLAY +
  "</p><dl>" +
  LEVELS.map(
    ({ name, changes }) =>
      "<dt>" +
      name +
      "</dt>" +
      changes.map((change) => "<dd>" + change + "</dd>").join(""),
  ).join("") +
  "</dl></details></fieldset>";
// Questions that compare a Shadow Army's value: the level changes what is enough to be aggressive, and so mobile.
const COMPARES = /\*(?:móvil|móviles|agresiv[oa]s?)\*/i;
export function levelNoteHTML(text) {
  const { note } = levelInfo(engine.levelOf(state));
  return note && COMPARES.test(text)
    ? '<p class="levelNote">' + formatText(note) + "</p>"
    : "";
}
