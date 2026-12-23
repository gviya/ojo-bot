// Whole games that the app plays on its own (test/sim/): a few of each kind of player, with the bot faithful to its
// diagrams and with its own plan, must reach an end without an error and without losing a figure. And the plan of campaign
// itself (engine/campaign.js): when it is made, kept, changed and let go, what it leans, and what a save keeps of it.
// To compare one bot with another over many games there is test/simulate.js.
import { OJO, OJO_UI } from "./load.js";
import { STYLES } from "./sim/free-peoples.js";
import { playGame } from "./sim/table.js";

const { SIDE, FRONTS } = OJO;
let fails = 0;
const fail = (message) => {
  fails++;
  console.error("FAIL " + message);
};
const expectEq = (label, got, want) => {
  if (JSON.stringify(got) !== JSON.stringify(want))
    fail(
      label +
        ": expected " +
        JSON.stringify(want) +
        ", got " +
        JSON.stringify(got),
    );
};

// ---- Whole games

// Every figure of the game by nation and kind, wherever it is: on the map, still to be mustered or lost.
function figures(map) {
  const sums = {};
  const piles = [
    ...Object.values(map.armies),
    ...Object.values(map.keeps),
    map.reserve,
    map.lost,
  ];
  for (const nations of piles)
    for (const [nation, counts] of Object.entries(nations ?? {}))
      for (const [kind, n] of Object.entries(counts)) {
        const key = nation + " " + kind;
        sums[key] = (sums[key] ?? 0) + n;
        if (!Number.isInteger(n) || n < 0) sums[key] = NaN;
      }
  return Object.entries(sums)
    .filter(([, n]) => n !== 0)
    .sort(([a], [b]) => a.localeCompare(b));
}
const ENDS = new Set(["ring", "corruption", "shadow", "fp", "endless"]);
const SEEDS = { ring: 11, defend: 12, attack: 13 };
function checkGames() {
  const box = figures(OJO.newMap());
  for (const style of Object.keys(STYLES))
    for (const campaign of [false, true]) {
      const label = style + (campaign ? " against a plan" : "");
      let planned = 0;
      try {
        const game = playGame(
          SEEDS[style],
          { style, settings: { campaign } },
          (table) => {
            table.afterBot = ({ map }) => (planned += map.campaign ? 1 : 0);
          },
        );
        if (!ENDS.has(game.end)) fail(label + " ends with " + game.end);
        expectEq(label + ", the figures", figures(game.state.map), box);
        expectEq(label + ", the bot has a plan", planned > 0, campaign);
        OJO.migrate(JSON.parse(JSON.stringify(game.state)));
      } catch (error) {
        fail(label + ": " + error.stack);
      }
    }
}

// ---- The plan of campaign

const withRandom = (value, work) => {
  const real = Math.random;
  Math.random = () => value;
  try {
    return work();
  } finally {
    Math.random = real;
  }
};
function newGame(settings = {}) {
  const state = OJO.newState({ dice: true, cards: true, tracker: true });
  Object.assign(state.settings, {
    map: OJO.MAP_MODE.AUTO,
    campaign: true,
    ...settings,
  });
  state.turn = 1;
  return state;
}
const review = (state, random = 0) =>
  withRandom(random, () => {
    OJO.reviewCampaign(state);
    return state.map.campaign?.front ?? null;
  });
