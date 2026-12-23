// What the reader of plays (engine/reader.js) says of the board, in words: what the bot can do, what it fears and where the
// player seems to be going, and what the player can do. Whole in the Map window (modals/map.js) and in short, closed, on
// the card of the player's turn. It explains the board: the bot goes on deciding by its diagrams. Without a page.
import * as engine from "../game.js";
import { SIDE } from "../game.js";
import { REGIONS } from "../ref/map.js";
import { escapeHTML } from "./dom.js";
import { joinList, unitsText } from "./map-words.js";
import { mapButton } from "./parts.js";
import { state } from "./session.js";

const { SHADOW, FP } = SIDE;
const nameOf = (place) => escapeHTML(REGIONS[engine.regionOf(place)].name);
// A region by its name, or by a button that opens it on the map.
const regionButton = (place) =>
  '<button type="button" class="btn small" data-map-region="' +
  engine.regionOf(place) +
  '">' +
  nameOf(place) +
  "</button>";
const boldName = (place) => "<b>" + nameOf(place) + "</b>";
const points = (n) => n + (n === 1 ? " Punto" : " Puntos") + " de Victoria";
const many = (n, one, more) => (n === 1 ? one : more);

// ---- What a side can take or attack

// What the place is worth to who takes it.
const SITE_WORTH = {
  city: " La Ciudad vale ",
  stronghold: " El Baluarte vale ",
};
function prizeText({ to, gain, back, wins }, side) {
  const mine = side === FP;
  if (wins)
    return (
      " <b>Con " +
      many(gain, "ese punto", "esos " + gain + " puntos") +
      (mine ? " ganarías" : " ganaría") +
      " la partida al acabar el turno.</b>"
    );
  if (gain)
    return SITE_WORTH[REGIONS[engine.regionOf(to)].site] + points(gain) + ".";
  if (back)
    return (
      (mine ? " La recuperas y el Ojo pierde " : " La recupera y tú pierdes ") +
      points(back) +
      "."
    );
  return "";
}
const fromText = (from) =>
  "desde " +
  joinList(
    from.map(
      ({ region, units }) => nameOf(region) + " (" + unitsText(units) + ")",
    ),
  );
const takeText = (take, side, place) =>
  place(take.to) + " " + fromText(take.from) + "." + prizeText(take, side);
// The dice of both sides: «tú tiras 5 dados (repites 1) y the bot 3».
const againText = ({ lo, hi }, side) =>
  hi
    ? (side === FP ? " (repites " : " (repite ") +
      (lo === hi ? hi : lo + " o " + hi) +
      ")"
    : "";
const rivalOf = (side) => (side === FP ? SHADOW : FP);
const diceText = ({ mine, theirs }, side) =>
  (side === FP ? "tú tiras " : "el Ojo tira ") +
  (mine.dice ? mine.dice + many(mine.dice, " dado", " dados") : "0 dados") +
  againText(mine.again, side) +
  (side === FP ? " y el Ojo " : " y tú ") +
  theirs.dice +
  againText(theirs.again, rivalOf(side)) +
  ".";
// Whether an attack of the bot's meets rule 15.
const STRONG = new Map([
  [true, ""],
  [false, " Ahora no lo hará: es más débil que tu Ejército."],
  [null, " El mapa no puede decir si es lo bastante fuerte para hacerlo."],
]);
function attackText(attack, side, place) {
  const mine = side === FP;
  const where = engine.isKeep(attack.to)
    ? " (asalto al Baluarte)"
    : engine.isKeep(attack.from)
      ? " (salida del Baluarte)"
      : " desde " + nameOf(attack.from);
  return (
    place(attack.to) +
    where +
    ": " +
    diceText(attack, side) +
    prizeText(attack, side) +
    (mine ? "" : STRONG.get(attack.strong))
  );
}
const list = (items) =>
  '<ul class="mapList">' +
  items.map((item) => "<li>" + item + "</li>").join("") +
  "</ul>";
const block = (title, items) =>
  items.length ? "<h4>" + title + "</h4>" + list(items) : "";
const more = (summary, items) =>
  items.length
    ? '<details class="mapNear"><summary>' +
      summary +
      " (" +
      items.length +
      ")</summary>" +
      list(items) +
      "</details>"
    : "";
