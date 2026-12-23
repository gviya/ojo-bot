// What the app can read off its copy of the board (engine/map.js) for the bot's glossary words (ref/glossary.js): value,
// garrison, threat, target, aggressive and exposed (mobile is in engine/mobile.js). Every reading is true, false or
// null; null means the map alone cannot settle it (Saruman's Leadership, a nation's box on the Political Track that the
// app does not keep, a tie still to be rolled), and then the bot keeps asking the player. Values are ranges {lo, hi} for
// the same reason. Nothing here changes the board.
import { REGIONS } from "../ref/map.js";
import { trackKnown, trackSteps } from "./track.js";
import { PULL, plannedPlaces } from "./campaign.js";
import { FP_STANCE } from "./constants.js";
import {
  SIDE,
  STACKING_LIMIT,
  armyAt,
  charactersWith,
  controller,
  distance,
  distancesFrom,
  isKeep,
  keepOf,
  neighboursOf,
  regionOf,
  sideOf,
} from "./map.js";
import { settle } from "./choice.js";
import { once } from "./memo.js";

// Three-valued logic: true, false or null (unknown).
export const any3 = (values) =>
  values.includes(true) ? true : values.includes(null) ? null : false;
export const all3 = (values) =>
  values.includes(false) ? false : values.includes(null) ? null : true;
export const not3 = (value) => (value === null ? null : !value);
// One answer when every possibility gives the same one, else unknown.
export const same3 = (values) =>
  values.length && values.every((value) => value === values[0])
    ? values[0]
    : null;

// A nation's place on the Political Track, from the tracker. null when the app does not keep the board.
export function atWar(state, nation) {
  if (!state.settings.tracker) return null;
  const stance = state.board.nations[nation];
  return sideOf(nation) === SIDE.SHADOW
    ? stance === 0
    : stance === FP_STANCE.WAR;
}
// "A Free Peoples nation At War, or active one box from At War" (glossary: amenaza). The box is the Map window's
// Political Track; while it is unsure, an active nation is unknown.
function nearWar(state, nation) {
  if (!state.settings.tracker) return null;
  const stance = state.board.nations[nation];
  if (stance === FP_STANCE.WAR) return true;
  if (stance !== FP_STANCE.ACTIVE) return false;
  return trackKnown(state) ? trackSteps(state, nation) === 1 : null;
}

// What each Character's card says: the Leadership and the Combat Strength it adds to its army, and a Companion's Level.
// The rulebook only shows Gandalf the Grey's card (page 25); the others come from a reference sheet of the game
// (docs/mapa.md, «Fuentes que no son el manual»), where Saruman's Leadership could not be confirmed: his is left open until
// the player reads it off the card (map.sarumanLead).
const CHAR_FIGURES = {
  gandalf: { lead: [1, 1], strength: 1, level: 3 },
  strider: { lead: [1, 1], strength: 1, level: 3 },
  legolas: { lead: [1, 1], strength: 1, level: 2 },
  gimli: { lead: [1, 1], strength: 1, level: 2 },
  boromir: { lead: [1, 1], strength: 1, level: 2 },
  merry: { lead: [1, 1], strength: 0, level: 1 },
  pippin: { lead: [1, 1], strength: 0, level: 1 },
  gandalfWhite: { lead: [1, 1], strength: 0, level: 3 },
  aragorn: { lead: [2, 2], strength: 1, level: 3 },
  witchKing: { lead: [2, 2], strength: 0 },
  mouth: { lead: [2, 2], strength: 0 },
  saruman: { lead: [1, 2], strength: 0 },
};
export const SARUMAN_LEADERSHIP = CHAR_FIGURES.saruman.lead;
export const companionLevel = (key) => CHAR_FIGURES[key].level;
// The least and the most Leadership a Character may give.
const leadOfCharacter = (map, key) =>
  key === "saruman" && map.sarumanLead
    ? [map.sarumanLead, map.sarumanLead]
    : CHAR_FIGURES[key].lead;
// With Saruman in play, every Isengard Elite is a Leader as well as a unit (his card).
const eliteLeads = (map, nation) =>
  nation === "isengard" && !!map.chars.saruman;
const leadersOf = (map, nation, counts) =>
  (counts.leader ?? 0) +
  (counts.nazgul ?? 0) +
  (eliteLeads(map, nation) ? (counts.elite ?? 0) : 0);
