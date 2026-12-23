// The window that asks the bot for a decision out of turn: it walks any page from any start point, with or without a die.
import { FLOW, NODE, NODE_KIND } from "../flow/index.js";
import * as engine from "../game.js";
import { ASKED_STARTS } from "../ref/starts.js";
import { escapeHTML as esc } from "../ui/dom.js";
import * as ui from "../ui/index.js";
import { closeModal } from "./framework.js";

const jumpContent = () => ({
  title: "Pedir otra decisión al Ojo",
  body: jumpHTML(),
  narrow: true,
});
const optionHTML = (value, label) =>
  '<option value="' + value + '">' + esc(label) + "</option>";
// Every start point of the diagrams, by the name it has on its page.
const startsHTML = () =>
  Object.entries(FLOW)
    .flatMap(([page, { name, nodes }]) =>
      Object.entries(nodes)
        .filter(([, node]) => NODE.kind(node) === NODE_KIND.START)
        .map(([id, node]) =>
          optionHTML(
            page + "." + id,
            name + ": " + engine.normalizeText(NODE.text(node)),
          ),
        ),
    )
    .join("");
function jumpHTML() {
  return (
    '<div class="body"><p class="notice">Para cuando una carta le pide al Ojo que elija (regla 16) o necesitas que decida algo fuera de su turno. No gasta ningún dado, salvo que elijas uno.</p><div class="jumpgrid"><label for="jumpSel">Qué decide</label><select id="jumpSel"><optgroup label="Lo más habitual">' +
    Object.entries(ASKED_STARTS)
      .map(([key, words]) => optionHTML(key, words))
      .join("") +
    '</optgroup><optgroup label="Desde cualquier punto de los diagramas">' +
    startsHTML() +
    '</optgroup></select><label for="jumpDie">Con qué dado</label><select id="jumpDie">' +
    optionHTML("", "Sin dado") +
    Object.entries(engine.DIE_REQUIREMENT_NAME)
      .map(([requirement, words]) => optionHTML(requirement, words))
      .join("") +
    '</select></div><div style="margin-top:12px"><button class="btn primary" id="jumpGo">Que decida</button></div></div>'
  );
}
function wireJumpModal(modal, el) {
  el.querySelector("#jumpGo").onclick = () => {
    const [pageKey, id] = el.querySelector("#jumpSel").value.split(".");
    const die = el.querySelector("#jumpDie").value || null;
    ui.act(
      () => {
        engine.startWalk(
          ui.state,
          pageKey,
          NODE.text(FLOW[pageKey].nodes[id]),
          { die },
        );
        engine.afterWalk(ui.state);
        closeModal();
      },
      { action: "jump", page: pageKey, start: id, die },
    );
  };
}

// What the modal framework needs to show this modal.
export const jump = {
  content: jumpContent,
  wire: wireJumpModal,
};
