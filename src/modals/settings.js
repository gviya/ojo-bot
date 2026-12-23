// The settings modal: the options that can change mid-game, the debug log button and the About text.
import { MENTOR } from "../mentor/index.js";
import * as engine from "../game.js";
import { MODAL } from "../ui/constants.js";
import * as ui from "../ui/index.js";

const MENTOR_LEVELS = [
  [MENTOR.FULL, "Completa: lo explica todo"],
  [MENTOR.TIPS, "Solo consejos y recordatorios"],
  [MENTOR.OFF, "Ninguna"],
];
const MAP_MODES = [
  [engine.MAP_MODE.SUGGEST, "Sugerir: te dice lo que ve y tú respondes"],
  [engine.MAP_MODE.AUTO, "Responder: contesta solo cuando está seguro"],
  [engine.MAP_MODE.OFF, "No usarlo"],
];
const FP_DICE_MODES = [
  [engine.FP_DICE.COUNT, "Los tiro yo y la aplicación solo los cuenta"],
  [engine.FP_DICE.NOTED, "Los tiro yo y apunto qué ha salido"],
  [engine.FP_DICE.ROLLED, "Los tira la aplicación"],
];
const selectRow = (key, label, description, options, chosen) =>
  '<div class="opt"><div><label for="set-' +
  key +
  '"><b>' +
  label +
  "</b></label><span>" +
  description +
  '</span><select id="set-' +
  key +
  '" class="askctl" data-set="' +
  key +
  '">' +
  options
    .map(
      ([value, text]) =>
        '<option value="' +
        value +
        '"' +
        (chosen === value ? " selected" : "") +
        ">" +
        text +
        "</option>",
    )
    .join("") +
  "</select></div></div>";
const settingsContent = () => ({
  title: "Opciones",
  body: settingsHTML(),
  narrow: true,
});
function settingsHTML() {
  const settings = ui.state.settings;
  const checkbox = (key, label, description, disabled) =>
    '<label class="opt' +
    (disabled ? " dis" : "") +
    '"><input type="checkbox" data-set="' +
    key +
    '" ' +
    (settings[key] ? "checked" : "") +
    (disabled ? ' disabled aria-disabled="true"' : "") +
    "><div><b>" +
    label +
    "</b>" +
    (description ? "<span>" + description + "</span>" : "") +
    "</div></label>";
  return (
    '<div class="body setup" style="margin:0"><p class="notice">Los cambios valen desde la próxima decisión del Ojo.</p>' +
    ui.levelChoiceHTML(settings.level, 'data-set="level"') +
    checkbox(
      "dice",
      "Los dados del Ojo",
      "La aplicación los tira y lleva la Casilla de Búsqueda.",
    ) +
    selectRow(
      "fpDice",
      "Tus Dados de Acción",
      "Si la aplicación sabe qué te ha salido, te enseña lo que puedes hacer con cada dado y el mapa marca adónde. Si los tira ella, empieza en el próximo turno.",
      FP_DICE_MODES,
      settings.fpDice,
    ) +
    checkbox(
      "cards",
      "Las cartas del Ojo",
      "Se elige al preparar la partida; no se puede cambiar a mitad de partida.",
      true,
    ) +
    checkbox(
      "tracker",
      "El seguimiento del tablero",
      "La aplicación recuerda la Comunidad, los Personajes, las Naciones y los puntos, y el Ojo los consulta.",
    ) +
    checkbox(
      "plain",
      "Preguntas explicadas",
      "Pregunta con palabras sencillas y explica cómo comprobarlo. Desactivado, muestra el texto original de los diagramas.",
    ) +
    selectRow(
      "mentor",
      "Ayuda del mentor",
      "Te guía paso a paso y te aconseja qué hacer. Necesita que la aplicación lleve los dados del Ojo y el tablero.",
      MENTOR_LEVELS,
      settings.mentor,
    ) +
    selectRow(
      "map",
      "Usar el mapa",
      "Con el mapa al día (botón «Mapa»), el Ojo mira en él lo que pregunta del tablero. Cuando algo depende de una carta o de algo que el mapa no sabe, te lo sigue preguntando.",
      MAP_MODES,
      settings.map,
    ) +
    checkbox(
      "campaign",
      "El Ojo, con su propio plan",
      "Mira el mapa y decide por dónde llevar la guerra, para que las partidas no se parezcan. Desactivado, sigue sus diagramas al pie de la letra. Necesita el mapa.",
    ) +
    checkbox(
      "wome",
      "Guerreros de la Tierra Media",
      "Se elige al preparar la partida; no se puede cambiar a mitad de partida.",
      true,
    ) +
    '<h3 style="margin-top:18px">Informar de un problema</h3><p class="notice">Si la aplicación hace algo mal, exporta un registro de depuración y envíalo, con una descripción de lo que pasó, a las <a href="https://github.com/gviya/ojo-bot/issues" target="_blank" rel="noopener">incidencias del proyecto en GitHub<span class="sr"> (se abre en una pestaña nueva)</span></a>. El registro recoge la partida, las últimas acciones y los errores.</p><p style="margin-top:8px"><button type="button" class="btn" id="dbgOpen">Exportar registro de depuración</button></p><h3 style="margin-top:18px">Acerca de</h3><p class="notice">El Ojo sin Párpado, versión ' +
    engine.VERSION +
    ".</p>" +
    ui.LEGAL +
    "</div>"
  );
}
// A setting changed mid-game: the decks are rebuilt when WoME changes (or cards come on before any were dealt), and the
// Faction die leaves the pool when WoME goes off.
function applySetting(key, value) {
  const state = ui.state;
  state.settings[key] = value;
  if (
    key === "wome" ||
    (key === "cards" &&
      value &&
      !state.cards.decks.C.length &&
      !state.cards.hand.length)
  ) {
    engine.buildDecks(state);
    engine.log(state, "Mazos rehechos.");
  }
  if (key === "wome" && !value) state.dice.factionDie = false;
}
function wireSettingsModal(modal, el) {
  el.querySelector("#dbgOpen").onclick = () => ui.openModal(MODAL.DEBUG);
  el.querySelectorAll("[data-set]").forEach((input) => {
    input.onchange = () => {
      const key = input.dataset.set;
      const value = input.type === "checkbox" ? input.checked : input.value;
      ui.act(() => applySetting(key, value), { action: "setting", key, value });
    };
  });
}

// What the modal framework needs to show this modal.
export const settings = {
  content: settingsContent,
  wire: wireSettingsModal,
};
