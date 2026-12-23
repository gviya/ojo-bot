// What the walkthrough shows of the battle on the board copy: its name, who fights and who stays out of it, where the
// player's army may go instead, the dice and the casualties of both sides, and the advance into a region the player has
// won. The rules are the engine's (battle-map.js, battle-plan.js, consequences.js). Pure, but for the casualties being
// counted, which ui/session.js keeps; ui/wire.js wires the controls.
import * as engine from "../game.js";
import { MAP_FORM, MODAL } from "./constants.js";
import { escapeHTML } from "./dom.js";
import { joinList, nationsText, ofNation } from "./map-words.js";
import { NO_CASUALTIES, casualtyDraft, setCasualtyDraft } from "./session.js";
import { numberRowHTML } from "./widgets.js";

const { SHADOW, FP } = engine.SIDE;
const name = (id) => engine.REGION_NAME(id);
const usable = (state) => !!state && engine.mapUsable(state);
const hint = (html) => '<p class="mapHint">' + html + "</p>";
const optionHTML = (value, words, chosen) =>
  '<option value="' +
  escapeHTML(value) +
  '"' +
  (value === chosen ? " selected" : "") +
  ">" +
  escapeHTML(words) +
  "</option>";
const selectHTML = (id, label, attrs, options) =>
  '<div class="mapField"><label for="' +
  id +
  '">' +
  label +
  '</label><select id="' +
  id +
  '" ' +
  attrs +
  ">" +
  options +
  "</select></div>";

// ---- Which battle

// The battles the board allows, the noted one selected. Changing it is an action (ui/wire.js), so Undo takes it back.
export function battlePickerHTML(state) {
  if (!usable(state)) return "";
  const { map } = state;
  const list = engine.possibleBattles(map);
  if (!list.length) return "";
  const noted = engine.battleOf(map) ? engine.battleValue(map.battle) : "";
  return (
    '<p class="mapNote battlePick"><label for="qm-battle">Batalla en el mapa</label> <select id="qm-battle" data-bot-battle>' +
    optionHTML("", noted ? "Ninguna" : "Elige cuál es", noted) +
    list
      .map((b) =>
        optionHTML(engine.battleValue(b), engine.battleWords(map, b), noted),
      )
      .join("") +
    "</select></p>"
  );
}
// The bot has attacked, or the player has picked a battle, and its first round is still to be fought.
export const battleWaits = (state) =>
  usable(state) &&
  !!engine.battleOf(state.map) &&
  !state.map.battle.counted &&
  !state.battleOpen;

// ---- The start of a round

const placeName = (place) =>
  (engine.isKeep(place) ? "en el Baluarte de " : "en ") + name(place);
