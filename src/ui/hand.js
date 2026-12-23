// The cards panel: the hand as card backs, the deck counts and the cards on the table.
import * as engine from "../game.js";
import { DECK, cardById } from "../game.js";
import { cardHTML } from "./card.js";
import { escapeHTML } from "./dom.js";
import { shownCard, state } from "./session.js";

// The cards panel: the hand as card backs, the deck counts and the cards on the table.
function handHTML(cards, handCount) {
  const deckLabel = (id) =>
    cardById[id].deck === DECK.CHARACTER ? "Personaje" : "Estrategia";
  return (
    '<div class="hand"><ul role="list" aria-label="Cartas en la mano: ' +
    handCount.character +
    " de Personaje, " +
    handCount.strategy +
    " de Estrategia" +
    (state.settings.wome
      ? ", " + handCount.faction + " de evento de facción"
      : "") +
    '">' +
    cards.hand
      .map(
        (id) =>
          '<li class="back' +
          (cardById[id].deck === DECK.STRATEGY ? " s" : "") +
          '" title="Carta de ' +
          deckLabel(id) +
          '"><span aria-hidden="true">' +
          (cardById[id].deck === DECK.CHARACTER ? "P" : "E") +
          '</span><span class="sr">Carta de ' +
          deckLabel(id) +
          "</span></li>",
      )
      .join("") +
    cards.factionHand
      .map(
        () =>
          '<li class="back f" title="Carta de evento de facción"><span aria-hidden="true">F</span><span class="sr">Carta de evento de facción</span></li>',
      )
      .join("") +
    "</ul></div>"
  );
}
function deckCountsHTML(cards) {
  const deckCount = (name, deckKey) =>
    "<span>" +
    name +
    '</span><span class="v">' +
    cards.decks[deckKey].length +
    " / " +
    cards.discards[deckKey].length +
    " en el descarte</span>";
  return (
    '<div class="kv">' +
    deckCount("Mazo de Personaje", DECK.CHARACTER) +
    deckCount("Mazo de Estrategia", DECK.STRATEGY) +
    (state.settings.wome ? deckCount("Mazo de facción", DECK.FACTION) : "") +
    "</div>"
  );
}
// One card on the table: its title, Details/Hide and Discard buttons, its reminder, and the card itself when shown.
function tableCardHTML(id) {
  const open = shownCard === id,
    card = cardById[id];
  return (
    '<div class="tc"><b>' +
    escapeHTML(card.title) +
    // the id keeps focus on the toggle when it flips between Details and Hide
    '</b><button class="btn small" id="tcd-' +
    id +
    '" data-card="' +
    (open ? "hide" : "show") +
    '" data-id="' +
    id +
    '" aria-expanded="' +
    open +
    '">' +
    (open ? "Ocultar" : "Detalles") +
    '</button><button class="btn small" data-card="discard" data-id="' +
    id +
    '">Descartar</button>' +
    (card.reminder
      ? '<div class="notice rem">' + escapeHTML(card.reminder) + "</div>"
      : "") +
    "</div>" +
    (open ? cardHTML(card) : "")
  );
}
function tableCardsHTML(cards) {
  const tableCards = cards.table.concat(cards.factionTable);
  return (
    '<div class="more tablecards"><div class="mlbl">Sobre la mesa</div>' +
    (tableCards.length
      ? tableCards.map(tableCardHTML).join("")
      : '<div class="notice">No hay cartas en juego. Las cartas que el Ojo juega «sobre la mesa» aparecen aquí hasta que se descartan.</div>') +
    "</div>"
  );
}
export function cardsHTML() {
  const cards = state.cards,
    handCount = engine.handCounts(state);
  return (
    '<section class="panel" aria-labelledby="h-cards"><h2 class="ph" id="h-cards">Cartas del Ojo <span class="r">' +
    handCount.total +
    " en la mano" +
    (state.settings.wome ? ", " + handCount.faction + " de facción" : "") +
    "</span></h2>" +
    handHTML(cards, handCount) +
    deckCountsHTML(cards) +
    tableCardsHTML(cards) +
    "</section>"
  );
}
