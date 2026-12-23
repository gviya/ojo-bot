// The dice: recovering, the Hunt box, rolling, finding and spending a die, and the Elven Ring change.
import {
  huntCap,
  minionInPlay,
  shadowFactionInPlay,
  takeRing,
} from "./board.js";
import {
  BASE_ACTION_DICE,
  DECK,
  DIE_KIND,
  DIE_REQUIREMENT,
  DIE_STATE,
  FACE,
  faceName,
  MINIONS,
  STRATEGY,
  isFactionRequirement,
} from "./constants.js";
import { log } from "./log.js";
import { pick, randomBelow } from "./random.js";

export const SHADOW_FACES = [
  FACE.MUSTER,
  FACE.ARMY_MUSTER,
  FACE.ARMY,
  FACE.CHARACTER,
  FACE.EVENT,
  FACE.EYE,
];
export const FACTION_FACES = [
  FACE.RECRUIT,
  FACE.PLAY_DRAW,
  FACE.RECRUIT_PLAY,
  FACE.RECRUIT_DRAW,
  FACE.EYE,
  FACE.WILD,
];
export function diceCount(state) {
  return (
    BASE_ACTION_DICE + MINIONS.filter((key) => minionInPlay(state, key)).length
  );
}
export function recoverDice(state) {
  const count = diceCount(state);
  state.dice.pool = [];
  state.dice.hunt = 0;
  for (let i = 0; i < count; i++)
    state.dice.pool.push({
      kind: DIE_KIND.ACTION,
      face: null,
      status: DIE_STATE.POOL,
    });
  // WoME p.8: the Faction die joins the pool at the start of the turn after the first Shadow Faction enters play, and leaves it the turn after the last one is gone.
  state.dice.factionDie = shadowFactionInPlay(state);
  if (state.dice.factionDie)
    state.dice.pool.push({
      kind: DIE_KIND.FACTION,
      face: null,
      status: DIE_STATE.POOL,
    });
  state.minionReserved = false;
  state.ringUsedThisTurn = false;
  state.messengerUsedThisTurn = false;
  state.situational = {};
  state.playable = {};
  log(
    state,
    "Recuperó " +
      count +
      " Dados de Acción" +
      (state.dice.factionDie ? " y el dado de facción" : "") +
      ".",
  );
}
export function assignHunt(state, requested) {
  const pool = state.dice.pool.filter(
    (die) => die.kind === DIE_KIND.ACTION && die.status === DIE_STATE.POOL,
  );
  const cap = huntCap(state),
    placed = Math.min(requested, cap, pool.length);
  for (let i = 0; i < placed; i++) {
    pool[i].status = DIE_STATE.HUNT;
    pool[i].face = FACE.EYE;
  }
  state.dice.hunt += placed;
  log(
    state,
    "Colocó " +
      placed +
      " " +
      (placed === 1 ? "dado" : "dados") +
      " en la Casilla de Búsqueda antes de la tirada" +
      (placed < requested && cap < requested
        ? " (regla 41: máximo " +
          cap +
          " con " +
          (state.board.fs.companions ?? 0) +
          (state.board.fs.companions === 1 ? " Compañero)" : " Compañeros)")
        : "") +
      ".",
  );
  return placed;
}
export function rollRemaining(state) {
  let eyes = 0;
  const out = [];
  for (const die of state.dice.pool) {
    if (die.status !== DIE_STATE.POOL) continue;
    die.face =
      die.kind === DIE_KIND.ACTION ? pick(SHADOW_FACES) : pick(FACTION_FACES);
    if (die.face === FACE.EYE) {
      die.status = DIE_STATE.HUNT;
      state.dice.hunt++;
      eyes++;
    } else die.status = DIE_STATE.AVAIL;
    out.push(faceName(die.face));
  }
  let hunt = "";
  if (eyes)
    hunt =
      " — " +
      eyes +
      " Ojo" +
      (eyes > 1 ? "s" : "") +
      " a la Casilla de Búsqueda";
  log(state, "Tirada: " + out.join(", ") + hunt + ".");
  return out;
}
export function preferredFaces(state) {
  return state.strategy === STRATEGY.CORRUPTION
    ? [FACE.CHARACTER]
    : [FACE.ARMY, FACE.MUSTER, FACE.ARMY_MUSTER];
}
// which available dice satisfy a requirement; a Wild result (the Faction die's) serves the Faction steps only (rule 31)
export const DIE_REQUIREMENT_FACES = {
  [DIE_REQUIREMENT.ARMY]: [FACE.ARMY, FACE.ARMY_MUSTER],
  [DIE_REQUIREMENT.MUSTER]: [FACE.MUSTER, FACE.ARMY_MUSTER],
  [DIE_REQUIREMENT.CHARACTER]: [FACE.CHARACTER],
  [DIE_REQUIREMENT.EVENT]: [FACE.EVENT],
  [DIE_REQUIREMENT.CHAR_OR_MUSTER]: [
    FACE.CHARACTER,
    FACE.MUSTER,
    FACE.ARMY_MUSTER,
  ],
  [DIE_REQUIREMENT.FACTION_RECRUIT]: [
    FACE.RECRUIT,
    FACE.RECRUIT_PLAY,
    FACE.RECRUIT_DRAW,
    FACE.WILD,
  ],
  [DIE_REQUIREMENT.FACTION_PLAY]: [
    FACE.PLAY_DRAW,
    FACE.RECRUIT_PLAY,
    FACE.WILD,
  ],
  [DIE_REQUIREMENT.FACTION_DRAW]: [
    FACE.PLAY_DRAW,
    FACE.RECRUIT_DRAW,
    FACE.WILD,
  ],
};
// Does a die already held for `have` satisfy a step that needs `need`?
export function dieSatisfies(have, need) {
  return (
    !!have &&
    (have === need ||
      (need === DIE_REQUIREMENT.CHAR_OR_MUSTER &&
        (have === DIE_REQUIREMENT.CHARACTER ||
          have === DIE_REQUIREMENT.MUSTER)))
  );
}
export function availableDice(state) {
  return state.dice.pool.filter((die) => die.status === DIE_STATE.AVAIL);
}
export function availableActionDice(state) {
  return availableDice(state).filter((die) => die.kind === DIE_KIND.ACTION);
}
export function findDie(state, req) {
  const faces = DIE_REQUIREMENT_FACES[req] || [req];
  const available = availableDice(state);
  for (const face of faces) {
    const die = available.find((candidate) => candidate.face === face);
    if (die) return die;
  }
  return null;
}
export function spendDie(state, die, why) {
  if (!die) return;
  die.status = DIE_STATE.USED;
  log(
    state,
    "Usó el dado de " + faceName(die.face) + (why ? " — " + why : "") + ".",
  );
}
// The Event cards a die plays (rulebook, Action dice): an Event die plays any card; a Character, Army or Muster die plays
// the cards with its own icon; an Army/Muster die plays either (it takes any action of the two results); a Faction die
// that plays cards, or shows Wild (rule 31), plays Faction Event cards only.
const ICON = { CHARACTER: "Character", ARMY: "Army", MUSTER: "Muster" };
const FACE_PLAYS = {
  [FACE.EVENT]: () => true,
  [FACE.CHARACTER]: (card) => card.type === ICON.CHARACTER,
  [FACE.ARMY]: (card) => card.type === ICON.ARMY,
  [FACE.MUSTER]: (card) => card.type === ICON.MUSTER,
  [FACE.ARMY_MUSTER]: (card) =>
    card.type === ICON.ARMY || card.type === ICON.MUSTER,
  [FACE.PLAY_DRAW]: (card) => card.deck === DECK.FACTION,
  [FACE.RECRUIT_PLAY]: (card) => card.deck === DECK.FACTION,
  [FACE.WILD]: (card) => card.deck === DECK.FACTION,
};
export function facePlaysCard(face, card) {
  return !!FACE_PLAYS[face]?.(card);
}
// rule 43 / 29 selection: `count` dice at random, first from the dice that do not show a preferred result, then topped
// up at random from the dice that do
export function nonPreferredFirst(state, dice, count) {
  const preferredResults = preferredFaces(state);
  const groups = [[], []];
  for (const die of dice)
    groups[preferredResults.includes(die.face) ? 1 : 0].push(die);
  const out = [];
  for (const candidates of groups)
    while (out.length < count && candidates.length) {
      const i = randomBelow(candidates.length);
      out.push(candidates.splice(i, 1)[0]);
    }
  return out;
}
// Elven Ring (rule 43): change one non-preferred available die to the required result. Returns {die, from, taken} (the
// face it showed and takeRing's count), or null when no die is available or the step is a Faction step (WoME p.8: a
// ring cannot change the Faction die, and an Action die cannot act on Faction figures).
export function ringChange(state, req) {
  if (isFactionRequirement(req)) return null;
  const available = availableActionDice(state);
  if (!available.length) return null;
  const die = nonPreferredFirst(state, available, 1)[0];
  const from = die.face;
  let face = req;
  if (req === DIE_REQUIREMENT.CHAR_OR_MUSTER) face = FACE.CHARACTER;
  die.face = face;
  const taken = takeRing(state);
  log(
    state,
    "Usó un Anillo Élfico: cambió un dado de " +
      faceName(from) +
      " a " +
      faceName(die.face) +
      " (regla 43). Anillos Élficos restantes: " +
      state.board.rings +
      ".",
  );
  return { die, from, taken };
}
