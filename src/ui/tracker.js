// The board tracker (full or minimal), reading and changing the board, and the table cards a change may trigger. The full
// one is folded in groups whose headings say how things stand.
import { REGIONS } from "../ref/map.js";
import * as engine from "../game.js";
import {
  FP_NATIONS,
  FP_STANCE,
  MINIONS,
  MINION_STATUS,
  cardById,
} from "../game.js";
import { act } from "./actions.js";
import { ask } from "./ask.js";
import { MAP_FORM, MODAL } from "./constants.js";
import { escapeHTML } from "./dom.js";
import { NATION_NAME, joinList } from "./map-words.js";
import { state } from "./session.js";
import { checkboxRowHTML, numberRowHTML } from "./widgets.js";

// The board tracker.
// Tracker rows: a checkbox, a number stepper and a selector (a Free Peoples nation's stance or a minion's status), keyed by
// the tracker path (e.g. "fs.progress").
const trackerId = (path) => "t-" + path.replaceAll(".", "-");
const trackerCheckbox = (path, label) =>
  checkboxRowHTML(
    trackerId(path),
    label,
    boardValue(path),
    'data-t="' + path + '"',
  );
const trackerNumber = (path, label) =>
  numberRowHTML(
    trackerId(path),
    label,
    boardValue(path),
    'data-step="' + path + '"',
  );
// A select over string values: `options` is a list of [value, label].
const trackerSelect = (path, label, options) =>
  '<div class="row"><label for="' +
  trackerId(path) +
  '">' +
  label +
  '</label><select id="' +
  trackerId(path) +
  '" data-t="' +
  path +
  '">' +
  options
    .map(
      ([value, optionLabel]) =>
        '<option value="' +
        value +
        '"' +
        (boardValue(path) === value ? " selected" : "") +
        ">" +
        optionLabel +
        "</option>",
    )
    .join("") +
  "</select></div>";
const FP_STANCE_OPTIONS = [
  [FP_STANCE.PASSIVE, "Pasiva"],
  [FP_STANCE.ACTIVE, "Activa"],
  [FP_STANCE.WAR, "En Guerra"],
];
const fpNationSelect = (path, label) =>
  trackerSelect(path, label, FP_STANCE_OPTIONS);
// A minion is available, in play or eliminated (an eliminated Character never returns, so it is never mustered again).
const MINION_STATUS_OPTIONS = [
  [MINION_STATUS.AVAILABLE, "Disponible"],
  [MINION_STATUS.IN_PLAY, "En juego"],
  [MINION_STATUS.ELIMINATED, "Eliminado"],
];
const minionSelect = (path, label) =>
  trackerSelect(path, label, MINION_STATUS_OPTIONS);
// A Shadow nation's steps above At War on the Political Track.
const shadowNationSelect = (path, label, max) => {
  let options = "";
  for (let steps = 0; steps <= max; steps++)
    options +=
      '<option value="' +
      steps +
      '"' +
      ((boardValue(path) ?? 0) === steps ? " selected" : "") +
      ">" +
      engine.politicalTrackLabel(steps) +
      "</option>";
  return (
    '<div class="row"><label for="' +
    trackerId(path) +
    '">' +
    label +
    '</label><select id="' +
    trackerId(path) +
    '" data-t="' +
    path +
    '" data-num="1">' +
    options +
    "</select></div>"
  );
};
// A group of the full tracker. Its heading tells how things stand (`now`), so it can stay folded.
const groupHTML = (key, title, now, rows, open = false) =>
  '<details class="trackGroup" data-key="track-' +
  key +
  '"' +
  (open ? " open" : "") +
  "><summary><h3>" +
  title +
  '</h3> <span class="now">' +
  now +
  "</span></summary>" +
  rows +
  "</details>";