function armyText(map, place) {
  const chars = engine
    .charactersWith(map, place)
    .map((key) => engine.MAP_CHARACTERS[key].name);
  return (
    nationsText(engine.armyAt(map, place).nations) +
    (chars.length ? ", con " + joinList(chars) : "")
  );
}
// The two armies side by side, whoever attacks first; `inside` gives what goes under each.
function sidesHTML(map, inside) {
  const { shadow, fp, shadowAttacks } = engine.battleOf(map);
  const sideHTML = (side, place) =>
    '<section class="battleSide ' +
    side +
    '"><h3>' +
    (side === FP ? "Tú" : "El Ojo") +
    ", " +
    escapeHTML(placeName(place)) +
    "</h3><p>" +
    escapeHTML(armyText(map, place)) +
    ".</p>" +
    inside(side, place) +
    "</section>";
  const sides = [sideHTML(SHADOW, shadow), sideHTML(FP, fp)];
  return (
    '<div class="battleSides">' +
    (shadowAttacks ? sides : sides.reverse()).join("") +
    "</div>"
  );
}
// Who fights, with the rearguard of whoever attacks (rulebook page 28).
export function whoFightsHTML(state) {
  const { map } = state;
  const { shadowAttacks } = engine.battleOf(map);
  const behind = engine.rearGuard(state, map) ?? {};
  const nations = Object.keys(behind);
  return sidesHTML(map, (side) =>
    nations.length && (side === SHADOW) === shadowAttacks
      ? hint(
          "Aparta, sin luchar ni sufrir bajas: " +
            escapeHTML(nationsText(behind)) +
            ". " +
            (nations.length > 1
              ? "Sus Naciones no están"
              : "Su Nación no está") +
            " En Guerra.",
        )
      : "",
  );
}
// The units that will not fit in the Stronghold if the enemy comes in: which ones, best garrison first.
function leftOutHTML(state, keep, chosen) {
  const { map } = state;
  const inside = engine.movedMap(map, engine.regionOf(keep), keep);
  const { ways } = engine.leftOutside(state, inside, keep);
  if (!ways.length) return "";
  return selectHTML(
    "bf-out",
    "Dentro caben " +
      engine.BESIEGED_LIMIT +
      " unidades. Si el Ojo entra en la región, vuelven a tus refuerzos",
    "",
    ways
      .map((way) => optionHTML(engine.unitsKey(way), nationsText(way), chosen))
      .join(""),
  );
}
// Where the player's army may go instead of fighting the round, one button each.
export function waysOutHTML(state, round, { out } = {}) {
  const ways = engine.waysOut(state.map, round);
  if (!ways.length) return "";
  const keep = ways.find(engine.isKeep);
  return (
    '<div class="battleWays"><p>' +
    (round === 1
      ? "También puedes encerrarte antes de luchar:"
      : "Si no quieres luchar otra ronda, vete antes de que el Ojo tire:") +
    "</p>" +
    (keep ? leftOutHTML(state, keep, out) : "") +
    '<p class="mapDo">' +
    ways
      .map(
        (way) =>
          '<button type="button" class="btn small" data-way="' +
          way +
          '">' +
          escapeHTML(
            way === keep
              ? "Encerrarme en el Baluarte"
              : "Retirarme a " + name(way),
          ) +
          "</button>",
      )
      .join("") +
    "</p></div>"
  );
}
// Another round of the player's assault costs an Elite (rulebook page 32).
export function swapHTML(state, round, { swap } = {}) {
  const { map } = state;
  const battle = engine.foughtBattle(map);
  if (round === 1 || !battle || battle.shadowAttacks) return "";
  const nations = engine.elitesToSwap(state, map);
  if (!nations.length) return "";
  return selectHTML(
    "bf-swap",
    "Para luchar otra ronda en un asalto, cambias una Élite por un Regular",
    "",
    nations
      .map((nation) =>
        optionHTML(nation, "Una Élite " + ofNation(nation), swap),
      )
      .join("") + optionHTML("", "Ninguna: una carta me lo permite", swap),
  );
}

// ---- The dice of the round

const REROLL = {
  [SHADOW]: ["Puede repetir ", "No tiene Liderazgo para repetir ninguno."],
  [FP]: ["Puedes repetir ", "No tienes Liderazgo para repetir ninguno."],
};
function diceText({ dice, again: { lo, hi }, hits }, side) {
  const mine = side === FP;
  if (!dice) return mine ? "No tiras ningún dado." : "No tira ningún dado.";
  const [may, none] = REROLL[side];
  return (
    (mine ? "Tiras " : "Tira ") +
    dice +
    (dice === 1 ? " dado" : " dados") +
    (mine ? " e impactas " : " e impacta ") +
    (hits === 6 ? "solo con un 6. " : "con 5 o 6. ") +
    (hi
      ? may +
        (lo === hi ? hi : lo + " o " + hi) +
        " de los que fallen" +
        (lo === hi ? "." : ", según el Liderazgo de Saruman.")
      : none)
  );
}
// The bot's Combat card of the round (each round is a walk of its own), at hand while the dice are rolled, with the hits it
// has taken on itself for it (engine/battle-plan.js, ownHitsPlan).
const OWN_HITS = /^Mapa: el Ojo se hace (\d)/;
function botCardHTML({ log, walk }) {
  const played = walk.trail.findLast(
    ({ kind, card }) => kind === engine.TRAIL.ACTION && card,
  );
  if (!played) return "";
  const { combatTitle, combatText } = engine.cardById[played.card];
  const start = log.findLastIndex(({ text }) => text.startsWith("Recorrido: "));
  const [, hits] =
    log
      .slice(start + 1)
      .map(({ text }) => OWN_HITS.exec(text))
      .find(Boolean) ?? [];
  return (
    '<p class="roundCard">Su Carta de Combate, «' +
    escapeHTML(combatTitle) +
    "», le dice: «" +
    escapeHTML(combatText.replaceAll(/\n+/g, " ")) +
    "»" +
    (hits ? " Se ha hecho " + hits + ": suma " + hits + "." : "") +
    "</p>"
  );
}
// What a side has rolled when the app rolls for both (engine/battle-roll.js), with what a Combat card adds to each die.
const { FIRST, AGAIN } = engine.COMBAT_ROLL;
const signed = (n) => (n > 0 ? "+" + n : String(n));
const rollsHTML = (rolls) =>
  '<span class="rolls">' +
  rolls
    .map(
      ({ roll, hit }) =>
        "<b" + (hit ? ' class="hit"' : "") + ">" + roll + "</b>",
    )
    .join(" ") +
  "</span>";
