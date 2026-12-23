// The bot's plan of campaign. With the option «Con su propio plan» it reads the board at the start of each turn, weighs
// the fronts it could open and picks one by chance, the better ones more often, so that two games do not go the same way.
// The plan breaks no rule of the game: it only leans what the diagrams leave to the bot's lists, which with the same board
// always end in the same choice: the nearest target of an army (engine/sense.js), the army that goes first
// (engine/army-plan.js), where it musters (engine/muster-plan.js) and which nation it takes to war (walk/priority.js).
// Without the option, or with no board copy, nothing here is used and the bot follows its diagrams to the letter. How each
// piece was measured is in docs/mapa.md.
import { REGIONS } from "../ref/map.js";
import { log } from "./log.js";
import {
  MAP_MODE,
  SIDE,
  SITE_POINTS,
  allArmies,
  controller,
  distancesFrom,
  victoryPoints,
} from "./map.js";
import { randomBelow } from "./random.js";

// The fronts: the places that give Victory Points in each and the order in which the nations of the Shadow go to war for
// it, the ones with armies near it first.
export const FRONTS = {
  gondor: {
    places: ["minasTirith", "dolAmroth", "pelargir"],
    nations: ["sauron", "isengard", "se"],
  },
  rohan: {
    places: ["helmsDeep", "edoras"],
    nations: ["isengard", "sauron", "se"],
  },
  mountains: {
    places: ["lorien", "rivendell"],
    nations: ["sauron", "isengard", "se"],
  },
  north: {
    places: ["erebor", "dale", "woodlandRealm"],
    nations: ["sauron", "isengard", "se"],
  },
};
// How many regions nearer a target of the plan counts for an army that looks for its nearest one.
export const PULL = 2;
// With half the points of a victory, the bot lets go of the plan and its diagrams take it to the rest the shortest way.
const ENOUGH = 5;

export const campaignOn = ({ settings, map, mentor }) =>
  !!settings.campaign &&
  settings.map !== MAP_MODE.OFF &&
  !!map &&
  !map.fromStart &&
  !mentor?.opening?.on;
const planOf = (state, map) =>
  campaignOn(state) && map.campaign ? FRONTS[map.campaign.front] : null;
const untaken = (map, { places }) =>
  places.filter((id) => controller(map, id) === SIDE.FP);
// The places of the plan still to be taken, and its nations in order; none without a plan.
export function plannedPlaces(state, map) {
  const plan = planOf(state, map);
  return plan ? untaken(map, plan) : [];
}
export const plannedNations = (state) =>
  planOf(state, state.map)?.nations ?? [];

// The zone of a front: the regions that have one of its places almost as near as any other front's.
const SLACK = 1;
const zones = {};
function zoneOf(front) {
  zones[front] ??= (() => {
    const reach = Object.fromEntries(
      Object.entries(FRONTS).map(([key, { places }]) => [
        key,
        places.map((id) => distancesFrom(id)),
      ]),
    );
    const near = (key, id) =>
      Math.min(...reach[key].map((far) => far[id] ?? Infinity));
    return new Set(
      Object.keys(REGIONS).filter(
        (id) =>
          near(front, id) <=
          SLACK + Math.min(...Object.keys(FRONTS).map((key) => near(key, id))),
      ),
    );
  })();
  return zones[front];
}
// The line that the plan adds to the lists by which the bot picks the army that acts (engine/choice.js): of the options,
// the ones whose region (`regionIn`) is in its zone. None without a plan.
export const planLine = (state, map, regionIn) =>
  planOf(state, map)
    ? [
        [
          "es donde lleva su plan",
          (option) => zoneOf(map.campaign.front).has(regionIn(option)),
        ],
      ]
    : [];

// ---- Reading the board

const unitsWorth = (army) =>
  Object.values(army.nations).reduce(
    (sum, { regular = 0, elite = 0 }) => sum + regular + 2 * elite,
    0,
  );
const FAR = 8; // regions: an army farther away counts for nothing in a front
const SOME_GUARD = 4; // so that a front with nobody in it does not beat all the others
// What each front offers now: the points still to be won, the bot's force that can get there (less, the farther it is) and
// what the player has in those places and next to them: [{front, points, force, guard, score}], the best first.
export function readFronts({ map }) {
  const armies = allArmies(map).filter((army) => army.units > 0);
  return Object.entries(FRONTS)
    .map(([front, plan]) => {
      const places = untaken(map, plan);
      const points = places.reduce(
        (sum, id) => sum + SITE_POINTS[REGIONS[id].site],
        0,
      );
      const reach = places.map((id) => distancesFrom(id));
      let force = 0;
      let guard = 0;
      for (const army of armies) {
        const steps = Math.min(...reach.map((far) => far[army.id] ?? Infinity));
        if (army.side === SIDE.FP) guard += steps <= 1 ? unitsWorth(army) : 0;
        else if (steps <= FAR) force += unitsWorth(army) / (1 + steps);
      }
      const score = (Math.sqrt(points) * force) / (guard + SOME_GUARD);
      return { front, points, force, guard, score };
    })
    .sort((a, b) => b.score - a.score);
}

// ---- Choosing the plan

const FINE = 1000; // how finely the scores become chances
function choose(fronts) {
  const chances = fronts.map(({ score }) => Math.round(FINE * score));
  const total = chances.reduce((sum, chance) => sum + chance, 0);
  if (!total) return null;
  let roll = randomBelow(total);
  return fronts.find((front, i) => (roll -= chances[i]) < 0);
}
// Below this part of the best front's score the plan is no longer worth it: the player has gone there, or the bot's armies
// have fallen.
const WORTH_IT = 0.4;
// At the start of a turn the bot goes on with its plan while there is something to take in it and it is worth it; else it
// picks another.
export function reviewCampaign(state) {
  const { map } = state;
  if (!campaignOn(state)) return;
  if (victoryPoints(map, SIDE.SHADOW) >= ENOUGH) {
    if (map.campaign)
      log(
        state,
        "El Ojo deja su plan: ya va a por los puntos que le faltan por el camino más corto.",
      );
    map.campaign = null;
    return;
  }
  const fronts = readFronts(state);
  const now = fronts.find(({ front }) => front === map.campaign?.front);
  if (now?.score && now.score >= WORTH_IT * fronts[0].score) return;
  const next = choose(fronts.filter((front) => front !== now));
  if (!next) return;
  log(
    state,
    now
      ? "El Ojo vuelve a mirar el mapa y cambia de plan."
      : "El Ojo mira el mapa y decide por dónde empezar.",
  );
  map.campaign = { front: next.front, since: state.turn };
}
