// The dice panel: the Hunt box, the pool, the legend, the summary line and the Hunt-roll advice.
import * as engine from "../game.js";
import {
  dagger,
  eye,
  palantirEye,
  pennant,
  spikedHelm,
} from "../art/glyphs.js";
import { CARD, DIE_KIND, DIE_STATE } from "../game.js";
import { escapeHTML } from "./dom.js";
import { state } from "./session.js";

// The dice panel.
const FACE_ICON = {
  Muster: "crown",
  "Army/Muster": "crownbanner",
  Army: "banner",
  Character: "sword",
  Event: "palantir",
  Eye: "eye",
  Recruit: "figure",
  "Play/Draw": "card",
  "Recruit/Play": "figurecard",
  "Recruit/Draw": "figuredraw",
  Wild: "wild",
};
export const RING_PATH =
  '<circle cx="12" cy="13.5" r="7" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M8.6 4.6L12 1.4l3.4 3.2-3.4 3.2z" fill="currentColor"/>';
export function ringIcon(label) {
  return (
    '<svg class="ring-ico" viewBox="0 0 24 24" role="img" aria-label="' +
    escapeHTML(label || "Condición del Anillo Élfico") +
    '"><title>' +
    escapeHTML(label || "Condición del Anillo Élfico (regla 43)") +
    "</title>" +
    RING_PATH +
    "</svg>"
  );
}
// The basic game's faces are the symbols of the components' drawings (art/), so that the panel, the mentor and the real
// dice show the same shapes.
const INK = "currentColor";
const shape = (id, glyph) =>
  '<symbol id="f-' + id + '" viewBox="4 4 56 56">' + glyph + "</symbol>";
// Half of a face with two symbols: one above on the left, the other below on the right, as in art/pieces.js.
const half = (glyph, x, y) =>
  '<g transform="translate(' + x + " " + y + ') scale(.62)">' + glyph + "</g>";
const SPRITE =
  '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
  shape("sword", dagger(INK)) +
  shape("banner", pennant(INK)) +
  shape("crown", spikedHelm(INK)) +
  shape(
    "crownbanner",
    half(spikedHelm(INK), 2, 2) + half(pennant(INK), 27, 23),
  ) +
  shape("palantir", palantirEye(INK)) +
  shape("eye", eye(INK, { ring: "var(--accent)", slit: INK })) +
  '<symbol id="f-figure" viewBox="0 0 24 24"><circle cx="12" cy="6" r="3.4" fill="currentColor"/><path d="M5 22c0-5 2.5-8.5 7-8.5s7 3.5 7 8.5z" fill="currentColor"/></symbol>' +
  '<symbol id="f-card" viewBox="0 0 24 24"><rect x="6" y="3" width="12" height="18" rx="1.6" fill="none" stroke="currentColor" stroke-width="2"/><rect x="9" y="7" width="6" height="7" fill="currentColor"/></symbol>' +
  '<symbol id="f-figurecard" viewBox="0 0 24 24"><circle cx="7.5" cy="6.5" r="2.8" fill="currentColor"/><path d="M1.5 21c0-4 2-7.5 6-7.5s6 3.5 6 7.5z" fill="currentColor"/><rect x="14" y="4" width="8.5" height="13" rx="1.4" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="16.2" y="7" width="4" height="5" fill="currentColor"/></symbol>' +
  '<symbol id="f-figuredraw" viewBox="0 0 24 24"><circle cx="7.5" cy="6.5" r="2.8" fill="currentColor"/><path d="M1.5 21c0-4 2-7.5 6-7.5s6 3.5 6 7.5z" fill="currentColor"/><rect x="14" y="3" width="8.5" height="11" rx="1.4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M18.25 15v6M15.5 18.5l2.75 2.8 2.75-2.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></symbol>' +
  '<symbol id="f-wild" viewBox="0 0 24 24"><path d="M12 2l2.6 6.4 6.9.5-5.3 4.5 1.7 6.7L12 16.4 6.1 20.1l1.7-6.7L2.5 8.9l6.9-.5z" fill="currentColor"/></symbol>' +
  "</defs></svg>";
