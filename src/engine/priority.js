// Priority lists: card criteria applied as filters, a choice by successive rankings, and discarding down to a hand limit.
import { FACTION_CAT, cardById, cardFlags } from "./cards.js";
import { DECK, DISCARD_GUARD, HAND, HAND_LIMIT } from "./constants.js";
import { discardCard } from "./hand.js";
import { PURPOSE, candidatesAtLevel, judgedAtLevel } from "./level.js";
import { pick } from "./random.js";

// Priority lists are applied as filters (rule 37): each criterion keeps the cards it accepts, a criterion that would keep
// nothing is skipped (rule 38), and a tie at the end is broken at random (rule 3).
const keepMatching = (ids, predicate) =>
  ids.filter((id) => predicate(cardById[id]));
// The best-ranked of the cards `only` selects; the cards it does not select are kept alongside the best.
function keepBestRanked(ids, { rank, max, only }) {
  const ranked = ids.filter((id) => !only || only(cardById[id]));
  let best = null;
  for (const id of ranked) {
    const value = rank(cardById[id]);
    if (best === null || (max ? value > best : value < best)) best = value;
  }
  return ids.filter(
    (id) => !ranked.includes(id) || rank(cardById[id]) === best,
  );
}
const applyCriterion = (ids, test) =>
  typeof test === "function"
    ? keepMatching(ids, test)
    : keepBestRanked(ids, test);
// One card from those still tied, at random (rule 3); the step says so when there was a tie.
function breakTie(ids, steps) {
  if (ids.length > 1) {
    steps.push(
      "Empate entre " + ids.length + " cartas: elegida al azar (regla 3)",
    );
    return pick(ids);
  }
  return ids[0] || null;
}
// `purpose` (PURPOSE) tells the difficulty levels whether the list picks a card to play or to discard.
export function applyPriority(state, ids, criteria, purpose = PURPOSE.PLAY) {
  const start = candidatesAtLevel(state, ids, purpose);
  let remaining = start.ids.slice();
  const steps = start.step ? [start.step] : [];
  const handLimits = {
    eventFull: state.cards.hand.length >= HAND_LIMIT[HAND.EVENT],
    factionFull: state.cards.factionHand.length >= HAND_LIMIT[HAND.FACTION],
  };
  let judged = false;
  // the difficulty levels' own look at the cards, once: before the Initiative decides, or at the end
  const judge = () => {
    if (judged) return;
    judged = true;
    const { ids: kept, step } = judgedAtLevel(state, remaining, purpose);
    remaining = kept;
    if (step) steps.push(step);
  };
  for (const criterion of criteria) {
    if (/iniciativa/i.test(criterion)) judge();
    if (remaining.length <= 1) break;
    const test = criterionTest(criterion, state, handLimits);
    if (!test) {
      steps.push(criterion + " → no es un criterio de carta, se salta");
      continue;
    }
    const kept = applyCriterion(remaining, test);
    if (kept.length > 0 && kept.length < remaining.length) {
      steps.push(
        criterion +
          " → " +
          (kept.length === 1 ? "queda " : "quedan ") +
          kept.length,
      );
      remaining = kept;
    } else if (kept.length === 0)
      steps.push(criterion + " → ninguna carta, se salta");
  }
  judge();
  return { chosen: breakTie(remaining, steps), steps };
}
// A choice by successive rankings (a priority list that is not about cards): each [label, score] keeps the items with the
// highest score, a tie at the end is broken at random (rule 3). Returns {chosen, steps}.
export function chooseByRank(items, rankings, nameOf = String) {
  let remaining = items.slice();
  const steps = [];
  for (const [label, score] of rankings) {
    if (remaining.length <= 1) break;
    const best = Math.max(...remaining.map(score));
    remaining = remaining.filter((item) => score(item) === best);
    steps.push(label + " → " + remaining.map(nameOf).join(", "));
  }
  let chosen = remaining[0] || null;
  if (remaining.length > 1) {
    chosen = pick(remaining);
    steps.push("empate: elegido al azar (regla 3)");
  }
  return { chosen, steps };
}
const notCallToBattle = (card) => card.deck !== DECK.CALL_TO_BATTLE; // rule 24: Call to Battle cards ignore initiative
// The card criteria of the priority lists, matched in order (a longer phrase before the prefix it shares). Each entry builds a predicate
// on a card, or a rank spec {rank, max, only} that keepBestRanked resolves; flagsOf(card) is the card's flags for this game, handLimits the hand-limit facts.
const phraseIs = (phrase) => (text) => text === phrase,
  phraseStartsWith = (phrase) => (text) => text.startsWith(phrase);
const fullHand = (card, handLimits) =>
  card.deck === DECK.FACTION ? handLimits.factionFull : handLimits.eventFull;
