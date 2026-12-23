// More boxes the map can read (see map-reading.js for how a reading is used): two boxes of the Muster page and the cards'
// board questions. Each reading is {answer, why} only when every way of reading the box agrees, otherwise null and the
// player answers.
import * as engine from "../../engine/index.js";
import { REGIONS } from "../../ref/map.js";
import { name, no, yes } from "./army-reading.js";

const { SHADOW, FP } = engine.SIDE;
const shadowArmies = (map) => engine.armiesOf(map, SHADOW);

// ---- Muster

// "The Shadow can muster": a Settlement of a nation At War, free, with room, and figures of that nation left; a Nazgûl
// needs no room.
export function mayMuster(state, map) {
  if (!state.settings.tracker) return null;
  const place =
    engine.dieMuster(state, map).places[0] ??
    ((map.reserve.sauron?.nazgul ?? 0) > 0
      ? engine.musterPlaces(state, map).find((p) => p.nazgul)
      : null);
  return place
    ? yes("puede reclutar en " + name(place.id) + ".")
    : no(
        "no hay ningún Asentamiento de una Nación En Guerra, libre, con sitio y con refuerzos de su Nación.",
      );
}
// "The Fellowship is next to a Shadow Settlement, outside Mordor by its Progress, with no army in or next to its region".
const NOT_AT_HAND = {
  settlement: "la Comunidad no está junto a un Asentamiento de la Sombra.",
  army: "hay un Ejército de la Sombra en la región de la Comunidad o al lado.",
  mordor: "con su Avance, la Comunidad llega a Mordor.",
};
export function fellowshipNextToSettlement(state, map) {
  const { value, but, settlement } = engine.fellowshipAtHand(state, map);
  if (value === null) return null;
  return value
    ? yes(
        "la Comunidad está junto a " +
          name(settlement) +
          ", fuera de Mordor y sin Ejércitos de la Sombra cerca.",
      )
    : no(NOT_AT_HAND[but]);
}

// ---- The board questions of the cards (SITUATIONAL_QUESTIONS in engine/preconditions.js), keyed like them

const ELVEN_STRONGHOLDS = Object.keys(REGIONS).filter(
  (id) => REGIONS[id].nation === "elves" && REGIONS[id].site === "stronghold",
);
// Every siege on the map with the Shadow outside: {region, army} with the besieging army.
const shadowSieges = (map) =>
  Object.keys(REGIONS)
    .map((id) => ({ region: id, siege: engine.siegeAt(map, id) }))
    .filter(({ siege }) => siege?.outside.side === SHADOW)
    .map(({ region, siege }) => ({ region, army: siege.outside }));
const unitsOf = (counts) => (counts?.regular ?? 0) + (counts?.elite ?? 0);
// "A Shadow army with Nazgûl next to a Free Peoples army or in its region": on the Event cards the Witch-king is one too
// (rulebook page 24).
function nazgulNearYou(state, map) {
  const fp = engine.armiesOf(map, FP);
  for (const entry of shadowArmies(map)) {
    const near = fp.some(
      (other) =>
        other.region === entry.region ||
        engine.neighboursOf(entry.region).includes(other.region),
    );
    if (!near) continue;
    const nazgul = (entry.army.totals.nazgul ?? 0) > 0;
    if (nazgul || map.chars.witchKing === entry.region)
      return yes(
        "el Ejército de la Sombra de " +
          name(entry.region) +
          " lleva " +
          (nazgul ? "Nazgûl" : "al Rey Brujo") +
          " y está junto a un Ejército tuyo o en su región.",
      );
  }
  return no(
    "ningún Ejército de la Sombra con Nazgûl está junto a un Ejército tuyo ni en su región.",
  );
}
// "The Witch-king with a Shadow army besieging a Stronghold": where he stands, a siege with the Shadow outside. With the
// Free Peoples outside he is with the besieged: the Shadow has one army there.
function witchKingBesieging(state, map) {
  const at = map.chars.witchKing;
  if (!at) return null;
  const siege = engine.siegeAt(map, at);
  if (!siege)
    return no("en " + name(at) + ", donde está el Rey Brujo, no hay asedio.");
  return siege.outside.side === SHADOW
    ? yes(
        "el Rey Brujo está en " +
          name(at) +
          ", con el Ejército de la Sombra que asedia el Baluarte.",
      )
    : no("en " + name(at) + ", el Rey Brujo está con los asediados.");
}
// "The Fellowship or a Companion inside a Free Peoples nation not At War": the Fellowship's figure and the Companions
// put on the map, with the nations from the tracker.
function inPeace(state, map) {
  const places = state.board.fs.mordor
    ? []
    : [["la Comunidad", map.fellowship]];
  for (const [key, figure] of Object.entries(engine.MAP_CHARACTERS))
    if (figure.side === FP && map.chars[key])
      places.push([figure.name, map.chars[key]]);
  return places
    .map(([who, id]) => ({ who, id, nation: REGIONS[id]?.nation }))
    .filter(
      ({ nation }) =>
        nation &&
        engine.sideOf(nation) === FP &&
        engine.atWar(state, nation) === false,
    );
}
export const peacefulNations = (state, map) => [
  ...new Set(inPeace(state, map).map(({ nation }) => nation)),
];
function companyInPeace(state, map) {
  if (!state.settings.tracker) return null;
  if (!state.board.fs.mordor && !map.fellowship) return null;
  const [first] = inPeace(state, map);
  if (first)
    return yes(
      first.who +
        " está en " +
        name(first.id) +
        ", de una Nación que no está En Guerra.",
    );
  return no(
    "ni la Comunidad ni los Compañeros del mapa están en una Nación de los Pueblos Libres que no esté En Guerra.",
  );
}
export const SITUATIONAL_READINGS = {
  mtSiege: (state, map) =>
    engine.siegeAt(map, "minasTirith")?.outside.side === SHADOW
      ? yes("un Ejército de la Sombra asedia Minas Tirith.")
      : no("ningún Ejército de la Sombra asedia Minas Tirith."),
  nazNearFP: nazgulNearYou,
  wkBesieging: witchKingBesieging,
  isenBesieging: (state, map) => {
    const siege = shadowSieges(map).find(
      ({ army }) => unitsOf(army.nations.isengard) > 0,
    );
    return siege
      ? yes("el Ejército que asedia " + name(siege.region) + " lleva Isengard.")
      : no("ningún Ejército con unidades de Isengard asedia un Baluarte.");
  },
  elvenStronghold: (state, map) => {
    const held = ELVEN_STRONGHOLDS.filter(
      (id) => engine.controller(map, id) === SHADOW,
    );
    return held.length
      ? yes("la Sombra controla " + held.map(name).join(", ") + ".")
      : no("la Sombra no controla ningún Baluarte Élfico.");
  },
  fpNotWar: companyInPeace,
};
