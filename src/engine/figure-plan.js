// More of the bot's own moves worked out on the board copy, read the way src/ref/deeds.js explains them to the player:
// where the Nazgûl go (Character page, «Prioridad de colocación de los Nazgûl» and «Mover»), and where the Witch-king and
// the Mouth of Sauron go. The armies' moves are in engine/army-plan.js and the battles in engine/battle-plan.js. Lists
// and ties go through engine/choice.js; when the map cannot settle something for sure there is no plan ({unsure}) and the
// player moves the figures on the map, and when it is sure that nothing can move the plan is {none: reason}. Pure.
import { REGIONS } from "../ref/map.js";
import { filterList, settle } from "./choice.js";
import { FP_STANCE } from "./constants.js";
import {
  SIDE,
  armyAt,
  copyMap,
  distancesFrom,
  isKeep,
  keepOf,
  regionOf,
} from "./map.js";
import { entryAt, mobile } from "./mobile.js";
import {
  ROLE,
  all3,
  any3,
  armiesOf,
  armyValue,
  nazgulIn,
  nazgulMayEnter,
  newThreat,
  nextTo,
  nextToTarget,
  not3,
  ofTarget,
  shortOfLeadership,
  siegeOf,
  targetDie,
  targetStance,
  threats,
  unitNations,
} from "./sense.js";

const UNSURE = (why) => ({ unsure: why });
const NONE = (why) => ({ none: why });
const NAME = (id) => REGIONS[regionOf(id)].name;
const store = (map, place) =>
  isKeep(place) ? map.keeps[regionOf(place)] : map.armies[place];
const attackValue = (state, map, place) =>
  armyValue(state, map, place, { role: ROLE.ATTACK }) ?? { lo: -1, hi: -1 };
const HIGHEST = "es el Ejército de más valor";

// ---- The Nazgûl (CH.nazPri, CH.move)

// Every place with Nazgûl figures: {place: n}.
function nazgulPlaces(map) {
  const out = {};
  for (const [region, nations] of Object.entries(map.armies))
    if (nations.sauron?.nazgul) out[region] = nations.sauron.nazgul;
  for (const [region, nations] of Object.entries(map.keeps))
    if (nations.sauron?.nazgul) out[keepOf(region)] = nations.sauron.nazgul;
  return out;
}
// A copy of the board with `n` Nazgûl in a place.
function withNazgul(map, place, n) {
  const copy = copyMap(map);
  const nations = isKeep(place)
    ? (copy.keeps[regionOf(place)] ??= {})
    : (copy.armies[place] ??= {});
  (nations.sauron ??= {}).nazgul = n;
  return copy;
}
const nazgulAt = (map, place) => store(map, place)?.sauron?.nazgul ?? 0;
// Rule 4 for a minion that leaves a garrison: would it put the Stronghold under threat? By where it goes.
function leavingRisk(state, map, key) {
  const from = map.chars[key] ?? null;
  const known = new Map();
  return (to) => {
    if (!from || to === from) return false;
    if (!known.has(to)) {
      const after = copyMap(map);
      after.chars[key] = to;
      known.set(to, newThreat(state, map, after, { from, to }));
    }
    return known.get(to);
  };
}
const RISK_UNKNOWN = "no sabe si un Baluarte de la Sombra queda en peligro";
// The threats made by an army besieging a Shadow Stronghold, and all of them: the regions of their armies.
function threatRegions(state, map) {
  const list = threats(state, map).filter((e) => e.army);
  if (list.some((e) => e.threat === null)) return null;
  const sure = list.filter((e) => e.threat === true);
  return {
    all: sure.map((e) => e.army.region),
    besieging: sure
      .filter((e) => siegeOf(map, e.army.region)?.besieger === SIDE.FP)
      .map((e) => e.army.region),
  };
}
// The die that a line of these lists may wait for: which target is the nearest one of the army in a place (rule 3).
const dieOf = (state, map) => (place) =>
  armyAt(map, place)?.units ? targetDie(state, map, entryAt(map, place)) : null;

