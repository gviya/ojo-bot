// What comes next in the game, on one card under what has just happened: the phase or whose action it is, what the player
// does on the table meanwhile, their dice, what they have done and the buttons that go on. Behind the phase buttons are
// the start points of the diagrams (ui/handlers.js). In a learning game the mentor's card, over it, has the main button
// and guides the player's turn: this one then says the same step in few words, or where to look.
import * as mentor from "../mentor/index.js";
import { WAITS, mentorOn } from "../mentor/index.js";
import * as engine from "../game.js";
import { PHASE, SIDE, STRATEGY, WALK_RESULT } from "../game.js";
import { advanceHTML, battlePickerHTML, battleWaits } from "./battle-panel.js";
import { escapeHTML } from "./dom.js";
import { fellowshipPhaseHTML, searchHTML } from "./fellowship.js";
import { botDoneButton } from "./mentor-parts.js";
import { phaseBtn, turnButton } from "./parts.js";
import { playsBriefHTML } from "./plays-report.js";
import {
  DICE_DEEDS,
  deedsHTML,
  playerDiceHTML,
  waitsForDie,
} from "./player-turn.js";
import { state } from "./session.js";
import { attacked } from "./trail.js";

// The data-phase values of the buttons: a phase to start, or one of these.
export const PHASE_ACTION = {
  ABANDON: "abandon",
  NEXT_TURN: "next",
  JUMP_TO: "jumpto",
  PASS: "pass",
  BATTLE_1: "battle1",
  BATTLE_2: "battle2",
  BATTLE_END: "battleEnd",
};
// What the Victory Check compares: the tracker's numbers when it is on, otherwise what the player looks at on the board.
export function victoryCheckText() {
  const rule =
    "la Sombra gana con " +
    engine.SHADOW_VP_TO_WIN +
    " Puntos de Victoria; si no, los Pueblos Libres ganan con " +
    engine.FP_VP_TO_WIN +
    ". La partida también termina en cualquier momento con " +
    engine.CORRUPTION_TO_WIN +
    " puntos de Corrupción (gana la Sombra) o cuando el Anillo se destruye en la Grieta del Destino (ganan los Pueblos Libres).";
  if (!state.settings.tracker) return "comprueba la victoria: " + rule;
  const { shadowVP, fpVP, corruption } = state.board;
  return (
    "Sombra " +
    shadowVP +
    "/" +
    engine.SHADOW_VP_TO_WIN +
    " PV, Pueblos Libres " +
    fpVP +
    "/" +
    engine.FP_VP_TO_WIN +
    " PV, Corrupción " +
    corruption +
    "/" +
    engine.CORRUPTION_TO_WIN +
    ". Recuerda: " +
    rule
  );
}
const capitalised = (text) => text[0].toUpperCase() + text.slice(1);
const military = () => state.strategy === STRATEGY.MILITARY;

// ---- The phases before the actions. A step is {title, text, inside, buttons}: the words under the title, whatever the
// player has to fill in, and the buttons, the one that goes on first.

const PREPARES =
  "Cuando acabes, el Ojo revisa su estrategia, aparta dados para la Búsqueda y tira los demás.";
// With the mentor each phase is walked by its own button, since it explains them one by one; without it one press takes
// the game to the actions (goOn in walk/phases.js).
function fellowshipText() {
  const { mordor, revealed } = state.board.fs;
  if (state.settings.tracker && mordor)
    return "En Mordor no hay nada que declarar. Puedes cambiar el Guía.";
  if (state.settings.tracker && engine.mapUsable(state))
    return (
      (revealed
        ? "Está descubierta, así que ahora no puedes declararla."
        : engine.worthDeclaring(state)
          ? "Ahora puedes declarar dónde está."
          : engine.declaredNow(state)
            ? "Ya la has declarado este turno."
            : "No se ha movido, así que no hay nada que declarar.") +
      (engine.mayEnterMordor(state)
        ? " También puedes entrar en Mordor."
        : "") +
      " Puedes cambiar el Guía."
    );
  return "Ahora puedes declarar dónde está, entrar en Mordor si la figura ha llegado a Morannon o a Minas Morgul, o cambiar el Guía.";
}
function fellowshipStep() {
  const alone = !mentorOn(state);
  const button =
    military() || state.phase === PHASE.P3
      ? phaseBtn(
          PHASE.P3,
          alone
            ? "Fases 3 y 4: el Ojo se prepara"
            : "Fase 3: el Ojo aparta dados para la Búsqueda",
          true,
        )
      : phaseBtn(
          PHASE.P2,
          alone
            ? "Fases 2, 3 y 4: el Ojo se prepara"
            : "Fase 2: el Ojo revisa su estrategia",
          true,
        );
  return {
    title: "La Comunidad",
    text: fellowshipText() + " " + PREPARES,
    inside: alone ? fellowshipPhaseHTML() : "",
    buttons: [button],
  };
}
const huntStep = () =>
  mentorOn(state)
    ? {
        title: "La Búsqueda",
        text: "El Ojo aparta algunos de sus dados en la Casilla de Búsqueda, sin tirarlos.",
        buttons: [
          phaseBtn(
            PHASE.P3,
            "Fase 3: el Ojo aparta dados para la Búsqueda",
            true,
          ),
        ],
      }
    : fellowshipStep();
