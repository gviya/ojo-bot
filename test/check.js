// Static consistency checks between the walker / the engine, the UI and the flowchart, card, reference and arrow data.
// Exit 1 on any failure.
import fs from "node:fs";
import os from "node:os";
import { execFile } from "node:child_process";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import anchors from "../src/flow/anchors.json" with { type: "json" };
import * as fakeWindow from "./load.js";
const FLOW = fakeWindow.OJO_FLOW,
  NODE = fakeWindow.OJO_NODE,
  NODE_KIND = fakeWindow.OJO_NODE_KIND,
  EDGE = fakeWindow.OJO_EDGE,
  engine = fakeWindow.OJO,
  { GLOSSARY, GLOSSARY_ALIASES, RULES, TURN, QUESTIONS, HELPERS } = fakeWindow,
  { ASKED_STARTS, CARD_CHOICES, COMBAT_CHOICES, NO_CHOICE, NO_COMBAT_CHOICE } =
    fakeWindow,
  { BATTLE_FACTS, DEEDS, GUIDE, LINE_MEANING, LISTS, ART } = fakeWindow;
const SRC_DIR = path.join(import.meta.dirname, "..", "src");
// The card data as it stands: a card added, dropped or moved between decks or sets changes these on purpose.
const CARD_COUNT = 79;
const CARDS_PER_DECK = { C: 25, S: 28, F: 20, B: 6 };
const CARDS_PER_SET = { "2E": 48, WoME: 29, "WoME-rev": 2 };
// The decks a new game deals: 24 Character and 24 Strategy cards, and with WoME (whose cards replace base ones, WoME
// rules setup) the same plus 20 Faction Event cards.
const BUILT_DECK_SIZES = {
  base: { C: 24, S: 24, F: 0 },
  wome: { C: 24, S: 24, F: 20 },
};
const CARD_TYPES = ["Character", "Army", "Muster"];
const INIT_RANGE = /^\d+-\d+$/; // an initiative given as a range, "3-5"
const CARD_TEXT_FIELDS = [
  "title",
  "cond",
  "text",
  "combatTitle",
  "combatCond",
  "combatText",
  "reminder",
];
// *term* in any text (ui/dom.js MARKUP_TERM), and "regla N" / "reglas N y M" citations.
const MARKUP_TERM = /\*([^*]+)\*/g;
const RULE_CITATION = /\breglas? (\d+)(?:\s*(?:y|a|-|–)\s*(\d+))?/g;
// A "[PROMPT.NAME]:" key of a handler table.
const PROMPT_KEY = /\[PROMPT\.([A-Z_]+)\]:/g;
let fails = 0;
const fail = (message) => {
  fails++;
  console.log("FAIL", message);
};
// A "PAGE.node" string literal, as the walker's handler tables and jump specs use them.
const NODE_KEY = /"([A-Z0-9]+)\.([A-Za-z0-9]+)"/g;
const WALK_DIR = path.join(import.meta.dirname, "..", "src", "walk");
const MIN_NODE_KEYS = 129; // the keys the walker held when this check was written; a split that lost a file would show here
// Every "PAGE.node" key in the walker's modules names a real node. Returns how many keys were checked, so a regex that
// stops matching (or a module the scan no longer reaches) is visible.
function checkNodeKeysExist() {
  const keys = new Set();
  for (const file of fs.readdirSync(WALK_DIR, { recursive: true })) {
    if (!file.endsWith(".js")) continue;
    const source = fs.readFileSync(path.join(WALK_DIR, file), "utf8");
    for (const [, pageKey, nodeId] of source.matchAll(NODE_KEY)) {
      if (!FLOW[pageKey]) continue;
      keys.add(pageKey + "." + nodeId);
      if (!FLOW[pageKey].nodes[nodeId])
        fail(file + " refers to missing node " + pageKey + "." + nodeId);
    }
  }
  if (keys.size < MIN_NODE_KEYS)
    fail("only " + keys.size + " node keys found under src/walk/");
  return keys.size;
}
// Every criterion on a card priority list is understood by criterionTest.
function checkCardCriteriaResolve(state) {
  for (const nodeKey of engine.CARD_CRITERIA_NODES) {
    const [pageKey, nodeId] = nodeKey.split(".");
    const node = FLOW[pageKey]?.nodes[nodeId];
    if (!node) {
      fail("card list " + nodeKey + " missing");
      continue;
    }
    for (const criterion of NODE.extra(node).items)
      if (
        !engine.criterionTest(criterion, state, null, {
          eventFull: false,
          factionFull: false,
        })
      )
        fail(nodeKey + ': criterionTest cannot resolve "' + criterion + '"');
  }
}
// The labels a decision's two arrows may carry: Yes and No, or one of them and an unlabelled arrow (taken for the
// other answer, walk/graph.js edgeFor). Two Yes arrows would leave No with no arrow.
const DECISION_LABELS = ["Yes,No", "Yes,", "No,"];
function checkDecisionLabels(pageKey, nodeId, outEdges) {
  const labels = outEdges
    .map((edge) => EDGE.label(edge) ?? "")
    .sort((a, b) => b.localeCompare(a))
    .join(",");
  if (!DECISION_LABELS.includes(labels))
    fail(pageKey + "." + nodeId + ' has arrows labelled "' + labels + '"');
}
// Every grey box has a JUMPS entry; every decision has two arrows labelled Yes/No; every non-action box has a way out.
function checkFlowchartShape() {
  for (const pageKey in FLOW)
    for (const nodeId in FLOW[pageKey].nodes) {
      const node = FLOW[pageKey].nodes[nodeId];
      const kind = NODE.kind(node);
      const outEdges = FLOW[pageKey].edges.filter(
        (edge) => EDGE.from(edge) === nodeId,
      );
      if (kind === NODE_KIND.JUMP && !engine.jumpSpec(NODE.text(node)))
        fail(
          "no JUMPS entry for " +
            pageKey +
            "." +
            nodeId +
            ' "' +
            engine.normalizeText(NODE.text(node)) +
            '"',
        );
      if (kind === NODE_KIND.DECISION || kind === NODE_KIND.FOLLOW_UP) {
        if (outEdges.length === 2)
          checkDecisionLabels(pageKey, nodeId, outEdges);
        else
          fail(pageKey + "." + nodeId + " has " + outEdges.length + " arrows");
      }
      if (
        !outEdges.length &&
        ![NODE_KIND.ACTION, NODE_KIND.JUMP, NODE_KIND.NOTE].includes(kind)
      )
        fail(pageKey + "." + nodeId + " (" + kind + ") has no arrow out");
    }
}
// The start points the walker names in code: the phase walks and battle rounds (walk/phases.js) and "Alistar 2" for a
// die set aside for a minion (walk/actions.js, walk/jumps.js). beginWalk throws on one that does not exist.
const CODE_START_POINTS = {
  C14: ["Inicio de la partida", "Fase 1", "Fase 2", "Fase 3", "Fase 4"],
  M14: ["Fase 1", "Fase 3", "Fase 4"],
  C5: ["Fase 5"],
  M5: ["Fase 5"],
  BA: ["Batalla", "Batalla (siguiente ronda)"],
  MU: ["Alistar 2"],
};
// Every start point a grey box's JUMPS entry or the code names exists on its page. Returns how many were checked.
function checkStartPointsResolve() {
  const named = [];
  for (const pageKey in FLOW)
    for (const nodeId in FLOW[pageKey].nodes) {
      const node = FLOW[pageKey].nodes[nodeId];
      const spec =
        NODE.kind(node) === NODE_KIND.JUMP && engine.jumpSpec(NODE.text(node));
      if (spec?.start)
        named.push([spec.page, spec.start, pageKey + "." + nodeId]);
    }
  for (const key of Object.keys(ASKED_STARTS)) {
    const [page, id] = key.split(".");
    const node = FLOW[page]?.nodes[id];
    if (!node || NODE.kind(node) !== NODE_KIND.START)
      fail("ASKED_STARTS names a point that does not exist: " + key);
  }
  for (const page in CODE_START_POINTS)
    for (const start of CODE_START_POINTS[page])
      named.push([page, start, "code"]);
  for (const [page, start, where] of named)
    if (!FLOW[page] || !engine.findStart(page, start))
      fail(where + ': no start point "' + start + '" on ' + page);
  return named.length;
}
// Every card of the base game says what it leaves the bot to choose, or that it leaves nothing (ref/card-choices.js), and
// the lists it sends the player to are lists.
function checkCardChoices() {
  const base = fakeWindow.OJO_CARDS.filter((card) => card.set === "2E");
  for (const { id } of base)
    if (Object.hasOwn(CARD_CHOICES, id) === NO_CHOICE.has(id))
      fail("card " + id + " has to be in one of CARD_CHOICES and NO_CHOICE");
  const known = new Set(base.map(({ id }) => id));
  for (const id of [...Object.keys(CARD_CHOICES), ...NO_CHOICE])
    if (!known.has(id)) fail("ref/card-choices.js names no base card: " + id);
  const titles = new Set(base.map(({ combatTitle }) => combatTitle));
  for (const title of titles)
    if (Object.hasOwn(COMBAT_CHOICES, title) === NO_COMBAT_CHOICE.has(title))
      fail(
        "«" +
          title +
          "» has to be in one of COMBAT_CHOICES and NO_COMBAT_CHOICE",
      );
  for (const title of [...Object.keys(COMBAT_CHOICES), ...NO_COMBAT_CHOICE])
    if (!titles.has(title))
      fail("ref/card-choices.js names no Combat card: " + title);
  for (const [id, { list, afterList }] of Object.entries(CARD_CHOICES))
    for (const key of [list, afterList].filter(Boolean)) {
      const [page, nodeId] = key.split(".");
      const node = FLOW[page]?.nodes[nodeId];
      if (!node || !NODE.extra(node).items || !Object.hasOwn(LISTS, key))
        fail("card " + id + " names a list that does not exist: " + key);
    }
}
// The card's pre/cpre keys resolve (the engine throws on an unknown key).
function checkCardPreconditions(state, card) {
  if (card.pre) {
    try {
      engine.precondition(state, card.id);
    } catch (error) {
      fail(card.id + ' pre "' + card.pre + '": ' + error.message);
    }
  }
  if (card.cpre) {
    try {
      engine.combatPrecondition({ ...state, battle: { figures: {} } }, card);
    } catch (error) {
      fail(card.id + ' cpre "' + card.cpre + '": ' + error.message);
    }
  }
}
// The card's deck, effect and onTable flags are consistent with each other and with the condition text.
function checkCardEffectFlags(card) {
  if (card.deck === engine.DECK.CALL_TO_BATTLE && !card.faction)
    fail(card.id + " Call to Battle card without a faction");
  if (card.effect && !Object.keys(engine.CARD_EFFECTS).includes(card.effect))
    fail(card.id + " unknown effect " + card.effect);
  if (card.effect === engine.CARD_EFFECT.RECRUIT_FACTION && !card.faction)
    fail(card.id + " recruitFaction without a faction");
  if (!!card.onTable !== /sobre la mesa/i.test(card.cond || ""))
    fail(card.id + " onTable flag disagrees with its condition text");
}
// Every card flag key exists; every card the engine expects has its data; onTable agrees with the condition text (a transcription guard).
function checkCardFlags(state) {
  for (const card of fakeWindow.OJO_CARDS) {
    checkCardPreconditions(state, card);
    checkCardEffectFlags(card);
  }
}
// The card data: the counts, unique ids, the enums every card uses and the flags that imply each other.
function checkCardData() {
  const cards = fakeWindow.OJO_CARDS;
  const count = (field) =>
    cards.reduce((tally, card) => {
      tally[card[field]] = (tally[card[field]] || 0) + 1;
      return tally;
    }, {});
  if (cards.length !== CARD_COUNT)
    fail(cards.length + " cards, expected " + CARD_COUNT);
  const sameTally = (tally, expected) =>
    JSON.stringify(Object.entries(tally).sort()) ===
    JSON.stringify(Object.entries(expected).sort());
  if (!sameTally(count("deck"), CARDS_PER_DECK))
    fail("cards per deck " + JSON.stringify(count("deck")));
  if (!sameTally(count("set"), CARDS_PER_SET))
    fail("cards per set " + JSON.stringify(count("set")));
  if (new Set(cards.map((card) => card.id)).size !== cards.length)
    fail("duplicate card ids");
  const decks = Object.values(engine.DECK);
  for (const card of cards) {
    if (!decks.includes(card.deck))
      fail(card.id + " unknown deck " + card.deck);
    if (
      card.deck === engine.DECK.CALL_TO_BATTLE
        ? card.type != null
        : !CARD_TYPES.includes(card.type)
    )
      fail(card.id + " unknown type " + card.type); // a Call to Battle card is played by no die
    if (!card.title || typeof card.text !== "string")
      fail(card.id + " lacks a title or text");
    if (
      card.init != null &&
      typeof card.init !== "number" &&
      !INIT_RANGE.test(card.init)
    )
      fail(card.id + " init is neither a number nor a range: " + card.init);
    if (card.tableCombat && !card.onTable)
      fail(card.id + " tableCombat without onTable");
    if (!!card.combatTitle !== !!card.combatText)
      fail(card.id + " has half a combat half");
  }
}
// A new game's decks, with and without WoME, have the sizes the rulebooks set up.
function checkBuiltDecks() {
  for (const [name, expected] of Object.entries(BUILT_DECK_SIZES)) {
    const { decks } = engine.newState({ wome: name === "wome" }).cards;
    const deckKeys = new Set(Object.keys(decks).concat(Object.keys(expected)));
    for (const deckKey of deckKeys)
      if ((decks[deckKey]?.length ?? -1) !== expected[deckKey])
        fail(
          name +
            " built deck " +
            deckKey +
            " has " +
            decks[deckKey]?.length +
            " cards, expected " +
            expected[deckKey],
        );
  }
}
// The glossary key a *term* resolves to, as ui/dom.js termKey does: the term, an alias, or the term without its plural s.
function termKey(term) {
  term = term.toLowerCase().replace(/\s+/g, " ").trim();
  if (GLOSSARY[term]) return term;
  if (GLOSSARY_ALIASES[term]) return GLOSSARY_ALIASES[term];
  const singular = term.replace(/s$/, "");
  return GLOSSARY[singular] ? singular : null;
}
// Every string inside a data object: [where, text].
const stringsIn = (value, where) =>
  typeof value === "string"
    ? [[where, value]]
    : Object.entries(value ?? {}).flatMap(([key, inner]) =>
        stringsIn(inner, where + "." + key),
      );
