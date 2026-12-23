// The Map window: the whole map on top and, under it, the search and the chosen region, with what stands there and what
// can be noted in it (map-forms.js), so that the app's copy of the board (state.map, engine/map.js) keeps in step with
// the table. Its other tabs hold what each side can do next (ui/plays-report.js), the Political Track, the cards on the table and every army. Each change goes through
// ui.act, so Undo takes it back like any other.
import { REGIONS, ZONES } from "../ref/map.js";
import { mentorMemory, mentorOn } from "../mentor/index.js";
import * as engine from "../game.js";
import { MAP_FORM as FORM } from "../ui/constants.js";
import { escapeHTML as esc } from "../ui/dom.js";
import * as ui from "../ui/index.js";
import { closeModal, renderModal } from "./framework.js";
import { BOARD_KEY, ZOOMS, boardHTML } from "./map-board.js";
import {
  FORM_ASKS,
  FORM_LABEL,
  ableAt,
  actsHTML,
  armyTag,
  battleFor,
  boardMarks,
  formHTML,
  formsFor,
  groupsIn,
  isForm,
  runForm,
  tapWith,
} from "./map-forms.js";
import { tableCardsHTML, trackHTML } from "./map-track.js";
import { joinList, nationsText, ofNation, unitsText } from "../ui/map-words.js";

// The window's parts, one shown at a time.
const TAB = {
  MAP: "map",
  PLAYS: "plays",
  TRACK: "track",
  CARDS: "cards",
  LIST: "list",
};
const TAB_LABEL = {
  [TAB.MAP]: "Tablero",
  [TAB.PLAYS]: "Jugadas",
  [TAB.TRACK]: "Marcador Político",
  [TAB.CARDS]: "Cartas en mesa",
  [TAB.LIST]: "Ejércitos",
};

// What the window shows: the region, the open form and what has been picked in it, why it could not be noted, and what
// has just been (`done`, its words; `noted`, its form; `news`, what follows from it by the rules). Kept while the page is open.
const viewOf = (region, form = null, draft = {}) => ({
  region,
  form,
  draft,
  error: "",
  done: "",
  noted: null,
  news: [],
});
let view = viewOf(null);
// The player's own action, noted from the card of their turn: {face}, the die it is made with (null when the app does not
// know it), or null. The map then marks where it can begin, and the window ends it.
let guide = null;
let zoom = ZOOMS[0];
let tab = TAB.MAP;
let trackError = "";
// the questions about cards on the table that a change has left (engine/triggers.js)
let asks = [];
// Where the drawn map and the window are scrolled to, kept across re-renders; a region chosen from a list is brought
// into view on the map, and what has just been opened under the map (`show`, a selector) into view in the window. On a
// phone the map is wider than the screen: the first time it opens where the Fellowship is.
let boardScroll = null;
let windowScroll = 0;
let centreRegion = false;
let show = null;
// The board as it was when the window opened: a question of the bot's still open is asked again if it has changed.
let boardBefore = null;
const boardNow = () =>
  ui.state &&
  JSON.stringify([ui.state.map, ui.state.board.nations, ui.state.board.chars]);
const copyOf = (value) => JSON.parse(JSON.stringify(value));

// Open a region under the map, with a form when it can be used there.
function openRegion(id, form = null, draft = {}) {
  const region = REGIONS[id] ? id : null;
  const usable =
    region && form && formsFor(ui.state.map, region).includes(form);
  view = viewOf(region, usable ? form : null, usable ? draft : {});
  if (region && form && !usable)
    view.error = "En " + REGIONS[id].name + " no hay ningún Ejército.";
}

// ---- The window's HTML

