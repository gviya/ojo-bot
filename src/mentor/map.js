// What the mentor sees on the app's copy of the board (engine/map.js, read with engine/sense.js): the Shadow armies
// that may attack yours, the Shadow Strongholds you threaten, your Settlements that lie open, and what the Hunt gains
// where the Fellowship stands. Only facts from the bot's glossary and rules and from the rulebook; a reading the map
// cannot settle is left out rather than guessed. Each item is {title, text}.
import * as engine from "../engine/index.js";
import { REGIONS } from "../ref/map.js";

const name = (id) => REGIONS[engine.regionOf(id)].name;
const SITE_POINTS = { city: 1, stronghold: 2 }; // Victory Points of a Settlement (rulebook page 44)
const range = (value) =>
  value.lo === value.hi ? String(value.lo) : value.lo + " a " + value.hi;

// The Shadow armies that are aggressive against one of yours next to them: only aggressive armies attack (rule 15).
function attacksOnYou(state, map) {
  const out = [];
  const yours = engine.armiesOf(map, engine.SIDE.FP);
  for (const entry of engine.armiesOf(map, engine.SIDE.SHADOW)) {
    if (entry.inside) continue;
    for (const fp of yours) {
      if (!engine.nextTo(map, entry.place, fp.region)) continue;
      // in a Stronghold region you may fight in the field or behind the walls: warn only when both lose
      const stronghold = REGIONS[fp.region].site === "stronghold";
      const readings = [
        fp.inside
          ? null
          : engine.aggressive(state, map, entry.place, fp.place, {
              open: true,
            }),
        stronghold
          ? engine.aggressive(state, map, entry.place, fp.place)
          : null,
      ].filter((reading, i) => (i === 0 ? !fp.inside : stronghold));
      if (!readings.every((reading) => reading === true)) continue;
      const attack = engine.armyValue(state, map, entry.place, {
        role: engine.MAP_ROLE.ATTACK,
      });
      const defend = engine.armyValue(state, map, fp.place, {
        role: engine.MAP_ROLE.DEFEND,
        stronghold: fp.inside,
      });
      out.push({
        title: "Te pueden atacar en " + name(fp.region),
        text:
          "El Ejército de la Sombra de " +
          name(entry.region) +
          " es *agresivo* contra tu Ejército de " +
          name(fp.region) +
          " (valor " +
          range(attack) +
          " contra " +
          range(defend) +
          "), y el Ojo solo ataca con Ejércitos agresivos (regla 15). Refuérzalo, retíralo o prepárate para la batalla.",
      });
    }
  }
  return out;
}
function yourThreats(state, map) {
  return engine
    .threats(state, map)
    .filter((entry) => entry.threat === true && entry.army)
    .map((entry) => ({
      title: "Amenazas " + name(entry.stronghold),
      text:
        "Tu Ejército de " +
        name(entry.army.region) +
        " vale más que la guarnición de " +
        name(entry.stronghold) +
        ", a " +
        engine.distance(entry.army.region, entry.stronghold) +
        (engine.distance(entry.army.region, entry.stronghold) === 1
          ? " región"
          : " regiones") +
        ": para el Ojo ese Baluarte está *bajo amenaza*. Lo tiene en cuenta en su Fase 5 («Sombra bajo amenaza o Pueblos Libres expuestos»).",
    }));
}
function yourOpenSettlements(state, map) {
  return engine
    .exposedTargets(state, map)
    .filter(
      (entry) =>
        entry.exposed === true &&
        REGIONS[entry.target.id].nation &&
        !["sauron", "isengard", "se"].includes(REGIONS[entry.target.id].nation),
    )
    .map(({ target }) => {
      const points = SITE_POINTS[REGIONS[target.id].site];
      return {
        title: name(target.id) + " está expuesto",
        text:
          name(target.id) +
          " no tiene Ejército y la Sombra tiene un camino libre hasta allí: es un objetivo *expuesto*, y el Ojo puede mandar un Ejército hacia él (regla 11). Si lo captura, la Sombra gana " +
          points +
          (points === 1 ? " Punto" : " Puntos") +
          " de Victoria.",
      };
    });
}
// The Hunt re-rolls one failed die for each of these in the Fellowship's region (rulebook, Hunt re-rolls).
const HUNTER = {
  stronghold: "un Baluarte de la Sombra",
  army: "unidades de Ejército de la Sombra",
  nazgul: "Nazgûl",
};
function huntWhereYouAre(state, map) {
  const at = map.fellowship;
  if (!at || state.board.fs?.mordor) return [];
  const there = engine.huntersAt(map, at);
  const reasons = Object.keys(HUNTER)
    .filter((key) => there[key])
    .map((key) => HUNTER[key]);
  if (!reasons.length) return [];
  return [
    {
      title: "La Búsqueda es más peligrosa en " + name(at),
      text:
        "La Comunidad está en " +
        name(at) +
        ", con " +
        reasons.join(", ") +
        ". Si la Búsqueda falla dados aquí, la Sombra repite " +
        (reasons.length === 1 ? "uno" : reasons.length) +
        " (reglamento, «Repeticiones de la Tirada de Búsqueda»).",
    },
  ];
}
// Everything the mentor sees on the map, most urgent first; nothing when the option is off or the map is not kept.
export function mapWatch(state) {
  const map = state.map;
  if (!map || map.fromStart || state.settings.map === engine.MAP_MODE.OFF)
    return [];
  return engine.reading(() => [
    ...attacksOnYou(state, map),
    ...yourOpenSettlements(state, map),
    ...huntWhereYouAre(state, map),
    ...yourThreats(state, map),
  ]);
}