// What the player has answered about cards in this action: the questions about the board, and the cards that may be played.
// With «Responder» the app judges the cards by itself, and a card it has ruled out is never told: it is hidden in the hand.
const checkRows = () => [
  ...Object.entries(state.situational).map(([key, answer]) => [
    engine.SITUATIONAL_QUESTIONS[key],
    answer,
  ]),
  ...(engine.mapDecides(state)
    ? []
    : Object.keys(state.playable)
        .filter((key) => state.playable[key])
        .map((key) => {
          const combat = key.startsWith("B:");
          const card = cardById[combat ? key.slice(2) : key];
          return [
            "«" +
              card.title +
              "» se puede jugar" +
              (combat ? " como Carta de Combate" : ""),
            true,
          ];
        })),
];
// The answers, with a button to forget them (and the judgements kept in state.playable).
const checkRowsHTML = (rows) =>
  '<div class="situ">' +
  rows
    .map(
      ([words, answer]) =>
        '<div class="row"><span>' +
        escapeHTML(words) +
        "</span><b>" +
        (answer ? "Sí" : "No") +
        "</b></div>",
    )
    .join("") +
  '<div class="row"><span></span><button class="btn small" data-t-reset="1">Olvidar</button></div></div>';
const minionRowsHTML = () =>
  minionSelect("chars.saruman", "Saruman") +
  minionSelect("chars.witchKing", "Rey Brujo") +
  minionSelect("chars.mouth", "Boca de Sauron");
const shadowFactionsHTML = () =>
  trackerCheckbox("factions.corsairs", "Corsarios") +
  trackerCheckbox("factions.dunlendings", "Dunlendinos") +
  trackerCheckbox("factions.spiders", "Arañas");
// Without the full tracker, only the facts the dice pool and card priorities need are tracked.
function minimalFactionsSectionHTML() {
  const uses = [
    state.settings.cards ? "prioridades de cartas" : "",
    state.settings.dice ? "dado de facción" : "",
  ].filter(Boolean);
  return (
    "<h3>Facciones de la Sombra en juego (" +
    uses.join(", ") +
    ")</h3>" +
    shadowFactionsHTML()
  );
}
const huntSectionHTML = () =>
  "<h3>Casilla de Búsqueda y Anillos Élficos</h3>" +
  trackerNumber("fs.companions", "Compañeros en la Comunidad") +
  trackerNumber("rings", "Anillos Élficos en poder de la Sombra");
function minimalTrackerHTML() {
  let html = "";
  if (state.settings.dice)
    html +=
      "<h3>Servidores (los que están en juego determinan la reserva de dados)</h3>" +
      minionRowsHTML();
  if ((state.settings.cards || state.settings.dice) && state.settings.wome)
    html += minimalFactionsSectionHTML();
  if (state.settings.dice) html += huntSectionHTML();
  if (engine.declarationMatters(state))
    html += "<h3>Comunidad</h3>" + declaredRowHTML();
  const rows = state.settings.cards ? checkRows() : [];
  if (rows.length)
    html +=
      "<h3>Lo que has respondido de sus cartas</h3>" + checkRowsHTML(rows);
  if (!html) return "";
  return (
    '<section class="panel" aria-labelledby="h-track"><h2 class="ph" id="h-track" tabindex="-1">Seguimiento del tablero <span class="r">mínimo</span></h2>' +
    trackerNoticeHTML() +
    '<div class="tracker">' +
    html +
    "</div></section>"
  );
}
// With cards tracked, a tracker change can open a question about a card on the table: say so before it happens (WCAG 3.2.2).
const trackerNoticeHTML = () =>
  state.settings.cards
    ? '<p class="notice" style="margin:0 0 8px">Un cambio aquí puede preguntarte si se descarta una carta que está sobre la mesa.</p>'
    : "";
// A one-shot event, not a board field (the Progress counter stays Hidden), shown while a table card it may discard is in play.
const declaredRowHTML = () =>
  engine.declarationMatters(state)
    ? '<div class="row"><span id="t-fs-declared-what">Comunidad declarada en una Ciudad o un Baluarte de una Nación de los Pueblos Libres</span><button class="btn small" id="t-fs-declared" aria-describedby="t-fs-declared-what">Declarada</button></div>'
    : "";
