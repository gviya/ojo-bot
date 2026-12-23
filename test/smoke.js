// Browser smoke test: boots the built page, plays through a turn with every option on,
// checks that a double-click answers one prompt, that a dialog a double-click opens drops its second click, and that
// the battle form keeps its ticks across a re-render, exercises the tracker triggers, the table-card list, the die tap, undo and every modal, then a 360px touch screen
// (the Tools menu, no sideways scroll). axe-core runs on every screen and modal, and on the Map window with a form open. Fails on any page error or a serious
// axe violation.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { AxeBuilder } from "@axe-core/playwright";
import {
  SEL,
  VIEWPORT,
  WAIT_FOR_UNCAUGHT_MS,
  MAX_PHASE5_WALKS,
  brokenAutosave,
  launchBuiltPage,
  openFromToolsMenu,
  openTool,
  startGameWithEverythingOn,
  readState,
  scrollsSideways,
  answerAll,
} from "./browser.js";
// The errors this script raises on purpose, and the console line the app prints when it falls back to the setup screen.
const DELIBERATE_ERROR =
  /smoke: deliberate|no se pudo mostrar la partida guardada/;
const BUILD_TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\dZ$/; // what build.js defines OJO_BUILT as
const COMMIT = /^[0-9a-f]{7,40}(-dirty)?$/; // OJO_COMMIT: build.js runs in a git checkout here, so it is never null
const AXE_FAILING_IMPACTS = ["serious", "critical"]; // axe-core violations that fail the run
const debugFailures = [];
// axe-core over the page as it stands; a serious or critical violation fails the run.
async function axeCheck(page, what) {
  // a prompt fades in; its colors are measured once it is fully drawn (a button's transition that a later change cuts
  // short ends too: its promise rejects, and that is not a failure)
  await page.evaluate(() =>
    Promise.all(
      window.document
        .getAnimations()
        .map((animation) => animation.finished.catch(() => null)),
    ),
  );
  // a class that sets a display would draw what the hidden attribute hides
  const drawn = await page.evaluate(() =>
    [...window.document.querySelectorAll("[hidden]")]
      .filter((element) => element.getClientRects().length)
      .map((element) => element.id || element.className),
  );
  if (drawn.length)
    debugFailures.push(what + ": hidden but drawn: " + drawn.join(", "));
  const { violations } = await new AxeBuilder({ page }).analyze();
  const failing = violations.filter((violation) =>
    AXE_FAILING_IMPACTS.includes(violation.impact),
  );
  console.log(
    "axe " + what + ":",
    violations.length ? violations.map((v) => v.id).join(", ") : "clean",
  );
  for (const violation of failing)
    debugFailures.push(
      "axe " +
        what +
        ": " +
        violation.id +
        " (" +
        violation.impact +
        ") at " +
        violation.nodes.map((node) => node.target.join(" ")).join("; "),
    );
}
const debugLog = async (page) =>
  JSON.parse(await page.inputValue(SEL.DEBUG_TEXT));
const usable = (state, status) =>
  state.dice.pool.filter((die) => die.status === status).length;
const undoDepth = (page) => page.evaluate(() => window.OJOUI.history.length);
// A double-click on an answer answers that prompt only. The first click re-renders, so the second one lands on
// whatever is under the pointer; that is sent straight to the next prompt's first button (or, when the walk ended, the
// first phase button), as a click with detail 2, so the check does not depend on where the layout puts it.
// The second half of a double-click (a press with click count 2) at a point of the page.
async function secondClickAt(page, x, y) {
  await page.mouse.move(x, y);
  await page.mouse.down({ clickCount: 2 });
  await page.mouse.up({ clickCount: 2 });
}
async function secondClickOn(page, handle) {
  const box = await handle.boundingBox();
  await secondClickAt(page, box.x + box.width / 2, box.y + box.height / 2);
}
async function checkDoubleClickAnswersOnce(page) {
  const button = await page.$(SEL.ANSWER_BUTTONS);
  if (!button) {
    debugFailures.push("no prompt to double-click");
    return;
  }
  const before = await undoDepth(page);
  await button.click();
  const next =
    (await page.$(SEL.ANSWER_BUTTONS)) ||
    (await page.$(".phasebar [data-phase]"));
  await secondClickOn(page, next);
  const after = await undoDepth(page);
  console.log("double-click on an answer: undo steps", before, "→", after);
  if (after !== before + 1)
    debugFailures.push(
      "a double-click on an answer recorded " + (after - before) + " answers",
    );
}

