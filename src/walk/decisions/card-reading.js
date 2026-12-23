// What the map says about «¿Es jugable?» for a card in the bot's hand whose conditions are already met: {answer, why} when
// the board settles it, null when the player has to look (walk/playable.js uses it on the terms of the other readings, see
// map-reading.js). A card is playable when the bot can use each of its paragraphs now and rule 21 does not leave it out.
// A card that can only do part of what it says is played all the same (rulebook page 22), so it takes a paragraph with
// no effect at all to rule it out. The combat halves are in combat-reading.js.
import * as engine from "../../engine/index.js";
import { DECK, FACE, FP_STANCE, cardById } from "../../engine/index.js";
import { REGIONS } from "../../ref/map.js";
import { mapUsable } from "../map-plans.js";
import { name, no, verdict, yes } from "./army-reading.js";
import { combatReading } from "./combat-reading.js";
import { peacefulNations } from "./map-reading-more.js";

const { SHADOW } = engine.SIDE;

// ---- The Fellowship and the Ring

const always = (why) => () => yes(why);
const TILE = always("pone su loseta en juego.");
const MET = always("se cumple lo que pide y siempre tiene efecto.");
// on the Mordor Track the rules of the Fellowship change, and what is left of these cards is the player's to say
const notInMordor = (why) => (state) =>
  state.board.fs.mordor ? null : yes(why);
const inMordorNever = (state) =>
  state.board.fs.mordor
    ? no("en el Marcador de Mordor no hay Tiradas de Búsqueda.")
    : yes("sirve para la siguiente Tirada de Búsqueda.");

// ---- The Nazgûl

// "Move any or all of the Nazgûl", and then something about the ones in the Fellowship's region.
function nazgulReach(state, map) {
  const at = map.fellowship;
  if (!at || state.board.fs.mordor) return null;
  if (!engine.nazgulInPlay(map))
    return map.chars.witchKing ? null : no("no hay Nazgûl en el mapa.");
  if (!engine.nazgulMayEnter(map, at))
    return no("los Nazgûl no pueden entrar en " + name(at) + ".");
  // all of them in their place already: does the first paragraph have an effect? The player says
  const plan = engine.flightPlan(state, map);
  if (plan.moves && !plan.moves.length && !plan.witchKing) return null;
  return yes("los Nazgûl pueden llegar a " + name(at) + ".");
}
function nazgulStrike(state, map) {
  const reach = nazgulReach(state, map);
  if (!reach?.answer) return reach;
  return state.settings.dice && state.dice.hunt > 0
    ? yes(
        reach.why.replace(/\.$/, "") +
          " y hay dados en la Casilla de Búsqueda.",
      )
    : null;
}

// ---- The armies

// The armies that surely may move, whole or in part, into a region next to them.
const marchers = (state, map) =>
  engine
    .armiesOf(map, SHADOW)
    .filter((entry) =>
      engine
        .neighboursOf(entry.region)
        .some((to) => engine.moveInto(state, map, entry, to)),
    );
function nazgulWithArmy(state, map) {
  if (!engine.nazgulInPlay(map))
    return map.chars.witchKing ? null : no("no hay Nazgûl en el mapa.");
  return marchers(state, map).length
    ? yes("un Nazgûl puede ir con un Ejército que se puede mover.")
    : null;
}
const witchKingLeads = (state, map) =>
  marchers(state, map).length
    ? yes("el Rey Brujo puede ir con un Ejército que se puede mover.")
    : null;
// "Move up to four different armies one region each": three make it more than an Army die, which moves two.
const MORE_THAN_A_DIE = 3;
const manyMarch = (state, map) =>
  marchers(state, map).length >= MORE_THAN_A_DIE
    ? yes("tres Ejércitos o más se pueden mover.")
    : null;
// An army that goes several regions to join another. When it only reaches the ones next to it, an Army die does the same
// (rule 21).
const ARMY_FACES = [FACE.ARMY, FACE.ARMY_MUSTER];
const gathering = (id) => (state, map, faces) => {
  const moves = engine.gatheringMoves(state, map, id);
  if (!moves.length)
    return no(
      "ningún Ejército de la Sombra llega hasta otro por regiones libres.",
    );
  const says = ({ entry, to }) =>
    yes(
      "el Ejército de " +
        name(entry.region) +
        " puede ir hasta el de " +
        name(to) +
        ".",
    );
  const far = moves.filter((option) => option.far);
  const sure = far.find(({ move }) => move);
  if (sure) return says(sure);
  const near = moves.find(({ move, far: away }) => move && !away);
  if (far.length || !near || !faces) return null;
  return faces.some((face) => ARMY_FACES.includes(face))
    ? no(
        "los Ejércitos que pueden juntarse son vecinos, y eso ya lo hace el dado (regla 21).",
      )
    : says(near);
};
const fromUmbar = (state, map) =>
  engine.hasArmyOf(map, "umbar", SHADOW)
    ? null
    : no("no hay ningún Ejército de la Sombra en Umbar.");
