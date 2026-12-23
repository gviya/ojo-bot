// The prepared opening of the learning game, played as its texts say: the player's steps, the answers given beforehand and
// every phase button, under many seeds. Fails when the bot does anything else than the script tells, when an answer is
// missing, never used or not the one the app reads on its map, when the map is not the board the texts leave on the table
// after an action, or when leaving the script leaves the player without a way on. Exit 1 on any failure.
import {
  OPENING,
  giveAnswer,
  OJO as engine,
  OJO_MENTOR as mentor,
  mentorHTML,
  OJO_UI as ui,
} from "./load.js";
import { seedRandom } from "./play.js";
const { PHASE, PROMPT, DIE_STATE, LEVEL, STRATEGY } = engine;
const SEEDS = 40;
const TURNS = Object.keys(OPENING).length;
// The turn from which the Shadow plays the corruption strategy, which has a Phase 2.
const CORRUPTION_FROM = 4;
const verbose = process.argv.includes("-v");
const SETTINGS = {
  dice: true,
  cards: true,
  tracker: true,
  wome: false,
  mentor: "full",
};
let fails = 0;
const ok = (condition, message) => {
  if (!condition) fails++;
  if (!condition || verbose) console.log(condition ? "ok  " : "FAIL", message);
  return condition;
};
const newGame = (level = LEVEL.NORMAL) => {
  const state = engine.newState({ ...SETTINGS, level });
  mentor.prepareOpening(state);
  ui.setState(state);
  return state;
};
const opening = (state) => mentor.mentorMemory(state).opening;

// ---- The map against the texts

// What each action changes on the board, read in the texts of the script: a place and its army (R: Regulars, E: Elites,
// L: Leaders, N: Nazgûl), a figure and its region, or a nation and its box above At War.
const BOARD = {
  "T1.2 shadow": { saruman: "orthanc" },
  "T1.3 player": { "elves box": 2 },
  "T1.3 shadow": { dolGuldur: "8R 1E 1N", mountGundabad: "5R" },
  "T1.4 shadow": { gorgoroth: "9R 1E 1N", baradDur: "", nurn: "" },
  "T2.3 player": { "elves box": 1 },
  "T2.3 shadow": { dolGuldur: "", southAnduinVale: "8R 1E 1N" },
  "T2.4 player": { osgiliath: "", minasTirith: "5R 1E 1L" },
  "T2.4 shadow": { southAnduinVale: "", parthCelebrant: "8R 1E 1N" },
  "T3.1 player": { fellowship: "oldFord" },
  "T3.2 shadow": { gorgoroth: "7R 3E 1N" },
  "T3.3 player": { "gondor box": 1 },
  "T3.3 shadow": {
    parthCelebrant: "",
    lorien: "8R 1E 1N",
    "lorien:keep": "1R 2E 1L",
    "elves box": 0,
  },
  "T3.4 player": { rivendell: "3E 1L" },
  "T4.1 shadow": { witchKing: "lorien" },
  "T4.4 player": { "gondor box": 0 },
  "T4.5 shadow": {
    angmar: "1R",
    ettenmoors: "1R",
    weatherHills: "1R",
    trollshaws: "1E",
  },
  "T4.7 shadow": { orthanc: "5R 1E", northDunland: "2R", southDunland: "2R" },
  "T5 p2": { fellowship: "woodlandRealm" },
  "T5.1 player": { merry: "dale" },
  "T5.1 shadow": { farHarad: "8R 1E" },
  "T5.2 player": { merry: "erebor", "dwarves box": 0 },
  "T5.3 player": { minasTirith: "6R 1E 1L", erebor: "2R 2E 1L" },
};
const KINDS = { regular: "R", elite: "E", leader: "L", nazgul: "N" };
const armyWords = (nations) =>
  Object.entries(KINDS)
    .map(([kind, letter]) => [
      Object.values(nations).reduce((sum, n) => sum + (n[kind] ?? 0), 0),
      letter,
    ])
    .filter(([n]) => n)
    .map((counted) => counted.join(""))
    .join(" ");
