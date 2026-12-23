// What the bot musters and where, worked out on the board copy: the Muster page's lists (Prioridad de Ejército,
// «Asentamiento más cercano a…») and the boxes that say which figures (Primaria / Secundaria), read the way
// src/ref/deeds.js explains them to the player. A list is gone through line by line: each line keeps the places that
// meet it best; a line no place meets is skipped; places still tied at the end go to a die (rule 3). Whenever the map
// cannot settle a line for sure, there is no plan and the player answers as before. Pure.
import { REGIONS } from "../ref/map.js";
import { plannedPlaces } from "./campaign.js";
import { filterList, settle } from "./choice.js";
import { FP_STANCE } from "./constants.js";
import {
  SIDE,
  armyAt,
  controller,
  copyMap,
  distance,
  keepOf,
  nazgulInPlay,
  neighboursOf,
} from "./map.js";
import { entryAt, mobile, outsideMordor } from "./mobile.js";
import {
  ROLE,
  all3,
  allTargets,
  any3,
  armiesOf,
  armyValue,
  exposedTargets,
  hasArmyOf,
  isShadowRegion,
  isStronghold,
  musterPlaces,
  not3,
  siegeOf,
  targetDie,
  targetStance,
  threats,
} from "./sense.js";

// The boxes that end the walk to a muster, and what each one puts on the board.
const MUSTER_BOXES = {
  pEliteReg1: "eliteRegular",
  pEliteReg2: "eliteRegular",
  pEliteReg3: "eliteRegular",
  pEliteNaz: "eliteNazgul",
  pNazNaz: "nazgulNazgul",
  pRegNaz: "regularNazgul",
};
const KIND_ONE = { regular: "1 Regular", elite: "1 Élite", nazgul: "1 Nazgûl" };
const NAME = (id) => REGIONS[id].name;
const UNSURE = (why) => ({ unsure: why });
// "a", "a y b", "a, b y c"
export const listOf = (items) =>
  items.length < 2
    ? items.join("")
    : items.slice(0, -1).join(", ") + " y " + items.at(-1);

// Keep the places nearest to any of the anchors (regions); with no anchor the line is skipped.
export function keepNearest(places, anchors) {
  if (!anchors.length) return places;
  const reach = (place) =>
    Math.min(...anchors.map((id) => distance(place.id, id)));
  const best = Math.min(...places.map(reach));
  return best === Infinity
    ? places
    : places.filter((place) => reach(place) === best);
}
// «Asentamiento más cercano a:» 1 a target of a nation At War, 2 of an active nation, 3 a mobile Shadow army, 4 a target
// of a passive nation.
function settlementList(state, map, places) {
  const targets = allTargets(state, map);
  if (targets.some((t) => !t.sure))
    return UNSURE("un objetivo depende de algo que el mapa no sabe");
  const byStance = (stance) =>
    targets.filter((t) => targetStance(state, t) === stance).map((t) => t.id);
  const mobiles = [];
  for (const entry of armiesOf(map, SIDE.SHADOW)) {
    const m = mobile(state, map, entry);
    if (m === null) {
      const tie = targetDie(state, map, entry);
      return tie
        ? { tie }
        : UNSURE("no sabe si un Ejército de la Sombra es móvil");
    }
    if (m) mobiles.push(entry.region);
  }
  const lines = [
    ["un objetivo de su plan", plannedPlaces(state, map)],
    ["un objetivo de una Nación En Guerra", byStance(FP_STANCE.WAR)],
    ["un objetivo de una Nación activa", byStance(FP_STANCE.ACTIVE)],
    ["un Ejército móvil", mobiles],
    ["un objetivo de una Nación pasiva", byStance(FP_STANCE.PASSIVE)],
  ];
  let kept = places;
  const why = [];
  for (const [line, anchors] of lines) {
    if (kept.length === 1) break;
    const next = keepNearest(kept, anchors);
    if (anchors.length && next.length < kept.length)
      why.push("más cerca de " + line);
    kept = next;
  }
  return { places: kept, why };
}
// Prioridad de Ejército: 1 holds a siege, 2 mobile, 3 would become mobile, 4 has Saruman, 5 the highest value.
function armyList(state, map, places, grown) {
  const why = [];
  const list = filterList(
    places,
    [
      [
        "su Ejército mantiene un asedio",
        (p) => armyAt(map, keepOf(p.id))?.side === SIDE.FP,
      ],
      ["su Ejército es móvil", (p) => mobile(state, map, entryAt(map, p.id))],
      [
        "su Ejército pasaría a ser móvil",
        (p) => {
          const more = grown(p);
          return mobile(state, more, entryAt(more, p.id));
        },
      ],
      ["su Ejército tiene a Saruman", (p) => map.chars.saruman === p.id],
      [
        "su Ejército tiene más valor",
        (p) =>
          armyValue(state, map, p.id, {
            role: ROLE.DEFEND,
            stronghold: isStronghold(p.id),
          }),
        "most",
      ],
    ],
    why,
    (p) => targetDie(state, map, entryAt(map, p.id)),
  );
  return list.kept ? { places: list.kept, why } : list;
}
const hasInReserve = (map, nation, kind) =>
  (map.reserve[nation]?.[kind] ?? 0) > 0;
