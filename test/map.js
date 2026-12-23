// The board data in src/ref/map.js: every region is used and named once, every border joins two real regions once,
// every region can be reached from every other, the nations and settlements are the ones the rulebook counts, and the
// starting armies are the ones on pages 16 and 17. Also the drawn map's layout and the Political Track.
import {
  countedCasualties,
  battlePickerHTML,
  cardReading,
  exposedArmyReading,
  mapReading,
  botMapHTML,
  ringArmyReading,
  situationalReading,
  setCasualtyDraft,
  NO_CASUALTIES,
  BORDERS,
  LABEL_SIZE,
  PLACES,
  SHEET,
  OJO,
  RANGES,
  RIVERS,
  insideRings,
  labelAt,
  mapLines,
  meetings,
  onDrawnLand,
  nameLines,
  shadowTableCards,
  tableCardsHTML,
  FP_TABLE_CARDS,
  mayBlock,
  OJO_MENTOR,
  RESERVE,
  START,
  ZONES,
  neighbours,
  REGIONS,
} from "./load.js";

let fails = 0;
const fail = (message) => {
  fails++;
  console.error("FAIL " + message);
};

// A walk that stands at a box with a die, as the plans and the readings of the map need it.
function standAt(state, key, { die = "Army", armyMoves = 0, ...walk } = {}) {
  const [page, node] = key.split(".");
  state.walk = {
    page,
    node,
    die,
    armyMoves,
    stack: [],
    trail: [],
    prompt: { type: "action", armyMove: page === "AR" && !armyMoves },
    ...walk,
  };
  return state;
}
const planAt = (state, key, walk) =>
  OJO.planFor(standAt(state, key, walk), key);
// What the app puts on the map for a step, with the casualties counted on the screen.
const autoBotMap = (state, key, answer) =>
  OJO.carryOut(
    state,
    key,
    answer,
    key === "BA.removeCas" ? countedCasualties(state) : undefined,
  );
// The step done, with one of its buttons.
function press(state, key, answer, walk) {
  standAt(state, key, walk);
  autoBotMap(state, key, answer);
}
const answerAt = (state, key, walk) =>
  mapReading(standAt(state, key, walk))?.answer ?? null;

const ids = Object.keys(REGIONS);
const NATIONS = [
  "dwarves",
  "elves",
  "gondor",
  "north",
  "rohan",
  "isengard",
  "sauron",
  "se",
];
const SITES = ["town", "city", "stronghold", "fortification"];

function checkRegions() {
  const names = new Set();
  for (const [id, { name, nation, site }] of Object.entries(REGIONS)) {
    if (!name) fail(id + " has no name");
    if (names.has(name)) fail("two regions are called " + name);
    names.add(name);
    if (nation !== undefined && !NATIONS.includes(nation))
      fail(id + " has an unknown nation " + nation);
    if (site !== undefined && !SITES.includes(site))
      fail(id + " has an unknown site " + site);
  }
}

function checkBorders() {
  const seen = new Set();
  for (const [a, b, ...rest] of BORDERS) {
    if (!REGIONS[a] || !REGIONS[b])
      fail("a border names no region: " + a + " " + b);
    if (a === b) fail(a + " borders itself");
    if (rest.length)
      fail("the border " + a + " " + b + " has more than two regions");
    const key = [a, b].sort().join(" ");
    if (seen.has(key)) fail("the border " + key + " is listed twice");
    seen.add(key);
  }
  for (const id of ids)
    if (!neighbours(id).length) fail(id + " borders no region");
  // Every region can be reached from Bree, walking only through borders.
  const reached = new Set(["bree"]);
  const queue = ["bree"];
  while (queue.length)
    for (const next of neighbours(queue.shift()))
      if (!reached.has(next)) reached.add(next) && queue.push(next);
  for (const id of ids)
    if (!reached.has(id)) fail(id + " cannot be reached from Bree");
  return seen.size;
}

// Two Fortifications (page 11), eight Free Peoples Strongholds with a box on the board, and eight of the Shadow (page 11).
function checkSites() {
  const count = (site, side) =>
    ids.filter(
      (id) =>
        REGIONS[id].site === site &&
        (side === undefined ||
          ["sauron", "isengard", "se"].includes(REGIONS[id].nation) ===
            (side === "shadow")),
    ).length;
  const expect = (label, got, want) => {
    if (got !== want) fail(label + ": " + got + " instead of " + want);
  };
  expect("fortifications", count("fortification"), 2);
  expect("Free Peoples strongholds", count("stronghold", "fp"), 8);
  expect("Shadow strongholds", count("stronghold", "shadow"), 8);
  for (const id of ["osgiliath", "fordsOfIsen"])
    if (REGIONS[id].site !== "fortification")
      fail(id + " is a Fortification on page 11");
}

// The starting armies stand in real regions, within the stacking limit of 10 units, and each nation's figures add up
// to the totals the rulebook gives (start plus reinforcements).
function checkStart() {
  const TOTAL = {
    sauron: { regular: 36, elite: 6, nazgul: 8 },
    se: { regular: 24, elite: 6 },
    isengard: { regular: 12, elite: 6 },
  };
  for (const [nation, army] of Object.entries(START)) {
    if (!NATIONS.includes(nation))
      fail("START has an unknown nation " + nation);
    if (!RESERVE[nation]) fail(nation + " has no reinforcements");
    const sum = { ...RESERVE[nation] };
    for (const [id, figures] of Object.entries(army)) {
      if (!REGIONS[id]) fail(nation + " starts in no region " + id);
      const units = (figures.regular ?? 0) + (figures.elite ?? 0);
      if (units > 10) fail(id + " starts with more than 10 units");
      for (const [kind, n] of Object.entries(figures))
        sum[kind] = (sum[kind] ?? 0) + n;
    }
    for (const [kind, n] of Object.entries(TOTAL[nation] ?? {}))
      if (sum[kind] !== n)
        fail(nation + " has " + sum[kind] + " " + kind + " instead of " + n);
  }
}

// Every region sits in exactly one zone of the Map window's list.
function checkZones() {
  const seen = new Set();
  for (const [zone, members] of ZONES)
    for (const id of members) {
      if (!REGIONS[id]) fail(zone + " names no region " + id);
      if (seen.has(id)) fail(id + " is in two zones");
      seen.add(id);
    }
  for (const id of ids) if (!seen.has(id)) fail(id + " is in no zone");
}

// The app's copy of the board (engine/map.js): figures only move between places, never appear or vanish.
const total = (map, nation) => {
  const sum = {};
  const add = (counts) => {
    for (const [kind, n] of Object.entries(counts ?? {}))
      sum[kind] = (sum[kind] ?? 0) + n;
  };
  add(map.reserve[nation]);
  add(map.lost[nation]);
  for (const army of Object.values(map.armies)) add(army[nation]);
  for (const army of Object.values(map.keeps)) add(army[nation]);
  return JSON.stringify(
    Object.fromEntries(Object.entries(sum).filter(([, n]) => n)),
  );
};
const expectEq = (label, got, want) => {
  if (JSON.stringify(got) !== JSON.stringify(want))
    fail(
      label +
        ": " +
        JSON.stringify(got) +
        " instead of " +
        JSON.stringify(want),
    );
};
function checkBoardCopy() {
  const map = OJO.newMap();
  const gondor = total(map, "gondor");
  const sauron = total(map, "sauron");
  expectEq("Minas Tirith at the start", map.armies.minasTirith, {
    gondor: { regular: 3, elite: 1, leader: 1 },
  });
  expectEq(
    "distance Bree to Minas Tirith",
    OJO.distance("bree", "minasTirith"),
    8,
  );
  expectEq(
    "Osgiliath is next to Minas Tirith",
    OJO.adjacent("osgiliath", "minasTirith"),
    true,
  );
  // a move, then casualties: Free Peoples ones leave the game, Shadow ones go back to the reinforcements
  OJO.shift(map, "osgiliath", "northIthilien", "gondor", { regular: 2 });
  expectEq("Osgiliath after the move", OJO.armyAt(map, "osgiliath"), null);
  OJO.shift(map, "northIthilien", OJO.casualtyPlace("gondor"), "gondor", {
    regular: 1,
  });
  expectEq("Gondor casualties", map.lost.gondor, { regular: 1 });
  OJO.shift(map, "minasMorgul", OJO.casualtyPlace("sauron"), "sauron", {
    regular: 2,
  });
  // an Elite replaced by a Regular takes the Regular from the casualties first
  OJO.reduceElite(map, "minasTirith", "gondor");
  expectEq(
    "Minas Tirith after a reduced Elite",
    map.armies.minasTirith.gondor,
    {
      regular: 4,
      elite: 0,
      leader: 1,
    },
  );
  expectEq("Gondor casualties after the reduction", map.lost.gondor ?? {}, {
    regular: 0,
    elite: 1,
  });
  // a siege: the army inside the Stronghold and the enemy in its region
  OJO.shift(map, "minasTirith", OJO.keepOf("minasTirith"), "gondor", {
    regular: 4,
    leader: 1,
  });
  OJO.setArmy(map, "minasTirith", "sauron", { regular: 3 });
  const siege = OJO.siegeAt(map, "minasTirith");
  expectEq(
    "the siege of Minas Tirith",
    [siege?.inside.side, siege?.outside.side],
    ["fp", "shadow"],
  );
  OJO.setArmy(map, "minasTirith", "sauron", {});
  expectEq("figures kept, Gondor", total(map, "gondor"), gondor);
  expectEq("figures kept, Sauron", total(map, "sauron"), sauron);
  let refused = "";
  try {
    OJO.shift(map, "bree", "weatherHills", "north", { regular: 2 });
  } catch (error) {
    refused = error.message;
  }
  if (!refused) fail("moving figures that are not there is refused");
  // the save check accepts the copy and refuses a broken one
  const state = OJO.newState();
  state.map = map;
  try {
    OJO.migrate(JSON.parse(JSON.stringify(state)));
  } catch (error) {
    fail("a valid board copy is refused: " + error.message);
  }
  state.map.armies.nowhere = { gondor: { regular: 1 } };
  let broken = false;
  try {
    OJO.migrate(JSON.parse(JSON.stringify(state)));
  } catch {
    broken = true;
  }
  if (!broken) fail("a board copy with an unknown region is accepted");
}

// Reading the glossary words off the board copy (engine/sense.js), on positions worked out by hand.
function checkReadings() {
  const state = OJO.newState();
  state.settings.tracker = true;
  const map = state.map;
  // at the start no Shadow nation is At War: nothing is under threat, nothing is exposed, no army is mobile
  expectEq("threat at the start", OJO.underThreat(state, map), false);
  expectEq("exposed at the start", OJO.anyExposed(state, map), false);
  expectEq(
    "a mobile army at the start",
    OJO.any3(OJO.armiesOf(map, "shadow").map((e) => OJO.mobile(state, map, e))),
    false,
  );
  state.board.nations.sauron = 0;
  state.board.nations.gondor = "war";
  // Minas Tirith: (5 hits + 4 dice + 1 Leadership) × 1.5 = 15; Barad-dûr attacking: 6 hits + 5 dice + 1 Nazgûl = 12
  expectEq(
    "Minas Tirith's garrison",
    OJO.armyValue(state, map, "minasTirith", {
      role: "defend",
      stronghold: true,
    }),
    { lo: 15, hi: 15 },
  );
  expectEq(
    "Barad-dûr attacking",
    OJO.armyValue(state, map, "baradDur", { role: "attack" }),
    { lo: 12, hi: 12 },
  );
  expectEq(
    "Barad-dûr's nearest target",
    OJO.nearestTargets(state, map, "baradDur").map((t) => t.id),
    ["minasTirith"],
  );
  // an empty Pelargir: the only 2-region route from the army in North Ithilien crosses Osgiliath's army
  OJO.setArmy(map, "pelargir", "gondor", {});
  OJO.setArmy(map, "northIthilien", "sauron", {
    regular: 8,
    elite: 2,
    nazgul: 1,
  });
  const pelargir = () =>
    OJO.exposedTargets(state, map).find((e) => e.target.id === "pelargir")
      ?.exposed;
  expectEq("Pelargir behind Osgiliath", pelargir(), false);
  OJO.setArmy(map, "osgiliath", "gondor", {});
  expectEq("Pelargir with Osgiliath empty", pelargir(), true);
  const exposed = OJO.exposedPlan(state, map, OJO.ANY_DIE);
  const [step] = exposed.moves ?? [{}];
  expectEq(
    "the move towards it: one Regular, as rule 11 asks of an exposed target",
    [step.entry?.place, step.to, exposed.target?.id, step.part],
    ["northIthilien", "osgiliath", "pelargir", { sauron: { regular: 1 } }],
  );
  // a Gondor army of 4 Regulars, 6 Elites and a Leader next to Minas Morgul (16 + 5 + 1 = 22 against 16)
  OJO.setArmy(map, "southIthilien", "gondor", {
    regular: 4,
    elite: 6,
    leader: 1,
  });
  expectEq(
    "Minas Morgul under threat",
    OJO.threats(state, map).some(
      (e) => e.stronghold === "minasMorgul" && e.threat === true,
    ),
    true,
  );
  // Gondor active: a threat only from the box next to At War, and unknown while the boxes are unsure
  state.board.nations.gondor = "active";
  const morgul = () =>
    OJO.threats(state, map).find((e) => e.stronghold === "minasMorgul")?.threat;
  expectEq(
    "no threat from an active nation two boxes away",
    morgul(),
    undefined,
  );
  // one box away the army counts (glossary: amenaza), and so do its units
  state.map.track.gondor = 1;
  expectEq("an active nation one box away threatens", morgul(), true);
  state.map.track.gondor = 2;
  state.map.trackUnsure = true;
  expectEq("an active nation, boxes unsure", morgul(), null);
  state.map.trackUnsure = false;
  // Boromir adds his Leadership and his Combat Strength; Saruman's Leadership is not confirmed, so he leaves it open
  const without = OJO.armyValue(state, map, "minasTirith", { role: "defend" });
  map.chars.boromir = "minasTirith";
  const withHim = OJO.armyValue(state, map, "minasTirith", { role: "defend" });
  expectEq(
    "Boromir with four units that have two Leaders",
    [withHim.lo - without.lo, withHim.lo === withHim.hi],
    [2, true],
  );
  map.chars.saruman = "orthanc";
  const open = OJO.armyValue(state, map, "orthanc", { role: "defend" });
  if (open.lo === open.hi)
    fail("Saruman's Leadership should leave the value open");
  for (const lead of OJO.SARUMAN_LEADERSHIP) {
    map.sarumanLead = lead;
    const settled = OJO.armyValue(state, map, "orthanc", { role: "defend" });
    if (settled.lo !== settled.hi)
      fail("the value is still open with Saruman's Leadership noted: " + lead);
  }
  map.sarumanLead = null;
  map.chars.saruman = null;
  // the mentor: the Fellowship among Nazgûl, Shadow units and a Shadow Stronghold gives the Hunt 3 re-rolls
  map.fellowship = "minasMorgul";
  const hunt = OJO_MENTOR.mapWatch(state).find((item) =>
    item.title.startsWith("La Búsqueda"),
  );
  if (!/repite 3/.test(hunt?.text ?? ""))
    fail("the Hunt re-rolls at Minas Morgul: " + hunt?.text);
}

