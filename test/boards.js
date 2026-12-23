// The bot on random mid-game boards with the map answering («Responder»), at the four levels: Phases 1 to 4 and an
// action of Phase 5 on each. Reported: an exception, a walk left without a prompt or that never ends, a plan the board
// refuses, figures that appear or vanish, and a game that would not load back from its save. test/fuzz.js plays without
// the map, so this is what runs the plans (engine/*-plan.js) and the map's answers over boards nobody has thought of.
// node test/boards.js [first] [how many]: a board is its number, so a failing one can be repeated. Exit 1 on any problem.
import {
  OJO as engine,
  REGIONS,
  distancesFrom,
  giveAnswer,
  promptHTML,
  OJO_UI,
  botMapHTML,
} from "./load.js";
import {
  problems,
  randomAnswer,
  recordProblem,
  reportProblems,
  rnd,
  seedRandom,
} from "./play.js";

const { SIDE } = engine;
const [first = 1, howMany = 400] = process.argv.slice(2).map(Number);
const SETTLEMENTS = ["town", "city", "stronghold"];
const GOALS = {
  [SIDE.SHADOW]: [
    "minasTirith",
    "helmsDeep",
    "lorien",
    "dale",
    "erebor",
    "edoras",
    "rivendell",
    "woodlandRealm",
  ],
  [SIDE.FP]: ["morannon", "orthanc", "moria", "dolGuldur"],
};
const ACTIONS = 3; // of Phase 5 on each board, from the same roll
const ROUNDS = 2; // of a battle on each board
const MOST_PROMPTS = 60; // an action asks a handful of things; more than this is a walk that never ends
const COMPANIONS = [
  "gandalf",
  "strider",
  "legolas",
  "gimli",
  "boromir",
  "merry",
  "pippin",
];
const pick = (list) => list[Math.floor(rnd() * list.length)];
const upTo = (n) => Math.floor(rnd() * (n + 1));
const isShadow = (nation) => engine.sideOf(nation) === SIDE.SHADOW;
const { SHADOW_NATIONS, FP_NATIONS } = engine;

// ---- A board some turns into the game: armies raised and moved by chance, within what the rules allow

function nations({ board, map }, late) {
  for (const nation of SHADOW_NATIONS)
    board.nations[nation] =
      rnd() < 0.35 + late ? 0 : Math.min(board.nations[nation], 1 + upTo(1));
  for (const nation of FP_NATIONS) {
    if (rnd() < late * 0.7) {
      board.nations[nation] = "war";
      continue;
    }
    board.nations[nation] =
      nation === "elves" || rnd() < 0.7 ? "active" : "passive";
    map.track[nation] = 1 + upTo(2);
  }
}
const atWar = ({ board }, nation) =>
  board.nations[nation] === (isShadow(nation) ? 0 : "war");
const standing = (map, side) =>
  engine
    .allArmies(map)
    .filter((army) => army.side === side && army.units > 0 && !army.inside);
