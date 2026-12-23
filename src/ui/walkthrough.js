// The main panel: what the bot asks while it decides or, once it has decided, what it does, what the rules make follow
// and the next step of the game (ui/next-step.js); under them, folded, how it got there, and the log.
import * as engine from "../game.js";
import { escapeHTML } from "./dom.js";
import { endingHTML } from "./ending.js";
import { sarumanHTML } from "./bot-map.js";
import { PHASE_ACTION, nextStepHTML } from "./next-step.js";
import { promptHTML } from "./prompts.js";
import { news, state } from "./session.js";
import { logHTML, resultHTML, trailHTML } from "./trail.js";

// What the rules made follow from the last action (engine/consequences.js), for the player to do on the table too.
export const newsHTML = (entries) =>
  entries.length
    ? "<p><b>En tu mesa, además:</b></p><ul>" +
      entries
        .map((entry) => "<li>" + escapeHTML(newsText(entry.text)) + "</li>")
        .join("") +
      "</ul>"
    : "";
const newsText = (text) =>
  text.replace(/^Mapa: ./, (start) => start.at(-1).toUpperCase());
// data-key names the walk, so ui/render.js keeps the player's open/closed choice while it lasts and folds it again when a
// walk starts or ends
function historyHTML(walk) {
  const steps =
    walk.trail.length + (walk.trail.length === 1 ? " paso" : " pasos");
  return (
    '<details class="history" data-key="' +
    escapeHTML(walk.entry.page + "|" + walk.entry.start) +
    "|" +
    state.turn +
    (walk.done ? "|done" : "") +
    '"><summary>' +
    (walk.done
      ? "Cómo lo ha decidido el Ojo"
      : "Cómo ha llegado el Ojo a esta pregunta") +
    " (" +
    steps +
    ")</summary>" +
    trailHTML(walk) +
    "</details>"
  );
}
const askingHTML = (walk) =>
  promptHTML(walk) +
  '<p class="mapDo"><button type="button" class="btn small ghost" data-phase="' +
  PHASE_ACTION.ABANDON +
  '">Cancelar esta decisión</button></p>';
const newsBoxHTML = () =>
  news.length
    ? '<div class="mapNews" role="note">' + newsHTML(news) + "</div>"
    : "";
// Once somebody has won: what the last action was, to finish it on the table, and nothing that goes on with the game.
const overHTML = (result, walk, extra) =>
  '<section class="panel" aria-labelledby="h-walk"><h2 class="ph" id="h-walk">La partida ha terminado</h2>' +
  endingHTML(result) +
  (walk?.done ? resultHTML(walk) : "") +
  newsBoxHTML() +
  (walk ? historyHTML(walk) : "") +
  "</section>" +
  (extra || "") +
  logHTML();
export function walkHTML(extra) {
  const { walk } = state;
  const over = engine.gameOver(state);
  if (over) return overHTML(over, walk, extra);
  const asking = walk && !walk.done;
  return (
    '<section class="panel" aria-labelledby="h-walk"><h2 class="ph" id="h-walk">' +
    (asking ? "El Ojo está decidiendo" : "Qué toca ahora") +
    "</h2>" +
    victoryHTML() +
    (asking ? "" : walk ? resultHTML(walk) : "") +
    newsBoxHTML() +
    sarumanHTML(state) +
    (asking ? askingHTML(walk) : nextStepHTML()) +
    (walk ? historyHTML(walk) : "") +
    "</section>" +
    (extra || "") +
    logHTML()
  );
}
// A bar over the panel once a side has the Victory Points to win, which count only in Phase 6.
function victoryHTML() {
  const result = state.settings.tracker ? engine.victory(state) : null;
  if (!result) return "";
  return (
    '<div class="victory" role="status"><b>' +
    (result.winner === "shadow"
      ? "La Sombra ganaría"
      : "Los Pueblos Libres ganarían") +
    " la partida:</b> " +
    result.why +
    ". Los Puntos de Victoria se comprueban en la Fase 6, al final del turno: hasta entonces todavía pueden cambiar.</div>"
  );
}