// Every front of the start can be the first; without the option, the map or a true start there is no plan at all.
function checkChoice() {
  const seen = new Set();
  for (let random = 0; random < 1; random += 0.02)
    seen.add(review(newGame(), random));
  expectEq(
    "the fronts the bot can start with",
    [...seen].sort(),
    Object.keys(FRONTS).sort(),
  );
  expectEq(
    "faithful to its diagrams",
    review(newGame({ campaign: false })),
    null,
  );
  expectEq("without the map", review(newGame({ map: OJO.MAP_MODE.OFF })), null);
  const loaded = newGame();
  loaded.map.fromStart = true;
  expectEq("with a map that nobody kept", review(loaded), null);
  const learning = newGame();
  learning.mentor = { ...learning.mentor, opening: { on: true } };
  expectEq("in the prepared turns", review(learning), null);
}
// The plan goes on while it is worth it, and gives way when there is nothing left to take or little to win the game.
function checkReview() {
  const state = newGame();
  const front = review(state);
  state.turn = 2;
  expectEq(
    "the plan goes on",
    [review(state, 0.99), state.map.campaign],
    [front, { front, since: 1 }],
  );
  for (const id of FRONTS[front].places) state.map.control[id] = SIDE.SHADOW;
  const points = OJO.victoryPoints(state.map, SIDE.SHADOW);
  state.turn = 3;
  const next = review(state);
  if (points < 5) {
    if (!next || next === front) fail("the plan stays with nothing to take");
    expectEq("since", state.map.campaign.since, 3);
  }
  for (const id of ["minasTirith", "dolAmroth", "lorien"])
    state.map.control[id] = SIDE.SHADOW;
  expectEq("near victory", review(state), null);
  const crowded = newGame();
  crowded.map.campaign = { front: "north", since: 1 };
  for (const id of ["dale", "erebor", "woodlandRealm"])
    OJO.setArmy(crowded.map, id, "north", { regular: 5, elite: 5 });
  if (review(crowded) === "north")
    fail("the plan goes on against far more than the bot has");
}
// What it leans: the targets of an army and the nation that goes to war; and nothing without the option.
function checkLeans() {
  const state = newGame();
  const { map } = state;
  // the first target of the army in Dol Guldur, which has a place of every front within reach
  const first = () => {
    const board = structuredClone(state);
    return OJO.targetsOf(board, board.map, "dolGuldur")[0].id;
  };
  expectEq("the nearest target, with no plan", first(), "lorien");
  const goals = {
    gondor: "minasTirith",
    rohan: "helmsDeep",
    mountains: "lorien",
    north: "woodlandRealm",
  };
  for (const [front, goal] of Object.entries(goals)) {
    map.campaign = { front, since: 1 };
    expectEq("the first target with the plan " + front, first(), goal);
  }
  map.campaign = null;
  expectEq("no nation first", OJO.plannedNations(state), []);
  map.campaign = { front: "gondor", since: 1 };
  expectEq("its places", OJO.plannedPlaces(state, map), FRONTS.gondor.places);
  expectEq("its nations", OJO.plannedNations(state), FRONTS.gondor.nations);
  const other = structuredClone(state);
  other.settings.campaign = false;
  expectEq(
    "the plan of before, without the option",
    [OJO.plannedPlaces(other, other.map), OJO.plannedNations(other)],
    [[], []],
  );
}
function checkSaves() {
  const load = (change) => {
    const state = newGame();
    review(state);
    change(state);
    try {
      return OJO.migrate(JSON.parse(JSON.stringify(state)));
    } catch {
      return null;
    }
  };
  const kept = load(() => {});
  expectEq(
    "saved",
    [kept.settings.campaign, kept.map.campaign.since],
    [true, 1],
  );
  const old = load((state) => {
    delete state.settings.campaign;
    delete state.map.campaign;
  });
  expectEq(
    "a game from before goes on as it was",
    [old.settings.campaign, old.map.campaign],
    [false, null],
  );
  for (const [what, change] of [
    ["a front that does not exist", ({ map }) => (map.campaign.front = "<b>")],
    ["a plan that is not one", ({ map }) => (map.campaign = "gondor")],
    ["an option that is not one", ({ settings }) => (settings.campaign = "x")],
  ])
    if (load(change)) fail("a save is loaded with " + what);
}
// The plan in words, folded in the plays tab; and the option on the New game screen.
function checkWords() {
  const state = newGame();
  OJO_UI.setState(state);
  const plain = () => OJO_UI.playsHTML().replaceAll(/<[^>]+>/g, "");
  if (!plain().includes("Ahora mismo no tiene ninguno"))
    fail("the words of no plan");
  for (const front of Object.keys(FRONTS)) {
    state.map.campaign = { front, since: 4 };
    if (
      !/Desde el turno 4 lleva la guerra hacia .+\. Quiere tomar/.test(plain())
    )
      fail("the words of the plan " + front);
    if (plain().includes("undefined")) fail("undefined in " + front);
  }
  state.settings.campaign = false;
  if (plain().includes("Ver el plan")) fail("a plan without the option");
  OJO_UI.setState(null);
}

checkChoice();
checkReview();
checkLeans();
checkSaves();
checkWords();
checkGames();
if (fails) {
  console.error(fails + " failure(s)");
  process.exit(1);
}
console.log("whole games end well, and the bot's plan of campaign works");
