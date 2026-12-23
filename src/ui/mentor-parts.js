// The pieces the mentor's cards are made of: buttons, lists, notes and the card itself. A button carries its action (a key
// of MENTOR_ACTIONS in mentor/actions.js) and the action's value, or in `from` the list where the value is chosen.
import { artHTML } from "../art/index.js";
import { OUTCOMES, diceLeft, mentorMemory } from "../mentor/index.js";
import * as engine from "../game.js";
import { formatText } from "./dom.js";
import { state } from "./session.js";

export const button = (action, label, { value = "", cls = "", from } = {}) =>
  '<button type="button" class="btn ' +
  cls +
  '" data-mentor="' +
  action +
  '" data-v="' +
  value +
  '"' +
  (from ? ' data-from="' + from + '"' : "") +
  ">" +
  label +
  "</button>";
// What the bot has done is on the table: who goes on, by the player's dice.
export const botDoneButton = (cls = "") =>
  button(
    "botDone",
    diceLeft(mentorMemory(state))
      ? "Hecho: me toca a mí"
      : "Hecho: sigue el Ojo",
    { cls },
  );
// A row of buttons; a button that does not apply may be given as false.
export const actionsHTML = (...buttons) =>
  '<div class="mentorActions">' + buttons.filter(Boolean).join("") + "</div>";
// Steps in order, or loose points when there is only one or `ordered` is false.
export function listHTML(lines, ordered = true) {
  const tag = ordered && lines.length > 1 ? "ol" : "ul";
  return (
    "<" +
    tag +
    ">" +
    lines.map((line) => "<li>" + formatText(line) + "</li>").join("") +
    "</" +
    tag +
    ">"
  );
}
// A highlighted line: why, example, careful or now (about this game). Nothing without a text.
export const noteHTML = (cls, label, text) =>
  text
    ? '<p class="mentorNote ' +
      cls +
      '"><b>' +
      label +
      "</b> " +
      formatText(text) +
      "</p>"
    : "";
// What backs a text: the rulebook's page for the rules, and the mentor's own strategy advice, told apart from them.
export const sourceHTML = ({ tip, page }) =>
  noteHTML("tip", "Consejo mío (no es una regla):", tip) +
  (page ? '<p class="mentorPage">Manual, pág. ' + page + "</p>" : "");
// A lesson of ref/lessons.js: the pieces it talks about, what to do, why, an example and what to watch out for.
export const adviceHTML = (lesson, heading = "Qué hacer") =>
  artHTML(lesson.art) +
  "<h4>" +
  heading +
  "</h4>" +
  listHTML(lesson.do) +
  noteHTML("why", "Por qué:", lesson.why) +
  noteHTML("example", "Ejemplo:", lesson.example) +
  noteHTML("careful", "Cuidado:", lesson.careful) +
  sourceHTML(lesson);
export const cardHTML = (title, eyebrow, body) =>
  '<p class="mentorEyebrow">' +
  eyebrow +
  '</p><h3 id="mentorTitle" tabindex="-1">' +
  formatText(title) +
  "</h3>" +
  body;
// What to look at on the table after a battle, whoever attacked.
export const afterBattleHTML = () =>
  listHTML([
    "Si el atacante ha ganado, puede avanzar a la región. Si allí quedan tropas encerradas en un Baluarte, empieza un asedio.",
    engine.mapUsable(state)
      ? "Comprueba que tu tablero y el «Mapa» de la aplicación dicen lo mismo: las bajas, la Nación atacada (se activa y avanza una casilla) y los personajes caídos."
      : "Actualiza el Seguimiento: la Nación atacada (se activa y avanza una casilla) y los personajes caídos.",
  ]);
// After a battle or a march: a siege, or a Settlement that changes hands (mentor/outcome.js). With the map in use the app
// sees both: the points go to the tracker by themselves and the ideas are told.
export const outcomeHTML = () =>
  engine.mapUsable(state)
    ? ""
    : '<details data-key="outcome"><summary>¿Hay un asedio, o ha caído una plaza?</summary><p>Dímelo: apunto los Puntos de Victoria y te explico qué pasa ahora.</p>' +
      actionsHTML(
        ...OUTCOMES.map(({ id, label }) =>
          button("outcome", label, { value: id, cls: "small" }),
        ),
      ) +
      "</details>";
export const countText = (number, one, many) =>
  number + " " + (number === 1 ? one : many);