// The drawn map (src/ref/map-shapes.js): every region has its place on land inside the sheet, and only real regions are
// placed.
const onLand = (p) => onDrawnLand(p);
function checkLayout() {
  const [w, h] = SHEET;
  for (const id of ids) {
    const at = PLACES[id];
    if (!at || at[0] < 0 || at[1] < 0 || at[0] > w || at[1] > h)
      fail("the drawn map has no place on the sheet for " + id);
    else if (!onLand(at)) fail("the drawn map puts " + id + " in the sea");
  }
  for (const id of Object.keys(PLACES))
    if (!REGIONS[id]) fail("the drawn map places an unknown region " + id);
}

// The drawn land (src/ref/map-shapes.js): two regions that border meet on land; two that do not
// meet only across one of the game's mountain ranges; and no two names overlap.
function checkShapes() {
  const pair = (a, b) => [a, b].sort().join("|");
  const border = new Set(BORDERS.map(([a, b]) => pair(a, b)));
  const range = new Set();
  for (const [one, two] of RANGES)
    for (const a of one)
      for (const b of two) if (a !== b) range.add(pair(a, b));
  // how much of the line between two regions lies on land
  const onLandLength = (segments) =>
    segments.reduce((sum, [a, b]) => {
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const steps = Math.max(2, Math.ceil(length / 4));
      let on = 0;
      for (let t = 0.5; t < steps; t++)
        if (
          onLand([
            a[0] + ((b[0] - a[0]) * t) / steps,
            a[1] + ((b[1] - a[1]) * t) / steps,
          ])
        )
          on++;
      return sum + (length * on) / steps;
    }, 0);
  const met = meetings();
  for (const key of border)
    if (onLandLength(met.get(key) ?? []) < 6)
      fail("the drawn land of " + key.replace("|", " and ") + " does not meet");
  for (const [key, segments] of met)
    if (!border.has(key) && !range.has(key) && onLandLength(segments) > 1)
      fail(
        "the drawn land of " +
          key.replace("|", " and ") +
          " meets, but they do not border",
      );
  // the names: a box per name, from its lines (a letter is about half the size wide)
  const boxes = ids.map((id) => {
    const lines = nameLines(id);
    const [lx, ly] = labelAt(id);
    const width =
      Math.max(...lines.map((line) => line.length)) * LABEL_SIZE * 0.5;
    return {
      id,
      x0: lx - width / 2,
      x1: lx + width / 2,
      y0: ly - LABEL_SIZE * 0.75,
      y1: ly + LABEL_SIZE * (lines.length - 0.75),
    };
  });
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const [a, b] = [boxes[i], boxes[j]];
      if (a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1)
        fail(
          "the drawn map writes the names of " +
            a.id +
            " and " +
            b.id +
            " on top of each other",
        );
    }
}

// The drawing (modals/map-chains.js): each region's drawn land holds its place, the places and the names stay on the land
// inside the ragged coast, and a river only runs along a border of the game (never along a mountain range).
function checkDrawing() {
  const { rings, rivers } = mapLines();
  for (const id of ids) {
    if (!rings[id] || !insideRings(PLACES[id], rings[id]))
      fail("the drawn land of " + id + " misses its place");
    if (!onDrawnLand(PLACES[id]))
      fail("the drawn coast puts " + id + " in the sea");
    if (!onDrawnLand(labelAt(id)))
      fail("the drawn coast puts the name of " + id + " in the sea");
  }
  const pair = (a, b) => [a, b].sort().join("|");
  const border = new Set(BORDERS.map(([a, b]) => pair(a, b)));
  const met = meetings();
  for (const river of RIVERS)
    for (const step of river.course) {
      const key = pair(step[0], step[1]);
      if (!border.has(key))
        fail(
          "the " +
            river.name +
            " runs between " +
            key +
            ", which do not border",
        );
      else if (!met.has(key))
        fail(
          "the " +
            river.name +
            " runs between " +
            key +
            ", whose land does not meet",
        );
    }
  if (
    rivers.length !== RIVERS.length ||
    rivers.some((river) => !river.path.startsWith("M"))
  )
    fail("a river of the drawn map is missing");
}

// The cards on the table: without the app keeping the bot's cards, the player picks the Shadow's from the cards that stay
// on the table (WoME's only with the expansion) and sees what takes each one off; a picked card leaves the list.
function checkTableCards() {
  const state = OJO.newState();
  state.settings.cards = false;
  state.settings.wome = false;
  const base = shadowTableCards(state).map((card) => card.title);
  if (base.length !== 7 || !base.includes("La Locura de Denethor"))
    fail("the Shadow cards that stay on the table: " + base.join(", "));
  state.settings.wome = true;
  if (!shadowTableCards(state).some((card) => card.title === "Velas Negras"))
    fail("the WoME cards that stay on the table are missing");
  state.settings.wome = false;
  state.map.tableCards.shadow.push("La Locura de Denethor");
  const html = tableCardsHTML(state);
  if (html.includes('<option value="La Locura de Denethor"'))
    fail("a Shadow card already on the table is offered again");
  if (!html.includes("Minas Tirith"))
    fail("the noted Shadow card does not say what takes it off");
  // the player's: picked from the list (with what each is for) or typed; only protections and typed cards may block
  state.map.tableCards.fp.push("El Poder de Tom Bombadil", "Hacha y Arco");
  const fpHTML = tableCardsHTML(state);
  if (
    FP_TABLE_CARDS.length !== 7 ||
    fpHTML.includes('<option value="Hacha y Arco"') ||
    !fpHTML.includes('<option value="El Cuerno de Gondor"') ||
    !fpHTML.includes("Protege la Comarca")
  )
    fail("the player's table cards list");
  if (
    !mayBlock("El Poder de Tom Bombadil") ||
    mayBlock("Hacha y Arco") ||
    !mayBlock("Una carta escrita")
  )
    fail("which of the player's table cards may keep the bot from acting");
}

// The Political Track (engine/track.js): the setup boxes, a passive nation never enters At War, an attack activates
// and advances, a capture advances, and the save check.
function checkTrack() {
  const state = OJO.newState();
  const expectEq = (what, got, want) => {
    if (got !== want) fail(what + ": " + got + " instead of " + want);
  };
  const steps = (nation) => OJO.trackSteps(state, nation);
  expectEq("Gondor starts two boxes from At War", steps("gondor"), 2);
  expectEq("the Elves start three boxes from At War", steps("elves"), 3);
  expectEq("Sauron starts one box from At War", steps("sauron"), 1);
  expectEq("the boxes are known in a new game", OJO.trackKnown(state), true);
  OJO.moveOnTrack(state, "gondor", 1);
  expectEq("Gondor advances one box", steps("gondor"), 1);
  let refused = "";
  try {
    OJO.moveOnTrack(state, "gondor", 1);
  } catch (error) {
    refused = error.message;
  }
  if (!/pasiva/.test(refused)) fail("a passive nation enters At War");
  expectEq("a refused move changes nothing", steps("gondor"), 1);
  OJO.settlementCaptured(state, "gondor");
  expectEq(
    "a capture does not push a passive nation to War",
    steps("gondor"),
    1,
  );
  expectEq(
    "a capture does not activate",
    state.board.nations.gondor,
    "passive",
  );
  OJO.nationAttacked(state, "gondor");
  expectEq("an attack activates", state.board.nations.gondor, "war");
  expectEq("an attack advances", steps("gondor"), 0);
  OJO.moveOnTrack(state, "gondor", -1);
  expectEq("moving back leaves At War", state.board.nations.gondor, "active");
  OJO.nationAttacked(state, "isengard");
  expectEq("Isengard attacked goes to War", state.board.nations.isengard, 0);
  OJO.moveOnTrack(state, "rohan", -1);
  expectEq("no box beyond the top", steps("rohan"), 3);
  OJO.settlementCaptured(state, "rohan");
  expectEq("a capture advances Rohan", steps("rohan"), 2);
  // a game saved before the app kept the boxes: setup boxes, unsure
  const old = JSON.parse(JSON.stringify(state));
  delete old.map.track;
  const back = OJO.migrate(old);
  expectEq("an old save starts unsure", OJO.trackKnown(back), false);
  expectEq("an old save gets the setup boxes", back.map.track.rohan, 3);
  const broken = JSON.parse(JSON.stringify(state));
  broken.map.track.gondor = 7;
  let caught = false;
  try {
    OJO.migrate(broken);
  } catch {
    caught = true;
  }
  if (!caught) fail("a box off the track is accepted");
  const titles = JSON.parse(JSON.stringify(state));
  titles.map.tableCards.fp.push("x".repeat(200));
  caught = false;
  try {
    OJO.migrate(titles);
  } catch {
    caught = true;
  }
  if (!caught) fail("an overlong table card title is accepted");
  const renamed = JSON.parse(JSON.stringify(state));
  renamed.map.tableCards.fp = ["El Bastón del Mago"];
  expectEq(
    "a card noted by its old title",
    OJO.migrate(renamed).map.tableCards.fp[0],
    "Bastón del Mago",
  );
}

