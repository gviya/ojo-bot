// Board queries: the Political Track, factions, Elven Rings, the Hunt box cap and which minion can be mustered.
import {
  CARD,
  CORRUPTION_TO_WIN,
  FP_NATIONS,
  FP_STANCE,
  FP_VP_TO_WIN,
  MINION_STATUS,
  MORDOR_STEPS,
  PHASE,
  SHADOW_FACTIONS,
  SHADOW_NATIONS,
  SHADOW_VP_TO_WIN,
} from "./constants.js";

// Shadow nations on the Political Track: nations.sauron/isengard/se = steps above "At War" (0 = At War, 1-3 = Active +N). Start: Sauron 1, Isengard 1, S&E 2.
export const SHADOW_NATION_START = { sauron: 1, isengard: 1, se: 2 };
export function shadowNationAtWar(state, nation) {
  return (state.board.nations[nation] ?? 0) === 0;
}
export function allShadowNationsAtWar(state) {
  return SHADOW_NATIONS.every((nation) => shadowNationAtWar(state, nation));
}
export function politicalTrackLabel(steps) {
  return steps === 0 ? "En Guerra" : "Activa +" + steps;
}
export function fpNationAtWar(state) {
  return FP_NATIONS.some(
    (nation) => state.board.nations[nation] === FP_STANCE.WAR,
  );
}
export function allFPNationsAtWar(state) {
  return FP_NATIONS.every(
    (nation) => state.board.nations[nation] === FP_STANCE.WAR,
  );
}
// The Witch-king enters play: every Free Peoples nation becomes active (his Character card), except Rohan while
// Wormtongue is on the table (that card allows only a Companion, a declaration in Rohan or an attack on it to do so).
// Returns the nations it turned over.
export function activateFPNations(state) {
  const turned = FP_NATIONS.filter(
    (nation) =>
      state.board.nations[nation] === FP_STANCE.PASSIVE &&
      !(nation === "rohan" && state.cards.table.includes(CARD.WORMTONGUE)),
  );
  for (const nation of turned) state.board.nations[nation] = FP_STANCE.ACTIVE;
  return turned;
}
// Who has won, from what the tracker says (rulebook, Winning the Game): Corruption 12 ends the game at once, and so does
// the Ring in the Crack of Doom with less; the Victory Points count only in the Victory Check at the end of the turn, the
// Shadow's first. Returns {winner: "shadow" | "fp", why, now} or null.
export function victory(state) {
  const { corruption, shadowVP, fpVP, fs } = state.board;
  if (corruption >= CORRUPTION_TO_WIN)
    return {
      winner: "shadow",
      why: corruption + " puntos de Corrupción",
      now: true,
    };
  if (fs.mordor && fs.mordorStep >= MORDOR_STEPS)
    return {
      winner: "fp",
      why: "el Anillo se ha destruido en la Grieta del Destino",
      now: true,
    };
  if (shadowVP >= SHADOW_VP_TO_WIN)
    return {
      winner: "shadow",
      why: shadowVP + " Puntos de Victoria de la Sombra",
      now: false,
    };
  if (fpVP >= FP_VP_TO_WIN)
    return {
      winner: "fp",
      why: fpVP + " Puntos de Victoria de los Pueblos Libres",
      now: false,
    };
  return null;
}
// The victory that has ended the game, or null while it goes on. It is read off the tracker each time and never saved, so
// a number put right, or Undo, takes the game back to where it was.
export function gameOver(state) {
  const result = state.settings.tracker ? victory(state) : null;
  return result && (result.now || state.phase === PHASE.P6) ? result : null;
}
// A minion's tracker field holds a MINION_STATUS; only "in play" counts for the dice pool and the card preconditions.
export function minionInPlay(state, key) {
  return state.board.chars[key] === MINION_STATUS.IN_PLAY;
}
export function shadowFactionInPlay(state) {
  return (
    state.settings.wome &&
    SHADOW_FACTIONS.some((factionKey) => state.board.factions[factionKey])
  );
}
export function allShadowFactionsInPlay(state) {
  return SHADOW_FACTIONS.every(
    (factionKey) => state.board.factions[factionKey],
  );
}
// Whether the app knows how many Elven Rings the Shadow holds: the full tracker has the field, and so does the minimal tracker when dice are rolled.
export function ringsKnown(state) {
  return !!(state.settings.tracker || state.settings.dice);
}
export function ringAvailable(state) {
  return (
    !state.ringUsedThisTurn && (!ringsKnown(state) || state.board.rings > 0)
  );
}
export const minionEliminated = (state, key) =>
  state.board.chars[key] === MINION_STATUS.ELIMINATED;
// Take an Elven Ring for this turn's use. Returns the rings taken off the count: 1, or 0 when the count is already 0
// (an untracked count usually is). giveBackRing undoes it.
export function takeRing(state) {
  const taken = state.board.rings > 0 ? 1 : 0;
  state.board.rings -= taken;
  state.ringUsedThisTurn = true;
  return taken;
}
export function giveBackRing(state, taken) {
  state.board.rings += taken;
  state.ringUsedThisTurn = false;
}
// Hunt box maximum (rulebook: the number of Companions, but always at least one) — rule 41 caps the flowchart allocations at it.
export function huntCap(state) {
  return Math.max(1, state.board.fs.companions ?? 0);
}
// Minions the bot could muster now, in priority order (Muster page); the first is the one it musters. A minion is
// offered only while available (not in play and not eliminated) and its card's condition holds.
export function minionsAvailable(state) {
  const chars = state.board.chars,
    out = [];
  const available = (key) => chars[key] === MINION_STATUS.AVAILABLE;
  if (available("saruman") && shadowNationAtWar(state, "isengard"))
    out.push({ name: "Saruman", key: "saruman", why: "Isengard En Guerra" });
  if (
    available("witchKing") &&
    shadowNationAtWar(state, "sauron") &&
    fpNationAtWar(state)
  )
    out.push({
      name: "Rey Brujo",
      key: "witchKing",
      why: "Sauron En Guerra y una Nación de los Pueblos Libres En Guerra",
    });
  // The Mouth of Sauron (second edition card): all Free Peoples nations At War, or the Fellowship on the Mordor track.
  if (available("mouth")) {
    if (state.board.fs.mordor)
      out.push({
        name: "Boca de Sauron",
        key: "mouth",
        why: "la Comunidad está en el Marcador de Mordor",
      });
    else if (allFPNationsAtWar(state))
      out.push({
        name: "Boca de Sauron",
        key: "mouth",
        why: "todas las Naciones de los Pueblos Libres En Guerra",
      });
  }
  return out;
}
