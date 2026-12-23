// The mentor's cards for the prepared opening (mentor/opening.js): the player's action step by step, the answer to each
// of the bot's questions, how the board stands after its action, and the card that ends the script.
import { FP_FACE_NAME, SIDE, mentorMemory } from "../mentor/index.js";
import * as engine from "../game.js";
import { PROMPT } from "../game.js";
import { formatText } from "./dom.js";
import {
  actionsHTML,
  adviceHTML,
  button,
  cardHTML,
  botDoneButton,
} from "./mentor-parts.js";
import { mainPhaseButtonHTML } from "./next-step.js";
import { state } from "./session.js";

const LEAVE = "Quiero hacer otra cosa";
const FIRST_TURN = 1; // in it every question is worth answering oneself
const dieText = ({ face, ring }) =>
  ring
    ? "un dado de " +
      FP_FACE_NAME[ring] +
      " cambiado a " +
      FP_FACE_NAME[face] +
      " con un Anillo"
    : "un dado de " + FP_FACE_NAME[face];
const lastButton = (attack) =>
  attack ? "Hecho: a la batalla" : "Hecho: le toca al Ojo";
function playerBeatHTML(step) {
  const { beat, index, count, number, actions, onMap } = step;
  const last = index === count - 1;
  return cardHTML(
    beat.title,
    "Tu acción " +
      number +
      " de " +
      actions +
      ", con " +
      dieText(step) +
      (count > 1 ? ": paso " + (index + 1) + " de " + count : ""),
    adviceHTML(beat) +
      (last && onMap && engine.mapUsable(state)
        ? '<p class="notice">Al pulsar «Hecho», la aplicación lo apunta en su mapa.</p>'
        : "") +
      actionsHTML(
        index > 0 && button("openingBack", "Atrás", { cls: "ghost" }),
        button(
          "openingNext",
          last ? lastButton(step.attack) : "Hecho, siguiente",
          { cls: "primary" },
        ),
        button("openingLeave", LEAVE, { cls: "ghost" }),
      ),
  );
}
function afterBotHTML({ after, battle }) {
  const { opening } = mentorMemory(state);
  return cardHTML(
    after.title,
    "Lo que acaba de hacer el Ojo con su acción " + (opening.action + 1),
    adviceHTML(after) +
      actionsHTML(battle ? mainPhaseButtonHTML() : botDoneButton("primary")),
  );
}
// Phase 5 under the script: the player's step or what the bot has done.
export const openingStepHTML = (step) =>
  step.kind === SIDE.SHADOW ? afterBotHTML(step) : playerBeatHTML(step);

// The button to press, in the words it has on the screen.
function answerText({ answer }, prompt) {
  if (answer === true) return prompt.type === PROMPT.CONFIRM ? "Jugable" : "Sí";
  if (answer === false)
    return prompt.type === PROMPT.CONFIRM ? "No jugable" : "No";
  if (answer === "no") return "No es posible";
  if (answer === "attacked") return "Atacó";
  if (prompt.armyMove) return "Movió un Ejército";
  return prompt.type === PROMPT.PRIORITY ? "Continuar" : "Hecho";
}
// While the bot asks: what to answer in this game, and how that can be seen on the board.
export const openingHintHTML = (hint) =>
  cardHTML(
    "Pulsa «" + answerText(hint, state.walk.prompt) + "»",
    "El Ojo está pensando",
    "<p>" +
      (hint.why
        ? "<b>Por qué:</b> " + formatText(hint.why)
        : "El Ojo ya ha elegido su acción: la tienes aquí debajo. Pulsa el botón y te digo qué mover en el tablero.") +
      "</p>" +
      (state.turn > FIRST_TURN
        ? actionsHTML(
            button("openingAnswers", "Contesta tú por mí a esta acción", {
              cls: "ghost",
            }),
          )
        : ""),
  );
export const openingEndHTML = (end) =>
  cardHTML(
    end.title,
    "La partida preparada",
    adviceHTML(end) +
      actionsHTML(button("openingTold", "Entendido", { cls: "primary" })),
  );
