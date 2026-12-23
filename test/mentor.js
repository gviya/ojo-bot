// The learning game: whole games played by pressing, at random, the buttons the mentor's panel offers (drawn without a
// DOM), then the advice, the Hunt and the guided Fellowship move checked one by one. Fails when the panel leaves the
// player without a way on, breaks a rule, writes "undefined" or loses its memory in a save. Exit 1 on any failure.
import * as fakeWindow from "./load.js";
import { randomAnswer, rnd, seedRandom } from "./play.js";
const engine = fakeWindow.OJO,
  ui = fakeWindow.OJO_UI,
  mentor = fakeWindow.OJO_MENTOR,
  { PHASE, DIE_STATE, FP_STANCE, MINION_STATUS } = engine,
  { PHASE_ACTION, LESSONS, BRIEF, CONCEPTS } = fakeWindow;
const SEED = 5;
const GAMES = 32;
const TURNS = 4;
const MAX_PRESSES = 6000; // a game of TURNS turns ends well before this
const LEARNING = {
  dice: true,
  cards: true,
  tracker: true,
  wome: false,
  mentor: "full",
};
const SUSPECT = /\bundefined\b|\bNaN\b|\[object Object\]|\bnull\b/;
// Buttons that undo a step, ask again or enter Mordor: pressed now and then, so a game still goes forward.
const BACKWARD = new Set([
  "back",
  "cancel",
  "diceAgain",
  "swapSide",
  "enterMordor",
  "mordor",
  "askCompany",
  "openingBack",
  "openingLeave",
]);
const BACKWARD_CHANCE = 0.1;
const CHECKBOX_CHANCE = 0.3;
const FOLLOW_CHANCE = 0.98;
const SLEEPING_CHANCE = 0.5;
const WITHOUT_MAP = 3; // one game in this many is played without the app's map
let fails = 0;
const ok = (condition, message) => {
  if (!condition) fails++;
  if (!condition || process.argv.includes("-v"))
    console.log(condition ? "ok  " : "FAIL", message);
  return condition;
};
const pick = (items) => items[Math.floor(rnd() * items.length)];
// A change as the page makes it (ui/actions.js act): the tracker and the mentor follow the map, and the count of the turn
// is told.
function change(state, work) {
  const before = engine.boardFacts(state);
  work();
  engine.followMap(state, before);
  mentor.followCompany(state, before);
  mentor.tellTurns(state);
}
const stagesSeen = new Set();
function act(state, action, value) {
  change(state, () => mentor.mentorAct(state, action, value));
  if (state.mentor?.task) stagesSeen.add(state.mentor.task.stage);
}
// What the phase buttons do (ui/handlers.js onPhase, without the page).
const pressPhase = (state, id) =>
  change(state, () =>
    mentor.scripted(state, () => startFrom(state, id), { phase: id }),
  );