// "Attack that Stronghold": rule 21 leaves the card out when it would make a passive army attack.
const assault = (id) => (state, map) =>
  verdict(
    state,
    map,
    engine.siegeArmies(map, id).map(({ region }) => ({
      region,
      value: engine.aggressive(state, map, region, engine.keepOf(region)),
    })),
    ({ region }) =>
      "el Ejército que asedia " + name(region) + " es *agresivo*.",
    "el Ejército que tendría que atacar es *pasivo* (regla 21).",
  );

// ---- The Free Peoples

const denethor = (state, map) =>
  engine.leadersInMinasTirith(map).length
    ? yes("hay un Líder tuyo en Minas Tirith.")
    : no("no hay ningún Líder tuyo en Minas Tirith.");
// "For each region with an Elven Stronghold not under siege, roll as many dice as Elven units in it".
function valinor(state, map) {
  const region = Object.keys(REGIONS).find(
    (id) =>
      REGIONS[id].nation === "elves" &&
      REGIONS[id].site === "stronghold" &&
      !engine.siegeAt(map, id) &&
      engine.armyUnits(engine.armyAt(map, id)?.nations.elves ?? {}),
  );
  return region
    ? yes("hay unidades Élficas en " + name(region) + ", sin asedio.")
    : no("no hay unidades Élficas en la región de un Baluarte Élfico libre.");
}
// "Move that nation one box back": not one at the top of the Political Track.
function stormcrow(state, map) {
  if (!engine.trackKnown(state)) return null;
  return peacefulNations(state, map).some(
    (nation) => engine.trackSteps(state, nation) < engine.TRACK_BOXES,
  )
    ? yes("la Ficha Política de esa Nación puede retroceder.")
    : no("la Ficha Política de esa Nación ya no puede retroceder.");
}
// «Amenazas y Promesas» stops a passive nation from advancing with a Muster die: one box from At War it cannot anyway.
function threatsAndPromises(state) {
  const passive = engine.FP_NATIONS.filter(
    (nation) => state.board.nations[nation] === FP_STANCE.PASSIVE,
  );
  if (!passive.length) return no("ninguna Nación tuya sigue *pasiva*.");
  if (!engine.trackKnown(state)) return null;
  return passive.some((nation) => engine.trackSteps(state, nation) > 1)
    ? yes("tienes una Nación *pasiva* que todavía puede avanzar.")
    : no("ninguna Nación *pasiva* tuya puede avanzar más sin activarse.");
}
const wormtongue = (state) =>
  state.board.nations.rohan === FP_STANCE.PASSIVE
    ? yes("Rohan sigue *pasiva*.")
    : no("Rohan ya está activa.");
const worn = (state) =>
  (state.board.fs.companions ?? 0) > 0
    ? yes("quedan Compañeros en la Comunidad.")
    : no("no quedan Compañeros en la Comunidad.");
function noDawn(state) {
  const west = engine.westLeft(state);
  if (west === null) return null;
  return west
    ? yes("te queda un dado de Voluntad del Oeste.")
    : no("no te queda ningún dado de Voluntad del Oeste.");
}
const palantir = ({ cards }) =>
  cards.decks[DECK.CHARACTER].length + cards.decks[DECK.STRATEGY].length
    ? yes("quedan cartas que robar.")
    : no("no quedan cartas que robar.");
const lidlessEye = (state) =>
  state.settings.dice ? yes("queda otro dado sin usar que cambiar.") : null;

// ---- Mustering

const NOTHING_LEFT =
  "no quedan refuerzos de su Nación o no hay sitio donde ponerlos.";
