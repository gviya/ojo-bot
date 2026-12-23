// Rendering the page: the New game screen or the game screen, keeping focus, open details and scroll positions
// across a re-render.
import { renderModal } from "../modals/index.js";
import { settleBattleDraft } from "./battle-form.js";
import { settleCasualtyDraft } from "./battle-panel.js";
import { LEGAL } from "./constants.js";
import { diceHTML } from "./dice.js";
import { find, focusKey } from "./dom.js";
import { cardsHTML } from "./hand.js";
import { headerHTML } from "./header.js";
import { mentorHTML } from "./mentor.js";
import { modal, state } from "./session.js";
import { setupHTML, wireSetup } from "./setup.js";
import { hideTip } from "./tooltip.js";
import { trackerHTML } from "./tracker.js";
import { shownLog } from "./trail.js";
import { walkHTML } from "./walkthrough.js";
import { skipLinkHTML } from "./widgets.js";
import { wire } from "./wire.js";

// The regions whose scroll position survives a re-render.
const SCROLLED = [".trail", ".log"];
const captureFocus = () => {
  const el = document.activeElement;
  return {
    key: focusKey(el),
    wasAnswer: el?.dataset?.ans !== undefined,
    inModal: !!el?.closest?.("#modal"),
  };
};
// Focus the first candidate that takes it (one that is gone, disabled or hidden does not).
function focusFirst(candidates) {
  for (const el of candidates) {
    el?.focus();
    if (el && document.activeElement === el) return;
  }
}
// After an answer (or when a prompt opened with nothing focused) focus the prompt or result; otherwise the same control
// as before, or, when that control is gone or cannot take focus, the prompt or result, then the walkthrough. Focus in
// the modal is the modal's to restore (modals/framework.js).
function restoreFocus(root, { key, wasAnswer, inModal }) {
  if (inModal) return;
  // once the Fellowship has moved, its button gives way to the bot's Hunt (ui/fellowship.js)
  const fallbacks = () => [
    key === '[data-turn="move"]' ? find("#h-search") : null,
    find("#h-ending"),
    find(".prompt, .result"),
    find("#main"),
  ];
  if (wasAnswer || (state.walk?.prompt && !key)) focusFirst(fallbacks());
  else if (key) focusFirst([root.querySelector(key), ...fallbacks()]);
}
// Each <details> with its open state and its data-key (what it is about), so a toggle survives a re-render of the same
// thing, wherever on the page it is now; one without a key is known by its place.
// These four bookkeeping helpers are exported for test/ui.js, which runs them over stand-in roots.
export const detailsBefore = (root) =>
  [...root.querySelectorAll("details")].map((details) => ({
    open: details.open,
    key: details.dataset.key || "",
  }));
export function restoreDetails(root, before) {
  const keyed = new Map(before.map(({ key, open }) => [key, open]));
  root.querySelectorAll("details").forEach((details, i) => {
    const { key } = details.dataset;
    if (key) details.open = keyed.get(key) ?? details.open;
    else if (before[i]?.key === "") details.open = before[i].open;
  });
}
export const scrollBefore = (root) =>
  SCROLLED.map((selector) => root.querySelector(selector)?.scrollTop || 0);
export function restoreScroll(root, before) {
  SCROLLED.forEach((selector, i) => {
    const el = root.querySelector(selector);
    if (el && before[i]) el.scrollTop = before[i];
  });
}
// The latest log line goes to the live region (#live, created once by ui/boot.js) whenever it changes.
let announced = null;
function announceLastLogLine() {
  const live = find("#live");
  const last = shownLog(state.log).at(-1);
  if (!live || !last || last.text === announced) return;
  announced = last.text;
  live.textContent = last.text;
}
// html: the game screen already built from this state (commit builds it before the autosave), or built here.
export function render(html) {
  const root = find("#app");
  hideTip();
  const focus = captureFocus();
  const details = detailsBefore(root);
  const scroll = scrollBefore(root);
  settleBattleDraft();
  if (!state) {
    root.innerHTML = setupHTML();
    wireSetup();
    return;
  }
  root.innerHTML = html ?? gameHTML();
  wire();
  restoreDetails(root, details);
  restoreScroll(root, scroll);
  announceLastLogLine();
  restoreFocus(root, focus);
  if (modal) renderModal();
}
// The game screen: header, the dice and cards panels, the walkthrough, the board tracker and the footer.
// With the full board tracker on, the dice and cards panels sit under the walkthrough in the left column; otherwise they
// share a top row (which the one-column layout moves below the walkthrough, see styles/layout.css).
// Exported for test/render.js, which builds it without a DOM.
export function gameHTML() {
  // the dice of a battle rolled by this change are hits to count already
  settleCasualtyDraft(state);
  const below = state.settings.tracker;
  const panels =
    (state.settings.dice ? diceHTML() : "") +
    (state.settings.cards ? cardsHTML() : "");
  const top = below ? "" : panels;
  const trackerPanel = trackerHTML();
  const body =
    (top ? '<div class="toprow">' + top + "</div>" : "") +
    '<div class="grid' +
    (trackerPanel ? "" : " nowalk") +
    '"><main id="main" tabindex="-1" aria-label="Qué toca ahora">' +
    mentorHTML() +
    walkHTML(below ? panels : "") +
    "</main>" +
    (trackerPanel
      ? '<aside class="side" aria-label="Seguimiento del tablero">' +
        trackerPanel +
        "</aside>"
      : "") +
    "</div>";
  return (
    skipLinkHTML("Saltar a lo que toca ahora") +
    headerHTML() +
    body +
    footerHTML()
  );
}
function footerHTML() {
  return (
    '<footer class="notice" aria-label="Licencias y marcas registradas">' +
    LEGAL +
    "</footer>"
  );
}
