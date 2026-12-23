// What the mentor would do with the player's next die. It looks at the tracker and the player's dice, not at the hand, so
// each option says when it applies; what the map shows is told apart (mentor/map.js). adviceFor returns the options the dice allow, best first:
// {id, title, faces: [face], how: [steps], why, tip?, careful?, page?, art?}; only `tip` is not the rulebook's (see
// ref/lessons.js). `faces` starts with the die that is cheapest to give up.
import {
  FP_NATIONS,
  FP_STANCE,
  FP_VP_TO_WIN,
  MINIONS,
  MINION_STATUS,
  declaredNow,
  huntDice,
  botDice,
  whoActs,
} from "../engine/index.js";
import {
  gandalfMayReturn,
  gandalfOnMap,
  guideCandidates,
  guideIsGandalf,
  guideIsStrider,
  onTheMap,
  striderOnMap,
} from "./company.js";
import { huntChance } from "./hunt.js";
import { mapUsable } from "../walk/index.js";
import { FP_FACE } from "../engine/fp-dice.js";
import { diceLeft } from "./state.js";
import { OPTION } from "./task.js";

const { CHARACTER, MUSTER, ARMY_MUSTER, EVENT, WEST } = FP_FACE;
const CORRUPTION_HIGH = 8;
// How many times a turn it is worth moving the Fellowship, by the Shadow's dice in the Hunt Box: the mentor's own rule
// of thumb, not the rulebook's.
function movesWorthMaking(state) {
  const { corruption, fs } = state.board;
  if (fs.mordor) return corruption >= CORRUPTION_HIGH ? 1 : 2;
  const dice = huntDice(state);
  const byDice = [Infinity, 3, 2][dice] ?? 1;
  return corruption >= CORRUPTION_HIGH ? Math.min(byDice, 1) : byDice;
}
const percent = (chance) => Math.round(chance * 100) + " %";
const nationsIn = (state, stance) =>
  FP_NATIONS.filter((nation) => state.board.nations[nation] === stance).length;