function scoreGroupHTML() {
  const { shadowVP, fpVP, corruption } = state.board;
  return groupHTML(
    "score",
    "Puntuación",
    "Sombra " +
      shadowVP +
      ", Pueblos Libres " +
      fpVP +
      ", Corrupción " +
      corruption,
    trackerNumber("shadowVP", "Puntos de Victoria de la Sombra") +
      trackerNumber("fpVP", "Puntos de Victoria de los Pueblos Libres") +
      trackerNumber("corruption", "Corrupción") +
      trackerNumber("rings", "Anillos Élficos en poder de la Sombra"),
    true,
  );
}
function fellowshipNow({ mordor, mordorStep, revealed, progress, companions }) {
  const where = mordor ? "En Mordor" : revealed ? "Descubierta" : "Oculta";
  return (
    where +
    (mordor
      ? ", paso " + mordorStep + " de " + engine.MORDOR_STEPS
      : ", Avance " + progress) +
    ", " +
    (companions === 1 ? "1 Compañero" : companions + " Compañeros")
  );
}
// Where the figure stands: read off the map when it is in use (engine/follow.js), told with three switches otherwise.
const figureRowsHTML = () =>
  engine.mapUsable(state)
    ? state.board.fs.mordor
      ? ""
      : '<div class="row"><span>Figura en ' +
        escapeHTML(REGIONS[state.map.fellowship].name) +
        '</span><button type="button" class="btn small" data-modal="' +
        MODAL.MAP +
        '" data-form="' +
        MAP_FORM.MORE +
        '">Moverla</button></div>'
    : trackerCheckbox("fs.atStart", "Figura en Rivendel") +
      trackerCheckbox(
        "fs.inFPSettlement",
        "Figura en una región con un Asentamiento de los Pueblos Libres",
      ) +
      trackerCheckbox(
        "fs.inStrongholdOrSea",
        "Figura en un Baluarte o en el mar",
      );
const fellowshipGroupHTML = () =>
  groupHTML(
    "fellowship",
    "Comunidad",
    fellowshipNow(state.board.fs),
    trackerNumber("fs.progress", "Ficha de Avance") +
      trackerNumber("fs.companions", "Compañeros en la Comunidad") +
      trackerCheckbox("fs.revealed", "Descubierta") +
      trackerCheckbox("fs.mordor", "En el Marcador de Mordor") +
      (state.board.fs.mordor
        ? trackerNumber("fs.mordorStep", "Pasos dados por Mordor")
        : "") +
      figureRowsHTML() +
      trackerCheckbox("fs.guideGollum", "Gollum es el Guía"),
  );
const CHARACTER_NAME = {
  saruman: "Saruman",
  witchKing: "Rey Brujo",
  mouth: "Boca de Sauron",
  gandalfWhite: "Gandalf el Blanco",
  aragorn: "Aragorn",
};
function charactersGroupHTML() {
  const { chars, nazgul } = state.board;
  const present = Object.keys(CHARACTER_NAME).filter((key) =>
    MINIONS.includes(key) ? chars[key] === MINION_STATUS.IN_PLAY : chars[key],
  );
  return groupHTML(
    "characters",
    "Personajes",
    joinList([
      nazgul + " Nazgûl",
      ...present.map((key) => CHARACTER_NAME[key]),
    ]),
    minionRowsHTML() +
      trackerNumber("nazgul", "Nazgûl en el mapa") +
      trackerCheckbox("chars.gandalfWhite", "Gandalf el Blanco") +
      trackerCheckbox("chars.aragorn", "Aragorn, Heredero de Isildur"),
  );
}
const atWar = (nations) =>
  nations.length
    ? "En Guerra: " + joinList(nations.map((nation) => NATION_NAME[nation]))
    : "Ninguna En Guerra";
const SHADOW_NATIONS = ["sauron", "isengard", "se"];
const shadowNationsGroupHTML = () =>
  groupHTML(
    "shadow",
    "Naciones de la Sombra",
    atWar(SHADOW_NATIONS.filter((key) => state.board.nations[key] === 0)),
    shadowNationSelect("nations.sauron", "Sauron", 3) +
      shadowNationSelect("nations.isengard", "Isengard", 3) +
      shadowNationSelect("nations.se", "Hombres del Sur y Hombres del Este", 3),
  );
const fpNationsGroupHTML = () =>
  groupHTML(
    "fp",
    "Naciones de los Pueblos Libres",
    atWar(
      FP_NATIONS.filter((key) => state.board.nations[key] === FP_STANCE.WAR),
    ),
    fpNationSelect("nations.gondor", "Gondor") +
      fpNationSelect("nations.rohan", "Rohan") +
      fpNationSelect("nations.north", "El Norte") +
      fpNationSelect("nations.dwarves", "Enanos") +
      fpNationSelect("nations.elves", "Elfos"),
  );