const ROLL_WORDS = { [FIRST]: "Salen ", [AGAIN]: "Al repetir salen " };
const CARD_CHANGES = {
  [FIRST]: {
    [FP]: "Una Carta de Combate cambia tus dados",
    [SHADOW]: "Una Carta de Combate cambia sus dados",
  },
  [AGAIN]: {
    [FP]: "Una Carta de Combate cambia los que repites",
    [SHADOW]: "Una Carta de Combate cambia los que repite",
  },
};
function rolledHTML(state, side, which) {
  const rolls = engine.combatRolls(state)?.[side];
  if (!rolls || (which === AGAIN && !state.walk.rolled.again)) return "";
  const line = (each) =>
    rolls[each].length ? ROLL_WORDS[each] + rollsHTML(rolls[each]) + " " : "";
  const words =
    line(FIRST) + line(AGAIN) || "No sale nada: no hay dados que tirar. ";
  return (
    "<p>" +
    words +
    "<b>" +
    (rolls.hits || "Ningún") +
    (rolls.hits > 1 ? " impactos" : " impacto") +
    ".</b></p>" +
    (rolls[which].length
      ? '<div class="tracker">' +
        numberRowHTML(
          "br-add-" + side,
          CARD_CHANGES[which][side],
          signed(state.walk.rolled.add[which][side]),
          'data-bot-map="add" data-which="' +
            which +
            '" data-side="' +
            side +
            '"',
        ) +
        "</div>"
      : "")
  );
}
// Which of the two rolls a step of the round is.
const STEP_ROLL = { "BA.rollDice": FIRST, "BA.reroll": AGAIN };
const ROLL_LABEL = {
  [FIRST]: "Que la aplicación tire por los dos",
  [AGAIN]: "Repetir los fallos con la aplicación",
};
// Whether somebody has a miss to roll again, with the Leadership for it.
function mayRepeat(state) {
  const rolls = engine.combatRolls(state);
  const dice =
    rolls && engine.battleDice(state, state.map, state.walk.battleRound);
  return [SHADOW, FP].some(
    (side) => rolls?.[side].misses > 0 && dice[side].again.lo > 0,
  );
}
function rollButtonHTML(state, which) {
  const { rolled } = state.walk;
  if (which === FIRST ? rolled : rolled?.again) return "";
  // the re-roll goes on with the dice the app has rolled; the ones on the table are the player's
  if (which === AGAIN && !mayRepeat(state)) return "";
  return (
    '<p class="mapDo"><button type="button" class="btn small" data-bot-map="roll" data-which="' +
    which +
    '">' +
    ROLL_LABEL[which] +
    "</button></p>"
  );
}
const rollHTML = (state, dice, side, which = null) =>
  "<p>" +
  diceText(dice[side], side) +
  "</p>" +
  (side === SHADOW ? botCardHTML(state) : "") +
  (which ? rolledHTML(state, side, which) : "");
const CARDS_CHANGE = "Las Cartas de Combate jugadas pueden cambiarlo.";
// What each side rolls, for the steps of the two rolls.
export function battleDiceHTML(state) {
  const which = STEP_ROLL[state.walk.page + "." + state.walk.node];
  const { map, walk } = state;
  if (!engine.battleOf(map)) return "";
  const dice = engine.battleDice(state, map, walk.battleRound);
  return (
    '<div class="mapNote battlePanel">' +
    sidesHTML(map, (side) => rollHTML(state, dice, side, which)) +
    rollButtonHTML(state, which) +
    hint(CARDS_CHANGE) +
    "</div>"
  );
}

// ---- The casualties of the round

