// What a card does on the board when the bot plays it, read off its text: the figures it musters and where, the Nazgûl it
// moves, the Leader it removes, the Stronghold it assaults and the armies it moves (engine/gathering.js for the ones that
// go several regions). Where a card lets the bot
// choose, the page of the diagrams that goes with it does (rule 16): the lists of the Muster page (engine/muster-plan.js),
// the Character page (engine/figure-plan.js) or the Army page (engine/army-plan.js). What cannot be mustered in full is
// mustered as far as it can be (rulebook page 22). A card that is not here, and what its text leaves open, the player
// carries out. Pure.
import { REGIONS } from "../ref/map.js";
import { siegeAttackPlan } from "./army-plan.js";
import { isSiegeCard } from "./battle-map.js";
import { BESIEGED_LIMIT, freeFor } from "./battle-plan.js";
import { settle } from "./choice.js";
import { SHADOW_NATION_WORDS } from "./constants.js";
import { flightPlan } from "./figure-plan.js";
import { gatheringPlan, isGatheringCard } from "./gathering.js";
import {
  PLACE,
  SIDE,
  STACKING_LIMIT,
  armyAt,
  armyUnits,
  copyMap,
  isKeep,
  keepOf,
  neighboursOf,
  regionOf,
  shift,
} from "./map.js";
import {
  exposingMusters,
  fellowshipAtHand,
  keepNearest,
  listOf,
  primaryList,
  upgradeWords,
} from "./muster-plan.js";
import { any3, armiesOf, siegeOf } from "./sense.js";

const NAME = (id) => REGIONS[regionOf(id)].name;
const UNSURE = (why) => ({ unsure: why });

// ---- The cards that muster

const placesOf = (nation, sites) =>
  Object.keys(REGIONS).filter(
    (id) => REGIONS[id].nation === nation && sites.includes(REGIONS[id].site),
  );
const DUNLANDS = ["northDunland", "southDunland"];
// `at`: the regions the card names, each with its figures: [region, nation, {regular, elite, nazgul, units}], `units`
// being Regulars or Elites. `among`: the regions it lets the bot choose from (`withArmy`: any with a Shadow army),
// `places` how many of them it takes (one unless it says so) and `figures` what goes to each. `witchKing`: where he goes.
const CARD_MUSTERS = {
  // «Surge un Nuevo Poder»
  sa002: {
    at: [
      ["northDunland", "isengard", { regular: 2 }],
      ["southDunland", "isengard", { regular: 2 }],
      ["orthanc", "isengard", { units: 2 }],
    ],
  },
  // «Semiorcos y Hombres-trasgo»
  sa013: { withArmy: true, nation: "isengard", figures: { units: 1 } },
  // «Horda del Este»: the regions of the nation at the east edge of the board
  sa015: {
    among: ["eastRhun", "southRhun", "khand", "farHarad"],
    nation: "se",
    figures: { regular: 5 },
  },
  // «Muchos Reyes al Servicio de Mordor»
  sa018: {
    among: placesOf("se", ["town", "city", "stronghold"]),
    places: 3,
    nation: "se",
    figures: { regular: 2 },
  },
  // «Monstruos Despertados»
  sa019: {
    at: [
      ["angmar", "sauron", { regular: 1 }],
      ["ettenmoors", "sauron", { regular: 1 }],
      ["weatherHills", "sauron", { regular: 1 }],
      ["trollshaws", "sauron", { elite: 1 }],
    ],
  },
  // «Alistamiento de una Guerra Largo Tiempo Planeada»
  sa021: {
    at: [
      ["gorgoroth", "se", { regular: 5 }],
      ["nurn", "sauron", { regular: 5 }],
    ],
  },
  // «Olog-hai»
  sa023: { withArmy: true, nation: "sauron", figures: { units: 1 } },
  // «Los Orcos se Multiplican de Nuevo»
  sa026: {
    at: [
      ["dolGuldur", "sauron", { regular: 3 }],
      ["mountGundabad", "sauron", { regular: 3 }],
    ],
  },
  // «Los Fosos de Mordor»
  sa027: {
    among: placesOf("sauron", ["stronghold"]),
    places: 3,
    nation: "sauron",
    figures: { regular: 2 },
  },
  // «La Furia de los Dunlendinos»
  sa028b2: {
    among: [...new Set(DUNLANDS.flatMap(neighboursOf))],
    nation: "isengard",
    figures: { regular: 2 },
  },
  // «El Regreso del Rey Brujo»
  sa029: {
    witchKing: "angmar",
    at: [["angmar", "sauron", { regular: 2, elite: 1 }]],
  },
  // «Sombras sobre las Montañas Nubladas»
  sa033: {
    among: ["mountGram", "moria"],
    nation: "sauron",
    figures: { units: 2, nazgul: 1 },
  },
  // «El Rey se Revela»
  sa042: { at: [["minasMorgul", "sauron", { regular: 5, nazgul: 1 }]] },
};
const inReserve = (map, nation, kind) => map.reserve[nation]?.[kind] ?? 0;