function tabsHTML() {
  return (
    '<div class="mapTabs" role="group" aria-label="Partes de la ventana Mapa">' +
    Object.values(TAB)
      .map(
        (each) =>
          '<button type="button" class="btn' +
          (each === tab ? " primary" : "") +
          '" data-map-tab="' +
          each +
          '" aria-pressed="' +
          (each === tab) +
          '">' +
          TAB_LABEL[each] +
          "</button>",
      )
      .join("") +
    "</div>"
  );
}
function zoomHTML() {
  const at = ZOOMS.indexOf(zoom);
  return (
    '<div class="mapZoom" role="group" aria-label="Tamaño del mapa"><button type="button" class="btn small" data-map-zoom="-1"' +
    (at === 0 ? " disabled" : "") +
    '>Alejar</button><button type="button" class="btn small" data-map-zoom="1"' +
    (at === ZOOMS.length - 1 ? " disabled" : "") +
    ">Acercar</button></div>"
  );
}
const regionName = (id) => esc(REGIONS[id].name);
const byName = (a, b) => REGIONS[a].name.localeCompare(REGIONS[b].name, "es");
const regionButton = (id, extra = "") =>
  '<button type="button" class="btn small" data-map-region="' +
  id +
  '">' +
  regionName(id) +
  extra +
  "</button>";
function regionSelectHTML() {
  return (
    '<div class="mapPick"><label for="map-region">Busca una región:</label><select id="map-region" class="askctl"><option value="">Elige una región…</option>' +
    ZONES.map(
      ([zone, ids]) =>
        '<optgroup label="' +
        zone +
        '">' +
        [...ids]
          .sort(byName)
          .map(
            (id) =>
              '<option value="' +
              id +
              '"' +
              (id === view.region ? " selected" : "") +
              ">" +
              regionName(id) +
              "</option>",
          )
          .join("") +
        "</optgroup>",
    ).join("") +
    "</select></div>"
  );
}

// What a region is, in a sentence: "Baluarte de Gondor, 2 Puntos de Victoria. Capturado por la Sombra."
const SITE_NAME = {
  town: "Villa",
  city: "Ciudad",
  stronghold: "Baluarte",
  fortification: "Fortificación",
};
const SITE_POINTS = { city: "1 Punto", stronghold: "2 Puntos" };
function regionFacts(map, id) {
  const { nation, site } = REGIONS[id];
  return (
    (SITE_NAME[site] ?? "Región") +
    " " +
    (nation ? ofNation(nation) : "sin Nación") +
    (SITE_POINTS[site] ? ", " + SITE_POINTS[site] + " de Victoria" : "") +
    "." +
    (map.control[id]
      ? (site === "stronghold" ? " Capturado" : " Capturada") +
        " por " +
        (map.control[id] === engine.SIDE.FP
          ? "los Pueblos Libres."
          : "la Sombra.")
      : "")
  );
}
// Who stands there: every group of figures, the Characters and the Fellowship.
function groupWords(group) {
  const yours = group.side === engine.SIDE.FP;
  const who = group.units
    ? yours
      ? "Tu Ejército"
      : "Ejército del Ojo"
    : yours
      ? "Tus figuras"
      : "Nazgûl del Ojo";
  return (
    "<p><b>" +
    who +
    (group.inside ? " dentro del Baluarte" : "") +
    ":</b> " +
    esc(nationsText(group.nations)) +
    (group.units
      ? ' <span class="mapSide">(' + unitsText(group.units) + ")</span>"
      : "") +
    ".</p>"
  );
}
function standingHTML(map, id) {
  const groups = groupsIn(map, id);
  const chars = Object.keys(map.chars)
    .filter((key) => map.chars[key] === id)
    .map((key) => engine.MAP_CHARACTERS[key].name);
  return (
    (groups.map(groupWords).join("") || "<p>No hay ningún Ejército.</p>") +
    (chars.length ? "<p><b>Personajes:</b> " + joinList(chars) + ".</p>" : "") +
    (map.fellowship === id ? "<p><b>La Comunidad está aquí.</b></p>" : "")
  );
}
// The player's action may go on, with another army or another Settlement, or end here.
const GOES_ON = {
  [FORM.MOVE]: ({ face }) =>
    engine.asksForLeader(face) ? "" : "Mover otro Ejército",
  [FORM.MUSTER]: () => "Reclutar en otro sitio",
};
const mayEnd = () => !!guide && boardBefore !== boardNow() && ui.mayEndAction();
const endHTML = (form = null) =>
  mayEnd()
    ? '<p class="mapDo mapEnd"><button type="button" class="btn primary" data-map-end>' +
      (engine.botDice(ui.state)
        ? "Ya he actuado: le toca al Ojo"
        : "Ya he actuado") +
      "</button>" +
      (GOES_ON[form]?.(guide)
        ? '<button type="button" class="btn" data-map-again="' +
          form +
          '">' +
          GOES_ON[form](guide) +
          "</button>"
        : "") +
      "</p>"
    : "";