// The Leadership of the Nazgûl in an army: one each, and the Witch-king's, who is one of them in the game's own rules
// (the card of Gandalf the White: «incluyendo el del Rey Brujo»).
export const nazgulLeadership = (map, place) =>
  (armyAt(map, place)?.totals.nazgul ?? 0) +
  (charactersWith(map, place).includes("witchKing")
    ? CHAR_FIGURES.witchKing.lead[0]
    : 0);
const unitsOf = (counts) => (counts?.regular ?? 0) + (counts?.elite ?? 0);
// The nations with units in an army: a Nazgûl alone does not make it a Sauron army.
export const unitNations = (army) =>
  Object.keys(army.nations).filter((nation) => unitsOf(army.nations[nation]));

const UNIT_HITS = { regular: 1, elite: 2 }; // hits a unit can take (rulebook page 30)
const BESIEGED_UNITS = 5; // only the five strongest units count in a Stronghold (glossary: valor)
const DEFENCE_PLUS = ["city", "fortification"];
// How an army's value is counted (glossary: valor): attacking or on a sortie only the units of nations At War count;
// defending, the region's bonus is added; PLAIN is every unit with no bonus.
export const ROLE = {
  ATTACK: "attack",
  DEFEND: "defend",
  SORTIE: "sortie",
  PLAIN: "plain",
};

// The value of the army at `place` as {lo, hi}, or null when it cannot attack (no unit of a nation At War).
// `stronghold` applies the ×1.5 of a Stronghold to a defender; `noSaruman` leaves Saruman out (mobile); `fights` says
// which nations' units count, instead of the role's own rule (three-valued).
export function armyValue(state, map, place, options) {
  const army = armyAt(map, place);
  if (!army) return { lo: 0, hi: 0 };
  return figuresValue(
    state,
    map,
    {
      nations: army.nations,
      chars: charactersWith(map, place),
      region: regionOf(place),
    },
    options,
  );
}
// The same for a group of figures: {nations: {nation: counts}, chars, region}.
export function figuresValue(
  state,
  map,
  { nations, chars, region },
  { role, stronghold = false, noSaruman = false, fights = null },
) {
  const attacking = role === ROLE.ATTACK || role === ROLE.SORTIE;
  const counts = fights ?? (attacking ? (n) => atWar(state, n) : () => true);
  let regular = 0;
  let elite = 0;
  let leaders = 0;
  for (const [nation, figures] of Object.entries(nations)) {
    const units = unitsOf(figures);
    const fighting = units ? counts(nation) : true;
    if (fighting === null) return { lo: 0, hi: Infinity };
    if (!fighting) {
      leaders += (figures.leader ?? 0) + (figures.nazgul ?? 0);
      continue;
    }
    leaders += leadersOf(map, nation, figures);
    regular += figures.regular ?? 0;
    elite += figures.elite ?? 0;
  }
  const units = regular + elite;
  if (attacking && !units) return null;
  let hits = regular * UNIT_HITS.regular + elite * UNIT_HITS.elite;
  if (stronghold && role === ROLE.DEFEND) {
    const strong = Math.min(elite, BESIEGED_UNITS);
    hits =
      strong * UNIT_HITS.elite +
      Math.min(regular, BESIEGED_UNITS - strong) * UNIT_HITS.regular;
  }
  const range = (pick) => {
    let strength = units;
    let lead = leaders;
    for (const key of chars) {
      if (noSaruman && key === "saruman") continue;
      strength += CHAR_FIGURES[key].strength;
      lead += leadOfCharacter(map, key)[pick];
    }
    let value = hits + Math.min(5, strength) + Math.min(5, lead, units);
    if (role === ROLE.DEFEND && DEFENCE_PLUS.includes(REGIONS[region].site))
      value += 1;
    if (stronghold && role === ROLE.DEFEND) value = Math.floor(value * 1.5);
    if (role === ROLE.SORTIE) value = Math.floor(value * 0.5);
    return value;
  };
  return { lo: range(0), hi: range(1) };
}
// a > b, a >= b on ranges.
const greater = (a, b) => (a.lo > b.hi ? true : a.hi <= b.lo ? false : null);
const atLeast = (a, b) => (a.lo >= b.hi ? true : a.hi < b.lo ? false : null);

// Armies (units, not Leaders or Nazgûl alone) of a side: [{place, region, inside, army}].
export const armiesOf = (map, side) =>
  once(map, "armies", side, () => listArmies(map, side));
