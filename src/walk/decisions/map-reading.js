// What the map says about a diagram box (engine/sense.js reads the glossary words off the app's copy of the board):
// {answer, why} when it can settle the whole box, otherwise null and the player answers as before. Only boxes whose
// every word the map can read are here; the rest keep asking. Option «Usar el mapa» (settings.map) decides whether
// the reading is shown next to the question (suggest) or answers the box (auto). The boxes about what an army can do are
// in army-reading.js, the battle's in battle-reading.js and the cards' board questions in map-reading-more.js.
import * as engine from "../../engine/index.js";
import { dieInUse, mapDecides, mapUsable, musterByCard } from "../map-plans.js";
import {
  ARMY_READINGS,
  MORDOR_WIN_PARTS,
  adjacentArmyLed,
  armyName,
  ledMoveToExposed,
  name,
  nextToWinningTarget,
  no,
  threatenedMusters,
  verdict,
  yes,
} from "./army-reading.js";
import { BATTLE_READINGS } from "./battle-reading.js";
import {
  SITUATIONAL_READINGS,
  fellowshipNextToSettlement,
  mayMuster,
} from "./map-reading-more.js";

const { SHADOW } = engine.SIDE;

// ---- Threats and exposed targets

function threatReading(state, map) {
  const list = engine.threats(state, map);
  const sure = list.find((entry) => entry.threat === true);
  if (sure)
    return yes(
      name(sure.stronghold) +
        " está bajo amenaza" +
        (sure.army
          ? ": el Ejército de los Pueblos Libres de " +
            name(sure.army.region) +
            " vale más que su guarnición."
          : ": Saruman en Orthanc con menos de 4 impactos, Gandalf el Blanco en juego y un Compañero en Fangorn."),
    );
  return list.length
    ? null
    : no("ningún Baluarte de la Sombra está bajo amenaza.");
}
function exposedReading(state, map) {
  const list = engine.exposedTargets(state, map);
  const sure = list.find((entry) => entry.exposed === true);
  if (sure) return yes(name(sure.target.id) + " es un objetivo expuesto.");
  return list.some((entry) => entry.exposed === null)
    ? null
    : no("ningún objetivo está expuesto.");
}
function threatOrExposed(state, map) {
  const threat = threatReading(state, map);
  if (threat?.answer) return threat;
  const exposed = exposedReading(state, map);
  if (exposed?.answer) return exposed;
  return threat && exposed
    ? no(
        "ningún Baluarte de la Sombra está bajo amenaza y ningún objetivo está expuesto.",
      )
    : null;
}

// ---- The Fellowship's way

const regionsAway = (n) => (n === 1 ? "a 1 región" : "a " + n + " regiones");
function strongholdOnRoute(state, map) {
  const { value, tie, passed, keep, ahead } = engine.strongholdOnItsWay(state);
  if (value === null) return tie ? { tie } : null;
  if (!value)
    return no(
      "en la ruta más corta de la Comunidad no hay ningún Baluarte de la Sombra a 2 regiones o menos, y no ha pasado ninguno.",
    );
  if (passed)
    return yes(
      "la Comunidad ya ha pasado " +
        (passed === true ? "un Baluarte de la Sombra" : name(passed)) +
        ".",
    );
  if (!keep)
    return yes(
      "vaya por donde vaya, la ruta más corta de la Comunidad tiene un Baluarte de la Sombra a 2 regiones o menos, o ya lo ha pasado.",
    );
  const { progress } = state.board.fs;
  return yes(
    "la ruta más corta de la Comunidad, desde " +
      name(map.fellowship) +
      (progress ? " y con " + progress + " de Avance" : "") +
      (ahead < 0
        ? ", ya ha pasado " + name(keep)
        : ahead
          ? ", tiene " + name(keep) + " " + regionsAway(ahead)
          : ", está en " + name(keep)) +
      ".",
  );
}

// ---- The Nazgûl and the minions