function startFrom(state, id) {
  const finishedBefore = state.walk?.done ? state.walk : null;
  if (id === PHASE_ACTION.NEXT_TURN) return engine.nextTurn(state);
  if (id === PHASE.P6) {
    state.phase = PHASE.P6;
    return engine.abandonWalk(state);
  }
  if (id === PHASE_ACTION.BATTLE_1) engine.startBattle(state, 1);
  else if (id === PHASE_ACTION.BATTLE_2) engine.startBattle(state, 2);
  else engine.startPhase(state, id);
  engine.afterWalk(state, finishedBefore);
}
// The prepared opening's own answer most of the time, so that its games follow the script for a while.
function answerOnce(state) {
  const hint = mentor.openingHint(state);
  const answer =
    hint && rnd() < FOLLOW_CHANCE ? hint.answer : randomAnswer(state);
  change(state, () =>
    mentor.scripted(state, () => fakeWindow.giveAnswer(state, answer), {
      answer,
    }),
  );
}
function answerWalk(state) {
  for (let guard = 0; state.walk && !state.walk.done && guard < 400; guard++)
    answerOnce(state);
  engine.afterWalk(state);
}
const unescapeHTML = (text) => text.replaceAll("&gt;", ">");
// What a list offers, without the line that asks to choose: [{value, words}].
function optionsOf(html, id) {
  const list = html.match(
    new RegExp('<select id="' + id + '"[^>]*>(.*?)</select>'),
  );
  return [
    ...(list?.[1] ?? "").matchAll(/<option value="([^"]+)"[^>]*>([^<]*)/g),
  ].map(([, value, words]) => ({ value: unescapeHTML(value), words }));
}
// The value of a button: its own, or one of the list it names. A nation that sleeps is chosen more often, so that waking
// it comes up.
function valueOf(html, own, from) {
  if (!from) return unescapeHTML(own);
  const options = optionsOf(html, from);
  if (!ok(options.length, "the list " + from + " has something to choose"))
    return "";
  const asleep = options.filter(({ words }) => words.includes("pasiva"));
  return pick(asleep.length && rnd() < SLEEPING_CHANCE ? asleep : options)
    .value;
}
// The panel's buttons: {action, value} for the mentor's, {deed, value} for the page's own and {phase} for a phase.
function controls(html) {
  const found = [];
  for (const [, action, value, from] of html.matchAll(
    /data-mentor="(\w+)" data-v="([^"]*)"(?: data-from="([^"]+)")?/g,
  ))
    found.push({ action, value: valueOf(html, value, from) });
  for (const [, deed, from] of html.matchAll(
    /data-turn="(\w+)"(?: data-from="([^"]+)")?/g,
  ))
    found.push({ deed, value: valueOf(html, "", from) });
  for (const [, phase] of html.matchAll(/data-phase="(\w+)"/g))
    found.push({ phase });
  return found;
}
// The rules the mentor must keep, checked before a button is pressed.
function checkLegal(state, { action, value }, tag) {
  const memory = mentor.mentorMemory(state),
    { fs } = state.board;
  if (action === "choose") {
    const [id, face] = value.split(".");
    if (id === mentor.OPTION.MOVE)
      ok(!fs.revealed, tag + " moves a revealed Fellowship");
    if (id === mentor.OPTION.HIDE)
      ok(fs.revealed, tag + " hides a hidden Fellowship");
    if (id === mentor.OPTION.SEPARATE)
      ok(!fs.mordor, tag + " separates a Companion in Mordor");
    if (id === mentor.OPTION.GANDALF)
      ok(
        memory.company.gandalf !== mentor.PLACE.WITH,
        tag + " brings Gandalf the White while the Grey is in the Fellowship",
      );
    if (id === mentor.OPTION.HIDE && face !== "character" && face !== "west")
      ok(memory.guide === "strider", tag + " hides with " + face);
    if (id === mentor.OPTION.PASS)
      ok(
        mentor.diceLeft(memory) < engine.botDice(state),
        tag + " passes without fewer dice",
      );
    else ok(memory.dice[face] > 0, tag + " pays with a die that is not there");
  }
  if (action === "ring")
    ok(
      !memory.ringUsed && memory.rings > 0 && !value.endsWith(">west"),
      tag + " uses an Elven Ring it may not use",
    );
}
// The memory survives a save: migrate gives back the same object.
function checkSave(state, tag) {
  const saved = JSON.parse(JSON.stringify(state));
  const loaded = engine.migrate(JSON.parse(JSON.stringify(state)));
  const memory = JSON.stringify(mentor.mentorMemory(saved));
  ok(
    JSON.stringify(mentor.mentorMemory(loaded)) === memory,
    tag + " the memory changes in a save: " + memory,
  );
}
// Whoever the mentor has put on the map stands in one of its regions, and nobody in two shapes.
function checkFigures(state, tag) {
  if (!engine.mapUsable(state)) return;
  const { chars, fellowship } = state.map;
  ok(
    [fellowship, ...Object.values(chars)].every((id) =>
      Object.hasOwn(fakeWindow.REGIONS, id),
    ),
    tag + " puts a figure nowhere: " + JSON.stringify(chars),
  );
  ok(
    !(chars.gandalf && chars.gandalfWhite) && !(chars.strider && chars.aragorn),
    tag + " has a Companion twice: " + JSON.stringify(chars),
  );
}
// What happens in a game besides the mentor's own buttons, so that every idea and stage comes up.
function shakeBoard(state) {
  const { board } = state;
  board.shadowVP = Math.floor(rnd() * 10);
  board.corruption = Math.floor(rnd() * 9);
  board.nations[pick(engine.FP_NATIONS)] = pick(Object.values(FP_STANCE));
  if (rnd() < 0.3) board.chars.witchKing = MINION_STATUS.IN_PLAY;
  if (rnd() < 0.2) board.fs.companions = Math.floor(rnd() * 8);
}
const titlesSeen = new Set();
// One press; false when there is nothing to press (the Ring is destroyed).
function press(state, tag) {
  if (state.walk && !state.walk.done && !mentor.inBattle(state)) {
    ok(
      /El Ojo está pensando|La partida preparada/.test(fakeWindow.mentorHTML()),
      tag + " says to answer while a walk is open",
    );
    answerWalk(state);
    return true;
  }
  if (engine.gameOver(state)) {
    ok(
      fakeWindow.mentorHTML() === "" &&
        fakeWindow.gameHTML().includes("La partida ha terminado"),
      tag + " a game somebody has won is over",
    );
    return false;
  }
  const html = fakeWindow.mentorHTML();
  const suspect = html.match(SUSPECT);
  ok(!suspect, tag + " the panel writes " + suspect?.[0]);
  const title = html.match(/id="mentorTitle" tabindex="-1">(.*?)<\/h3>/)?.[1];
  ok(title, tag + " the panel has no title");
  titlesSeen.add(title);
  if (title?.startsWith("¡Has destruido")) return false;
  // an open battle prompt is answered below the panel
  if (state.walk && !state.walk.done) {
    answerWalk(state);
    return true;
  }
  const checkboxes = html.matchAll(
    /data-mentor-check="(\w+)"(?: data-v="(\w+)")?/g,
  );
  for (const [, key, value] of checkboxes)
    if (rnd() < CHECKBOX_CHANCE) act(state, key, value);
  for (const [, id] of html.matchAll(/data-mentor-place="(\w+)"/g))
    if (rnd() < CHECKBOX_CHANCE)
      act(state, "place", id + "." + pick(Object.values(mentor.PLACE)));
  // a group that leaves the Fellowship needs somebody in it
  const { task } = state.mentor ?? {};
  if (
    task?.id === mentor.OPTION.SEPARATE &&
    task.stage === mentor.STAGE.DO &&
    !task.leaving.length
  )
    act(state, "leaves", pick(mentor.withFellowship(state.mentor)).id);
  const all = controls(fakeWindow.mentorHTML());
  const forward = all.filter(
    ({ action, deed }) => !BACKWARD.has(action ?? deed),
  );
  if (
    !ok(forward.length, tag + " leaves the player without a way on: " + title)
  )
    return false;
  const control = pick(rnd() < BACKWARD_CHANCE ? all : forward);
  checkLegal(state, control, tag);
  if (control.phase) pressPhase(state, control.phase);
  else if (control.deed)
    change(state, () => fakeWindow.turnAct(control.deed, control.value));
  else act(state, control.action, control.value);
  checkFigures(state, tag);
  // a battle is started from the walkthrough: the player's attack, or the bot's once its action is known
  const attacks =
    control.action === "choose" && control.value.startsWith("army");
  const attacked =
    control.phase === PHASE.P5 &&
    state.walk?.done &&
    state.walk.result === engine.WALK_RESULT.ACTION;
  if ((attacks || attacked) && rnd() < 0.5)
    pressPhase(state, PHASE_ACTION.BATTLE_1);
  checkSave(state, tag);
  return true;
}
function playLearningGame(number, level) {
  const state = engine.newState({ ...LEARNING, mentor: level });
  if (number % WITHOUT_MAP === 0) state.settings.map = engine.MAP_MODE.OFF;
  if (number % 2) mentor.prepareOpening(state);
  ui.setState(state);
  let turn = state.turn,
    presses = 0;
  while (state.turn <= TURNS && presses++ < MAX_PRESSES) {
    const tag = level + " game " + number + " T" + state.turn;
    if (!press(state, tag)) break;
    const { corruption, fs } = state.board;
    ok(corruption >= 0 && corruption <= 12, tag + " Corruption " + corruption);
    ok(fs.companions >= 0 && fs.progress >= 0, tag + " Fellowship numbers");
    if (state.turn !== turn) {
      turn = state.turn;
      if (!state.mentor?.opening?.on) shakeBoard(state);
    }
  }
  ok(presses < MAX_PRESSES, level + " game " + number + " never ends");
}
// Every lesson and idea can be shown: a lesson has what to do and why.
function checkTexts() {
  for (const [group, lessons] of Object.entries(LESSONS))
    for (const lesson of lessons)
      ok(
        lesson.title && lesson.do.length && lesson.why,
        group + " lesson says what to do and why: " + lesson.title,
      );
  for (const [group, brief] of Object.entries(BRIEF))
    ok(LESSONS[group] && brief.do.length, "brief " + group);
  const state = engine.newState(LEARNING);
  state.strategy = engine.STRATEGY.CORRUPTION;
  Object.assign(state.board, {
    corruption: 6,
    shadowVP: 6,
    fpVP: 1,
    rings: 1,
  });
  Object.assign(state.board.fs, {
    revealed: true,
    mordor: true,
    guideGollum: true,
  });
  state.board.nations.gondor = FP_STANCE.WAR;
  state.board.chars.saruman = MINION_STATUS.IN_PLAY;
  state.cards.table = ["sa009"];
  const told = new Set();
  const steps = [
    () => (state.strategy = engine.STRATEGY.MILITARY),
    () => (state.strategy = engine.STRATEGY.CORRUPTION),
    () => {
      state.board.fs.guideGollum = false;
      mentor.mentorAct(state, "place", "gandalf.fallen");
      mentor.mentorAct(state, "companyPlaced");
    },
    () =>
      Object.assign(state.board.chars, { gandalfWhite: true, aragorn: true }),
    () => mentor.mentorAct(state, "outcome", "siege"),
    () => mentor.mentorAct(state, "choose", "attack.armyMuster"),
  ];
  for (const step of steps) {
    step();
    let concept;
    while ((concept = mentor.newConcept(state, mentor.mentorMemory(state)))) {
      ok(concept.title && !told.has(concept.id), "idea " + concept.id);
      if (told.has(concept.id)) break;
      told.add(concept.id);
      mentor.mentorAct(state, "told", concept.id);
    }
  }
  ok(
    Object.keys(CONCEPTS).every((id) => told.has(id)),
    "every idea of CONCEPTS is told once: " +
      Object.keys(CONCEPTS).filter((id) => !told.has(id)),
  );
}
// What the player says after a battle: the points go to the tracker, and the idea is told again every time it is asked.
function checkOutcomes() {
  const state = engine.newState(LEARNING);
  for (const id of mentor.OUTCOMES.map((outcome) => outcome.id)) {
    mentor.mentorAct(state, "outcome", id);
    const concept = mentor.newConcept(state, mentor.mentorMemory(state));
    ok(id.startsWith(concept?.id), "the outcome " + id + " is explained");
    mentor.mentorAct(state, "told", concept.id);
  }
  ok(
    state.board.shadowVP === 3 && state.board.fpVP === 3,
    "a City is 1 point and a Stronghold 2, for whoever takes it",
  );
  mentor.mentorAct(state, "outcome", "lost2");
  ok(
    mentor.newConcept(state, mentor.mentorMemory(state))?.id === "lost",
    "an idea asked for is told again",
  );
}
// A Phase 5 in which the player holds `dice` and the bot `hunt` dice in the Hunt Box and `left` unused ones.
function actionPhase(
  dice,
  { hunt = 0, left = 3, board = {}, settings = {} } = {},
) {
  const state = engine.newState({ ...LEARNING, mentor: "tips", ...settings });
  state.phase = PHASE.P5;
  state.strategy = engine.STRATEGY.CORRUPTION;
  state.dice.hunt = hunt;
  state.dice.pool = Array.from({ length: left }, () => ({
    kind: engine.DIE_KIND.ACTION,
    status: DIE_STATE.AVAIL,
    face: engine.FACE.ARMY,
  }));
  Object.assign(state.board.fs, board.fs);
  Object.assign(state.board, { ...board, fs: state.board.fs });
  for (const [face, count] of Object.entries(dice))
    for (let i = 0; i < count; i++) mentor.mentorAct(state, "die", face + ".1");
  mentor.mentorAct(state, "diceDone");
  return state;
}
const bestOption = (state) =>
  mentor.adviceFor(state, mentor.mentorMemory(state))[0];