// The board with one more unit in a Settlement: an Elite, or a Regular when none is left.
function withOneMore(map, place) {
  const copy = copyMap(map);
  const pile = ((copy.armies[place.id] ??= {})[place.nation] ??= {});
  const kind = hasInReserve(map, place.nation, "elite") ? "elite" : "regular";
  pile[kind] = (pile[kind] ?? 0) + 1;
  return copy;
}
// What is mustered, for the lists: the places that take it now ({id, nation, room, nazgul}), and the board with it in one
// of them. With a die it is a Regular or an Elite in a Settlement; a card says otherwise (engine/card-plan.js).
export const dieMuster = (state, map) => ({
  places: musterPlaces(state, map).filter(
    (place) =>
      place.room > 0 &&
      ["elite", "regular"].some((kind) =>
        hasInReserve(map, place.nation, kind),
      ),
  ),
  grown: (place) => withOneMore(map, place),
});
// "It can make an exposed target" (MU.exposedC): the places where a new unit leaves a place of the player's exposed that
// is not so now: [{place, target, distance, value}]. Where there is an army already, one unit more changes nothing.
export function exposingMusters(state, map, { places, grown }) {
  const now = new Map(
    exposedTargets(state, map).map((e) => [e.target.id, e.exposed]),
  );
  return places
    .filter((place) => !armyAt(map, place.id)?.units)
    .flatMap((place) =>
      exposedTargets(state, grown(place))
        .map(({ target, exposed }) => ({
          place: place.id,
          target: target.id,
          distance: distance(place.id, target.id),
          value: all3([exposed, not3(now.get(target.id) ?? false)]),
        }))
        .filter((option) => option.value !== false),
    );
}
// The ones nearest to the place that a new unit there would leave exposed.
function exposingList(state, map, muster) {
  const found = exposingMusters(state, map, muster);
  const sure = found.filter((option) => option.value);
  const best = Math.min(...sure.map((option) => option.distance));
  if (found.some((o) => o.value === null && o.distance <= best))
    return UNSURE("no sabe qué plaza tuya quedaría expuesta");
  const nearest = sure.filter((option) => option.distance === best);
  if (!nearest.length)
    return UNSURE("no encuentra dónde reclutar para dejar expuesta una plaza");
  const ids = new Set(nearest.map((option) => option.place));
  return {
    places: muster.places.filter((place) => ids.has(place.id)),
    why: [
      "deja expuesta " +
        [...new Set(nearest.map((option) => NAME(option.target)))].join(" o "),
    ],
  };
}
// "The Fellowship is next to a Shadow Settlement, its Progress leaves it outside Mordor, and no Shadow army is in its
// region or next to it" (MU.fsAdj): {value, settlement}, or with value false `but`, the part that fails.
const SETTLEMENTS = new Set(["town", "city", "stronghold"]);
export function fellowshipAtHand(state, map) {
  const at = map.fellowship;
  if (!at) return { value: null };
  const near = neighboursOf(at);
  const settlement = near.find(
    (id) =>
      SETTLEMENTS.has(REGIONS[id].site) &&
      isShadowRegion(id) &&
      controller(map, id) === SIDE.SHADOW,
  );
  if (!settlement) return { value: false, but: "settlement" };
  if ([at, ...near].some((id) => hasArmyOf(map, id, SIDE.SHADOW)))
    return { value: false, but: "army" };
  const value = outsideMordor(state, map);
  return value === false ? { value, but: "mordor" } : { value, settlement };
}
// The primary by the list of a box: {places, why} with the places it leaves, or {tie} or {unsure}. The two boxes left
// over are the ones after «Asentamiento más cercano a:».
export function primaryList(state, map, box, muster) {
  const { places, grown } = muster;
  if (box === "pEliteReg2") return exposingList(state, map, muster);
  if (box === "pEliteReg3") {
    const withArmy = places.filter(
      (p) =>
        armyAt(map, p.id)?.side === SIDE.SHADOW && armyAt(map, p.id).units > 0,
    );
    return withArmy.length
      ? armyList(state, map, withArmy, grown)
      : UNSURE("no hay Ejército donde pueda reclutar");
  }
  if (box === "pRegNaz")
    return map.fellowship
      ? {
          places: keepNearest(places, [map.fellowship]),
          why: ["lo más cerca de la Comunidad"],
        }
      : UNSURE("no sabe dónde está la Comunidad");
  return settlementList(state, map, places);
}
// Rule 33: with Saruman in play and the primary in Isengard, the Voice of Saruman musters, by his card: two Regulars of
// Orthanc become Elites while it is under threat, or else, with three Regulars left, one goes to each Settlement of
// Isengard. The manual does not print the card, so the plan is only given when nothing on the board gets in its way, and
// the screen asks the player to check it with the card (docs/mapa.md). When neither can be done, null: as usual.
const VOICE = {
  UPGRADED: 2,
  SETTLEMENTS: ["orthanc", "northDunland", "southDunland"],
};
function voiceOfSaruman(state, map, places, primaries) {
  const inIsengard =
    primaries.length > 0 && primaries.every((p) => p.nation === "isengard");
  if (!map.chars.saruman || !inIsengard) return null;
  const danger = any3(
    threats(state, map)
      .filter((e) => e.stronghold === "orthanc")
      .map((e) => e.threat),
  );
  if (danger === null)
    return UNSURE(
      "con Saruman en juego hace falta saber si Orthanc está bajo amenaza (regla 33)",
    );
  const left = map.reserve.isengard ?? {};
  if (danger) {
    const inOrthanc = armyAt(map, "orthanc")?.nations.isengard?.regular ?? 0;
    const upgraded = Math.min(inOrthanc, left.elite ?? 0);
    if (!upgraded) return null;
    return upgraded < VOICE.UPGRADED
      ? UNSURE(
          "Orthanc está bajo amenaza y Saruman está en juego: mejora unidades con La Voz de Saruman, como dice su carta (regla 33)",
        )
      : {
          voice: true,
          upgrade: {
            place: "orthanc",
            nation: "isengard",
            count: VOICE.UPGRADED,
          },
          why: ["regla 33: Orthanc está bajo amenaza y Saruman está en juego"],
        };
  }
  if ((left.regular ?? 0) < VOICE.SETTLEMENTS.length) return null;
  const open = VOICE.SETTLEMENTS.map((id) => places.find((p) => p.id === id));
  return open.every((place) => place && fits(map, place, "regular"))
    ? {
        voice: true,
        figures: open.map((place) => figure("regular", place)),
        why: ["regla 33: la primaria está en Isengard y Saruman está en juego"],
      }
    : UNSURE(
        "la primaria está en Isengard y Saruman está en juego: recluta con La Voz de Saruman, como dice su carta (regla 33)",
      );
}
const fits = (map, place, kind) =>
  kind === "nazgul"
    ? place.nazgul && hasInReserve(map, "sauron", "nazgul")
    : place.room > 0 && hasInReserve(map, place.nation, kind);