function listArmies(map, side) {
  const out = [];
  for (const id of Object.keys(map.armies)) {
    const army = armyAt(map, id);
    if (army?.side === side && army.units)
      out.push({ place: id, region: id, inside: false, army });
  }
  for (const id of Object.keys(map.keeps)) {
    const army = armyAt(map, keepOf(id));
    if (army?.side === side && army.units)
      out.push({ place: keepOf(id), region: id, inside: true, army });
  }
  return out;
}
export const hasArmyOf = (map, region, side) =>
  [region, keepOf(region)].some((place) => {
    const army = armyAt(map, place);
    return army?.side === side && army.units > 0;
  });
export const isStronghold = (id) => REGIONS[id].site === "stronghold";
// A garrison: an army inside a Stronghold, or in a Stronghold region; a besieger is not one (glossary: guarnición).
function isGarrison(map, entry) {
  if (entry.inside) return true;
  if (!isStronghold(entry.region)) return false;
  const inside = armyAt(map, keepOf(entry.region));
  return !(inside && inside.side !== entry.army.side);
}
// The place of the garrison of a Stronghold, or null when it is empty.
export function garrisonPlace(map, id) {
  if (armyAt(map, keepOf(id))?.units) return keepOf(id);
  return armyAt(map, id)?.units ? id : null;
}
const garrisonValue = (state, map, id) => {
  const place = garrisonPlace(map, id);
  return place
    ? armyValue(state, map, place, { role: ROLE.DEFEND, stronghold: true })
    : { lo: 0, hi: 0 };
};

const SHADOW_NATIONS_SET = new Set(["sauron", "isengard", "se"]);
export const isShadowRegion = (id) =>
  SHADOW_NATIONS_SET.has(REGIONS[id].nation);
// The Strongholds of its own nations that the Shadow still holds.
export const shadowStrongholds = (map) =>
  Object.keys(REGIONS).filter(
    (id) =>
      isStronghold(id) &&
      isShadowRegion(id) &&
      controller(map, id) === SIDE.SHADOW,
  );

// The Free Peoples armies near enough to threaten a Shadow Stronghold (glossary: amenaza), with what each is worth:
// [{army, reach, qualifies, ready, all}]. An army besieging the Stronghold is adjacent to its garrison (rule 5). Its
// value is taken as an attacker's, with no defence bonus. The entry counts armies of a nation one box from At War, so the
// units of such a nation count too; whether those of any other nation in the same army do is not said: with and without
// them, and when the two disagree it is unknown.
const THREAT_REACH = 2;
function rivalsOf(state, map, id) {
  const near = (nation) => nearWar(state, nation);
  const out = [];
  for (const army of armiesOf(map, SIDE.FP)) {
    if (isGarrison(map, army)) continue;
    const reach = distancesFrom(army.region);
    const d = army.region === id ? 1 : reach[id];
    if (d === undefined || d > THREAT_REACH) continue;
    const qualifies = any3(unitNations(army.army).map(near));
    if (qualifies === false) continue;
    out.push({
      army,
      reach,
      qualifies,
      ready: armyValue(state, map, army.place, {
        role: ROLE.PLAIN,
        fights: near,
      }),
      all: armyValue(state, map, army.place, { role: ROLE.PLAIN }),
    });
  }
  return out;
}
const beats = (rival, garrison) =>
  all3([
    rival.qualifies,
    same3([greater(rival.ready, garrison), greater(rival.all, garrison)]),
  ]);
// Orthanc's own threat without the Warriors expansion: Saruman in its garrison with fewer than 4 hits of Shadow units,
// Gandalf the White in play and a Companion in Fangorn (glossary: amenaza). With the expansion the Ents decide: unknown.
const COMPANIONS = [
  "gandalf",
  "strider",
  "legolas",
  "gimli",
  "boromir",
  "merry",
  "pippin",
  "aragorn",
];
const ORTHANC_HITS = 4;
function sarumanAtRisk(state, map) {
  if (map.chars.saruman !== "orthanc") return false;
  if (state.settings.wome) return null;
  return (
    !!map.chars.gandalfWhite &&
    COMPANIONS.some((key) => map.chars[key] === "fangorn")
  );
}
const hitsOf = (nations) =>
  Object.values(nations).reduce(
    (sum, c) =>
      sum +
      (c.regular ?? 0) * UNIT_HITS.regular +
      (c.elite ?? 0) * UNIT_HITS.elite,
    0,
  );