const PHASE_STEP = {
  [PHASE.SETUP]: () => ({
    title: "Empieza la partida",
    text: "Un dado decide con qué estrategia empieza el Ojo: corromper al Portador del Anillo o conquistar el mapa.",
    buttons: [
      phaseBtn(
        PHASE.SETUP,
        "Inicio de la partida: elegir la estrategia del Ojo",
        true,
      ),
    ],
  }),
  [PHASE.P1]: () => ({
    title: "Empieza el turno " + state.turn,
    text: "Recupera tus Dados de Acción y roba dos cartas, una de cada mazo. El Ojo hace lo mismo.",
    buttons: [
      phaseBtn(
        PHASE.P1,
        "Fase 1: el Ojo recupera sus dados y roba cartas",
        true,
      ),
    ],
  }),
  [PHASE.P2]: fellowshipStep,
  [PHASE.P3]: huntStep,
  [PHASE.P4]: () => ({
    title: "Los dados",
    text: "El Ojo tira los dados que le quedan; los Ojos van a la Casilla de Búsqueda. Tira tú también los tuyos.",
    buttons: [phaseBtn(PHASE.P4, "Fase 4: el Ojo tira sus dados", true)],
  }),
  [PHASE.P5]: () => battleStep() ?? sideStep(),
  [PHASE.P6]: () => ({
    title: "¿Ha ganado alguien?",
    text:
      capitalised(victoryCheckText()) +
      (state.board.fs.mordor
        ? " En Mordor, si este turno no has movido ni ocultado la Comunidad, suma 1 de Corrupción."
        : ""),
    buttons: [
      phaseBtn(
        PHASE_ACTION.NEXT_TURN,
        "Fase 1: empezar el turno " + (state.turn + 1),
        true,
      ),
    ],
  }),
};

// ---- Phase 5: whose action it is

// Whether the player is the one who attacks in the battle that is open.
export const playerAttacks = () =>
  (engine.mapUsable(state) ? engine.foughtBattle(state.map) : null)
    ?.shadowAttacks === false || state.walk?.attacking === false;
const otherBattle = (summary, inside) =>
  '<details class="otherBattle" data-key="otherBattle"><summary>' +
  summary +
  "</summary>" +
  inside +
  "</details>";