// "Nazgûl or the Witch-king in play": a Nazgûl figure on the map, or the Witch-king.
function nazgulOnBoard(state, map) {
  const count = engine.nazgulInPlay(map);
  if (count) return yes("hay " + count + " Nazgûl en el mapa.");
  if (map.chars.witchKing) return yes("el Rey Brujo está en el mapa.");
  return no("no hay Nazgûl ni Rey Brujo en el mapa.");
}
// The Fellowship stands where no Nazgûl is and where Nazgûl may fly. The Witch-king is not one here (rule 26).
function fellowshipNazgul(state, map) {
  if (!engine.nazgulInPlay(map)) return no("no hay Nazgûl en el mapa.");
  if (state.board.fs?.mordor)
    return state.settings.tracker
      ? no("la Comunidad está en el Marcador de Mordor.")
      : null;
  const at = map.fellowship;
  if (!at) return null;
  if (engine.nazgulIn(map, at))
    return no("ya hay un Nazgûl en " + name(at) + ", con la Comunidad.");
  if (!engine.nazgulMayEnter(map, at))
    return no(
      name(at) +
        " es un Baluarte de los Pueblos Libres sin asedio: los Nazgûl no pueden entrar.",
    );
  return yes(
    "la Comunidad está en " +
      name(at) +
      ", sin Nazgûl, y los Nazgûl pueden entrar allí.",
  );
}
// "… is not in a mobile army". In a siege he stands with the Shadow army there, whichever side of the walls it is on.
const notInMobileArmy = (key, who) => (state, map) => {
  const at = map.chars[key];
  if (!at) return null;
  const entry = engine.armiesOf(map, SHADOW).find((e) => e.region === at);
  if (!entry) return yes(who + " está en " + name(at) + ", sin Ejército.");
  const mobile = engine.mobile(state, map, entry);
  if (mobile === null) {
    const tie = engine.targetDie(state, map, entry);
    return tie ? { tie } : null;
  }
  const where = who + " está con " + armyName(entry);
  return mobile
    ? no(where + ", que es móvil.")
    : yes(where + ", que no es móvil.");
};
const witchKingNotMobile = notInMobileArmy("witchKing", "el Rey Brujo");
// "… and he can join a mobile army or make one".
function witchKingMayJoin(state, map) {
  const alone = witchKingNotMobile(state, map);
  if (!alone?.answer) return alone;
  return verdict(
    state,
    map,
    engine.witchKingJoins(state, map),
    ({ entry }) =>
      alone.why.replace(/\.$/, "") +
      ", y puede ir con " +
      armyName(entry) +
      ", que es móvil o lo sería con él.",
    "ningún otro Ejército de la Sombra es móvil ni lo sería con el Rey Brujo.",
  );
}
function nazgulMayJoin(state, map) {
  if (!engine.nazgulInPlay(map)) return no("no hay Nazgûl en el mapa.");
  return verdict(
    state,
    map,
    engine.nazgulJoins(state, map).map((option) => ({
      ...option,
      other: engine.entryAt(map, option.from),
    })),
    ({ from, entry }) =>
      "los Nazgûl de " +
      name(from) +
      " no están en un Ejército móvil y pueden ir con " +
      armyName(entry) +
      ", que es móvil o lo sería con ellos.",
    "ningún Nazgûl fuera de un Ejército móvil puede unirse a uno ni crearlo.",
  );
}

// ---- Mustering. Where the Shadow may muster needs to know which nations are At War: without the tracker, no reading.

function strongholdInDanger(state, map) {
  if (!state.settings.tracker) return null;
  return verdict(
    state,
    map,
    threatenedMusters(state, map),
    ({ stronghold }) =>
      name(stronghold) + " está bajo amenaza y la Sombra puede reclutar allí.",
    "ningún Baluarte donde la Sombra pueda reclutar está bajo amenaza.",
  );
}
// What is mustered: a unit with the die, or what the card in use says (engine/card-plan.js knows the ones that let the bot
// choose the region).
const mustering = (read) => (state, map) => {
  if (!state.settings.tracker) return null;
  const { walk } = state;
  if (!walk || !musterByCard(walk))
    return read(state, map, engine.dieMuster(state, map));
  return engine.isMusterCard(walk.chosen)
    ? read(state, map, engine.cardMuster(map, walk.chosen))
    : null;
};
function musterWithArmy(state, map, { places }) {
  const place = places.find(({ id }) => engine.hasArmyOf(map, id, SHADOW));
  return place
    ? yes(
        "puede reclutar en " +
          name(place.id) +
          ", donde hay un Ejército de la Sombra.",
      )
    : no("no hay Ejército de la Sombra en ningún sitio donde pueda reclutar.");
}
// "It can make an exposed target": a new unit somewhere would leave a place of the player's exposed.
const musterExposes = (state, map, muster) =>
  verdict(
    state,
    map,
    engine.exposingMusters(state, map, muster),
    ({ place, target }) =>
      "si recluta en " +
      name(place) +
      ", " +
      name(target) +
      " pasa a ser un objetivo expuesto.",
    "reclutar no deja expuesto ningún objetivo que no lo esté ya.",
  );