// The bot noting its own moves on the map (walk/carry-out.js): where the Shadow may muster, a Nazgûl only in a Sauron
// Stronghold, the stacking limit, the exposed move and the capture it makes.
function checkBotMap() {
  const state = OJO.newState();
  state.settings.tracker = true;
  const map = state.map;
  const expectEq = (what, got, want) => {
    if (JSON.stringify(got) !== JSON.stringify(want))
      fail(
        what +
          ": " +
          JSON.stringify(got) +
          " instead of " +
          JSON.stringify(want),
      );
  };
  const refused = (data) => {
    try {
      OJO.pressOnMap(state, data);
    } catch {
      return true;
    }
    return false;
  };
  expectEq(
    "no muster while no Shadow nation is At War",
    OJO.musterPlaces(state, map),
    [],
  );
  state.board.nations.sauron = 0;
  const places = OJO.musterPlaces(state, map);
  const barad = places.find((p) => p.id === "baradDur");
  expectEq("Barad-dûr takes 5 more units and Nazgûl", barad, {
    id: "baradDur",
    nation: "sauron",
    room: 5,
    nazgul: true,
  });
  if (places.some((p) => p.nation !== "sauron"))
    fail("a nation not At War may muster");
  if (
    places.some(
      (p) =>
        p.nazgul &&
        (REGIONS[p.id].site !== "stronghold" ||
          REGIONS[p.id].nation !== "sauron"),
    )
  )
    fail("a Nazgûl may muster outside a Sauron Stronghold");
  if (!botMapHTML(state, "MU.musterE").includes('data-to="baradDur"'))
    fail("the muster step offers no button for Barad-dûr");
  OJO.pressOnMap(state, {
    bot: "muster",
    kind: "nazgul",
    to: "baradDur",
    nation: "sauron",
  });
  expectEq(
    "a Nazgûl mustered in Barad-dûr",
    OJO.armyAt(map, "baradDur").totals.nazgul,
    2,
  );
  OJO.setArmy(map, "gorgoroth", "sauron", { regular: 10 });
  const gorgoroth = OJO.musterPlaces(state, map).find(
    (p) => p.id === "gorgoroth",
  );
  if (gorgoroth) fail("Gorgoroth has no Settlement, yet it musters");
  OJO.setArmy(map, "minasMorgul", "sauron", { regular: 10 });
  if (
    !refused({
      bot: "muster",
      kind: "regular",
      to: "minasMorgul",
      nation: "sauron",
    })
  )
    fail("a muster over the stacking limit is accepted");
  if (
    refused({
      bot: "muster",
      kind: "nazgul",
      to: "minasMorgul",
      nation: "sauron",
    })
  )
    fail("a Nazgûl is refused in a full Sauron Stronghold");
  OJO.setControl(map, "dolGuldur", "fp");
  if (OJO.musterPlaces(state, map).some((p) => p.id === "dolGuldur"))
    fail("a captured Settlement musters");
  // the exposed move, then a step into an empty Pelargir that captures it (a fresh board, one Shadow army near)
  state.map = OJO.newMap();
  const board = state.map;
  state.board.nations.gondor = "active"; // a City is a target only of an active nation or one At War
  OJO.setArmy(board, "pelargir", "gondor", {});
  OJO.setArmy(board, "osgiliath", "gondor", {});
  OJO.setArmy(board, "northIthilien", "sauron", { regular: 3 });
  // the step says the app puts it on the map, and «Movió un Ejército» does (not «No es posible»)
  const step = "AR.moveExposed";
  standAt(state, step);
  if (!botMapHTML(state, step).includes("lo pone en el mapa"))
    fail("the exposed move does not say it is put on the map");
  press(state, step, "no");
  if (OJO.armyAt(board, "osgiliath"))
    fail("a move that was not possible is put on the map");
  press(state, step, "done", { prompt: { type: "action", byHand: true } });
  if (OJO.armyAt(board, "osgiliath"))
    fail("a move the player has made on the map by hand is made again");
  press(state, step, "done");
  expectEq(
    "one Regular in Osgiliath",
    OJO.armyAt(board, "osgiliath")?.units,
    1,
  );
  expectEq("the army that moved", state.walk.armyMoved, "osgiliath");
  // the second move of the same die is another army's (rule 9); the next action may move that Regular on
  const { armyMoved } = state.walk;
  const second = planAt(state, step, { armyMoves: 1, armyMoved });
  expectEq(
    "the second move is another army's",
    second.moves?.map((m) => m.entry.place + ">" + m.to),
    ["northIthilien>osgiliath"],
  );
  press(state, step, "done");
  expectEq("Pelargir captured", board.control.pelargir, "shadow");
  expectEq("Gondor advances for Pelargir", OJO.trackSteps(state, "gondor"), 1);
}

// The bot's muster worked out on the map (engine/muster-plan.js), on the starting position with Sauron At War, checked by
// hand: Barad-dûr and Dol Guldur tie on value (18 each: their five strongest units, 5 dice, 1 Nazgûl, ×1.5), Moria is
// the nearest Settlement to an Elven Stronghold (2 regions from Lórien), and three are as near to Rivendell.
function checkMusterPlan() {
  const state = OJO.newState();
  state.settings.tracker = true;
  state.board.nations.sauron = 0;
  const map = state.map;
  const expectEq = (what, got, want) => {
    if (JSON.stringify(got) !== JSON.stringify(want))
      fail(
        what +
          ": " +
          JSON.stringify(got) +
          " instead of " +
          JSON.stringify(want),
      );
  };
  const plan = (box) => OJO.musterPlan(state, map, box);
  expectEq(
    "the army list ties",
    [...(plan("pEliteReg3").tie?.among ?? [])].sort(),
    ["baradDur", "dolGuldur"],
  );
  map.ties[OJO.tieKey(state, "primaria", ["baradDur", "dolGuldur"])] =
    "dolGuldur";
  expectEq("the die settles the army list", plan("pEliteReg3").figures, [
    { kind: "elite", nation: "sauron", to: "dolGuldur" },
  ]);
  expectEq("nearest to an active nation's target", plan("pEliteNaz").figures, [
    { kind: "elite", nation: "sauron", to: "moria" },
  ]);
  expectEq(
    "two Nazgûl",
    plan("pNazNaz").figures.map((f) => f.kind + "@" + f.to),
    ["nazgul@moria", "nazgul@dolGuldur"],
  );
  expectEq(
    "three as near to the Fellowship",
    [...(plan("pRegNaz").tie?.among ?? [])].sort(),
    ["angmar", "moria", "mountGundabad"],
  );
  expectEq("Nazgûl on the board at the start", OJO.nazgulInPlay(map), 4);
  expectEq(
    "the list after «fewer than six Nazgûl»",
    OJO.nextMusterBox(map, "settlePri"),
    "pNazNaz",
  );
  // no Elites left: a Regular at the primary and a Nazgûl in the nearest other Sauron Stronghold
  const elites = map.reserve.sauron.elite;
  map.reserve.sauron.elite = 0;
  expectEq(
    "no Elites left",
    plan("pEliteNaz").figures.map((f) => f.kind + "@" + f.to),
    ["regular@moria", "nazgul@dolGuldur"],
  );
  map.reserve.sauron.elite = elites;
  // noted on the map with one press, from the muster step the walk reached through «Asentamiento más cercano a…»
  const walk = { die: "Muster", trail: [{ page: "MU", node: "pEliteNaz" }] };
  standAt(state, "MU.musterEnd", walk);
  if (!botMapHTML(state, "MU.musterEnd").includes("Al pulsar «Hecho»"))
    fail("the muster step does not say it is put on the map");
  press(state, "MU.musterEnd", "done", walk);
  expectEq("the plan on the map", OJO.armyAt(map, "moria").totals.elite, 1);
  expectEq("the turn's dice are cleared", Object.keys(map.ties).length, 0);
  OJO.pressOnMap(state, {
    bot: "tie",
    role: "primaria",
    among: "baradDur,dolGuldur",
  });
  const rolled = Object.values(map.ties)[0];
  if (rolled !== "baradDur" && rolled !== "dolGuldur")
    fail("the die picks outside the tie: " + rolled);
  state.settings.tracker = false;
  if (!plan("pEliteNaz").unsure) fail("a plan without the tracker");
}

// Rule 33, the Voice of Saruman, with only Isengard At War: with Orthanc safe one Regular goes to each of its three
// Settlements, whatever the box says; under threat two Regulars of Orthanc become Elites; and when a town is not
// the bot's, or neither way can be taken, the player reads the card or the muster is the usual one.
function checkVoiceOfSaruman() {
  const board = () => {
    const state = OJO.newState();
    state.settings.tracker = true;
    state.board.nations.isengard = 0;
    state.map.chars.saruman = "orthanc";
    return state;
  };
  const muster = (state) => OJO.musterPlan(state, state.map, "pEliteReg3");
  const units = ({ map }, id) => map.armies[id]?.isengard ?? {};
  const walk = { die: "Muster", trail: [{ page: "MU", node: "pEliteReg3" }] };
  const state = board();
  const usual = board();
  usual.map.chars.saruman = null;
  if (muster(usual).voice || muster(usual).figures?.[0].kind !== "elite")
    fail("without Saruman the muster is not the usual one");
  if (
    OJO.planWords(muster(state)) !==
    "usa La Voz de Saruman: recluta 1 Regular en Orthanc, 1 Regular en Tierras Brunas del Norte y 1 Regular en Tierras Brunas del Sur"
  )
    fail("the Voice of Saruman says " + OJO.planWords(muster(state)));
  const [before, north] = ["orthanc", "northDunland"].map(
    (id) => units(state, id).regular ?? 0,
  );
  press(state, "MU.musterEnd", "done", walk);
  if (
    units(state, "orthanc").regular !== before + 1 ||
    units(state, "northDunland").regular !== north + 1
  )
    fail("the Voice of Saruman does not put its Regulars on the map");
  state.map.reserve.isengard.regular = 2;
  if (muster(state).voice || !muster(state).figures)
    fail("with two Regulars left the muster is not the usual one");
  const threatened = (elites) => {
    const each = board();
    each.map.armies.gapOfRohan = {
      rohan: { regular: 5, elite: 5, leader: 4 },
    };
    each.map.reserve.rohan = { regular: 5, elite: 0, leader: 0 };
    each.map.reserve.isengard.elite = elites;
    each.board.nations.rohan = "war";
    return each;
  };
  const danger = threatened(5);
  const { upgrade } = muster(danger);
  if (upgrade?.place !== "orthanc" || upgrade.count !== 2)
    fail("under threat the Voice of Saruman does not upgrade");
  const was = { ...units(danger, "orthanc") };
  press(danger, "MU.musterEnd", "done", walk);
  const now = units(danger, "orthanc");
  if (now.regular !== was.regular - 2 || now.elite !== was.elite + 2)
    fail("the upgrade is not on the map: " + JSON.stringify(now));
  if (!/La Voz de Saruman/.test(muster(threatened(1)).unsure))
    fail("an upgrade by halves is not left open");
  if (/La Voz de Saruman/.test(JSON.stringify(muster(threatened(0)))))
    fail("with no Elites left the Voice of Saruman still upgrades");
  const captured = board();
  OJO.setControl(captured.map, "southDunland", "fp");
  if (!muster(captured).unsure)
    fail("the Voice of Saruman musters in a captured town");
}