// With Strider as the Guide any die hides the Fellowship, so the one that moves it is the last to give up.
function hideOption(memory) {
  const strider = guideIsStrider(memory);
  return {
    score: 100,
    id: OPTION.HIDE,
    title: "Ocultar la Comunidad",
    faces: strider
      ? [MUSTER, EVENT, ARMY_MUSTER, CHARACTER, WEST]
      : [CHARACTER, WEST],
    how: [
      strider
        ? "Trancos es el Guía: puedes usar cualquier dado."
        : "Usa un dado de Personaje. Los demás solo sirven si el Guía es Trancos.",
      "Gira la Ficha de Avance al lado «Oculta».",
      "Aparta el dado con los usados: ocultarse no es moverse, así que no va a la Casilla de Búsqueda.",
    ],
    why: "Descubierta no puedes avanzar, y ciertas cartas de la Sombra te hacen más daño.",
    tip:
      strider && memory.dice[CHARACTER]
        ? "Gasta un dado que no sea de Personaje: así guardas ese para avanzar después."
        : null,
    page: "5, 38 y 39",
    art: ["progressRevealed", "progressHidden"],
  };
}
function mordorMove(state, memory) {
  const eye = state.dice.hunt + memory.fpHunt;
  return {
    score: memory.fellowshipActed ? 60 : 98,
    id: OPTION.MOVE,
    title: "Avanzar por Mordor",
    faces: [CHARACTER, WEST],
    how: [
      "Saca una Loseta de Búsqueda. Aquí no hay tirada.",
      "Resuelve el daño y, si la loseta no tiene el icono de Parada, avanza una casilla.",
    ],
    why: memory.fellowshipActed
      ? "Cada paso te acerca a la Grieta del Destino: al quinto, ganas."
      : "Si en todo el turno no intentas avanzar ni ocultarte, sumas 1 de Corrupción.",
    tip: memory.fellowshipActed
      ? "Ya te has movido este turno. Repite solo si tu Corrupción aguanta otro golpe."
      : null,
    careful:
      "Un Ojo te haría ahora " +
      eye +
      " de daño: es lo que suman los dados de la Casilla de Búsqueda.",
    page: "43",
    art: ["boardMordor", "tileEye"],
  };
}
function moveOption(state, memory) {
  if (state.board.fs.mordor) return mordorMove(state, memory);
  const dice = huntDice(state);
  const worth = memory.fpHunt < movesWorthMaking(state);
  const chance = huntChance(state, memory);
  return {
    score: worth ? 85 : 30,
    id: OPTION.MOVE,
    title: "Avanzar la Comunidad",
    faces: [CHARACTER, WEST],
    how: [
      "Mueve la Ficha de Avance una casilla. La figura del mapa no se mueve.",
      "Resolvemos juntos la Búsqueda.",
      "Pon el dado usado en la Casilla de Búsqueda.",
    ],
    why: dice
      ? "Cada paso te acerca a Mordor. La Sombra tiene " +
        dice +
        (dice === 1 ? " dado" : " dados") +
        " para buscarte: te encontraría " +
        percent(chance) +
        " de las veces, sin contar repeticiones."
      : "No hay ningún dado en la Casilla de Búsqueda: este paso no te lo puede estropear nadie.",
    tip: worth
      ? null
      : "Este turno ya es arriesgado moverse otra vez. Hazlo solo si vas con prisa.",
    careful:
      "Si avanzas más de una vez en el mismo turno te encuentran con más facilidad: cada dado tuyo que se queda en la Casilla de Búsqueda suma +1 a sus tiradas.",
    page: "37, 40 y 41",
    art: ["boardFellowship", "boardHunt"],
  };
}
function gandalfOption(memory) {
  return {
    score: 92,
    id: OPTION.GANDALF,
    title: "Traer a Gandalf el Blanco",
    faces: [WEST],
    how: [
      gandalfOnMap(memory)
        ? "Gandalf el Gris está en el mapa: pon debajo de su figura el indicador de Gandalf el Blanco. Se queda donde está."
        : "Pon su figura, con el indicador de Gandalf el Blanco debajo, en Fangorn o en un Baluarte Élfico que controles, aunque esté asediado.",
      "Deja a la vista la carta de Gandalf el Blanco y léela.",
    ],
    why: "Te da un Dado de Acción más desde el turno que viene. Puede entrar porque Gandalf el Gris ya no está en la Comunidad y ha aparecido algún Servidor de la Sombra.",
    page: "19 y 25",
    art: ["dieFpWest", "figCompanion"],
  };
}
function aragornOption() {
  return {
    score: 34,
    id: OPTION.ARAGORN,
    title: "Coronar a Aragorn, Heredero de Isildur",
    faces: [WEST],
    how: [
      "Lee en la carta de Aragorn, Heredero de Isildur, qué hace falta para ponerlo en juego, y comprueba que se cumple.",
      "Pon debajo de la figura de Trancos el indicador de Aragorn, Heredero de Isildur, y deja su carta a la vista.",
    ],
    why: "Te da un Dado de Acción más desde el turno que viene.",
    careful: "La condición está en la carta, no en el manual.",
    page: "19 y 25",
    art: ["dieFpWest", "figCompanion"],
  };
}
function politicsOption(state) {
  const atWar = nationsIn(state, FP_STANCE.WAR);
  return {
    score: atWar ? 52 : 68,
    id: OPTION.POLITICS,
    title: "Preparar a una Nación para la guerra",
    faces: [MUSTER, ARMY_MUSTER, WEST],
    how: [
      "Elige una Nación y avanza su Ficha Política una casilla hacia «En Guerra».",
      !mapUsable(state) &&
        "Si llega a «En Guerra», cámbialo en el Seguimiento.",
    ].filter(Boolean),
    why: atWar
      ? "Solo las Naciones En Guerra pueden reclutar con dados y atacar."
      : "Ninguna de tus Naciones está En Guerra, así que no puedes reclutar con dados ni atacar.",
    tip: "Da prioridad a la que la Sombra vaya a atacar antes: mira qué Ejército suyo está más cerca de un Baluarte tuyo.",
    careful:
      "Una Nación pasiva no puede entrar en «En Guerra». Se activa si un Ejército enemigo entra en su territorio o ataca a sus tropas, si declaras la Comunidad en una Ciudad o un Baluarte suyo, o si un Compañero que pueda activarla acaba allí su movimiento.",
    page: "34 y 35",
    art: ["boardPolitical", "nationPassive", "nationActive"],
  };
}
function recruitOption(state) {
  return {
    score: 64,
    id: OPTION.RECRUIT,
    title: "Reclutar tropas",
    faces: [MUSTER, ARMY_MUSTER, WEST],
    how: [
      "Elige una Nación que esté En Guerra. Si colocas dos figuras pueden ser de Naciones distintas, las dos En Guerra.",
      "Coloca una de estas cosas: una Élite en un Asentamiento suyo; o dos Regulares, dos Líderes, o un Regular y un Líder, en dos Asentamientos distintos.",
    ],
    why:
      "En un Baluarte asediado caben 5 unidades, y quien lo ataca solo acierta con 6." +
      (state.board.shadowVP >= 5
        ? " La Sombra ya lleva " +
          state.board.shadowVP +
          " puntos, y cada Baluarte que pierdas le da 2."
        : ""),
    tip: "Refuerza el Baluarte que la Sombra tenga más cerca.",
    careful:
      "Con un dado no puedes reclutar en un Asentamiento conquistado ni en un Baluarte asediado.",
    page: "26",
    art: ["dieFpMuster", "figRegular", "figElite", "figLeader"],
  };
}
function armyOption(state) {
  return {
    score: 44,
    id: OPTION.ARMY,
    title: "Mover Ejércitos",
    faces: [ARMY_MUSTER, CHARACTER, WEST],
    how: [
      "Elige uno o dos Ejércitos distintos. Con un dado de Personaje es solo uno, y debe tener un Líder o un Personaje.",
      "Lleva cada uno a una región vecina sin tropas enemigas. Puedes dejar atrás parte de sus figuras, pero no a tus Líderes solos.",
      "Cuenta las unidades del destino: como mucho puede haber 10.",
      "Si entras en una Ciudad o un Baluarte de la Sombra que esté vacío, es tuyo: pon un Indicador de Control y sube tus Puntos de Victoria" +
        (mapUsable(state) ? "." : ", también en el Seguimiento."),
    ],
    why: "Sirve para reunir tropas sueltas, reforzar el Baluarte que la Sombra tiene más cerca u ocupar una plaza que ha dejado vacía.",
    tip: "Tres grupos pequeños caen uno detrás de otro; uno grande aguanta.",
    careful:
      "Las tropas de una Nación que no está En Guerra no pueden entrar en el territorio de otra Nación. Sí pueden salir del suyo a regiones sin dueño.",
    page: "27, 33 y 35",
    art: ["dieFpArmyMuster", "figRegular", "adjacentYes"],
  };
}
function attackOption(state) {
  const { fpVP } = state.board;
  return {
    score: fpVP >= 2 ? 72 : 42,
    id: OPTION.ATTACK,
    title: "Atacar",
    faces: [ARMY_MUSTER, CHARACTER, WEST],
    how: [
      "Elige un Ejército tuyo de una Nación En Guerra y una región vecina con tropas de la Sombra. Con un dado de Personaje, el Ejército debe tener un Líder o un Personaje.",
      "Decide cuántas tropas atacan. Las que se quedan son la retaguardia: ni luchan ni sufren bajas, pero tampoco avanzan. Debe quedar al menos una unidad en cada parte.",
      mapUsable(state)
        ? "Pulsa «Atacar en el mapa» y di desde dónde y a quién: te guío en cada ronda."
        : "Pulsa «Batalla» y te guío en cada ronda.",
      "Si ganas, puedes avanzar a la región con las tropas que han atacado.",
    ],
    why:
      fpVP >= 2
        ? "Llevas " +
          fpVP +
          " Puntos de Victoria de los " +
          FP_VP_TO_WIN +
          " que necesitas al final del turno."
        : "Puedes destruir un Ejército pequeño antes de que crezca, socorrer un Baluarte asediado atacando a quien lo asedia, o conquistar una plaza de la Sombra.",
    tip: "No ataques por atacar: tus bajas no vuelven y las de la Sombra sí. Cuenta antes los dados y los impactos de los dos bandos.",
    careful:
      "Las tropas de una Nación que no está En Guerra no pueden atacar: se quedan en la retaguardia.",
    page: "27, 28 y 35",
    art: ["dieFpArmyMuster", "figRegular", "figLeader"],
  };
}
function separateOption(state) {
  const { fs } = state.board;
  const passive = nationsIn(state, FP_STANCE.PASSIVE);
  return {
    score: passive && fs.companions >= 5 ? 56 : 28,
    id: OPTION.SEPARATE,
    title: "Separar Compañeros de la Comunidad",
    faces: [CHARACTER, WEST],
    how: [
      "Elige a uno o a varios, y márcalos aquí abajo.",
      "Muévelos juntos desde la figura de los Portadores del Anillo, hasta tantas regiones como marque la Ficha de Avance (" +
        fs.progress +
        ") más el Nivel más alto del grupo.",
      "Saca sus cartas del montón del Guía y sus fichas de la Casilla de Comunidad.",
      "Si acaban en una Ciudad o un Baluarte de una Nación que su carta permita activar, actívala.",
    ],
    why: passive
      ? "Tienes " +
        passive +
        (passive === 1 ? " Nación pasiva" : " Naciones pasivas") +
        ". El símbolo de abajo a la derecha de cada carta dice qué Nación puede activar. Gandalf, Aragorn, Meriadoc y Peregrin pueden activar cualquiera."
      : "Un Compañero que acompaña a un Ejército aporta su Liderazgo en las batallas.",
    tip: "Cada Compañero que se va es uno menos para reducir el daño de la Búsqueda, pero también baja el máximo de dados que la Sombra puede apartar.",
    careful:
      "Quien se separa no puede volver. No cruzan fronteras negras, se detienen al entrar en un Baluarte de la Sombra y no pueden entrar ni salir de un Baluarte tuyo asediado.",
    page: "24, 34 y 39",
    art: ["companionToken", "figCompanion", "cardCharacter"],
  };
}
function drawOption() {
  return {
    score: 50,
    id: OPTION.DRAW,
    title: "Robar una carta",
    faces: [EVENT, WEST],
    how: [
      "Roba una carta del mazo que quieras.",
      "Si pasas de seis cartas, descarta hasta tener seis.",
    ],
    why: "El mazo de Personaje suele tratar de la Comunidad y los Compañeros; el de Estrategia, de Ejércitos y política.",
    page: "21 y 22",
    art: ["dieFpEvent", "cardBackCharacter", "cardBackStrategy"],
  };
}
function cardOption(memory) {
  return {
    score: 58,
    id: OPTION.CARD,
    title: "Jugar una carta de tu mano",
    faces: [EVENT, MUSTER, ARMY_MUSTER, CHARACTER, WEST],
    how: [
      "Elige una carta cuyo símbolo de arriba a la derecha coincida con el dado. Con uno de Evento puedes jugar cualquiera.",
      "Comprueba que se cumple lo que pide y haz lo que dice, hasta donde se pueda.",
      "Si pone «Juégala sobre la mesa», déjala delante de ti; si no, descártala.",
    ],
    why: "Una carta puede hacer cosas que los dados no permiten: por ejemplo, reclutar con una Nación que no está En Guerra.",
    tip: "Busca las que recluten, las que protejan a la Comunidad y las que curen Corrupción.",
    careful: guideIsGandalf(memory)
      ? "El Guía es Gandalf el Gris: si juegas la carta con un dado de Evento, puedes robar después una carta del mismo mazo."
      : null,
    page: "22, 25 y 27",
    art: ["cardParts", "dieFpEvent"],
  };
}
function moveCompanionsOption() {
  return {
    score: 26,
    id: OPTION.COMPANIONS,
    title: "Mover Compañeros por el mapa",
    faces: [CHARACTER, WEST],
    how: [
      "Mueve todos los Compañeros que quieras de los que ya están en el mapa. Cada grupo avanza hasta tantas regiones como el Nivel más alto del grupo.",
      "Si alguno acaba en una Ciudad o un Baluarte de una Nación que su carta permita activar, actívala.",
    ],
    why: "Un solo dado los mueve a todos, y las tropas enemigas no los detienen.",
    careful:
      "No cruzan fronteras negras, se detienen al entrar en un Baluarte de la Sombra y no pueden entrar ni salir de un Baluarte tuyo asediado.",
    page: "20 y 24",
    art: ["figCompanion"],
  };
}
function passOption(state, memory) {
  return {
    score: 20,
    id: OPTION.PASS,
    title: "Pasar",
    faces: [],
    how: ["No gastas ningún dado. Le toca al Ojo."],
    why:
      "Puedes hacerlo porque te quedan menos dados sin usar (" +
      diceLeft(memory) +
      ") que al Ojo (" +
      botDice(state) +
      ").",
    tip: "Sirve para esperar a ver qué hace él, si tu plan depende de su siguiente paso.",
    page: "19",
  };
}
function skipOption() {
  return {
    score: 5,
    id: OPTION.SKIP,
    title: "Descartar un dado sin usarlo",
    faces: [MUSTER, EVENT, ARMY_MUSTER, CHARACTER, WEST],
    how: ["Aparta el dado. No hace nada."],
    why: "Las reglas permiten saltarse una acción así, aunque casi nunca compensa.",
    page: "21",
  };
}
// Gandalf the White's card asks for a minion that is, or has been, in play: an eliminated one counts.
export const anyMinionSeen = (state) =>
  MINIONS.some(
    (minion) => state.board.chars[minion] !== MINION_STATUS.AVAILABLE,
  );
