// The game header: turn, phase and strategy chips, the tool buttons.
import { PHASE_LABEL, levelOf, strategyName } from "../game.js";
import { EMBLEM } from "../art/emblem.js";
import { APP_NAME, APP_SUBTITLE, MODAL } from "./constants.js";
import { escapeHTML } from "./dom.js";
import { levelInfo } from "./levels.js";
import { history, state } from "./session.js";

// The header's tool buttons: [modal, label, extra class, group]. On a narrow screen they fold into the Tools menu
// (modals/tools.js). The header shows them in groups: the game, what to look up (in the Consult menu, ui/wire.js opens
// it), and Help with the settings (Help keeps a button of its own, as on the New game screen: WCAG 3.2.6).
export const TOOL_BUTTONS = [
  [MODAL.MAP, "Mapa", "key", "play"],
  [MODAL.SAVE, "Guardar / Cargar", "", "play"],
  [MODAL.GUIDE, "Guía rápida", "ghost", "look"],
  [MODAL.COMPONENTS, "Componentes", "ghost", "look"],
  [MODAL.GLOSSARY, "Glosario", "ghost", "look"],
  [MODAL.FLOW, "Diagramas", "ghost", "look"],
  [MODAL.RULES, "Reglas", "ghost", "look"],
  [MODAL.CALC, "Valor de Ejército", "ghost", "look"],
  [MODAL.HELP, "Ayuda", "ghost", "set"],
  [MODAL.SETTINGS, "Opciones", "ghost", "set"],
];
// Small line drawings for the main buttons, drawn in the button's ink; the label always goes with them.
const icon = (d) =>
  '<svg class="btnIcon" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="' +
  d +
  '"/></svg>';
const ICON = {
  undo: icon("M7 4L3 8l4 4M3 8h9a5 5 0 0 1 0 10H8"),
  [MODAL.MAP]: icon("M2 5l5-2 6 2 5-2v12l-5 2-6-2-5 2zM7 3v12M13 5v12"),
  [MODAL.SAVE]: icon("M4 3h9l3 3v11H4zM7 3v4h6V3M7 17v-5h6v5"),
  look: icon(
    "M3 4h5a2 2 0 0 1 2 2v11a2 2 0 0 0-2-2H3zM17 4h-5a2 2 0 0 0-2 2v11a2 2 0 0 1 2-2h5z",
  ),
  [MODAL.SETTINGS]: icon(
    "M10 7a3 3 0 1 0 0 6a3 3 0 1 0 0-6M10 2v3M10 15v3M2 10h3M15 10h3M4.3 4.3l2.1 2.1M13.6 13.6l2.1 2.1M4.3 15.7l2.1-2.1M13.6 6.4l2.1-2.1",
  ),
  [MODAL.HELP]: icon(
    "M10 2a8 8 0 1 0 0 16a8 8 0 1 0 0-16M7.6 7.6a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5v.6M10 14.6v.1",
  ),
  newGame: icon("M10 4v12M4 10h12"),
};
const toolButtons = (group) =>
  TOOL_BUTTONS.filter((button) => button[3] === group)
    .map(
      ([modalName, label, extraClass]) =>
        '<button class="btn' +
        (extraClass ? " " + extraClass : "") +
        '" data-modal="' +
        modalName +
        '">' +
        (ICON[modalName] ?? "") +
        label +
        "</button>",
    )
    .join("");
const capitalised = (text) => text[0].toUpperCase() + text.slice(1);
export function headerHTML() {
  const phaseLabel = PHASE_LABEL[state.phase] || escapeHTML(state.phase);
  return (
    '<header class="top"><div class="brand">' +
    EMBLEM +
    "<div><h1>" +
    APP_NAME +
    '</h1><span class="sub">' +
    APP_SUBTITLE +
    "</span></div></div>" +
    '<div class="status"><span class="chip">Turno <b>' +
    state.turn +
    "</b></span>" +
    '<span class="chip">' +
    phaseLabel +
    "</span>" +
    (state.strategy
      ? '<span class="chip strat-' +
        state.strategy +
        '">' +
        capitalised(strategyName(state.strategy)) +
        "</span>"
      : "") +
    '<span class="chip levelChip">Nivel <b>' +
    levelInfo(levelOf(state)).name +
    "</b></span>" +
    (state.settings.wome
      ? '<span class="chip"><abbr title="Guerreros de la Tierra Media">GTM</abbr></span>'
      : "") +
    "</div>" +
    '<nav class="tools gameTools" aria-label="Herramientas"><span class="toolGroup"><button class="btn" id="undoBtn" ' +
    (history.length ? "" : "disabled") +
    ' title="Deshacer la última acción">' +
    ICON.undo +
    "Deshacer</button>" +
    toolButtons("play") +
    // what to look up folds into one menu, so the header keeps a few buttons
    '</span><span class="toolGroup look"><button class="btn ghost" id="lookBtn" aria-expanded="false" aria-controls="lookMenu">' +
    ICON.look +
    'Consultar<span class="caret" aria-hidden="true"></span></button><div class="lookMenu" id="lookMenu" hidden>' +
    toolButtons("look") +
    '</div></span><span class="toolGroup">' +
    toolButtons("set") +
    '<button class="btn ghost" id="newGameBtn">' +
    ICON.newGame +
    "Nueva partida</button></span>" +
    '<button class="btn" id="toolsBtn" data-modal="' +
    MODAL.TOOLS +
    '">Herramientas</button></nav></header>'
  );
}