const send = (map, from, to, army, whole) => {
  for (const [nation, counts] of Object.entries(army.nations)) {
    const part = Object.fromEntries(
      Object.entries(counts).map(([kind, n]) => [kind, whole ? n : upTo(n)]),
    );
    engine.shift(map, from, to, nation, part);
  }
};
const remove = (map, army, place = army.place) => {
  for (const [nation, counts] of Object.entries(army.nations))
    engine.shift(map, place, isShadow(nation) ? "reserve" : "lost", nation, {
      ...counts,
    });
};
function muster(state, side) {
  const { map } = state;
  const nation = pick(side === SIDE.SHADOW ? SHADOW_NATIONS : FP_NATIONS);
  const kind = rnd() < 0.3 ? "elite" : "regular";
  if (!atWar(state, nation) || (map.reserve[nation]?.[kind] ?? 0) < 1) return;
  const places = Object.keys(REGIONS).filter((id) => {
    const army = engine.armyAt(map, id);
    return (
      REGIONS[id].nation === nation &&
      SETTLEMENTS.includes(REGIONS[id].site) &&
      !map.control[id] &&
      (!army || (army.side === side && army.units < 9))
    );
  });
  if (places.length)
    engine.shift(map, "reserve", pick(places), nation, { [kind]: 1 });
}
// The defenders shut themselves in the Stronghold, five units at most, and the attackers take the region.
function besiege(map, army, there, to) {
  const keep = engine.keepOf(to);
  send(map, to, keep, there, true);
  let extra = engine.armyAt(map, keep).units - 5;
  for (const [nation, { regular = 0 }] of Object.entries(
    engine.armyAt(map, keep).nations,
  )) {
    const out = Math.min(extra, regular);
    if (out <= 0) continue;
    engine.shift(map, keep, isShadow(nation) ? "reserve" : "lost", nation, {
      regular: out,
    });
    extra -= out;
  }
  send(map, army.id, to, army, true);
}
function march(state, side) {
  const { map } = state;
  const armies = standing(map, side);
  if (!armies.length) return;
  const army = pick(armies);
  const left = distancesFrom(pick(GOALS[side]));
  const near = engine
    .neighboursOf(army.id)
    .filter((id) => left[id] < left[army.id]);
  if (!near.length) return;
  const to = pick(near);
  const { nation: owner, site } = REGIONS[to];
  if (
    Object.keys(army.nations).some(
      (nation) => !atWar(state, nation) && owner && owner !== nation,
    )
  )
    return;
  const there = engine.armyAt(map, to);
  if (there && there.side !== side) {
    if (army.units <= there.units) return;
    const free = !engine.armyAt(map, engine.keepOf(to));
    if (
      site === "stronghold" &&
      free &&
      engine.controller(map, to) === there.side
    )
      besiege(map, army, there, to);
    else if (free && there.units) remove(map, there, to);
    return;
  }
  if ((there?.units ?? 0) + army.units > engine.STACKING_LIMIT) return;
  send(map, army.id, to, army, rnd() < 0.6);
  const now = engine.armyAt(map, to);
  if (
    now?.units &&
    owner &&
    SETTLEMENTS.includes(site) &&
    engine.sideOf(owner) !== side &&
    !engine.armyAt(map, engine.keepOf(to))
  )
    engine.setControl(map, to, side);
}
function characters({ board, map }, late) {
  const some = (side) => pick(standing(map, side))?.id;
  if (board.nations.isengard === 0 && rnd() < 0.8) {
    map.chars.saruman = "orthanc";
    if (rnd() < 0.8) map.sarumanLead = 1 + upTo(1);
  }
  if (board.nations.sauron === 0 && rnd() < 0.7)
    map.chars.witchKing = some(SIDE.SHADOW);
  if (late > 0.8 && rnd() < 0.4) map.chars.mouth = some(SIDE.SHADOW);
  for (const minion of ["saruman", "witchKing", "mouth"])
    if (map.chars[minion]) board.chars[minion] = engine.MINION_STATUS.IN_PLAY;
  for (const companion of COMPANIONS)
    if (rnd() < late * 0.35) map.chars[companion] = some(SIDE.FP);
  if (map.chars.strider && rnd() < 0.4) {
    map.chars.aragorn = map.chars.strider;
    delete map.chars.strider;
    board.chars.aragorn = true;
  }
  if (!map.chars.gandalf && rnd() < late * 0.4) {
    map.chars.gandalfWhite = some(SIDE.FP);
    board.chars.gandalfWhite = true;
  }
  for (let n = upTo(3); n > 0; n--)
    if (map.reserve.sauron.nazgul)
      engine.shift(map, "reserve", some(SIDE.SHADOW), "sauron", { nazgul: 1 });
}
function fellowship({ board, map }, late) {
  const { fs } = board;
  fs.mordor = late > 0.8 && rnd() < 0.3;
  map.fellowship = fs.mordor
    ? "morannon"
    : pick(
        Object.keys(REGIONS).filter(
          (id) => engine.distance("rivendell", id) <= 1 + Math.floor(late * 5),
        ),
      );
  const { site, nation } = REGIONS[map.fellowship];
  fs.atStart = map.fellowship === "rivendell";
  fs.inFPSettlement = SETTLEMENTS.includes(site) && FP_NATIONS.includes(nation);
  fs.inStrongholdOrSea = site === "stronghold";
  fs.progress = fs.mordor ? 0 : upTo(4);
  fs.revealed = rnd() < 0.3;
  board.corruption = upTo(7);
}
const shuffle = (list) => {
  for (let i = list.length - 1; i > 0; i--) {
    const j = upTo(i);
    [list[i], list[j]] = [list[j], list[i]];
  }
};
function boardNumber(number) {
  seedRandom(number);
  const state = engine.newState({
    dice: true,
    cards: true,
    tracker: true,
    wome: false,
  });
  state.settings.map =
    (number >> 3) % 4 ? engine.MAP_MODE.AUTO : engine.MAP_MODE.SUGGEST;
  state.settings.level = Object.values(engine.LEVEL)[number % 4];
  state.strategy =
    (number >> 2) % 2 ? engine.STRATEGY.MILITARY : engine.STRATEGY.CORRUPTION;
  state.turn = 2 + upTo(8);
  const late = Math.min(1, state.turn / 9);
  nations(state, late);
  for (let step = 6 + upTo(Math.floor(26 * late)); step > 0; step--) {
    const side = rnd() < 0.7 ? SIDE.SHADOW : SIDE.FP;
    if (rnd() < 0.35) muster(state, side);
    else march(state, side);
  }
  // Leaders do not stay without units (page 27)
  for (const army of engine.allArmies(state.map))
    if (army.side === SIDE.FP && !army.units) remove(state.map, army);
  characters(state, late);
  fellowship(state, late);
  for (const deck of Object.values(state.cards.decks)) shuffle(deck);
  state.cards.hand = ["C", "S", "C", "S"].map((deck) =>
    state.cards.decks[deck].pop(),
  );
  const { board, map } = state;
  board.shadowVP = engine.victoryPoints(map, SIDE.SHADOW);
  board.fpVP = engine.victoryPoints(map, SIDE.FP);
  board.nazgul = engine.nazgulInPlay(map);
  return state;
}