// Where a card puts figures in a region: {to, room}, or null when it may not. The region has to be free, but a Stronghold
// takes them while it is besieged too (rulebook page 27), and then they go inside, with the garrison.
function landing(map, id) {
  const siege = siegeOf(map, id);
  if (siege?.besieger === SIDE.FP)
    return {
      to: siege.inside,
      room: BESIEGED_LIMIT - armyAt(map, siege.inside).units,
    };
  return freeFor(map, id, SIDE.SHADOW)
    ? { to: id, room: STACKING_LIMIT - (armyAt(map, id)?.units ?? 0) }
    : null;
}
// The figures the card gives a region, as many as fit: [{kind, nation, to}]. `units` are Elites while there are any
// (rule 32), or Regulars first where the list says so.
const ELITE_FIRST = ["elite", "regular"];
function figuresFor(map, { to, room }, nation, wanted, first = ELITE_FIRST) {
  const counts = { regular: wanted.regular ?? 0, elite: wanted.elite ?? 0 };
  let either = wanted.units ?? 0;
  for (const kind of first) {
    const more = Math.min(either, inReserve(map, nation, kind) - counts[kind]);
    if (more > 0) {
      counts[kind] += more;
      either -= more;
    }
  }
  const out = [];
  let left = room;
  for (const kind of ELITE_FIRST) {
    const n = Math.min(counts[kind], inReserve(map, nation, kind), left);
    for (let i = 0; i < n; i++) out.push({ kind, nation, to });
    left -= Math.max(0, n);
  }
  const nazgul = Math.min(
    wanted.nazgul ?? 0,
    inReserve(map, "sauron", "nazgul"),
  );
  for (let i = 0; i < nazgul; i++)
    out.push({ kind: "nazgul", nation: "sauron", to });
  return out;
}
// The regions a card may use now, each with the figures it would get.
function openRegions(map, card, first) {
  const groups =
    card.at ??
    (card.withArmy
      ? armiesOf(map, SIDE.SHADOW).map(({ region }) => region)
      : card.among
    ).map((id) => [id, card.nation, card.figures]);
  return groups.flatMap(([id, nation, wanted]) => {
    const land = landing(map, id);
    const figures = land ? figuresFor(map, land, nation, wanted, first) : [];
    return figures.length ? [{ id, nation, ...land, figures }] : [];
  });
}
// Several regions are short of the same figures: which one goes without is not said.
const contested = (map, regions) =>
  countFigures(regions).some(
    ([nation, kind, n]) => n > inReserve(map, nation, kind),
  );
