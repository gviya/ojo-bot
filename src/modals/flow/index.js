// The flowchart modal: one tab per page, as a diagram or as text, opened on the walk's page from the game screen.
import { EDGE, FLOW, NODE, NODE_KIND } from "../../flow/index.js";
import * as engine from "../../game.js";
import { PHASE } from "../../game.js";
import { escapeHTML as esc, formatText as fmt } from "../../ui/dom.js";
import * as ui from "../../ui/index.js";
import { renderModal } from "../framework.js";
import { svgPage, walkMarks } from "./svg.js";

const DEFAULT_FLOW_PAGE = "C14";
let flowPage = DEFAULT_FLOW_PAGE, // the tab shown
  flowText = null; // the text version instead of the diagram; decided on first use (see textMode)
// Touch screens start with the text version, which reads at any width; anything else starts with the diagram.
function textMode() {
  if (flowText === null)
    flowText =
      typeof matchMedia === "function" &&
      matchMedia("(pointer: coarse)").matches;
  return flowText;
}
const flowContent = () => ({
  title: "Diagramas",
  body:
    '<div class="tabs">' +
    Object.keys(FLOW)
      .map(
        (pageKey) =>
          '<button class="btn small' +
          (pageKey === flowPage ? " on" : "") +
          '" data-fp="' +
          pageKey +
          '" aria-pressed="' +
          (pageKey === flowPage) +
          '">' +
          esc(
            FLOW[pageKey].name
              .replace(/^Estrategia (de )?/, "")
              .replace("Mover/Reclutar/Jugar/Robar ", ""),
          ) +
          "</button>",
      )
      .join("") +
    '</div><div class="body"><p class="notice" style="margin:0 0 8px">Verde: punto de inicio. Rojo: acción. Amarillo/azul: decisión. Gris: salto a otra página. Morado: lista de prioridades. Naranja: paso. La casilla en la que está el Ojo tiene un marco; las que ya ha pasado están sombreadas.</p><p style="margin:0 0 8px"><button class="btn small" id="flowToggle" aria-pressed="' +
    textMode() +
    '">' +
    (textMode() ? "Ver el diagrama" : "Ver como texto") +
    "</button></p>" +
    (textMode()
      ? textPage(flowPage)
      : '<div class="flowwrap">' + svgPage(flowPage) + "</div>") +
    "</div>",
  narrow: false,
});
function currentPage() {
  const state = ui.state;
  if (!state) return DEFAULT_FLOW_PAGE;
  if (state.walk && !state.walk.done && FLOW[state.walk.page])
    return state.walk.page;
  return state.phase === PHASE.P5 || state.phase === PHASE.P6
    ? engine.phase5Page(state)
    : engine.phasePage(state);
}
const RING_MARK = () => " " + ui.ringIcon() + " (condición del Anillo Élfico)";
// A box in the text view: its kind and text, its ring and WoME marks, and its list.
function boxTextHTML(kind, node) {
  const nodeExtra = NODE.extra(node);
  let text =
    "<b>" + esc(ui.NODE_KIND_NAME[kind]) + ":</b> " + fmt(NODE.text(node));
  if (nodeExtra.bold) text += RING_MARK();
  if (nodeExtra.wome) text += " (solo GTM)";
  if (nodeExtra.items)
    text +=
      "<ol>" +
      NODE.items(node)
        .map(
          (item) =>
            "<li>" +
            fmt(item.text) +
            (item.bold ? RING_MARK() : "") +
            (item.wome ? " (solo GTM)" : "") +
            "</li>",
        )
        .join("") +
      "</ol>";
  return text;
}
function textPage(pageKey) {
  const page = FLOW[pageKey];
  const { curNode, visited } = walkMarks(pageKey);
  const nodeName = (id) => {
    const node = page.nodes[id];
    return node
      ? engine.normalizeText(NODE.text(node)).replaceAll("*", "")
      : id;
  };
  let html =
    '<div class="flowtext"><p class="notice">Versión en texto de ' +
    esc(page.name) +
    ". Cada casilla indica adónde llevan sus flechas.</p><ol>";
  for (const id in page.nodes) {
    const node = page.nodes[id];
    const kind = NODE.kind(node);
    // the page title, the group frame and the ring key say nothing the boxes do not
    if (/^(title|grp|ringNote)$/.test(id)) continue;
    const outEdges = page.edges.filter((edge) => EDGE.from(edge) === id);
    let text = boxTextHTML(kind, node);
    if (outEdges.length)
      text +=
        '<div class="notice">' +
        outEdges
          .map(
            (edge) =>
              (EDGE.label(edge)
                ? esc(EDGE.shownLabel(edge)) + ": "
                : "después: ") +
              "ir a «" +
              esc(nodeName(EDGE.to(edge))) +
              "»",
          )
          .join("; ") +
        "</div>";
    else if (kind === NODE_KIND.ACTION)
      text +=
        '<div class="notice">después: detente (si no es posible, regla 36)</div>';
    html +=
      '<li id="tx-' +
      id +
      '"' +
      (id === curNode
        ? ' style="outline:2px solid var(--accent);padding:4px"'
        : "") +
      ">" +
      text +
      walkMarkLabel(id, curNode, visited) +
      "</li>";
  }
  return html + "</ol></div>";
}
// The walk's mark on a box in the text view: the current step, a visited box, or nothing.
function walkMarkLabel(id, curNode, visited) {
  if (id === curNode) return " <b>(paso actual)</b>";
  if (visited.has(id)) return " <b>(visitada)</b>";
  return "";
}
function wireFlowModal(modal, el) {
  ui.onClickEach(
    "[data-fp]",
    (button) => {
      flowPage = button.dataset.fp;
      renderModal();
    },
    el,
  );
  el.querySelector("#flowToggle").onclick = () => {
    flowText = !textMode();
    renderModal();
  };
}

// What the modal framework needs to show this modal.
export const flowViewer = {
  content: flowContent,
  wire: wireFlowModal,
  // Opened from the game screen, the viewer starts on the walk's page; the request is consumed so re-renders keep the tab chosen since.
  beforeRender(modal) {
    if (modal.arg?.current) {
      flowPage = currentPage();
      modal.arg = null;
    }
  },
};
