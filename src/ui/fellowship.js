// The Fellowship in the player's hands: declaring it or entering Mordor in Phase 2, on the card that says what comes next
// (ui/next-step.js) or on the mentor's, and the bot's Hunt each time it moves. engine/fellowship.js makes the changes; the
// mentor guides the Hunt on its own (ui/mentor-task.js).
import * as engine from "../game.js";
import { pickHTML, regionOptions, turnButton } from "./parts.js";
import { state } from "./session.js";
import { numberRowHTML } from "./widgets.js";

// A region of a list and the button that takes the Fellowship there. `note(id)` adds what being there does.
const placeHTML = (id, label, places, words, deed, note) =>
  pickHTML({
    id,
    label,
    empty: "Elige la región",
    options: regionOptions(places, note),
    button: turnButton(deed, words, { from: id }),
  });
const rests = (id) =>
  state.board.corruption > 0 && engine.isRefuge(state.map, id)
    ? " (cura 1 de Corrupción)"
    : "";
// Phase 2: what the player may do with the Fellowship, as far as the map tells.
export function fellowshipPhaseHTML() {
  const { fs } = state.board;
  if (!state.settings.tracker || !engine.mapUsable(state) || fs.mordor)
    return "";
  return (
    (engine.worthDeclaring(state)
      ? placeHTML(
          "fs-declare",
          "Declarar la Comunidad en",
          engine.declarePlaces(state),
          "Declararla ahí",
          "declare",
          rests,
        )
      : "") +
    (engine.mayEnterMordor(state)
      ? '<p class="mapDo">' + turnButton("mordor", "Entrar en Mordor") + "</p>"
      : "")
  );
}

// ---- The Hunt

const needs = (target) => (target === 6 ? "un 6" : target + " o más");
// The dice as they fell, the successes filled in; a screen reader hears the numbers one after another.
const rolled = (rolls, target) =>
  '<span class="rolls">' +
  rolls
    .map(
      (roll) =>
        "<b" + (roll >= target ? ' class="hit"' : "") + ">" + roll + "</b>",
    )
    .join(" ") +
  "</span>";
function rollText({ rolls, again, target, hits }) {
  if (!rolls.length)
    return "No hay dados en la Casilla de Búsqueda: nadie busca a la Comunidad.";
  return (
    "El Ojo busca a la Comunidad. Necesita " +
    needs(target) +
    " y saca " +
    rolled(rolls, target) +
    (again.length
      ? "; repite " +
        (again.length === 1 ? "un fallo" : again.length + " fallos") +
        " y saca " +
        rolled(again, target)
      : "") +
    ". " +
    (hits ? "<b>La encuentra.</b>" : "<b>No la encuentra.</b>")
  );
}
const damageRow = (path, label, value) =>
  numberRowHTML(
    "hunt-" + path.replace(".", "-"),
    label,
    value,
    'data-turn-step="' + path + '"',
  );
// What to do with the tile: its damage and, with the Reveal icon, where the figure ends.
function tileHTML({ eye }) {
  const { fs, corruption } = state.board;
  return (
    "<p>Saca una Loseta de Búsqueda. Su número es el daño; un Ojo hace " +
    eye +
    ". Repártelo entre Corrupción y un Compañero que caiga, después de mirar tus cartas y a tu Guía." +
    '</p><div class="tracker">' +
    damageRow("corruption", "Corrupción", corruption) +
    damageRow("fs.companions", "Compañeros en la Comunidad", fs.companions) +
    "</div>"
  );
}
// The step along the Mordor Track, after the damage: with 12 Corruption the last one does not win.
function stepHTML({ stepped }) {
  const { mordor, mordorStep } = state.board.fs;
  if (!mordor) return "";
  const at = "paso " + mordorStep + " de " + engine.MORDOR_STEPS;
  return stepped
    ? "<p>La Comunidad está en el " + at + ".</p>"
    : "<p>Cuando hayas apuntado el daño, avanza la figura una casilla si la loseta no lleva el icono de Parada. Ahora está en el " +
        at +
        '.</p><p class="mapDo">' +
        turnButton("step", "Avanza una casilla") +
        "</p>";
}
function revealHTML() {
  const { fs } = state.board;
  if (fs.revealed) return "<p>La Comunidad está descubierta.</p>";
  if (fs.mordor || !engine.mapUsable(state))
    return (
      '<p class="mapDo">' +
      turnButton("reveal", "La loseta la descubre") +
      "</p>"
    );
  return (
    placeHTML(
      "fs-reveal",
      "Si la loseta lleva el icono de Descubrir, la figura acaba en",
      engine.revealPlaces(state),
      "La descubre ahí",
      "reveal",
    ) +
    '<p class="notice">Si el camino toca un Baluarte de la Sombra, saca después otra loseta: en esa, un Ojo no hace daño (manual, pág. 39).</p>'
  );
}
const dieHTML = ({ byCard }) =>
  byCard
    ? '<p class="notice">El dado no va a la Casilla de Búsqueda.</p>'
    : '<p class="notice">Pon tu dado en la Casilla de Búsqueda, salvo que la haya movido una carta de Evento o una carta en mesa lo impida.</p><p class="mapDo">' +
      turnButton("byCard", "El dado no va a la Casilla", { small: true }) +
      "</p>";
// The bot's roll for the last move, until the player's action is over.
export function searchHTML() {
  const search = engine.turnsNow(state)?.search;
  if (!search) return "";
  const { mordor } = state.board.fs;
  return (
    '<section class="search" aria-labelledby="h-search"><h4 id="h-search" tabindex="-1">' +
    (mordor ? "Un paso por Mordor" : "La Búsqueda") +
    "</h4>" +
    (mordor ? "" : "<p>" + rollText(search) + "</p>") +
    (engine.mayReroll(search)
      ? '<p>Repite un dado fallado por cada cosa que haya en la región de la figura: un Baluarte de la Sombra, unidades de la Sombra y Nazgûl.</p><p class="mapDo">' +
        turnButton("again", "Repetir un dado", { small: true }) +
        "</p>"
      : "") +
    (search.hits ? tileHTML(search) + revealHTML() + stepHTML(search) : "") +
    dieHTML(search) +
    "</section>"
  );
}