// The Free Peoples armies that make a Shadow Stronghold "under threat": [{stronghold, army, threat, gap}], with threat
// true or null, and gap what the army is worth over the garrison (rule 10).
export const threats = (state, map) =>
  once(map, "threats", null, () => listThreats(state, map));
function listThreats(state, map) {
  const out = [];
  for (const id of shadowStrongholds(map)) {
    const garrison = garrisonValue(state, map, id);
    for (const rival of rivalsOf(state, map, id)) {
      const threat = beats(rival, garrison);
      if (threat !== false)
        out.push({
          stronghold: id,
          army: rival.army,
          threat,
          value: rival.ready,
          gap: {
            lo: rival.ready.lo - garrison.hi,
            hi: rival.ready.hi - garrison.lo,
          },
        });
    }
  }
  const place = garrisonPlace(map, "orthanc");
  const risk = sarumanAtRisk(state, map);
  if (
    risk !== false &&
    hitsOf(place ? armyAt(map, place).nations : {}) < ORTHANC_HITS
  )
    out.push({
      stronghold: "orthanc",
      army: null,
      threat: risk,
      value: { lo: 0, hi: 0 },
      gap: { lo: 0, hi: Infinity },
    });
  return out;
}
// Would leaving only `left` ({nations, chars}) in the garrison of a Shadow Stronghold create a threat (rule 4)? The
// enemy armies that a move to `to` gets nearer to do not count, and one already under threat is not made so. Returns
// the check for one region and move, so that many ways to split an army can be tried.
export function garrisonCheck(state, map, id, to) {
  if (!shadowStrongholds(map).includes(id)) return () => false;
  const rivals = rivalsOf(state, map, id);
  const risk = id === "orthanc" ? sarumanAtRisk(state, map) : false;
  const threatened = (list, value, nations) =>
    any3([
      ...list.map((rival) => beats(rival, value)),
      hitsOf(nations) < ORTHANC_HITS ? risk : false,
    ]);
  const place = garrisonPlace(map, id);
  const before = threatened(
    rivals,
    garrisonValue(state, map, id),
    place ? armyAt(map, place).nations : {},
  );
  const farther = rivals.filter(({ reach }) => !(reach[to] < reach[id]));
  return ({ nations, chars }) =>
    all3([
      not3(before),
      threatened(
        farther,
        hitsOf(nations)
          ? figuresValue(
              state,
              map,
              { nations, chars, region: id },
              { role: ROLE.DEFEND, stronghold: true },
            )
          : { lo: 0, hi: 0 },
        nations,
      ),
    ]);
}
// Is a Shadow Stronghold under threat on the board `after` that was not on `before` (three-valued)? When a figure moves
// ({from, to}), the enemy armies it gets nearer to do not count (rule 4).
export function newThreat(state, before, after, move = null) {
  const was = (id) =>
    any3(
      threats(state, before)
        .filter((e) => e.stronghold === id)
        .map((e) => e.threat),
    );
  const nearer = ({ army }) =>
    !!move &&
    !!army &&
    distance(move.to, army.region) < distance(move.from, army.region);
  return any3(
    threats(state, after)
      .filter((e) => !nearer(e))
      .map((e) => all3([not3(was(e.stronghold)), e.threat])),
  );
}
export const underThreat = (state, map) =>
  any3(threats(state, map).map((entry) => entry.threat));

// An army in the region of a Stronghold with the enemy inside: it besieges it, and defends in the open.
export const besieging = (map, place) =>
  !isKeep(place) && !!siegeOf(map, regionOf(place));