// The plan: {moves: [{from, to}], why} — one entry per Nazgûl that changes place — or {tie} or {unsure}.
export function nazgulPlan(state, map) {
  if (!state.settings.tracker)
    return UNSURE("sin el Seguimiento no sabe qué Naciones están En Guerra");
  const start = nazgulPlaces(map);
  const total = Object.values(start).reduce((sum, n) => sum + n, 0);
  if (!total) return NONE("no hay Nazgûl en el mapa");
  // pick them all up, but leave where it is any one its Stronghold needs so as not to be in danger
  let board = map;
  for (const place of Object.keys(start)) board = withNazgul(board, place, 0);
  const stay = {};
  for (const [place, n] of Object.entries(start)) {
    for (let kept = 0; kept < n; kept++) {
      const danger = newThreat(state, map, board);
      if (danger === null) return UNSURE(RISK_UNKNOWN);
      if (!danger) break;
      board = withNazgul(board, place, nazgulAt(board, place) + 1);
      stay[place] = (stay[place] ?? 0) + 1;
    }
  }
  const toPlace = total - Object.values(stay).reduce((sum, n) => sum + n, 0);
  const why = [];
  const placed = [];
  for (let i = 0; i < toPlace; i++) {
    const options = armiesOf(board, SIDE.SHADOW).map((e) => e.place);
    const fellowship = map.fellowship;
    if (
      fellowship &&
      !state.board.fs?.mordor &&
      nazgulMayEnter(board, fellowship) &&
      !options.includes(fellowship)
    )
      options.push(fellowship);
    if (!options.length) return UNSURE("no hay ningún Ejército de la Sombra");
    const regions = threatRegions(state, board);
    if (!regions) return UNSURE("no sabe si hay una amenaza");
    const army = (place) => armyAt(board, place);
    const lines = [
      [
        "va uno a la región de la Comunidad",
        (place) => place === fellowship && !nazgulIn(board, fellowship),
      ],
      [
        "está junto a una amenaza que asedia",
        (place) => regions.besieging.some((r) => nextTo(board, place, r)),
      ],
      [
        "su Liderazgo es menor que sus unidades y que 5",
        (place) => shortOfLeadership(board, place),
      ],
      [
        "está con el Rey Brujo",
        (place) => board.chars.witchKing === regionOf(place),
      ],
      [
        "es un Baluarte de la Sombra asediado",
        (place) =>
          isKeep(place) &&
          siegeOf(board, regionOf(place))?.besieger === SIDE.FP,
      ],
      [
        "es un Ejército móvil",
        (place) =>
          army(place)?.units
            ? mobile(state, board, entryAt(board, place))
            : false,
      ],
      [
        "está junto a una amenaza",
        (place) => regions.all.some((r) => nextTo(board, place, r)),
      ],
      [
        "la Nación de su objetivo está activa",
        (place) =>
          !!army(place)?.units &&
          ofTarget(
            state,
            board,
            place,
            (target) => targetStance(state, target) === FP_STANCE.ACTIVE,
          ),
      ],
      [
        "pasa a ser móvil con los Nazgûl",
        (place) => {
          if (!army(place)?.units) return false;
          const now = mobile(state, board, entryAt(board, place));
          if (now !== false) return now === null ? null : false;
          const more = withNazgul(
            board,
            place,
            nazgulAt(board, place) + (toPlace - i),
          );
          return mobile(state, more, entryAt(more, place));
        },
      ],
      [
        "no asedia",
        (place) =>
          !(
            !isKeep(place) &&
            siegeOf(board, regionOf(place))?.besieger === SIDE.SHADOW
          ),
      ],
      [
        "está junto a un objetivo",
        (place) => !!army(place)?.units && nextToTarget(state, board, place),
      ],
    ];
    lines.push([HIGHEST, (place) => attackValue(state, board, place), "most"]);
    const lineWhy = [];
    const list = filterList(options, lines, lineWhy, dieOf(state, board));
    if (!list.kept) return list;
    const pick = settle(state, "nazgul" + (i + 1), list.kept);
    if (pick.tie) return { tie: pick.tie, why };
    board = withNazgul(board, pick.id, nazgulAt(board, pick.id) + 1);
    placed.push(pick.id);
    why.push(
      "el " +
        (i + 1) +
        ".º a " +
        NAME(pick.id) +
        (lineWhy.length ? " (" + lineWhy.join("; ") + ")" : ""),
    );
  }
  // the moves: from the places that lose Nazgûl to the places that gain them
  const losing = [];
  const gaining = [];
  const places = new Set([...Object.keys(start), ...placed]);
  for (const place of places) {
    const d = nazgulAt(board, place) - (start[place] ?? 0);
    for (let k = 0; k < -d; k++) losing.push(place);
    for (let k = 0; k < d; k++) gaining.push(place);
  }
  return {
    moves: gaining.map((to, k) => ({ from: losing[k], to })),
    board: nazgulPlaces(board),
    why,
  };
}
// "mueve 2 Nazgûl de Minas Morgul a Osgiliath y 1 Nazgûl de Dol Guldur a Moria", with the Witch-king first when he flies
// with them.
export function nazgulWords({ moves, witchKing }) {
  const king = witchKing ? "mueve al Rey Brujo a " + NAME(witchKing) : "";
  if (!moves.length)
    return king
      ? king + " y deja a los demás Nazgûl donde están"
      : "deja los Nazgûl donde están";
  const groups = new Map();
  for (const { from, to } of moves) {
    const way = " Nazgûl de " + NAME(from) + " a " + NAME(to);
    groups.set(way, (groups.get(way) ?? 0) + 1);
  }
  const parts = [...groups].map(([way, n]) => n + way);
  return (
    (king ? king + "; después, " : "") +
    "mueve " +
    (parts.length > 1
      ? parts.slice(0, -1).join(", ") + " y " + parts[parts.length - 1]
      : parts[0])
  );
}

