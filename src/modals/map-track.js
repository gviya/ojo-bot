// Two sections of the Map window: the Political Track (engine/track.js), where each nation stands and buttons to move
// it, and the cards on the table: the bot's (state.cards.table, with what takes each one off) and the ones the player
// notes by title (state.map.tableCards). Pure: builds HTML only; map.js wires the buttons.
import * as engine from "../game.js";
import { cardById } from "../game.js";
import { FP_TABLE_CARDS, fpTableCard } from "../ref/fp-table-cards.js";
import { escapeHTML as esc } from "../ui/dom.js";
import { boxWords } from "../ui/map-words.js";
import { FP_NATION_NAME, SHADOW_NATION_NAME } from "../walk/nations.js";

const NAME = {
  ...FP_NATION_NAME,
  se: "Sur y Este",
  sauron: "Sauron",
  isengard: "Isengard",
};
const FULL_NAME = { ...FP_NATION_NAME, ...SHADOW_NATION_NAME };
const isShadow = (nation) => engine.SHADOW_NATIONS.includes(nation);
const stanceOf = (state, nation) => state.board.nations[nation];
function statusWords(state, nation) {
  const steps = engine.trackSteps(state, nation);
  if (isShadow(nation)) return boxWords(steps);
  const stance = stanceOf(state, nation);
  return (
    boxWords(steps) +
    (stance === engine.FP_STANCE.WAR
      ? ""
      : stance === engine.FP_STANCE.ACTIVE
        ? ", activa"
        : ", pasiva")
  );
}
// The four boxes drawn side by side, with a token per nation; passive nations dashed. The rows below say the same in
// words, so the drawing is hidden from screen readers.
function boxesHTML(state) {
  const columns = [3, 2, 1, 0].map((steps) => {
    const tokens = engine.TRACK_NATIONS.filter(
      (nation) => engine.trackSteps(state, nation) === steps,
    )
      .map(
        (nation) =>
          '<span class="trackToken ' +
          (isShadow(nation) ? "shadow" : "fp") +
          (!isShadow(nation) &&
          stanceOf(state, nation) === engine.FP_STANCE.PASSIVE
            ? " passive"
            : "") +
          '">' +
          esc(NAME[nation]) +
          "</span>",
      )
      .join("");
    return (
      '<div class="trackBox' +
      (steps === 0 ? " war" : "") +
      '"><div class="trackBoxName">' +
      (steps === 0 ? "En Guerra" : "Casilla a " + steps) +
      "</div>" +
      tokens +
      "</div>"
    );
  });
  return (
    '<div class="trackBoxes" aria-hidden="true">' + columns.join("") + "</div>"
  );
}
function nationRowHTML(state, nation) {
  const steps = engine.trackSteps(state, nation);
  const stance = stanceOf(state, nation);
  const name = FULL_NAME[nation];
  const fp = !isShadow(nation);
  const button = (attrs, label, aria, disabled) =>
    '<button type="button" class="btn small" ' +
    attrs +
    ' aria-label="' +
    esc(aria) +
    '"' +
    (disabled ? " disabled" : "") +
    ">" +
    label +
    "</button>";
  return (
    '<li class="trackRow"><span class="trackWho"><b>' +
    esc(name) +
    "</b>: " +
    statusWords(state, nation) +
    '</span><span class="trackDo">' +
    button(
      'data-track-move="' + nation + '" data-d="1"',
      "Avanza",
      name + ": avanza una casilla hacia «En Guerra»",
      steps === 0 || (fp && stance === engine.FP_STANCE.PASSIVE && steps === 1),
    ) +
    button(
      'data-track-move="' + nation + '" data-d="-1"',
      "Retrocede",
      name + ": retrocede una casilla",
      steps === engine.TRACK_BOXES,
    ) +
    (fp && stance !== engine.FP_STANCE.WAR
      ? button(
          'data-track-active="' +
            nation +
            '" data-v="' +
            (stance === engine.FP_STANCE.PASSIVE ? 1 : 0) +
            '"',
          stance === engine.FP_STANCE.PASSIVE ? "Activar" : "Pasiva",
          stance === engine.FP_STANCE.PASSIVE
            ? "Activar " + name
            : "Pasiva: " + name + " vuelve a «Pasiva»",
          false,
        )
      : "") +
    "</span></li>"
  );
}
export function trackHTML(state, error = "") {
  const unsure = !engine.trackKnown(state);
  return (
    '<section class="mapTrack" aria-labelledby="map-track"><h3 id="map-track">Marcador Político</h3>' +
    (state.settings.tracker
      ? ""
      : '<p class="notice">El Seguimiento está apagado en Opciones: el Ojo no mira el Marcador Político, pero puedes llevarlo aquí.</p>') +
    (unsure
      ? '<p class="notice">Esta partida se guardó antes de que la aplicación llevara las casillas de los Pueblos Libres: ahora tienen las del principio. Ponlas como en tu mesa y pulsa <button type="button" class="btn small" data-track-do="confirm">Ya coincide con mi mesa</button></p>'
      : "") +
    boxesHTML(state) +
    '<ul class="trackRows">' +
    engine.TRACK_NATIONS.map((nation) => nationRowHTML(state, nation)).join(
      "",
    ) +
    "</ul>" +
    (error ? '<p class="mapError" role="alert">' + esc(error) + "</p>" : "") +
    '<p class="mapHint">Una Nación avanza una casilla cada vez que atacan a un Ejército con unidades suyas (y se activa), y cada vez que le capturan un Asentamiento; una Nación pasiva no entra en «En Guerra». La aplicación la avanza sola con lo que se apunta en el mapa y con las acciones Diplomáticas del Ojo, y te lo dice. Usa estos botones para lo que hagas tú con un dado o una carta, y para corregirla.</p></section>'
  );
}

