// The card effects the engine resolves itself when a card is played (by the card's `effect` flag) and the Palantír draw.
import { cardById } from "./cards.js";
import {
  CARD_EFFECT,
  DECK,
  DIE_REQUIREMENT,
  DIE_STATE,
  FACE,
  faceName,
  factionName,
  LIDLESS_EYE_DICE,
  SERVANTS_DRAW,
  STRATEGY,
  TRAIL,
} from "./constants.js";
import { availableActionDice, nonPreferredFirst } from "./dice.js";
import { deckName, drawCard, eventDeckToDraw } from "./hand.js";
import { log } from "./log.js";
import { applyPriority } from "./priority.js";
import { shuffle } from "./random.js";

const FACTION_PICK = ["Carta preferida", "Facción en juego"]; // rule 3 breaks the tie
const FACTION_PICK_ITEMS = FACTION_PICK.concat("Si no, al azar (regla 3)");
// Servants of Sauron: draw three Faction Event cards, keep one by the priority list, shuffle the rest back with the
// discards. A short deck is topped up from the discards first, without the played card: it goes back only after the draw.
function resolveServantsOfSauron(state, card) {
  const cards = state.cards;
  const deck = cards.decks[DECK.FACTION],
    discards = cards.discards[DECK.FACTION];
  const others = discards.filter((id) => id !== card.id);
  if (deck.length < SERVANTS_DRAW && others.length) {
    cards.decks[DECK.FACTION] = deck.concat(shuffle(others));
    cards.discards[DECK.FACTION] = discards.filter((id) => id === card.id);
  }
  const drawn = cards.decks[DECK.FACTION].splice(0, SERVANTS_DRAW);
  const picked = applyPriority(state, drawn, FACTION_PICK);
  if (picked.chosen) cards.factionHand.push(picked.chosen);
  const rest = drawn.filter((id) => id !== picked.chosen);
  cards.decks[DECK.FACTION] = shuffle(
    cards.decks[DECK.FACTION].concat(rest, cards.discards[DECK.FACTION]),
  );
  cards.discards[DECK.FACTION] = [];
  log(
    state,
    "Servidores de Sauron: robó " +
      drawn.length +
      " cartas de evento de facción, se quedó una y barajó el resto y los descartes en el mazo.",
  );
  return [
    {
      kind: TRAIL.PRIORITY,
      text: "Servidores de Sauron: quedarse una de " + drawn.length + " cartas",
      items: FACTION_PICK_ITEMS,
      steps: picked.steps,
      card: picked.chosen,
    },
  ];
}
// His Will and His Malice: take a Faction Event card back from the discard pile, chosen by the priority list.
function resolveHisWillAndHisMalice(state, card) {
  const discards = state.cards.discards[DECK.FACTION];
  const picked = applyPriority(
    state,
    discards.filter((other) => other !== card.id),
    FACTION_PICK,
  );
  if (picked.chosen) {
    discards.splice(discards.indexOf(picked.chosen), 1);
    state.cards.factionHand.push(picked.chosen);
    log(
      state,
      "Su Voluntad y su Malicia: «" +
        cardById[picked.chosen].title +
        "» volvió de la pila de descarte a la mano.",
    );
  } else
    log(
      state,
      "Su Voluntad y su Malicia: no hay ninguna carta de evento de facción en la pila de descarte.",
    );
  return [
    {
      kind: TRAIL.PRIORITY,
      text: "Su Voluntad y su Malicia: tomar una carta de la pila de descarte de facción",
      items: FACTION_PICK_ITEMS,
      steps: picked.chosen ? picked.steps : ["Pila de descarte vacía"],
      card: picked.chosen,
    },
  ];
}
// The Lidless Eye: turn up to three unused dice to Eyes and put them in the Hunt box (non-preferred results first, rule 29).
// Only when the app rolls the dice; otherwise the player moves the dice.
function resolveTheLidlessEye(state) {
  if (!state.settings.dice) return [];
  const chosen = nonPreferredFirst(
    state,
    availableActionDice(state),
    LIDLESS_EYE_DICE,
  );
  const from = chosen.map((die) => faceName(die.face));
  for (const die of chosen) {
    die.face = FACE.EYE;
    die.status = DIE_STATE.HUNT;
    state.dice.hunt++;
  }
  let logText = "no hay ningún dado sin usar que cambiar.",
    noteText = "no hay ningún dado sin usar que cambiar";
  if (chosen.length) {
    const one = chosen.length === 1;
    logText =
      "cambió " +
      from.join(", ") +
      " a Ojo y " +
      (one ? "lo" : "los") +
      " colocó en la Casilla de Búsqueda.";
    noteText =
      chosen.length +
      " " +
      (one ? "dado" : "dados") +
      " (" +
      from.join(", ") +
      ") a la Casilla de Búsqueda, primero los resultados no preferidos (regla 29)";
  }
  log(state, "El Ojo sin Párpado: " + logText);
  return [{ kind: TRAIL.NOTE, text: "El Ojo sin Párpado: " + noteText }];
}
// A Faction Event card that recruits figures or adds them to the starting setup. It never brings the faction into play
// (WoME rules): with the faction out of play, the recruited figures go on its Faction card.
function resolveRecruitFaction(state, card) {
  if (state.board.factions[card.faction.toLowerCase()]) return [];
  log(
    state,
    "«" +
      card.title +
      "»: la facción " +
      factionName(card.faction) +
      " no está en juego, así que las figuras reclutadas van a la carta de la facción " +
      factionName(card.faction) +
      ", para entrar con el despliegue inicial cuando la facción entre en juego.",
  );
  return [
    {
      kind: TRAIL.NOTE,
      text:
        factionName(card.faction) +
        " no está en juego: las figuras reclutadas van a la carta de facción (despliegue inicial)",
    },
  ];
}
// The effects the engine resolves itself when a card is played, by the card's `effect` flag; each returns trail entries.
export const CARD_EFFECTS = {
  [CARD_EFFECT.SERVANTS]: resolveServantsOfSauron,
  [CARD_EFFECT.HIS_WILL]: resolveHisWillAndHisMalice,
  [CARD_EFFECT.LIDLESS_EYE]: resolveTheLidlessEye,
  [CARD_EFFECT.RECRUIT_FACTION]: resolveRecruitFaction,
};
// The Palantír of Orthanc: after an Event die plays an Event card (a Faction Event card counts, WoME rules), draw another
// card (a preferred one: Character under the corruption strategy, Strategy under military).
function resolvePalantirDraw(state, card, play) {
  if (play?.die !== DIE_REQUIREMENT.EVENT || !play.palantirBefore) return [];
  // either deck, the preferred one first (rule 25: an empty deck gives way to the other)
  const deckKey = eventDeckToDraw(
    state,
    state.strategy === STRATEGY.CORRUPTION ? DECK.CHARACTER : DECK.STRATEGY,
  );
  if (!deckKey) {
    log(
      state,
      "La Palantír de Orthanc: los dos mazos de Evento están vacíos, así que no se roba ninguna carta (regla 25).",
    );
    return [
      {
        kind: TRAIL.NOTE,
        text: "La Palantír de Orthanc: los dos mazos de Evento están vacíos, no se roba ninguna carta",
      },
    ];
  }
  drawCard(state, deckKey);
  log(
    state,
    "La Palantír de Orthanc: robó una carta de " +
      deckName(deckKey) +
      " después de jugar «" +
      card.title +
      "» con un dado de Evento.",
  );
  return [
    {
      kind: TRAIL.NOTE,
      text: "La Palantír de Orthanc: robó una carta de " + deckName(deckKey),
    },
  ];
}
// Card effects that change the bot's hand, dice or board and are not steps on a flowchart page (none for a combat card). Returns trail entries.
export function resolveCardEffects(state, id, play) {
  if (play?.combat) return [];
  const card = cardById[id];
  const resolve = CARD_EFFECTS[card.effect];
  return (resolve ? resolve(state, card) : []).concat(
    resolvePalantirDraw(state, card, play),
  );
}