// The New game screen offers a full game first, and each way to play shows its own options only.
async function checkWaysToPlay(page) {
  const shown = {};
  for (const kind of ["learn", "custom", "full"]) {
    await page.check(SEL.option(kind));
    await axeCheck(page, "setup screen, " + kind);
    shown[kind] = await page.evaluate(() =>
      ["opening", "dice", "cards", "tracker", "wome"].filter(
        (id) => window.document.querySelector("#opt-" + id).offsetParent,
      ),
    );
  }
  console.log("ways to play:", JSON.stringify(shown));
  if (
    JSON.stringify(shown) !==
    '{"learn":["opening"],"custom":["dice","cards","tracker","wome"],"full":["wome"]}'
  )
    debugFailures.push("the New game screen shows the wrong options");
}
async function newGameWithEverythingOn(page) {
  const first = await page.isChecked(SEL.option("full"));
  if (!first) debugFailures.push("a full game is not what is offered first");
  await checkWaysToPlay(page);
  await startGameWithEverythingOn(page);
  await page.click(SEL.phase("setup"));
  await answerAll(page);
  let state = await readState(page);
  console.log("strategy:", state.strategy, "phase:", state.phase);
  await page.click(SEL.phase("p1"));
  await answerAll(page);
  state = await readState(page);
  console.log(
    "after p1: hand",
    state.cards.hand.length,
    "dice",
    state.dice.pool.length,
    "phase",
    state.phase,
  );
  // one press takes the bot through the rest of the phases before the actions
  await page.click(SEL.phase(state.strategy === "corruption" ? "p2" : "p3"));
  await answerAll(page);
  await axeCheck(page, "game screen");
  state = await readState(page);
  if (state.phase !== "p5")
    debugFailures.push("the phases before the actions stop at " + state.phase);
  console.log(
    "after p4: hunt",
    state.dice.hunt,
    "avail",
    usable(state, "avail"),
    "phase",
    state.phase,
  );
}
// The player tells their dice, chooses one and goes back to counting them: the card offers what the die pays for.
async function exercisePlayerDice(page) {
  await page.click("[data-dice-edit]");
  await axeCheck(page, "the player's dice being told");
  for (let n = 0; n < 3; n++)
    await page.click('[data-fp-die="muster"][data-d="1"]');
  await page.click('[data-fp-die="character"][data-d="1"]');
  await page.click('[data-turn="faces"]');
  await page.click('[data-turn="die"][data-d="muster"]');
  await axeCheck(page, "the player's turn, with a die chosen");
  const recruits = await page.isVisible('[data-form="muster"]');
  const attacks = await page.isVisible('[data-form="attack"]');
  console.log("a Muster die: recruits", recruits, "| attacks", attacks);
  if (!recruits || attacks) debugFailures.push("what the player's die allows");
  await page.click("[data-dice-edit]");
  await page.click('[data-turn="count"]');
}
// The player's turn on the card that says what comes next: moving the Fellowship makes the bot hunt it and puts the focus
// on the roll, the damage is noted there, and ending the action costs a die and gives the bot its turn.
async function playPlayersTurn(page) {
  const before = await readState(page);
  await page.focus(SEL.turn("move"));
  await page.keyboard.press("Enter");
  const focus = await page.evaluate(() => window.document.activeElement?.id);
  await page.evaluate(() => {
    window.OJOUI.act(
      () => {
        const { search } = window.OJOUI.state.turns;
        Object.assign(search, { rolls: [2, 6], target: 6, hits: 1, eye: 1 });
      },
      { action: "smokeHunt" },
    );
  });
  await axeCheck(page, "the player's turn, with the Hunt");
  await exercisePlayerDice(page);
  await page.click('[data-turn-step="corruption"][data-d="1"]');
  const kept = await page.evaluate(
    () => window.document.activeElement?.dataset.turnStep,
  );
  const moved = await readState(page);
  await page.click(SEL.phase("p5"));
  const after = await readState(page);
  console.log(
    "the player's turn: focus",
    focus,
    "| Progress",
    moved.board.fs.progress,
    "| Corruption",
    moved.board.corruption,
    "| dice",
    before.turns.dice,
    "→",
    after.turns.dice,
  );
  if (
    focus !== "h-search" ||
    kept !== "corruption" ||
    moved.board.fs.progress !== 1 ||
    moved.board.corruption !== before.board.corruption + 1 ||
    after.turns.dice !== before.turns.dice - 1 ||
    after.turns.inHunt !== 1
  )
    debugFailures.push("the player's turn is not kept as it should");
  await answerAll(page);
}
// A double-click on a die, then Phase 5 walks until the Phase 6 button appears (bounded); the first walk's first answer
// is a double-click.
async function playPhase5UntilPhase6(page) {
  await checkDoubleClickOnADie(page);
  for (let i = 0; i < MAX_PHASE5_WALKS; i++) {
    const phase5Btn = await page.$(SEL.phase("p5"));
    if (!phase5Btn) break;
    await phase5Btn.click();
    if (i === 0) await checkDoubleClickAnswersOnce(page);
    await answerAll(page);
  }
  const state = await readState(page);
  console.log(
    "phase 5 done: avail",
    usable(state, "avail"),
    "reserved",
    usable(state, "reserved"),
    "log",
    state.log.length,
  );
}
// The battle form keeps a tick across a re-render (a tracker change and its Undo) until it is submitted.
async function playBattle(page) {
  const fold = await page.$(SEL.OTHER_BATTLE);
  if (fold) await fold.click();
  await page.click(SEL.phase("battle1"));
  if (await page.$(SEL.BATTLE_FORM_OK)) {
    await page.check(SEL.BATTLE_NEAR_MORIA);
    await page.click(SEL.RINGS_INCREASE);
    const afterChange = await page.isChecked(SEL.BATTLE_NEAR_MORIA);
    await page.click(SEL.UNDO);
    const afterUndo = await page.isChecked(SEL.BATTLE_NEAR_MORIA);
    console.log(
      "battle form tick after a tracker change:",
      afterChange,
      "after its Undo:",
      afterUndo,
    );
    if (!afterChange || !afterUndo)
      debugFailures.push("a re-render cleared the unsubmitted battle form");
  } else debugFailures.push("the battle did not open the battle form");
  await answerAll(page);
}
// Put Saruman in play with Wormtongue + Palantír on the table, set him to eliminated → auto-discards; Gondor to war →
// ask dialog for Threats and Promises; the Declared button → ask dialog for Flocks of Crebain (a failure if it is missing).
async function exerciseTrackerTriggers(page) {
  await page.evaluate(() => {
    const engine = window.OJO;
    window.OJOUI.act(() => {
      const state = window.OJOUI.state;
      const onTable = [
        engine.CARD.WORMTONGUE,
        engine.CARD.PALANTIR,
        engine.CARD.THREATS_AND_PROMISES,
        engine.CARD.FLOCKS_OF_CREBAIN,
      ];
      state.board.chars.saruman = engine.MINION_STATUS.IN_PLAY;
      state.cards.table.push(...onTable);
      state.cards.discards.C = state.cards.discards.C.filter(
        (id) => !onTable.includes(id),
      );
    });
  });
  await page.click(SEL.trackGroup("characters"));
  await page.click(SEL.trackGroup("fp"));
  await page.selectOption(SEL.TRACKER_SARUMAN, "eliminated");
  if (!(await page.isVisible(SEL.TRACKER_GONDOR)))
    debugFailures.push("a group of the tracker folds when something changes");
  let state = await readState(page);
  console.log(
    "after Saruman eliminated: table",
    JSON.stringify(state.cards.table),
  );
  await page.selectOption(SEL.TRACKER_GONDOR, "war"); // Threats and Promises: active→war asks
  const askDialog = await page.$(SEL.MODAL);
  console.log(
    "ask dialog open:",
    !!askDialog,
    askDialog ? await page.textContent(SEL.MODAL_TITLE) : "",
  );
  if (askDialog) await page.click(SEL.ASK_OK);
  state = await readState(page);
  console.log("after answer: table", JSON.stringify(state.cards.table));
  await axeCheck(page, "tracker with the Declared row");
  await page.click(SEL.TRACKER_DECLARED);
  const flocksDialog = await page.$(SEL.MODAL);
  const flocksTitle = flocksDialog
    ? await page.textContent(SEL.MODAL_TITLE)
    : "none";
  console.log("Flocks ask:", flocksTitle);
  if (!/Bandadas de Crebain/.test(flocksTitle))
    debugFailures.push(
      "the Declared button did not ask about Flocks of Crebain",
    );
  // «Agotados por el Dolor y la Fatiga», when the bot has played it in this game, asks the same after it
  while (await page.$(SEL.MODAL)) await page.click(SEL.ASK_NO);
}
// A double-click on a die: the first click opens "Mark this die as used?"; the second, on the dialog's backdrop or on
// its Mark as used button, is dropped, so the dialog stays open and the die unspent until a click of its own. The
// die is then marked by a single click and the marking undone.
async function checkDoubleClickOnADie(page) {
  const spend = await page.$(SEL.DIE_SPEND);
  if (!spend) {
    debugFailures.push("no available die to double-click");
    return;
  }
  const availBefore = usable(await readState(page), "avail");
  await spend.click();
  const onBackdrop = await page.evaluate(
    () => window.document.elementFromPoint(4, 4)?.id === "modal",
  );
  await secondClickAt(page, 4, 4);
  const openAfterBackdrop = !!(await page.$(SEL.MODAL));
  if (!openAfterBackdrop) await (await page.$(SEL.DIE_SPEND)).click();
  await secondClickOn(page, await page.$(SEL.ASK_OK));
  const openAfterButton = !!(await page.$(SEL.MODAL));
  const availAfter = usable(await readState(page), "avail");
  console.log(
    "double-click on a die: backdrop hit",
    onBackdrop,
    "dialog open after the backdrop",
    openAfterBackdrop,
    "after the button",
    openAfterButton,
    "available dice",
    availBefore,
    "→",
    availAfter,
  );
  if (!onBackdrop || !openAfterBackdrop || !openAfterButton)
    debugFailures.push(
      "the second click of a double-click on a die closed or answered its dialog",
    );
  if (availAfter !== availBefore)
    debugFailures.push("the second click of a double-click spent the die");
  if (await page.$(SEL.MODAL)) {
    await page.click(SEL.ASK_OK);
    await page.click(SEL.UNDO);
  }
}
// Table card details and reminder, the die tap, undo, every modal, and a walk from another start point.
async function exerciseTableCardsDiceUndoAndModals(page) {
  const detailsBtn = await page.$(SEL.TABLE_CARD_DETAILS);
  if (detailsBtn) {
    await detailsBtn.click();
    console.log(
      "details shown:",
      !!(await page.$(SEL.TABLE_CARD_SHOWN)),
      "reminder:",
      !!(await page.$(SEL.TABLE_CARD_REMINDER)),
    );
  }
  const spend = await page.$(SEL.DIE_SPEND);
  if (spend) {
    await spend.click();
    await page.click(SEL.ASK_OK);
  }
  await page.click(SEL.UNDO);
  for (const modal of [
    "glossary",
    "guide",
    "components",
    "map",
    "flow",
    "rules",
    "calc",
    "save",
    "settings",
    "help",
  ]) {
    await openTool(page, modal);
    await axeCheck(page, modal + " modal");
    if (modal === "map") {
      await page.selectOption("#map-region", "osgiliath");
      await page.click('[data-map-form="move"]');
      await axeCheck(page, "map modal with the move form");
      // with the move form open, tapping a region on the board picks where the troops go; the button says what it does
      await page.click('[data-map-pick="how"][data-id="part"]');
      await page.click('[data-map-count="gondor.regular"][data-d="1"]');
      await page.dispatchEvent('g[data-map-region="minasTirith"]', "click");
      const moveWords = await page.textContent('[data-map-do="move"]');
      await page.click('[data-map-do="move"]');
      const movedTo = await page.textContent("#map-name");
      const moveDone = await page.textContent(".mapDone");
      console.log("moved by tapping the board:", moveWords, "|", movedTo);
      if (
        moveWords !== "Mover 1 Regular a Minas Tirith" ||
        movedTo !== "Minas Tirith" ||
        !moveDone.includes("Mover 1 Regular")
      )
        debugFailures.push("moving troops by tapping the board");
      // the drawn map: a region opens with Enter; the Political Track moves; a table card is noted
      await page.focus('g[data-map-region="edoras"]');
      await page.keyboard.press("Enter");
      const opened = await page.textContent("#map-name");
      await page.click('[data-map-tab="track"]');
      await axeCheck(page, "map modal, Political Track");
      // back to the first box: the bot's armies may have made Rohan advance in this game
      const back = '[data-track-move="rohan"][data-d="-1"]';
      while (await page.isEnabled(back)) await page.click(back);
      await page.click('[data-track-move="rohan"][data-d="1"]');
      const rohan = await page.textContent(".trackRows li:nth-child(5)");
      await page.click('[data-map-tab="cards"]');
      await page.fill("#map-card-fp-other", "Prueba");
      await page.keyboard.press("Enter");
      const noted = await page.textContent(".mapCards");
      console.log(
        "drawn map opens:",
        opened,
        "| track:",
        rohan.replaceAll(/\s+/g, " ").slice(0, 60),
        "| card noted:",
        noted.includes("Prueba"),
      );
      if (
        opened !== "Edoras" ||
        !rohan.includes("a 2 casillas") ||
        !noted.includes("Prueba")
      )
        debugFailures.push("the drawn map, the track or the table cards");
      await axeCheck(page, "map modal, table cards");
      await page.click('[data-map-tab="list"]');
      await axeCheck(page, "map modal, every army");
      // the reader of plays: both sides, and what the bot fears; a region of its lists opens on the map
      // what is folded is opened first: on some boards every region is in there, and so is the bot's plan
      await page.click('[data-map-tab="plays"]');
      for (const summary of await page.locator(".mapPlays summary").all())
        await summary.click();
      await axeCheck(page, "map modal, the plays");
      const plan = await page.locator(".mapPlays").textContent();
      if (!plan.includes("Ver el plan del Ojo"))
        debugFailures.push("The bot's plan in the plays tab");
      const sections = await page.locator(".mapPlays section").count();
      await page.click(".mapPlays [data-map-region]");
      const shown = await page.isVisible(".mapBoard");
      console.log("plays: sections", sections, "| opens the map:", shown);
      if (sections !== 3 || !shown) debugFailures.push("the reader of plays");
      await page.click('[data-map-tab="map"]');
    }
    if (modal === "flow") await page.click(SEL.FLOW_TOGGLE);
    if (modal === "calc") {
      await page.click(SEL.CALC_INCREASE_REGULARS);
      await page.click(SEL.CALC_CLEAR);
    }
    await page.click(SEL.MODAL_CLOSE);
  }
  await page.click(SEL.phase("jumpto"));
  await axeCheck(page, "jump modal");
  await page.click(SEL.JUMP_GO);
  await answerAll(page);
}
// Not possible on a Phase 5 action that holds a die (a pass on the way is refused), then "Yes: A Power too Great": the bot
// pays two cards and the action's die and the walk ends; the answers and the set-up are then undone, so the later
// checks see the game as it was.
async function exerciseBlockedByCard(page) {
  await page.evaluate(() => {
    window.OJOUI.act(() => {
      const { OJO } = window,
        state = window.OJOUI.state;
      state.strategy = OJO.STRATEGY.MILITARY;
      state.phase = OJO.PHASE.P5;
      state.cards.hand = ["sa013", "sa001b2", "sa002"];
      state.dice.pool = ["Army", "Army", "Character", "Muster"].map((face) => ({
        kind: OJO.DIE_KIND.ACTION,
        face,
        status: OJO.DIE_STATE.AVAIL,
      }));
      OJO.startPhase(state, OJO.PHASE.P5);
      for (let guard = 0; guard < 60; guard++) {
        const prompt = state.walk.prompt;
        if (state.walk.done) break;
        if (prompt.type === OJO.PROMPT.ACTION && !prompt.pass) break;
        OJO.answer(
          state,
          prompt.pass
            ? "no"
            : OJO.YES_NO_PROMPTS.includes(prompt.type) || "done",
        );
      }
    });
  });
  await page.click(SEL.NOT_POSSIBLE);
  await axeCheck(page, "blocked-by-card question");
  await page.click(SEL.BLOCKED_BY_POWER_TOO_GREAT);
  const after = await page.evaluate(() => ({
    hand: window.OJOUI.state.cards.hand,
    done: window.OJOUI.state.walk?.done,
    focusOnBody: window.document.activeElement === window.document.body,
  }));
  if (after.focusOnBody)
    debugFailures.push(
      "focus fell to the page after removing the blocking card",
    );
  console.log(
    "blocking card removed; left in hand:",
    after.hand.join(", "),
    "walk ended:",
    after.done,
  );
  if (after.hand.length !== 1 || after.hand[0] !== "sa002" || !after.done)
    debugFailures.push(
      "removing the blocking card did not discard the Army and Character cards as the action",
    );
  for (let i = 0; i < 3; i++) await page.click(SEL.UNDO);
}
// 12 Corruption on the tracker ends the game: nothing goes on with it, and one step back takes it on again.
async function checkEnding(page) {
  const found = await page.evaluate(() => {
    const { OJOUI: ui, OJO: engine } = window;
    const goesOn = () =>
      window.document.querySelectorAll("[data-phase], .prompt").length;
    const before = ui.state.board.corruption;
    const could = goesOn();
    ui.act(() => {
      ui.state.board.corruption = engine.CORRUPTION_TO_WIN;
    });
    const over = {
      title: window.document.querySelector("#h-ending")?.textContent,
      left: goesOn(),
      told: window.document.querySelector("#live").textContent,
    };
    window.document.querySelector("[data-new-game]").click();
    const asks = !!window.document.querySelector(
      "#modal [role=dialog], #modal h2",
    );
    return { before, could, over, asks };
  });
  await page.keyboard.press("Escape");
  await axeCheck(page, "a game that is over");
  await page.click("#undoBtn");
  const back = await page.evaluate(() => ({
    corruption: window.OJOUI.state.board.corruption,
    over: !!window.document.querySelector("#h-ending"),
  }));
  console.log("ending:", JSON.stringify(found), JSON.stringify(back));
  if (
    !found.could ||
    found.over.left ||
    !/La Sombra gana/.test(found.over.title) ||
    !/Fin de la partida/.test(found.over.told) ||
    !found.asks ||
    back.over ||
    back.corruption !== found.before
  )
    debugFailures.push("12 Corruption does not end the game, or Undo not that");
}
// Tracker off + dice on → the minimal tracker shows Companions and Rings.
async function checkMinimalTracker(page) {
  await page.evaluate(() => {
    window.OJOUI.act(() => {
      window.OJOUI.state.settings.tracker = false;
    });
  });
  console.log(
    "minimal tracker rings/companions:",
    !!(await page.$(SEL.RINGS_STEPPER)),
    !!(await page.$(SEL.COMPANIONS_STEPPER)),
  );
  await page.click(SEL.RINGS_INCREASE);
  const state = await readState(page);
  console.log("rings now", state.board.rings);
}
// The debug log from Settings, with a report typed in.
async function checkDebugLogExport(page) {
  await page.click(SEL.modal("settings"));
  await page.click(SEL.DEBUG_OPEN);
  console.log("debug modal:", await page.textContent(SEL.MODAL_TITLE));
  await axeCheck(page, "debug modal");
  let log = await debugLog(page);
  console.log(
    "log format",
    log.format,
    "actions",
    log.actions.length,
    "walks",
    log.walks.length,
    "state turn",
    log.state.turn,
    "env ua",
    !!log.environment.userAgent,
    "dom prompt",
    log.dom.prompt !== undefined,
    "built",
    log.environment.built,
    "commit",
    log.environment.commit,
  );
  if (!BUILD_TIME.test(log.environment.built || ""))
    debugFailures.push("OJO_BUILT was not defined into the bundle");
  if (
    !COMMIT.test(log.environment.commit || "") ||
    log.app.commit !== log.environment.commit
  )
    debugFailures.push("OJO_COMMIT was not defined into the bundle");
  await page.fill(SEL.DEBUG_REPORT, "smoke report");
  await page.dispatchEvent(SEL.DEBUG_REPORT, "change");
  log = await debugLog(page);
  console.log("report in log:", log.report);
  await page.click(SEL.DEBUG_COPY);
  console.log("copy note:", await page.textContent(SEL.DEBUG_NOTE));
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.click(SEL.DEBUG_DOWNLOAD),
  ]);
  const body = await readFile(await download.path(), "utf8");
  console.log(
    "download:",
    download.suggestedFilename(),
    body.length,
    "bytes, note:",
    await page.textContent(SEL.DEBUG_NOTE),
  );
  if (!/^bot-debug-.*\.json$/.test(download.suggestedFilename()))
    debugFailures.push("download named " + download.suggestedFilename());
  if (body !== (await page.inputValue(SEL.DEBUG_TEXT)))
    debugFailures.push("downloaded file differs from the log in the box");
  const canShare = await page.evaluate(() =>
    ["application/json", "text/plain"].some(
      (type) =>
        !!navigator.canShare?.({ files: [new File([""], "x", { type })] }),
    ),
  );
  const shareShown = await page.isVisible(SEL.DEBUG_SHARE);
  console.log("canShare files:", canShare, "share button shown:", shareShown);
  if (shareShown !== canShare)
    debugFailures.push(
      "share button shown " + shareShown + ", canShare " + canShare,
    );
  await page.click(SEL.MODAL_CLOSE);
  await checkDebugLogShare(page);
}
// Headless Chromium shares no files, so a stubbed share sheet shows the Share button for axe and a click. It takes
// plain text only, as a share list without JSON would, so the log goes as a .txt file.
async function checkDebugLogShare(page) {
  await page.evaluate(() => {
    window.sharedFiles = [];
    Object.defineProperty(navigator, "canShare", {
      value: (data) => data.files[0].type === "text/plain",
      configurable: true,
    });
    Object.defineProperty(navigator, "share", {
      value: async (data) => {
        window.sharedFiles.push(data.files[0].name);
      },
      configurable: true,
    });
  });
  await page.click(SEL.modal("settings"));
  await page.click(SEL.DEBUG_OPEN);
  await axeCheck(page, "debug modal with share");
  await page.click(SEL.DEBUG_SHARE);
  await page.waitForFunction(() => window.sharedFiles.length === 1);
  const note = await page.textContent(SEL.DEBUG_NOTE);
  const shared = await page.evaluate(() => window.sharedFiles[0]);
  console.log("shared:", shared, "note:", note);
  if (
    !/^bot-debug-.*\.txt$/.test(shared) ||
    note !== "Se ha compartido " + shared + "."
  )
    debugFailures.push("share sent " + shared + ", note " + note);
  await page.evaluate(() => {
    delete navigator.canShare;
    delete navigator.share;
  });
  await page.click(SEL.MODAL_CLOSE);
}
// A failing action is rolled back and the error bar offers the log; an uncaught error is recorded too. Returns the
// action count for the reload check.
async function checkFailedActionAndUncaughtError(page) {
  const turnBefore = (await readState(page)).turn;
  await page.evaluate(() => {
    window.OJOUI.act(
      () => {
        window.OJOUI.state.turn = 99;
        throw new Error("smoke: deliberate action failure");
      },
      { action: "smokeFail" },
    );
  });
  const state = await readState(page);
  console.log(
    "after failing action: turn",
    state.turn,
    "(was",
    turnBefore + ")",
    "error bar",
    !!(await page.$(SEL.ERROR_BAR)),
    "text:",
    (await page.textContent(SEL.ERROR_BAR)).slice(0, 80),
  );
  if (state.turn !== turnBefore)
    debugFailures.push("failed action was not rolled back");
  await page.evaluate(() =>
    setTimeout(() => {
      throw new Error("smoke: deliberate uncaught error");
    }, 0),
  );
  await page.waitForTimeout(WAIT_FOR_UNCAUGHT_MS);
  await axeCheck(page, "error bar");
  await page.click(SEL.ERROR_BAR_LOG);
  const log = await debugLog(page);
  console.log(
    "errors in log:",
    log.errors
      .map(
        (record) =>
          record.action +
          "/" +
          record.message.slice(0, 40) +
          (record.rolledBack ? " (rolled back)" : ""),
      )
      .join("; "),
  );
  if (
    log.errors.length !== 2 ||
    !log.errors[0].rolledBack ||
    log.errors[0].during?.action !== "smokeFail" ||
    !log.errors[1].lastAction
  )
    debugFailures.push("errors not recorded as expected");
  if (!log.summary.some((line) => /2 errores registrados/.test(line)))
    debugFailures.push("summary lacks the error count");
  await page.click(SEL.MODAL_CLOSE);
  await page.click(SEL.ERROR_BAR_CLOSE);
  console.log("error bar dismissed:", !(await page.$(SEL.ERROR_BAR)));
  return log.actions.length;
}
// Storage that refuses every write: the first autosave that fails says so in the bar, once per page load.
// An error bar already shown stays beside the notice, and the debug log notes the refusal on the action that saved.
async function checkStorageNotice(page) {
  const first = await page.evaluate(() => {
    const byId = (id) => window.document.getElementById(id);
    window.OJOUI.showErrBar();
    window.smokeSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = () => {
      throw new Error("smoke: storage full");
    };
    window.OJOUI.act(() => {}, { action: "smokeStorage" });
    return {
      notice: byId("storebar")?.textContent || "",
      errorKept: !!byId("errbarLog"),
    };
  });
  await axeCheck(page, "storage notice beside the error bar");
  const shownAgain = await page.evaluate(() => {
    const byId = (id) => window.document.getElementById(id);
    byId("storebarClose").click();
    byId("errbarClose").click();
    window.OJOUI.act(() => {}, { action: "smokeStorage" });
    Storage.prototype.setItem = window.smokeSetItem;
    window.OJOUI.act(() => {}, { action: "smokeStorage" });
    return !!byId("storebar");
  });
  await page.click(SEL.modal("settings"));
  await page.click(SEL.DEBUG_OPEN);
  const noted = (await debugLog(page)).actions.some(
    (record) =>
      record.action === "smokeStorage" && record.notes?.[0]?.storageFailed,
  );
  await page.click(SEL.MODAL_CLOSE);
  console.log(
    "storage notice:",
    first.notice.slice(0, 60),
    "error bar kept:",
    first.errorKept,
    "shown again:",
    shownAgain,
    "noted on the action:",
    noted,
  );
  if (
    !/no está guardando la partida/.test(first.notice) ||
    !first.errorKept ||
    shownAgain ||
    !noted
  )
    debugFailures.push("storage notice not shown once beside the error bar");
}
// Reload from the autosave; the action history survives the reload and a new game clears the game.
async function checkReloadKeepsHistory(page, actionsBefore) {
  await page.reload({ waitUntil: "load" });
  const state = await readState(page);
  console.log("reloaded turn", state?.turn, "phase", state?.phase);
  await page.click(SEL.NEW_GAME);
  await page.click(SEL.ASK_OK);
  console.log("setup screen:", !!(await page.$(SEL.START)));
  await page.click(SEL.DEBUG_BUTTON);
  const log = await debugLog(page);
  const pageLoads = log.actions.filter(
    (record) => record.action === "pageLoad",
  ).length;
  console.log(
    "log from the setup screen: state",
    log.state,
    "actions",
    log.actions.length,
    "page loads",
    pageLoads,
  );
  if (log.actions.length < actionsBefore || pageLoads < 2)
    debugFailures.push("action history did not survive the reload");
  await page.click(SEL.MODAL_CLOSE);
}
// A game on turn 3 that loads (it passes migrate's checks) but whose open prompt cannot be drawn.
const unrenderableAutosave = () =>
  JSON.stringify({
    ...window.OJO.newState({}),
    turn: 3,
    walk: {
      flowRev: window.OJO.FLOW_REV,
      page: "M14",
      node: "p1",
      entry: { page: "M14", start: "Fase 1" },
      stack: [],
      trail: [],
      prompt: { type: "yesno", text: 5 },
    },
  });