// Aggressive (glossary: agresivo): the attacker's value at least the defender's, or 10 units with the Witch-king or 5
// Leadership. `defender` is a place (an empty one is worth 0). `attacker` is a place, or some of its figures
// ({nations, chars, region}) when the army would be split. `sortie`: out of a besieged Stronghold; `open`: the defender
// fights in the field, without the bonus of its Stronghold.
export function aggressive(
  state,
  map,
  attacker,
  defender,
  { sortie = false, noSaruman = false, open = false } = {},
) {
  const figures =
    typeof attacker === "string"
      ? {
          nations: armyAt(map, attacker)?.nations ?? {},
          chars: charactersWith(map, attacker),
          region: regionOf(attacker),
        }
      : attacker;
  const attack = figuresValue(state, map, figures, {
    role: sortie ? ROLE.SORTIE : ROLE.ATTACK,
    noSaruman,
  });
  if (attack === null) return false;
  const defend = armyAt(map, defender)?.units
    ? armyValue(state, map, defender, {
        role: ROLE.DEFEND,
        stronghold:
          !open &&
          isStronghold(regionOf(defender)) &&
          !besieging(map, defender),
      })
    : { lo: 0, hi: 0 };
  return any3([atLeast(attack, defend), mighty(map, figures)]);
}
// "It has 10 units and the Witch-king or 5 Leadership".
const MIGHTY_LEADERSHIP = 5;
function mighty(map, { nations, chars }) {
  const units = Object.values(nations).reduce(
    (sum, counts) => sum + unitsOf(counts),
    0,
  );
  if (units !== STACKING_LIMIT) return false;
  if (chars.includes("witchKing")) return true;
  const lead = leadershipOf(map, { nations, chars });
  if (lead.lo >= MIGHTY_LEADERSHIP) return true;
  return lead.hi < MIGHTY_LEADERSHIP ? false : null;
}
// The same for a Shadow army under attack, which rule 13 may ask about. The glossary gives the bonus of defending to the
// enemy and does not say whether this army counts its own: the map answers when both ways of counting agree.
export function holdsFirm(state, map, place, attacker) {
  const attack = armyValue(state, map, attacker, {
    role: isKeep(attacker) ? ROLE.SORTIE : ROLE.ATTACK,
  });
  if (!attack) return null;
  const value = (role) =>
    atLeast(
      armyValue(state, map, place, {
        role,
        stronghold: isStronghold(regionOf(place)),
      }),
      attack,
    );
  return any3([
    same3([value(ROLE.PLAIN), value(ROLE.DEFEND)]),
    mighty(map, {
      nations: armyAt(map, place)?.nations ?? {},
      chars: charactersWith(map, place),
    }),
  ]);
}
function leadershipOf(map, { nations, chars }) {
  let lo = 0;
  for (const [nation, counts] of Object.entries(nations))
    lo += leadersOf(map, nation, counts);
  let hi = lo;
  for (const key of chars) {
    const [least, most] = leadOfCharacter(map, key);
    lo += least;
    hi += most;
  }
  return { lo, hi };
}
const leadershipRange = (map, place) =>
  leadershipOf(map, {
    nations: armyAt(map, place)?.nations ?? {},
    chars: charactersWith(map, place),
  });
// What an army rolls in a battle (rulebook, «Fuerza de Combate y Liderazgo»): its dice, one per unit and up to five, and
// how many of the ones that miss its Leaders may roll again, out of all its Leadership: {dice, again: {lo, hi}, lead: {lo,
// hi}}. When it attacks, the units and the Leaders of a nation not At War stay behind.
const MOST_DICE = 5;
export function combatDice(state, map, place, attacks) {
  const nations = Object.fromEntries(
    Object.entries(armyAt(map, place).nations).map(([nation, counts]) => [
      nation,
      attacks && atWar(state, nation) === false
        ? { nazgul: counts.nazgul ?? 0 }
        : counts,
    ]),
  );
  const chars = charactersWith(map, place);
  const units = Object.values(nations).reduce((sum, c) => sum + unitsOf(c), 0);
  const strength = chars.reduce(
    (sum, key) => sum + CHAR_FIGURES[key].strength,
    units,
  );
  const lead = leadershipOf(map, { nations, chars });
  return {
    dice: Math.min(MOST_DICE, strength),
    again: {
      lo: Math.min(MOST_DICE, lead.lo),
      hi: Math.min(MOST_DICE, lead.hi),
    },
    lead,
  };
}
// Leadership counts up to the units of the army and up to 5: can this one use more (three-valued)?
const MOST_LEADERSHIP = 5;
export function shortOfLeadership(map, place) {
  const useful = Math.min(armyAt(map, place)?.units ?? 0, MOST_LEADERSHIP);
  const lead = leadershipRange(map, place);
  return lead.hi < useful ? true : lead.lo >= useful ? false : null;
}
// Whether the army has a Leader or a Character of its own to go with it, which a Character die asks of the one army it
// moves or attacks with (rulebook, table of the Action dice). Saruman fights beside Orthanc but never moves.
export function isLed(map, place, moving) {
  const army = armyAt(map, place);
  return (
    Object.entries(army?.nations ?? {}).some(
      ([nation, counts]) => leadersOf(map, nation, counts) > 0,
    ) || charactersWith(map, place).some((key) => !moving || key !== "saruman")
  );
}

