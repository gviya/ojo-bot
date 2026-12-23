// The Components window: every piece of the game with its drawing, what it is for and the rulebook's page, and what the
// rulebook confirms of each Character.
import { artHTML } from "../art/index.js";
import { CHARACTERS, COMPONENTS } from "../ref/components.js";
import { formatText } from "../ui/dom.js";

const pageHTML = (page) =>
  '<p class="mentorPage">Manual, pág. ' + page + "</p>";
const groupHTML = ({ title, page, items }) =>
  "<h3>" +
  title +
  "</h3>" +
  pageHTML(page) +
  '<ul class="pieces">' +
  items
    .map(
      ({ art, text }) =>
        "<li>" + artHTML([art]) + "<p>" + formatText(text) + "</p></li>",
    )
    .join("") +
  "</ul>";
const SEE_CARD = "míralo en su carta";
const personHTML = ({ name, level, leadership, points, page }) =>
  '<section class="person"><h5>' +
  name +
  '</h5><p class="personFacts"><b>Nivel:</b> ' +
  (level ?? SEE_CARD) +
  ". <b>Liderazgo:</b> " +
  (leadership ?? SEE_CARD) +
  ".</p>" +
  (points.length
    ? "<ul>" +
      points.map((point) => "<li>" + formatText(point) + "</li>").join("") +
      "</ul>"
    : "<p>Sus habilidades las explica su carta.</p>") +
  pageHTML(page) +
  "</section>";
const componentsContent = () => ({
  title: "Componentes",
  body:
    '<div class="body"><p class="notice">Para reconocer cada pieza de la caja y saber para qué sirve. Los dibujos son propios y no oficiales: se parecen a las piezas en la forma y en los colores, pero no son sus imágenes.</p>' +
    COMPONENTS.map(groupHTML).join("") +
    '<h3>Las cartas de Personaje</h3><p class="notice">Aquí solo está lo que el manual confirma, resumido con otras palabras. Cada carta tiene más texto, y la carta siempre manda: tenla a la vista.</p>' +
    artHTML(["cardCharacter"]) +
    CHARACTERS.map(
      ({ title, people }) =>
        '<h4 class="personGroup">' +
        title +
        '</h4><div class="persons">' +
        people.map(personHTML).join("") +
        "</div>",
    ).join("") +
    "</div>",
});

// What the modal framework needs to show this modal.
export const components = {
  content: componentsContent,
};
