// The simulator: many whole games of the bot against the automatic Free Peoples (test/sim/), shared out among several
// workers, and what comes out of them: who wins and when, and how much the bot repeats itself from one game to another.
//   node test/simulate.js [games of each style] [first seed] [--level=normal] [--style=ring] [--plan] [--json]
// It is a tool to compare one bot with another, not a test: npm test only plays a few games with it (test/games.js).
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import {
  Worker,
  isMainThread,
  parentPort,
  workerData,
} from "node:worker_threads";
import { STYLES } from "./sim/free-peoples.js";
import { OJO as engine, distancesFrom } from "./load.js";
import { nameOf, playGame } from "./sim/table.js";

const self = fileURLToPath(import.meta.url);

// ---- One game, as the report needs it

const HALFWAY = 10; // the turn by which the bot's Victory Points tell how fast it goes
const OPENS = 6; // the first plays of the bot on the map: its opening
// The front a region belongs to: the one with a place of Victory Points nearest to it.
function frontOf(id) {
  const far = distancesFrom(id);
  const near = (front) =>
    Math.min(
      ...engine.FRONTS[front].places.map((place) => far[place] ?? Infinity),
    );
  return Object.keys(engine.FRONTS).toSorted((a, b) => near(a) - near(b))[0];
}

function play({ seed, style, options }) {
  const attacks = [];
  const taken = [];
  const plans = [];
  const opening = new Set();
  let before = {};
  let halfway = 0;
  const note = ({ map, turn }) => {
    for (const [id, side] of Object.entries(map.control))
      if (side === "shadow" && before[id] !== side) taken.push({ id, turn });
    before = { ...map.control };
    if (turn <= HALFWAY) halfway = engine.victoryPoints(map, "shadow");
    for (const { side, what, from, to } of map.plays)
      if (side === "shadow" && opening.size < OPENS)
        opening.add([what, from, to].join(" "));
    const plan = map.campaign?.front;
    if (plan && plan !== plans.at(-1)) plans.push(plan);
  };
  try {
    const game = playGame(seed, { style, ...options }, (table) => {
      table.onBattle = (battle) => {
        if (!battle.shadowAttacks) return;
        attacks.push(engine.regionOf(battle.fp));
      };
      table.beforeBot = note;
      table.afterBot = note;
    });
    note(game.state);
    const { board } = game.state;
    return {
      seed,
      style,
      end: game.end,
      turn: game.turn,
      shadowVP: board.shadowVP,
      fpVP: board.fpVP,
      corruption: board.corruption,
      halfway,
      strategy: game.state.strategy,
      plan: plans[0],
      changes: plans.length - 1,
      attacks: attacks.map(nameOf),
      fronts: attacks.map(frontOf),
      opening: [...opening],
      taken: taken.map(({ id, turn }) => [nameOf(id), turn]),
      asked: game.asked,
    };
  } catch (error) {
    return {
      seed,
      style,
      end: "error",
      error: error.stack.split("\n", 3).join(" "),
    };
  }
}
if (!isMainThread) {
  for (const job of workerData) parentPort.postMessage(play(job));
}

// ---- The report

const average = (values) =>
  values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
const percent = (part, whole) => Math.round((100 * part) / Math.max(1, whole));
const counted = (values) => {
  const counts = new Map();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]);
};
// How many different things there seem to be, each weighed by how often it comes: 1 when it is always the same one.
const effective = (counts) => {
  const total = counts.reduce((sum, [, n]) => sum + n, 0);
  return total
    ? 1 / counts.reduce((sum, [, n]) => sum + (n / total) ** 2, 0)
    : 0;
};
const OPENING = 4; // the first regions the bot attacks: its plan of the game
const openingOf = ({ attacks }) => [...new Set(attacks)].slice(0, OPENING);
const alike = (a, b) => {
  const both = a.filter((id) => b.includes(id)).length;
  return both / Math.max(1, new Set([...a, ...b]).size);
};
function likeness(lists) {
  const pairs = [];
  for (let i = 0; i < lists.length; i++)
    for (let j = i + 1; j < lists.length; j++)
      pairs.push(alike(lists[i], lists[j]));
  return average(pairs);
}
const top = (counts, total, most = 5) =>
  counts
    .slice(0, most)
    .map(([value, n]) => value + " " + percent(n, total) + "%")
    .join(", ");
