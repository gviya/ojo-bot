// The New game screen: how to play, the level, the expansion, and the Start, Load and debug buttons.
import * as debug from "../debug.js";
import { openLoadArea } from "../modals/index.js";
import { EMBLEM } from "../art/emblem.js";
import { prepareOpening } from "../mentor/index.js";
import * as engine from "../game.js";
import { commit } from "./actions.js";
import { openModal } from "./ask.js";
import {
  APP_NAME,
  APP_SUBTITLE,
  LEGAL,
  MODAL,
  STORAGE_KEY,
} from "./constants.js";
import { find, onClickEach } from "./dom.js";
import { levelChoiceHTML } from "./levels.js";
import { setHistory, setState, state } from "./session.js";
import {
  rememberOptions,
  storageGet,
  storageSet,
  storedOptions,
} from "./storage.js";
import { skipLinkHTML } from "./widgets.js";

// The ways to play. In a full game and in the learning one the app keeps everything of the bot's; in the third the player
// says which parts. The lessons cover the base game.
const KIND = { FULL: "full", LEARN: "learn", CUSTOM: "custom" };
const PARTS = ["dice", "cards", "tracker"];
const EVERYTHING = { dice: true, cards: true, tracker: true };
const KIND_SETTINGS = {
  [KIND.FULL]: EVERYTHING,
  [KIND.LEARN]: {
    ...EVERYTHING,
    wome: false,
    campaign: false,
    mentor: "full",
  },
  [KIND.CUSTOM]: {},
};
// How the last game was started. Options kept before there was a choice tell it by their switches.
export function lastKind(options) {
  if (Object.hasOwn(KIND_SETTINGS, options.kind ?? "")) return options.kind;
  if (options.learn) return KIND.LEARN;
  return PARTS.some((part) => options[part] === false)
    ? KIND.CUSTOM
    : KIND.FULL;
}

const inputHTML = (type, id, title, description, attributes) =>
  '<label class="opt"><input type="' +
  type +
  '" id="opt-' +
  id +
  '" ' +
  attributes +
  "><div><b>" +
  title +
  "</b><span>" +
  description +
  "</span></div></label>";
const switchHTML = (id, checked, title, description) =>
  inputHTML("checkbox", id, title, description, checked ? "checked" : "");
// `kinds`: the ways to play these options belong to; the wiring hides them for the others.
const partHTML = (kinds, html, cls = "inside") =>
  '<div class="' +
  cls +
  '" data-kinds="' +
  kinds.join(" ") +
  '">' +
  html +
  "</div>";
function kindChoiceHTML(options) {
  const chosen = lastKind(options);
  const kindHTML = (kind, title, description) =>
    inputHTML(
      "radio",
      kind,
      title,
      description,
      'name="kind" value="' + kind + '"' + (kind === chosen ? " checked" : ""),
    );
  return (
    '<fieldset class="levels"><legend>¿Cómo quieres jugar?</legend>' +
    kindHTML(
      KIND.FULL,
      "Partida completa",
      "El Ojo lleva sus dados, sus cartas y sus figuras en el mapa de la aplicación. Tú juegas en tu mesa, apuntas aquí lo que haces y él solo pregunta lo que el mapa no le dice.",
    ) +
    kindHTML(
      KIND.LEARN,
      "Para aprender, con un mentor",
      "¿Es tu primera partida? El mentor te guía desde que abres la caja: qué hacer, cómo y por qué, con qué dado actuar y qué está haciendo el Ojo. Va más despacio y usa el juego básico.",
    ) +
    partHTML(
      [KIND.LEARN],
      switchHTML(
        "opening",
        options.opening,
        "Con los cinco primeros turnos preparados",
        "Los dados y las cartas de esos turnos ya están elegidos, para los dos bandos: el mentor te dice qué pieza mover, adónde y por qué, y cada turno te enseña algo nuevo. Desde el turno 6 la partida sigue al azar, con él al lado.",
      ),
    ) +
    kindHTML(
      KIND.CUSTOM,
      "A mi medida",
      "Elige qué lleva la aplicación y qué prefieres llevar tú en la mesa.",
    ) +
    partHTML(
      [KIND.CUSTOM],
      switchHTML(
        "dice",
        options.dice,
        "Los dados del Ojo",
        "La aplicación tira sus Dados de Acción y lleva la Casilla de Búsqueda. Sin esto los tiras tú, y el Ojo te pregunta cuáles le quedan.",
      ) +
        switchHTML(
          "cards",
          options.cards,
          "Las cartas del Ojo",
          "La aplicación baraja sus mazos, roba y descarta, y solo enseña una carta cuando hace falta. Sin esto las guardas tú, y el Ojo te pregunta por ellas.",
        ) +
        switchHTML(
          "tracker",
          options.tracker,
          "El seguimiento del tablero",
          "La aplicación recuerda la Comunidad, los Personajes, las Naciones y los puntos, y el Ojo los consulta. Sin esto te lo pregunta todo.",
        ),
    ) +
    "</fieldset>"
  );
}
// Not in a learning game: there the bot follows its diagrams, which is what the mentor explains.
const planChoiceHTML = (options) =>
  partHTML(
    [KIND.FULL, KIND.CUSTOM],
    "<h3>Cómo juega el Ojo</h3>" +
      switchHTML(
        "campaign",
        options.campaign,
        "Con su propio plan",
        "Mira el mapa, decide por dónde empezar la guerra y cambia de idea si le cierras el paso, así que cada partida va por un lado. Desactívalo para que siga al pie de la letra los diagramas de Queller Bot.",
      ),
    "expansion",
  );