// The secondary: the next nearest place to the primary, another Settlement, that takes the figure.
function secondary(state, map, places, primary, kind) {
  const others = places.filter(
    (p) => p.id !== primary.id && fits(map, p, kind),
  );
  if (!others.length) return null;
  const near = keepNearest(others, [primary.id]);
  return settle(
    state,
    "secundaria",
    near.map((p) => p.id),
  );
}
// The places a box's list chooses from: the ones that take the figure it puts there first, when it names one that not every
// place takes.
function dieCandidates(map, box, places, takeUnit) {
  const fitting = (kind) => places.filter((p) => fits(map, p, kind));
  if (box === "pRegNaz") return fitting("regular");
  if (box !== "pNazNaz") return takeUnit;
  const nazgul = fitting("nazgul");
  return nazgul.length ? nazgul : fitting("elite");
}
const figure = (kind, place) => ({
  kind,
  nation: kind === "nazgul" ? "sauron" : place.nation,
  to: place.id,
});

// The plan for the muster that ends in `box` (a key of MUSTER_BOXES): {figures, why} with the figures to put on the
// board ({kind, nation, to}), or {upgrade} with the Regulars that become Elites (the Voice of Saruman), or {tie: {role,
// among}} for a die to settle, or {unsure} when the map cannot say.
export function musterPlan(state, map, box) {
  if (!MUSTER_BOXES[box]) return UNSURE("paso desconocido");
  if (!state.settings.tracker)
    return UNSURE("sin el Seguimiento no sabe qué Naciones están En Guerra");
  const places = musterPlaces(state, map);
  if (!places.length)
    return UNSURE("según el mapa no puede reclutar en ningún sitio");
  const muster = dieMuster(state, map);
  const byId = Object.fromEntries(places.map((p) => [p.id, p]));
  const candidates = dieCandidates(map, box, places, muster.places);
  let list;
  if (box === "pEliteReg1") {
    const danger = threats(state, map).filter((e) =>
      muster.places.some((p) => p.id === e.stronghold),
    );
    if (danger.some((e) => e.threat === null))
      return UNSURE("no sabe si un Baluarte está bajo amenaza");
    list = {
      places: [...new Set(danger.map((e) => e.stronghold))].map(
        (id) => byId[id],
      ),
      why: ["el Baluarte bajo amenaza"],
    };
    if (!list.places.length)
      return UNSURE("no encuentra el Baluarte bajo amenaza");
  } else
    list = primaryList(state, map, box, {
      ...muster,
      places: candidates,
    });
  // the Voice of Saruman only asks for the nation of the primary, so a tie or a doubt within Isengard is no matter
  const voice = voiceOfSaruman(state, map, places, list.places ?? candidates);
  if (voice) return voice;
  if (!list.places) return list;
  if (!list.places.length) return UNSURE("no queda ningún sitio que valga");
  const first = settle(
    state,
    "primaria",
    list.places.map((p) => p.id),
  );
  if (first.tie) return { tie: first.tie, why: list.why };
  const primary = byId[first.id];
  const why = [...list.why, ...(first.rolled ? ["lo eligió el dado"] : [])];
  const done = (figures) => ({ figures, why });
  const withSecondary = (firstFigure, kind) => {
    const second = secondary(state, map, places, primary, kind);
    if (!second) return done([firstFigure]);
    if (second.tie) return { tie: second.tie, why };
    return done([firstFigure, figure(kind, byId[second.id])]);
  };
  switch (MUSTER_BOXES[box]) {
    case "eliteRegular":
      if (fits(map, primary, "elite")) return done([figure("elite", primary)]);
      if (fits(map, primary, "regular"))
        return withSecondary(figure("regular", primary), "regular");
      return UNSURE("no quedan Élites ni Regulares de esa Nación");
    case "eliteNazgul":
      if (fits(map, primary, "elite")) return done([figure("elite", primary)]);
      if (fits(map, primary, "regular"))
        return withSecondary(figure("regular", primary), "nazgul");
      return UNSURE("no quedan Élites ni Regulares de esa Nación");
    case "nazgulNazgul":
      if (fits(map, primary, "nazgul")) {
        const left = (map.reserve.sauron?.nazgul ?? 0) - 1;
        const second =
          left > 0 ? secondary(state, map, places, primary, "nazgul") : null;
        if (second?.tie) return { tie: second.tie, why };
        if (second)
          return done([
            figure("nazgul", primary),
            figure("nazgul", byId[second.id]),
          ]);
        return withSecondary(figure("nazgul", primary), "regular");
      }
      if (fits(map, primary, "elite")) return done([figure("elite", primary)]);
      return UNSURE("no quedan Nazgûl ni Élites");
    case "regularNazgul":
      return withSecondary(
        figure("regular", primary),
        hasInReserve(map, "sauron", "nazgul") &&
          places.some((p) => p.id !== primary.id && p.nazgul)
          ? "nazgul"
          : "regular",
      );
  }
}
// "cambia 2 Regulares por 2 Élites en Orthanc"
// Where the Mouth of Sauron enters play: a region with a Stronghold of Sauron that has not been conquered. The Muster page
// has a start of its own for it (MU.startMoS): where there is a Shadow army, «Prioridad de Ejército»; else, the list of
// the Settlements. Nor into a siege, where he could not move. {to, why}, {tie} or {unsure}.
export function mouthEntryPlan(state, map) {
  if (!state.settings.tracker)
    return UNSURE("sin el Seguimiento no sabe qué Naciones están En Guerra");
  const places = Object.keys(REGIONS)
    .filter(
      (id) =>
        REGIONS[id].nation === "sauron" &&
        isStronghold(id) &&
        controller(map, id) === SIDE.SHADOW &&
        siegeOf(map, id)?.besieger !== SIDE.FP,
    )
    .map((id) => ({ id }));
  if (!places.length)
    return UNSURE("no queda ningún Baluarte de Sauron libre de asedio");
  const withArmy = places.filter(({ id }) => armyAt(map, id)?.units);
  const grown = ({ id }) => {
    const copy = copyMap(map);
    copy.chars.mouth = id;
    return copy;
  };
  const list = withArmy.length
    ? armyList(state, map, withArmy, grown)
    : settlementList(state, map, places);
  if (!list.places) return list;
  const pick = settle(
    state,
    "bocaEntra",
    list.places.map(({ id }) => id),
  );
  return pick.tie ? { tie: pick.tie } : { to: pick.id, why: list.why };
}

