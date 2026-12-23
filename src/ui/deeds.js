// The bot's actions and priority lists in plain words (ref/deeds.js): what to do on the table, what each line of a list
// means and how to read it. Off with the "plain" setting, like the explained questions.
import { artHTML } from "../art/index.js";
import { TRAIL } from "../game.js";
import {
  BATTLE_FACTS,
  DEEDS,
  HOW_TO_READ,
  LINE_MEANING,
  LISTS,
} from "../ref/deeds.js";
import { formatText } from "./dom.js";
import { state } from "./session.js";

const entryFor = (table, key) =>
  state?.settings.plain !== false && Object.hasOwn(table, key)
    ? table[key]
    : null;
const keyOf = ({ page, node }) => page + "." + node;
const itemsHTML = (lines) =>
  lines.map((line) => "<li>" + formatText(line) + "</li>").join("");
const pageHTML = (page) =>
  page ? '<p class="orig">Manual, pág. ' + page + "</p>" : "";

// What the lists the player has just resolved on this page said: the last ones before the action.
const STARTS_PAGE = new Set([TRAIL.JUMP, TRAIL.START, TRAIL.BACK]);
function recapLines(walk) {
  const lines = [];
  for (const entry of walk.trail.toReversed()) {
    if (STARTS_PAGE.has(entry.kind)) break;
    if (entry.kind !== TRAIL.PRIORITY || entry.auto) continue;
    const list = entryFor(LISTS, keyOf(entry));
    if (list?.recap) lines.unshift(list.recap);
  }
  return lines;
}
// A deed's lines for the box's text: of `only`, the one the text names, or all of them when it names none.
function deedLines(deed, text) {
  if (!deed.only) return deed.do;
  const named = Object.keys(deed.only).filter((name) => text.includes(name));
  return (named.length ? named : Object.keys(deed.only))
    .map((name) => deed.only[name])
    .concat(deed.do);
}
// A card the app has drawn by itself (walk/actions.js): the box's text, and what the bot holds now.
const DRAWN = ". Hecho: ";
export function drawnCard(text) {
  const [title, now = ""] = text.split(DRAWN);
  return { title, now };
}
// A box's title when its own text says too little ("Alistar", "Fin de la acción").
export const deedTitle = (key, text) =>
  entryFor(DEEDS, key)?.title ?? drawnCard(text).title;
// What to do on the table for an action or step box, or nothing. `open` as it starts; the player's choice is kept.
export function deedHTML(key, text, walk, { open = true } = {}) {
  const deed = entryFor(DEEDS, key);
  if (!deed) return "";
  const recap = recapLines(walk);
  return (
    '<details class="howto" data-key="' +
    (open ? 'deed" open' : 'deedAfter"') +
    "><summary>Cómo se hace</summary>" +
    artHTML(deed.art) +
    (recap.length
      ? "<p><b>Lo que ha salido:</b></p><ul>" + itemsHTML(recap) + "</ul>"
      : "") +
    "<ol>" +
    itemsHTML(deedLines(deed, text)) +
    "</ol>" +
    pageHTML(deed.page) +
    "</details>"
  );
}
// How to check the battle form's facts. Closed as it starts: the form itself comes first.
export const battleFactsHTML = () =>
  state?.settings.plain === false
    ? ""
    : '<details class="howto" data-key="battle"><summary>Cómo comprobarlo</summary><ul>' +
      itemsHTML(BATTLE_FACTS) +
      "</ul>" +
      pageHTML("24, 28 y 37") +
      "</details>";
// The lines of a priority list, each with its meaning.
const filtersHTML = (items) =>
  '<ol class="filters">' +
  items
    .map(
      (item) =>
        "<li><b>" +
        formatText(item) +
        "</b>" +
        (Object.hasOwn(LINE_MEANING, item)
          ? "<span>" + formatText(LINE_MEANING[item]) + "</span>"
          : "") +
        "</li>",
    )
    .join("") +
  "</ol>";
// The list of a diagram that decides what a card leaves to the bot (ref/card-choices.js), folded.
export function cardListHTML(key, items) {
  const list = entryFor(LISTS, key);
  return (
    '<details class="howto" data-key="cardList"><summary>' +
    formatText(list ? list.ask + ": la lista" : "La lista que decide") +
    "</summary>" +
    filtersHTML(items) +
    (list ? "<ol>" + itemsHTML(HOW_TO_READ) + "</ol>" : "") +
    "</details>"
  );
}
// A priority list with what it chooses, the meaning of each line and how to read it; null without an entry.
export function listHelpHTML(key, prompt) {
  const list = entryFor(LISTS, key);
  if (!list) return null;
  const items = prompt.items || [];
  return (
    '<p class="q">' +
    formatText(list.ask) +
    "</p>" +
    (items.length ? filtersHTML(items) : "") +
    '<details class="howto" data-key="list" open><summary>' +
    (items.length ? "Cómo leer la lista" : "Cómo se hace") +
    "</summary>" +
    (items.length ? "<ol>" + itemsHTML(HOW_TO_READ) + "</ol>" : "") +
    (list.look ? "<ul>" + itemsHTML(list.look) + "</ul>" : "") +
    (list.example
      ? "<p><b>Ejemplo:</b> " + formatText(list.example) + "</p>"
      : "") +
    artHTML(list.art) +
    '<p class="orig">En el diagrama: «' +
    formatText(prompt.text) +
    "»</p></details>"
  );
}