export function setupHTML() {
  const options = {
    ...EVERYTHING,
    wome: false,
    opening: true,
    campaign: true,
    level: engine.LEVEL.NORMAL,
    ...storedOptions(),
  };
  return (
    skipLinkHTML("Saltar a las opciones de Nueva partida") +
    '<header class="setupHero">' +
    EMBLEM +
    "<div><h1>" +
    APP_NAME +
    '</h1><div class="sub">' +
    APP_SUBTITLE +
    '</div></div><nav class="setupTools" aria-label="Herramientas"><button class="btn" data-modal="' +
    MODAL.HELP +
    '">Ayuda</button> <button class="btn" data-modal="' +
    MODAL.GUIDE +
    '">Guía rápida</button> <button class="btn" data-modal="' +
    MODAL.COMPONENTS +
    '">Componentes</button></nav></header>' +
    '<main id="main" tabindex="-1" class="setup"><h2>Nueva partida</h2>' +
    kindChoiceHTML(options) +
    levelChoiceHTML(options.level, "data-level") +
    planChoiceHTML(options) +
    partHTML(
      [KIND.FULL, KIND.CUSTOM],
      "<h3>Expansión</h3>" +
        switchHTML(
          "wome",
          options.wome,
          "Guerreros de la Tierra Media",
          "Añade el mazo de eventos de facción, las cartas de Llamada a la Batalla y el dado de facción. Solo si la tienes en la mesa.",
        ),
      "expansion",
    ) +
    '<div class="setupGo"><button class="btn primary" id="start">Empezar la partida</button><button class="btn" id="loadBtn">Cargar una partida guardada</button><button class="btn ghost" id="debugBtn">Exportar registro de depuración</button></div>' +
    (storageGet(STORAGE_KEY.BROKEN_AUTOSAVE)
      ? '<p class="notice" role="status" style="margin-top:12px;color:var(--bad)">No se pudo mostrar una partida anterior al recargar la página, así que la aplicación ha empezado aquí. Esa partida se conserva en el registro de depuración: expórtalo y envíalo con una descripción de lo que pasó. Al empezar una partida nueva se borra.</p>'
      : "") +
    '<div id="loadArea" hidden style="margin-top:14px"></div>' +
    "</main>" +
    '<footer class="notice setup" aria-label="Licencias y marcas registradas">' +
    LEGAL +
    "</footer>"
  );
}

const chosenKind = () => find("[name=kind]:checked").value;
// Each way to play shows its own options only.
function showParts() {
  const kind = chosenKind();
  document.querySelectorAll("[data-kinds]").forEach((part) => {
    part.hidden = !part.dataset.kinds.split(" ").includes(kind);
  });
}
function startGame() {
  const kind = chosenKind();
  const options = { level: find("[data-level]:checked").value };
  for (const id of [...PARTS, "wome", "opening", "campaign"])
    options[id] = find("#opt-" + id).checked;
  rememberOptions({ ...options, kind });
  const { opening, ...chosen } = options;
  const settings = { ...chosen, ...KIND_SETTINGS[kind] };
  const learning = kind === KIND.LEARN;
  // a learning game keeps every question for the mentor to explain; in any other the map answers the ones it is sure of
  // («Usar el mapa: Responder», changed in Opciones)
  if (!learning) settings.map = engine.MAP_MODE.AUTO;
  // the player's own dice are kept as in the last game (ui/player-turn.js)
  const { fpDice } = storedOptions();
  if (Object.values(engine.FP_DICE).includes(fpDice)) settings.fpDice = fpDice;
  storageSet(STORAGE_KEY.BROKEN_AUTOSAVE, "");
  debug.begin({ action: "newGame", settings }, null);
  const game = engine.newState(settings);
  const { sarumanLead } = storedOptions();
  if (engine.SARUMAN_LEADERSHIP.includes(sarumanLead))
    game.map.sarumanLead = sarumanLead;
  if (learning && opening) prepareOpening(game);
  setState(game);
  setHistory([]);
  engine.log(state, "Partida nueva. Tira para la estrategia inicial del Ojo.");
  debug.finishAction(state);
  commit();
  window.scrollTo(0, 0); // the Start button is at the foot of a long screen: the game begins at its top
}
export function wireSetup() {
  document.querySelectorAll("[name=kind]").forEach((radio) => {
    radio.onchange = showParts;
  });
  showParts();
  find("#start").onclick = startGame;
  find("#loadBtn").onclick = openLoadArea;
  find("#debugBtn").onclick = () => openModal(MODAL.DEBUG);
  onClickEach("[data-modal]", (button) => openModal(button.dataset.modal));
}