// The cards on the table.
function botCardHTML(id) {
  const card = cardById[id];
  if (!card) return "";
  return (
    "<li><b>" +
    esc(card.title) +
    "</b>" +
    (card.reminder
      ? '<span class="mapHint"> Se queda hasta: ' +
        esc(card.reminder) +
        "</span>"
      : "") +
    "</li>"
  );
}
// The Shadow cards that stay on the table in this game's decks (WoME's only with the expansion), for the list the
// player keeps when the app does not hold the bot's cards.
export function shadowTableCards(state) {
  return Object.values(cardById).filter(
    (card) =>
      card.onTable &&
      (card.set === "2E" || (state.settings.wome && card.set === "WoME")),
  );
}
const cardByTitle = (title) =>
  Object.values(cardById).find((card) => card.title === title);
function cardPickerHTML(state, side) {
  const noted = new Set(state.map.tableCards[side]);
  const fp = side === engine.SIDE.FP;
  const cards = (fp ? FP_TABLE_CARDS : shadowTableCards(state)).filter(
    (card) => !noted.has(card.title),
  );
  return (
    '<label for="map-card-' +
    side +
    '">' +
    (fp ? "Carta tuya" : "Carta de la Sombra") +
    '</label><select id="map-card-' +
    side +
    '" data-table-input="' +
    side +
    '">' +
    cards
      .map(
        (card) =>
          '<option value="' +
          esc(card.title) +
          '">' +
          esc(card.title) +
          "</option>",
      )
      .join("") +
    "</select>"
  );
}
// what a noted card is for: the Shadow's reminder, or the note of one of the player's cards from the list
function notedNote(side, title) {
  const note =
    side === engine.SIDE.SHADOW
      ? cardByTitle(title)?.reminder
      : fpTableCard(title)?.note;
  return note ? '<span class="mapHint"> ' + esc(note) + "</span>" : "";
}
function notedListHTML(state, side) {
  const list = state.map.tableCards[side];
  return (
    (list.length ? "" : '<p class="mapHint">Ninguna apuntada.</p>') +
    '<ul class="mapList mapNoted">' +
    list
      .map(
        (title, at) =>
          "<li><b>" +
          esc(title) +
          "</b>" +
          notedNote(side, title) +
          ' <button type="button" class="btn small ghost" data-table-drop="' +
          side +
          '" data-at="' +
          at +
          '" aria-label="Quitar ' +
          esc(title) +
          '">Quitar</button></li>',
      )
      .join("") +
    "</ul>" +
    '<div class="mapAdd">' +
    cardPickerHTML(state, side) +
    '<button type="button" class="btn small" data-table-add="' +
    side +
    '">Añadir</button></div>' +
    (side === engine.SIDE.FP
      ? '<div class="mapAdd"><label for="map-card-fp-other">Otra carta (su título)</label><input id="map-card-fp-other" type="text" maxlength="80" autocomplete="off" data-table-input="fp-other"><button type="button" class="btn small" data-table-add="fp-other">Añadir</button></div>'
      : "")
  );
}
export function tableCardsHTML(state) {
  const bot = state.settings.cards
    ? state.cards.table.concat(state.cards.factionTable)
    : null;
  return (
    '<section class="mapCards" aria-labelledby="map-cards"><h3 id="map-cards">Cartas sobre la mesa</h3><div class="mapCardSides"><div class="mapCardSide shadow">' +
    "<h4>Del Ojo (la Sombra)</h4>" +
    (bot
      ? bot.length
        ? '<ul class="mapList">' + bot.map(botCardHTML).join("") + "</ul>"
        : "<p>El Ojo no tiene cartas sobre la mesa.</p>"
      : "<p>La aplicación no lleva las cartas del Ojo (está apagado en Opciones): elige en la lista las que tiene sobre la mesa. Son las cartas de la Sombra que se juegan sobre la mesa.</p>" +
        notedListHTML(state, engine.SIDE.SHADOW)) +
    (bot
      ? '<p class="mapHint">Cuando el Ojo juega una carta «sobre la mesa», sale aquí sola. Se descarta desde el panel «Cartas del Ojo» cuando se cumple lo que dice.</p>'
      : "") +
    '</div><div class="mapCardSide fp"><h4>Tuyas (Pueblos Libres)</h4>' +
    notedListHTML(state, engine.SIDE.FP) +
    '<p class="mapHint">La lista son tus cartas que se quedan sobre la mesa según la guía de estrategia de Ares Games; los títulos en español son propuestos, así que mira tu carta. Si juegas otra, escribe su título.</p></div></div>' +
    '<p class="mapHint">El Ojo no valora los efectos de tus cartas: sus reglas solo dicen qué hacer cuando una carta en juego le impide una acción (regla 19). Mientras tengas apuntada alguna que pueda impedírsela, cada acción del Ojo te la recuerda; si una le impide esa acción, pulsa «No es posible» y la aplicación te preguntará si fue por ella. Entonces el Ojo intenta retirarla.</p></section>'
  );
}