// From the New game screen, a save that passes the checks but cannot be drawn: the screen stays, its Load area comes
// back with the reason and focus in the code box, and the debug log closes the load into its error.
async function checkSetupLoadThatCannotBeDrawn(page) {
  await page.click(SEL.NEW_GAME);
  await page.click(SEL.ASK_OK);
  await page.click("#loadBtn");
  await page.fill("#loadTxt", await page.evaluate(unrenderableAutosave));
  await page.click("#loadTxtBtn");
  const shown = await page.evaluate(() => ({
    setup: !!window.document.querySelector("#start"),
    message: window.document.querySelector("#loadErr")?.textContent || "",
    focus: window.document.activeElement?.id || "",
    state: window.OJOUI.state,
  }));
  await page.click(SEL.DEBUG_BUTTON);
  const log = await debugLog(page);
  await page.click(SEL.MODAL_CLOSE);
  const failed = log.errors.at(-1);
  console.log(
    "setup load that cannot be drawn: setup",
    shown.setup,
    "message:",
    shown.message.slice(0, 60),
    "focus:",
    shown.focus,
    "error:",
    failed?.action,
    "during",
    failed?.during?.action,
  );
  if (
    !shown.setup ||
    shown.state !== null ||
    !/no se pudo mostrar/.test(shown.message) ||
    shown.focus !== "loadTxt" ||
    failed?.action !== "loadFailed" ||
    failed?.during?.action !== "load"
  )
    debugFailures.push(
      "a setup-screen load that cannot be drawn is not reported",
    );
}
// A broken autosave, one that is not a bot save (refused when it loads) and one that cannot be drawn (refused when
// it renders): the app falls back to the setup screen, keeps the save and offers the log.
async function checkBrokenAutosave(page) {
  await checkBrokenAutosaveFallback(page, brokenAutosave(), "boot-load");
  await checkBrokenAutosaveFallback(
    page,
    await page.evaluate(unrenderableAutosave),
    "boot-render",
  );
}
async function checkBrokenAutosaveFallback(page, save, bootAction) {
  await page.evaluate(
    (text) => localStorage.setItem(window.OJOUI.STORAGE_KEY.AUTOSAVE, text),
    save,
  );
  await page.reload({ waitUntil: "load" });
  console.log(
    "broken autosave: setup screen",
    !!(await page.$(SEL.START)),
    "notice",
    !!(await page.$(SEL.BROKEN_AUTOSAVE_NOTICE)),
    "error bar",
    !!(await page.$(SEL.ERROR_BAR)),
  );
  await page.click(SEL.DEBUG_BUTTON);
  const log = await debugLog(page);
  console.log(
    "broken save in log: turn",
    log.brokenAutosave?.turn,
    bootAction + ":",
    log.errors.find((record) => record.action === bootAction)?.message,
  );
  if (
    log.brokenAutosave?.turn !== 3 ||
    !log.errors.some((record) => record.action === bootAction)
  )
    debugFailures.push("broken autosave not captured (" + bootAction + ")");
  await page.click(SEL.MODAL_CLOSE);
  await page.click(SEL.START);
  console.log(
    "after Start game the broken save is cleared:",
    await page.evaluate(
      () => !localStorage.getItem(window.OJOUI.STORAGE_KEY.BROKEN_AUTOSAVE),
    ),
  );
}
// The build put everything into the page: the engine and UI namespaces, the inlined stylesheet, the setup screen.
async function checkBuildEssentials(page) {
  const essentials = await page.evaluate(() => ({
    version: window.OJO?.VERSION,
    ui: typeof window.OJOUI?.act === "function",
    styles: window.document.querySelectorAll("style").length,
    setupScreen: !!window.document.querySelector("#start"),
  }));
  console.log("build essentials:", JSON.stringify(essentials));
  if (
    typeof essentials.version !== "number" ||
    !essentials.ui ||
    !essentials.styles ||
    !essentials.setupScreen
  )
    debugFailures.push(
      "build essentials missing: " + JSON.stringify(essentials),
    );
}
// The New game screen has no Tools menu, so its Help button stays in the header on a narrow screen; `check` is
// checkPhoneLayout's sideways-scroll check, run with the Help modal open.
async function checkSetupHelp(page, check) {
  const help = page.locator(SEL.SETUP_TOOLS + " " + SEL.modal("help"));
  const visible = await help.isVisible();
  let title = null;
  if (visible) {
    await help.click();
    title = await page.textContent(SEL.MODAL_TITLE);
    await axeCheck(page, "setup help modal");
    await check("setup help modal");
    await page.click(SEL.MODAL_CLOSE);
  }
  console.log("phone: setup Help visible", visible, "→", title);
  if (!visible || title !== "Ayuda")
    debugFailures.push(
      "the New game screen's Help button is hidden or does not open Help",
    );
}
// A learning game on a small touch screen: the mentor's lessons, its advice, the Hunt it walks the player through, an
// action that ends on the map and a plain question with its helper. The focus lands on each new card's title, or on the
// list a button needs. Returns the page errors.
async function checkLearningGame() {
  const { page, errors, close } = await launchBuiltPage({
    viewport: VIEWPORT.PHONE_SMALL,
    touch: true,
    captureErrors: true,
  });
  const mentorButton = (action) => '[data-mentor="' + action + '"]';
  const check = async (what) => {
    await axeCheck(page, "mentor: " + what);
    if (await scrollsSideways(page))
      debugFailures.push("the mentor scrolls sideways: " + what);
  };
  await page.check(SEL.option("learn"));
  await page.uncheck(SEL.option("opening"));
  await page.click(SEL.START);
  await check("first lesson");
  await page.click(mentorButton("next"));
  const focus = await page.evaluate(() => window.document.activeElement?.id);
  if (focus !== "mentorTitle")
    debugFailures.push("the focus is not on the new lesson: " + focus);
  await page.evaluate(() => {
    const engine = window.OJO;
    window.OJOUI.act(() => {
      const state = window.OJOUI.state;
      state.strategy = engine.STRATEGY.CORRUPTION;
      state.phase = engine.PHASE.P5;
      engine.recoverDice(state);
      engine.assignHunt(state, 2);
      engine.rollRemaining(state);
    });
  });
  for (const step of ["told", "skip"])
    if (await page.$(mentorButton(step))) await page.click(mentorButton(step));
  await check("the player's dice");
  await page.click(mentorButton("roll"));
  await page.click(mentorButton("diceDone"));
  await page.click(".mentor details summary");
  await check("advice");
  await page.evaluate(() => {
    const learner = window.OJOUI.state.mentor;
    window.OJOUI.act(() => {
      learner.dice = {
        character: 2,
        muster: 1,
        armyMuster: 0,
        event: 1,
        west: 0,
      };
    });
  });
  await page.click(mentorButton("choose"));
  await check("the Hunt");
  await page.click(mentorButton("cancel"));
  for (const key of ["options", "option.politics"])
    await page.evaluate((name) => {
      window.document.querySelector('details[data-key="' + name + '"]').open =
        true;
    }, key);
  await page.click('[data-mentor="choose"][data-v="politics.muster"]');
  await check("an action on the map");
  await page.click(mentorButton("done"));
  const list = await page.evaluate(() => window.document.activeElement?.id);
  await page.selectOption("#mt-where", "rohan");
  await page.click(mentorButton("done"));
  const box = await page.evaluate(() => window.OJOUI.state.map.track.rohan);
  if (list !== "mt-where" || box !== 2)
    debugFailures.push(
      "the nation that advances is not asked for: " + list + ", box " + box,
    );
  const seconds = await page.locator(".nextStep .btn.primary").count();
  if (seconds)
    debugFailures.push("with the mentor the card below has a main button too");
  await page.click(".mentor " + SEL.phase("p5"));
  await check("a plain question");
  const helper = page.locator("[data-helper]").first();
  const helped = await helper.isVisible();
  if (helped) {
    await helper.click();
    await check("helper modal");
    await page.click(SEL.MODAL_CLOSE);
  } else debugFailures.push("the first Phase 5 question offers no helper");
  console.log("learning game: focus", focus, "helper", helped);
  await close();
  return errors;
}
// The prepared opening on a small touch screen: the lessons of the first turn, the first scripted action, the answers the
// mentor gives for the bot's questions and what the bot did. Returns the page errors.
async function checkPreparedOpening() {
  const { page, errors, close } = await launchBuiltPage({
    viewport: VIEWPORT.PHONE_SMALL,
    touch: true,
    captureErrors: true,
  });
  const check = async (what) => {
    await axeCheck(page, "opening: " + what);
    if (await scrollsSideways(page))
      debugFailures.push("the prepared opening scrolls sideways: " + what);
  };
  const press = async (action, most = 1) => {
    const button = page.locator('.mentor [data-mentor="' + action + '"]');
    for (let i = 0; i < most && (await button.count()); i++)
      await button.first().click();
  };
  const phase = (id) => page.click('.mentor [data-phase="' + id + '"]');
  await page.check(SEL.option("learn"));
  await page.click(SEL.START);
  const top = await page.evaluate(() => window.scrollY);
  if (top) debugFailures.push("a new game does not begin at its top: " + top);
  await press("next", 40);
  await phase("setup");
  await press("told");
  for (const id of ["p1", "p3", "p4"]) {
    await press("next", 10);
    await phase(id);
  }
  await press("next", 10);
  await check("the first action");
  const action = await page.textContent("#mentorTitle");
  await press("openingNext", 5);
  await phase("p5");
  await check("what to answer");
  const hint = await page.textContent("#mentorTitle");
  for (const answer of ["no", "done"])
    await page.click('.answers [data-ans="' + answer + '"]');
  await check("what the bot did");
  const after = await page.textContent("#mentorTitle");
  console.log("prepared opening:", action, "→", hint, "→", after);
  if (!/avanzar/.test(action) || !/No/.test(hint) || !/Isengard/.test(after))
    debugFailures.push("the prepared opening does not follow its script");
  await close();
  return errors;
}
// A 360px touch screen: the New game screen's Help button opens Help, the Tools menu opens and reaches Settings, and nothing scrolls sideways on either screen, with
// the full or the minimal tracker, or with any modal open (the flowchart in both views). Returns the page errors.
async function checkPhoneLayout() {
  const { page, errors, close } = await launchBuiltPage({
    viewport: VIEWPORT.PHONE_SMALL,
    touch: true,
    captureErrors: true,
  });
  const wide = [];
  // the map is wider than this screen: it opens where the Fellowship is
  const fellowshipSeen = () =>
    page.evaluate(() => {
      const box = (selector) =>
        window.document.querySelector(selector).getBoundingClientRect();
      const board = box(".mapBoard");
      const figure = box(".mapFs");
      return figure.left >= board.left && figure.right <= board.right;
    });
  const check = async (what) => {
    if (await scrollsSideways(page)) wide.push(what);
  };
  await check("setup screen");
  await checkSetupHelp(page, check);
  await startGameWithEverythingOn(page);
  await page.click(SEL.phase("setup"));
  await answerAll(page);
  await check("game screen");
  await page.click(SEL.TOOLS_BUTTON);
  const menuOpen = !!(await page.$(SEL.TOOLS_MENU));
  await axeCheck(page, "tools menu");
  await page.click(SEL.menuItem("settings"));
  const title = await page.textContent(SEL.MODAL_TITLE);
  console.log("phone: Tools menu open", menuOpen, "→", title);
  if (!menuOpen || title !== "Opciones")
    debugFailures.push("the Tools menu did not open or reach Settings");
  await check("settings modal");
  await page.click(SEL.MODAL_CLOSE);
  for (const modal of [
    "glossary",
    "guide",
    "components",
    "map",
    "flow",
    "rules",
    "calc",
    "save",
    "help",
  ]) {
    await openFromToolsMenu(page, modal);
    await check(modal + " modal");
    if (modal === "map" && !(await fellowshipSeen()))
      debugFailures.push("the phone's map does not open on the Fellowship");
    if (modal === "flow") {
      await page.click(SEL.FLOW_TOGGLE);
      await check("flow modal, other view");
    }
    await page.click(SEL.MODAL_CLOSE);
  }
  await page.click(SEL.phase("jumpto"));
  await check("jump modal");
  await page.click(SEL.MODAL_CLOSE);
  // a drop-down list is as wide as its longest option: the battles to choose from must not widen the page
  const battles = await page.evaluate(() => {
    const { OJO, OJOUI } = window;
    OJOUI.act(() => {
      const { state } = OJOUI;
      state.phase = "p5";
      state.walk = null;
      // the two neighbours with the longest names
      OJO.setArmy(state.map, "northAnduinVale", "sauron", { regular: 1 });
      OJO.setArmy(state.map, "southAnduinVale", "elves", { regular: 1 });
    });
    const list = window.document.querySelector("#qm-battle");
    if (list) list.closest("details").open = true;
    return list?.options.length ?? 0;
  });
  if (battles < 2)
    debugFailures.push("the phone's card has no battles to choose from");
  await check("the battles to choose from");
  await page.evaluate(() => {
    window.OJOUI.act(() => {
      window.OJOUI.state.settings.tracker = false;
    });
  });
  await check("game screen, minimal tracker");
  console.log(
    "phone: sideways scroll:",
    wide.length ? wide.join(", ") : "none",
  );
  if (wide.length)
    debugFailures.push("scrolls sideways at 360px: " + wide.join(", "));
  await close();
  return errors;
}
// A whole game on a desktop screen: its phases, a battle, the tracker, the cards, every window, the debug log, Undo and
// the autosave. Returns the page errors.
async function checkDesktopGame() {
  const { page, errors, close } = await launchBuiltPage({
    captureErrors: true,
  });
  await checkBuildEssentials(page);
  await newGameWithEverythingOn(page);
  await playPlayersTurn(page);
  await playPhase5UntilPhase6(page);
  await playBattle(page);
  await exerciseTrackerTriggers(page);
  await exerciseTableCardsDiceUndoAndModals(page);
  await exerciseBlockedByCard(page);
  await checkEnding(page);
  await checkMinimalTracker(page);
  await checkDebugLogExport(page);
  const actionsBefore = await checkFailedActionAndUncaughtError(page);
  await checkStorageNotice(page);
  await checkReloadKeepsHistory(page, actionsBefore);
  await checkBrokenAutosave(page);
  await checkSetupLoadThatCannotBeDrawn(page);
  await page.screenshot({
    path: path.join(import.meta.dirname, "smoke.png"),
    fullPage: true,
  });
  await close();
  return errors;
}
// Each part has a browser of its own, so they run at the same time.
async function main() {
  const errors = (
    await Promise.all([
      checkDesktopGame(),
      checkPhoneLayout(),
      checkLearningGame(),
      checkPreparedOpening(),
    ])
  ).flat();
  const unexpected = errors
    .filter((error) => !DELIBERATE_ERROR.test(error))
    .concat(debugFailures.map((failure) => "debug: " + failure));
  console.log(
    unexpected.length
      ? "ERRORS:\n" + unexpected.join("\n")
      : "no page errors (" +
          (errors.length - (unexpected.length - debugFailures.length)) +
          " deliberate ones ignored)",
  );
  process.exit(unexpected.length ? 1 : 0);
}
await main();