const DUNLANDS = ["northDunland", "southDunland"];
// What the card can still put on the board. A Muster die puts two units there at most, and in different regions (rulebook
// page 26): when nothing but that is left of the card, whether it does the same as the die (rule 21) is the player's to
// say.
const DIE_FIGURES = 2;
function musters(id) {
  return (state, map, faces) => {
    const { places, most } = engine.cardMuster(map, id);
    if (!places.length) return no(NOTHING_LEFT);
    const asTheDie =
      most <= DIE_FIGURES && places.every(({ figures }) => figures.length < 2);
    const withMuster =
      !faces ||
      faces.some((face) => face === FACE.MUSTER || face === FACE.ARMY_MUSTER);
    if (asTheDie && withMuster) return null;
    return yes("puede reclutar en " + name(places[0].id) + ".");
  };
}
// «El Regreso del Rey Brujo» moves him too.
function witchKingReturns(state, map, faces) {
  const muster = musters("sa029")(state, map, faces);
  if (muster?.answer !== false) return muster;
  return map.chars.witchKing === "angmar"
    ? muster
    : yes("lleva al Rey Brujo a Angmar.");
}
// «La Furia de los Dunlendinos» also moves units of Isengard out of the Dunlands: with none there that paragraph does
// nothing.
function dunlendings(state, map, faces) {
  const muster = musters("sa028b2")(state, map, faces);
  if (!muster?.answer) return muster;
  return DUNLANDS.some((id) =>
    engine.armyUnits(engine.armyAt(map, id)?.nations.isengard ?? {}),
  )
    ? muster
    : no("no hay unidades de Isengard que mover en las Tierras Brunas.");
}
// "One unit where there is a Shadow army": the die that both moves and musters might do the same.
const oneUnit = (id) => (state, map, faces) => {
  if (!engine.cardMuster(map, id).places.length) return no(NOTHING_LEFT);
  return faces && !faces.includes(FACE.ARMY_MUSTER)
    ? yes("queda una unidad que reclutar donde hay un Ejército de la Sombra.")
    : null;
};
// «Trolls de las Colinas»: two Regulars of Sauron on the board become Elites.
function hillTrolls(state, map) {
  const regulars = engine
    .armiesOf(map, SHADOW)
    .some(({ army }) => (army.nations.sauron?.regular ?? 0) > 0);
  if (!regulars) return no("no hay Regulares de Sauron en el mapa.");
  return (map.reserve.sauron?.elite ?? 0) > 0
    ? yes("quedan Élites de Sauron en los refuerzos.")
    : no("no quedan Élites de Sauron en los refuerzos.");
}

// The cards the map can judge, by id: (state, map, faces of the die the walk holds) => reading.
const EVENT_READINGS = {
  sa001b2: notInMordor("se queda en la mesa hasta que haga falta."),
  sa002: musters("sa002"),
  sa003: MET,
  sa005: MET,
  sa007: denethor,
  sa008: MET,
  sa009: inMordorNever,
  sa010: MET,
  sa011: TILE,
  sa012: assault("sa012"),
  sa013: oneUnit("sa013"),
  sa014: hillTrolls,
  sa015: musters("sa015"),
  sa016: MET,
  sa017: MET,
  sa018: musters("sa018"),
  sa019: musters("sa019"),
  sa020: MET,
  sa021: musters("sa021"),
  sa022: nazgulReach,
  sa023: oneUnit("sa023"),
  sa024: TILE,
  sa025: MET,
  sa026: musters("sa026"),
  sa027: musters("sa027"),
  sa028b2: dunlendings,
  sa029: witchKingReturns,
  sa030: valinor,
  sa032: gathering("sa032"),
  sa033: musters("sa033"),
  sa034: TILE,
  sa035: stormcrow,
  sa036: witchKingLeads,
  sa037: notInMordor("se cumple lo que pide y siempre tiene efecto."),
  sa038b2: fromUmbar,
  sa039: noDawn,
  sa040: assault("sa040"),
  sa042: musters("sa042"),
  sa043: lidlessEye,
  sa044: nazgulStrike,
  sa045: palantir,
  sa046: TILE,
  sa047: nazgulWithArmy,
  sa048: manyMarch,
  sa049: gathering("sa049"),
  sa050: threatsAndPromises,
  sa051: wormtongue,
  sa052: worn,
};

// `faces`: what the die the walk holds may show, or null when it has not chosen one yet.
export function cardReading(state, id, ctx, faces) {
  if (!mapUsable(state) || !state.settings.tracker) return null;
  const { map } = state;
  return engine.reading(() =>
    ctx === "combat"
      ? combatReading(state, map, cardById[id])
      : (EVENT_READINGS[id]?.(state, map, faces) ?? null),
  );
}