// ---- The Witch-king (CH.wkPri, CH.moveMuster) and the Mouth of Sauron (CH.mosPri, CH.moveToArmy)

const HOBBITS = ["merry", "pippin"];
// The Shadow armies a Minion may go to.
const minionOptions = (map, ok) =>
  armiesOf(map, SIDE.SHADOW)
    .filter(ok)
    .map((entry) => entry.place);
// The board with the Witch-king in a region.
function withWitchKing(map, region) {
  const copy = copyMap(map);
  copy.chars.witchKing = region;
  return copy;
}
// The plan: {from, to, why} or {tie} or {unsure}.
export function witchKingPlan(state, map) {
  if (!state.settings.tracker)
    return UNSURE("sin el Seguimiento no sabe qué Naciones están En Guerra");
  const from = map.chars.witchKing ?? null;
  const regions = threatRegions(state, map);
  if (!regions) return UNSURE("no sabe si hay una amenaza");
  // just mustered: a region with an army that has some Sauron unit
  const risk = leavingRisk(state, map, "witchKing");
  const options = minionOptions(map, (entry) =>
    from
      ? nazgulMayEnter(map, entry.region) && risk(entry.region) !== true
      : unitNations(entry.army).includes("sauron"),
  );
  if (!options.length)
    return from
      ? NONE("no hay ningún Ejército de la Sombra adonde pueda ir el Rey Brujo")
      : UNSURE("no hay ningún Ejército con una unidad de Sauron");
  const target = (test) => (place) => ofTarget(state, map, place, test);
  const besieges = (place) =>
    !isKeep(place) && siegeOf(map, regionOf(place))?.besieger === SIDE.SHADOW;
  const lines = [
    [
      "está junto a una amenaza que asedia",
      (place) => regions.besieging.some((r) => nextTo(map, place, r)),
    ],
    [
      "es un Ejército móvil",
      (place) => mobile(state, map, entryAt(map, place)),
    ],
    [
      "la Nación de su objetivo está En Guerra",
      target((t) => targetStance(state, t) === FP_STANCE.WAR),
    ],
    [
      "pasa a ser móvil con el Rey Brujo",
      (place) => {
        const now = mobile(state, map, entryAt(map, place));
        if (now !== false) return now === null ? null : false;
        const more = withWitchKing(map, regionOf(place));
        return mobile(state, more, entryAt(more, place));
      },
    ],
    [
      "el Ejército enemigo no tiene a Gandalf el Blanco",
      target((t) => map.chars.gandalfWhite !== t.id),
    ],
    [
      "el Ejército enemigo no tiene Hobbits",
      target((t) => HOBBITS.every((key) => map.chars[key] !== t.id)),
    ],
    [
      "está junto a una amenaza",
      (place) => regions.all.some((r) => nextTo(map, place, r)),
    ],
    ["asedia", besieges],
    ["está junto a un objetivo", (place) => nextToTarget(state, map, place)],
    [HIGHEST, (place) => attackValue(state, map, place), "most"],
  ];
  const why = [];
  const list = filterList(options, lines, why, dieOf(state, map));
  if (!list.kept) return list;
  if (list.kept.some((place) => risk(regionOf(place)) === null))
    return UNSURE(RISK_UNKNOWN);
  const pick = settle(state, "reyBrujo", list.kept);
  if (pick.tie) return { tie: pick.tie };
  return { from, to: regionOf(pick.id), why };
}
// "He can join a mobile army or make one" (CH.wkJoin): the other armies he may go to that are mobile, or are once he is
// with them: [{entry, value}].
export function witchKingJoins(state, map) {
  const from = map.chars.witchKing;
  if (!from) return [];
  const risk = leavingRisk(state, map, "witchKing");
  return armiesOf(map, SIDE.SHADOW)
    .filter(({ region }) => region !== from && nazgulMayEnter(map, region))
    .map((entry) => {
      const more = withWitchKing(map, entry.region);
      return {
        entry,
        value: all3([
          not3(risk(entry.region)),
          any3([
            mobile(state, map, entry),
            mobile(state, more, entryAt(more, entry.place)),
          ]),
        ]),
      };
    });
}
// The same for the Nazgûl (CH.nazJoin): the ones with no mobile army that rule 50 lets go, all those of a place at once,
// and the other armies that are mobile or are once they are with them: [{from, entry, value}].
export function nazgulJoins(state, map) {
  const out = [];
  for (const [from, n] of Object.entries(nazgulPlaces(map))) {
    const home = entryAt(map, from);
    const alone = home.army?.units ? not3(mobile(state, map, home)) : true;
    if (alone === false) continue;
    // how many may go: the others keep their Stronghold out of danger
    let free = n;
    let danger = newThreat(state, map, withNazgul(map, from, n - free));
    while (danger && free > 0) {
      free -= 1;
      danger = newThreat(state, map, withNazgul(map, from, n - free));
    }
    if (!free) continue;
    for (const entry of armiesOf(map, SIDE.SHADOW)) {
      if (entry.place === from || !nazgulMayEnter(map, entry.region)) continue;
      const here = nazgulAt(map, entry.place);
      const more = withNazgul(map, entry.place, here + free);
      out.push({
        from,
        entry,
        value: all3([
          alone,
          danger === null ? null : true,
          any3([
            mobile(state, map, entry),
            mobile(state, more, entryAt(more, entry.place)),
          ]),
        ]),
      });
    }
  }
  return out;
}
// The cards that move «algunos o todos los Nazgûl», and on the Event cards the Witch-king is one (rulebook page 24): as on
// the Character page, he goes first when no mobile army has him and he can join one or make one, and then the others.
function kingsFlight(state, map) {
  const from = map.chars.witchKing;
  if (!from) return null;
  const home = armiesOf(map, SIDE.SHADOW).find((e) => e.region === from);
  const joins = witchKingJoins(state, map);
  const goes = all3([
    home ? not3(mobile(state, map, home)) : true,
    any3(joins.map(({ value }) => value)),
  ]);
  if (goes === false) return null;
  if (goes) return witchKingPlan(state, map);
  const tie = [home, ...joins.map(({ entry }) => entry)]
    .filter(Boolean)
    .map((entry) => targetDie(state, map, entry))
    .find(Boolean);
  return tie
    ? { tie }
    : UNSURE("no sabe si el Rey Brujo tiene que irse con los Nazgûl");
}
export function flightPlan(state, map) {
  const king = kingsFlight(state, map);
  if (king?.tie || king?.unsure) return king;
  if (!king?.to || king.to === king.from) return nazgulPlan(state, map);
  const others = nazgulPlan(state, withWitchKing(map, king.to));
  if (others.tie || others.unsure) return others;
  return {
    moves: others.moves ?? [],
    board: others.board ?? {},
    witchKing: king.to,
    why: [
      "el Rey Brujo a " +
        NAME(king.to) +
        (king.why.length ? " (" + king.why.join("; ") + ")" : ""),
      ...(others.why ?? []),
    ],
  };
}
export function witchKingWords({ from, to }) {
  if (from === to) return "deja al Rey Brujo en " + NAME(to);
  return (from ? "mueve al Rey Brujo a " : "pone al Rey Brujo en ") + NAME(to);
}