// How many figures of each kind a list of regions asks for: [[nation, kind, n]].
function countFigures(regions) {
  const counts = new Map();
  for (const { nation, kind } of regions.flatMap((place) => place.figures))
    counts.set(nation + " " + kind, (counts.get(nation + " " + kind) ?? 0) + 1);
  return [...counts].map(([key, n]) => [...key.split(" "), n]);
}
// What a card musters, for the lists of the Muster page (see dieMuster in engine/muster-plan.js); `most`: how many
// figures it can put on the board.
export function cardMuster(map, id) {
  const card = CARD_MUSTERS[id];
  const places = openRegions(map, card);
  const taken = places
    .toSorted((a, b) => b.figures.length - a.figures.length)
    .slice(0, card.at ? places.length : (card.places ?? 1));
  return {
    places,
    most: countFigures(taken).reduce(
      (sum, [nation, kind, n]) =>
        sum + Math.min(n, inReserve(map, nation, kind)),
      0,
    ),
    grown: ({ figures }) => {
      const copy = copyMap(map);
      for (const { kind, nation, to } of figures)
        shift(copy, PLACE.RESERVE, to, nation, { [kind]: 1 });
      return copy;
    },
  };
}
export const isMusterCard = (id) => Object.hasOwn(CARD_MUSTERS, id);
// The list that chooses the region when the walk has not been through the Muster page: its questions from «Puede crear un
// objetivo expuesto» on. Null when the map cannot tell.
function listBox(state, map, muster) {
  const exposes = any3(
    exposingMusters(state, map, muster).map((option) => option.value),
  );
  if (exposes !== false) return exposes && "pEliteReg2";
  const { value } = fellowshipAtHand(state, map);
  if (value !== false) return value && "pRegNaz";
  return muster.places.some(({ id }) => armyAt(map, id)?.units)
    ? "pEliteReg3"
    : "pEliteNaz";
}
// The regions the bot chooses: {ids, why}, or {tie} or {unsure}. The first one is the primary of the list; the others,
// the ones nearest to it (glossary: secundaria).
function chooseRegions(state, map, card, muster, box) {
  const { places } = muster;
  const wanted = card.places ?? 1;
  if (places.length <= wanted) return { ids: places.map((p) => p.id), why: [] };
  if (places.some(({ to }) => isKeep(to)))
    return UNSURE("uno de los Baluartes que valen está asediado");
  const list = primaryList(state, map, box, muster);
  if (!list.places) return list;
  const among = list.places.map((p) => p.id);
  const primary = settle(state, "primaria", among);
  if (primary.tie) return { tie: primary.tie, why: list.why };
  const why = [...list.why, ...(primary.rolled ? ["lo eligió el dado"] : [])];
  const ids = [primary.id];
  while (ids.length < wanted) {
    const others = places.filter((p) => !ids.includes(p.id));
    const near = keepNearest(others, [primary.id]).map((p) => p.id);
    if (near.length <= wanted - ids.length) ids.push(...near);
    else {
      const next = settle(state, "secundaria", near);
      if (next.tie) return { tie: next.tie, why };
      ids.push(next.id);
    }
  }
  return { ids, why };
}
function musterPlan(state, map, id, walkedTo) {
  const card = CARD_MUSTERS[id];
  if (card.at) {
    const open = openRegions(map, card);
    if (!open.length)
      return { none: "no quedan refuerzos o no hay sitio donde ponerlos" };
    if (contested(map, open))
      return UNSURE("no quedan refuerzos para todas las regiones");
    const figures = open.flatMap((place) => place.figures);
    return { card: id, figures, witchKing: card.witchKing ?? null, why: [] };
  }
  if (!state.settings.tracker)
    return UNSURE("sin el Seguimiento no sabe qué Naciones están En Guerra");
  const muster = cardMuster(map, id);
  if (!muster.places.length)
    return { none: "no quedan refuerzos o no hay sitio donde ponerlos" };
  const box = walkedTo ?? listBox(state, map, muster);
  if (!box) return UNSURE("no sabe qué lista decide dónde recluta");
  const chosen = chooseRegions(state, map, card, muster, box);
  if (!chosen.ids) return chosen;
  const first = box === "pRegNaz" ? ["regular", "elite"] : ELITE_FIRST;
  const regions = openRegions(map, card, first).filter((place) =>
    chosen.ids.includes(place.id),
  );
  if (contested(map, regions))
    return UNSURE("no quedan refuerzos para todas las regiones");
  return {
    card: id,
    figures: regions.flatMap((place) => place.figures),
    why: chosen.why,
  };
}

// ---- The cards that move or attack

// «Grond, Martillo Infernal» and «Los Combatientes Uruk-hai»: an army that besieges a Stronghold assaults it. The ones each
// card may send.
const SIEGE_ARMY = {
  sa012: (map, { region }) => map.chars.witchKing === region,
  sa040: (map, { army }) => armyUnits(army.nations.isengard ?? {}) > 0,
};
export const siegeArmies = (map, id) =>
  armiesOf(map, SIDE.SHADOW).filter(
    (entry) =>
      siegeOf(map, entry.region)?.besieger === SIDE.SHADOW &&
      SIEGE_ARMY[id](map, entry),
  );
// The cards that also move armies one region each, or attack with one instead: how many armies, and whom each one has to
// contain (engine/army-plan.js). Which ones and where, the Army page says from the point it has for cards, once per army
// (walk/answers.js). alone: the card does nothing else.
const CARD_MARCHES = {
  // «El Capitán Negro al Mando»
  sa036: { armies: 1, attacks: true, only: "witchKing" },
  // «Los Espectros del Anillo Están de Viaje»
  sa047: { armies: 2, attacks: true, only: "nazgul" },
  // «La Sombra se Mueve»
  sa048: { armies: 4, attacks: false, only: null, alone: true },
};
export const cardMarch = (id) => CARD_MARCHES[id] ?? null;
// «La Búsqueda Nazgûl», «El Ataque Nazgûl» and «Los Espectros del Anillo Están de Viaje» begin by moving some or all of
// the Nazgûl.
const NAZGUL_MOVERS = new Set(["sa022", "sa044", "sa047"]);

// ---- The other cards

// «La Locura de Denethor» removes a Leader of the besieged in Minas Tirith.
const DENETHOR = "sa007";
export function leadersInMinasTirith(map) {
  const place = keepOf("minasTirith");
  const { side, nations = {} } = armyAt(map, place) ?? {};
  return side === SIDE.FP
    ? Object.keys(nations).filter((nation) => nations[nation].leader > 0)
    : [];
}
function denethorPlan(map) {
  const nations = leadersInMinasTirith(map);
  if (!nations.length) return { none: "no hay ningún Líder en Minas Tirith" };
  return nations.length > 1
    ? UNSURE("hay Líderes de varias Naciones en Minas Tirith")
    : {
        card: DENETHOR,
        leader: { place: keepOf("minasTirith"), nation: nations[0] },
        why: [],
      };
}