function summary(games) {
  const fine = games.filter(({ end }) => end !== "error");
  const wins = (...ends) => fine.filter(({ end }) => ends.includes(end)).length;
  const openings = fine.map(openingOf).filter((list) => list.length);
  const first = counted(openings.map(([id]) => id));
  const second = counted(openings.map((list) => list[1]).filter(Boolean));
  // where the games go: the front with most of the bot's attacks, and how the attacks of a game are shared out
  const main = fine
    .map(({ fronts }) => counted(fronts)[0]?.[0])
    .filter(Boolean);
  const share = average(
    fine
      .filter(({ fronts }) => fronts.length)
      .map(({ fronts }) => counted(fronts)[0][1] / fronts.length),
  );
  const taken = counted(
    fine.map(({ taken: [one] }) => one?.[0]).filter(Boolean),
  );
  return {
    games: fine.length,
    errors: games.length - fine.length,
    shadow: percent(wins("shadow", "corruption"), fine.length),
    byPoints: percent(wins("shadow"), fine.length),
    byCorruption: percent(wins("corruption"), fine.length),
    turns: +average(fine.map(({ turn }) => turn)).toFixed(1),
    halfway: +average(fine.map((game) => game.halfway)).toFixed(2),
    points: +average(fine.map(({ shadowVP }) => shadowVP)).toFixed(1),
    corruption: +average(fine.map((game) => game.corruption)).toFixed(1),
    firstAttacks: +effective(first).toFixed(1),
    likeness: +likeness(openings).toFixed(2),
    openings: +likeness(fine.map(({ opening }) => opening)).toFixed(3),
    plans: top(
      counted(fine.map(({ plan }) => plan).filter(Boolean)),
      fine.length,
    ),
    changes: +average(fine.map((game) => game.changes)).toFixed(1),
    mainFronts: +effective(counted(main)).toFixed(1),
    main: top(counted(main), main.length),
    share: +share.toFixed(2),
    // the part of the attacks that go to the front of the plan
    planShare: percent(
      fine.reduce(
        (sum, { fronts, plan }) =>
          sum + fronts.filter((front) => front === plan).length,
        0,
      ),
      fine.reduce((sum, { fronts }) => sum + fronts.length, 0),
    ),
    follows: percent(
      fine.filter(
        (game) => game.plan && counted(game.fronts)[0]?.[0] === game.plan,
      ).length,
      fine.length,
    ),
    first: top(first, openings.length),
    second: top(second, openings.length),
    taken: top(taken, fine.length),
    asked: counted(
      fine.flatMap(({ asked }) =>
        Object.entries(asked).flatMap(([key, n]) => new Array(n).fill(key)),
      ),
    ).length,
  };
}

// ---- The games, shared out

const argument = (name) =>
  process.argv
    .find((each) => each.startsWith("--" + name + "="))
    ?.split("=")[1];
async function simulate(jobs, workers) {
  const games = [];
  const shares = Array.from({ length: workers }, (_, i) =>
    jobs.filter((job, n) => n % workers === i),
  ).filter((share) => share.length);
  await Promise.all(
    shares.map(
      (share) =>
        new Promise((done, fail) => {
          const worker = new Worker(self, { workerData: share, argv: [] });
          worker.on("message", (game) => games.push(game));
          worker.on("error", fail);
          worker.on("exit", done);
        }),
    ),
  );
  return games.sort((a, b) => a.seed - b.seed);
}
if (isMainThread) {
  const [howMany = 40, firstSeed = 1] = process.argv
    .slice(2)
    .filter((each) => !each.startsWith("--"))
    .map(Number);
  const styles = argument("style")?.split(",") ?? Object.keys(STYLES);
  const options = {
    level: argument("level") ?? "normal",
    settings: { campaign: process.argv.includes("--plan") },
  };
  const jobs = Array.from({ length: howMany }, (_, n) => firstSeed + n).flatMap(
    (seed) => styles.map((style) => ({ seed, style, options })),
  );
  const games = await simulate(
    jobs,
    Math.max(1, Math.floor(availableParallelism() / 2)),
  );
  if (process.argv.includes("--json")) console.log(JSON.stringify(games));
  else {
    for (const style of styles)
      console.log(style, summary(games.filter((game) => game.style === style)));
    if (styles.length > 1) console.log("all", summary(games));
    for (const { seed, style, error } of games
      .filter((game) => game.error)
      .slice(0, 5))
      console.log("error in", style, seed, error);
  }
}