// Every text that is shown with its markup rendered: [where, text].
function markedUpTexts() {
  const texts = [];
  for (const pageKey in FLOW)
    for (const id in FLOW[pageKey].nodes) {
      const node = FLOW[pageKey].nodes[id],
        where = pageKey + "." + id;
      texts.push([where, NODE.text(node)]);
      for (const item of NODE.items(node)) texts.push([where, item.text]);
    }
  for (const card of fakeWindow.OJO_CARDS)
    for (const field of CARD_TEXT_FIELDS)
      if (card[field]) texts.push([card.id + "." + field, card[field]]);
  for (const term in GLOSSARY) texts.push(["glossary " + term, GLOSSARY[term]]);
  for (const [section, rules] of RULES)
    for (const [number, text] of rules)
      texts.push([section + " rule " + number, text]);
  for (const [phase, text] of TURN) texts.push(["turn " + phase, text]);
  texts.push(...stringsIn(QUESTIONS, "questions"));
  texts.push(
    ...stringsIn({ BATTLE_FACTS, DEEDS, LINE_MEANING, LISTS }, "deeds"),
  );
  // the guide's own **bold** mark is not a glossary term
  texts.push(
    ...stringsIn(GUIDE, "guide").map(([where, text]) => [
      where,
      text.replaceAll("**", ""),
    ]),
  );
  texts.push(...stringsIn(HELPERS, "helpers"));
  for (const group of ["LESSONS", "BRIEF", "CONCEPTS"])
    texts.push(...stringsIn(fakeWindow[group], group));
  return texts;
}
// Every *term* names a glossary entry, every alias points at one, and every rule cited exists.
function checkReferenceText() {
  const ruleNumbers = new Set(
    RULES.flatMap(([, rules]) => rules.map(([number]) => number)),
  );
  let terms = 0,
    citations = 0;
  const checkCitations = (where, text) => {
    for (const [, from, to] of text.matchAll(RULE_CITATION)) {
      citations++;
      for (const number of [from, to]) {
        if (number === undefined) continue;
        if (!ruleNumbers.has(+number))
          fail(where + " cites rule " + number + " which does not exist");
      }
    }
  };
  for (const [where, text] of markedUpTexts()) {
    for (const [, term] of text.matchAll(MARKUP_TERM)) {
      terms++;
      if (!termKey(term))
        fail(where + ' marks "' + term + '" which is not in the glossary');
    }
    checkCitations(where, text);
  }
  for (const alias in GLOSSARY_ALIASES)
    if (!GLOSSARY[GLOSSARY_ALIASES[alias]])
      fail('alias "' + alias + '" points at a missing glossary term');
  for (const file of fs.readdirSync(SRC_DIR, { recursive: true })) {
    if (!file.endsWith(".js")) continue;
    checkCitations(
      "src/" + file,
      fs.readFileSync(path.join(SRC_DIR, file), "utf8"),
    );
  }
  return { terms, citations };
}
// ref/questions.js: each key is a box ("PAGE.node") or the text of a box, of a condition list's part or of a question
// the walker builds; each decision box has an entry; each helper it names exists.
function checkPlainQuestions() {
  const walkSource = fs
    .readdirSync(WALK_DIR, { recursive: true })
    .filter((file) => file.endsWith(".js"))
    .map((file) => fs.readFileSync(path.join(WALK_DIR, file), "utf8"))
    .join("\n");
  const boxes = new Set(),
    texts = new Set();
  const parts = [];
  for (const pageKey in FLOW)
    for (const [id, node] of Object.entries(FLOW[pageKey].nodes)) {
      const boxKey = pageKey + "." + id;
      boxes.add(boxKey);
      texts.add(NODE.text(node));
      parts.push(...NODE.items(node).map((item) => item.text));
      const decision = [NODE_KIND.DECISION, NODE_KIND.FOLLOW_UP].includes(
        NODE.kind(node),
      );
      if (decision && !QUESTIONS[boxKey] && !QUESTIONS[NODE.text(node)])
        fail(boxKey + " has no plain question: " + NODE.text(node));
    }
  // "A o b": the parts of a condition list joined into one question, the later ones in lower case
  const isPart = (key) => {
    const lower = key.toLowerCase();
    return parts.some((part) => lower.startsWith(part.toLowerCase()));
  };
  for (const [key, question] of Object.entries(QUESTIONS)) {
    if (
      !boxes.has(key) &&
      !texts.has(key) &&
      !isPart(key) &&
      !walkSource.includes(key) &&
      !/^El Ojo usa un dado de /.test(key)
    )
      fail("no box or prompt has the plain question key " + key);
    if (!question.ask?.startsWith("¿") && !question.ask?.includes("¿"))
      fail("the plain question of " + key + " is not a question");
    for (const topic of question.helper || [])
      if (!HELPERS[topic]) fail(key + " names the unknown helper " + topic);
  }
}
// ref/deeds.js: every box the player carries out says how, and every list the player resolves says what it chooses and what
// each of its lines means. The cards and dice the app handles by itself need neither.
const DEED_PAGES = ["C5", "M5", "CH", "AR", "MU", "BA", "FA"];
const WITHOUT_DEED =
  /\.(pass|discardDie|minionDie|playCharDie|playEventDie|playA|drawT|discard|end[AB]?)$/;