// A battle left open, or one still to be fought, comes before anybody's next action, unless it has been fought on the
// table. The prepared opening says itself whether an attack ends in one (mentor/opening.js), and the «Hecho» of the attack
// that the mentor guides is on its card.
function battleStep() {
  const scripted = mentorOn(state) ? mentor.openingStep(state) : null;
  if (scripted && !scripted.battle) return null;
  if (state.battleOpen)
    return {
      title: "La batalla sigue",
      text: playerAttacks()
        ? "Tú atacas: lucha otra Ronda de Combate o deja de atacar."
        : "Juega la siguiente Ronda de Combate.",
      buttons: [
        phaseBtn(PHASE_ACTION.BATTLE_2, "Batalla (siguiente ronda)", true),
        phaseBtn(
          PHASE_ACTION.BATTLE_END,
          playerAttacks() ? "Dejo de atacar" : "La batalla ha terminado",
        ),
      ],
    };
  // noted on the map or, when the app does not know where the bot has attacked, picked here
  const noted = battleWaits(state);
  if (!noted && !attacked(state.walk)) return null;
  const { map } = state;
  const picker = battlePickerHTML(state);
  const guided =
    mentorOn(state) &&
    mentor.mentorMemory(state).task?.id === mentor.OPTION.ATTACK;
  return {
    title: noted ? "Hay una batalla" : "El Ojo ataca",
    text:
      (noted || !picker
        ? "Resuelve aquí la batalla"
        : "Elige qué batalla es y resuélvela aquí") +
      " antes de seguir: el Ojo elige su Carta de Combate y sus bajas.",
    inside: noted ? otherBattle("No es esa batalla", picker) : picker,
    buttons: [
      phaseBtn(
        PHASE_ACTION.BATTLE_1,
        noted
          ? "Batalla: " + escapeHTML(engine.battleWords(map, map.battle))
          : "Batalla",
        true,
      ),
      ...(guided
        ? []
        : [
            turnButton(
              "fought",
              engine.mapUsable(state)
                ? "Ya la he resuelto: apuntar las bajas"
                : "Ya la he resuelto en la mesa",
            ),
          ]),
    ],
  };
}
// A battle nobody has noted on the map: picked from the ones the board allows, or told by hand. Without the map the button
// is the only way into the Battle page, so it stays in sight.
const battleBtn = () => phaseBtn(PHASE_ACTION.BATTLE_1, "Batalla");
const otherBattleHTML = () =>
  engine.mapUsable(state)
    ? otherBattle(
        "Resolver una batalla que no está apuntada",
        battlePickerHTML(state) + '<p class="mapDo">' + battleBtn() + "</p>",
      )
    : "";
const battleButtons = () => (engine.mapUsable(state) ? [] : [battleBtn()]);
const victoryBtn = (label, primary) =>
  phaseBtn(PHASE.P6, "Fase 6: " + label, primary);
function noteText() {
  if (engine.mapUsable(state))
    return " y apunta aquí lo que cambie en el tablero, para que el Ojo lo tenga en cuenta.";
  return state.settings.tracker
    ? " y apunta en el Seguimiento lo que cambie."
    : ".";
}

// The player's action, with the count of dice (engine/turns.js).
function playerStep(turns) {
  const { walk } = state;
  const waits = waitsForDie(turns);
  const first = walk && engine.normalizeText(walk.entry.start) === "Fase 4";
  const alone = engine.botDice(state) === 0;
  const start = alone
    ? "Al Ojo no le quedan dados: haz seguidas las acciones que te falten. Haz"
    : first
      ? "Tira tus Dados de Acción y empieza tú. Haz"
      : "Haz";
  return {
    title: "Te toca a ti",
    text: start + " una acción en la mesa" + noteText(),
    inside:
      playerDiceHTML(turns) +
      deedsHTML(turns) +
      searchHTML() +
      playsBriefHTML() +
      otherBattleHTML(),
    // which die has been used is said before the action is over
    buttons: (alone
      ? [
          ...(waits
            ? []
            : [turnButton("done", "Ya he actuado", { primary: true })]),
          victoryBtn("no hago más acciones"),
        ]
      : [
          ...(waits
            ? []
            : [phaseBtn(PHASE.P5, "Ya he actuado: le toca al Ojo", true)]),
          ...(engine.mayPass(state, SIDE.FP)
            ? [phaseBtn(PHASE_ACTION.PASS, "Paso")]
            : []),
        ]
    ).concat(battleButtons()),
  };
}
const botStep = (dice) => ({
  title: "Le toca al Ojo",
  text: dice
    ? "El Ojo elige su acción. Si le falta saber algo del tablero, te lo pregunta."
    : "No te quedan dados: el Ojo hace seguidas las acciones que le faltan.",
  inside: otherBattleHTML(),
  buttons: [
    phaseBtn(PHASE.P5, "El Ojo actúa", true),
    // the mentor counts the player's dice and corrects them on its card
    ...(mentorOn(state)
      ? []
      : [
          turnButton(
            "mine",
            dice ? "No, me toca a mí" : "No, me queda un dado",
          ),
        ]),
    ...battleButtons(),
  ],
});
const overStep = () => ({
  title: "Se acabaron los dados",
  text: "Nadie tiene más acciones este turno.",
  inside: otherBattleHTML(),
  buttons: [victoryBtn("comprobar la victoria", true), ...battleButtons()],
});
// Without the count (the bot's dice are rolled on the table) the player says who goes next.
const uncountedStep = () => ({
  title: "Las acciones",
  text: "Tú actúas primero. Haz tu acción en la mesa y pulsa cada vez que le toque al Ojo, hasta que nadie tenga dados.",
  inside: otherBattleHTML(),
  buttons: [
    phaseBtn(PHASE.P5, "Le toca al Ojo", true),
    ...battleButtons(),
    victoryBtn("nadie tiene más dados"),
  ],
});
// With the mentor: where to look, and under what the bot has done, the button that says it is on the table.
const withMentor = (text = "Sigue al mentor, en la tarjeta de arriba.") => ({
  title: "Te toca a ti",
  text,
  inside: otherBattleHTML(),
  buttons: battleButtons(),
});
const afterBot = (title, text) => ({
  title,
  text,
  inside: otherBattleHTML(),
  buttons: [
    ...(mentor.openingStep(state)?.battle ? [] : [botDoneButton()]),
    ...battleButtons(),
  ],
});
const IN_YOUR_BOARD = "Cuando esté igual en tu tablero, seguimos.";
const GUIDED = {
  [WAITS.TASK]: () => withMentor(),
  [WAITS.DICE]: () =>
    withMentor(
      "Dile al mentor, en la tarjeta de arriba, qué ha salido en tus dados.",
    ),
  [WAITS.ACTION]: () =>
    state.walk.result === WALK_RESULT.ACTION
      ? afterBot("El Ojo ha actuado", IN_YOUR_BOARD)
      : afterBot("El Ojo no ha hecho nada", "Seguimos."),
  [WAITS.BATTLE]: () => afterBot("La batalla ha terminado", IN_YOUR_BOARD),
};
function guidedStep() {
  const memory = mentor.mentorMemory(state);
  const waits = mentor.waitsFor(state, memory);
  if (waits) return GUIDED[waits]();
  const side = mentor.sideToAct(state, memory);
  if (!side) return overStep();
  return side === SIDE.SHADOW ? botStep(mentor.diceLeft(memory)) : withMentor();
}
function sideStep() {
  if (mentorOn(state)) return guidedStep();
  const turns = engine.turnsNow(state);
  if (!turns) return uncountedStep();
  const side = engine.sideToAct(state);
  if (!side) return overStep();
  return side === SIDE.SHADOW ? botStep(turns.dice) : playerStep(turns);
}