function boardWords(state) {
  const { map } = state;
  const places = { ...map.armies };
  for (const id in map.keeps) places[engine.keepOf(id)] = map.keeps[id];
  return {
    fellowship: map.fellowship,
    ...map.chars,
    ...Object.fromEntries(
      Object.entries(places).map(([id, army]) => [id, armyWords(army)]),
    ),
    ...Object.fromEntries(
      Object.keys(map.track).map((nation) => [
        nation + " box",
        engine.trackSteps(state, nation),
      ]),
    ),
  };
}
let boardBefore = {};
function checkBoard(state, tag) {
  const now = boardWords(state);
  const changed = Object.fromEntries(
    [...new Set([...Object.keys(boardBefore), ...Object.keys(now)])]
      .filter((key) => (boardBefore[key] ?? "") !== (now[key] ?? ""))
      .map((key) => [key, now[key] ?? ""]),
  );
  const sorted = (facts) => JSON.stringify(Object.entries(facts).sort());
  ok(
    sorted(changed) === sorted(BOARD[tag] ?? {}),
    tag + " leaves the board of its text, not " + sorted(changed),
  );
  boardBefore = now;
}
// What the map says of an open question, or of a step on the board, is what the script says.
function checkReading(state, hint, tag) {
  const { prompt, page, node } = state.walk;
  if (prompt.map && typeof hint.answer === "boolean")
    ok(
      prompt.map.answer === hint.answer,
      tag + " is what the map says: " + prompt.map.why,
    );
  const plan = engine.planFor(state, page + "." + node);
  ok(
    !plan?.tie && !plan?.unsure && !plan?.none,
    tag + " is a step the map knows: " + JSON.stringify(plan),
  );
}
// The phase buttons and the answers, as ui/handlers.js makes them.
function phase(state, id) {
  const before = state.walk?.done ? state.walk : null;
  mentor.scripted(
    state,
    () => {
      engine.startPhase(state, id);
      engine.afterWalk(state, before);
    },
    { phase: id },
  );
}
const answer = (state, value) =>
  mentor.scripted(state, () => giveAnswer(state, value), { answer: value });
// A button of the mentor's, as the page gives it.
const press = (state, action, value) =>
  mentor.mentorAct(state, action, value, { giveAnswer });
const unanswered = new Set(),
  used = new Set();
