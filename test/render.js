// The whole UI built without a DOM: short random games (test/play.js) with the game screen, every prompt, every card
// half, every modal's content and every flowchart page rendered through the pure HTML builders. Fails when a builder
// throws, leaves "undefined", "NaN", "[object Object]" or "null" in its output, a prompt type has no renderer, a page's
// SVG lacks a box or an arrow, or an arrow does not start and end at its boxes. Exit 1 on any failure.
import * as fakeWindow from "./load.js";
import {
  SETTING_COMBINATIONS,
  game,
  reportProblems,
  seedRandom,
  settingsFromBits,
} from "./play.js";
const engine = fakeWindow.OJO,
  ui = fakeWindow.OJO_UI,
  FLOW = fakeWindow.OJO_FLOW,
  NODE = fakeWindow.OJO_NODE,
  EDGE = fakeWindow.OJO_EDGE,
  { PROMPT } = engine;
const SEED = 2;
const GAMES_PER_SETTING = 2;
const TURNS_PER_GAME = 3;
const MAX_FAILURES_SHOWN = 25;
const CONTEXT_CHARS = 60; // of output shown around a suspect word
const ON_BORDER_TOLERANCE = 0.51; // an arrow end this far outside a box still touches it
// Words a builder leaves behind when it reads a field that is not there or stringifies the wrong thing.
// …and a glossary marker (*word*) that reached the page without formatText
const SUSPECT =
  /\bundefined\b|\bNaN\b|\[object Object\]|\bnull\b|\*[A-Za-zÀ-ÿ][^*<>\n]{0,40}\*/;