function possibleOptions(state, memory) {
  const { fs, chars } = state.board;
  const mayReturn = !chars.gandalfWhite && gandalfMayReturn(memory);
  const options = [];
  if (fs.revealed) options.push(hideOption(memory));
  else options.push(moveOption(state, memory));
  if (mayReturn && anyMinionSeen(state)) options.push(gandalfOption(memory));
  if (!chars.aragorn && striderOnMap(memory)) options.push(aragornOption());
  if (nationsIn(state, FP_STANCE.WAR) < FP_NATIONS.length)
    options.push(politicsOption(state));
  if (nationsIn(state, FP_STANCE.WAR))
    options.push(recruitOption(state), attackOption(state));
  if (!fs.mordor && fs.companions) options.push(separateOption(state));
  if (onTheMap(memory).length) options.push(moveCompanionsOption());
  options.push(
    armyOption(state),
    drawOption(),
    cardOption(memory),
    skipOption(),
  );
  // passing is only for the player with fewer unused dice
  if (diceLeft(memory) < botDice(state))
    options.push(passOption(state, memory));
  return options;
}
// A Will of the West is worth more than any other die: the options that only it could pay for now lose some interest,
// except those that need it or cannot wait.
const WEST_SAVED = 15;
const URGENT = 90;
export function adviceFor(state, memory) {
  const has = (face) => memory.dice[face] > 0;
  return possibleOptions(state, memory)
    .map((option) => ({ ...option, faces: option.faces.filter(has) }))
    .filter((option) => option.id === OPTION.PASS || option.faces.length)
    .map((option) =>
      option.faces[0] === WEST && option.score < URGENT
        ? { ...option, score: option.score - WEST_SAVED }
        : option,
    )
    .sort((a, b) => b.score - a.score);
}
// When the Fellowship has to hide or move and no die can do it, an Elven Ring can turn one into Character: the face to
// give up, or null.
export function ringAdvice(state, memory) {
  const { fs } = state.board;
  if (!memory.rings || memory.ringUsed) return null;
  if (memory.dice[CHARACTER] || memory.dice[WEST]) return null;
  const urgent = fs.mordor ? !memory.fellowshipActed : fs.revealed;
  if (!urgent || (fs.revealed && guideIsStrider(memory))) return null;
  return (
    [EVENT, MUSTER, ARMY_MUSTER].find((face) => memory.dice[face] > 0) ?? null
  );
}
// Whose action it is, by the dice the player has told the mentor.
export const sideToAct = (state, memory) =>
  whoActs(diceLeft(memory), botDice(state), memory.side);