// ---- What must hold

// Every figure is in the game's box all along: on the map, in the reinforcements or among the losses.
function figures({ armies, keeps, reserve, lost }) {
  const total = {};
  for (const group of [
    ...Object.values(armies),
    ...Object.values(keeps),
    reserve,
    lost,
  ])
    for (const [nation, counts] of Object.entries(group))
      for (const [kind, n] of Object.entries(counts))
        if (n)
          total[nation + " " + kind] = (total[nation + " " + kind] ?? 0) + n;
  return JSON.stringify(Object.entries(total).toSorted());
}
// The ties the player rolls for the bot when the map only suggests.
function rollTies(state, key) {
  for (let rolls = 0; rolls < 16; rolls++) {
    const tie =
      /data-bot-map="tie" data-role="([^"]+)" data-among="([^"]+)"/.exec(
        botMapHTML(state, key),
      );
    if (!tie) return;
    engine.pressOnMap(state, { bot: "tie", role: tie[1], among: tie[2] });
  }
}
function walkThrough(state, where) {
  const { walk } = state;
  if (!walk) return;
  for (let prompts = 0; !state.walk.done; prompts++) {
    const { prompt, page, node } = state.walk;
    if (!prompt)
      return recordProblem(
        "a walk without a prompt",
        where + " " + page + "." + node,
      );
    if (prompts > MOST_PROMPTS)
      return recordProblem(
        "a walk that never ends",
        where + " " + page + "." + node,
      );
    rollTies(state, page + "." + node);
    if (!promptHTML(state.walk))
      recordProblem("a question that is not drawn", where);
    giveAnswer(state, randomAnswer(state));
    if (!state.walk) return;
  }
}
const STEPS = ["p1", "p2", "p3", "p4", ...new Array(ACTIONS).fill("p5")];
const FIRST_ACTION = STEPS.indexOf("p5");
// A battle the board allows, picked as the player picks it, and its rounds.
function fight(state, where) {
  const battles = engine.possibleBattles(state.map);
  if (!battles.length) return;
  engine.pressOnMap(state, {
    bot: "battle",
    battle: engine.battleValue(pick(battles)),
  });
  for (let round = 1; round <= ROUNDS; round++) {
    if (round > 1 && !engine.battleOf(state.map)) return;
    engine.startBattle(state, Math.min(round, 2));
    walkThrough(state, where + " round " + round);
  }
}
// Whether a unit of the army in a region may move to the one next to it (engine/legal.js).
const mayMove = (state, side, from, to) =>
  Object.keys(engine.armyAt(state.map, from).nations).some(
    (nation) =>
      !engine.barTo(
        state,
        state.map,
        { side, nations: { [nation]: { regular: 1 } } },
        to,
      ),
  );
// The reader of plays explains any board, touches nothing and offers nothing the rules forbid.
function checkReader(state, where) {
  const kept = JSON.stringify(state);
  try {
    const reading = engine.reading(() => engine.readPlays(state));
    for (const side of Object.values(SIDE))
      for (const { to, steps, from } of reading[side].takes)
        for (const { region, units } of from)
          if (
            units < 1 ||
            units > engine.STACKING_LIMIT ||
            (steps === 1 && !mayMove(state, side, region, to))
          )
            recordProblem("the reader offers a play nobody can make", where);
    if (OJO_UI.playsHTML().includes("undefined"))
      recordProblem("the reader's words have a hole", where);
  } catch (error) {
    recordProblem("exception in the reader: " + error.message, where);
  }
  if (JSON.stringify(state) !== kept)
    recordProblem("the reader changes the game", where);
}
function check(number) {
  const state = boardNumber(number);
  OJO_UI.setState(state); // what the screen draws
  checkReader(state, "board " + number);
  const before = figures(state.map);
  for (const [step, phase] of STEPS.entries()) {
    const where = "board " + number + " " + phase + " step " + step;
    try {
      state.phase = phase;
      if (step === FIRST_ACTION) {
        engine.recoverDice(state);
        engine.assignHunt(state, 1);
        engine.rollRemaining(state);
      }
      engine.startPhase(state, phase);
      walkThrough(state, where);
      if (step === STEPS.length - 1) fight(state, "board " + number);
    } catch (error) {
      recordProblem("exception: " + error.message, where);
      return;
    }
    if (figures(state.map) !== before)
      recordProblem("figures appear or vanish", where);
  }
  const refused = state.log.find(({ text }) =>
    text.includes("no se ha podido apuntar"),
  );
  if (refused)
    recordProblem(
      "a plan the board refuses",
      "board " + number + ": " + refused.text,
    );
}
for (let number = first; number < first + howMany; number++) check(number);
if (!Object.keys(problems).length)
  console.log("The bot plays " + howMany + " random boards with the map");
process.exit(reportProblems() ? 0 : 1);