const FACTION_NAME = {
  corsairs: "Corsarios",
  dunlendings: "Dunlendinos",
  spiders: "Arañas",
  ents: "Ents",
  eagles: "Águilas",
  deadmen: "Muertos de El Sagrario",
};
function factionsGroupHTML() {
  const { factions } = state.board;
  const present = Object.keys(FACTION_NAME).filter((key) => factions[key]);
  return groupHTML(
    "factions",
    "Facciones",
    present.length
      ? "En juego: " + joinList(present.map((key) => FACTION_NAME[key]))
      : "Ninguna en juego",
    shadowFactionsHTML() +
      trackerCheckbox("factions.ents", "Ents") +
      trackerCheckbox("factions.eagles", "Águilas") +
      trackerCheckbox("factions.deadmen", "Muertos de El Sagrario"),
  );
}
function checksGroupHTML() {
  const rows = checkRows();
  if (!rows.length) return "";
  return groupHTML(
    "checks",
    "Lo que has respondido de sus cartas",
    rows.length === 1 ? "1 respuesta" : rows.length + " respuestas",
    checkRowsHTML(rows),
  );
}
export function trackerHTML() {
  if (!state.settings.tracker) return minimalTrackerHTML();
  return (
    '<section class="panel" aria-labelledby="h-track"><h2 class="ph" id="h-track" tabindex="-1">Seguimiento del tablero</h2>' +
    trackerNoticeHTML() +
    '<div class="tracker">' +
    scoreGroupHTML() +
    declaredRowHTML() +
    fellowshipGroupHTML() +
    charactersGroupHTML() +
    shadowNationsGroupHTML() +
    fpNationsGroupHTML() +
    (state.settings.wome ? factionsGroupHTML() : "") +
    checksGroupHTML() +
    "</div></section>"
  );
}
// dotted paths into state.board ("fs.progress"): each step must be a field the board already has, so a path can
// neither reach a prototype nor add a field
function boardSlot(path) {
  const keys = path.split(".");
  const key = keys.pop();
  let object = state.board;
  for (const step of keys) {
    if (!Object.hasOwn(object, step))
      throw new Error("Campo del tablero desconocido: " + path);
    object = object[step];
  }
  if (!Object.hasOwn(object, key))
    throw new Error("Campo del tablero desconocido: " + path);
  return { object, key };
}
export function boardValue(path) {
  const { object, key } = boardSlot(path);
  return object[key];
}
function setBoardValue(path, value) {
  const { object, key } = boardSlot(path);
  object[key] = value;
}
// Run a tracker action that may trigger table cards, then ask about each card it triggered.
function actThenAsk(fn, info, onDone) {
  let asks = [];
  act(() => {
    asks = fn();
  }, info);
  askAboutTriggeredCards(asks, onDone);
}
// Ask about each table card the change may have triggered, one dialog after another.
function askAboutTriggeredCards(asks, onDone) {
  const askNextTriggeredCard = () => {
    const pending = asks.shift();
    if (!pending) {
      onDone?.();
      return;
    }
    ask({
      title: "¿Descartar «" + cardById[pending.card].title + "»?",
      text: pending.q,
      buttons: [
        { v: "ok", label: "Descartarla", primary: true },
        { v: "no", label: "Conservarla" },
      ],
      onPick: (choice) => {
        if (choice === "ok")
          act(
            () =>
              engine.leaveTable(
                state,
                pending.card,
                "se cumplió su condición de descarte",
              ),
            { action: "tableTrigger", card: pending.card },
          );
        askNextTriggeredCard();
      },
    });
  };
  askNextTriggeredCard();
}
// A tracker change: apply it, forget the cached card checks it may affect, then ask about the table cards whose discard
// condition the app cannot judge itself.
export function trackerChange(path, value) {
  const from = boardValue(path);
  actThenAsk(
    () => {
      setBoardValue(path, value);
      if (path === "chars.witchKing" && value === MINION_STATUS.IN_PLAY)
        engine.witchKingEntersPlay(state);
      if (/^(nations|chars|fs|factions)\./.test(path) || path === "rings")
        state.playable = {};
      return engine.tableTriggers(state, { key: path, from, to: value });
    },
    { action: "tracker", key: path, from, to: value },
  );
}
// The Declared button; onDone runs after the last question (the row is gone once its cards are).
export function fellowshipDeclared(onDone) {
  actThenAsk(
    () => engine.fellowshipDeclared(state),
    { action: "fellowshipDeclared" },
    onDone,
  );
}
