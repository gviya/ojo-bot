// The Guide window: the board game's rules in short, for the second game on (ref/guide.js). The bot's own rules are in the
// Rules window.
import { artHTML } from "../art/index.js";
import { GUIDE } from "../ref/guide.js";
import { formatText } from "../ui/dom.js";

// **bold** is this window's own mark; the rest of the text is formatted like any other.
const textHTML = (text) =>
  text
    .split("**")
    .map((part, i) =>
      i % 2 ? "<b>" + formatText(part) + "</b>" : formatText(part),
    )
    .join("");
const listHTML = (tag, lines) =>
  lines
    ? "<" +
      tag +
      ">" +
      lines.map((line) => "<li>" + textHTML(line) + "</li>").join("") +
      "</" +
      tag +
      ">"
    : "";
const cellHTML = (cell) =>
  typeof cell === "string" ? textHTML(cell) : artHTML([cell.art]);
const rowHTML = ([head, ...cells]) =>
  '<tr><th scope="row">' +
  cellHTML(head) +
  "</th>" +
  cells.map((cell) => "<td>" + cellHTML(cell) + "</td>").join("") +
  "</tr>";
function tableHTML(title, [header, ...rows]) {
  return (
    '<table class="guideTable"><caption class="sr">' +
    title +
    "</caption><thead><tr>" +
    header.map((cell) => '<th scope="col">' + cell + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows.map(rowHTML).join("") +
    "</tbody></table>"
  );
}
const sectionHTML = ({ title, page, art, steps, points, table }, index) =>
  '<section class="guideSection"><h3 id="guide-' +
  index +
  '" tabindex="-1">' +
  title +
  "</h3>" +
  (art ? artHTML(art) : "") +
  (table ? tableHTML(title, table) : "") +
  listHTML("ol", steps) +
  listHTML("ul", points) +
  '<p class="mentorPage">Manual, pág. ' +
  page +
  "</p></section>";
const guideContent = () => ({
  title: "Guía rápida",
  body:
    '<div class="body guide"><p class="notice">El juego de mesa en pocas palabras, para quien ya ha jugado una vez. El manual y el texto de cada carta mandan siempre. Las reglas del Ojo están en «Reglas».</p><nav class="guideIndex" aria-label="Secciones de la guía">' +
    GUIDE.map(
      ({ title }, index) =>
        '<button type="button" class="btn small" data-guide="' +
        index +
        '">' +
        title +
        "</button>",
    ).join("") +
    "</nav>" +
    GUIDE.map(sectionHTML).join("") +
    "</div>",
  narrow: true,
});
function wireGuideModal(modal, el) {
  el.querySelectorAll("[data-guide]").forEach(
    (link) =>
      (link.onclick = () => {
        const heading = el.querySelector("#guide-" + link.dataset.guide);
        heading.scrollIntoView({ block: "start" });
        heading.focus({ preventScroll: true });
      }),
  );
}

// What the modal framework needs to show this modal.
export const guide = {
  content: guideContent,
  wire: wireGuideModal,
};