export const upgradeWords = ({ place, count }) =>
  "cambia " +
  (count === 1
    ? "1 Regular por 1 Élite"
    : count + " Regulares por " + count + " Élites") +
  " en " +
  NAME(place);
// The plan in words: "recluta 1 Élite en Barad-dûr".
export const planWords = ({ figures, upgrade, voice }) =>
  (voice ? "usa La Voz de Saruman: " : "") +
  (upgrade
    ? upgradeWords(upgrade)
    : "recluta " +
      listOf(figures.map((f) => KIND_ONE[f.kind] + " en " + NAME(f.to))));
// The box a muster walk is heading to from a list: Prioridad de Ejército leads to pEliteReg3; «Asentamiento más
// cercano a…» to pNazNaz with fewer than six Nazgûl in play, else pEliteNaz (the Witch-king is not one: rule 26).
export const SIX_NAZGUL = 6;
export function nextMusterBox(map, node) {
  if (node === "armyPri") return "pEliteReg3";
  if (node === "settlePri")
    return nazgulInPlay(map) < SIX_NAZGUL ? "pNazNaz" : "pEliteNaz";
  return MUSTER_BOXES[node] ? node : null;
}
// The box the walk passed on its way to this muster: the last of MUSTER_BOXES on the Muster page in the trail.
export function musterBoxOf(walk) {
  if (!walk) return null;
  if (walk.page === "MU" && MUSTER_BOXES[walk.node]) return walk.node;
  for (let i = walk.trail.length - 1; i >= 0; i--) {
    const entry = walk.trail[i];
    if (entry.page === "MU" && MUSTER_BOXES[entry.node]) return entry.node;
  }
  return null;
}