function doneHTML() {
  if (!view.done && !view.news.length) return "";
  return (
    '<div class="mapDone" role="status" tabindex="-1">' +
    (view.done ? "<p>Apuntado: " + esc(view.done) + ".</p>" : "") +
    ui.newsHTML(view.news) +
    "</div>" +
    endHTML(view.noted)
  );
}
// Where the player's action can begin: the regions marked on the map, by name.
const NOBODY = {
  [FORM.MOVE]: ({ face }) =>
    engine.asksForLeader(face)
      ? "Ningún Ejército tuyo con un Líder o un Personaje puede moverse."
      : "Ningún Ejército tuyo puede moverse.",
  [FORM.ATTACK]: ({ face }) =>
    "Ningún Ejército tuyo" +
    (engine.asksForLeader(face) ? " con un Líder o un Personaje" : "") +
    " puede atacar: hace falta que esté En Guerra y tenga al lado un Ejército enemigo.",
  [FORM.MUSTER]: () =>
    "Con un dado no puedes reclutar en ningún sitio: ninguna de tus Naciones En Guerra tiene un Asentamiento libre y refuerzos.",
};
function ableHTML(state, form) {
  if (!guide || !NOBODY[form]) return "";
  const able = ableAt(state, form, guide.face);
  return able.length
    ? '<p class="mapHint">El mapa tiene marcadas las regiones donde puedes hacerlo con un dado. Con una carta, toca la que diga.</p><details class="mapNear"><summary>Verlas en una lista (' +
        able.length +
        ')</summary><div class="mapLinks">' +
        able.map((id) => regionButton(id, armyTag(state.map, id))).join("") +
        "</div></details>"
    : '<p class="mapHint">' +
        NOBODY[form](guide) +
        " Con una carta, toca la región que diga.</p>";
}
function regionHTML(state, id) {
  const { map } = state;
  const near = [...engine.neighboursOf(id)].sort(byName);
  return (
    '<section class="mapRegion" aria-labelledby="map-name"><div class="mapWhat"><h3 id="map-name" tabindex="-1">' +
    regionName(id) +
    '</h3><p class="mapFacts">' +
    regionFacts(map, id) +
    "</p>" +
    standingHTML(map, id) +
    '<details class="mapNear"><summary>Regiones adyacentes (' +
    near.length +
    ')</summary><p class="mapSide">El número son las unidades del Ejército que hay en cada una.</p><div class="mapLinks">' +
    near.map((next) => regionButton(next, armyTag(map, next))).join("") +
    '</div></details></div><div class="mapChange">' +
    doneHTML() +
    (view.form
      ? formHTML(state, id, view)
      : (view.error
          ? '<p class="mapError" role="alert">' + esc(view.error) + "</p>"
          : "") + actsHTML(map, id)) +
    "</div></section>"
  );
}
// Under the map: what to touch first, the search, and the chosen region with what can be noted in it.
function panelHTML(state) {
  const { region, form } = view;
  return (
    '<div class="mapPanel"><div class="mapFind">' +
    (region
      ? ""
      : '<p class="mapEmpty' +
        (form ? " mapNext" : "") +
        '">' +
        (FORM_ASKS[form] ??
          "Toca una región en el mapa para ver qué hay en ella y apuntar lo que cambia: mover un Ejército, atacar, quitar bajas, añadir tropas o corregirla.") +
        "</p>") +
    regionSelectHTML() +
    (region
      ? '<button type="button" class="btn small" data-map-up>Volver al mapa</button>'
      : "") +
    "</div>" +
    (region ? regionHTML(state, region) : doneHTML() + ableHTML(state, form)) +
    "</div>"
  );
}