function faceIcon(face) {
  const id = FACE_ICON[face];
  return id
    ? '<svg class="ico" aria-hidden="true"><use href="#f-' + id + '"/></svg>'
    : "";
}
const DIE_STATUS_TEXT = {
  [DIE_STATE.POOL]: "sin tirar",
  [DIE_STATE.HUNT]: "en la Casilla de Búsqueda",
  [DIE_STATE.AVAIL]: "disponible: toca para marcarlo como usado",
  [DIE_STATE.USED]: "usado",
  [DIE_STATE.RESERVED]: "apartado para un Servidor",
};
// One die in the pool; an available die is a button that marks it used (index = its position in the pool).
function dieHTML(die, index) {
  const dieStatus = DIE_STATUS_TEXT[die.status];
  const cls =
    "die k-" +
    die.kind +
    " st-" +
    die.status +
    (die.face ? " f-" + die.face.replace("/", "-") : "");
  const inner =
    (die.face
      ? faceIcon(die.face)
      : '<span class="blank" aria-hidden="true"></span>') +
    '<span class="sr">' +
    (die.kind === DIE_KIND.FACTION ? "Dado de facción" : "Dado de Acción") +
    (die.face ? ", resultado " + escapeHTML(engine.faceName(die.face)) : "") +
    ", " +
    dieStatus +
    "</span>";
  const title =
    escapeHTML(die.face ? engine.faceName(die.face) : "sin tirar") +
    ", " +
    dieStatus;
  return die.status === DIE_STATE.AVAIL
    ? '<li><button type="button" class="' +
        cls +
        '" data-spend="' +
        index +
        '" title="' +
        title +
        '">' +
        inner +
        "</button></li>"
    : '<li class="' + cls + '" title="' + title + '">' + inner + "</li>";
}
// The Hunt box and the rest of the pool, with a hint when a die can be marked used.
function dicePoolHTML(dice, available) {
  if (!dice.pool.length)
    return '<div class="notice">Los dados se recuperan en la Fase 1.</div>';
  const indexedDice = dice.pool.map((die, index) => [die, index]);
  const huntDice = indexedDice.filter(([die]) => die.status === DIE_STATE.HUNT),
    otherDice = indexedDice.filter(([die]) => die.status !== DIE_STATE.HUNT);
  return (
    '<div class="dicewrap"><div class="huntbox"><span class="hlbl">Búsqueda</span><ul class="dice" role="list" aria-label="Dados en la Casilla de Búsqueda">' +
    (huntDice.length
      ? huntDice.map(([die, index]) => dieHTML(die, index)).join("")
      : '<li class="die empty" aria-hidden="true"></li>') +
    '</ul></div><ul class="dice" role="list" aria-label="Dados">' +
    otherDice.map(([die, index]) => dieHTML(die, index)).join("") +
    "</ul></div>" +
    (available.length
      ? '<div class="notice" style="margin-top:8px">Toca un dado disponible para marcarlo como usado (por el efecto de una carta, por ejemplo).</div>'
      : "")
  );
}
const faceLegendHTML = (faces) =>
  faces
    .map(
      (face) =>
        "<span>" +
        faceIcon(face) +
        escapeHTML(engine.faceName(face)) +
        "</span>",
    )
    .join("");
function diceLegendHTML(dice) {
  return (
    '<div class="legend" aria-label="Resultados de los dados">' +
    faceLegendHTML([
      "Character",
      "Army",
      "Muster",
      "Army/Muster",
      "Event",
      "Eye",
    ]) +
    (dice.factionDie && state.settings.wome
      ? faceLegendHTML([
          "Recruit",
          "Play/Draw",
          "Recruit/Play",
          "Recruit/Draw",
          "Wild",
        ])
      : "") +
    "</div>"
  );
}
function diceSummaryHTML(available) {
  return (
    '<div class="dicerow"><span>Disponibles: <b>' +
    available.length +
    "</b></span>" +
    (state.minionReserved ? "<span>1 apartado para un Servidor</span>" : "") +
    (engine.ringsKnown(state)
      ? "<span>Anillos Élficos de la Sombra: <b>" +
        state.board.rings +
        "</b></span>"
      : "") +
    "</div>"
  );
}
// Table cards that matter at a Hunt roll, and what to do with them.
const HUNT_ROLL_ADVICE = {
  [CARD.FLOCKS_OF_CREBAIN]:
    "Bandadas de Crebain está sobre la mesa: descártala antes de la tirada para sumar +1 a cada dado de Búsqueda",
  [CARD.BALROG]:
    "Balrog de Moria está sobre la mesa: descártala para robar una Loseta de Búsqueda adicional cuando la Comunidad entre en Moria, salga de ella o la atraviese estando declarada o descubierta",
};
function huntRollAdviceHTML() {
  const huntCards = state.cards.table.filter((id) => HUNT_ROLL_ADVICE[id]);
  if (!huntCards.length) return "";
  return (
    '<div class="notice" style="margin-top:8px">En una Tirada de Búsqueda: ' +
    huntCards.map((id) => HUNT_ROLL_ADVICE[id]).join("; ") +
    ".</div>"
  );
}
export function diceHTML() {
  const dice = state.dice,
    available = engine.availableDice(state);
  return (
    '<section class="panel" aria-labelledby="h-dice"><h2 class="ph" id="h-dice">Dados del Ojo <span class="r">' +
    engine.diceCount(state) +
    " Dados de Acción" +
    (dice.factionDie && state.settings.wome ? " + dado de facción" : "") +
    "</span></h2>" +
    SPRITE +
    dicePoolHTML(dice, available) +
    diceLegendHTML(dice) +
    diceSummaryHTML(available) +
    huntRollAdviceHTML() +
    "</section>"
  );
}