const CARD_LISTS =
  /^(BA\.(sortie|wk|atk|def)Pri|FA\.(play|disc|recruit)Pri|MU\.(minion|nation)Pri)$/;
function checkDeeds() {
  const boxes = new Set(),
    lines = new Set();
  for (const page of DEED_PAGES)
    for (const [id, node] of Object.entries(FLOW[page].nodes)) {
      const key = page + "." + id,
        kind = NODE.kind(node);
      boxes.add(key);
      if (
        [NODE_KIND.ACTION, NODE_KIND.STEP].includes(kind) &&
        !DEEDS[key] &&
        !WITHOUT_DEED.test(key)
      )
        fail(key + " does not say how it is done: " + NODE.text(node));
      if (kind !== NODE_KIND.PRIORITY || CARD_LISTS.test(key)) continue;
      if (!LISTS[key]) fail(key + " does not say what its list chooses");
      for (const { text } of NODE.items(node)) {
        lines.add(text);
        if (!LINE_MEANING[text]) fail(key + " does not explain: " + text);
      }
    }
  for (const key of Object.keys({ ...DEEDS, ...LISTS }))
    if (!boxes.has(key)) fail("ref/deeds.js names the unknown box " + key);
  for (const text of Object.keys(LINE_MEANING))
    if (!lines.has(text)) fail("no list has the explained line " + text);
  for (const [key, { art = [] }] of Object.entries({ ...DEEDS, ...LISTS }))
    for (const id of art) if (!ART[id]) fail(key + " names no drawing " + id);
}
// ref/guide.js: every drawing exists, every bold mark is closed, every table row has a cell per column, and a section says
// its rulebook page and something else.
function checkGuide() {
  for (const { title, page, art = [], steps, points, table } of GUIDE) {
    if (!page || !(steps || points || table))
      fail("the guide's section " + title + " is empty or has no page");
    const cells = (table ?? []).flat();
    for (const id of [...art, ...cells.map((cell) => cell.art).filter(Boolean)])
      if (!ART[id]) fail("the guide's " + title + " names no drawing " + id);
    for (const text of [...(steps ?? []), ...(points ?? []), ...cells])
      if (typeof text === "string" && text.split("**").length % 2 === 0)
        fail("the guide's " + title + " leaves a bold mark open: " + text);
    for (const row of table ?? [])
      if (row.length !== table[0].length)
        fail("the guide's " + title + " has an uneven row: " + row[0]);
  }
}
// ref/helpers.js: every step leads to a step or an end that exists, and an end can be reached from every step.
function checkHelpers() {
  for (const [topic, helper] of Object.entries(HELPERS)) {
    const reached = new Set();
    const visit = (id) => {
      if (reached.has(id)) return;
      reached.add(id);
      if (id.startsWith("end:")) {
        if (!helper.ends[id.slice(4)]) fail(topic + " has no " + id);
        return;
      }
      const step = helper.steps[id];
      if (!step) return fail("helper " + topic + " has no step " + id);
      if (!step.ask === !step.compare)
        fail(topic + "." + id + " must be a question or a comparison");
      visit(step.yes);
      visit(step.no);
    };
    visit(helper.start);
    for (const id in helper.steps)
      if (!reached.has(id)) fail(topic + "." + id + " is never reached");
    for (const end in helper.ends)
      if (!reached.has("end:" + end)) fail(topic + " never ends in " + end);
  }
}
// anchors.json has one record per arrow and every record matches an arrow (applyAnchors drops the ones that do not).
function checkAnchors() {
  const edges = Object.values(FLOW).reduce(
    (sum, page) => sum + page.edges.length,
    0,
  );
  if (anchors.length !== edges)
    fail(anchors.length + " anchor records for " + edges + " arrows");
  const matched = new Set();
  for (const record of anchors) {
    const edge = FLOW[record.p]?.edges.find(
      (candidate) =>
        EDGE.from(candidate) === record.f &&
        EDGE.to(candidate) === record.t &&
        (EDGE.label(candidate) || null) === (record.l || null),
    );
    if (!edge)
      fail(
        "anchor record matches no arrow: " +
          record.p +
          " " +
          record.f +
          "→" +
          record.t +
          (record.l ? " (" + record.l + ")" : ""),
      );
    else matched.add(edge);
  }
  if (matched.size !== edges)
    fail(matched.size + " arrows have an anchor record, " + edges + " arrows");
}
// Every prompt type has an answer handler (walk/answers.js) and a renderer (ui/prompts.js), and nothing else does.
function checkPromptTables() {
  const source = fs.readFileSync(
    path.join(SRC_DIR, "walk", "answers.js"),
    "utf8",
  );
  const handled = new Set(
    [...source.matchAll(PROMPT_KEY)].map(([, name]) => engine.PROMPT[name]),
  );
  const rendered = new Set(Object.keys(fakeWindow.PROMPT_RENDERERS));
  const types = Object.values(engine.PROMPT);
  for (const type of types) {
    if (!handled.has(type)) fail("prompt " + type + " has no answer handler");
    if (!rendered.has(type)) fail("prompt " + type + " has no renderer");
  }
  for (const type of handled)
    if (!types.includes(type))
      fail("answer handler for unknown prompt " + type);
  for (const type of rendered)
    if (!types.includes(type)) fail("renderer for unknown prompt " + type);
}
// The import cycles stay safe: each module under src/walk/, src/ui/ and src/modals/ loads first, in a fresh process,
// without reading a binding that a cycle has not yet initialised. As many processes run side by side as there are CPUs.
const LOAD_ORDER_DIRS = ["walk", "ui", "modals"];
async function checkLoadsInAnyOrder() {
  const modules = LOAD_ORDER_DIRS.flatMap((dir) =>
    fs
      .readdirSync(path.join(SRC_DIR, dir), { recursive: true })
      .filter((file) => file.endsWith(".js"))
      .map((file) => path.join(dir, file)),
  );
  const loadFirst = async (file) => {
    const url = pathToFileURL(path.join(SRC_DIR, file)).href;
    try {
      await promisify(execFile)(process.execPath, [
        "--input-type=module",
        "-e",
        "await import(" + JSON.stringify(url) + ")",
      ]);
    } catch (error) {
      fail(
        "src/" +
          file.replaceAll(path.sep, "/") +
          " cannot load first: " +
          (error.stderr.match(/\w*Error: .*/) || [error.stderr])[0],
      );
    }
  };
  const queue = modules.slice();
  // each worker loads the next module when its last one is done
  const worker = async () => {
    if (!queue.length) return;
    await loadFirst(queue.shift());
    await worker();
  };
  await Promise.all(Array.from({ length: os.availableParallelism() }, worker));
  return modules.length;
}
async function main() {
  const state = engine.newState({
    dice: true,
    cards: true,
    tracker: true,
    wome: true,
  });
  const nodeKeys = checkNodeKeysExist();
  checkCardCriteriaResolve(state);
  checkFlowchartShape();
  const startPoints = checkStartPointsResolve();
  checkCardFlags(state);
  checkCardData();
  checkCardChoices();
  checkBuiltDecks();
  const { terms, citations } = checkReferenceText();
  checkPlainQuestions();
  checkHelpers();
  checkDeeds();
  checkGuide();
  checkAnchors();
  checkPromptTables();
  const loadedFirst = await checkLoadsInAnyOrder();
  console.log(
    fails
      ? fails + " failure(s)"
      : "all checks passed (" +
          nodeKeys +
          " node keys, " +
          startPoints +
          " start points, " +
          terms +
          " glossary markers, " +
          citations +
          " rule citations, " +
          anchors.length +
          " anchor records, " +
          loadedFirst +
          " modules loaded first)",
  );
  process.exit(fails ? 1 : 0);
}
await main();