const CASUALTY_BOXES = new Set(["BA.casualties", "BA.removeCas"]);
export const countsCasualties = (key) => CASUALTY_BOXES.has(key);
// The counted casualties last while the walk stands at the boxes that ask for them. When the app has rolled the dice of
// the round, they start with the hits of each side on the other, each time those dice change (`from`).
const TIE_DIE = 5040; // shares out evenly among up to ten equal ways (rule 3)
export const tieDie = () => engine.randomBelow(TIE_DIE);
export function settleCasualtyDraft(state) {
  const walk = state?.walk;
  if (walk && !walk.done && countsCasualties(walk.page + "." + walk.node)) {
    const from = walk.rolled ? JSON.stringify(walk.rolled) : null;
    if (from === (casualtyDraft.from ?? null)) return;
    const rolls = engine.combatRolls(state);
    setCasualtyDraft(
      rolls
        ? {
            ...NO_CASUALTIES,
            from,
            hits: { [SHADOW]: rolls[FP].hits, [FP]: rolls[SHADOW].hits },
            die: tieDie(),
          }
        : NO_CASUALTIES,
    );
    return;
  }
  if (casualtyDraft !== NO_CASUALTIES) setCasualtyDraft(NO_CASUALTIES);
}
const lossText = (losses) => engine.casualtyWords(losses, ofNation);
const OTHER = "other"; // the player takes the figures off the map by hand
const MOST_WAYS = 12;
// What a side loses: {ways} to choose from, {losses, why} once it is settled, {unsure}, or {byHand} when the player prefers
// to do it on the map.
function sideLosses(state, side, place, attacks) {
  const { map } = state;
  const hits = casualtyDraft.hits[side];
  if (!hits) return { losses: {} };
  const plan =
    side === SHADOW
      ? engine.casualtyPlan(state, map, place, hits, attacks, casualtyDraft.die)
      : {};
  if (plan.losses) return plan;
  const ways = engine
    .casualtyChoices(state, map, place, hits, attacks)
    .slice(0, MOST_WAYS);
  const chosen = casualtyDraft.way[side];
  const picked = ways.find((way) => engine.unitsKey(way) === chosen);
  return {
    ...plan,
    ways,
    ...(chosen === OTHER ? { byHand: true } : { losses: picked ?? ways[0] }),
  };
}
// The casualties counted for the battle on the map: {shadow, fp}, as sideLosses gives them.
function countedLosses(state) {
  const { shadow, fp, shadowAttacks } = engine.battleOf(state.map);
  return {
    [SHADOW]: sideLosses(state, SHADOW, shadow, shadowAttacks),
    [FP]: sideLosses(state, FP, fp, !shadowAttacks),
  };
}
// The same as the walk takes them off the map (walk/carry-out.js): {shadow, fp}, each {place, losses}.
export function countedCasualties(state) {
  const battle = engine.battleOf(state.map);
  if (!battle) return { [SHADOW]: shadowLosses(state) };
  const lost = countedLosses(state);
  const of = (side) => ({ place: battle[side], losses: lost[side].losses });
  return { [SHADOW]: of(SHADOW), [FP]: of(FP) };
}
function lossHTML(side, { losses, why, ways, unsure }) {
  const mine = side === FP;
  if (!casualtyDraft.hits[side])
    return "<p>" + (mine ? "No pierdes nada." : "No pierde nada.") + "</p>";
  if (!ways)
    return (
      "<p><b>Pierde: " +
      escapeHTML(lossText(losses)) +
      ".</b>" +
      (why.length ? " " + escapeHTML(sentence(why.join("; "))) : "") +
      "</p>"
    );
  if (!ways.length)
    return "<p>" + (mine ? "No te queda" : "No le queda") + " qué perder.</p>";
  return (
    (unsure
      ? hint("El mapa no puede elegirlo solo: " + escapeHTML(unsure) + ".")
      : "") +
    selectHTML(
      "bp-way-" + side,
      mine ? "Pierdes" : "Pierde",
      'data-battle-loss="' + side + '"',
      ways
        .map((way) =>
          optionHTML(
            engine.unitsKey(way),
            lossText(way),
            casualtyDraft.way[side],
          ),
        )
        .join("") +
        optionHTML(
          OTHER,
          "Otra cosa: la quito yo en el mapa",
          casualtyDraft.way[side],
        ),
    )
  );
}
const sentence = (text) =>
  text ? text[0].toUpperCase() + text.slice(1) + "." : "";
const hitsHTML = (side) =>
  '<div class="tracker">' +
  numberRowHTML(
    "bp-hits-" + side,
    side === FP ? "Impactos que recibes" : "Impactos que recibe",
    casualtyDraft.hits[side],
    'data-battle-hits="' + side + '"',
  ) +
  "</div>";