// Everything on the board at a glance.
function overviewHTML(map) {
  const chars = Object.entries(map.chars);
  const rows = (side) =>
    engine
      .allArmies(map)
      .filter((army) => army.side === side)
      .map(
        (army) =>
          "<li>" +
          regionButton(army.id) +
          (army.inside ? " (dentro del Baluarte)" : "") +
          " " +
          esc(nationsText(army.nations)) +
          "</li>",
      )
      .join("");
  return (
    '<section class="mapAll" aria-labelledby="map-all"><h3 id="map-all">Dónde está cada cosa</h3><p><b>La Comunidad:</b> ' +
    (map.fellowship
      ? regionButton(map.fellowship)
      : "en el Marcador de Mordor o sin apuntar") +
    "</p>" +
    (chars.length
      ? "<p><b>Personajes en el mapa:</b> " +
        joinList(
          chars.map(
            ([key, id]) =>
              engine.MAP_CHARACTERS[key].name + " (" + regionName(id) + ")",
          ),
        ) +
        ".</p>"
      : "") +
    '<h4>Tus Ejércitos</h4><ul class="mapList">' +
    rows(engine.SIDE.FP) +
    '</ul><h4>Ejércitos del Ojo</h4><ul class="mapList">' +
    rows(engine.SIDE.SHADOW) +
    "</ul></section>"
  );
}
function askHTML() {
  const [ask] = asks;
  if (!ask) return "";
  return (
    '<div class="notice" role="alert"><p>' +
    esc(ask.q) +
    '</p><p class="mapDo"><button type="button" class="btn small primary" data-map-ask="drop">Sí, se descarta</button> <button type="button" class="btn small" data-map-ask="keep">No, sigue en mesa</button></p></div>'
  );
}
function noticesHTML(state) {
  const notices = [];
  if (state.map.fromStart)
    notices.push(
      'Esta partida se guardó antes de que la aplicación llevara el mapa, así que ahora tiene las figuras del principio de la partida. Corrígelo con «Corregir» para que coincida con tu mesa y después pulsa <button type="button" class="btn small" data-map-do="confirmed">Ya coincide con mi mesa</button>',
    );
  if (state.settings.map === engine.MAP_MODE.OFF)
    notices.push(
      "El Ojo no usa el mapa: está desactivado en Opciones. Puedes consultarlo y apuntar en él igualmente.",
    );
  return (
    notices.map((text) => '<p class="notice">' + text + "</p>").join("") +
    askHTML()
  );
}
function tabContent(state) {
  if (tab === TAB.TRACK) return trackHTML(state, trackError) + endHTML();
  if (tab === TAB.CARDS) return tableCardsHTML(state);
  if (tab === TAB.LIST) return overviewHTML(state.map);
  if (tab === TAB.PLAYS) return ui.playsHTML();
  if (
    view.region &&
    view.form &&
    !formsFor(state.map, view.region).includes(view.form)
  )
    view = viewOf(view.region);
  return (
    '<div class="mapStage">' +
    boardHTML(state.map, {
      ...boardMarks(state, view.region, view, guide),
      selected: view.region,
      zoom,
    }) +
    zoomHTML() +
    "</div>" +
    panelHTML(state) +
    BOARD_KEY
  );
}
function mapContent() {
  const state = ui.state;
  return {
    title: "Mapa",
    tools: state ? tabsHTML() : "",
    body:
      '<div class="body map">' +
      (state
        ? noticesHTML(state) + tabContent(state)
        : '<p class="notice">Empieza o carga una partida para ver su mapa.</p>') +
      "</div>",
    wide: true,
  };
}

// ---- Changing the board

const REGION_PANEL = ".mapPanel";
const FORM_PANEL = ".mapForm";
const focusCalmly = (selector) =>
  ui.find(selector)?.focus({ preventScroll: true });