// The Mouth of Sauron moves on foot: up to 3 regions, not into a Free Peoples Stronghold that is not besieged, and neither
// into nor out of a region where the Free Peoples besiege a Shadow Stronghold (rulebook, moving Nazgûl and minions).
const MOUTH_REACH = 3;
const shutIn = (map, region) => siegeOf(map, region)?.besieger === SIDE.FP;
const mouthMayEnter = (map, region) =>
  nazgulMayEnter(map, region) && !shutIn(map, region);
export function mouthPlan(state, map) {
  if (!state.settings.tracker)
    return UNSURE("sin el Seguimiento no sabe qué Naciones están En Guerra");
  const from = map.chars.mouth;
  if (!from) return UNSURE("Boca de Sauron no está en el mapa");
  if (shutIn(map, from))
    return NONE("Boca de Sauron está en un Baluarte asediado y no puede salir");
  const steps = distancesFrom(from, (id) => mouthMayEnter(map, id));
  const reach = (place) => steps[regionOf(place)] ?? Infinity;
  // where this die takes him on his way to an army: to it, or 3 regions along a shortest way there
  const ends = (place) => {
    const goal = regionOf(place);
    if (reach(place) <= MOUTH_REACH) return [goal];
    const back = distancesFrom(goal, (id) => mouthMayEnter(map, id));
    return Object.keys(steps).filter(
      (id) =>
        steps[id] === MOUTH_REACH && back[id] === reach(place) - MOUTH_REACH,
    );
  };
  const risk = leavingRisk(state, map, "mouth");
  const options = minionOptions(
    map,
    (entry) =>
      entry.region !== from &&
      reach(entry.place) < Infinity &&
      mouthMayEnter(map, entry.region) &&
      ends(entry.place).some((id) => risk(id) !== true),
  );
  if (!options.length)
    return NONE(
      "no hay ningún Ejército de la Sombra al que pueda ir Boca de Sauron",
    );
  const lines = [
    [
      "su Liderazgo es menor que sus unidades y que 5",
      (place) => shortOfLeadership(map, place),
    ],
    [
      "es un Ejército móvil",
      (place) => mobile(state, map, entryAt(map, place)),
    ],
    ["está junto a un objetivo", (place) => nextToTarget(state, map, place)],
    ["se llega con este dado", (place) => reach(place) <= MOUTH_REACH],
    ["es el Ejército más cercano", reach, "least"],
  ];
  const why = [];
  const list = filterList(options, lines, why, dieOf(state, map));
  if (!list.kept) return list;
  const pick = settle(state, "boca", list.kept);
  if (pick.tie) return { tie: pick.tie };
  const goal = regionOf(pick.id);
  const stops = ends(pick.id).filter((id) => risk(id) !== true);
  if (stops.some((id) => risk(id) === null)) return UNSURE(RISK_UNKNOWN);
  const stop = settle(state, "camino", stops);
  if (stop.tie) return { tie: stop.tie };
  return {
    from,
    to: stop.id,
    ...(stop.id === goal ? {} : { toward: goal }),
    why,
  };
}
export const mouthWords = (plan) =>
  (plan.from ? "mueve a Boca de Sauron a " : "pone a Boca de Sauron en ") +
  NAME(plan.to) +
  (plan.toward ? ", camino del Ejército de " + NAME(plan.toward) : "");