// Answer a walk as the hints say, one by one or with the mentor's button for all of them.
function followHints(state, tag, atOnce = false) {
  if (atOnce && mentor.openingHint(state)) {
    ok(mentorHTML().includes("openingAnswers"), tag + " has the button");
    press(state, "openingAnswers");
    return ok(state.walk.done, tag + " is answered by the button");
  }
  for (let i = 0; state.walk && !state.walk.done && i < 60; i++) {
    const hint = mentor.openingHint(state);
    const key = tag + " " + mentor.promptKey(state.walk);
    if (!hint) {
      unanswered.add(key + " (" + state.walk.prompt.type + ")");
      return false;
    }
    used.add(key);
    checkReading(state, hint, key);
    if (verbose) console.log("    ", key, "=>", hint.answer);
    mentorHTML();
    answer(state, hint.answer);
  }
  return true;
}
// Read what the mentor tells before the next button: new ideas and lessons.
function readLessons(state) {
  for (let i = 0; i < 30; i++) {
    const concept = mentor.newConcept(state, mentor.mentorMemory(state));
    if (concept) mentor.mentorAct(state, "told", concept.id);
    const lesson = mentor.currentLesson(state, mentor.mentorMemory(state));
    if (!lesson || (lesson.index === lesson.count - 1 && lesson.group !== "p5"))
      return;
    mentor.mentorAct(state, "next");
  }
}
// The player's action: its steps until the bot is next.
function playerAction(state, tag) {
  readLessons(state);
  for (let i = 0; i < 9; i++) {
    const step = mentor.openingStep(state);
    if (step?.kind !== "fp") return;
    const html = mentorHTML();
    ok(
      html.includes("openingNext") || html.includes('data-mentor="next"'),
      tag + " shows the step",
    );
    mentor.mentorAct(state, "openingNext");
  }
}
// A battle of the script: the form is filled in, and what the dice do does not change what follows.
function fight(state, tag, expected) {
  ok(
    JSON.stringify(state.battle) === JSON.stringify(expected),
    tag + " fills in the battle form",
  );
  ok(mentorHTML().includes("Batalla"), tag + " tells to press Battle");
  engine.startBattle(state, 1);
  engine.abandonWalk(state);
  ok(opening(state).on, tag + " goes on after the battle");
}
// The rows of a turn's script: the player's action, then the bot's. The story grows with what the bot does.
function playAction(state, turn, row, story, atOnce) {
  const tag = "T" + turn + "." + row;
  const { fp, shadow } = OPENING[turn].actions[row - 1];
  ok(
    !fp === !mentor.diceLeft(mentor.mentorMemory(state)),
    tag + " is the player's only while there are dice",
  );
  if (fp) playerAction(state, tag);
  checkBoard(state, tag + " player");
  if (fp?.attack) {
    ok(state.mentor.task?.id === "attack", tag + " guides the attack");
    fight(state, tag, fp.attack);
    mentor.mentorAct(state, "done");
  }
  if (!shadow) {
    ok(!engine.botDice(state), tag + " the bot has no dice left");
    return true;
  }
  phase(state, PHASE.P5);
  if (!followHints(state, tag, atOnce && turn > 1)) return false;
  const ended = state.walk.page + "." + state.walk.node;
  story.push(tag + " " + ended + " " + state.walk.result);
  ok(shadow.ends === ended, tag + " ends at " + ended + ", not " + shadow.ends);
  ok(opening(state).on, tag + " still follows the script");
  ok(
    mentor.openingStep(state)?.kind === "shadow",
    tag + " tells what the bot did",
  );
  mentorHTML();
  if (shadow.battle) fight(state, tag, shadow.battle);
  mentor.mentorAct(state, "botDone");
  checkBoard(state, tag + " shadow");
  return true;
}
// The opening on from its beginning to a row of its script, "T4.4", or whole; returns what the bot did, to compare
// seeds, or the state at that row.
function play(level, atOnce, until = null) {
  const state = newGame(level);
  const story = [];
  boardBefore = boardWords(state);
  readLessons(state);
  phase(state, PHASE.SETUP);
  for (let turn = 1; turn <= TURNS; turn++) {
    for (const id of [PHASE.P1, PHASE.P2, PHASE.P3, PHASE.P4]) {
      readLessons(state);
      if (id === PHASE.P2) {
        const corruption = state.strategy === STRATEGY.CORRUPTION;
        ok(
          corruption === turn >= CORRUPTION_FROM,
          "T" + turn + " has the strategy the script tells",
        );
        if (!corruption) continue; // the military strategy has no Phase 2
      }
      phase(state, id);
      if (!followHints(state, "T" + turn + " " + id)) return null;
      checkBoard(state, "T" + turn + " " + id);
    }
    readLessons(state);
    ok(mentor.mentorMemory(state).diceReady, "T" + turn + " dice are set");
    for (let row = 1; row <= OPENING[turn].actions.length; row++) {
      if (until === "T" + turn + "." + row) return state;
      if (!playAction(state, turn, row, story, atOnce)) return null;
    }
    const spent = !state.dice.pool.some(
      (die) =>
        die.status === DIE_STATE.AVAIL || die.status === DIE_STATE.RESERVED,
    );
    ok(spent, "T" + turn + " the bot has no dice left");
    ok(
      mentor.diceLeft(mentor.mentorMemory(state)) === 0,
      "T" + turn + " the player has no dice left",
    );
    const { fs, corruption, nations, chars, rings } = state.board;
    story.push(
      [
        fs.progress,
        fs.revealed,
        fs.companions,
        corruption,
        state.dice.hunt,
        state.cards.hand,
        state.cards.table,
        Object.values(nations),
        Object.values(chars),
        rings,
      ].join(" "),
    );
    state.phase = PHASE.P6;
    engine.abandonWalk(state);
    mentorHTML();
    mentor.scripted(state, () => engine.nextTurn(state), { phase: "next" });
  }
  ok(opening(state).ended === "finished", "the script ends after its turns");
  ok(mentorHTML().includes("openingTold"), "the end is told");
  mentor.mentorAct(state, "openingTold");
  ok(!mentorHTML().includes("openingTold"), "the end is told once");
  return story.join("\n");
}
let first = null;
for (let seed = 1; seed <= SEEDS && !unanswered.size; seed++) {
  seedRandom(seed);
  const story = play(seed % 2 ? LEVEL.NORMAL : LEVEL.VERY_HARD, seed % 3 === 0);
  first ??= story;
  ok(story === first, "seed " + seed + " plays the same opening");
}
if (verbose) console.log(first);
for (const key of unanswered) ok(false, "no answer for " + key);
// Every answer written is needed.
if (!unanswered.size)
  for (const [turn, script] of Object.entries(OPENING)) {
    for (const key of Object.keys(script.hints))
      ok(used.has("T" + turn + " p3 " + key), "T" + turn + " uses " + key);
  }