// "Fewer than six Nazgûl in play": the Nazgûl figures on the map, without the Witch-king (rule 26).
function fewerThanSix(state, map) {
  const count = engine.nazgulInPlay(map);
  const why = "hay " + count + " Nazgûl en el mapa.";
  return count < engine.SIX_NAZGUL ? yes(why) : no(why);
}

const MAP_READINGS = {
  ...ARMY_READINGS,
  ...BATTLE_READINGS,
  "C14.route": strongholdOnRoute,
  "C14.winOr7": nextToWinningTarget,
  "C5.threat": threatOrExposed,
  "M5.threat": threatOrExposed,
  "AR.threatEx": threatReading,
  "AR.exposedEx": exposedReading,
  "C5.fsNaz": fellowshipNazgul,
  "C5.wkNotMob": witchKingNotMobile,
  "M5.wkNotMob": witchKingNotMobile,
  "CH.nazInPlay": nazgulOnBoard,
  "CH.wkJoin": witchKingMayJoin,
  "CH.nazFs": fellowshipNazgul,
  "CH.nazJoin": nazgulMayJoin,
  "CH.mosMob": notInMobileArmy("mouth", "Boca de Sauron"),
  "MU.shThreat": strongholdInDanger,
  "MU.canMuster": mayMuster,
  "MU.exposedC": mustering(musterExposes),
  "MU.fsAdj": fellowshipNextToSettlement,
  "MU.armyRegion": mustering(musterWithArmy),
  "MU.sixNaz": fewerThanSix,
};
// A box asked in two parts: the reading of each.
const PART_READINGS = { "C5.mordorWin": MORDOR_WIN_PARTS };

// Work a reading out. When it hangs on which of the targets equally near is an army's nearest one, «Responder» rolls
// that die (rule 3) and reads again; otherwise the question stays the player's.
const MOST_ROLLS = 16;
function settled(state, read) {
  const look = () =>
    engine.reading(() => read(state, state.map, dieInUse(state)));
  let reading = look();
  for (let i = 0; reading?.tie && mapDecides(state) && i < MOST_ROLLS; i++) {
    engine.rollTie(state, reading.tie, engine.REGION_NAME);
    reading = look();
  }
  return reading?.tie ? null : reading;
}
// The reading for the box the walk stands at (`sub`: a part of it), when the option is on and the board copy is kept up
// to date.
export function mapReading(state, sub) {
  if (!mapUsable(state)) return null;
  const key = state.walk.page + "." + state.walk.node;
  const read = sub ? PART_READINGS[key]?.[sub] : MAP_READINGS[key];
  return read ? settled(state, read) : null;
}
// The questions of rules 46 and 11 about the army that would act: does it have a Nazgûl or a minion?
export const ringArmyReading = (state) =>
  mapUsable(state)
    ? settled(state, (game, map) =>
        adjacentArmyLed(game, map, engine.ANY_DIE, game.walk.page === "M5"),
      )
    : null;
export const exposedArmyReading = (state) =>
  mapUsable(state) ? settled(state, ledMoveToExposed) : null;
// The reading of a card's board question (engine/preconditions.js), on the same terms.
export function situationalReading(state, key) {
  const read = SITUATIONAL_READINGS[key];
  return read && mapUsable(state)
    ? engine.reading(() => read(state, state.map))
    : null;
}