// The targets of one Shadow army (glossary: objetivo), nearest first: [{id, type, rank, distance, sure, nations}].
// `sure` is false when the entry itself is unknown (a threat the map cannot settle, a siege that may be aggressive);
// `nations` are the nation of the Settlement, or those of the army.
const TYPE = { CAPTURED: 1, THREAT: 2, STRONGHOLD: 3, CITY: 4, GARRISON: 5 };
const STANCE_RANK = { war: 0, active: 1, passive: 2 };
export function siegeOf(map, id) {
  const inside = armyAt(map, keepOf(id));
  const outside = armyAt(map, id);
  return inside?.units && outside?.units && inside.side !== outside.side
    ? { inside: keepOf(id), outside: id, besieger: outside.side }
    : null;
}
// Only an army that holds a siege sees other targets than the rest, so the list is worked out once for all of these.
function targetCandidates(state, map, from) {
  const besieger = from && siegeOf(map, regionOf(from)) ? from : null;
  return once(map, "candidates", besieger, () =>
    listCandidates(state, map, besieger),
  );
}
function listCandidates(state, map, from) {
  const out = [];
  const stance = (nation) => state.board.nations[nation];
  for (const id of Object.keys(REGIONS)) {
    const { nation, site } = REGIONS[id];
    if (!nation) continue;
    const held = controller(map, id);
    if (isShadowRegion(id)) {
      if (site === "stronghold" && held === SIDE.FP)
        out.push({
          id,
          type: TYPE.CAPTURED,
          rank: 0,
          sure: true,
          nations: [nation],
        });
      continue;
    }
    if (held !== SIDE.FP) continue;
    if (site === "stronghold") {
      const siege = siegeOf(map, id);
      let sure = true;
      if (siege && siege.besieger === SIDE.SHADOW && siege.outside !== from) {
        const aggr = aggressive(state, map, siege.outside, siege.inside);
        if (aggr === true) continue;
        if (aggr === null) sure = false;
      }
      out.push({
        id,
        type: TYPE.STRONGHOLD,
        rank: STANCE_RANK[stance(nation)] ?? 2,
        sure,
        nations: [nation],
      });
    }
    if (site === "city" && stance(nation) !== FP_STANCE.PASSIVE)
      out.push({
        id,
        type: TYPE.CITY,
        rank: STANCE_RANK[stance(nation)] ?? 1,
        sure: true,
        nations: [nation],
      });
  }
  // an army is one target however many Strongholds it threatens
  const rivals = new Map();
  for (const { army, threat } of threats(state, map)) {
    if (!army) continue;
    const known = rivals.get(army.place);
    if (known) known.sure ||= threat === true;
    else
      rivals.set(army.place, {
        id: army.region,
        type: TYPE.THREAT,
        rank: 0,
        sure: threat === true,
        nations: unitNations(army.army),
        army: army.place,
      });
  }
  return [...out, ...rivals.values()];
}
// How far the Free Peoples nation of a target is into the war: the first of At War, active and passive that one of its
// nations shows; null for a Shadow Stronghold they captured, or without the tracker.
export function targetStance(state, target) {
  if (!state.settings.tracker) return null;
  const stances = target.nations
    .filter((nation) => sideOf(nation) === SIDE.FP)
    .map((nation) => state.board.nations[nation]);
  return (
    [FP_STANCE.WAR, FP_STANCE.ACTIVE, FP_STANCE.PASSIVE].find((stance) =>
      stances.includes(stance),
    ) ?? null
  );
}
// Every target (types 1 to 4, threats included) with no army's siege exception: what the muster lists measure to.
export const allTargets = (state, map) => targetCandidates(state, map, null);
function targetsFor(state, map, from) {
  let candidates = [...targetCandidates(state, map, from)];
  if (!candidates.some((entry) => entry.sure)) {
    // only when no target of types 1 to 4 exists: the Free Peoples garrison of lowest value
    const garrisons = armiesOf(map, SIDE.FP)
      .filter((entry) => isGarrison(map, entry))
      .map((entry) => ({
        entry,
        value: armyValue(state, map, entry.place, {
          role: ROLE.DEFEND,
          stronghold: isStronghold(entry.region),
        }),
      }));
    const low = Math.min(...garrisons.map((g) => g.value.hi));
    const lowest = garrisons.filter((g) => g.value.lo <= low);
    for (const { entry } of lowest)
      candidates.push({
        id: entry.region,
        type: TYPE.GARRISON,
        rank: 0,
        sure: lowest.length === 1,
        nations: unitNations(entry.army),
        army: entry.place,
      });
    if (candidates.some((entry) => !entry.sure && entry.type !== TYPE.GARRISON))
      candidates = candidates.map((entry) => ({ ...entry, sure: false }));
  }
  const distance = distancesFrom(regionOf(from));
  const plan = plannedPlaces(state, map);
  // `near`: how near it counts, which is what orders the list; a target of the bot's plan counts as nearer than it is
  return candidates
    .map((entry) => {
      const steps = distance[entry.id] ?? Infinity;
      const near = steps - (plan.includes(entry.id) ? PULL : 0);
      return { ...entry, distance: steps, near };
    })
    .filter((entry) => entry.distance < Infinity)
    .sort((a, b) => a.near - b.near || a.type - b.type || a.rank - b.rank);
}
// The targets that may be the nearest one of the army at `from`: one when the map settles it. A tie goes to a die (rule
// 3): every tied one is kept until it is rolled (engine/choice.js). An unsure target keeps the next ones in play too.
export const nearestTargets = (state, map, from) =>
  once(map, "nearest", from, () => listNearest(state, map, from));
