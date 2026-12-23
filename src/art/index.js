// The illustrations: every component the mentor, the questions and the help name, drawn for this app. artHTML gives a
// row of them by id; each has its name written below, so the drawing itself is hidden from screen readers.
import { BOARD } from "./board.js";
import { PIECES } from "./pieces.js";
import { SCENES } from "./scenes.js";

export const ART = { ...PIECES, ...BOARD, ...SCENES };
const SIZE = 64;
function figureHTML(id) {
  const { label, body, width = SIZE, height = SIZE } = ART[id];
  return (
    '<figure class="art' +
    (width > SIZE ? " wide" : "") +
    '"><svg viewBox="0 0 ' +
    width +
    " " +
    height +
    '" aria-hidden="true" focusable="false">' +
    body +
    // a long caption may break after a slash ("Alistar/Ejército"), never inside a word
    "</svg><figcaption>" +
    label.replaceAll("/", "/<wbr>") +
    "</figcaption></figure>"
  );
}
// One drawing on its own, small enough to go with the text that names it.
export const iconHTML = (id) =>
  '<svg class="artIcon" viewBox="0 0 64 64" aria-hidden="true" focusable="false">' +
  ART[id].body +
  "</svg>";
export const artHTML = (ids) =>
  ids?.length
    ? '<div class="artRow">' + ids.map(figureHTML).join("") + "</div>"
    : "";