const CRITERIA = [
  [
    phraseStartsWith("no usa el término"),
    (flagsOf) => (card) => !flagsOf(card).revealed,
  ],
  [
    phraseStartsWith("no coloca una loseta ni añade corrupción"),
    (flagsOf) => (card) => !flagsOf(card).tile && !flagsOf(card).corruption,
  ],
  [
    phraseStartsWith("no coloca una loseta"),
    (flagsOf) => (card) => !flagsOf(card).tile,
  ],
  [
    phraseIs("carta de estrategia"),
    () => (card) => card.deck === DECK.STRATEGY,
  ],
  [
    phraseIs("carta de personaje"),
    () => (card) => card.deck === DECK.CHARACTER,
  ],
  [
    phraseStartsWith("orden descendente"),
    (flagsOf) => ({
      rank: (card) => flagsOf(card).init,
      max: true,
      only: notCallToBattle,
    }),
  ],
  [
    phraseStartsWith(
      "orden ascendente de iniciativa en las cartas de personaje",
    ),
    (flagsOf) => ({
      rank: (card) => flagsOf(card).init,
      max: false,
      only: (card) => card.deck === DECK.CHARACTER,
    }),
  ],
  [
    phraseStartsWith("orden ascendente"),
    (flagsOf) => ({
      rank: (card) => flagsOf(card).init,
      max: false,
      only: notCallToBattle,
    }),
  ],
  [phraseIs("sin imagen de facción"), () => (card) => !card.faction],
  [
    phraseIs("facción que no está en juego"),
    (flagsOf) => (card) => !!card.faction && !flagsOf(card).factionInPlay,
  ],
  [
    phraseIs("facción en juego"),
    (flagsOf) => (card) => flagsOf(card).factionInPlay,
  ],
  [
    phraseIs("carta no preferida"),
    (flagsOf) => (card) => !flagsOf(card).preferred,
  ],
  [phraseIs("carta preferida"), (flagsOf) => (card) => flagsOf(card).preferred],
  [
    phraseIs("carta de evento preferida"),
    (flagsOf) => (card) =>
      flagsOf(card).preferred && card.deck !== DECK.FACTION,
  ],
  [
    phraseIs("carta de evento de facción preferida"),
    (flagsOf) => (card) =>
      flagsOf(card).preferred && card.deck === DECK.FACTION,
  ],
  [
    phraseIs("mano llena con carta preferida"),
    (flagsOf, handLimits) => (card) =>
      flagsOf(card).preferred && fullHand(card, handLimits),
  ],
  [
    phraseIs("mano llena"),
    (flagsOf, handLimits) => (card) => fullHand(card, handLimits),
  ],
  [
    phraseIs("carta de evento"),
    () => (card) => card.deck === DECK.CHARACTER || card.deck === DECK.STRATEGY,
  ],
  [
    phraseIs("carta de evento de facción"),
    () => (card) => card.deck === DECK.FACTION,
  ],
  [
    phraseStartsWith("carta de estrategia que anula"),
    () => (card) =>
      card.deck === DECK.STRATEGY && card.combatTitle === "Nube de Murciélagos",
  ],
  [
    phraseIs("el daño de durin"),
    () => (card) => card.combatTitle === "El Daño de Durin",
  ],
  [
    phraseIs("carta de llamada a la batalla"),
    () => (card) => card.deck === DECK.CALL_TO_BATTLE,
  ],
  [
    phraseIs("un ejército móvil ataca un objetivo"),
    () => (card) => FACTION_CAT[card.id] === "attack",
  ],
  [
    phraseIs("mueve un ejército móvil"),
    () => (card) => FACTION_CAT[card.id] === "move",
  ],
  [phraseIs("alistar"), () => (card) => FACTION_CAT[card.id] === "muster"],
];
export function criterionTest(crit, state, handLimits) {
  const flagsOf = (card) => cardFlags(card, state);
  const phrase = crit.replaceAll("*", "").toLowerCase();
  const entry = CRITERIA.find(([matches]) => matches(phrase));
  return entry ? entry[1](flagsOf, handLimits) : null;
}
// The cards of one hand (the Event hand or the Faction Event hand).
export const handCards = (state, hand) =>
  hand === HAND.FACTION ? state.cards.factionHand : state.cards.hand;
// Discard one hand (HAND.EVENT or HAND.FACTION) down to its limit using a priority list (discard = the card that best fits).
export function autoDiscard(state, criteria, hand) {
  const limit = HAND_LIMIT[hand];
  const cards = handCards(state, hand);
  const done = [];
  let guard = 0;
  while (cards.length > limit && guard++ < DISCARD_GUARD) {
    const picked = applyPriority(
      state,
      cards.slice(),
      criteria,
      PURPOSE.DISCARD,
    );
    if (!picked.chosen) break;
    discardCard(
      state,
      picked.chosen,
      "mano por encima del límite; " + picked.steps.join("; "),
    );
    done.push(picked.chosen);
  }
  return done;
}