// Which army moves (AR.movePri, AR.moveAttack): two Sauron armies At War against a Gondor At War; the one with more
// value goes, along one of two equally short ways that a die settles (rule 3); «Movió un Ejército» puts it on the map,
// a captured empty Settlement included; an army in the way makes it an attack, which moves nothing.
function checkMovePlan() {
  const state = OJO.newState();
  state.settings.tracker = true;
  state.board.nations.gondor = "war";
  state.board.nations.sauron = 0;
  const map = (state.map = OJO.newMap());
  for (const id of Object.keys(map.armies)) delete map.armies[id];
  map.keeps = {};
  map.fellowship = null;
  OJO.setArmy(map, "minasMorgul", "sauron", { regular: 6, nazgul: 1 });
  OJO.setArmy(map, "baradDur", "sauron", { regular: 2 });
  OJO.setArmy(map, "minasTirith", "gondor", { regular: 1 });
  const step = "AR.moveAttack";
  let plan = planAt(state, step);
  expectEq("two equally short ways", [...(plan.tie?.among ?? [])].sort(), [
    "northIthilien",
    "southIthilien",
  ]);
  if (!botMapHTML(state, step).includes('data-role="camino"'))
    fail("the way tie offers no die");
  OJO.pressOnMap(state, {
    bot: "tie",
    role: "camino",
    among: plan.tie.among.join(","),
  });
  plan = planAt(state, step);
  expectEq("the army that moves", plan.moves?.[0].entry.region, "minasMorgul");
  const { to } = plan.moves[0];
  if (!botMapHTML(state, step).includes("Movió un Ejército"))
    fail("the move step does not say it is put on the map");
  press(state, step, "done");
  expectEq("the army moved", OJO.armyAt(map, to)?.totals.regular, 6);
  if (OJO.armyAt(map, "minasMorgul"))
    fail("the army left part of itself behind");
  expectEq("the dice for the move are spent", Object.keys(map.ties).length, 0);
  // an army in the way: an attack, nothing moves, and it is the battle to come
  OJO.setArmy(map, "osgiliath", "gondor", { regular: 1 });
  OJO.setArmy(map, "minasTirith", "gondor", {});
  const before = JSON.stringify(map.armies);
  const attack = planAt(state, step);
  expectEq(
    "a move into an army is an attack",
    [attack.attack?.entry.place, attack.attack?.at],
    [to, "osgiliath"],
  );
  press(state, step, "attacked", {
    prompt: { type: "action", armyMove: true, moveOrAttack: true },
  });
  if (JSON.stringify(map.armies) !== before) fail("an attack moved figures");
  expectEq("The bot's attack is the battle", map.battle, {
    attacker: to,
    defender: "osgiliath",
    by: "shadow",
    counted: false,
    round: 1,
  });
  state.settings.tracker = false;
  if (!planAt(state, step).unsure) fail("a move plan without the tracker");
}
// A board with only the armies a scenario sets, Gondor At War and the tracker on.
function emptyBoard() {
  const state = OJO.newState();
  state.settings.tracker = true;
  state.board.nations.gondor = "war";
  state.board.nations.sauron = 0;
  const map = (state.map = OJO.newMap());
  for (const id of Object.keys(map.armies)) delete map.armies[id];
  map.keeps = {};
  map.fellowship = null;
  return state;
}
// The Nazgûl, the Witch-king, the Mouth of Sauron, the empty Settlement and the Fellowship's region (engine/figure-plan.js).
function checkFigurePlans() {
  let state = emptyBoard();
  let map = state.map;
  OJO.setArmy(map, "minasMorgul", "sauron", { regular: 6, nazgul: 1 });
  OJO.setArmy(map, "baradDur", "sauron", { regular: 2, nazgul: 2 });
  OJO.setArmy(map, "minasTirith", "gondor", { regular: 1 });
  const naz = OJO.nazgulPlan(state, map);
  expectEq("the Nazgûl go to the strongest army", naz.board, {
    minasMorgul: 3,
  });
  standAt(state, "CH.move");
  if (!botMapHTML(state, "CH.move").includes("Al pulsar «Hecho»"))
    fail("the Nazgûl step does not say it is put on the map");
  press(state, "CH.move", "done");
  expectEq(
    "the Nazgûl moved",
    OJO.armyAt(map, "minasMorgul")?.totals.nazgul,
    3,
  );
  if (OJO.armyAt(map, "baradDur")?.totals.nazgul)
    fail("a Nazgûl stayed behind");
  // the Witch-king just mustered goes to an army with Sauron units; the Mouth walks to an army
  const wk = OJO.witchKingPlan(state, map);
  expectEq("the Witch-king's army", wk.to, "minasMorgul");
  press(state, "CH.moveMuster", "done");
  expectEq("the Witch-king on the map", map.chars.witchKing, "minasMorgul");
  map.chars.mouth = "baradDur";
  expectEq("the Mouth's army", OJO.mouthPlan(state, map).to, "minasMorgul");
  press(state, "CH.moveToArmy", "no");
  expectEq("a step not done moves nothing", map.chars.mouth, "baradDur");
  // into the Fellowship's region
  map.fellowship = "northIthilien";
  const fs = planAt(state, "AR.moveFs");
  expectEq(
    "the army that enters the Fellowship's region",
    fs.moves?.map((m) => m.entry.place + ">" + m.to),
    ["minasMorgul>northIthilien"],
  );
  // an empty Settlement: the whole army goes in; with two that may, the list and then a die choose
  state = emptyBoard();
  map = state.map;
  OJO.setArmy(map, "druadanForest", "sauron", { regular: 3 });
  OJO.setArmy(map, "lossarnach", "gondor", { regular: 1 });
  OJO.setArmy(map, "minasTirith", "gondor", {});
  OJO.setArmy(map, "dolAmroth", "gondor", { regular: 1 });
  const set = planAt(state, "AR.moveSet");
  expectEq("the empty Settlement", set.moves?.[0].to, "minasTirith");
  press(state, "AR.moveSet", "done");
  expectEq(
    "the army took it",
    OJO.armyAt(map, "minasTirith")?.totals.regular,
    3,
  );
  expectEq(
    "the Settlement is captured",
    OJO.controller(map, "minasTirith"),
    "shadow",
  );
  OJO.setArmy(map, "osgiliath", "sauron", { regular: 2 });
  OJO.setArmy(map, "lossarnach", "gondor", {});
  const ways = planAt(state, "AR.move1");
  if (!ways.tie) fail("two ways into an empty Settlement ask for no die");
}
// The cards that move «algunos o todos los Nazgûl»: on the Event cards the Witch-king is one of them (rulebook page 24), so
// he flies first when he is with no mobile army and may join one, and the others see him there.
function checkNazgulFlight() {
  const state = emptyBoard();
  const map = state.map;
  OJO.setArmy(map, "minasMorgul", "sauron", { regular: 8, elite: 2 });
  OJO.setArmy(map, "baradDur", "sauron", { regular: 1, nazgul: 2 });
  OJO.setArmy(map, "minasTirith", "gondor", { regular: 1 });
  map.chars.witchKing = "dolGuldur";
  const plan = () => OJO.flightPlan(state, map);
  expectEq("he joins the mobile army", plan().witchKing, "minasMorgul");
  expectEq("and the Nazgûl go with him", plan().board, { minasMorgul: 2 });
  expectEq(
    "in words",
    OJO.planSays(plan()),
    "mueve al Rey Brujo a Minas Morgul; después, mueve 2 Nazgûl de Barad-dûr a Minas Morgul",
  );
  // «La Búsqueda Nazgûl», put on the map as the bot plays it
  const card = { type: "playcard", card: "sa022" };
  standAt(state, "EV.playA", { prompt: card });
  if (!botMapHTML(state, "EV.playA").includes("al Rey Brujo a Minas"))
    fail("the card does not say that the Witch-king flies");
  autoBotMap(state, "EV.playA", "done");
  expectEq("he is there", map.chars.witchKing, "minasMorgul");
  expectEq("and so are they", OJO.armyAt(map, "minasMorgul").totals.nazgul, 2);
  expectEq("with him in place he stays", plan().witchKing, undefined);
  expectEq("and so do the others", plan().moves, []);
  map.chars.witchKing = null;
  expectEq("a Witch-king who is not in play", plan().witchKing, undefined);
}
// The cards that make a besieging army assault its Stronghold (engine/card-plan.js): the army each one may send, only when
// it is aggressive, and the rounds the card gives the siege.
function checkSiegeCards() {
  const state = emptyBoard();
  const map = state.map;
  const plan = (id) => OJO.cardPlan(state, map, id);
  state.board.nations.isengard = 0;
  map.sarumanLead = 1;
  OJO.setArmy(map, "minasTirith", "sauron", {
    regular: 6,
    elite: 2,
    nazgul: 2,
  });
  map.keeps.minasTirith = { gondor: { regular: 2 } };
  OJO.setArmy(map, "helmsDeep", "isengard", { regular: 6, elite: 2 });
  map.keeps.helmsDeep = { rohan: { regular: 2 } };
  map.chars.witchKing = "minasTirith";
  const from = (id) => plan(id).attack?.entry.place;
  expectEq("«Grond…», the Witch-king's army", from("sa012"), "minasTirith");
  expectEq(
    "«Los Combatientes Uruk-hai», Isengard's",
    from("sa040"),
    "helmsDeep",
  );
  expectEq(
    "in words",
    OJO.planSays(plan("sa040")),
    "ataca Abismo de Helm (el Baluarte que asedia) con el Ejército de Abismo de Helm",
  );
  map.keeps.helmsDeep = { rohan: { regular: 5, elite: 5 } };
  if (!plan("sa040").none) fail("a passive army attacks with a card");
  map.keeps.helmsDeep = { rohan: { regular: 2 } };
  // two sieges with units of Isengard: the list for attacks, the nation At War first
  OJO.setArmy(map, "minasTirith", "isengard", { regular: 1 });
  state.board.nations.gondor = "active";
  state.board.nations.rohan = "war";
  expectEq("the nation At War first", from("sa040"), "helmsDeep");
  // the rounds: three with the card, whoever picks the battle, and never in the field
  const siege = { attacker: "minasTirith", defender: "minasTirith:keep" };
  const rounds = (battle, more) => {
    map.battle = null;
    OJO.noteBattle(map, { ...battle, ...more });
    return [1, 2, 3, 4].filter((round) => OJO.roundByCard(map, round));
  };
  expectEq("three rounds", rounds(siege, { card: "sa012" }), [1, 2, 3]);
  expectEq("without a card, none given", rounds(siege), []);
  expectEq("another card gives none", rounds(siege, { card: "sa026" }), []);
  map.keeps.minasTirith = {};
  OJO.setArmy(map, "osgiliath", "gondor", { regular: 1 });
  const field = { attacker: "minasTirith", defender: "osgiliath" };
  expectEq("nor in the field", rounds(field, { card: "sa012" }), []);
}
// The boxes the map now reads (walk/decisions/map-reading-more.js) and the battle on the map (engine/battle-map.js).
function checkMoreReadings() {
  const state = emptyBoard();
  const map = state.map;
  const read = (key, walk) => answerAt(state, key, walk);
  // Gondor threatens Minas Morgul from Osgiliath; 10 Sauron units next to it in Ithilien del Sur
  OJO.setArmy(map, "minasMorgul", "sauron", { regular: 1 });
  OJO.setArmy(map, "osgiliath", "gondor", { regular: 5, elite: 2 });
  OJO.setArmy(map, "southIthilien", "sauron", { regular: 8, elite: 2 });
  OJO.setArmy(map, "gorgoroth", "sauron", { regular: 3 });
  expectEq("a mobile army next to the threat", read("AR.mobAdjThreat"), true);
  expectEq(
    "an army can reinforce the threatened Stronghold",
    read("C5.incTroops"),
    true,
  );
  expectEq("no siege of a Shadow Stronghold", read("C5.sieging"), false);
  expectEq("the Shadow can muster", read("MU.canMuster"), true);
  // the second Army move is another army's (rule 9): the one that has moved is left out; unknown, the player is asked
  expectEq(
    "the army that moved cannot answer the threat",
    read("AR.mobAdjThreat", { armyMoves: 1, armyMoved: "southIthilien" }),
    false,
  );
  expectEq(
    "not knowing which army moved, it asks",
    read("AR.mobAdjThreat", { armyMoves: 1 }),
    null,
  );
  // the battle: none noted asks; the bot's attack answers who attacks, a siege and a sortie
  expectEq("no battle noted", read("BA.attacking"), null);
  const battles = OJO.possibleBattles(map).map(
    (b) => b.attacker + ">" + b.defender,
  );
  if (!battles.includes("southIthilien>osgiliath"))
    fail("a field battle the board allows is not offered");
  if (
    !battlePickerHTML(state).includes(
      "El Ojo ataca Osgiliath desde Ithilien del Sur",
    )
  )
    fail("the battle picker does not name the bot's attack");
  OJO.pressOnMap(state, {
    bot: "battle",
    battle: "southIthilien>osgiliath",
  });
  expectEq("the Shadow attacks", read("BA.attacking"), true);
  expectEq("not a sortie", read("BA.sortie"), false);
  expectEq("not a siege", read("BA.laySiege"), false);
  expectEq(
    "the battle form from the map",
    OJO.battleFacts(state, map)?.shadowElite,
    true,
  );
  OJO.pressOnMap(state, {
    bot: "battle",
    battle: "osgiliath>southIthilien",
  });
  expectEq("the Free Peoples attack", read("BA.attacking"), false);
  expectEq("ten units are not few", read("BA.valLow"), false);
  let refused = false;
  try {
    OJO.pressOnMap(state, { bot: "battle", battle: "osgiliath>baradDur" });
  } catch {
    refused = true;
  }
  if (!refused) fail("a battle the board does not allow is noted");
  // whoever attacked is still known once an army of the battle has gone
  OJO.setArmy(map, "southIthilien", "sauron", {});
  expectEq("a battle with an army gone", read("BA.attacking"), false);
  // The bot's own attack, worked out by the map, is noted as the battle
  const attack = emptyBoard();
  OJO.setArmy(attack.map, "osgiliath", "sauron", { regular: 8, elite: 2 });
  OJO.setArmy(attack.map, "minasTirith", "gondor", { regular: 2 });
  press(attack, "AR.atkPri", "done", { prompt: { type: "action" } });
  expectEq("The bot's attack is the battle", attack.map.battle, {
    attacker: "osgiliath",
    defender: "minasTirith",
    by: "shadow",
    counted: false,
    round: 1,
  });
  // an empty Settlement next to a Shadow army
  const empty = emptyBoard();
  OJO.setArmy(empty.map, "druadanForest", "sauron", { regular: 3 });
  OJO.setArmy(empty.map, "dolAmroth", "gondor", { regular: 1 });
  expectEq("an empty Settlement", answerAt(empty, "AR.emptySet"), true);
  expectEq("no farther from the target", answerAt(empty, "AR.incDist"), false);
  empty.settings.tracker = false;
  expectEq("without the tracker it asks", answerAt(empty, "AR.emptySet"), null);
  // the Fellowship's region: a Free Peoples army in the field there keeps the Shadow out (AR.intoFs)
  const fellowship = emptyBoard();
  fellowship.map.fellowship = "rivendell";
  OJO.setArmy(fellowship.map, "rivendell", "elves", { regular: 2 });
  OJO.setArmy(fellowship.map, "trollshaws", "sauron", { regular: 4 });
  expectEq(
    "no way into the Fellowship's region past your army",
    answerAt(fellowship, "AR.intoFs"),
    false,
  );
  // two armies merging, on the starting board: the two Isengard Regulars of the Dunlands, neither mobile, make an army
  // worth more and nobody moves away (AR.mergeGood)
  const merge = OJO.newState();
  merge.settings.tracker = true;
  const mergeGood = () => answerAt(merge, "AR.mergeGood");
  expectEq("the Dunlands merge into an army worth more", mergeGood(), true);
  merge.settings.tracker = false;
  expectEq("without the tracker the merge asks", mergeGood(), null);
  // Military Phase 5: whether the target next to a mobile army is worth the attack (M5.anyCond)
  const worth = emptyBoard();
  OJO.setArmy(worth.map, "osgiliath", "sauron", { regular: 8, elite: 2 });
  OJO.setArmy(worth.map, "minasTirith", "gondor", { regular: 2 });
  const anyCondition = () => answerAt(worth, "M5.anyCond");
  expectEq("a target of a nation At War is worth it", anyCondition(), true);
  worth.board.nations.gondor = "active";
  expectEq("a target short of victory and not At War", anyCondition(), false);
  worth.board.shadowVP = 8;
  expectEq("a Stronghold that brings 10 Victory Points", anyCondition(), true);
  worth.board.shadowVP = 0;
  worth.board.fs.mordor = true;
  expectEq("the Fellowship in Mordor", anyCondition(), true);
  worth.settings.tracker = false;
  expectEq("without the tracker the target asks", anyCondition(), null);
  checkCardQuestions();
}
// The board questions of the cards (engine/preconditions.js) the map answers (map-reading-more.js).
function checkCardQuestions() {
  const state = emptyBoard();
  const map = state.map;
  const ask = (key) => situationalReading(state, key)?.answer ?? null;
  OJO.setArmy(map, "osgiliath", "sauron", { regular: 4, nazgul: 1 });
  OJO.setArmy(map, "minasTirith", "gondor", { regular: 2 });
  expectEq("Nazgûl next to your army", ask("nazNearFP"), true);
  expectEq("no siege of Minas Tirith", ask("mtSiege"), false);
  // the Shadow besieges Minas Tirith, with the Witch-king and Isengard
  OJO.setArmy(map, "minasTirith", "gondor", {});
  map.keeps.minasTirith = { gondor: { regular: 2 } };
  OJO.setArmy(map, "minasTirith", "sauron", { regular: 3 });
  map.armies.minasTirith.isengard = { regular: 1 };
  map.chars.witchKing = "minasTirith";
  expectEq("Minas Tirith under siege", ask("mtSiege"), true);
  expectEq("the Witch-king besieging", ask("wkBesieging"), true);
  expectEq("Isengard besieging", ask("isenBesieging"), true);
  expectEq("no Elven Stronghold held", ask("elvenStronghold"), false);
  map.control.rivendell = "shadow";
  expectEq("an Elven Stronghold held", ask("elvenStronghold"), true);
  // the Fellowship in Rohan, not At War; then Rohan At War
  map.fellowship = "edoras";
  state.board.nations.rohan = "active";
  expectEq("the Fellowship in a nation at peace", ask("fpNotWar"), true);
  state.board.nations.rohan = "war";
  expectEq("the Fellowship in a nation At War", ask("fpNotWar"), false);
  map.chars.legolas = "woodlandRealm";
  state.board.nations.elves = "active";
  expectEq("a Companion in a nation at peace", ask("fpNotWar"), true);
  state.settings.map = OJO.MAP_MODE.OFF;
  expectEq("with the map off it asks", ask("mtSiege"), null);
}
// «¿Es jugable?» for the event half of a card, once its condition is met (walk/decisions/card-reading.js): the answers of
// the map, and what is left to the player.
function checkCardReadings() {
  const state = emptyBoard();
  const { map, board, cards } = state;
  const { WAR, ACTIVE, PASSIVE } = OJO.FP_STANCE;
  const of = (id, ...faces) =>
    cardReading(state, id, "event", faces.length ? faces : null)?.answer ??
    null;
  const expect = (label, got, want) => expectEq("card: " + label, got, want);
  board.nations.se = board.nations.isengard = 0;
  // the figures left in the box decide what a card can still muster
  expect("a Hunt tile", of("sa011"), true);
  expect("room and reinforcements", of("sa015"), true);
  const { se } = map.reserve;
  map.reserve.se = { regular: 0, elite: 3 };
  expect("no Regulars left for five", of("sa015"), false);
  map.reserve.se = { regular: 2, elite: 3 };
  expect("two left, more than a die puts in a region", of("sa015"), true);
  map.reserve.se = { regular: 1, elite: 3 };
  expect("one left: the Muster die would do the same", of("sa015"), null);
  expect("one left, with an Event die", of("sa015", "Event"), true);
  map.reserve.se = se;
  // a unit where there is a Shadow army: with the Army/Muster die, the player says whether it is more than the die
  expect("no army to join", of("sa013", "Army"), false);
  OJO.setArmy(map, "moria", "sauron", { regular: 2 });
  expect("an army to join", of("sa013", "Army"), true);
  expect("the die that does the same", of("sa013", "Army/Muster"), null);
  expect("the die not chosen yet", of("sa013"), null);
  expect("Regulars to swap for Elites", of("sa014"), true);
  const elites = map.reserve.sauron.elite;
  map.reserve.sauron.elite = 0;
  expect("no Elites left", of("sa014"), false);
  map.reserve.sauron.elite = elites;
  // «La Furia de los Dunlendinos» needs units of Isengard in the Dunlands for its second paragraph
  expect("nobody to move from the Dunlands", of("sa028b2"), false);
  OJO.setArmy(map, "northDunland", "isengard", { regular: 1 });
  expect("somebody to move from the Dunlands", of("sa028b2"), true);
  // the Nazgûl and the Fellowship's region
  map.fellowship = "fordsOfBruinen";
  expect("no Nazgûl in play", of("sa022"), false);
  OJO.setArmy(map, "dolGuldur", "sauron", { regular: 1, nazgul: 2 });
  expect("the Nazgûl reach the Fellowship", of("sa022"), true);
  expect("no Hunt dice to strike with", of("sa044"), null);
  state.dice.hunt = 1;
  expect("Hunt dice to strike with", of("sa044"), true);
  map.fellowship = "rivendell";
  expect("the Nazgûl may not enter Rivendell", of("sa022"), false);
  // the cards about one of the player's nations
  Object.assign(board.nations, { rohan: PASSIVE, gondor: ACTIVE });
  Object.assign(board.nations, { north: WAR, dwarves: WAR, elves: ACTIVE });
  Object.assign(map.track, { rohan: 3, elves: 3 });
  expect("a passive nation far from At War", of("sa050"), true);
  expect("Rohan is passive", of("sa051"), true);
  expect("the elves may not go back any more", of("sa035"), false);
  map.track.elves = 1;
  expect("the elves may go back", of("sa035"), true);
  map.track.rohan = 1;
  expect("Rohan cannot go on without waking up", of("sa050"), false);
  board.nations.rohan = ACTIVE;
  expect("no passive nation", of("sa050"), false);
  expect("Rohan is active", of("sa051"), false);
  expect("nobody at home in Rivendell", of("sa030"), false);
  OJO.setArmy(map, "rivendell", "elves", { elite: 2 });
  expect("Elves at home in Rivendell", of("sa030"), true);
  board.fs.companions = 0;
  expect("no Companions left", of("sa052"), false);
  // the assaults: a passive army is not made to attack (rule 21)
  map.keeps.helmsDeep = { rohan: { regular: 3 } };
  OJO.setArmy(map, "helmsDeep", "isengard", { regular: 2 });
  expect("a passive siege", of("sa040"), false);
  OJO.setArmy(map, "helmsDeep", "isengard", { regular: 6, elite: 4 });
  expect("an aggressive siege", of("sa040"), true);
  // the player's Leader in Minas Tirith
  map.keeps.minasTirith = { gondor: { regular: 2 } };
  expect("no Leader in Minas Tirith", of("sa007"), false);
  map.keeps.minasTirith.gondor.leader = 1;
  expect("a Leader in Minas Tirith", of("sa007"), true);
  // the decks, the player's dice and the Mordor Track
  expect("cards to draw", of("sa045"), true);
  cards.decks.C = cards.decks.S = [];
  expect("no cards to draw", of("sa045"), false);
  expect("the player's dice are not counted", of("sa039"), null);
  expect("the Crebain, for the next Hunt roll", of("sa009"), true);
  board.fs.mordor = true;
  expect("no Hunt rolls in Mordor", of("sa009"), false);
  // what only the player can say
  // an army that goes to join another (engine/gathering.js)
  expect("a move of several regions", of("sa032"), true);
  state.settings.tracker = false;
  expect("without the tracker", of("sa011"), null);
  state.settings.tracker = true;
  state.settings.map = OJO.MAP_MODE.OFF;
  expect("with the map off", of("sa011"), null);
}
// The same for the combat half, in the battle noted on the map (walk/decisions/combat-reading.js).
function checkCombatReadings() {
  const BY_TITLE = {};
  for (const card of Object.values(OJO.cardById))
    if (!card.wome) BY_TITLE[card.combatTitle] ??= card.id;
  const at = (shadow, fp, { chars = {}, attacker = true } = {}) => {
    const state = emptyBoard();
    const { map } = state;
    state.board.nations.isengard = 1;
    for (const [nation, counts] of Object.entries(shadow))
      OJO.setArmy(map, "osgiliath", nation, counts);
    OJO.setArmy(map, "southIthilien", "gondor", fp);
    Object.assign(map.chars, chars);
    OJO.noteBattle(
      map,
      attacker
        ? { attacker: "osgiliath", defender: "southIthilien" }
        : { attacker: "southIthilien", defender: "osgiliath" },
    );
    state.battle = OJO.battleFacts(state, map);
    standAt(state, "BA.atkPri", { battleRound: 1 });
    return state;
  };
  const of = (state, title) =>
    cardReading(state, BY_TITLE[title], "combat", null)?.answer ?? null;
  const expect = (label, got, want) => expectEq("combat: " + label, got, want);
  const strong = at({ sauron: { regular: 6, elite: 1 } }, { regular: 2 });
  const even = at({ sauron: { regular: 2 } }, { regular: 2 });
  expect("a unit to spare", of(strong, "Embestida"), true);
  expect("passive with one less (rule 13)", of(even, "Embestida"), false);
  const held = { attacker: false };
  expect(
    "defending with units to spare",
    of(
      at({ sauron: { regular: 6 } }, { regular: 2 }, held),
      "Asalto Implacable",
    ),
    true,
  );
  expect("twice as many", of(strong, "Gran Hueste"), true);
  expect(
    "never twice as many",
    of(at({ sauron: { regular: 1 } }, { regular: 9 }), "Gran Hueste"),
    false,
  );
  expect("twice as many, maybe", of(even, "Gran Hueste"), null);
  // Isengard is not At War: it stays behind and does not count
  expect(
    "the rearguard does not fight",
    of(
      at({ sauron: { regular: 1 }, isengard: { regular: 5 } }, { regular: 9 }),
      "Gran Hueste",
    ),
    false,
  );
  const led = (nazgul, leader, chars = {}) =>
    at({ sauron: { regular: 5, nazgul } }, { regular: 5, leader }, { chars });
  const king = { witchKing: "osgiliath" };
  expectEq(
    "the Witch-king counts two for the Nazgûl's Leadership",
    led(1, 0, king).battle.nazLead,
    3,
  );
  expectEq(
    "the Elites that stay behind are not in the battle",
    at({ sauron: { regular: 1 }, isengard: { elite: 2 } }, { regular: 1 })
      .battle.shadowElite,
    false,
  );
  expect("as much Leadership", of(led(2, 2), "Hedor Repelente"), true);
  expect("less Leadership", of(led(1, 2), "Hedor Repelente"), false);
  expect("with the Witch-king", of(led(1, 3, king), "Hedor Repelente"), true);
  expect("no Leadership to cancel", of(led(2, 0), "Hedor Repelente"), false);
  expect("another Leader to roll", of(led(2, 0), "Son Terribles"), true);
  expect("the only Leader", of(led(1, 0), "Son Terribles"), false);
  expect("a Leader to kill", of(led(1, 1), "Hálito Negro"), true);
  expect("nobody to kill", of(led(1, 0), "Hálito Negro"), false);
  const merry = { merry: "southIthilien" };
  const strider = { strider: "southIthilien" };
  expect("Merry, Level 1", of(led(1, 0, merry), "Hálito Negro"), true);
  expect("Strider, Level 3", of(led(1, 0, strider), "Hálito Negro"), false);
  expect("a Companion there", of(led(1, 0, merry), "Palabras de Poder"), true);
  expect("no Companion there", of(led(1, 1), "Palabras de Poder"), false);
  expect("dice to take away", of(led(1, 0), "Horror y Desesperación"), true);
  expect(
    "a single die",
    of(
      at({ sauron: { regular: 5, nazgul: 1 } }, { regular: 1 }),
      "Horror y Desesperación",
    ),
    false,
  );
  expect("Leaders to help", of(led(1, 0), "Nube de Murciélagos"), true);
  expect("no Leaders to help", of(strong, "Nube de Murciélagos"), null);
  expect("always worth it", of(even, "Batalla Desesperada"), true);
  // the player has put the facts of the battle right: the map is not the table
  strong.battle.nazLead = 2;
  expect("with the facts corrected", of(strong, "Gran Hueste"), null);
}
// What the cards that muster put on the board (engine/card-plan.js).
function checkCardPlans() {
  const state = emptyBoard();
  const map = (state.map = OJO.newMap());
  Object.assign(state.board.nations, { se: 0, isengard: 0 });
  const plan = (id) => OJO.cardPlan(state, map, id);
  const words = (id) => OJO.cardPlanWords(plan(id));
  expectEq(
    "«Los Orcos se Multiplican de Nuevo»",
    words("sa026"),
    "recluta 3 Regulares en Dol Guldur y 3 Regulares en Monte Gundabad",
  );
  expectEq(
    "Elites first where the card says a unit",
    words("sa002"),
    "recluta 2 Regulares en Tierras Brunas del Norte, 2 Regulares en Tierras Brunas del Sur y 2 Élites en Orthanc",
  );
  map.chars.witchKing = "moria";
  expectEq(
    "the Witch-king comes back",
    words("sa029"),
    "lleva al Rey Brujo a Angmar y recluta 2 Regulares y 1 Élite en Angmar",
  );
  // no more than the reinforcements left, nor than the region holds
  map.reserve.sauron.regular = 0;
  if (!plan("sa026").none) fail("a card musters with no reinforcements");
  OJO.setArmy(map, "dolGuldur", "sauron", { regular: 8 });
  map.reserve.sauron.regular = 9;
  expectEq(
    "a region with room for two",
    plan("sa026").figures.filter(({ to }) => to === "dolGuldur").length,
    2,
  );
  OJO.setArmy(map, "dolGuldur", "sauron", { regular: 1 });
  map.reserve.sauron.regular = 4;
  if (!plan("sa026").unsure)
    fail("the app chooses which region goes without a unit");
  map.reserve.sauron.regular = 9;
  // three places: the primary by the list and the two nearest to it
  expectEq("three Strongholds", new Set(threePlaces(state, "sa027")).size, 3);
  // in a Stronghold under siege, with its garrison (rulebook page 27)
  OJO.setArmy(map, "dolGuldur", "sauron", {});
  map.keeps.dolGuldur = { sauron: { regular: 3 } };
  OJO.setArmy(map, "dolGuldur", "elves", { elite: 3 });
  expectEq(
    "a besieged Stronghold has room for five",
    plan("sa026").figures.filter(({ to }) => to === "dolGuldur:keep").length,
    2,
  );
  if (plan("sa011")) fail("a card without a plan has one");
  // put on the map as the bot plays them
  state.cards.hand = ["sa029"];
  standAt(state, "EV.playA", { prompt: { type: "playcard", card: "sa029" } });
  autoBotMap(state, "EV.playA", "done");
  expectEq("the Witch-king is in Angmar", map.chars.witchKing, "angmar");
  expectEq("with his troops", OJO.armyAt(map, "angmar").totals.elite, 1);
  map.keeps.minasTirith = { gondor: { regular: 2, leader: 1 } };
  standAt(state, "EV.playA", { prompt: { type: "playcard", card: "sa007" } });
  autoBotMap(state, "EV.playA", "done");
  expectEq(
    "«La Locura de Denethor» removes the Leader",
    [OJO.armyAt(map, "minasTirith:keep").totals.leader, map.lost.gondor.leader],
    [0, 1],
  );
}
// «Trolls de las Colinas»: two Regulars of the army the Muster page's list picks (rule 16) become Elites.
// «Las Sombras se Reúnen» and «La Sombra se Extiende» (engine/gathering.js): who goes, across what, and what is left of
// the card when a die does the same.
function checkGatherings() {
  const state = emptyBoard();
  const { map } = state;
  const read = (id, faces) =>
    cardReading(state, id, "event", faces)?.answer ?? null;
  const moves = (id) => {
    let plan = OJO.cardPlan(state, map, id);
    while (plan.tie) {
      OJO.rollTie(state, plan.tie, OJO.REGION_NAME);
      plan = OJO.cardPlan(state, map, id);
    }
    return (
      plan.moves?.map(({ entry, to, through }) => [
        entry.region,
        ...through,
        to,
      ]) ?? plan
    );
  };
  state.settings.map = OJO.MAP_MODE.AUTO;
  OJO.setArmy(map, "minasMorgul", "sauron", { regular: 2 });
  expectEq("nobody to join", read("sa032", null), false);
  expectEq("and no plan", !!moves("sa032").none, true);
  // next to each other: an Army die does it, an Event die does not
  OJO.setArmy(map, "southIthilien", "sauron", { regular: 6 });
  expectEq("the Army die does the same", read("sa032", ["Army"]), false);
  expectEq("the Event die does not", read("sa032", ["Event"]), true);
  expectEq("with no die yet, it asks", read("sa032", null), null);
  // three regions away: with the card for one army, not with the one for two
  OJO.setArmy(map, "minasMorgul", "sauron", {});
  OJO.setArmy(map, "baradDur", "sauron", { regular: 3 });
  expectEq("three regions", read("sa032", ["Army"]), true);
  expectEq("two are too few", read("sa049", ["Army"]), false);
  expectEq("it goes to the army nearer to the war", moves("sa032"), [
    ["baradDur", "gorgoroth", "minasMorgul", "southIthilien"],
  ]);
  // an enemy army in the way, or a place of the player's
  OJO.setArmy(map, "minasMorgul", "gondor", { regular: 1 });
  expectEq("an enemy army in the way", read("sa032", null), false);
  OJO.setArmy(map, "minasMorgul", "gondor", {});
  map.control.minasMorgul = "fp";
  expectEq("a lost Stronghold in the way", read("sa032", null), false);
  delete map.control.minasMorgul;
  // a nation not At War does not leave its borders, not even to cross a region
  OJO.setArmy(map, "baradDur", "sauron", {});
  OJO.setArmy(map, "southIthilien", "sauron", {});
  OJO.setArmy(map, "minasMorgul", "sauron", { regular: 6 });
  OJO.setArmy(map, "nearHarad", "se", { regular: 3 });
  state.board.nations.sauron = state.board.nations.se = 1;
  expectEq("the borders of a nation at peace", read("sa032", null), false);
  state.board.nations.se = 0;
  expectEq("At War, it goes", moves("sa032"), [
    ["nearHarad", "westHarondor", "southIthilien", "minasMorgul"],
  ]);
  // carried out: the figures arrive, and a nation whose land they cross wakes up
  const crossing = emptyBoard();
  OJO.setArmy(crossing.map, "parthCelebrant", "sauron", { regular: 2 });
  OJO.setArmy(crossing.map, "westemnet", "isengard", { regular: 2 });
  crossing.board.nations.rohan = "passive";
  OJO.march(crossing, "parthCelebrant", "westemnet", { through: ["fangorn"] });
  expectEq("they arrive", OJO.armyAt(crossing.map, "westemnet").units, 4);
  // the way there crosses no region of theirs, and the last one is
  expectEq("Rohan wakes up", crossing.board.nations.rohan, "active");
  // two armies up to two regions each, and the one that has moved stays
  const two = emptyBoard();
  two.settings.map = OJO.MAP_MODE.AUTO;
  for (const [id, regular] of [
    ["morannon", 2],
    ["minasMorgul", 2],
    ["southIthilien", 3],
  ])
    OJO.setArmy(two.map, id, "sauron", { regular });
  let plan = OJO.cardPlan(two, two.map, "sa049");
  while (plan.tie) {
    OJO.rollTie(two, plan.tie, OJO.REGION_NAME);
    plan = OJO.cardPlan(two, two.map, "sa049");
  }
  expectEq("two armies move", plan.moves.length, 2);
  expectEq(
    "not the same one twice",
    plan.moves[1].entry.region === plan.moves[0].to,
    false,
  );
  expectEq("in words", OJO.planSays(plan).includes("pasando por"), true);
}
// Where the Mouth of Sauron enters play: the list of the Muster page (MU.startMoS).
function checkMouthEntry() {
  const state = emptyBoard();
  const { map } = state;
  const entry = () => OJO.mouthEntryPlan(state, map);
  OJO.setArmy(map, "minasMorgul", "sauron", { regular: 2 });
  OJO.setArmy(map, "moria", "sauron", { regular: 6, elite: 2 });
  OJO.setArmy(map, "southIthilien", "sauron", { regular: 8 });
  expectEq("with the army of most value", entry().to, "moria");
  map.control.moria = "fp";
  expectEq("not in a conquered Stronghold", entry().to, "minasMorgul");
  delete map.control.moria;
  OJO.setArmy(map, "moria", "sauron", {});
  OJO.setArmy(map, "minasMorgul", "sauron", {});
  OJO.setArmy(map, "minasTirith", "gondor", { regular: 1 });
  expectEq("with no army there, by the list", entry().to, "minasMorgul");
  // the walk puts him there
  state.settings.map = OJO.MAP_MODE.AUTO;
  standAt(state, "MU.musterMinion", { minionPick: "Boca de Sauron" });
  const plan = OJO.planFor(state, "MU.musterMinion");
  expectEq(
    "in words",
    OJO.planSays(plan),
    "pone a Boca de Sauron en Minas Morgul",
  );
  OJO.carryOut(state, "MU.musterMinion", "done");
  expectEq("he is on the map", map.chars.mouth, "minasMorgul");
}
function checkHillTrolls() {
  const state = emptyBoard();
  const map = (state.map = OJO.newMap());
  state.board.nations.gondor = "war";
  const plan = () => {
    let made = OJO.cardPlan(state, map, "sa014");
    for (let i = 0; made.tie && i < 9; i++) {
      OJO.rollTie(state, made.tie, OJO.REGION_NAME);
      made = OJO.cardPlan(state, map, "sa014");
    }
    return made;
  };
  const { upgrade } = plan();
  expectEq(
    "two Regulars of Sauron",
    [upgrade?.nation, upgrade?.count],
    ["sauron", 2],
  );
  const before = OJO.armyAt(map, upgrade.place).totals;
  const reserve = { ...map.reserve.sauron };
  state.cards.hand = ["sa014"];
  standAt(state, "EV.playA", { prompt: { type: "playcard", card: "sa014" } });
  autoBotMap(state, "EV.playA", "done");
  const after = OJO.armyAt(map, upgrade.place).totals;
  expectEq(
    "are Elites on the map",
    [after.regular - before.regular, after.elite - before.elite],
    [-2, 2],
  );
  expectEq(
    "and the figures come from the reinforcements",
    [
      map.reserve.sauron.regular - reserve.regular,
      map.reserve.sauron.elite - reserve.elite,
    ],
    [2, -2],
  );
  map.reserve.sauron.elite = 1;
  expectEq("only one Elite left", plan().upgrade?.count, 1);
  map.reserve.sauron.elite = 0;
  if (!plan().none) fail("the Hill Trolls come with no Elite left");
  map.reserve.sauron.elite = 4;
  state.settings.tracker = false;
  if (!plan().unsure) fail("the list is read without the tracker");
}
// Who moves in rules 46 and 11: an army with a Nazgûl or a minion, or without; and the two parts of the box that asks
// whether the attack would win the game.
function checkRuleQuestions() {
  const state = emptyBoard();
  const { map } = state;
  Object.assign(state.board.nations, { gondor: "war" });
  OJO.setArmy(map, "northIthilien", "sauron", { regular: 8, elite: 2 });
  const exposedBy = () =>
    exposedArmyReading(standAt(state, "C5.jArmyE", { die: null }))?.answer;
  expectEq("rule 11: nobody leads the army", exposedBy(), false);
  OJO.setArmy(map, "northIthilien", "sauron", {
    regular: 8,
    elite: 2,
    nazgul: 1,
  });
  expectEq("rule 11: a Nazgûl does", exposedBy(), true);
  const next = emptyBoard();
  next.board.nations.gondor = "war";
  OJO.setArmy(next.map, "osgiliath", "sauron", { regular: 6, elite: 4 });
  OJO.setArmy(next.map, "minasTirith", "gondor", { regular: 1 });
  const ring = () =>
    ringArmyReading(standAt(next, "C5.mobAdjTgt", { die: null }))?.answer;
  expectEq("rule 46: a mobile army with nobody", ring(), false);
  next.map.chars.witchKing = "osgiliath";
  expectEq("rule 46: the Witch-king with it", ring(), true);
  const part = (sub) => mapReading(standAt(next, "C5.mordorWin"), sub)?.answer;
  next.board.shadowVP = 0;
  expectEq("taking Minas Tirith would not win", part(1), false);
  expectEq("but Gondor is At War", part(2), true);
  next.board.shadowVP = 8;
  expectEq("with 8 points it would", part(1), true);
  next.board.nations.gondor = "active";
  expectEq("and an active Gondor is not At War", part(2), false);
}
// Box C14.route: the Strongholds of the Shadow on the shortest way of the Fellowship to Mount Doom, no more than two regions
// ahead of the Progress counter, or behind it (engine/fellowship.js).
function checkFellowshipWay() {
  const at = (region, progress, passed = false) => {
    const state = emptyBoard();
    Object.assign(state.map, { fellowship: region, passed });
    state.board.fs.progress = progress;
    return state;
  };
  const way = (...place) => {
    const { value, tie } = OJO.strongholdOnItsWay(at(...place));
    return tie ? "die" : value;
  };
  for (const [what, place, expected] of [
    ["Moria is three regions from Rivendell", ["rivendell", 0], false],
    ["a step takes the Fellowship two regions from it", ["rivendell", 1], true],
    ["by its counter it has gone by Moria", ["rivendell", 4], true],
    ["Moria is where it stands", ["moria", 0], true],
    ["nothing two regions ahead", ["lorien", 3], false],
    ["both gates two regions ahead", ["lorien", 4], true],
    ["the ways equally short differ", ["dimrillDale", 0], "die"],
    ["they all have one", ["dimrillDale", 4], true],
    ["nobody knows how it got there", ["lorien", 0, null], null],
    ["nor does it matter, with one ahead", ["lorien", 4, null], true],
    ["it went by Moria", ["lorien", 0, "moria"], true],
    ["it went by one, says the player", ["lorien", 0, true], true],
  ])
    expectEq("Fellowship's way: " + what, way(...place), expected);
  const freed = at("rivendell", 1);
  OJO.setControl(freed.map, "moria", "fp");
  expectEq(
    "a Stronghold the player holds does not count",
    OJO.strongholdOnItsWay(freed).value,
    false,
  );
  const goes = (from, progress, to, passed) => {
    const state = at(from, progress, passed);
    OJO.placeFellowship(state, to);
    return state.map.passed;
  };
  for (const [what, move, expected] of [
    ["five steps to Lórien go by Moria", ["rivendell", 5, "lorien"], "moria"],
    ["seven may go round it", ["rivendell", 7, "lorien"], null],
    ["a step to the Fords", ["rivendell", 1, "fordsOfBruinen"], false],
    ["into a Stronghold", ["hollin", 1, "moria"], false],
    ["out of it", ["moria", 1, "dimrillDale"], "moria"],
    ["once by one", ["lorien", 1, "parthCelebrant", "moria"], "moria"],
    ["what nobody knew", ["lorien", 1, "parthCelebrant", null], null],
    ["further than its counter says", ["rivendell", 0, "lorien"], null],
    ["where it was", ["rivendell", 3, "rivendell"], false],
  ])
    expectEq("Strongholds behind it: " + what, goes(...move), expected);
  // told to the app: declared, and revealed
  const declared = at("rivendell", 5);
  OJO.declareFellowship(declared, "lorien");
  expectEq("declared in Lórien", declared.map.passed, "moria");
  const revealed = at("rivendell", 4);
  OJO.revealFellowship(revealed, "dimrillDale");
  expectEq("revealed in Dimrill Dale", revealed.map.passed, "moria");
  // the reading, with the die of the ways that differ
  const reading = (state, map) => {
    state.settings.map = map;
    return mapReading(standAt(state, "C14.route"));
  };
  const { AUTO, SUGGEST } = OJO.MAP_MODE;
  const fork = at("dimrillDale", 0);
  expectEq("a fork is the player's", reading(fork, SUGGEST), null);
  if (typeof reading(fork, AUTO)?.answer !== "boolean")
    fail("a fork on the Fellowship's way is not settled by a die");
  if (!fork.log.some(({ text }) => /ruta más corta de la Comunidad/.test(text)))
    fail("the die of the Fellowship's way is not in the log");
  for (const [place, words] of [
    [["rivendell", 2], "Moria a 1 región"],
    [["rivendell", 3], "está en Moria"],
    [["rivendell", 4], "ya ha pasado Moria"],
    [["lorien", 4], "vaya por donde vaya"],
    [["lorien", 0, "moria"], "la Comunidad ya ha pasado Moria"],
    [["lorien", 0], "no ha pasado ninguno"],
  ]) {
    const why = reading(at(...place), AUTO)?.why ?? "";
    if (!why.includes(words))
      fail("the way from " + place.join(" ") + " does not say «" + words + "»");
  }
  // saved games: the way is known only while the figure has not left Rivendell
  const saved = (region, passed) => {
    const state = at(region, 0, passed);
    if (passed === undefined) delete state.map.passed;
    return OJO.migrate(JSON.parse(JSON.stringify(state))).map.passed;
  };
  expectEq("an old save in Rivendell", saved("rivendell"), false);
  expectEq("an old save elsewhere", saved("lorien"), null);
  expectEq("a save that remembers", saved("lorien", "moria"), "moria");
  expectEq("a save with something else", saved("lorien", "nowhere"), null);
}
// Box C14.winOr7: a mobile army next to a target that would give the Shadow the game.
function checkWinningTarget() {
  const state = emptyBoard();
  const { map, settings, board } = state;
  settings.dice = true;
  OJO.setArmy(map, "osgiliath", "sauron", { regular: 6, elite: 4 });
  OJO.setArmy(map, "minasTirith", "gondor", { regular: 1 });
  board.shadowVP = 0;
  expectEq("Minas Tirith is not enough", answerAt(state, "C14.winOr7"), false);
  board.shadowVP = 8;
  expectEq("with 8 points it is", answerAt(state, "C14.winOr7"), true);
  OJO.setArmy(map, "osgiliath", "sauron", { regular: 1 });
  expectEq("not for a weak army", answerAt(state, "C14.winOr7"), false);
  settings.dice = false;
  expectEq(
    "with the dice on the table, seven of them may be the reason",
    answerAt(state, "C14.winOr7"),
    null,
  );
}
function threePlaces(state, id) {
  let plan = OJO.cardPlan(state, state.map, id);
  for (let i = 0; plan.tie && i < 9; i++) {
    OJO.rollTie(state, plan.tie, OJO.REGION_NAME);
    plan = OJO.cardPlan(state, state.map, id);
  }
  return plan.figures.map(({ to }) => to);
}
// The Shadow's casualties from the hits the player counts (BA.casualties, BA.removeCas).
function checkCasualties() {
  const state = emptyBoard();
  const map = state.map;
  OJO.setArmy(map, "osgiliath", "sauron", { regular: 4, elite: 1 });
  const plan = (hits, die) =>
    OJO.casualtyPlan(state, map, "osgiliath", hits, true, die);
  const words = (hits, die) =>
    OJO.casualtyWords(plan(hits, die).losses, (n) => "de " + n);
  // the manual's own example: 4 Regulars and 1 Elite take 1 hit and swap the Elite
  expectEq("one hit", words(1), "1 Élite de sauron cambiada por un Regular");
  expectEq("two hits", words(2), "1 Élite de sauron");
  // attacking, only nations At War fight: Isengard joins in once it is At War
  OJO.setArmy(map, "osgiliath", "isengard", { regular: 1 });
  expectEq("the rearguard takes no hits", words(2), "1 Élite de sauron");
  state.board.nations.isengard = 0;
  expectEq("one unit of each nation is kept", words(1), "1 Regular de sauron");
  // two nations alike: a die says whose unit goes (rule 3), and without one the map cannot tell
  OJO.setArmy(map, "osgiliath", "sauron", { regular: 2 });
  OJO.setArmy(map, "osgiliath", "isengard", { regular: 2 });
  if (!plan(1).unsure) fail("a tie between casualties is settled with no die");
  expectEq(
    "the die says which nation loses",
    [words(1, 0), words(1, 1)].sort(),
    ["1 Regular de isengard", "1 Regular de sauron"],
  );
  OJO.setArmy(map, "osgiliath", "sauron", { regular: 4, elite: 1 });
  OJO.setArmy(map, "osgiliath", "isengard", {});
  standAt(state, "BA.removeCas", {
    trail: [{ page: "BA", node: "attacking", answer: "Sí" }],
  });
  const count = (shadow, fp = 0, more = {}) =>
    setCasualtyDraft({
      hits: { shadow, fp },
      way: {},
      die: null,
      place: "osgiliath",
      ...more,
    });
  // no battle noted: only the bot's casualties, in the army the player says has fought
  count(1);
  if (
    !botMapHTML(state, "BA.removeCas").includes(
      "Pierde: 1 Élite de Sauron cambiada por un Regular.",
    )
  )
    fail("the casualties step does not say what the bot loses");
  autoBotMap(state, "BA.removeCas", "done");
  expectEq("the casualty was removed", OJO.armyAt(map, "osgiliath")?.totals, {
    regular: 5,
    elite: 0,
    leader: 0,
    nazgul: 0,
  });
  // the battle on the map: both armies', at the same time
  OJO.setArmy(map, "minasTirith", "gondor", {
    regular: 2,
    elite: 1,
    leader: 1,
  });
  OJO.noteBattle(map, { attacker: "osgiliath", defender: "minasTirith" });
  count(1, 2);
  const panel = botMapHTML(state, "BA.removeCas");
  for (const part of [
    "Tira 5 dados e impacta con 5 o 6",
    "Tiras 3 dados e impactas con 5 o 6",
    "Pierde: 1 Regular de Sauron.",
    "2 Regulares de Gondor",
    "Otra cosa: la quito yo en el mapa",
  ])
    if (!panel.includes(part))
      fail("the casualties panel does not say «" + part + "»");
  // the player picks another way than the first
  count(1, 2, {
    way: { fp: "gondor.regular:0,gondor.elite:1,gondor.reduce:0" },
  });
  autoBotMap(state, "BA.removeCas", "done");
  expectEq("the bot's army", OJO.armyAt(map, "osgiliath").totals.regular, 4);
  expectEq("the player's", OJO.armyAt(map, "minasTirith").totals, {
    regular: 2,
    elite: 0,
    leader: 1,
    nazgul: 0,
  });
  // both wiped out in a siege: the Stronghold is left to nobody, and nobody takes it
  const siege = emptyBoard();
  OJO.setArmy(siege.map, "minasTirith", "sauron", { regular: 1, nazgul: 1 });
  siege.map.keeps.minasTirith = { gondor: { regular: 1, leader: 1 } };
  OJO.noteBattle(siege.map, {
    attacker: "minasTirith",
    defender: "minasTirith:keep",
  });
  standAt(siege, "BA.removeCas");
  count(1, 1);
  autoBotMap(siege, "BA.removeCas", "done");
  expectEq("nobody is left", [siege.map.armies, siege.map.keeps], [{}, {}]);
  expectEq("nobody takes it", OJO.controller(siege.map, "minasTirith"), "fp");
  setCasualtyDraft(NO_CASUALTIES);
}
// A battle on the board (engine/battle-plan.js): who fights, what each side rolls, where the armies may go, and
// the bot's own moves of the Battle page.
function checkBattles() {
  const fight = (armies, attacker, defender, chars = {}) => {
    const state = emptyBoard();
    for (const [place, nations] of Object.entries(armies))
      for (const [nation, figures] of Object.entries(nations))
        OJO.setArmy(state.map, place, nation, figures);
    Object.assign(state.map.chars, chars);
    OJO.noteBattle(state.map, { attacker, defender });
    return state;
  };
  // the attacker's nations not At War stay out as its rearguard (rulebook page 28), and the defender fights with all
  const field = {
    osgiliath: {
      sauron: { regular: 4, elite: 1, nazgul: 2 },
      isengard: { regular: 2 },
    },
    minasTirith: {
      gondor: { regular: 5, elite: 1, leader: 1 },
      rohan: { regular: 1 },
    },
  };
  let state = fight(field, "osgiliath", "minasTirith");
  state.board.nations.isengard = 1;
  expectEq("the bot's rearguard", OJO.rearGuard(state, state.map), {
    isengard: { regular: 2, elite: 0, leader: 0 },
  });
  expectEq("the dice of the round", OJO.battleDice(state, state.map, 1), {
    shadow: {
      dice: 5,
      again: { lo: 2, hi: 2 },
      lead: { lo: 2, hi: 2 },
      hits: 5,
    },
    fp: {
      dice: 5,
      again: { lo: 1, hi: 1 },
      lead: { lo: 1, hi: 1 },
      hits: 5,
    },
  });
  // before the first round the player may only shut in; later, retreat too, to a region free for the Free Peoples
  expectEq("ways out, round 1", OJO.waysOut(state.map, 1), [
    "minasTirith:keep",
  ]);
  expectEq("ways out, round 2", OJO.waysOut(state.map, 2).sort(), [
    "druadanForest",
    "lossarnach",
    "minasTirith:keep",
  ]);
  OJO.setArmy(state.map, "lossarnach", "sauron", { regular: 1 });
  expectEq(
    "not into a region with an enemy army",
    OJO.waysOut(state.map, 2).includes("lossarnach"),
    false,
  );
  // seven units, and five fit: the best garrison keeps the Elite and a unit of each nation
  OJO.march(state, "minasTirith", "minasTirith:keep");
  const { best, ways } = OJO.leftOutside(state, state.map, "minasTirith:keep");
  expectEq("the units that do not fit", best, [{ gondor: { regular: 2 } }]);
  if (ways.length < 3) fail("the player cannot choose which units stay out");
  // the attacker hits a City only with a 6 in the first round, and a besieged Stronghold in every round (pages 31, 32)
  const city = fight(
    {
      osgiliath: { sauron: { regular: 3 } },
      pelargir: { gondor: { regular: 2 } },
    },
    "osgiliath",
    "pelargir",
  );
  expectEq(
    "a City, rounds 1 and 2",
    [1, 2].map((round) => OJO.battleDice(city, city.map, round).shadow.hits),
    [6, 5],
  );
  const siege = fight(
    {
      minasTirith: { sauron: { regular: 4, elite: 1 }, isengard: { elite: 1 } },
    },
    "minasTirith",
    "minasTirith:keep",
  );
  siege.map.keeps.minasTirith = { gondor: { regular: 2 } };
  OJO.noteBattle(siege.map, {
    attacker: "minasTirith",
    defender: "minasTirith:keep",
  });
  expectEq(
    "an assault",
    [2, 3].map((round) => OJO.battleDice(siege, siege.map, round).shadow.hits),
    [6, 6],
  );
  // another round of the assault: the Elite of a nation that fights is the one swapped, and none of the rearguard's
  siege.board.nations.isengard = 1;
  expectEq("the Elite to swap", OJO.downgradePlan(siege, siege.map).reduce, {
    place: "minasTirith",
    nation: "sauron",
  });
  siege.board.nations.isengard = 0;
  expectEq(
    "two nations alike go to a die",
    OJO.downgradePlan(siege, siege.map).tie,
    { role: "elite", among: ["sauron", "isengard"] },
  );
  OJO.setArmy(siege.map, "minasTirith", "sauron", { regular: 6 });
  OJO.setArmy(siege.map, "minasTirith", "isengard", {});
  expectEq(
    "with no Elite the assault ends",
    [!!OJO.downgradePlan(siege, siege.map).none, OJO.mayGoOn(siege, siege.map)],
    [true, false],
  );
  // The bot defends: into its Stronghold, or to a free region next to it; besieged, nowhere
  const orthanc = fight(
    {
      fordsOfIsen: { rohan: { regular: 8, elite: 2 } },
      orthanc: { isengard: { regular: 3 } },
    },
    "fordsOfIsen",
    "orthanc",
    { saruman: "orthanc" },
  );
  expectEq(
    "it shuts itself in",
    OJO.shutInPlan(orthanc, orthanc.map).moves.map(({ to }) => to),
    ["orthanc:keep"],
  );
  const open = fight(
    {
      osgiliath: { gondor: { regular: 8, elite: 2 } },
      southIthilien: { sauron: { regular: 2 } },
    },
    "osgiliath",
    "southIthilien",
  );
  const away = OJO.retreatPlan(open, open.map);
  if (away.moves) {
    const [{ to }] = away.moves;
    if (!neighbours("southIthilien").includes(to) || to === "osgiliath")
      fail("it retreats to " + to);
  } else if (!away.tie) fail("The bot finds nowhere to retreat");
  open.map.keeps.baradDur = {};
  const shut = fight(
    { orthanc: { rohan: { regular: 3 } } },
    "orthanc",
    "orthanc:keep",
  );
  shut.map.keeps.orthanc = { isengard: { regular: 2 } };
  OJO.noteBattle(shut.map, { attacker: "orthanc", defender: "orthanc:keep" });
  if (!OJO.retreatPlan(shut, shut.map).none)
    fail("a besieged army retreats (rulebook page 31)");
  // The bot wins: the part that has fought goes in, the rearguard stays, and the City changes hands
  const won = fight(field, "osgiliath", "minasTirith");
  won.board.nations.isengard = 1;
  OJO.takeLosses(won, "minasTirith", {
    gondor: { regular: 5, elite: 1 },
    rohan: { regular: 1 },
  });
  const advance = OJO.advancePlan(won, won.map);
  expectEq("it advances", advance.ends, "advance");
  expectEq("without the rearguard", Object.keys(advance.moves[0].part), [
    "sauron",
  ]);
  expectEq(
    "why it advances",
    OJO.advanceReason(won, won.map, () => false)?.yes,
    true,
  );
  // the player wins: the app asks whether to go in, and counts the units that may
  const mine = fight(
    {
      osgiliath: { gondor: { regular: 3, elite: 1, leader: 1 } },
      southIthilien: { sauron: { regular: 1 } },
    },
    "osgiliath",
    "southIthilien",
  );
  OJO.takeLosses(mine, "southIthilien", { sauron: { regular: 1 } });
  OJO.endBattle(mine);
  expectEq("the player may advance", mine.map.advance, {
    from: "osgiliath",
    to: "southIthilien",
  });
  expectEq("with everything", OJO.advancing(mine).fits, true);
  OJO.takeAdvance(mine);
  expectEq(
    "the army has gone in",
    [mine.map.advance, OJO.armyAt(mine.map, "southIthilien").units],
    [null, 4],
  );
  // shut in by the player's attack, the bot comes out again when the player does not go in
  const stays = fight(
    {
      fordsOfIsen: { rohan: { regular: 3 } },
      orthanc: { isengard: { regular: 3 } },
    },
    "fordsOfIsen",
    "orthanc",
  );
  OJO.march(stays, "orthanc", "orthanc:keep");
  OJO.endBattle(stays);
  expectEq("it waits inside", OJO.armyAt(stays.map, "orthanc:keep").units, 3);
  OJO.leaveAdvance(stays);
  expectEq("it comes out", OJO.armyAt(stays.map, "orthanc").units, 3);
}
// What the rules make follow from a move, an attack or a loss (engine/consequences.js).
function checkConsequences() {
  // Nazgûl on their own over an enemy army are no part of it, whoever came first
  for (const first of ["sauron", "rohan"]) {
    const { map } = emptyBoard();
    const put = {
      sauron: () => OJO.setArmy(map, "edoras", "sauron", { nazgul: 2 }),
      rohan: () =>
        OJO.setArmy(map, "edoras", "rohan", { regular: 1, elite: 1 }),
    };
    put[first]();
    put[first === "rohan" ? "sauron" : "rohan"]();
    const army = OJO.armyAt(map, "edoras");
    expectEq("the army of Edoras, " + first + " first", army.nations, {
      rohan: { regular: 1, elite: 1, leader: 0, nazgul: 0 },
    });
    expectEq("no Nazgûl leads it", army.totals.nazgul, 0);
    expectEq("the Nazgûl over it", OJO.nazgulIn(map, "edoras"), 2);
    expectEq(
      "both are listed",
      OJO.allArmies(map)
        .filter((each) => each.id === "edoras")
        .map((each) => each.side),
      ["fp", "shadow"],
    );
  }
  // the rulebook's own example: an army of the North attacked in Dale retreats and the Shadow advances into the City:
  // the North becomes active and advances two boxes
  let state = emptyBoard();
  let map = state.map;
  const stance = (nation) => [
    state.board.nations[nation],
    OJO.trackSteps(state, nation),
  ];
  OJO.setArmy(map, "dale", "north", { regular: 2 });
  OJO.setArmy(map, "northRhovanion", "sauron", { regular: 3 });
  map.battle = { attacker: "northRhovanion", defender: "dale" };
  OJO.countAttack(state);
  expectEq("the attack on Dale", stance("north"), ["active", 2]);
  OJO.countAttack(state);
  expectEq("one battle counts once", stance("north"), ["active", 2]);
  OJO.march(state, "dale", "erebor");
  OJO.march(state, "northRhovanion", "dale");
  expectEq("the City is captured", OJO.controller(map, "dale"), "shadow");
  expectEq("and the North advances again", stance("north"), ["active", 1]);
  // coming back frees it and moves nobody on the track
  OJO.march(state, "dale", "northRhovanion");
  OJO.march(state, "erebor", "dale");
  expectEq("the City is free", OJO.controller(map, "dale"), "fp");
  expectEq("freeing it advances nobody", stance("north"), ["active", 1]);
  // an army in a nation's region wakes it up; Nazgûl and minions on their own do not
  state = emptyBoard();
  map = state.map;
  OJO.setArmy(map, "fordsOfIsen", "isengard", { regular: 2, elite: 1 });
  OJO.setArmy(map, "minasMorgul", "sauron", { nazgul: 1 });
  OJO.march(state, "minasMorgul", "westemnet");
  expectEq("a Nazgûl wakes nobody", stance("rohan"), ["passive", 3]);
  OJO.march(state, "fordsOfIsen", "westemnet", {
    part: { isengard: { regular: 1 } },
  });
  // Westemnet has a Town: the army that enters wakes Rohan and takes it
  expectEq("the Shadow in Rohan", stance("rohan"), ["active", 2]);
  expectEq("the rest stays", OJO.armyAt(map, "fordsOfIsen").units, 2);
  // with Wormtongue on the table only an attack on Edoras or Helm's Deep wakes Rohan, and then he goes
  state = emptyBoard();
  map = state.map;
  state.cards.table = [OJO.CARD.WORMTONGUE];
  OJO.setArmy(map, "fordsOfIsen", "isengard", { regular: 4 });
  OJO.setArmy(map, "edoras", "rohan", { regular: 1 });
  OJO.march(state, "fordsOfIsen", "westemnet");
  expectEq("Wormtongue keeps Rohan passive", stance("rohan"), ["passive", 2]);
  map.battle = { attacker: "westemnet", defender: "edoras" };
  OJO.countAttack(state);
  expectEq("an attack on Edoras", stance("rohan"), ["active", 1]);
  expectEq("and Wormtongue goes", state.cards.table, []);
  // Threats and Promises goes when a nation advances because of an attack, not because of a capture
  state = emptyBoard();
  map = state.map;
  state.cards.table = [OJO.CARD.THREATS_AND_PROMISES];
  OJO.setArmy(map, "northDunland", "isengard", { regular: 2 });
  OJO.setArmy(map, "westemnet", "isengard", { regular: 4 });
  OJO.march(state, "westemnet", "edoras");
  expectEq("Edoras taken", stance("rohan"), ["active", 2]);
  expectEq("a capture keeps the card", state.cards.table.length, 1);
  OJO.setArmy(map, "folde", "rohan", { regular: 2 });
  map.battle = { attacker: "edoras", defender: "folde" };
  OJO.countAttack(state);
  expectEq("an attack discards it", state.cards.table, []);
  // a siege: the besieged come out when the besieger leaves; when they fall the besieger takes the Stronghold
  state = emptyBoard();
  map = state.map;
  map.keeps.minasTirith = { gondor: { regular: 2, elite: 1, leader: 1 } };
  OJO.setArmy(map, "minasTirith", "sauron", { regular: 5 });
  map.chars.boromir = "minasTirith";
  OJO.march(state, "minasTirith", "osgiliath", {
    part: { sauron: { regular: 4 } },
  });
  expectEq(
    "a siege goes on with one unit",
    !!OJO.siegeAt(map, "minasTirith"),
    true,
  );
  OJO.march(state, "minasTirith", "osgiliath");
  expectEq("the siege is over", map.keeps, {});
  expectEq("the garrison comes out", OJO.armyAt(map, "minasTirith").units, 3);
  map.keeps.minasTirith = map.armies.minasTirith;
  delete map.armies.minasTirith;
  OJO.march(state, "osgiliath", "minasTirith");
  expectEq(
    "a besieged Stronghold is not taken",
    OJO.controller(map, "minasTirith"),
    "fp",
  );
  OJO.takeLosses(state, "minasTirith:keep", {
    gondor: { regular: 2, elite: 0, reduce: 0 },
  });
  expectEq(
    "the last Elite holds on",
    OJO.armyAt(map, "minasTirith:keep").units,
    1,
  );
  OJO.takeLosses(state, "minasTirith:keep", {
    gondor: { regular: 1, reduce: 1 },
  });
  expectEq(
    "the garrison has fallen",
    OJO.armyAt(map, "minasTirith:keep"),
    null,
  );
  expectEq("its Leader with it", map.lost.gondor.leader, 1);
  expectEq("and Boromir", map.chars.boromir, undefined);
  expectEq(
    "Minas Tirith is taken",
    OJO.controller(map, "minasTirith"),
    "shadow",
  );
  // The bot's army destroyed: Nazgûl go back to the reinforcements and a minion leaves the game; by an Event card
  // they stay
  state = emptyBoard();
  map = state.map;
  const reserve = map.reserve.sauron.nazgul;
  OJO.setArmy(map, "osgiliath", "sauron", { regular: 1, nazgul: 2 });
  map.chars.witchKing = "osgiliath";
  state.board.chars.witchKing = OJO.MINION_STATUS.IN_PLAY;
  const card = JSON.parse(JSON.stringify(state));
  OJO.takeLosses(
    card,
    "osgiliath",
    { sauron: { regular: 1 } },
    { inBattle: false },
  );
  expectEq("a card leaves the Nazgûl", OJO.nazgulIn(card.map, "osgiliath"), 2);
  expectEq("and the Witch-king", card.map.chars.witchKing, "osgiliath");
  OJO.takeLosses(state, "osgiliath", { sauron: { regular: 1 } });
  expectEq("the Nazgûl come back later", map.reserve.sauron.nazgul, reserve);
  expectEq(
    "the Witch-king is eliminated",
    state.board.chars.witchKing,
    OJO.MINION_STATUS.ELIMINATED,
  );
}
checkRegions();
checkConsequences();
checkLayout();
checkShapes();
checkDrawing();
checkMusterPlan();
checkVoiceOfSaruman();
checkBotMap();
checkMovePlan();
checkFigurePlans();
checkNazgulFlight();
checkSiegeCards();
checkMoreReadings();
checkCardReadings();
checkCombatReadings();
checkFellowshipWay();
checkWinningTarget();
checkCardPlans();
checkHillTrolls();
checkGatherings();
checkMouthEntry();
checkRuleQuestions();
checkCasualties();
checkBattles();
checkTrack();
checkTableCards();
checkZones();
checkReadings();
checkBoardCopy();
const borders = checkBorders();
checkSites();
checkStart();
console.log(
  fails
    ? fails + " failure(s)"
    : "the map holds together (" +
        ids.length +
        " regions, " +
        borders +
        " borders)",
);
process.exit(fails ? 1 : 0);