function listNearest(state, map, from) {
  const list = targetsOf(state, map, from);
  const out = [];
  for (const entry of list) {
    if (out.length) {
      const last = out[out.length - 1];
      const tied =
        last.near === entry.near &&
        last.type === entry.type &&
        last.rank === entry.rank;
      if (!tied && out.some((kept) => kept.sure)) break;
    }
    out.push(entry);
  }
  if (out.length > 1 && out.every((entry) => entry.sure)) {
    const among = out.map((entry) => entry.id);
    const { id } = settle(state, "objetivo", among);
    if (id) return out.filter((entry) => entry.id === id);
  }
  return out;
}
export const targetsOf = (state, map, from) =>
  once(map, "targets", from, () => targetsFor(state, map, from));
// The die that says which of the targets equally near is the nearest one of an army, or null when nothing is tied.
export function targetDie(state, map, entry) {
  const nearest = nearestTargets(state, map, entry.place);
  return nearest.length > 1 && nearest.every((target) => target.sure)
    ? { role: "objetivo", among: nearest.map((target) => target.id) }
    : null;
}
// What a test says of the nearest target of the army at `from`: the die is not needed when it says the same of every
// target that may be the one.
export function ofTarget(state, map, from, test) {
  const nearest = nearestTargets(state, map, from);
  if (!nearest.length) return false;
  return same3(nearest.map((target) => (target.sure ? test(target) : null)));
}
// Is the army at `from` next to any of its targets (three-valued)?
export const nextToTarget = (state, map, from) =>
  any3(
    targetsOf(state, map, from)
      .filter((target) => nextTo(map, from, target.id))
      .map((target) => (target.sure ? true : null)),
  );

// Adjacent, with sieges (rule 5): a besieger and the garrison are adjacent to each other, and only the besieger is to the
// regions around.
export function nextTo(map, fromPlace, targetRegion) {
  const region = regionOf(fromPlace);
  if (region === targetRegion) return !!siegeOf(map, region);
  return !isKeep(fromPlace) && neighboursOf(region).includes(targetRegion);
}

// May the units of a nation enter `region`? A nation not At War may not cross into another nation's region (rulebook,
// moving armies); a region of no nation is not another nation's.
export function nationMayEnter(state, nation, region) {
  const owner = REGIONS[region].nation;
  return !owner || owner === nation ? true : atWar(state, nation);
}
export const mayEnter = (state, army, region) =>
  all3(
    unitNations(army).map((nation) => nationMayEnter(state, nation, region)),
  );

// Exposed (glossary: expuesto): a target with no enemy army in it whose nearest Shadow army that may legally go there has
// a shortest route with no enemy army in it. Threats (type 2) are left out; a garrison is never empty.
export const exposedTargets = (state, map) =>
  once(map, "exposed", null, () => listExposed(state, map));