// Another answer, or the button to leave, ends the script; the ordinary mentor goes on.
seedRandom(1);
for (const leave of [
  (state) => {
    playerAction(state, "leave");
    phase(state, PHASE.P5);
    const hint = mentor.openingHint(state);
    answer(state, hint.answer === true ? false : "no");
  },
  (state) => mentor.mentorAct(state, "openingLeave"),
]) {
  const state = newGame(LEVEL.VERY_HARD);
  phase(state, PHASE.SETUP);
  for (const id of [PHASE.P1, PHASE.P3, PHASE.P4]) phase(state, id);
  ok(engine.levelOf(state) === LEVEL.NORMAL, "the script is played at Normal");
  mentor.mentorAct(state, "skip");
  leave(state);
  ok(!opening(state).on && opening(state).ended === "left", "the script ends");
  ok(engine.levelOf(state) === LEVEL.VERY_HARD, "then the chosen level rules");
  ok(mentorHTML().includes("openingTold"), "leaving is told");
  mentor.mentorAct(state, "openingTold");
  if (state.walk?.prompt?.type !== PROMPT.BLOCKED)
    ok(!mentor.openingHint(state), "no more prepared answers");
  ok(
    /data-mentor=|data-phase=|Contesta a cada pregunta/.test(mentorHTML()),
    "the panel gives a way on",
  );
}
// The map belongs to the player too: what they have put on it during their action is not put there twice, and a step the
// board cannot take leaves it as it was. Both are said, for the player to look.
const NOT_TWICE = /lo has cambiado tú durante esta acción/;
const NOT_DONE = /no se ha podido apuntar lo que acabas de hacer/;
{
  const said = (state, words) =>
    state.log.some(({ text, news }) => news && words.test(text));
  const elves = (state) => engine.trackSteps(state, "elves");
  seedRandom(3);
  const byHand = play(LEVEL.NORMAL, false, "T1.3");
  const before = elves(byHand);
  engine.moveOnTrack(byHand, "elves", 1);
  playerAction(byHand, "by hand");
  ok(
    elves(byHand) === before - 1 && said(byHand, NOT_TWICE),
    "what the player wrote down is not written again",
  );
  ok(opening(byHand).on, "and the script goes on");
  seedRandom(3);
  const refused = play(LEVEL.NORMAL, false, "T2.4");
  // Osgiliath is empty since before the action began: there is nobody to take to Minas Tirith
  engine.setArmy(refused.map, "osgiliath", "gondor", {});
  opening(refused).mark = null;
  const board = JSON.stringify(refused.map);
  playerAction(refused, "refused");
  ok(
    JSON.stringify(refused.map) === board && said(refused, NOT_DONE),
    "a step the board cannot take changes nothing and is said",
  );
}
// The battle of the script, fought on the table: nothing waits for it any more, on the card and in the story.
{
  seedRandom(3);
  const state = play(LEVEL.NORMAL, true, "T5.3");
  playerAction(state, "fought");
  phase(state, PHASE.P5);
  followHints(state, "fought");
  const waits = () => mentor.openingStep(state)?.battle;
  const before = waits();
  engine.settledOnTable(state);
  ok(
    before && waits() === false && !state.map.battle,
    "a battle settled on the table no longer waits",
  );
  mentor.mentorAct(state, "botDone");
  ok(opening(state).on, "and the script goes on after it");
}
// A save in the middle of the script keeps its place.
{
  seedRandom(2);
  const state = newGame();
  phase(state, PHASE.SETUP);
  for (const id of [PHASE.P1, PHASE.P3, PHASE.P4]) phase(state, id);
  mentor.mentorAct(state, "skip");
  mentor.mentorAct(state, "openingNext");
  const loaded = engine.migrate(JSON.parse(JSON.stringify(state)));
  ok(
    JSON.stringify(opening(loaded)) === JSON.stringify(opening(state)) &&
      opening(loaded).beat === 1,
    "a save keeps the place in the script",
  );
}
console.log(
  fails ? fails + " failure(s)" : "The prepared opening plays as written.",
);
process.exit(fails ? 1 : 0);