// Put it on the board: a form's change, or another button's. It is first tried on a copy of the game: a refusal is shown
// in the form and the game is not touched.
function runDo(name, button) {
  const { region, draft } = view;
  const change = (state) => runForm(state, region, name, draft, button.dataset);
  let refusal;
  try {
    const outcome = change(copyOf(ui.state));
    refusal = typeof outcome === "string" ? outcome : "";
  } catch (error) {
    refusal = error.message;
  }
  if (refusal) {
    view.error = refusal;
    show = FORM_PANEL;
    renderModal();
    return;
  }
  if (name === FORM.ATTACK) {
    const battle = battleFor(ui.state, region, draft);
    view = viewOf(region);
    boardBefore = null; // the battle's own questions are asked with the board as it is
    closeModal();
    ui.startBattleOnMap(battle);
    ui.find(".prompt")?.focus();
    return;
  }
  const words = button.textContent.trim();
  ui.act(
    () => {
      if (region)
        engine.log(
          ui.state,
          "Mapa: apuntas «" + words + "» en " + REGIONS[region].name + ".",
        );
      const outcome = change(ui.state);
      if (Array.isArray(outcome)) asks = outcome;
    },
    { action: "map", what: name, region },
  );
  if (name === "lead")
    ui.rememberOptions({ sarumanLead: ui.state.map.sarumanLead });
  if (isForm(name))
    openRegion(name === FORM.MOVE ? engine.regionOf(draft.to) : region);
  else view.error = "";
  view.done = isForm(name) ? words : "";
  view.noted = isForm(name) ? name : null;
  view.news = ui.news;
  show = REGION_PANEL;
  renderModal();
  if (view.done || view.news.length) focusCalmly(".mapDone");
}
// The player's action ends: the window closes and the game goes on as the card's own button does.
function endAction() {
  closeModal();
  ui.endAction();
}
// The answer about a card on the table.
function settleAsk(drop) {
  const [ask] = asks;
  asks = asks.slice(1);
  if (drop)
    ui.act(
      () =>
        engine.leaveTable(
          ui.state,
          ask.card,
          "se cumplió su condición de descarte",
        ),
      { action: "tableTrigger", card: ask.card },
    );
  renderModal();
}
// The Political Track and the table cards: a change is tried on a copy first, like the board.
function runTrack(change, focus) {
  try {
    change(copyOf(ui.state));
  } catch (error) {
    trackError = error.message;
    renderModal();
    return;
  }
  trackError = "";
  ui.act(
    () => {
      const outcome = change(ui.state);
      if (Array.isArray(outcome)) asks = outcome;
    },
    { action: "map", what: "track" },
  );
  renderModal();
  if (focus) ui.find(focus)?.focus();
}
const TABLE_TITLE_MAX = 80;
function addTableCard(which) {
  const input = ui.find("#map-card-" + which);
  const side = which === "fp-other" ? "fp" : which;
  const title = (input?.value ?? "").trim().slice(0, TABLE_TITLE_MAX);
  if (!title || ui.state.map.tableCards[side].includes(title)) return;
  runTrack((state) => {
    state.map.tableCards[side].push(title);
  }, "#map-card-" + which);
}

// ---- Picking in the forms

// What picking something else undoes: another army starts over, and another nation or side of the walls has its figures.
const RESETS = {
  group: ["how", "n", "to", "byCard", "attacked"],
  nation: ["n", "fixes"],
  at: ["n", "fixes", "nation"],
};
function pick(key, value) {
  for (const each of RESETS[key] ?? []) delete view.draft[each];
  view.draft[key] = value;
  view.error = "";
  renderModal();
}
function count(button) {
  const { mapCount: key, d, max } = button.dataset;
  const n = (view.draft.n ??= {});
  n[key] = Math.max(0, Math.min(Number(max), (n[key] ?? 0) + Number(d)));
  view.error = "";
  renderModal();
}
function countAll(button) {
  const n = (view.draft.n ??= {});
  for (const pair of button.dataset.mapAll.split(",")) {
    const [key, max] = pair.split(":");
    n[key] = Number(max);
  }
  view.error = "";
  renderModal();
}
function openForm({ mapForm: form, to }) {
  view = viewOf(view.region, form, to ? { to } : {});
  show = FORM_PANEL;
  renderModal();
  focusCalmly("#map-form");
}
// A press on a region: with a form open that needs another region, it picks it; otherwise it opens below the map.
function press(button) {
  const id = button.dataset.mapRegion;
  const onBoard = button.tagName.toLowerCase() === "g";
  const tapped =
    onBoard && view.form ? tapWith(ui.state, view.region, view, id) : null;
  if (tapped) {
    view.error = tapped.error ?? "";
    if (tapped.to) view.draft.to = tapped.to;
    show = FORM_PANEL;
    renderModal();
    focusCalmly('.mapForm [data-map-do="' + view.form + '"]');
    return;
  }
  tab = TAB.MAP;
  centreRegion = !onBoard;
  openRegion(id, view.region ? null : view.form);
  show = REGION_PANEL;
  renderModal();
  focusCalmly("#map-name");
}

