// The end of the game: who has won and why, in the place of what comes next. engine/board.js tells when.
import { state } from "./session.js";

const TITLE = {
  shadow: "La Sombra gana la partida",
  fp: "Los Pueblos Libres ganan la partida",
};
const RING_STORY =
  "La Comunidad ha llegado a la Grieta del Destino con menos de 12 de Corrupción y ha destruido el Anillo. Sauron ha caído. ¡Enhorabuena!";
const capitalised = (text) => text[0].toUpperCase() + text.slice(1);
// The line of the log when a change ends the game (ui/actions.js).
export const endingLine = ({ winner, why }) =>
  "Fin de la partida. " + TITLE[winner] + ": " + why + ".";
// On the Mordor Track a turn without moving costs 1 Corruption, which counts before the points do.
const lastCheck = ({ winner, now }) =>
  winner === "fp" && !now && state.board.fs.mordor
    ? "<p>Si este turno no has movido ni ocultado la Comunidad en Mordor, suma antes 1 de Corrupción: con 12 ganaría la Sombra.</p>"
    : "";
export function endingHTML(result) {
  const { winner, why, now } = result;
  return (
    '<div class="victory ending"><p class="notice">Fin de la partida, turno ' +
    state.turn +
    '</p><h3 id="h-ending" tabindex="-1">' +
    TITLE[winner] +
    "</h3><p>" +
    (winner === "fp" && now ? RING_STORY : capitalised(why) + ".") +
    "</p>" +
    lastCheck(result) +
    '<p class="notice">Si algo está mal apuntado, pulsa «Deshacer» o corrígelo en el Seguimiento: la partida seguirá donde estaba.</p>' +
    '<div class="phasebar"><button type="button" class="btn primary" data-new-game>Nueva partida</button></div></div>'
  );
}