// «Trolls de las Colinas» makes Elites of two Regulars of Sauron, anywhere on the board. Which ones, the list of the die
// that goes with the card says (rule 16): «Prioridad de Ejército», on the Muster page.
const HILL_TROLLS = "sa014";
const TROLLS = 2;
function trollsPlan(state, map) {
  const count = Math.min(TROLLS, inReserve(map, "sauron", "elite"));
  if (!count) return { none: "no quedan Élites de Sauron en los refuerzos" };
  const upgrade = (place) => ({ place, nation: "sauron", count });
  const places = armiesOf(map, SIDE.SHADOW)
    .filter(({ army }) => (army.nations.sauron?.regular ?? 0) >= count)
    .map(({ place }) => ({ id: place }));
  if (!places.length)
    return UNSURE("ningún Ejército tiene tantos Regulares de Sauron");
  if (places.some(({ id }) => isKeep(id)))
    return UNSURE("uno de los Ejércitos que valen está asediado");
  const grown = ({ id }) => {
    const copy = copyMap(map);
    swapUp(copy, upgrade(id));
    return copy;
  };
  const list = primaryList(state, map, "pEliteReg3", { places, grown });
  if (!list.places) return list;
  const chosen = settle(
    state,
    "ejercito",
    list.places.map((p) => p.id),
  );
  if (chosen.tie) return { tie: chosen.tie, why: list.why };
  return {
    card: HILL_TROLLS,
    upgrade: upgrade(chosen.id),
    why: [...list.why, ...(chosen.rolled ? ["lo eligió el dado"] : [])],
  };
}
// Regulars of a place that become Elites: {place, nation, count}.
export function swapUp(map, { place, nation, count }) {
  shift(map, place, PLACE.RESERVE, nation, { regular: count });
  shift(map, PLACE.RESERVE, place, nation, { elite: count });
}

// What a card does on the map, or null when it does nothing there or the player carries it out: {figures, witchKing,
// why}, the Nazgûl's plan (engine/figure-plan.js), {moves} of armies, {attack}, {leader}, {upgrade}, {tie}, {unsure} or {none}, with `rest`
// when the card says more that the player carries out. `box`: the list of the Muster page the walk has come to.
const DUNLENDINGS = "sa028b2"; // it may also move units of Isengard to the region
export function cardPlan(state, map, id, box = null) {
  if (id === DENETHOR) return denethorPlan(map);
  if (id === HILL_TROLLS)
    return state.settings.tracker
      ? trollsPlan(state, map)
      : UNSURE("sin el Seguimiento no sabe qué Naciones están En Guerra");
  if (isGatheringCard(id))
    return { ...gatheringPlan(state, map, id), card: id };
  if (NAZGUL_MOVERS.has(id)) return { ...flightPlan(state, map), rest: true };
  if (isSiegeCard(id))
    return {
      ...siegeAttackPlan(state, map, siegeArmies(map, id)),
      card: id,
    };
  if (!isMusterCard(id)) return null;
  const plan = musterPlan(state, map, id, box);
  return id === DUNLENDINGS ? { ...plan, rest: true } : plan;
}

// ---- In words

const KIND = {
  regular: ["Regular", "Regulares"],
  elite: ["Élite", "Élites"],
  nazgul: ["Nazgûl", "Nazgûl"],
};
// "3 Regulares en Dol Guldur y 3 Regulares en Monte Gundabad"; the nation too when it is not the region's.
function musteredWords(figures) {
  const regions = new Map();
  for (const { kind, nation, to } of figures) {
    const own = REGIONS[regionOf(to)].nation === nation;
    const key = to + "|" + (own ? "" : nation);
    const counts = regions.get(key) ?? {};
    counts[kind] = (counts[kind] ?? 0) + 1;
    regions.set(key, counts);
  }
  return listOf(
    [...regions].map(([key, counts]) => {
      const [to, nation] = key.split("|");
      const units = Object.keys(KIND)
        .filter((kind) => counts[kind])
        .map((kind) => counts[kind] + " " + KIND[kind][+(counts[kind] > 1)]);
      return (
        listOf(units) +
        (nation ? " de " + SHADOW_NATION_WORDS[nation] : "") +
        " en " +
        NAME(to) +
        (isKeep(to) ? " (dentro del Baluarte)" : "")
      );
    }),
  );
}
export function cardPlanWords({ figures, witchKing, leader, upgrade }) {
  if (leader) return "quita 1 Líder tuyo de " + NAME(leader.place);
  if (upgrade) return upgradeWords(upgrade);
  return (
    (witchKing ? "lleva al Rey Brujo a " + NAME(witchKing) + " y " : "") +
    "recluta " +
    musteredWords(figures)
  );
}