// Both armies, with what each rolls and what it loses. With «Responder» the two rolls are made here (walk/steps.js).
function bothSidesHTML(state) {
  const { map, walk } = state;
  const which = walk.rolled?.again ? AGAIN : FIRST;
  const dice = engine.battleDice(state, map, walk.battleRound);
  const lost = countedLosses(state);
  return (
    sidesHTML(
      map,
      (side) =>
        rollHTML(state, dice, side, which) +
        hitsHTML(side) +
        lossHTML(side, lost[side]),
    ) +
    rollButtonHTML(state, walk.rolled ? AGAIN : FIRST) +
    hint(
      CARDS_CHANGE +
        " Si una de ellas quita o mueve otras figuras, apúntalo antes en el mapa.",
    )
  );
}

// The battle is not on the map: only the bot's casualties, in the army the player says has fought.
const shadowArmies = (state) =>
  engine
    .allArmies(state.map)
    .filter((army) => army.side === SHADOW && army.units > 0);
function foughtPlace(state) {
  const places = shadowArmies(state).map(({ place }) => place);
  if (places.includes(casualtyDraft.place)) return casualtyDraft.place;
  // a guess: the first Shadow army next to or besieging a Free Peoples army
  const rivals = engine
    .allArmies(state.map)
    .filter((army) => army.side === FP)
    .map(({ place }) => engine.regionOf(place));
  const near = (place) =>
    rivals.some(
      (region) =>
        region === engine.regionOf(place) ||
        engine.adjacent(engine.regionOf(place), region),
    );
  return places.find(near) ?? places[0];
}
// Whether the bot attacks, as the player has answered in this round.
function attackAnswered({ walk }) {
  const entry = walk?.trail.findLast(
    ({ page, node }) => page === "BA" && node === "attacking",
  );
  return entry ? entry.answer === "Sí" : null;
}
function shadowLosses(state) {
  const place = foughtPlace(state);
  if (!place) return { unsure: "no hay Ejércitos de la Sombra en el mapa" };
  const attacks = attackAnswered(state);
  if (attacks === null)
    return { unsure: "no sabe si la Sombra ataca o defiende" };
  return { place, ...sideLosses(state, SHADOW, place, attacks) };
}
function oneSideHTML(state) {
  const place = foughtPlace(state);
  const lost = shadowLosses(state);
  return (
    selectHTML(
      "qm-army",
      "Ejército del Ojo en la batalla",
      "data-bot-army",
      shadowArmies(state)
        .map((army) =>
          optionHTML(
            army.place,
            name(army.place) + (army.inside ? " (dentro del Baluarte)" : ""),
            place,
          ),
        )
        .join(""),
    ) +
    hitsHTML(SHADOW) +
    (lost.unsure && !lost.ways
      ? hint(
          "El mapa no puede elegirlo solo: " +
            escapeHTML(lost.unsure) +
            ". Quítalas tú en el mapa.",
        )
      : lossHTML(SHADOW, lost))
  );
}
// The panel of the two boxes, and what its button says.
export const casualtiesHTML = (state) =>
  '<div class="mapNote battlePanel">' +
  (engine.battleOf(state.map) ? bothSidesHTML(state) : oneSideHTML(state)) +
  "</div>";
export const casualtyAnswer = () =>
  casualtyDraft.hits[SHADOW] || casualtyDraft.hits[FP]
    ? "Bajas quitadas"
    : "Nadie pierde figuras";

// ---- After a battle

// The region the player has won, and what to do about it: all the units that have fought go in, some of them or none.
export function advanceHTML(state) {
  const advance = usable(state) ? state.map.advance : null;
  if (!advance) return "";
  const { from, to } = advance;
  const { part, fits } = engine.advancing(state);
  return (
    '<div class="mapNote botMap battleWon" role="note"><p><b>Has ganado en ' +
    escapeHTML(name(to)) +
    ".</b> Puedes avanzar desde " +
    escapeHTML(name(from)) +
    " con " +
    escapeHTML(nationsText(part)) +
    (fits ? "." : ", pero no caben todas: elige cuáles.") +
    '</p><p class="mapDo">' +
    (fits
      ? '<button type="button" class="btn small primary" data-bot-map="advance">Avanzar con todas</button>'
      : "") +
    '<button type="button" class="btn small" data-modal="' +
    MODAL.MAP +
    '" data-region="' +
    from +
    '" data-form="' +
    MAP_FORM.MOVE +
    '" data-to="' +
    to +
    '">Elegir cuáles avanzan</button><button type="button" class="btn small" data-bot-map="stay">No avanzar</button></p></div>'
  );
}