// Phase 2: what the rules let the player do with the Fellowship now, from the tracker.
export function fellowshipAdvice(state, memory) {
  const { fs, corruption } = state.board;
  if (fs.mordor)
    return "Estás en Mordor: en esta fase no tienes nada que declarar.";
  if (declaredNow(state)) return "Ya has declarado la Comunidad este turno.";
  if (fs.revealed)
    return "La Comunidad está descubierta, así que no puedes declararla. Si la figura está en Morannon o en Minas Morgul, puedes entrar en Mordor aunque estés descubierto.";
  const reach =
    fs.progress === 0
      ? "La Ficha de Avance está en 0: si declaras, la figura se queda donde está."
      : "Si declaras, puedes mover la figura hasta " +
        fs.progress +
        (fs.progress === 1 ? " región." : " regiones.");
  return (
    reach +
    (corruption
      ? " Tienes " +
        corruption +
        " de Corrupción: en una Ciudad o un Baluarte tuyo te curas 1."
      : " No tienes Corrupción que curar: declara solo para activar una Nación o para llegar a Morannon o a Minas Morgul.")
  );
}
// Who could be the Guide at the end of Phase 2, or now that the last one has left: {candidates, why, tip}. Only the
// abilities the rulebook quotes are told; the others are on the Character's card.
const GUIDE_ABILITY = {
  gandalf:
    "Con Gandalf el Gris, cuando juegues una carta con un dado de Evento podrás robar otra del mismo mazo.",
  strider:
    "Con Trancos, podrás ocultar la Comunidad con cualquier dado si te descubren.",
};
export function guideAdvice(state, memory) {
  const candidates = guideCandidates(memory);
  const told = candidates.map(({ id }) => GUIDE_ABILITY[id]).filter(Boolean);
  const both = told.length === Object.keys(GUIDE_ABILITY).length;
  const { revealed } = state.board.fs;
  return {
    candidates,
    why: told.length
      ? told.join(" ")
      : "Lee en su carta la habilidad que empieza por «Guía»: es la única que puede usar mientras lo sea.",
    tip: both
      ? revealed
        ? "Te han descubierto: pon a Trancos y ocúltate con el dado que menos falta te haga."
        : "Con cartas en la mano que quieras jugar, Gandalf el Gris. Si temes que te descubran, Trancos."
      : null,
  };
}