// ---- The card

const NO_STEP = { title: "Sigue la partida", text: "", buttons: [""] };
const currentStep = () => PHASE_STEP[state.phase]?.() ?? NO_STEP;
// The button that goes on with the game, for the mentor's panel: the first of the phase's.
export const mainPhaseButtonHTML = () => currentStep().buttons[0];
// With the mentor the main button is on its card, so here they are all second choices.
const asSecond = (button) => button.replace("btn primary", "btn");
// The region the player has won is settled here, unless the mentor is guiding that attack and asks on its card.
const asksToAdvance = () =>
  state.phase === PHASE.P5 &&
  !state.battleOpen &&
  !(mentorOn(state) && mentor.mentorMemory(state).task);
export function nextStepHTML() {
  const { title, text, inside = "", buttons } = currentStep();
  return (
    '<section class="nextStep" aria-labelledby="h-next"><h3 id="h-next">' +
    title +
    "</h3><p>" +
    text +
    "</p>" +
    (asksToAdvance() ? advanceHTML(state) : "") +
    inside +
    '<div class="phasebar">' +
    (mentorOn(state) ? buttons.map(asSecond) : buttons).join("") +
    (state.phase === PHASE.SETUP
      ? ""
      : '<button type="button" class="btn small ghost" data-phase="' +
        PHASE_ACTION.JUMP_TO +
        '">Pedir otra decisión al Ojo</button>') +
    "</div></section>"
  );
}

// ---- What the player has done

const DEEDS = {
  ...DICE_DEEDS,
  done: () => engine.fpActed(state),
  mine() {
    if (!engine.turnsNow(state).dice) engine.setFpDice(state, 1);
    engine.setSide(state, SIDE.FP);
  },
  move() {
    const { map } = state;
    engine.advanceFellowship(
      state,
      engine.mapUsable(state) ? engine.huntersAt(map, map.fellowship) : null,
    );
  },
  again: () => engine.searchAgain(state),
  byCard: () => engine.movedByCard(state),
  step: () => engine.stepInMordor(state),
  hide: () => engine.hideFellowship(state),
  reveal: (region) => engine.revealFellowship(state, region || null),
  declare: (region) => engine.declareFellowship(state, region),
  mordor: () => engine.enterMordor(state),
  fought: () => engine.settledOnTable(state),
};
export const turnAct = (deed, value) => DEEDS[deed](value);