let fails = 0;
let rendered = 0;
const fail = (message) => {
  fails++;
  if (fails <= MAX_FAILURES_SHOWN) console.log("FAIL", message);
};
const ok = (condition, message) => {
  if (condition) console.log("ok  ", message);
  else fail(message);
};
// A builder's output must be a non-empty string without a suspect word.
function checkHTML(html, what, tag) {
  rendered++;
  if (typeof html !== "string")
    return fail(what + " is not a string (" + tag + ")");
  const match = html.match(SUSPECT);
  if (!match) return;
  const at = html.indexOf(match[0]);
  fail(
    what +
      ' contains "' +
      match[0] +
      '" (' +
      tag +
      "): …" +
      html.slice(Math.max(0, at - CONTEXT_CHARS), at + CONTEXT_CHARS) +
      "…",
  );
}
// The name a control says is plain words: no tags inside it.
const TAG_IN_NAME = /aria-label="[^"]*(?:<|&lt;)[a-z/][^"]*"/;
function checkNonEmptyHTML(html, what, tag) {
  checkHTML(html, what, tag);
  if (!html) fail(what + " is empty (" + tag + ")");
  const named = html?.match?.(TAG_IN_NAME);
  if (named) fail(what + " has tags in a name (" + tag + "): " + named[0]);
}
const promptTypesSeen = new Set();
// The game screen and, when a walk is open, its prompt and the parts of it the screen does not show on its own.
function renderGame(state, tag) {
  ui.setState(state);
  try {
    checkNonEmptyHTML(fakeWindow.gameHTML(), "game screen", tag);
    const walk = state.walk;
    if (!walk) return;
    if (walk.prompt) {
      promptTypesSeen.add(walk.prompt.type);
      checkNonEmptyHTML(
        fakeWindow.promptHTML(walk),
        "prompt " + walk.prompt.type,
        tag,
      );
      checkHTML(fakeWindow.dieHelpText(walk), "die help", tag);
      if (walk.prompt.type === PROMPT.BATTLE_FORM)
        checkNonEmptyHTML(
          fakeWindow.battleFormHTML(walk.prompt),
          "battle form",
          tag,
        );
    }
    if (walk.done)
      checkNonEmptyHTML(fakeWindow.resultHTML(walk), "walk result", tag);
    checkNonEmptyHTML(fakeWindow.trailHTML(walk), "walk trail", tag);
  } catch (error) {
    fail("rendering threw (" + tag + "): " + error.stack);
  }
}
// The modals that read the game: Settings, and the flowchart viewer opened on the walk's page (its SVG marks the walk).
function renderGameModals(state, tag) {
  ui.setState(state);
  const flow = fakeWindow.modalRegistrations()[ui.MODAL.FLOW];
  const modal = { name: ui.MODAL.FLOW, arg: { current: true } };
  try {
    flow.beforeRender(modal);
    checkNonEmptyHTML(flow.content(modal).body, "flowchart modal", tag);
    checkNonEmptyHTML(
      fakeWindow.modalRegistrations()[ui.MODAL.SETTINGS].content({
        name: ui.MODAL.SETTINGS,
      }).body,
      "settings modal",
      tag,
    );
  } catch (error) {
    fail("a modal threw (" + tag + "): " + error.stack);
  }
}
// The modals that need no game (or an ask spec): built with no state at all, as on the New game screen.
const ASK_SPECS = [
  {
    title: "Plain question?",
    text: "Yes or no.",
    buttons: [
      { v: "ok", label: "Yes", primary: true },
      { v: "no", label: "No" },
    ],
  },
  {
    title: "Pick one?",
    text: "Choose.",
    input: "select",
    inputLabel: "Which",
    options: ["First", "Second"],
    buttons: [{ v: "ok", label: "Choose", primary: true }],
  },
  {
    title: "How many?",
    text: "Count.",
    input: "number",
    inputLabel: "Number",
    value: 2,
    buttons: [{ v: "ok", label: "Continue", primary: true }],
  },
];
function renderStatelessModals() {
  ui.setState(null);
  const registrations = fakeWindow.modalRegistrations();
  ok(
    Object.values(ui.MODAL).every((name) => registrations[name]?.content),
    "every MODAL name has a registration with content()",
  );
  for (const name of Object.values(ui.MODAL)) {
    if (name === ui.MODAL.SETTINGS) continue; // needs a game; rendered with one above
    const args =
      name === ui.MODAL.ASK
        ? ASK_SPECS
        : name === ui.MODAL.GLOSSARY
          ? [null, "mobile"]
          : name === ui.MODAL.HELPER
            ? Object.keys(fakeWindow.HELPERS)
            : [null];
    for (const arg of args) {
      try {
        registrations[name].beforeRender?.({ name, arg });
        const content = registrations[name].content({ name, arg });
        ok(
          typeof content.title === "string" && content.title.length > 0,
          "modal " + name + " has a title: " + content.title,
        );
        checkNonEmptyHTML(content.body, "modal " + name, "no game");
      } catch (error) {
        fail("modal " + name + " threw with no game: " + error.stack);
      }
    }
  }
  checkNonEmptyHTML(fakeWindow.setupHTML(), "New game screen", "no game");
}
function renderEveryCard() {
  const halves = [undefined, ui.CARD_HALF.EVENT, ui.CARD_HALF.COMBAT];
  for (const card of engine.CARDS)
    for (const half of halves)
      checkNonEmptyHTML(
        ui.cardHTML(card, half),
        "card " + card.id + " " + (half || "whole"),
        card.title,
      );
  console.log("ok   every card rendered whole and as each half");
}
// An arrow end touches its box: on the border, or inside it (a draw.io anchor on an ellipse lies a little inside the
// box, where the box drawn over the arrow hides it); never outside.
function touchesBox(box, [x, y]) {
  return (
    x >= box.x - ON_BORDER_TOLERANCE &&
    x <= box.x + box.width + ON_BORDER_TOLERANCE &&
    y >= box.y - ON_BORDER_TOLERANCE &&
    y <= box.y + box.height + ON_BORDER_TOLERANCE
  );
}
const finitePoint = (point) =>
  Array.isArray(point) && point.length === 2 && point.every(Number.isFinite);
// Every arrow of every page routes to a finite polyline that starts on its source box and ends on its target box.
function checkRoutes() {
  let edges = 0;
  for (const pageKey in FLOW) {
    const page = FLOW[pageKey];
    for (const edge of page.edges) {
      const from = page.nodes[EDGE.from(edge)],
        to = page.nodes[EDGE.to(edge)];
      const name = pageKey + " " + EDGE.from(edge) + "→" + EDGE.to(edge);
      if (!from || !to) {
        fail("arrow between missing boxes: " + name);
        continue;
      }
      edges++;
      const fromBox = NODE.box(from),
        toBox = NODE.box(to);
      const points = fakeWindow.route(
        fromBox,
        toBox,
        EDGE.waypoints(edge),
        EDGE.anchors(edge),
        EDGE.isElbow(edge),
      );
      if (points.length < 2 || !points.every(finitePoint)) {
        fail("arrow " + name + " routes to " + JSON.stringify(points));
        continue;
      }
      if (!touchesBox(fromBox, points[0]))
        fail(
          "arrow " +
            name +
            " starts away from its box at " +
            points[0] +
            " (box " +
            JSON.stringify(fromBox) +
            ")",
        );
      if (!touchesBox(toBox, points.at(-1)))
        fail(
          "arrow " +
            name +
            " ends away from its box at " +
            points.at(-1) +
            " (box " +
            JSON.stringify(toBox) +
            ")",
        );
    }
  }
  console.log("ok   " + edges + " arrows routed between their boxes");
}
// Every page's SVG holds a group per box and a polyline per arrow.
function checkPageSVGs() {
  ui.setState(null);
  for (const pageKey in FLOW) {
    const page = FLOW[pageKey];
    const svg = fakeWindow.svgPage(pageKey);
    checkNonEmptyHTML(svg, "SVG of " + pageKey, page.name);
    const missing = Object.keys(page.nodes).filter(
      (id) => !svg.includes('data-node="' + id + '"'),
    );
    const polylines = (svg.match(/<polyline /g) || []).length;
    ok(
      !missing.length && polylines === page.edges.length,
      "SVG of " +
        pageKey +
        ": " +
        Object.keys(page.nodes).length +
        " boxes, " +
        polylines +
        "/" +
        page.edges.length +
        " arrows" +
        (missing.length ? "; missing " + missing.join(", ") : ""),
    );
  }
}
function checkPromptTypesRendered() {
  const rendererFor = fakeWindow.PROMPT_RENDERERS;
  const unrendered = [...promptTypesSeen].filter((type) => !rendererFor[type]);
  ok(
    !unrendered.length,
    "every prompt type raised has a renderer" +
      (unrendered.length ? ": missing " + unrendered.join(", ") : ""),
  );
  const unseen = Object.values(PROMPT).filter(
    (type) => !promptTypesSeen.has(type),
  );
  ok(
    !unseen.length,
    "every prompt type was raised and rendered in the games" +
      (unseen.length ? "; never seen: " + unseen.join(", ") : ""),
  );
}
function playGames() {
  seedRandom(SEED);
  const hooks = { onPrompt: renderGame, afterPhase: renderGameModals };
  let gameNumber = 0;
  for (let bits = 0; bits < SETTING_COMBINATIONS; bits++) {
    const settings = settingsFromBits(bits);
    for (let i = 0; i < GAMES_PER_SETTING; i++) {
      const state = game(settings, gameNumber++, hooks, TURNS_PER_GAME);
      renderGame(state, "final " + JSON.stringify(settings));
    }
  }
  console.log(
    "ok   " + gameNumber + " games played, " + rendered + " renders checked",
  );
  if (!reportProblems()) fail("the games hit problems (above)");
}
// After Not possible on a Phase 5 action with the app holding the bot's cards, the walk asks whether a Free Peoples
// card blocked it. The question is the same whatever the bot holds, so it never gives away the hand.
function afterNotPossible(hand, settings) {
  const state = engine.newState(settings);
  state.strategy = engine.STRATEGY.MILITARY;
  state.phase = engine.PHASE.P5;
  state.cards.hand = hand;
  state.cards.factionHand = [];
  state.dice.pool = ["Army", "Army", "Character", "Muster"].map((face) => ({
    kind: engine.DIE_KIND.ACTION,
    face,
    status: engine.DIE_STATE.AVAIL,
  }));
  engine.startPhase(state, engine.PHASE.P5);
  for (let guard = 0; guard < 60; guard++) {
    const prompt = state.walk.prompt;
    if (state.walk.done || prompt.type === PROMPT.ACTION) break;
    engine.answer(state, engine.YES_NO_PROMPTS.includes(prompt.type) || "done");
  }
  engine.answer(state, "no");
  ui.setState(state);
  return state.walk.prompt ? fakeWindow.promptHTML(state.walk) : "";
}
function checkBlockedQuestionHidesHand() {
  const settings = { dice: true, cards: true, tracker: true, wome: false };
  const canPay = afterNotPossible(["sa013", "sa008"], settings),
    cannotPay = afterNotPossible(["sa002"], settings);
  ok(
    canPay.includes('data-ans="powerTooGreat"') &&
      canPay.includes('data-ans="bombadil"') &&
      canPay.includes('data-ans="no"'),
    "Not possible asks whether A Power too Great or Tom Bombadil blocked the action",
  );
  ok(canPay === cannotPay, "the question is identical whatever the bot holds");
  ok(
    !afterNotPossible(["sa013", "sa008"], {
      ...settings,
      cards: false,
    }).includes('data-ans="powerTooGreat"'),
    "no question when the player holds the bot's cards",
  );
}
// A condition list the player answers (here MU.notWar without the tracker) is a bulleted list under its header,
// with no question mark after the header's colon; WoME items are left out without WoME.
function checkConditionListPrompt() {
  const state = engine.newState({
    dice: false,
    cards: false,
    tracker: false,
    wome: false,
  });
  state.phase = engine.PHASE.P5;
  engine.startWalk(state, "MU", "Alistar 2", {
    die: engine.DIE_REQUIREMENT.MUSTER,
  });
  for (let guard = 0; guard < 10 && state.walk.node !== "notWar"; guard++)
    engine.answer(state, false);
  ui.setState(state);
  const plainHTML = fakeWindow.promptHTML(state.walk);
  ok(
    plainHTML.includes("¿") &&
      plainHTML.includes('<details class="howto"') &&
      plainHTML.includes("En el diagrama: «Se cumple ALGUNA condición:»") &&
      plainHTML.includes("<ul><li>") &&
      !plainHTML.includes("No hay ninguna facción en juego"),
    "the same list in plain words keeps its conditions and says how to check them",
  );
  state.settings.plain = false;
  const html = fakeWindow.promptHTML(state.walk);
  ok(
    state.walk.node === "notWar" &&
      html.includes("Se cumple ALGUNA condición:</p><ul><li>") &&
      !html.includes("No hay ninguna facción en juego"),
    "a condition list is asked as a bulleted list, without a question mark after the colon or the WoME item",
  );
}
// A situational card question (Dreadful Spells asks whether a Shadow Army with Nazgûl is next to a Free Peoples
// Army): the random games reach one only now and then, so one is raised and rendered here.
function checkSituationalPrompt() {
  const state = engine.newState({
    dice: true,
    cards: true,
    tracker: true,
    wome: false,
  });
  state.strategy = engine.STRATEGY.CORRUPTION;
  state.phase = engine.PHASE.P5;
  state.cards.hand = ["sa008"];
  state.cards.factionHand = [];
  engine.startWalk(state, "EV", "Evento", {
    die: engine.DIE_REQUIREMENT.EVENT,
  });
  renderGame(state, "situational card question");
  ok(
    state.walk.prompt?.type === PROMPT.SITUATIONAL,
    "a situational card question is raised and rendered",
  );
}
// The Army die's first move (rule 9) offers one Army, two Armies or an attack; the second move is a plain Done under an
// eyebrow that says which move it is. The random games stop at the first action, so both are raised here.
function checkArmyMovePrompts() {
  const state = engine.newState({
    dice: true,
    cards: false,
    tracker: false,
    wome: false,
  });
  state.phase = engine.PHASE.P5;
  state.strategy = engine.STRATEGY.MILITARY;
  state.dice.pool = [
    { kind: engine.DIE_KIND.ACTION, face: "Army", status: "avail" },
  ];
  engine.startWalk(state, "AR", "Ejército 4", {
    die: engine.DIE_REQUIREMENT.ARMY,
    dieIndex: 0,
  });
  const toMoveAttack = () => {
    for (
      let guard = 0;
      guard < 20 && state.walk.prompt?.text !== "Mover/Atacar";
      guard++
    )
      engine.answer(
        state,
        state.walk.prompt.type === engine.PROMPT.YES_NO ? true : "done",
      );
    ui.setState(state);
    return fakeWindow.promptHTML(state.walk);
  };
  const first = toMoveAttack();
  engine.answer(state, "done");
  const second = toMoveAttack();
  const buttons = (html) =>
    [
      ...html.matchAll(
        /<button class="btn [a-z]+" data-ans="[a-zA-Z]+">([^<]+)</g,
      ),
    ].map(([, name]) => name);
  ok(
    buttons(first).join() ===
      "Movió un Ejército,Movió dos Ejércitos,Atacó,No es posible (regla 36)" &&
      buttons(second).join() === "Hecho,No es posible (regla 36)" &&
      second.includes("segundo movimiento de Ejército"),
    "the first Army move offers one Army, two Armies or an attack; the second is a plain Done (" +
      buttons(first).join() +
      " | " +
      buttons(second).join() +
      ")",
  );
}
// The bot's card: with the map, what it does there, what the app has judged by itself and the button to say otherwise; a
// card the app cannot carry out, the note to write it down; without the map, the rule that tells how to settle it.
function checkPlayCardPrompt() {
  const asked = (
    card,
    { map = engine.MAP_MODE.AUTO, steps = null, ...prompt } = {},
  ) => {
    const state = engine.newState({
      dice: true,
      cards: true,
      tracker: true,
      wome: false,
    });
    state.phase = engine.PHASE.P5;
    state.settings.map = map;
    state.cards.hand = [card];
    engine.startWalk(state, "EV", "Evento", {
      die: engine.DIE_REQUIREMENT.EVENT,
    });
    Object.assign(state.walk, {
      page: "EV",
      node: "playA",
      steps,
      prompt: { type: PROMPT.PLAY_CARD, node: "playA", card, ...prompt },
    });
    ui.setState(state);
    const html = fakeWindow.promptHTML(state.walk);
    checkNonEmptyHTML(html, "the card " + card, "map " + map);
    return html;
  };
  const RULE = "regla 16",
    REFUSE = ">No se puede jugar</button>",
    NOTE = "apunta en el mapa lo que cambie";
  const orcs = asked("sa019", { judged: true });
  ok(
    /recluta \d Regular/.test(orcs) &&
      orcs.includes(REFUSE) &&
      orcs.includes("ha comprobado en el mapa") &&
      !orcs.includes(RULE),
    "a card with a whole plan says what it does and may be refused",
  );
  ok(
    !asked("sa019", { judged: false }).includes(REFUSE),
    "a card the player has judged is not theirs to refuse again",
  );
  const byHand = asked("sa036", { judged: true });
  ok(
    byHand.includes(NOTE) &&
      byHand.includes("regla 17") &&
      byHand.includes("qué hace después el Ejército del Rey Brujo"),
    "a card the app cannot carry out is the player's to note, and it says what comes next",
  );
  const { OFF, SUGGEST } = engine.MAP_MODE;
  const off = asked("sa013", { map: OFF });
  ok(
    off.includes("la página Alistar (" + RULE + ")") &&
      !/recluta \d/.test(off) &&
      !off.includes(NOTE),
    "without the map the rule says how to settle it",
  );
  ok(
    !asked("sa003").includes(RULE),
    "a card that leaves the bot nothing to choose names no rule",
  );
  // the half of the card in use, and what to choose before noting it on the map
  const { title, combatTitle } = engine.cardById.sa036;
  ok(
    byHand.includes(title) &&
      !byHand.includes(combatTitle) &&
      asked("sa036", { combat: true }).includes(combatTitle),
    "only the half in use is shown",
  );
  ok(
    byHand.indexOf("regla 17") < byHand.indexOf(NOTE),
    "first what to choose, then that it is noted on the map",
  );
  // the armies a card moves: the bot chooses them next, or the player with the list of the Army page
  const LIST = "Ejército de la Sombra de mayor";
  const four = asked("sa048", { judged: true });
  ok(
    four.includes("qué Ejércitos mueve con la carta, de uno en uno") &&
      !four.includes(NOTE) &&
      !four.includes(LIST),
    "«La Sombra se Mueve»: the app goes on with its armies",
  );
  const told = asked("sa048", { map: SUGGEST });
  ok(
    told.includes(NOTE) &&
      told.includes("página Ejército") &&
      told.includes(LIST),
    "as a suggestion, the player has the list that decides",
  );
  const combat = asked("sa019", { combat: true });
  ok(
    combat.includes("como Carta de Combate") &&
      !/recluta \d Regular/.test(combat),
    "as a combat card it musters nobody",
  );
  // what a Combat card leaves the bot to choose (ref/card-choices.js), and why it is this one, folded
  ok(
    asked("sa005", { combat: true }).includes(
      "su Liderazgo no cuenta en esta ronda",
    ),
    "«Crueles como la Muerte» says what losing Leadership is",
  );
  ok(
    asked("sa028", { combat: true }).includes("(regla 13)"),
    "«Asalto Implacable» says how far el Ojo goes",
  );
  for (const id of ["sa005", "sa019", "sa028"])
    ok(
      !asked(id, { combat: true }).includes(RULE),
      "the Combat half of " + id + " does not send anyone to a page",
    );
  ok(
    /<details[^>]*><summary>Por qué juega esta<\/summary>/.test(
      asked("sa019", { combat: true, steps: ["Carta de Estrategia → una"] }),
    ),
    "how the list has picked the card is folded",
  );
}
// The player's cards on the table that may keep the bot from acting are named with the step, one or several.
function checkBlockingCardsNote() {
  const step = (titles) => {
    const state = engine.newState({ tracker: true, wome: false });
    state.phase = engine.PHASE.P5;
    state.map.tableCards.fp = titles;
    engine.startWalk(state, "AR", "Ejército", {
      die: engine.DIE_REQUIREMENT.ARMY,
    });
    Object.assign(state.walk, {
      page: "AR",
      node: "moveN",
      prompt: {
        type: PROMPT.ACTION,
        node: "moveN",
        text: "Mover",
        page: "AR",
        kind: "A",
      },
    });
    ui.setState(state);
    return fakeWindow.promptHTML(state.walk);
  };
  ok(
    step(["Prueba"]).includes("«Prueba». Si impide esta acción"),
    "one card on the table is spoken of as one",
  );
  ok(
    step(["Prueba", "Otra"]).includes(
      "«Prueba», «Otra». Si una de ellas impide esta acción",
    ),
    "several, as several",
  );
}
// The rounds in which a card of the bot's keeps the player from using a Combat Card: the first one of a siege its card has
// started, unless a Companion takes part, and any battle in Minas Tirith under «La Locura de Denethor».
function checkCombatCardNotes() {
  const FIRST = "tú eliges siempre antes",
    BARRED = "no puedes usar una Carta de Combate";
  const form = ({ card = null, chars = {}, table = [], round = 1 } = {}) => {
    const state = engine.newState({
      dice: true,
      cards: true,
      tracker: true,
      wome: false,
    });
    const { map } = state;
    engine.setArmy(map, "minasTirith", "gondor", {});
    engine.setArmy(map, "minasTirith", "sauron", { regular: 6, nazgul: 1 });
    map.keeps.minasTirith = { gondor: { regular: 3 } };
    Object.assign(map.chars, chars);
    state.cards.table = table;
    engine.noteBattle(map, {
      attacker: "minasTirith",
      defender: engine.keepOf("minasTirith"),
      card,
    });
    ui.setState(state);
    return fakeWindow.battleFormHTML({ text: "Batalla", round });
  };
  const says = (what, html, wanted, not) =>
    ok(html.includes(wanted) && !html.includes(not), what);
  says("an assault with a die", form(), FIRST, BARRED);
  const grond = form({ card: "sa012" });
  says("the first round of the card", grond, BARRED, FIRST);
  ok(
    grond.includes("ningún Compañero") &&
      grond.includes("dura 3 Rondas de Combate: esta es la 1.ª"),
    "and why, and how many rounds the card gives",
  );
  ok(
    !form({ card: "sa012", round: 4 }).includes("Rondas de Combate"),
    "a fourth round is not the card's",
  );
  says(
    "with a Companion",
    form({ card: "sa012", chars: { boromir: "minasTirith" } }),
    FIRST,
    BARRED,
  );
  says("its second round", form({ card: "sa012", round: 2 }), FIRST, BARRED);
  says("Denethor's folly", form({ table: ["sa007"], round: 2 }), BARRED, FIRST);
  ui.setState(null);
}
// A card the app draws by itself: the player reads that it is done, before and after going on.
function checkDrawnCard() {
  const state = engine.newState({
    dice: true,
    cards: true,
    tracker: true,
    wome: false,
  });
  state.phase = engine.PHASE.P5;
  state.strategy = engine.STRATEGY.MILITARY;
  state.cards.hand = [];
  state.dice.pool = [
    { kind: engine.DIE_KIND.ACTION, face: "Event", status: "avail" },
  ];
  engine.startWalk(state, "EV", "Evento", {
    die: engine.DIE_REQUIREMENT.EVENT,
    dieIndex: 0,
  });
  ui.setState(state);
  const html = fakeWindow.promptHTML(state.walk);
  ok(
    /class="q">El Ojo: Robar [^.]*\.<\/p>/.test(html) &&
      html.includes("tú no tienes que hacer nada") &&
      html.includes("el Ojo tiene ahora 1 Carta de Evento.") &&
      html.includes(">Continuar</button>"),
    "a draw is told as done by the app",
  );
  engine.answer(state, "done");
  const result = fakeWindow.resultHTML(state.walk);
  ok(
    /El Ojo actúa: Robar [^.]*<\/div>/.test(result) &&
      result.includes("el Ojo tiene ahora 1 Carta de Evento."),
    "and so it is once the action is over",
  );
}
// What the rules made follow from the last action, and Saruman's Leadership, asked beside it; and the log, without the
// app's own notes about its walks.
function checkPanelNotes() {
  const state = engine.newState({
    dice: true,
    cards: true,
    tracker: true,
    wome: false,
  });
  ui.setState(state);
  ok(
    ui.newsHTML([]) === "" &&
      ui
        .newsHTML([{ text: "Mapa: gira la ficha de <Rohan>." }])
        .includes("<li>Gira la ficha de &lt;Rohan&gt;.</li>"),
    "the news say what to do on the table, escaped",
  );
  const lead = 'data-bot-map="saruman"';
  const without = fakeWindow.gameHTML();
  state.map.chars.saruman = "orthanc";
  const withHim = fakeWindow.gameHTML();
  state.map.sarumanLead = 1;
  ok(
    !without.includes(lead) &&
      withHim.includes(lead) &&
      !fakeWindow.gameHTML().includes(lead),
    "Saruman's Leadership is asked while he is in play and nobody has said it",
  );
  engine.log(state, "Recorrido: Evento desde «Evento».");
  engine.log(state, "Pasas.");
  const log = fakeWindow.gameHTML().split('class="log"')[1];
  ok(
    log.includes("Pasas.") && !log.includes("Recorrido:"),
    "the log leaves out the walks",
  );
}
// The tracker's Declared row shows, in the full and the minimal tracker, only while a card a declaration may discard
// is on the table.
function checkDeclaredRow() {
  for (const tracker of [true, false]) {
    const state = engine.newState({
      dice: true,
      cards: true,
      tracker,
      wome: false,
    });
    ui.setState(state);
    state.cards.table = [engine.CARD.THREATS_AND_PROMISES];
    const without = fakeWindow.gameHTML();
    state.cards.table.push(engine.CARD.WORN_WITH_SORROW);
    const withCard = fakeWindow.gameHTML();
    ok(
      !without.includes('id="t-fs-declared"') &&
        withCard.includes('id="t-fs-declared"') &&
        withCard.includes('aria-describedby="t-fs-declared-what"'),
      "tracker " +
        (tracker ? "full" : "minimal") +
        ": the Declared row shows only with Flocks of Crebain or Worn with Sorrow and Toil on the table",
    );
  }
}
function main() {
  playGames();
  checkDeclaredRow();
  checkArmyMovePrompts();
  checkSituationalPrompt();
  checkConditionListPrompt();
  checkPlayCardPrompt();
  checkBlockingCardsNote();
  checkCombatCardNotes();
  checkDrawnCard();
  checkPanelNotes();
  checkBlockedQuestionHidesHand();
  checkPromptTypesRendered();
  renderStatelessModals();
  renderEveryCard();
  checkPageSVGs();
  checkRoutes();
  console.log(fails ? fails + " failure(s)" : "all render checks passed");
  process.exit(fails ? 1 : 0);
}
main();
