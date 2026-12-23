// The Map window's forms (src/modals/map-forms.js): what each one offers in a region, the words on its button, what it
// refuses and why, and the change it makes to the board. Built as text, without a page.
import { MAP_FORM, MAP_FORMS, OJO, REGIONS, mapModal, OJO_UI } from "./load.js";

const FORM = MAP_FORM;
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
const expectText = (label, text, part) => {
  if (!String(text).includes(part))
    fail(label + ": «" + part + "» is missing from «" + text + "»");
};
// A game with only the armies a scenario sets, Gondor At War and the tracker on.
function emptyGame() {
  const state = OJO.newState();
  state.settings.tracker = true;
  state.board.nations.gondor = "war";
  state.board.nations.sauron = 0;
  const map = (state.map = OJO.newMap());
  map.armies = {};
  map.keeps = {};
  map.fellowship = null;
  return { state, map };
}
const words = (state, id, form, draft = {}) =>
  MAP_FORMS.formWords(state, id, { form, draft });
const run = (state, id, form, draft = {}, data) =>
  MAP_FORMS.runForm(state, id, form, draft, data);
const units = (map, place) => OJO.armyAt(map, place)?.units ?? 0;

// ---- Every region, every form: whole HTML and no holes in it

function checkEveryForm() {
  const state = OJO.newState();
  state.settings.tracker = true;
  state.map.chars.saruman = "orthanc";
  state.map.chars.witchKing = "minasMorgul";
  state.map.keeps.helmsDeep = { rohan: { regular: 1 } };
  OJO.setArmy(state.map, "helmsDeep", "rohan", { regular: 0 });
  OJO.setArmy(state.map, "helmsDeep", "isengard", { regular: 3 });
  OJO.setArmy(state.map, "edoras", "sauron", { nazgul: 1 });
  const drafts = [{}, { how: "part" }, { at: "keep" }, { byCard: true }];
  let shown = 0;
  for (const id of Object.keys(REGIONS))
    for (const form of MAP_FORMS.formsFor(state.map, id))
      for (const draft of drafts) {
        const view = { form, draft: { ...draft }, error: "Un aviso" };
        const html = MAP_FORMS.formHTML(state, id, view);
        shown++;
        if (/undefined|NaN|null|\[object/.test(html))
          fail(form + " in " + id + " has a hole: " + html.slice(0, 200));
        const named = html.match(/aria-label="[^"]*(?:<|&lt;)[^"]*"/);
        if (named) fail(form + " in " + id + " has tags in " + named[0]);
        const count = (re) => (html.match(re) ?? []).length;
        for (const tag of ["div", "p", "button", "select", "span", "ul"])
          if (
            count(new RegExp("<" + tag + "[ >]", "g")) !==
            count(new RegExp("</" + tag + ">", "g"))
          )
            fail(form + " in " + id + " leaves a <" + tag + "> open");
        const marks = MAP_FORMS.boardMarks(state, id, view);
        for (const near of marks.near ?? [])
          if (!REGIONS[near]) fail(form + " in " + id + " marks " + near);
      }
  // figures: 105 regions offer to add troops, to put them right and who is there; the others need an army
  if (shown < 105 * 3 * drafts.length) fail("only " + shown + " forms shown");
}

// ---- Moving

function checkMoving() {
  const { state, map } = emptyGame();
  OJO.setArmy(map, "minasTirith", "gondor", {
    regular: 3,
    elite: 1,
    leader: 1,
  });
  OJO.setArmy(map, "osgiliath", "gondor", { regular: 2 });
  map.chars.boromir = "minasTirith";
  expectEq(
    "the whole army",
    words(state, "minasTirith", FORM.MOVE),
    "Mover todo el Ejército",
  );
  expectText(
    "without a destination",
    run(state, "minasTirith", FORM.MOVE),
    "Falta adónde va",
  );
  expectText(
    "to a region that is not next to it",
    run(state, "minasTirith", FORM.MOVE, { to: "edoras" }),
    "no es adyacente",
  );
  expectEq(
    "the words with a destination",
    words(state, "minasTirith", FORM.MOVE, { to: "osgiliath" }),
    "Mover todo el Ejército a Osgiliath",
  );
  const part = {
    how: "part",
    to: "osgiliath",
    n: { "gondor.regular": 1, "gondor.leader": 1 },
    "char.boromir": true,
  };
  expectEq(
    "the words of a part",
    words(state, "minasTirith", FORM.MOVE, part),
    "Mover 1 Regular y 1 Líder con Boromir a Osgiliath",
  );
  expectEq("a part moves", run(state, "minasTirith", FORM.MOVE, part), "");
  expectEq(
    "who stays and who went",
    [units(map, "minasTirith"), units(map, "osgiliath"), map.chars.boromir],
    [3, 3, "osgiliath"],
  );
  expectText(
    "nothing picked",
    run(state, "minasTirith", FORM.MOVE, { how: "part", to: "osgiliath" }),
    "Elige qué se mueve",
  );
  // ten units per region
  OJO.setArmy(map, "osgiliath", "gondor", { regular: 9 });
  expectText(
    "too many units",
    run(state, "minasTirith", FORM.MOVE, { to: "osgiliath" }),
    "límite de apilamiento: 10",
  );
  // an army shuts itself in with more than five units: the rest go back when the enemy comes in (rulebook page 31)
  OJO.setArmy(map, "minasTirith", "gondor", { regular: 6 });
  expectEq(
    "it shuts itself in",
    [
      run(state, "minasTirith", FORM.MOVE, { to: "minasTirith:keep" }),
      units(map, "minasTirith:keep"),
    ],
    ["", 6],
  );
  run(state, "minasTirith", FORM.MOVE, {
    group: "minasTirith:keep|fp",
    to: "minasTirith",
  });
  expectEq("and comes out", units(map, "minasTirith"), 6);
  // an enemy army is attacked, not walked into
  OJO.setArmy(map, "southIthilien", "sauron", { regular: 1 });
  expectText(
    "into an enemy army",
    run(state, "osgiliath", FORM.MOVE, { to: "southIthilien" }),
    "Usa «Atacar»",
  );
  expectText(
    "the form offers the attack",
    MAP_FORMS.formHTML(state, "osgiliath", {
      form: FORM.MOVE,
      draft: { to: "southIthilien" },
    }),
    'data-map-form="attack" data-to="southIthilien"',
  );
  // units of a nation that is not At War stay within its borders: the region is told apart, and only a retreat or a card
  // takes them there
  OJO.setArmy(map, "folde", "rohan", { regular: 1 });
  const atPeace = MAP_FORMS.formHTML(state, "folde", {
    form: FORM.MOVE,
    draft: {},
  });
  expectText("Rohan at peace", atPeace, "de Rohan no están En Guerra");
  expectText("a retreat may take them", atPeace, "Se retira allí");
  // with a die of the player's, the map marks where the action can begin: a Character die needs a Leader or a Character
  const starts = (form, face) =>
    MAP_FORMS.boardMarks(state, null, { form, draft: {} }, { face }).near;
  OJO.setArmy(map, "lamedon", "gondor", { regular: 1, leader: 1 });
  OJO.setArmy(map, "erech", "gondor", { regular: 1 });
  const begins = (face) =>
    ["lamedon", "erech"].filter((id) => starts(FORM.MOVE, face).includes(id));
  expectEq("any die moves both", begins(null), ["lamedon", "erech"]);
  expectEq("a Character die, the led one", begins("character"), ["lamedon"]);
  OJO.setArmy(map, "lamedon", "gondor", {});
  OJO.setArmy(map, "erech", "gondor", {});
  const { near } = MAP_FORMS.boardMarks(state, "folde", {
    form: FORM.MOVE,
    draft: {},
  });
  expectEq("the border is not marked", near.includes("druadanForest"), false);
  expectEq("their own land is", near.includes("edoras"), true);
  OJO.setArmy(map, "folde", "rohan", {});
  OJO.setArmy(map, "edoras", "rohan", { regular: 1 });
  // Nazgûl on their own fly, but not into a free Stronghold; Saruman never leaves Orthanc
  OJO.setArmy(map, "minasMorgul", "sauron", { nazgul: 2 });
  expectText(
    "Nazgûl into a Stronghold",
    run(state, "minasMorgul", FORM.MOVE, { to: "minasTirith" }),
    "no pueden entrar solos",
  );
  expectEq(
    "Nazgûl fly",
    run(state, "minasMorgul", FORM.MOVE, { to: "edoras" }),
    "",
  );
  expectEq("over Edoras", OJO.nazgulIn(map, "edoras"), 2);
  expectEq("the army of Edoras is still Rohan's", units(map, "edoras"), 1);
  map.chars.saruman = "orthanc";
  OJO.setArmy(map, "orthanc", "isengard", { regular: 2 });
  run(state, "orthanc", FORM.MOVE, { to: "gapOfRohan" });
  expectEq("the army left", units(map, "gapOfRohan"), 2);
  expectEq("Saruman did not", map.chars.saruman, "orthanc");
}

// ---- Tapping the board with a form open

function checkBoardTaps() {
  const { state, map } = emptyGame();
  OJO.setArmy(map, "osgiliath", "gondor", { regular: 2 });
  OJO.setArmy(map, "southIthilien", "sauron", { regular: 2 });
  const move = { form: FORM.MOVE, draft: {} };
  const attack = { form: FORM.ATTACK, draft: {} };
  const tap = (view, id) => MAP_FORMS.tapWith(state, "osgiliath", view, id);
  expectEq("a tap picks where it goes", tap(move, "lossarnach"), {
    to: "lossarnach",
  });
  expectEq("a tap on its own region", tap(move, "osgiliath"), {});
  expectEq("a tap picks the enemy", tap(attack, "southIthilien"), {
    to: "southIthilien",
  });
  expectText(
    "a tap on a region with nobody",
    tap(attack, "lossarnach").error,
    "no puede atacar Lossarnach",
  );
  expectEq(
    "with another form it opens the region",
    tap({ form: FORM.FIX, draft: {} }, "lossarnach"),
    null,
  );
  const marks = MAP_FORMS.boardMarks(state, "osgiliath", attack);
  expectEq("the enemy lights up", marks, {
    near: ["southIthilien"],
    target: "southIthilien",
  });
  expectEq(
    "every way out lights up, but the enemy's region",
    MAP_FORMS.boardMarks(state, "osgiliath", move).near.toSorted(),
    [...OJO.neighboursOf("osgiliath")]
      .filter((id) => id !== "southIthilien")
      .toSorted(),
  );
}

// ---- Attacking

function checkAttacking() {
  const { state, map } = emptyGame();
  OJO.setArmy(map, "osgiliath", "gondor", { regular: 2 });
  OJO.setArmy(map, "southIthilien", "sauron", { regular: 2 });
  expectEq(
    "the only enemy is picked",
    words(state, "osgiliath", FORM.ATTACK),
    "Atacar Ithilien del Sur",
  );
  expectEq(
    "the battle",
    MAP_FORMS.battleFor(state, "osgiliath", {}),
    "osgiliath>southIthilien",
  );
  expectEq("it may begin", run(state, "osgiliath", FORM.ATTACK), "");
  OJO.setArmy(map, "northIthilien", "sauron", { regular: 1 });
  expectText(
    "two enemies and none picked",
    run(state, "osgiliath", FORM.ATTACK),
    "Elige a quién ataca",
  );
  state.walk = { done: false };
  expectText(
    "in the middle of the bot's walk",
    run(state, "osgiliath", FORM.ATTACK, { to: "northIthilien" }),
    "El Ojo está decidiendo",
  );
  state.walk = null;
  // with nobody in reach there is no button
  OJO.setArmy(map, "dolAmroth", "gondor", { regular: 1 });
  expectEq("nobody to attack", words(state, "dolAmroth", FORM.ATTACK), "");
  // a sortie from a besieged Stronghold, and the assault on it
  map.keeps.minasTirith = { gondor: { regular: 2 } };
  OJO.setArmy(map, "minasTirith", "sauron", { regular: 4 });
  expectEq(
    "the assault and the sortie",
    [
      MAP_FORMS.battleFor(state, "minasTirith", {
        group: "minasTirith|shadow",
        to: "minasTirith:keep",
      }),
      MAP_FORMS.battleFor(state, "minasTirith", {
        group: "minasTirith:keep|fp",
        to: "minasTirith",
      }),
    ],
    ["minasTirith>minasTirith:keep", "minasTirith:keep>minasTirith"],
  );
}

// ---- Losses

function checkLosses() {
  const { state, map } = emptyGame();
  OJO.setArmy(map, "osgiliath", "gondor", { regular: 2, elite: 1, leader: 1 });
  map.chars.boromir = "osgiliath";
  expectText(
    "nothing picked",
    run(state, "osgiliath", FORM.LOSS),
    "Elige qué pierde",
  );
  const some = { n: { "gondor.regular": 1, "gondor.reduce": 1 } };
  expectEq(
    "the words",
    words(state, "osgiliath", FORM.LOSS, some),
    "Quitar 1 Regular y cambiar 1 Élite por un Regular",
  );
  expectText(
    "more Elites than there are",
    run(state, "osgiliath", FORM.LOSS, {
      n: { "gondor.elite": 1, "gondor.reduce": 1 },
    }),
    "No hay tantas Élites",
  );
  run(state, "osgiliath", FORM.LOSS, some);
  expectEq(
    "one Regular fallen, the Elite reduced",
    OJO.armyAt(map, "osgiliath").nations.gondor,
    { regular: 2, elite: 0, leader: 1, nazgul: 0 },
  );
  const all = { n: { "gondor.regular": 2 } };
  expectText(
    "who falls with the last unit",
    MAP_FORMS.formHTML(state, "osgiliath", { form: FORM.LOSS, draft: all }),
    "caen también sus Líderes y Boromir",
  );
  run(state, "osgiliath", FORM.LOSS, all);
  expectEq("nobody is left", OJO.armyAt(map, "osgiliath"), null);
  expectEq("Boromir falls", map.chars.boromir, undefined);
  // an attack that nobody has noted moves its nations on the Political Track
  OJO.setArmy(map, "westemnet", "rohan", { regular: 2 });
  const before = OJO.trackSteps(state, "rohan");
  run(state, "westemnet", FORM.LOSS, {
    n: { "rohan.regular": 1 },
    attacked: true,
  });
  expectEq(
    "Rohan wakes up and advances",
    [state.board.nations.rohan, OJO.trackSteps(state, "rohan")],
    ["active", before - 1],
  );
}

// ---- Troops that arrive, and putting the figures right

function checkFigures() {
  const { state, map } = emptyGame();
  const reserve = map.reserve.gondor.regular;
  expectText(
    "nothing picked",
    run(state, "minasTirith", FORM.MUSTER),
    "Elige qué figuras llegan",
  );
  const two = { n: { "gondor.regular": 2 } };
  expectEq(
    "the words",
    words(state, "minasTirith", FORM.MUSTER, two),
    "Añadir 2 Regulares de Gondor",
  );
  run(state, "minasTirith", FORM.MUSTER, two);
  expectEq(
    "two Regulars from the reinforcements",
    [units(map, "minasTirith"), map.reserve.gondor.regular],
    [2, reserve - 2],
  );
  // into a besieged Stronghold they go inside
  map.keeps.dolAmroth = { gondor: { regular: 1 } };
  OJO.setArmy(map, "dolAmroth", "se", { regular: 3 });
  run(state, "dolAmroth", FORM.MUSTER, { n: { "gondor.regular": 1 } });
  expectEq("inside", units(map, "dolAmroth:keep"), 2);
  // putting it right starts with what the map has
  const draft = {};
  expectEq(
    "what is there now",
    words(state, "minasTirith", FORM.FIX, draft),
    "Dejar 2 Regulares de Gondor",
  );
  draft.n["gondor.elite"] = 1;
  draft.n["gondor.regular"] = 0;
  run(state, "minasTirith", FORM.FIX, draft);
  expectEq("as on the table", OJO.armyAt(map, "minasTirith").nations.gondor, {
    regular: 0,
    elite: 1,
    leader: 0,
    nazgul: 0,
  });
  expectText(
    "two armies cannot share a region",
    run(state, "minasTirith", FORM.FIX, {
      nation: "sauron",
      fixes: "minasTirith|sauron",
      n: { "sauron.regular": 1 },
    }),
    "Ejército del otro bando",
  );
}

// ---- Who holds the region, the Fellowship and the Characters

function checkDeeds() {
  const { state, map } = emptyGame();
  const steps = OJO.trackSteps(state, "rohan");
  run(state, "edoras", "control");
  expectEq(
    "Edoras is captured and Rohan advances",
    [OJO.controller(map, "edoras"), OJO.trackSteps(state, "rohan")],
    ["shadow", steps - 1],
  );
  run(state, "edoras", "control");
  expectEq("and taken back", OJO.controller(map, "edoras"), "fp");
  run(state, "edoras", "fellowship");
  expectEq("the Fellowship", map.fellowship, "edoras");
  state.board.nations.rohan = "passive";
  run(state, "edoras", "wake");
  expectEq("Rohan is active", state.board.nations.rohan, "active");
  run(state, "minasMorgul", "placeChar", { char: "witchKing" });
  expectEq(
    "the Witch-king enters play",
    [map.chars.witchKing, state.board.chars.witchKing],
    ["minasMorgul", OJO.MINION_STATUS.IN_PLAY],
  );
  run(state, "minasMorgul", "charFalls", {}, { char: "witchKing" });
  expectEq(
    "and falls",
    [map.chars.witchKing, state.board.chars.witchKing],
    [undefined, OJO.MINION_STATUS.ELIMINATED],
  );
  run(state, "orthanc", "lead", {}, { id: "1" });
  expectEq("Saruman's Leadership", map.sarumanLead, 1);
}

// The bot's figures changed by hand while its step is open: the app does not move them again.
function checkByHand() {
  const { state, map } = emptyGame();
  OJO.setArmy(map, "minasMorgul", "sauron", { regular: 3 });
  state.walk = {
    page: "AR",
    node: "moveN",
    die: "Army",
    trail: [],
    stack: [],
    prompt: { type: "action", armyMove: true },
  };
  run(state, "minasMorgul", FORM.MOVE, { to: "southIthilien" });
  expectEq("noted on the step", state.walk.prompt.byHand, true);
  expectEq(
    "and as the army this die has moved",
    state.walk.armyMoved,
    "southIthilien",
  );
}

// ---- The window

// Its parts and its panel, for a game on the screen; opened on a form, it asks which region.
function checkWindow() {
  OJO_UI.setState(null);
  expectText("without a game", mapModal.content({}).body, "Empieza o carga");
  const state = OJO.newState();
  OJO_UI.setState(state);
  const show = (arg) => {
    const modal = { name: "map", arg };
    mapModal.beforeRender(modal);
    return mapModal.content(modal);
  };
  const first = show({ region: "minasTirith" });
  for (const part of [
    "Tablero",
    "Marcador Político",
    "Cartas en mesa",
    "Ejércitos",
    "Jugadas",
  ])
    expectText("the window's parts", first.tools, part);
  const at = (part) => first.body.indexOf(part);
  if (!(at("mapBoard") < at("map-region") && at("map-region") < at("map-name")))
    fail(
      "the map does not come first, with the search and the region under it",
    );
  expectText("what the region is", first.body, "Baluarte de Gondor, 2 Puntos");
  expectText("who is there", first.body, "<b>Tu Ejército:</b>");
  expectText(
    "opened on a form",
    show({ region: "minasTirith", form: FORM.LOSS }).body,
    "Quitar bajas en Minas Tirith",
  );
  expectText(
    "a form with no region yet",
    show({ form: FORM.MOVE }).body,
    "Toca en el mapa el Ejército que se mueve",
  );
  expectText(
    "a form the region does not offer",
    show({ region: "lossarnach", form: FORM.MOVE }).body,
    "En Lossarnach no hay ningún Ejército",
  );
  expectText("every army", show({ tab: "list" }).body, "Tus Ejércitos");
  show({ tab: "map" });
  mapModal.onClose();
  OJO_UI.setState(null);
}

checkEveryForm();
checkMoving();
checkBoardTaps();
checkAttacking();
checkLosses();
checkFigures();
checkDeeds();
checkByHand();
checkWindow();
console.log(fails ? fails + " failure(s)" : "the map's forms work");
process.exit(fails ? 1 : 0);