function checkAdvice() {
  const hidden = actionPhase({ character: 1, event: 1 }, { hunt: 1 });
  ok(bestOption(hidden).id === "move", "with one Hunt die, move");
  const hunted = actionPhase({ character: 1, muster: 1 }, { hunt: 2 });
  mentor.mentorAct(hunted, "choose", "move.character");
  mentor.mentorAct(hunted, "huntHits", "0");
  mentor.mentorAct(hunted, "done");
  ok(
    hunted.board.fs.progress === 1 &&
      hunted.mentor.fpHunt === 1 &&
      hunted.mentor.dice.character === 0 &&
      hunted.mentor.side === "shadow",
    "an unseen move advances the counter, spends the die and gives the bot the turn",
  );
  const revealed = actionPhase(
    { character: 1, muster: 2 },
    { hunt: 1, board: { fs: { revealed: true } } },
  );
  ok(bestOption(revealed).id === "hide", "a revealed Fellowship hides first");
  mentor.mentorAct(revealed, "choose", "hide.character");
  mentor.mentorAct(revealed, "done");
  ok(
    !revealed.board.fs.revealed && revealed.mentor.fpHunt === 0,
    "hiding puts no die in the Hunt Box",
  );
  const stuck = actionPhase(
    { event: 1, muster: 1 },
    { hunt: 1, board: { fs: { revealed: true } } },
  );
  ok(
    mentor.ringAdvice(stuck, stuck.mentor) === "event",
    "revealed with no Character die, it offers an Elven Ring",
  );
  mentor.mentorAct(stuck, "ring", "event>character");
  mentor.mentorAct(stuck, "ring", "muster>character");
  ok(
    stuck.mentor.dice.character === 1 &&
      stuck.mentor.rings === 2 &&
      stuck.board.rings === 1,
    "one Elven Ring a turn, and it goes to the Shadow",
  );
  const few = actionPhase({ event: 1 }, { left: 1 }),
    fewer = actionPhase({ event: 1 }, { left: 2 });
  const offersPass = (state) =>
    mentor
      .adviceFor(state, mentor.mentorMemory(state))
      .some(({ id }) => id === "pass");
  ok(
    !offersPass(few) && offersPass(fewer),
    "passing is offered only with fewer unused dice than the bot",
  );
}
const near = (a, b) => Math.abs(a - b) < 1e-9;
function checkHunt() {
  const state = actionPhase({ character: 2 }, { hunt: 2 });
  const memory = state.mentor;
  const foes = { stronghold: true, army: true, nazgul: false };
  ok(
    near(mentor.huntChance(state, memory), 1 - (5 / 6) ** 2) &&
      near(mentor.huntChance(state, memory, { foes }), 1 - (5 / 6) ** 4),
    "the odds of two dice, and with two rerolls",
  );
  memory.fpHunt = 1;
  ok(
    mentor.huntTarget(memory) === 5 &&
      near(mentor.huntChance(state, memory), 1 - (4 / 6) ** 2),
    "a second move is found with 5 or more",
  );
  memory.fpHunt = 6;
  ok(mentor.huntTarget(memory) === 2, "a 1 always fails");
  memory.fpHunt = 0;
  state.dice.hunt = 7;
  ok(engine.huntDice(state) === 5, "at most five Hunt dice");
}
// A move that is found: an Eye does as much damage as successes, the casualty takes its level, the Reveal icon resets
// the counter, and the extra tile of a Shadow Stronghold has a harmless Eye.
function checkDamage() {
  const state = actionPhase(
    { character: 1 },
    { hunt: 3, board: { corruption: 2, fs: { progress: 3 } } },
  );
  const then = (action, value) => act(state, action, value);
  then("choose", "move.character");
  then("huntHits", "3");
  then("reveal");
  then("tile", "eye");
  ok(state.mentor.task.damage === 3, "an Eye does the successes rolled");
  then("companion", "legolas.2");
  ok(
    state.board.fs.companions === 6 && state.board.corruption === 3,
    "a level 2 casualty leaves 1 of 3 as Corruption",
  );
  ok(state.mentor.task.stage === "revealed", "then the figure moves");
  then("extraTile");
  then("tile", "eye");
  ok(
    state.board.corruption === 3 && state.mentor.task.stage === "revealed",
    "the extra tile's Eye does nothing",
  );
  then("done");
  const { fs } = state.board;
  ok(
    fs.revealed && fs.progress === 0 && !fs.inFPSettlement,
    "revealed, with the counter at 0",
  );
}
// Gandalf the White needs a Minion that is or has been in play (an eliminated one counts) and the Grey out of the
// Fellowship, and Aragorn needs Strider on the map; a revealed Fellowship enters Mordor all the same, but is not declared (rulebook, pages 25 and 43).
function checkEntries() {
  const offers = (option, status, gone = []) => {
    const state = actionPhase({ west: 1 });
    state.board.chars.saruman = status;
    for (const where of gone) mentor.mentorAct(state, "place", where);
    mentor.mentorAct(state, "companyPlaced");
    return mentor
      .adviceFor(state, mentor.mentorMemory(state))
      .some(({ id }) => id === option);
  };
  const { AVAILABLE, ELIMINATED } = MINION_STATUS;
  ok(
    offers("gandalf", ELIMINATED, ["gandalf.fallen"]) &&
      offers("gandalf", ELIMINATED, ["gandalf.map"]) &&
      !offers("gandalf", AVAILABLE, ["gandalf.fallen"]) &&
      !offers("gandalf", ELIMINATED, ["legolas.map", "gimli.fallen"]) &&
      !offers("gandalf", ELIMINATED, ["gandalf.changed"]),
    "Gandalf the White is offered once a Minion has been in play, even if eliminated, and the Grey has left",
  );
  ok(
    offers("aragorn", AVAILABLE, ["strider.map"]) &&
      !offers("aragorn", AVAILABLE, ["strider.fallen"]) &&
      !offers("aragorn", AVAILABLE, ["gimli.map"]),
    "Aragorn is offered only with Strider on the map",
  );
}
// Phase 2, in the lesson where the player declares or enters Mordor: the buttons on the panel, of the mentor's own
// without the map and the page's with it.
const phase2 = (map) => {
  const state = engine.newState({ ...LEARNING, mentor: "tips", map });
  state.phase = PHASE.P2;
  return state;
};
function panel(state) {
  ui.setState(state);
  return fakeWindow.mentorHTML();
}
const offered = (state, actions) => {
  const html = panel(state);
  return actions
    .filter(
      (action) =>
        html.includes('data-mentor="' + action + '"') ||
        html.includes('data-turn="' + action + '"'),
    )
    .join();
};
function checkPhase2() {
  const { OFF, SUGGEST } = engine.MAP_MODE;
  const blind = phase2(OFF);
  const own = ["enterMordor", "declared"];
  ok(
    offered(blind, own) === "enterMordor,declared",
    "without the map both are offered",
  );
  blind.board.fs.revealed = true;
  ok(
    offered(blind, own) === "enterMordor",
    "a revealed Fellowship may enter Mordor but not declare",
  );
  blind.board.fs.revealed = false;
  blind.board.corruption = 5;
  act(blind, "declared");
  act(blind, "declared");
  ok(
    blind.board.corruption === 4 && !offered(blind, ["declared"]),
    "it is declared, and rests, once a turn",
  );
  blind.turn++;
  ok(offered(blind, ["declared"]) === "declared", "and again in the next");

  const state = phase2(SUGGEST);
  const page = ["declare", "mordor"];
  ok(
    !offered(state, page) && !offered(state, own),
    "in Rivendell, unhurt and with the counter at 0, there is nothing to declare",
  );
  state.board.fs.progress = 2;
  ok(offered(state, page) === "declare", "with the counter at 2 there is");
  ok(
    optionsOf(panel(state), "fs-declare").every(
      ({ value }) => engine.distance("rivendell", value) <= 2,
    ),
    "in the regions within reach",
  );
  change(state, () => fakeWindow.turnAct("declare", "goblinsGate"));
  ok(
    state.map.fellowship === "goblinsGate" &&
      state.board.fs.progress === 0 &&
      !offered(state, page) &&
      mentor
        .fellowshipAdvice(state)
        .includes("Ya has declarado la Comunidad este turno"),
    "the figure goes there, and it is not declared twice in a turn",
  );
  state.map.fellowship = "morannon";
  ok(offered(state, page) === "mordor", "from Morannon it may enter Mordor");
  state.board.fs.revealed = true;
  ok(offered(state, page) === "mordor", "revealed too");
}
// With the map in use a guided action ends on it: the card asks for the region or the nation, and the figure or the
// marker goes there.
function checkOnTheMap() {
  const hunted = actionPhase({ character: 2 }, { hunt: 2 });
  hunted.map.fellowship = "moria";
  hunted.map.armies.moria = { sauron: { regular: 1, nazgul: 1 } };
  act(hunted, "choose", "move.character");
  ok(
    Object.values(hunted.mentor.task.foes).join() === "true,true,true",
    "what the Shadow has in the figure's region is ticked",
  );
  act(hunted, "cancel");
  hunted.map.fellowship = "highPass";
  act(hunted, "choose", "move.character");
  ok(
    Object.values(hunted.mentor.task.foes).join() === "false,false,false",
    "and nothing where there is nothing",
  );

  const found = actionPhase({ character: 2 }, { hunt: 2 });
  const reveal = (region) => {
    act(found, "choose", "move.character");
    act(found, "huntHits", "1");
    act(found, "reveal");
    act(found, "tile", "0");
    const places = optionsOf(panel(found), "mt-where");
    act(found, "done", region);
    return places.map(({ value }) => value);
  };
  const near = reveal("trollshaws");
  ok(
    near.includes("trollshaws") && !near.includes("rivendell"),
    "revealed, it may not stay in a Stronghold of the player's",
  );
  const { fs } = found.board;
  ok(
    found.map.fellowship === "trollshaws" && fs.revealed && !fs.atStart,
    "the figure goes where the player says, and the tracker knows",
  );
  Object.assign(found.mentor, { side: mentor.SIDE.FP });
  fs.revealed = false;
  change(found, () => (found.map.fellowship = "bree"));
  reveal("bree");
  ok(
    found.map.fellowship === "bree" && fs.inFPSettlement,
    "revealed where it was, it is still in a Settlement of the player's",
  );
  ok(
    !/data-mentor="outcome"/.test(panel(found)),
    "the map tells of sieges and captures by itself",
  );

  // the group that leaves arrives where a nation sleeps
  const asleep = (id) => (state) =>
    mentor
      .taskChoices(state, state.mentor)
      .find((region) => engine.wokenIn(state, region) === id);
  const separate = (who) => {
    const state = actionPhase(
      { character: 1 },
      { board: { fs: { progress: 4 } } },
    );
    act(state, "choose", "separate.character");
    for (const id of who) act(state, "leaves", id);
    const region = asleep("north")(state);
    act(state, "done", region);
    return { state, region };
  };
  const awake = ({ board }) => board.nations.north === FP_STANCE.ACTIVE;
  const strider = separate(["strider", "legolas"]);
  ok(
    strider.state.map.chars.strider === strider.region &&
      strider.state.map.chars.legolas === strider.region &&
      strider.state.board.fs.companions === 5 &&
      awake(strider.state) &&
      !strider.state.mentor.task,
    "the group stands there, and Strider wakes the nation",
  );
  for (const [answer, wakes] of [
    ["north", true],
    ["", false],
  ]) {
    const { state } = separate(["legolas"]);
    ok(
      state.mentor.task?.stage === "wake" &&
        !awake(state) &&
        panel(state).includes("¿Se activa la Nación del Norte?"),
      "whether Legolas may wake it is on his card, so it is asked",
    );
    act(state, "done", answer);
    ok(
      awake(state) === wakes &&
        !state.mentor.task &&
        state.mentor.dice.character === 0 &&
        state.mentor.side === mentor.SIDE.SHADOW,
      "and the action is over with «" + (wakes ? "Sí" : "No") + "»",
    );
  }

  // Gandalf the White takes the Grey's place, or comes in Fangorn or in an Elven Stronghold
  const gandalf = (place, region) => {
    const state = actionPhase({ west: 1 });
    state.board.chars.saruman = MINION_STATUS.IN_PLAY;
    act(state, "place", "gandalf." + place);
    act(state, "companyPlaced");
    act(state, "guide", "strider");
    if (region) state.map.chars.gandalf = region;
    act(state, "choose", "gandalf.west");
    return state;
  };
  const fallen = gandalf("fallen");
  const places = optionsOf(panel(fallen), "mt-where").map(({ value }) => value);
  ok(
    ["fangorn", "greyHavens", "lorien", "rivendell", "woodlandRealm"].join() ===
      places.toSorted().join(),
    "Gandalf the White comes in Fangorn or in an Elven Stronghold: " + places,
  );
  act(fallen, "done", "lorien");
  ok(fallen.map.chars.gandalfWhite === "lorien", "where the player says");
  const standing = gandalf("map", "edoras");
  ok(
    !optionsOf(panel(standing), "mt-where").length,
    "with the Grey on the map nothing is asked",
  );
  act(standing, "done");
  ok(
    standing.map.chars.gandalfWhite === "edoras" &&
      !("gandalf" in standing.map.chars) &&
      standing.board.chars.gandalfWhite,
    "he takes the Grey's place",
  );

  const heir = actionPhase({ west: 1 });
  act(heir, "place", "strider.map");
  act(heir, "companyPlaced");
  heir.map.chars.strider = "minasTirith";
  act(heir, "choose", "aragorn.west");
  act(heir, "done");
  ok(
    heir.map.chars.aragorn === "minasTirith" && !("strider" in heir.map.chars),
    "Aragorn stands where Strider was",
  );

  const politics = actionPhase({ muster: 1 });
  act(politics, "choose", "politics.muster");
  const boxes = engine.trackSteps(politics, "rohan");
  act(politics, "done", "rohan");
  ok(
    engine.trackSteps(politics, "rohan") === boxes - 1,
    "the nation chosen advances a box",
  );
}
// The mentor knows the Companions by name, and follows the figures the player moves in the Map window.
function checkFigureChanges() {
  const state = actionPhase({ character: 1 });
  const place = (key, region) =>
    change(state, () => (state.map.chars[key] = region));
  const remove = (key) => change(state, () => delete state.map.chars[key]);
  const { board, mentor: memory } = state;
  place("legolas", "lorien");
  ok(
    memory.company.legolas === "map" && board.fs.companions === 6,
    "a Companion put on the map has left the Fellowship",
  );
  place("legolas", "parthCelebrant");
  ok(board.fs.companions === 6, "moving him changes nothing");
  remove("legolas");
  ok(
    memory.company.legolas === "fallen" && board.fs.companions === 6,
    "gone from the map, he has fallen",
  );
  place("gandalf", "edoras");
  ok(
    board.fs.companions === 5 &&
      panel(state).includes("Elige un nuevo Guía") &&
      !panel(state).includes("¿Dónde está cada Compañero?"),
    "when it is the Guide the mentor asks for another, and not where everybody is",
  );
  change(state, () => {
    delete state.map.chars.gandalf;
    state.map.chars.gandalfWhite = "edoras";
  });
  ok(
    memory.company.gandalf === "changed" && board.fs.companions === 5,
    "Gandalf the White on the map is the Grey no more",
  );
  place("gimli", "erebor");
  change(state, () => {
    delete state.map.chars.gimli;
    mentor.companionBack(state, "gimli");
  });
  ok(
    memory.company.gimli === "with" && board.fs.companions === 5,
    "taken back as a mistake, he never left",
  );

  const alone = engine.newState({ ...LEARNING, mentor: "off" });
  change(alone, () => (alone.map.chars.legolas = "lorien"));
  ok(!alone.mentor, "without the mentor there is nothing to follow");
  const blind = actionPhase(
    { character: 1 },
    { settings: { map: engine.MAP_MODE.OFF } },
  );
  change(blind, () => (blind.map.chars.legolas = "lorien"));
  ok(
    blind.mentor.company.legolas === "with",
    "nor on a map that is not in use",
  );
}
// A walk that has ended, without answering its questions.
function finished(state, result, start) {
  start();
  Object.assign(state.walk, { prompt: null, done: true, result });
}
// The player's attack: the way to the battle comes first, and one fought on the table counts all the same.
function checkAttack() {
  const attack = (settings) => {
    const state = actionPhase({ armyMuster: 2 }, { settings });
    engine.setArmy(state.map, "dimrillDale", "sauron", { regular: 2 });
    state.board.nations.elves = FP_STANCE.WAR;
    act(state, "choose", "attack.armyMuster");
    return state;
  };
  const blind = attack({ map: engine.MAP_MODE.OFF });
  let html = panel(blind);
  ok(
    html.includes('data-phase="' + PHASE_ACTION.BATTLE_1 + '"') &&
      html.includes('data-mentor="outcome"'),
    "without the map the attack goes to the Battle page, and its outcome is told",
  );
  const state = attack();
  html = panel(state);
  ok(
    html.includes('data-form="' + fakeWindow.MAP_FORM.ATTACK + '"') &&
      !html.includes("data-phase="),
    "with it the player says on the map who attacks whom",
  );
  engine.noteBattle(state.map, { attacker: "lorien", defender: "dimrillDale" });
  html = panel(state);
  ok(
    html.includes("A la batalla") &&
      html.includes('data-phase="' + PHASE_ACTION.BATTLE_1 + '"'),
    "once it is noted, the button starts it",
  );
  const { sauron } = state.board.nations;
  act(state, "done");
  ok(
    !state.map.battle &&
      state.board.nations.sauron === sauron - 1 &&
      state.mentor.side === mentor.SIDE.SHADOW,
    "fought on the table, the nation attacked advances and nothing is left waiting",
  );

  // The bot's, noted when its action ended in it
  const attacked = () => {
    const game = actionPhase({ character: 1 });
    engine.setArmy(game.map, "dimrillDale", "sauron", { regular: 2 });
    game.board.nations.sauron = 0;
    game.mentor.side = mentor.SIDE.SHADOW;
    finished(game, engine.WALK_RESULT.ACTION, () =>
      engine.startPhase(game, PHASE.P5),
    );
    engine.noteBattle(game.map, {
      attacker: "dimrillDale",
      defender: "lorien",
    });
    return game;
  };
  const game = attacked();
  html = panel(game);
  ok(
    html.includes("Te ha atacado") &&
      html.includes('data-phase="' + PHASE_ACTION.BATTLE_1 + '"'),
    "The bot's attack asks for the battle",
  );
  ok(
    /Hay una batalla/.test(fakeWindow.nextStepHTML()) &&
      fakeWindow.nextStepHTML().includes('data-turn="fought"'),
    "and so does the card below, with its way out",
  );
  change(game, () => fakeWindow.turnAct("fought"));
  html = panel(game);
  ok(
    !html.includes("Te ha atacado") &&
      html.includes("El Ojo ha actuado") &&
      html.includes('data-mentor="botDone"') &&
      !game.map.battle &&
      game.board.nations.elves === FP_STANCE.ACTIVE,
    "fought on the table, there is only its action left to copy",
  );
  const quick = attacked();
  act(quick, "botDone");
  ok(
    !quick.map.battle && quick.mentor.side === mentor.SIDE.FP,
    "«Hecho» says the same",
  );
  const left = attacked();
  change(left, () => engine.abandonWalk(left));
  ok(
    panel(left).includes("Hay una batalla"),
    "a battle still noted is not forgotten when its walk is cancelled",
  );
}
// What Phase 5 waits for before the game goes on.
function checkWaits() {
  const { WAITS, waitsFor } = mentor;
  const state = actionPhase({ character: 1 });
  ok(waitsFor(state) === null, "nothing on the player's turn");
  act(state, "diceAgain");
  ok(waitsFor(state) === WAITS.DICE, "their dice");
  act(state, "diceDone");
  act(state, "choose", "skip.character");
  ok(waitsFor(state) === WAITS.TASK, "the action being guided");
  act(state, "done");
  ok(waitsFor(state) === null, "nothing on the bot's turn");
  finished(state, engine.WALK_RESULT.ACTION, () =>
    engine.startPhase(state, PHASE.P5),
  );
  ok(waitsFor(state) === WAITS.ACTION, "what the bot has done");
  finished(state, engine.WALK_RESULT.END, () => engine.startBattle(state, 1));
  ok(waitsFor(state) === WAITS.BATTLE, "what its battle has left");
  state.mentor.side = mentor.SIDE.FP;
  ok(waitsFor(state) === null, "not the player's own");
}
// A siege is told as soon as the map shows one, but for the prepared opening's, which has its own words.
function checkSiege() {
  const state = engine.newState(LEARNING);
  const told = () =>
    mentor.newConcept(state, mentor.mentorMemory(state))?.id === "siege";
  ok(!told(), "no siege at the start");
  engine.setArmy(state.map, engine.keepOf("lorien"), "elves", { elite: 2 });
  engine.setArmy(state.map, "lorien", "elves", {});
  engine.setArmy(state.map, "lorien", "sauron", { regular: 4 });
  ok(told(), "the first one on the map is explained");
  state.settings.map = engine.MAP_MODE.OFF;
  ok(!told(), "not on a map that is not in use");
  state.settings.map = engine.MAP_MODE.SUGGEST;
  mentor.prepareOpening(state);
  ok(!told(), "nor in the prepared opening");
}
// The Guide: when the last one falls or leaves the player is asked for another of the highest level, who may still help
// with the rest of the damage; with nobody left it is Gollum; a number changed on the tracker asks who has left.
function checkGuide() {
  const state = actionPhase({ character: 2, muster: 1 }, { hunt: 4 });
  const act = (action, value) => mentor.mentorAct(state, action, value);
  const shows = (text) => {
    ui.setState(state);
    return fakeWindow.mentorHTML().includes(text);
  };
  act("choose", "move.character");
  act("huntHits", "4");
  act("tile", "eye");
  act("companion", "gandalf.3");
  ok(
    state.mentor.task.stage === "damage" &&
      state.mentor.task.damage === 1 &&
      state.board.corruption === 0 &&
      shows("Elige un nuevo Guía"),
    "a fallen Guide is replaced before the rest of the damage is paid",
  );
  act("guide", "gimli");
  ok(state.mentor.guide === "", "a Companion of a lower level is refused");
  act("guide", "strider");
  act("corruption");
  act("done");
  ok(
    state.mentor.guide === "strider" &&
      state.board.corruption === 1 &&
      state.board.fs.companions === 6,
    "Strider takes over",
  );
  state.mentor.side = mentor.SIDE.FP;
  state.board.fs.revealed = true;
  ok(
    bestOption(state).id === "hide" && bestOption(state).faces[0] === "muster",
    "with Strider as the Guide any die hides the Fellowship, the Character one last",
  );
  state.board.fs.revealed = false;
  act("choose", "separate.character");
  ok(!shows('data-mentor="done"'), "nobody chosen, nobody leaves");
  act("leaves", "strider");
  act("leaves", "merry");
  act("done");
  ok(
    state.board.fs.companions === 4 &&
      state.mentor.company.merry === "map" &&
      shows("Elige un nuevo Guía") &&
      shows("Legolas") &&
      !shows("Cambiar a Meriadoc"),
    "separating the Guide asks for another",
  );
  state.board.fs.companions = 0;
  ok(
    shows("¿Dónde está cada Compañero?"),
    "a number changed on the tracker asks who has left",
  );
  for (const id of ["legolas", "gimli", "boromir", "pippin"])
    act("place", id + ".map");
  act("companyPlaced");
  ok(
    state.board.fs.guideGollum && !shows("Elige un nuevo Guía"),
    "with nobody left the Guide is Gollum",
  );
}
function checkMordor() {
  const state = actionPhase({ character: 5 }, { hunt: 2, left: 0 });
  mentor.mentorAct(state, "enterMordor");
  const step = (tile, icon) => {
    mentor.mentorAct(state, "choose", "move.character");
    if (icon) mentor.mentorAct(state, icon);
    mentor.mentorAct(state, "tile", tile);
    if (state.mentor.task.stage === "damage")
      mentor.mentorAct(state, "corruption");
    mentor.mentorAct(state, "done");
  };
  step("0");
  step("eye");
  ok(
    state.board.fs.mordorStep === 2 && state.board.corruption === 3,
    "an Eye in Mordor counts every die in the Hunt Box, the player's too",
  );
  step("0", "stop");
  ok(state.board.fs.mordorStep === 2, "the Stop icon keeps the figure still");
  step("-2");
  ok(state.board.corruption === 1, "a negative tile heals");
  state.board.fs.mordorStep = 4;
  step("1");
  ui.setState(state);
  ok(
    fakeWindow.gameHTML().includes("ha destruido el Anillo") &&
      fakeWindow.mentorHTML() === "",
    "the fifth step destroys the Ring and the mentor has nothing more to say",
  );
  state.board.corruption = 12;
  ok(
    fakeWindow.gameHTML().includes("La Sombra gana la partida"),
    "not with 12 Corruption",
  );
}
// Damage the player cannot take as Corruption is never advised, and neither is a casualty with no Companions.
function checkDamageAdvice() {
  const state = engine.newState(LEARNING);
  const advice = (corruption, damage, companions) => {
    state.board.corruption = corruption;
    state.board.fs.companions = companions;
    return mentor.damageAdvice(state, damage).choice;
  };
  ok(advice(0, 1, 7) === "ring", "1 damage early: Corruption");
  ok(advice(10, 2, 1) === "companion", "never 12 Corruption by choice");
  ok(advice(10, 2, 0) === "ring", "no Companion left to lose");
}
// An old save, a broken memory and a level that does not exist.
function checkMigration() {
  const save = JSON.parse(JSON.stringify(engine.newState({ wome: false })));
  delete save.settings.mentor;
  delete save.mentor;
  const loaded = engine.migrate(save);
  ok(
    loaded.settings.mentor === "off" && loaded.mentor === null,
    "an older save has no mentor",
  );
  ui.setState(loaded);
  ok(fakeWindow.mentorHTML() === "", "and shows no panel");
  const broken = JSON.parse(JSON.stringify(engine.newState(LEARNING)));
  broken.mentor = {
    turn: 1,
    rings: "<b>",
    dice: { character: 99, west: "x" },
    task: { id: "<i>", stage: "roll" },
    seen: { "<u>": 1, p1: 1 },
  };
  const cleaned = engine.migrate(broken).mentor;
  ok(
    cleaned.rings === 0 &&
      cleaned.dice.character === 6 &&
      cleaned.dice.west === 0 &&
      cleaned.task === null &&
      Object.keys(cleaned.seen).join() === "p1",
    "a broken memory is cleaned",
  );
}

seedRandom(SEED);
for (let number = 1; number <= GAMES; number++)
  playLearningGame(number, number % 4 ? "full" : "tips");
checkTexts();
checkOutcomes();
checkAdvice();
checkHunt();
checkDamage();
checkEntries();
checkPhase2();
checkOnTheMap();
checkFigureChanges();
checkAttack();
checkWaits();
checkSiege();
checkGuide();
checkMordor();
checkDamageAdvice();
checkMigration();
// a rare stage may not come up in the games above, but the checks one by one go through it
ok(
  Object.values(mentor.STAGE).every((stage) => stagesSeen.has(stage)),
  "every stage of an action is met: " + [...stagesSeen].join(", "),
);
console.log(
  fails
    ? fails + " failure(s)"
    : "all mentor checks passed (" + titlesSeen.size + " different cards)",
);
process.exit(fails ? 1 : 0);