// ---- Wiring

function wireBoardScroll(el) {
  const board = el.querySelector(".mapBoard");
  if (!board) return;
  [board.scrollLeft, board.scrollTop] = boardScroll ?? [0, 0];
  const on =
    (centreRegion && board.querySelector(".mapArea.on .mapCell")) ||
    (!boardScroll && board.querySelector(".mapFs"));
  centreRegion = false;
  if (on) {
    const box = board.getBoundingClientRect();
    const cell = on.getBoundingClientRect();
    board.scrollLeft += cell.left + cell.width / 2 - (box.left + box.width / 2);
    board.scrollTop += cell.top + cell.height / 2 - (box.top + box.height / 2);
  }
  boardScroll = [board.scrollLeft, board.scrollTop];
  board.onscroll = () => (boardScroll = [board.scrollLeft, board.scrollTop]);
}
// The window keeps its place when it is drawn again; then what was just opened slides into view, and no further, so that
// as much of the map as possible stays in sight.
const calmMotion = () =>
  !globalThis.matchMedia?.("(prefers-reduced-motion: no-preference)").matches;
function wireWindowScroll(el) {
  const body = el.querySelector(".body");
  body.scrollTop = windowScroll;
  body.onscroll = () => (windowScroll = body.scrollTop);
  const opened = show && el.querySelector(show);
  show = null;
  opened?.scrollIntoView({
    block: "nearest",
    behavior: calmMotion() ? "auto" : "smooth",
  });
}
function wireSearch(el) {
  const select = el.querySelector("#map-region");
  if (select)
    select.onchange = () => {
      openRegion(select.value, view.region ? null : view.form);
      centreRegion = true;
      show = REGION_PANEL;
      renderModal();
    };
  const up = el.querySelector("[data-map-up]");
  if (up)
    up.onclick = () => {
      const region = el.querySelector(".mapArea.on");
      el.querySelector(".mapStage").scrollIntoView({
        block: "start",
        behavior: calmMotion() ? "auto" : "smooth",
      });
      region?.focus({ preventScroll: true });
    };
}
function wireRegions(el) {
  ui.onClickEach("[data-map-region]", press, el);
  // the drawn regions are SVG groups with role="button": Enter and Space open them too
  el.querySelectorAll("g[data-map-region]").forEach(
    (region) =>
      (region.onkeydown = (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        press(region);
      }),
  );
}
function wireTabs(el) {
  ui.onClickEach(
    "[data-map-tab]",
    (button) => {
      tab = button.dataset.mapTab;
      windowScroll = 0;
      renderModal();
    },
    el,
  );
  ui.onClickEach(
    "[data-map-zoom]",
    (button) => {
      const at = ZOOMS.indexOf(zoom) + Number(button.dataset.mapZoom);
      const next = ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, at))];
      boardScroll = boardScroll.map((n) => (n * next) / zoom);
      zoom = next;
      centreRegion = !!view.region;
      renderModal();
    },
    el,
  );
}
function wireForms(el) {
  ui.onClickEach("[data-map-form]", (button) => openForm(button.dataset), el);
  ui.onClickEach(
    "[data-map-cancel]",
    () => {
      const { form } = view;
      view = viewOf(view.region);
      renderModal();
      focusCalmly('[data-map-form="' + form + '"]');
    },
    el,
  );
  ui.onClickEach(
    "[data-map-pick]",
    (button) => pick(button.dataset.mapPick, button.dataset.id),
    el,
  );
  ui.onClickEach("[data-map-count]", count, el);
  ui.onClickEach("[data-map-all]", countAll, el);
  ui.onClickEach(
    "[data-map-do]",
    (button) => runDo(button.dataset.mapDo, button),
    el,
  );
  ui.onClickEach("[data-map-end]", endAction, el);
  ui.onClickEach(
    "[data-map-again]",
    (button) => {
      view = viewOf(null, button.dataset.mapAgain);
      show = REGION_PANEL;
      renderModal();
      focusCalmly(".mapPanel summary");
    },
    el,
  );
  ui.onClickEach(
    "[data-map-ask]",
    (button) => settleAsk(button.dataset.mapAsk === "drop"),
    el,
  );
  el.querySelectorAll("[data-map-draft]").forEach(
    (control) =>
      (control.onchange = () => pick(control.dataset.mapDraft, control.value)),
  );
  el.querySelectorAll("[data-map-check]").forEach(
    (box) => (box.onchange = () => pick(box.dataset.mapCheck, box.checked)),
  );
}
function wireTrack(el) {
  ui.onClickEach(
    "[data-track-move]",
    ({ dataset: { trackMove: nation, d } }) =>
      runTrack(
        (state) => engine.moveOnTrack(state, nation, Number(d)),
        '[data-track-move="' + nation + '"][data-d="' + d + '"]',
      ),
    el,
  );
  ui.onClickEach(
    "[data-track-active]",
    ({ dataset: { trackActive: nation, v } }) =>
      runTrack(
        (state) => engine.setActive(state, nation, v === "1"),
        '[data-track-active="' + nation + '"]',
      ),
    el,
  );
  ui.onClickEach(
    '[data-track-do="confirm"]',
    () =>
      runTrack((state) => {
        state.map.trackUnsure = false;
      }, "#map-track"),
    el,
  );
  ui.onClickEach(
    "[data-table-add]",
    (button) => addTableCard(button.dataset.tableAdd),
    el,
  );
  el.querySelectorAll("[data-table-input]").forEach(
    (input) =>
      (input.onkeydown = (event) => {
        if (event.key !== "Enter") return;
        event.preventDefault();
        addTableCard(input.dataset.tableInput);
      }),
  );
  ui.onClickEach(
    "[data-table-drop]",
    ({ dataset: { tableDrop: side, at } }) =>
      runTrack((state) => {
        state.map.tableCards[side].splice(Number(at), 1);
      }, "#map-card-" + side),
    el,
  );
}
function wireMap(modal, el) {
  wireBoardScroll(el);
  wireWindowScroll(el);
  wireSearch(el);
  wireRegions(el);
  wireTabs(el);
  wireForms(el);
  wireTrack(el);
}
// openModal(MODAL.MAP, {tab, region, form, to, mine}) opens the window on one of its parts, on a region, or on a form that
// waits for the player to touch its region; `mine` when it is for the player's own action.
const dieInHand = (state) =>
  mentorOn(state)
    ? (mentorMemory(state).task?.face ?? null)
    : (engine.turnsNow(state)?.die ?? null);
function settleOpening(modal) {
  if (boardBefore === null) {
    boardBefore = boardNow();
    view = viewOf(view.region);
    asks = [];
  }
  const { arg } = modal;
  if (!arg) return;
  modal.arg = null;
  if (arg.mine && ui.state) guide = { face: dieInHand(ui.state) };
  if (TAB_LABEL[arg.tab]) tab = arg.tab;
  if (!REGIONS[arg.region] && !FORM_LABEL[arg.form]) return;
  tab = TAB.MAP;
  centreRegion = !!arg.region;
  if (REGIONS[arg.region])
    openRegion(arg.region, arg.form, arg.to ? { to: arg.to } : {});
  else view = viewOf(null, arg.form);
}
function askAgainIfChanged() {
  const changed = boardBefore !== null && boardBefore !== boardNow();
  boardBefore = null;
  guide = null;
  if (changed) ui.askAgain();
}
// What the modal framework needs to show this modal.
export const mapModal = {
  content: mapContent,
  wire: wireMap,
  beforeRender: settleOpening,
  onClose: askAgainIfChanged,
};