function listExposed(state, map) {
  const shadow = armiesOf(map, SIDE.SHADOW).filter((entry) => !entry.inside);
  const list = targetCandidates(state, map, null).filter(
    (t) => t.type !== TYPE.THREAT && !hasArmyOf(map, t.id, SIDE.FP),
  );
  return list.map((t) => {
    const reach = shadow
      .map((entry) => {
        const legal = mayEnterRoute(state, entry, t.id);
        if (legal === false) return null;
        const through = withinBorders(state, entry);
        const d = distancesFrom(entry.region, through)[t.id];
        return d === undefined ? null : { entry, d, legal, through };
      })
      .filter(Boolean);
    if (!reach.length) return { target: t, exposed: false };
    const nearest = Math.min(...reach.map((r) => r.d));
    const results = reach
      .filter((r) => r.d === nearest)
      .map((r) => {
        const clear = distancesFrom(
          r.entry.region,
          (id) => r.through(id) && !hasArmyOf(map, id, SIDE.FP),
        )[t.id];
        return all3([r.legal, clear === nearest]);
      });
    // one clear route among the equally short ones is enough (glossary: expuesto)
    return {
      target: t,
      exposed: all3([t.sure ? true : null, any3(results)]),
    };
  });
}
// The regions an army may pass through: anywhere, or no other nation's region while one of its nations is not At War.
export function withinBorders(state, entry) {
  const notAtWar = unitNations(entry.army).filter(
    (nation) => atWar(state, nation) === false,
  );
  return (id) =>
    !REGIONS[id].nation ||
    notAtWar.every((nation) => REGIONS[id].nation === nation);
}
// May the army legally go to the target at all: every nation At War, or the target inside the borders of each nation
// that is not (then the route must stay inside them).
export function mayEnterRoute(state, entry, to) {
  return all3(
    unitNations(entry.army).map((nation) => {
      const war = atWar(state, nation);
      if (war !== false) return war;
      return REGIONS[to].nation === nation;
    }),
  );
}
export const anyExposed = (state, map) =>
  any3(exposedTargets(state, map).map((entry) => entry.exposed));

// Can the Nazgûl move into `region`: never into a Free Peoples Stronghold unless a Shadow army besieges it (rulebook,
// moving Nazgûl and minions).
export function nazgulMayEnter(map, region) {
  if (!isStronghold(region) || controller(map, region) !== SIDE.FP) return true;
  const siege = siegeOf(map, region);
  return !!siege && siege.besieger === SIDE.SHADOW;
}
// The Nazgûl in a region. For the bot the word leaves the Witch-king out (rule 26); the rulebook's Hunt counts him.
export function nazgulIn(map, region, { witchKing = false } = {}) {
  const count =
    (map.armies[region]?.sauron?.nazgul ?? 0) +
    (map.keeps[region]?.sauron?.nazgul ?? 0);
  return count + (witchKing && map.chars.witchKing === region ? 1 : 0);
}

// An enemy army next to the army on a shortest route to its nearest target (glossary: bloquear); for a besieged Shadow
// garrison, the army besieging it.
export function blockerNextTo(state, map, entry) {
  if (entry.inside) return true;
  const nearest = nearestTargets(state, map, entry.place);
  if (!nearest.length) return false;
  return same3(
    nearest.map((target) => {
      const toTarget = distancesFrom(target.id);
      return neighboursOf(entry.region).some(
        (next) =>
          toTarget[next] === toTarget[entry.region] - 1 &&
          next !== target.id &&
          hasArmyOf(map, next, SIDE.FP),
      );
    }),
  );
}

// Where a side may muster with an Action die now (rulebook page 26, «Restricciones al reclutar»): a City, Town or
// Stronghold of a nation of its own At War, not captured (no enemy units, no enemy Control marker), not a besieged
// Stronghold. [{id, nation, room, nazgul}]: room is the units the stacking limit still allows there; nazgul is true in
// a Sauron Stronghold, the only place for a Nazgûl. A nation whose stance the app does not know is left out.
const MUSTER_SITES = new Set(["town", "city", "stronghold"]);
export function musterPlaces(state, map, side = SIDE.SHADOW) {
  const out = [];
  for (const id of Object.keys(REGIONS)) {
    const { nation, site } = REGIONS[id];
    if (!nation || sideOf(nation) !== side || !MUSTER_SITES.has(site)) continue;
    if (atWar(state, nation) !== true) continue;
    if (controller(map, id) !== side) continue;
    const here = armyAt(map, id);
    if (here && here.side !== side && here.units) continue;
    if (armyAt(map, keepOf(id))) continue; // units shut in their own Stronghold: besieged
    out.push({
      id,
      nation,
      room: STACKING_LIMIT - (here?.units ?? 0),
      nazgul: nation === "sauron" && site === "stronghold",
    });
  }
  return out;
}