const SHOWN = 5; // attacks in sight; the others are a press away
function sideHTML(reading, side) {
  const mine = side === FP;
  const { takes, attacks, points: now, toWin } = reading[side];
  const takeOf = (steps) =>
    takes
      .filter((take) => take.steps === steps)
      .map((take) => takeText(take, side, regionButton));
  const words = attacks.map((attack) => attackText(attack, side, regionButton));
  const likely = mine
    ? SHOWN
    : Math.min(SHOWN, attacks.filter(({ strong }) => strong === true).length);
  const body =
    block(
      mine
        ? "Puedes tomar sin luchar, con un movimiento"
        : "Puede tomar sin luchar, con un movimiento",
      takeOf(1),
    ) +
    more("Con dos movimientos del mismo Ejército", takeOf(2)) +
    block(mine ? "Puedes atacar" : "Puede atacar", words.slice(0, likely)) +
    more(
      mine || likely === SHOWN ? "Otros ataques" : "Ataques menos probables",
      words.slice(likely),
    );
  return (
    '<section aria-labelledby="plays-' +
    side +
    '"><h3 id="plays-' +
    side +
    '">' +
    (mine ? "Lo que puedes hacer tú" : "Lo que puede hacer el Ojo") +
    "</h3><p>" +
    (mine ? "Llevas " : "Lleva ") +
    now +
    " de los " +
    toWin +
    " Puntos de Victoria que " +
    (mine ? "necesitas" : "necesita") +
    ".</p>" +
    (body ||
      "<p>" +
        (mine ? "No tienes" : "No tiene") +
        " ninguna plaza ni ningún Ejército enemigo al alcance.</p>") +
    (mine ? "" : marchesHTML(reading.marches) + planHTML()) +
    "</section>"
  );
}
// The bot's plan of campaign (engine/campaign.js), folded: seeing it is up to the player.
const FRONT_NAMES = {
  gondor: "Gondor",
  rohan: "Rohan",
  mountains: "los Elfos de Lórien y Rivendel",
  north: "el norte",
};
function planHTML() {
  if (!engine.campaignOn(state)) return "";
  const { campaign } = state.map;
  const places = engine.plannedPlaces(state, state.map);
  return (
    '<details class="mapNear"><summary>Ver el plan del Ojo</summary><p>' +
    (campaign
      ? "Desde el turno " +
        campaign.since +
        " lleva la guerra hacia <b>" +
        FRONT_NAMES[campaign.front] +
        "</b>" +
        (places.length
          ? ". Quiere tomar " + joinList(places.map(regionButton)) + "."
          : ", donde ya no le queda nada por tomar.") +
        " Lo repasa al empezar cada turno, y los objetivos más urgentes de sus diagramas van siempre antes."
      : "Ahora mismo no tiene ninguno: lo decide al empezar el turno, y lo deja cuando ya le falta poco para ganar.") +
    "</p></details>"
  );
}
// The bot's armies by the place its diagrams send them to.
function marchesHTML(marches) {
  const goals = new Map();
  for (const { from, to } of marches)
    goals.set(to, [...(goals.get(to) ?? []), nameOf(from)]);
  return more(
    "Adónde van sus Ejércitos más fuertes",
    [...goals].map(
      ([goal, from]) =>
        "Hacia " +
        regionButton(goal) +
        ": " +
        many(from.length, "el de ", "los de ") +
        joinList(from) +
        ".",
    ),
  );
}

// ---- What the bot fears, and where the player goes

const threatTexts = (threats, place) => {
  const armies = new Map();
  for (const { army, stronghold } of threats)
    armies.set(army, [...(armies.get(army) ?? []), nameOf(stronghold)]);
  return [...armies].map(
    ([army, strongholds]) =>
      "Por " +
      joinList(strongholds) +
      ": tu Ejército de " +
      place(army) +
      " es más fuerte que " +
      many(strongholds.length, "su guarnición", "sus guarniciones") +
      " y podría llegar.",
  );
};
const headingText = ({ from, to, goal, distance }, place) =>
  "Tu Ejército ha ido de " +
  nameOf(from) +
  " a " +
  place(to) +
  ": parece que va hacia " +
  nameOf(goal) +
  (distance === 1 ? ", que está al lado." : ", a " + distance + " regiones.");
const fearsHTML = ({ threats, headings }) =>
  '<section aria-labelledby="plays-fears"><h3 id="plays-fears">Lo que teme el Ojo</h3>' +
  (threats.length
    ? list(threatTexts(threats, regionButton))
    : "<p>Ahora mismo, ninguno de tus Ejércitos amenaza un Baluarte suyo.</p>") +
  (headings.length
    ? "<h4>Hacia dónde vas</h4><p>Lo supone por tus últimos movimientos. No cambia lo que decide.</p>" +
      list(headings.map((heading) => headingText(heading, regionButton)))
    : "") +
  "</section>";

// ---- The whole report, and the short one

const read = () => engine.reading(() => engine.readPlays(state));
export function playsHTML() {
  const reading = read();
  return (
    '<div class="mapPlays"><p>Es lo que permiten las reglas con las figuras que hay en el mapa. No cuenta las cartas ni los dados que queden, y no es lo que hará el Ojo: eso lo siguen decidiendo sus diagramas.</p>' +
    sideHTML(reading, SHADOW) +
    fearsHTML(reading) +
    sideHTML(reading, FP) +
    "</div>"
  );
}
const BRIEF = 3; // lines of each kind on the card of the turn
export function playsBriefHTML() {
  if (!engine.mapUsable(state)) return "";
  const { shadow, threats, headings } = read();
  const lines = [
    ...shadow.takes
      .filter(({ steps }) => steps === 1)
      .slice(0, BRIEF)
      .map(
        (take) => "Puede tomar sin luchar " + takeText(take, SHADOW, boldName),
      ),
    ...shadow.attacks
      .filter(({ strong }) => strong === true)
      .slice(0, BRIEF)
      .map((attack) => "Puede atacar " + attackText(attack, SHADOW, boldName)),
    ...threatTexts(threats, boldName)
      .slice(0, BRIEF)
      .map((text) => "Teme" + text.replace(/^P/, " p")),
    ...headings.slice(0, 1).map((heading) => headingText(heading, boldName)),
  ];
  return (
    '<details class="howto" data-key="plays"><summary>Qué puede hacer el Ojo y qué teme</summary>' +
    (lines.length
      ? list(lines)
      : "<p>Ahora mismo no tiene nada a su alcance ni teme por ningún Baluarte.</p>") +
    '<p class="mapDo">' +
    mapButton("Ver todas las jugadas", ' data-tab="plays"') +
    "</p></details>"
  );
}
