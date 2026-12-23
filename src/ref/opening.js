// The prepared opening of the learning game: the dice, the cards and every action of the first five turns, for both
// sides, written out so that each turn teaches something new. Data only; mentor/opening.js plays it, ui/mentor-opening.js
// draws it. The bot's actions are the ones the flowcharts really give for these dice, cards and answers: test/opening.js
// plays the whole script and fails if one no longer is.
// An action is the player's (fp) and the one of the bot's that follows it (shadow); one of them is null once that side has
// no dice left. `declares` is what the player's Fellowship phase changes. An effect has `map`, the steps the app takes on
// its copy of the board (mentor/opening-board.js), and the rest is the tracker's; `picks`, the option each die chooses
// where the board leaves the bot a tie (rule 3).
// Texts follow ref/lessons.js: `page` is where the rulebook says it, `tip` is the mentor's own strategy advice.
import { LESSONS } from "./lessons.js";

// Both sides' dice: the Shadow's faces are the ones rolled (those placed in the Hunt Box first are not among them).
const FACE = {
  EYE: "Eye",
  MUSTER: "Muster",
  ARMY: "Army",
  EVENT: "Event",
  CHARACTER: "Character",
};
export const OPENING_STRATEGY_ROLL = 5; // the military strategy
export const OPENING_TURNS = 5;
// The top cards of the Shadow's two decks, in drawing order.
export const OPENING_DECKS = {
  C: ["sa025", "sa020", "sa017", "sa009", "sa016", "sa003", "sa010"],
  S: ["sa026", "sa007", "sa014", "sa040", "sa019", "sa015"],
};

// ---- The answers the board gives to the bot's questions: {answer, why}. A key is the box the question comes from (with
// the card or the part it asks about), and "@2" the second move of an Army die. A box without an entry is only to be
// carried out: what to do on the board is told after the walk (`after`). `ends` is the box where the walk must end.
const NO_THREAT = {
  answer: false,
  why: "ningún Ejército tuyo de una Nación preparada para la guerra está fuera de sus Baluartes y cerca de uno de la Sombra.",
};
const CANNOT_PASS = {
  answer: "no",
  why: "para poder pasar hay que tener menos dados sin usar que el otro, y al Ojo no le quedan menos que a ti.",
};
const COMMON = {
  "M5.threat": NO_THREAT,
  "M5.mobAdjBlock": {
    answer: true,
    why: "el Ejército de Orthanc (4 Regulares y 1 Élite) toca los Vados del Isen, y tus tropas de Rohan le cortan allí el camino al Abismo de Helm.",
  },
  "M5.anyCond": {
    answer: false,
    why: "el Abismo de Helm es de Rohan, que no está En Guerra; la Sombra no llega a 10 puntos, y la Comunidad no está en Mordor.",
  },
  "M5.pass": CANNOT_PASS,
  "M5.mobAdjTgt": {
    answer: false,
    why: "ningún Ejército fuerte de la Sombra está todavía al lado de un Baluarte tuyo, ni de una Ciudad de una Nación activa.",
  },
};
const MARCH = {
  ...COMMON,
  "CH.aggr": {
    answer: false,
    why: "ningún Ejército de la Sombra con todo su Liderazgo está todavía junto a un Baluarte tuyo.",
  },
  "CH.mobLead": {
    answer: true,
    why: "el Ejército que salió de Dol Guldur sigue siendo más fuerte que el de Lórien, lleva un Nazgûl que lo dirige y puede acercarse más.",
  },
  "AR.mobTowards": {
    answer: true,
    why: "puede dar un paso más hacia Lórien, su *objetivo* más cercano.",
  },
};
const movesWith = (why) => ({ answer: "done", why });
const TELLS_LATER = "Al terminar te digo cómo queda el tablero.";
const PLAYS_CARD = movesWith(
  "lee lo que hace la carta y pulsa «Hecho». Luego te digo dónde va cada pieza.",
);

const TURN_1 = {
  faces: [
    FACE.EYE,
    FACE.EYE,
    FACE.MUSTER,
    FACE.MUSTER,
    FACE.EVENT,
    FACE.ARMY,
    FACE.EYE,
  ],
  dice: { character: 2, muster: 1, event: 1 },
  lessons: {
    p1: [
      LESSONS.p1[0],
      {
        title: "Fase 1: robar cartas",
        do: [
          "Roba una carta de tu mazo de Personaje: será «Bastón del Mago», la que dejaste encima.",
          "Roba también una de tu mazo de Estrategia: será «Libro de Mazarbul». Guárdala bien, la usarás en el turno 5.",
          "Lee las dos con calma. Arriba a la derecha está el símbolo del dado con el que se juegan.",
        ],
        why: "Cada turno se roba una carta de cada mazo. El máximo en la mano es de seis.",
        page: "18 y 22",
        art: ["cardBackCharacter", "cardBackStrategy", "cardParts"],
      },
      LESSONS.p1[2],
    ],
    p2: [
      {
        title: "Fase 2: este turno, nada",
        do: [
          "En esta fase podrías declarar la Comunidad, es decir, mover su figura hasta tantas regiones como marque la Ficha de Avance.",
          "La ficha está en el 0 y no tienes Corrupción: no declares.",
          "Deja a Gandalf el Gris de Guía. Este turno lo vas a necesitar.",
        ],
        why: "Declarar sirve sobre todo para curarse en una Ciudad o un Baluarte tuyo, para activar esa Nación, o para entrar en Mordor.",
        page: "37 y 38",
        art: ["boardFellowship", "progressHidden", "boardGuide"],
      },
    ],
    p4: [
      {
        title: "Fase 4: los dados, ya preparados",
        do: [
          "Pulsa «Fase 4». Al Ojo le salen 3 Ojos, 2 de Alistar, 1 de Evento y 1 de Ejército.",
          "Los 3 Ojos van a la Casilla de Búsqueda.",
          "Pon tus cuatro dados azules así: 2 de Personaje, 1 de Alistar y 1 de Evento.",
        ],
        why: "En una partida normal tirarías tú. Estos cinco primeros turnos están preparados para que veas una cosa cada vez.",
        page: "19",
        art: [
          "boardHunt",
          "dieShEye",
          "dieFpCharacter",
          "dieFpMuster",
          "dieFpEvent",
        ],
      },
    ],
    p5: [
      LESSONS.p5[0],
      LESSONS.p5[1],
      {
        title: "Fase 5: yo te guío",
        do: [
          "Te voy a decir, una por una, las cuatro acciones de este turno. Haz en la mesa lo que ponga y pulsa el botón.",
          "Entre una y otra actúa el Ojo. Te hará preguntas y yo te diré la respuesta y cómo se ve en el tablero.",
          "Fíjate en el porqué: desde el turno 6 decidirás tú.",
        ],
        why: "Aprenderás antes si ves cada acción una vez, con sus piezas delante.",
      },
    ],
  },
  hints: {},
  actions: [
    {
      fp: {
        face: "character",
        beats: [
          {
            title: "Tu primera acción: avanzar la Comunidad",
            do: [
              "Coge un dado de Personaje, el de la espada.",
              "Mueve la Ficha de Avance del 0 al 1.",
              "No toques la figura de los Portadores del Anillo: sigue en Rivendel.",
            ],
            why: "La Comunidad viaja a escondidas. La ficha cuenta cuántas regiones se ha alejado de su última posición conocida.",
            page: "37",
            art: ["dieFpCharacter", "boardFellowship", "progressHidden"],
          },
          {
            title: "La Sombra te busca",
            do: [
              "Cada vez que avanzas, la Sombra tira un dado por cada dado de su Casilla de Búsqueda. Hay 3.",
              "Pon tres Dados de Combate con 5, 3 y 2. Necesitaba un 6: no te encuentra.",
              "Deja tu dado de Personaje en la Casilla de Búsqueda.",
            ],
            why: "Desde ahora, si vuelves a avanzar este turno, cada dado tuyo que haya en esa casilla suma 1 a sus tiradas.",
            page: "40 y 41",
            art: ["boardHunt", "dieCombat", "dieFpCharacter"],
          },
        ],
        effect: { fs: { progress: 1 }, fpHunt: 1 },
      },
      shadow: {
        hints: { "M5.threat": NO_THREAT },
        ends: "MU.polTrack",
        after: {
          title: "Isengard entra en guerra",
          do: ["Mueve la Ficha Política de Isengard a la casilla «En Guerra»."],
          why: "Solo una Nación En Guerra puede reclutar con dados y atacar. Además, Saruman solo puede entrar en juego cuando Isengard está En Guerra.",
          page: "34 y 35",
          art: ["boardPolitical", "nationShadow", "dieShMuster"],
        },
      },
    },
    {
      fp: {
        face: "event",
        beats: [
          {
            title: "Juega «Bastón del Mago»",
            do: [
              "Coge el dado de Evento, el de la palantír. Con él se puede jugar cualquier carta.",
              "Juega «Bastón del Mago»: pide que Gandalf el Gris esté en la Comunidad, y está.",
              "Déjala sobre la mesa, delante de ti: no se descarta todavía.",
            ],
            why: "Cuando la Sombra vaya a sacar una Loseta de Búsqueda podrás descartar esta carta para impedirlo. Es un escudo de un solo uso.",
            page: "22 y 23",
            art: ["dieFpEvent", "cardParts"],
          },
          {
            title: "Gandalf te da otra carta",
            do: [
              "Roba una carta de tu mazo de Personaje.",
              "Aparta el dado de Evento, ya usado.",
            ],
            why: "Es la habilidad de Guía de Gandalf el Gris: si juegas una carta con un dado de Evento, puedes robar otra del mazo del mismo tipo. «Bastón del Mago» es de Personaje.",
            page: "25",
            art: ["cardCharacter", "cardBackCharacter"],
          },
        ],
        effect: { map: [["onTable", "Bastón del Mago"]] },
      },
      shadow: {
        hints: {
          "M5.threat": NO_THREAT,
          "MU.wotw": {
            answer: false,
            why: "entre tus dados de este turno no hay ninguno de Voluntad del Oeste.",
          },
        },
        ends: "MU.musterMinion",
        after: {
          title: "Llega Saruman",
          do: [
            "Pon la figura de Saruman en Orthanc y su carta junto al tablero.",
            "Lee la carta: dice cuánto Liderazgo aporta y qué sabe hacer.",
          ],
          why: "Saruman es un Servidor. Desde el turno que viene, la Sombra tirará un dado más: ocho.",
          careful:
            "También te abre una puerta: ahora que ha aparecido un Servidor, Gandalf el Blanco podrá volver, si Gandalf el Gris cae o deja la Comunidad.",
          page: "19 y 25",
          art: ["figMinion", "dieShMuster"],
        },
      },
    },
    {
      fp: {
        face: "muster",
        beats: [
          {
            title: "Prepara a los Elfos",
            do: [
              "Coge el dado de Alistar, el del yelmo.",
              "Avanza la Ficha Política de los Elfos una casilla: de la primera a la segunda. Le faltarán dos para «En Guerra».",
              "Aparta el dado.",
            ],
            why: "Los Elfos son tu única Nación activa al empezar, así que son los únicos que ya podrían llegar hasta «En Guerra» a base de dados.",
            tip: "Reparte poco: más vale una Nación lista que tres a medias.",
            page: "34 y 35",
            art: ["dieFpMuster", "boardPolitical", "nationActive"],
          },
        ],
        effect: { map: [["politics", "elves"]] },
      },
      shadow: {
        hints: {
          ...COMMON,
          "M5.playMuster:sa026": {
            answer: true,
            why: "Dol Guldur y Monte Gundabad son de la Sombra, nadie los asedia y quedan Regulares de Sauron en los refuerzos.",
          },
          "EV.playA:sa026": PLAYS_CARD,
        },
        ends: "EV.playA",
        after: {
          title: "Los Orcos se multiplican",
          do: [
            "Pon 3 Regulares de Sauron en Dol Guldur: ahora hay 8 Regulares, 1 Élite y 1 Nazgûl.",
            "Pon otros 3 en Monte Gundabad: ahora hay 5 Regulares.",
          ],
          why: "Sauron todavía no está En Guerra, pero una carta puede reclutar igualmente. Con un dado no habría podido.",
          careful:
            "Dol Guldur está muy cerca de Lórien. Acuérdate de ese Ejército.",
          page: "27",
          art: ["cardShadowMuster", "shRegular", "dieShEvent"],
        },
      },
    },
    {
      fp: {
        face: "character",
        beats: [
          {
            title: "Avanza otra vez",
            do: [
              "Usa tu segundo dado de Personaje.",
              "Mueve la Ficha de Avance del 1 al 2.",
            ],
            why: "Puedes avanzar varias veces en un turno, pero cada vez con más riesgo: ya hay un dado tuyo en la Casilla de Búsqueda.",
            page: "37 y 41",
            art: ["dieFpCharacter", "progressHidden", "boardHunt"],
          },
          {
            title: "¡Te han encontrado!",
            do: [
              "Pon los Dados de Combate con 5, 4 y 2. Esta vez todos suman 1 por tu dado de la casilla: el 5 vale 6.",
              "Antes de que la Sombra saque una loseta, descarta «Bastón del Mago». No se saca ninguna.",
              "Pon tu dado en la Casilla de Búsqueda. Sigues oculto, con Avance 2 y sin Corrupción.",
            ],
            why: "Sin la carta habrías tenido que sacar una loseta de la bolsa, y casi todas hacen daño.",
            page: "23 y 41",
            art: ["dieCombat", "boardHunt", "cardParts"],
          },
        ],
        effect: {
          map: [["offTable", "Bastón del Mago"]],
          fs: { progress: 2 },
          fpHunt: 1,
        },
      },
      shadow: {
        hints: {
          ...COMMON,
          "AR.intoFs": {
            answer: false,
            why: "la figura de la Comunidad está en Rivendel, que es un Baluarte tuyo, y no hay tropas de la Sombra al lado.",
          },
          "AR.emptySet": {
            answer: false,
            why: "ninguna de tus Naciones está En Guerra.",
          },
          "AR.merge": {
            answer: true,
            why: "las 5 unidades de Barad-dûr y las 3 de Gorgoroth suman 8. El máximo en una región es 10.",
          },
          "AR.mergeGood": {
            answer: true,
            why: "juntas forman un Ejército más fuerte, y las de Barad-dûr se acercan a Minas Tirith.",
          },
          "AR.mergePri": movesWith(
            "elige mover todo el Ejército de Barad-dûr a Gorgoroth: crea el grupo más fuerte.",
          ),
          "AR.moveM": movesWith(
            "El Ojo va a pasar a Gorgoroth todo el Ejército de Barad-dûr. Pulsa «Movió un Ejército». " +
              TELLS_LATER,
          ),
          "AR.merge@2": {
            answer: true,
            why: "las 2 unidades de Nurn y las 8 de Gorgoroth suman 10, justo el máximo.",
          },
          "AR.mergeGood@2": {
            answer: true,
            why: "con ellas el Ejército de Gorgoroth llega a 10 unidades.",
          },
          "AR.mergePri@2": movesWith(
            "elige mover los 2 Regulares de Nurn a Gorgoroth.",
          ),
          "AR.moveM@2": movesWith(
            "ahora pasa a Gorgoroth el Ejército de Nurn. Pulsa el botón. " +
              TELLS_LATER,
          ),
        },
        ends: "AR.moveM",
        after: {
          title: "Un gran Ejército en Gorgoroth",
          do: [
            "Pasa a Gorgoroth todo lo que hay en Barad-dûr: 4 Regulares, 1 Élite y 1 Nazgûl.",
            "Pasa también a Gorgoroth los 2 Regulares de Nurn.",
            "Comprueba que allí quedan 9 Regulares, 1 Élite y 1 Nazgûl. Barad-dûr y Nurn se quedan sin tropas.",
          ],
          why: "Un dado de Ejército mueve hasta dos Ejércitos distintos, una región cada uno. Diez unidades es el máximo en una región.",
          page: "26 y 27",
          art: ["dieShArmy", "shRegular", "shElite", "figNazgul"],
        },
      },
    },
  ],
};

const TURN_2 = {
  faces: [
    FACE.EYE,
    FACE.EYE,
    FACE.MUSTER,
    FACE.EVENT,
    FACE.CHARACTER,
    FACE.CHARACTER,
    FACE.EYE,
  ],
  dice: { character: 1, event: 1, muster: 1, armyMuster: 1 },
  lessons: {
    p1: [
      {
        title: "Turno 2: recuperar y robar",
        do: [
          "Recoge tus cuatro dados, también los dos de la Casilla de Búsqueda.",
          "Roba una carta de cada mazo.",
          "Pulsa «Fase 1»: el Ojo recupera sus dados, que ahora son ocho, y roba sus cartas.",
        ],
        why: "El octavo dado es el de Saruman.",
        page: "18 y 19",
        art: ["dieFpCharacter", "cardBackCharacter", "cardBackStrategy"],
      },
    ],
    p2: [
      {
        title: "Fase 2: tampoco declares",
        do: [
          "La Ficha de Avance está en el 2: si declararas, la figura podría ir hasta 2 regiones más allá de Rivendel.",
          "No lo hagas: no tienes Corrupción que curar, y así la ficha sigue sumando.",
        ],
        why: "Si declaras, la ficha vuelve a 0 y todos sabrán dónde estás.",
        page: "38",
        art: ["progress"],
      },
    ],
    p3: [
      {
        title: "Fase 3: la Búsqueda",
        do: [
          "Pulsa «Fase 3»: el Ojo aparta un dado.",
          "Pon un dado rojo en la Casilla de Búsqueda.",
        ],
        why: "El turno pasado moviste la Comunidad, así que la Sombra está obligada a poner al menos uno. Y como ya has salido de Rivendel, el Ojo quiere buscarte.",
        page: "19",
        art: ["boardHunt"],
      },
    ],
    p4: [
      {
        title: "Fase 4: los dados del turno 2",
        do: [
          "Pulsa «Fase 4». Al Ojo le salen 3 Ojos, 1 de Alistar, 1 de Evento y 2 de Personaje.",
          "Con el que ya había, la Casilla de Búsqueda tiene 4 dados.",
          "Pon los tuyos así: 1 de Personaje, 1 de Evento, 1 de Alistar y 1 de Alistar/Ejército.",
        ],
        why: "Hoy te buscan con cuatro dados, pero la Sombra tiene menos para lo demás: cada Ojo es una acción que pierde.",
        page: "19",
        art: [
          "boardHunt",
          "dieShEye",
          "dieFpCharacter",
          "dieFpEvent",
          "dieFpMuster",
          "dieFpArmyMuster",
        ],
      },
    ],
  },
  hints: {},
  actions: [
    {
      fp: {
        face: "character",
        beats: [
          {
            title: "Avanza con cuidado",
            do: [
              "Usa tu dado de Personaje y mueve la Ficha de Avance del 2 al 3.",
              "Pon cuatro Dados de Combate con 5, 4, 2 y 1. La primera vez del turno solo aciertan con 6: no te encuentran.",
              "Pon tu dado en la Casilla de Búsqueda.",
            ],
            why: "Con cuatro dados en su casilla, la Sombra te encuentra más o menos la mitad de las veces. Hoy ha habido suerte.",
            tip: "Cuando haya muchos dados en esa casilla, avanza una sola vez: cada avance de más les suma 1.",
            page: "40 y 41",
            art: ["dieFpCharacter", "progressHidden", "boardHunt", "dieCombat"],
          },
        ],
        effect: { fs: { progress: 3 }, fpHunt: 1 },
      },
      shadow: {
        hints: { "M5.threat": NO_THREAT },
        ends: "MU.polTrack",
        after: {
          title: "Sauron entra en guerra",
          do: ["Mueve la Ficha Política de Sauron a «En Guerra»."],
          why: "Desde ahora, sus Ejércitos pueden atacar y entrar en el territorio de otras Naciones.",
          page: "34 y 35",
          art: ["boardPolitical", "nationShadow"],
        },
      },
    },
    {
      fp: {
        face: "event",
        beats: [
          {
            title: "Roba una carta",
            do: [
              "Usa el dado de Evento para robar una carta del mazo que quieras.",
              "Si pasas de seis cartas, descarta hasta tener seis.",
              "Aparta el dado.",
            ],
            why: "Un dado de Evento sirve para robar una carta o para jugarla. La habilidad de Gandalf solo funciona cuando la juegas.",
            tip: "Roba del mazo de Estrategia: trata de Ejércitos y de política, y la Sombra ya se está moviendo.",
            page: "21, 22 y 25",
            art: ["dieFpEvent", "cardBackCharacter", "cardBackStrategy"],
          },
        ],
        effect: {},
      },
      shadow: {
        hints: {
          ...COMMON,
          "EV.prefPlay=mtSiege": {
            answer: false,
            why: "no hay tropas de la Sombra en la región de Minas Tirith.",
          },
          "EV.drawPref": movesWith("ya ha robado la carta por él."),
        },
        ends: "EV.drawPref",
        after: {
          title: "El Ojo roba una carta",
          do: ["No hay nada que mover en el tablero."],
          why: "Ha mirado si podía jugar alguna de las que tiene y ha preferido robar otra. Un dado de Evento sirve para las dos cosas.",
          page: "21",
          art: ["dieShEvent", "cardBackShadowStrategy"],
        },
      },
    },
    {
      fp: {
        face: "muster",
        beats: [
          {
            title: "Los Elfos, casi listos",
            do: [
              "Usa el dado de Alistar.",
              "Avanza la ficha de los Elfos a la tercera casilla. Les falta una para «En Guerra».",
            ],
            why: "Desde esa casilla entrarán en guerra con un dado más, o en cuanto la Sombra los ataque.",
            page: "34 y 35",
            art: ["dieFpMuster", "boardPolitical", "nationActive"],
          },
        ],
        effect: { map: [["politics", "elves"]] },
      },
      shadow: {
        hints: {
          ...MARCH,
          "CH.mobLead": {
            answer: true,
            why: "el Ejército de Dol Guldur (8 Regulares, 1 Élite y 1 Nazgûl) vale 16 y Lórien, 13. Tiene un Nazgûl que lo dirige y puede avanzar.",
          },
          "AR.movePri": movesWith(
            "elige el Ejército de Dol Guldur: atacar desde Orthanc activaría a Rohan, y el Ojo lo evita. Lórien y el Reino del Bosque le quedan igual de cerca, así que un dado ha elegido Lórien (regla 3).",
          ),
          "AR.moveAttack": movesWith(
            "El Ojo va a mover todo el Ejército de Dol Guldur. Pulsa el botón de mover. " +
              TELLS_LATER,
          ),
        },
        picks: { objetivo: "lorien", camino: "southAnduinVale" },
        ends: "AR.moveAttack",
        after: {
          title: "Dol Guldur se pone en marcha",
          do: [
            "Mueve 8 Regulares, 1 Élite y 1 Nazgûl de Dol Guldur al Valle meridional del Anduin, la región que está justo al oeste, junto al río.",
          ],
          why: "Un dado de Personaje también mueve un Ejército, pero solo uno, y tiene que llevar un Líder o un Personaje. Los Nazgûl son los Líderes de la Sombra.",
          careful:
            "Va hacia Lórien, que está a dos pasos. Había más de un camino igual de corto: el Ojo también lo echa a suertes.",
          page: "20 y 27",
          art: ["dieShCharacter", "shRegular", "shElite", "figNazgul"],
        },
      },
    },
    {
      fp: {
        face: "armyMuster",
        beats: [
          {
            title: "Refuerza Minas Tirith",
            do: [
              "Usa el dado de Alistar/Ejército como Ejército.",
              "Mueve los 2 Regulares de Osgiliath a Minas Tirith. Ahora hay 5 Regulares, 1 Élite y 1 Líder.",
              "Podrías mover también otro Ejército distinto. Esta vez, déjalo así.",
            ],
            why: "Gondor no está En Guerra, pero sus tropas pueden moverse dentro de su propio territorio. Lo que no pueden es atacar ni cruzar las fronteras de otra Nación.",
            tip: "Dos Regulares solos en Osgiliath, al lado de Mordor, caerían enseguida. Dentro de un Baluarte, la Sombra solo acierta con 6.",
            page: "27 y 35",
            art: ["dieFpArmyMuster", "figRegular", "stronghold"],
          },
        ],
        effect: { map: [["move", "osgiliath", "minasTirith"]] },
      },
      shadow: {
        hints: {
          ...MARCH,
          "AR.movePri": movesWith(
            "elige el mismo Ejército, el que va hacia Lórien. Otra vez hay dos caminos iguales y un dado decide cuál.",
          ),
          "AR.moveAttack": movesWith(
            "El Ojo va a mover otra vez ese Ejército. Pulsa el botón de mover. " +
              TELLS_LATER,
          ),
        },
        picks: { camino: "parthCelebrant" },
        ends: "AR.moveAttack",
        after: {
          title: "La Sombra, a las puertas de Lórien",
          do: [
            "Mueve todo ese Ejército (8 Regulares, 1 Élite y 1 Nazgûl) a Parth Celebrant, la región que toca Lórien por el sur.",
          ],
          why: "Ya está al lado de Lórien. Un mismo Ejército puede moverse varias veces en un turno, siempre que sea con dados distintos.",
          page: "27",
          art: ["dieShCharacter", "adjacentYes"],
        },
      },
    },
  ],
};

const TURN_3 = {
  faces: [
    FACE.EYE,
    FACE.EYE,
    FACE.MUSTER,
    FACE.EYE,
    FACE.EVENT,
    FACE.ARMY,
    FACE.EYE,
  ],
  dice: { character: 2, muster: 1, armyMuster: 1 },
  lessons: {
    p1: [
      {
        title: "Turno 3: recuperar y robar",
        do: [
          "Recoge tus cuatro dados y roba una carta de cada mazo.",
          "Cuenta tus cartas: si tienes más de seis, descarta las que sobren, boca abajo. No descartes «Libro de Mazarbul».",
          "Pulsa «Fase 1» para el Ojo.",
        ],
        why: "Las cartas descartadas no vuelven: los mazos no se barajan de nuevo.",
        page: "18 y 22",
        art: ["cardBackCharacter", "cardBackStrategy"],
      },
    ],
    p2: [
      {
        title: "Fase 2: puedes declarar, pero no lo hagas",
        do: [
          "La Ficha de Avance está en el 3 y la figura sigue en Rivendel.",
          "No declares: no tienes Corrupción que curar.",
          "Deja a Gandalf de Guía.",
        ],
        why: "Mientras no declares ni te descubran, la Sombra no sabe por qué camino vas.",
        page: "38",
        art: ["figBearers", "progressHidden"],
      },
    ],
    p3: [
      {
        title: "Fase 3: la Búsqueda",
        do: [
          "Pulsa «Fase 3». El Ojo vuelve a apartar un dado.",
          "Pon un dado rojo en la Casilla de Búsqueda.",
        ],
        why: "Puede poner más: hasta tantos como Compañeros sigan en la Comunidad, que son siete. Pero cada dado que pone ahí es una acción menos.",
        page: "19",
        art: ["boardHunt"],
      },
    ],
    p4: [
      {
        title: "Fase 4: los dados del turno 3",
        do: [
          "Pulsa «Fase 4». Al Ojo le salen 4 Ojos, 1 de Alistar, 1 de Evento y 1 de Ejército.",
          "La Casilla de Búsqueda tiene 5 dados, que son los que más se pueden tirar.",
          "Pon los tuyos así: 2 de Personaje, 1 de Alistar y 1 de Alistar/Ejército.",
        ],
        why: "Hoy va a pasar de todo: te van a encontrar, y la Sombra tiene un dado de Ejército al lado de Lórien. A cambio de tanta Búsqueda, solo le quedan 3 acciones.",
        page: "19",
        art: [
          "boardHunt",
          "dieShArmy",
          "dieFpCharacter",
          "dieFpMuster",
          "dieFpArmyMuster",
        ],
      },
    ],
  },
  hints: {},
  actions: [
    {
      fp: {
        face: "character",
        beats: [
          {
            title: "Avanza, y te encuentran",
            do: [
              "Usa un dado de Personaje y mueve la Ficha de Avance del 3 al 4.",
              "Pon los cinco Dados de Combate con 6, 4, 3, 2 y 1. El 6 es un éxito: te han encontrado.",
              "Busca en la bolsa una loseta con un 1 que tenga debajo el icono de Descubrir, y sácala.",
            ],
            why: "Normalmente se saca al azar, sin mirar. Esta vez la eliges para ver cómo se resuelve.",
            page: "40 y 41",
            art: ["dieCombat", "tile1Reveal"],
          },
          {
            title: "Primero, el daño",
            do: [
              "El número de la loseta es el daño: 1.",
              "Pasa la Ficha de Corrupción del 0 al 1.",
              "Deja la loseta fuera de la bolsa.",
            ],
            why: "También podrías perder a un Compañero para evitarlo, pero 1 punto es poco y se puede curar.",
            page: "41 y 42",
            art: ["corruption", "tile1Reveal"],
          },
          {
            title: "Después, te descubren",
            do: [
              "Mueve la figura de los Portadores del Anillo 4 regiones, tantas como marca la ficha: Vados del Bruinen, Paso Alto, Puerta de los Trasgos y la región vecina por el este, en la orilla del río Anduin.",
              "Pon la Ficha de Avance en el 0 y gírala al lado «Descubierta».",
              "Pon tu dado en la Casilla de Búsqueda.",
            ],
            why: "El icono de Descubrir enseña dónde estáis. Tú eliges el camino, pero no puedes terminar en una Ciudad ni en un Baluarte tuyos.",
            careful:
              "Mientras la Comunidad esté descubierta no puede avanzar. Si la loseta no tuviera ese icono, solo habrías sufrido el daño.",
            page: "38",
            art: ["figBearers", "progressRevealed", "tile1"],
          },
        ],
        effect: {
          map: [["fellowship", "oldFord"]],
          fs: {
            progress: 0,
            revealed: true,
            atStart: false,
            inFPSettlement: false,
            inStrongholdOrSea: false,
          },
          corruption: 1,
          fpHunt: 1,
        },
      },
      shadow: {
        hints: { "M5.threat": NO_THREAT },
        ends: "MU.polTrack",
        after: {
          title: "Se acercan los Hombres del Sur y del Este",
          do: [
            "Avanza la Ficha Política de los Hombres del Sur y Hombres del Este una casilla: se queda justo antes de «En Guerra».",
          ],
          why: "Todas las Naciones de la Sombra están activas desde el principio, así que nada les impide llegar.",
          page: "34",
          art: ["boardPolitical", "nationShadow"],
        },
      },
    },
    {
      fp: {
        face: "character",
        beats: [
          {
            title: "Escóndete",
            do: [
              "Usa tu segundo dado de Personaje.",
              "Gira la Ficha de Avance al lado «Oculta». Se queda en el 0.",
              "Aparta el dado con los usados: no va a la Casilla de Búsqueda.",
            ],
            why: "Ocultarse no es moverse, así que nadie te busca. Pero gastas una acción entera. Y hay cartas de la Sombra que solo se pueden jugar contra una Comunidad descubierta.",
            careful:
              "Si el Guía fuera Trancos, podrías hacerlo con cualquier dado.",
            page: "5 y 39",
            art: ["dieFpCharacter", "progressRevealed", "progressHidden"],
          },
        ],
        effect: { fs: { revealed: false } },
      },
      shadow: {
        hints: {
          ...COMMON,
          "EV.prefPlay=mtSiege": {
            answer: false,
            why: "no hay tropas de la Sombra en la región de Minas Tirith.",
          },
          "EV.prefPlay=isenBesieging": {
            answer: false,
            why: "las tropas de Isengard no asedian ningún Baluarte.",
          },
          "EV.prefPlay:sa014": {
            answer: true,
            why: "hay Regulares de Sauron en el tablero y quedan al menos 2 Élites de Sauron en los refuerzos.",
          },
          "EV.playA:sa014": PLAYS_CARD,
        },
        ends: "EV.playA",
        after: {
          title: "Trolls en Gorgoroth",
          do: [
            "Cambia 2 de los Regulares de Gorgoroth por 2 Élites de Sauron. Ahora hay 7 Regulares, 3 Élites y 1 Nazgûl.",
          ],
          why: "La carta deja elegir dónde. El Ojo usa su lista de prioridades: de los Ejércitos que pueden avanzar, el de Gorgoroth es el que más vale. Una Élite tira un dado, igual que un Regular, pero aguanta 2 impactos en vez de 1.",
          page: "28 y 30",
          art: ["cardShadowMuster", "shRegular", "shElite"],
        },
      },
    },
    {
      fp: {
        face: "armyMuster",
        beats: [
          {
            title: "Gondor se prepara",
            do: [
              "Usa el dado de Alistar/Ejército como Alistar.",
              "Avanza la Ficha Política de Gondor de la segunda casilla a la tercera, justo antes de «En Guerra».",
              "Déjala por el lado gris: sigue pasiva.",
            ],
            why: "Una Nación pasiva puede avanzar, pero no entrar en «En Guerra». Para eso tiene que activarse: cuando la ataquen, o cuando llegue a una de sus Ciudades o Baluartes un Compañero que pueda activarla.",
            tip: "Gondor tiene enfrente el gran Ejército de Gorgoroth. Conviene tenerla lista.",
            page: "34 y 35",
            art: ["dieFpArmyMuster", "boardPolitical", "nationPassive"],
          },
        ],
        effect: { map: [["politics", "gondor"]] },
      },
      shadow: {
        hints: {
          ...COMMON,
          "M5.mobAdjTgt": {
            answer: true,
            why: "el Ejército de Parth Celebrant toca Lórien y vale 16; Lórien, 13.",
          },
          "AR.mobTowards": {
            answer: true,
            why: "ya está al lado: su siguiente paso es atacar Lórien.",
          },
          "AR.movePri": movesWith("elige el Ejército de Parth Celebrant."),
          "AR.moveAttack": {
            answer: "attacked",
            why: "El Ojo ataca Lórien. Pulsa «Atacó» y te enseño a defenderte.",
          },
        },
        ends: "AR.moveAttack",
        after: {
          title: "¡Atacan Lórien!",
          do: [
            "Antes de tirar dados puedes encerrarte en el Baluarte. Hazlo: pasa tus tropas (1 Regular, 2 Élites y 1 Líder) a la casilla de Lórien, a la izquierda del tablero.",
            "Mueve el Ejército de la Sombra de Parth Celebrant a la región de Lórien. Empieza un asedio.",
            "Avanza la Ficha Política de los Elfos una casilla: ya están «En Guerra».",
          ],
          why: "Cuando atacan a tus tropas, su Nación se activa y avanza una casilla. Y fuera, en campo abierto, la Sombra acertaría con 5 y 6; contra un Baluarte asediado, solo con 6.",
          careful:
            "Dentro de un Baluarte caben 5 unidades. No hay batalla: se acaba en cuanto te encierras. No hace falta que pulses «Batalla».",
          page: "31, 32 y 35",
          art: ["boardStrongholds", "siegeYes", "nationActive"],
        },
        effect: {
          map: [["siege", "parthCelebrant", "lorien"]],
          nations: { elves: "war" },
        },
      },
    },
    {
      fp: {
        face: "muster",
        beats: [
          {
            title: "Recluta en Rivendel",
            do: [
              "Usa el dado de Alistar.",
              "Pon 1 Élite élfica de tus refuerzos en Rivendel. Ahora hay 3 Élites y 1 Líder.",
            ],
            why: "Los Elfos están En Guerra, así que ya pueden reclutar con dados. En Lórien no puedes: con un dado no se recluta en un Baluarte asediado. Al Ojo no le quedan dados, así que con esta acción termina el turno.",
            page: "26",
            art: ["dieFpMuster", "figElite", "recruitNo"],
          },
        ],
        effect: { map: [["recruit", "rivendell", "elves", "elite"]] },
      },
      shadow: null,
    },
  ],
};

// From turn 4 the Shadow plays the corruption strategy: the same board seen from its page.
const COMMON_CORRUPTION = {
  "C5.threat": {
    answer: false,
    why: "tus tropas están dentro de tus Baluartes y Ciudades. Ninguna amenaza un Baluarte de la Sombra, y en todos los tuyos queda alguien.",
  },
  "C5.fsNaz": {
    answer: true,
    why: "la figura de la Comunidad está en una región cualquiera, y allí no hay ningún Nazgûl. Pero el Ojo no tiene ahora un dado de Personaje para mandarlo.",
  },
  "C5.wkNotMob": {
    answer: false,
    why: "el Rey Brujo está con el Ejército que asedia Lórien, que es más fuerte que el que hay dentro.",
  },
  "C5.mobAdjTgt": {
    answer: true,
    why: "el Ejército que asedia Lórien es más fuerte que el que hay dentro.",
  },
  "C5.mordorWin": {
    answer: false,
    why: "la Comunidad no está en Mordor, Lórien ya está bajo asedio, y sus 2 puntos no bastan para ganar.",
  },
  "C5.pass": CANNOT_PASS,
  "C5.mobAdjNoSiege": {
    answer: false,
    why: "el único Ejército fuerte de la Sombra que toca una plaza tuya es el de Lórien, y esa ya está bajo asedio.",
  },
};
const CREBAIN_PLAYABLE = {
  answer: true,
  why: "no pide nada: se deja sobre la mesa.",
};
const NO_SIEGE_OF_MINAS_TIRITH = {
  answer: false,
  why: "no hay tropas de la Sombra en la región de Minas Tirith.",
};
const NO_ISENGARD_SIEGE = {
  answer: false,
  why: "las tropas de Isengard no asedian ningún Baluarte.",
};
const NO_CARD_FOR_NOW = {
  "EV.prefPlay=mtSiege": NO_SIEGE_OF_MINAS_TIRITH,
  "EV.prefPlay=isenBesieging": NO_ISENGARD_SIEGE,
  "EV.anyPlay=isenBesieging": NO_ISENGARD_SIEGE,
  "EV.anyPlay=mtSiege": NO_SIEGE_OF_MINAS_TIRITH,
};

const TURN_4 = {
  faces: [
    FACE.MUSTER,
    FACE.EVENT,
    FACE.MUSTER,
    FACE.EVENT,
    FACE.EVENT,
    FACE.MUSTER,
    FACE.EVENT,
  ],
  dice: { character: 2, west: 1, muster: 1 },
  lessons: {
    p1: [
      {
        title: "Turno 4: recuperar y robar",
        do: [
          "Recoge tus cuatro dados y roba una carta de cada mazo.",
          "Si tienes más de seis cartas, descarta las que sobren. Guarda «Libro de Mazarbul».",
          "Pulsa «Fase 1»: el Ojo roba, descarta lo que le sobra y cambia de plan.",
        ],
        why: "Tienes 1 de Corrupción y la Sombra, 0 Puntos de Victoria. Cuando la Corrupción va por delante, el Ojo deja la estrategia Militar y va a por el Portador del Anillo.",
        page: "18 y 22",
        art: ["cardBackCharacter", "cardBackStrategy", "corruption"],
      },
    ],
    p2: [
      {
        title: "Fase 2: todavía no declares",
        do: [
          "La Ficha de Avance está en el 0: si declararas, la figura se quedaría donde está.",
          "Deja a Gandalf de Guía y pulsa «Fase 2».",
        ],
        why: "Para curar Corrupción tienes que declarar en una Ciudad o en un Baluarte tuyo. El Reino del Bosque está a 3 regiones. Hoy vas a ponerlo a tu alcance.",
        page: "38",
        art: ["figBearers", "progressHidden", "corruption"],
      },
    ],
    p3: [
      {
        title: "Fase 3: la Búsqueda",
        do: [
          "Pulsa «Fase 3». El Ojo aparta un dado.",
          "Pon un dado rojo en la Casilla de Búsqueda.",
        ],
        why: "Está obligado a poner al menos uno, porque el turno pasado moviste la Comunidad.",
        page: "19",
        art: ["boardHunt"],
      },
    ],
    p4: [
      {
        title: "Fase 4: los dados del turno 4",
        do: [
          "Pulsa «Fase 4». Al Ojo no le sale ningún Ojo: 3 de Alistar y 4 de Evento.",
          "En la Casilla de Búsqueda se queda un solo dado.",
          "Pon los tuyos así: 2 de Personaje, 1 de Voluntad del Oeste y 1 de Alistar.",
        ],
        why: "Es el día de correr: con un solo dado es difícil que te encuentren. La otra cara es que la Sombra tiene siete acciones, y tú, cuatro.",
        tip: "Mira siempre la Casilla de Búsqueda antes de decidir: con pocos dados, avanza; con muchos, haz otras cosas.",
        page: "19",
        art: [
          "boardHunt",
          "dieShMuster",
          "dieShEvent",
          "dieFpCharacter",
          "dieFpWest",
          "dieFpMuster",
        ],
      },
    ],
  },
  hints: {
    "C14.winOr7": {
      answer: false,
      why: "la Sombra tiene 8 dados, y con los 2 puntos de Lórien no ganaría la partida.",
    },
    "C14.route": {
      answer: false,
      why: "desde la orilla del Anduin, el camino más corto hacia Mordor no pasa por ningún Baluarte de la Sombra en las dos regiones siguientes, y tampoco has dejado ninguno atrás.",
    },
  },
  actions: [
    {
      fp: {
        face: "character",
        beats: [
          {
            title: "Hoy, a correr",
            do: [
              "Usa un dado de Personaje y mueve la Ficha de Avance del 0 al 1.",
              "Pon un Dado de Combate con un 3. Necesitaba un 6: no te encuentra.",
              "Pon tu dado en la Casilla de Búsqueda.",
            ],
            why: "Con un solo dado, la primera vez la Sombra solo acierta una de cada seis.",
            page: "40 y 41",
            art: ["dieFpCharacter", "progressHidden", "boardHunt"],
          },
        ],
        effect: { fs: { progress: 1 }, fpHunt: 1 },
      },
      shadow: {
        hints: COMMON_CORRUPTION,
        ends: "MU.musterMinion",
        after: {
          title: "Llega el Rey Brujo",
          do: [
            "Pon la figura del Rey Brujo con el Ejército que asedia Lórien, y su carta junto al tablero.",
            "Gira al lado azul todas tus Fichas Políticas: ya están activas todas tus Naciones.",
          ],
          why: "Puede entrar cuando Sauron y una de tus Naciones están En Guerra, en una región con un Ejército que tenga tropas de Sauron. Da 2 de Liderazgo, y desde el turno que viene la Sombra tendrá un dado más.",
          careful:
            "Su llegada también te ayuda: despierta a todas tus Naciones a la vez.",
          page: "3, 19, 25 y 34",
          art: ["figMinion", "boardPolitical", "nationActive"],
        },
        effect: {
          nations: {
            gondor: "active",
            rohan: "active",
            north: "active",
            dwarves: "active",
          },
        },
      },
    },
    {
      fp: {
        face: "character",
        beats: [
          {
            title: "Otra vez",
            do: [
              "Usa tu segundo dado de Personaje y mueve la ficha del 1 al 2.",
              "Pon un Dado de Combate con un 4. Suma 1 por tu dado de la casilla y se queda en 5: no te encuentra.",
              "Pon tu dado en la Casilla de Búsqueda.",
            ],
            why: "Una de cada tres veces te habría encontrado. Sigue siendo un riesgo razonable.",
            page: "41",
            art: ["dieFpCharacter", "progressHidden", "dieCombat"],
          },
        ],
        effect: { fs: { progress: 2 }, fpHunt: 1 },
      },
      shadow: {
        hints: COMMON_CORRUPTION,
        ends: "MU.polTrack",
        after: {
          title: "Los Hombres del Sur y del Este, En Guerra",
          do: [
            "Mueve la Ficha Política de los Hombres del Sur y Hombres del Este a «En Guerra».",
          ],
          why: "Ya están En Guerra las tres Naciones de la Sombra. Desde el sur, sus Ejércitos pueden entrar en Gondor.",
          page: "34 y 35",
          art: ["boardPolitical", "nationShadow"],
        },
      },
    },
    {
      fp: {
        face: "west",
        beats: [
          {
            title: "La Voluntad del Oeste",
            do: [
              "Coge el dado de Voluntad del Oeste. Vale por cualquier otro: úsalo como si fuera de Personaje.",
              "Mueve la Ficha de Avance del 2 al 3.",
              "Pon un Dado de Combate con un 2. Con los dos dados tuyos de la casilla vale 4, y necesitaba 6: no te encuentra.",
              "Pon tu dado en la Casilla de Búsqueda.",
            ],
            why: "La mitad de las veces te habría encontrado. Aquí compensa, porque con este paso el Reino del Bosque queda a tu alcance.",
            careful:
              "Este dado es también el único que trae a Gandalf el Blanco y a Aragorn, Heredero de Isildur. Cuando te haga falta para eso, guárdalo.",
            page: "19, 21 y 41",
            art: ["dieFpWest", "progressHidden", "boardHunt"],
          },
        ],
        effect: { fs: { progress: 3 }, fpHunt: 1 },
      },
      shadow: {
        hints: {
          ...COMMON_CORRUPTION,
          ...NO_CARD_FOR_NOW,
          "C5.playChar:sa025": {
            answer: true,
            why: "pide que la Comunidad no esté en una región con un Asentamiento tuyo, y a la orilla del Anduin no hay ninguno.",
          },
          "C5.playChar:sa009": CREBAIN_PLAYABLE,
          "EV.playA:sa025": PLAYS_CARD,
        },
        ends: "EV.playA",
        after: {
          title: "Una Patrulla Orca",
          do: [
            "La carta saca una Loseta de Búsqueda sin tirar dados. Busca en la bolsa una loseta con un 1 y sin iconos debajo.",
            "El daño es 1: pasa la Ficha de Corrupción del 1 al 2.",
            "Deja la loseta fuera de la bolsa. No te descubren.",
          ],
          why: "La Sombra también te hace daño con sus cartas, aunque no te muevas. Esta solo se puede jugar si no estás en una región con un Asentamiento tuyo.",
          careful:
            "En una partida normal la loseta se saca al azar. Si sale un Ojo, esta carta no hace nada.",
          page: "22, 41 y 42",
          art: ["cardShadowCharacter", "tile1", "corruption"],
        },
        effect: { corruption: 1 },
      },
    },
    {
      fp: {
        face: "muster",
        beats: [
          {
            title: "Gondor, En Guerra",
            do: [
              "Usa el dado de Alistar.",
              "Avanza la Ficha Política de Gondor a «En Guerra».",
            ],
            why: "La dejaste justo antes en el turno 3, pero pasiva. El Rey Brujo la ha activado al entrar, y ya puede dar el último paso. Desde ahora Gondor recluta con dados y puede atacar.",
            page: "34 y 35",
            art: ["dieFpMuster", "boardPolitical", "nationActive"],
          },
        ],
        effect: {
          map: [["politics", "gondor"]],
          nations: { gondor: "war" },
        },
      },
      shadow: {
        hints: {
          ...COMMON_CORRUPTION,
          ...NO_CARD_FOR_NOW,
          "C5.playChar:sa009": CREBAIN_PLAYABLE,
          "EV.playA:sa009": PLAYS_CARD,
        },
        ends: "EV.playA",
        after: {
          title: "Bandadas de Crebain",
          do: [
            "Deja la carta sobre la mesa, del lado de la Sombra.",
            "Ya no te quedan dados: el Ojo hará sus acciones seguidas, una detrás de otra.",
          ],
          why: "Antes de una Tirada de Búsqueda, la Sombra puede descartarla para sumar 1 a todos los dados.",
          tip: "Puedes librarte de ella: se descarta si declaras la Comunidad en una Ciudad o en un Baluarte tuyo. Es justo lo que vas a hacer.",
          page: "19 y 22",
          art: ["cardShadowCharacter", "dieShEvent"],
        },
      },
    },
    {
      fp: null,
      shadow: {
        hints: {
          ...COMMON_CORRUPTION,
          ...NO_CARD_FOR_NOW,
          "EV.anyPlay:sa019": {
            answer: true,
            why: "no pide nada, y quedan Regulares y Élites de Sauron en los refuerzos.",
          },
          "EV.playB:sa019": PLAYS_CARD,
        },
        ends: "EV.playB",
        after: {
          title: "Monstruos Despertados",
          do: [
            "Pon 1 Regular de Sauron en Angmar, otro en las Landas de Etten y otro en las Colinas del Viento.",
            "Pon 1 Élite de Sauron en el Bosque de los Trolls, la región que toca Rivendel por el oeste.",
          ],
          why: "Las cartas pueden reclutar donde un dado no puede: aquí, en regiones sin ningún Asentamiento.",
          page: "26 y 27",
          art: ["cardShadowMuster", "shRegular", "shElite"],
        },
      },
    },
    {
      fp: null,
      shadow: {
        hints: {
          ...COMMON_CORRUPTION,
          ...NO_CARD_FOR_NOW,
          "EV.drawPref": movesWith("ya ha robado la carta por él."),
        },
        ends: "EV.drawPref",
        after: {
          title: "El Ojo roba una carta",
          do: ["No hay nada que mover en el tablero."],
          why: "Le quedaban menos de 4 cartas. Con la estrategia de Corrupción roba del mazo de Personaje, que es el que persigue a la Comunidad.",
          page: "21",
          art: ["dieShEvent", "cardBackShadowCharacter"],
        },
      },
    },
    {
      fp: null,
      shadow: {
        hints: {
          ...COMMON_CORRUPTION,
          "C5.playChar:sa016": {
            answer: true,
            why: "la Comunidad no está en una región con un Asentamiento tuyo. Aun así, al Ojo ya no le queda un dado con el que jugar cartas.",
          },
          "MU.shThreat": {
            answer: false,
            why: "ningún Baluarte de la Sombra tiene cerca un Ejército tuyo que haya salido de los suyos.",
          },
          "MU.canMuster": {
            answer: true,
            why: "sus Naciones están En Guerra y les quedan tropas en los refuerzos y Asentamientos donde ponerlas.",
          },
          "MU.exposedC": {
            answer: false,
            why: "en todos tus Baluartes y Ciudades hay tropas.",
          },
          "MU.fsAdj": {
            answer: false,
            why: "la figura de la Comunidad no toca ningún Asentamiento de la Sombra: entre ella y Moria hay una frontera negra.",
          },
          "MU.armyRegion": {
            answer: true,
            why: "por ejemplo en Orthanc, un Baluarte de Isengard con tropas dentro.",
          },
          "MU.armyPri": movesWith(
            "elige Orthanc: su Ejército puede avanzar hacia Rohan y Saruman está con él.",
          ),
          "MU.pEliteReg3": movesWith(
            "lo normal sería poner allí una Élite. Pero Orthanc es de Isengard y Saruman está en juego: el Ojo usa su habilidad, La Voz de Saruman (regla 33).",
          ),
        },
        ends: "MU.musterEnd",
        after: {
          title: "La Voz de Saruman",
          do: [
            "Pon 1 Regular de Isengard en Orthanc. Ahora hay 5 Regulares, 1 Élite y Saruman.",
            "Pon otro en las Tierras Brunas del Norte y otro en las Tierras Brunas del Sur. Ahora hay 2 en cada una.",
          ],
          why: "Un dado de Alistar coloca una sola Élite, o dos figuras entre Regulares y Nazgûl. La habilidad de Saruman da más: 1 Regular en cada Asentamiento de Isengard. Por eso los Servidores no solo traen un dado.",
          careful:
            "Compruébalo en la carta de Saruman: si dice otra cosa, haz lo que ponga. Orthanc está a dos pasos del Abismo de Helm.",
          page: "25 y 26",
          art: ["dieShMuster", "shRegular", "figMinion"],
        },
      },
    },
  ],
};

// The same once the Fellowship has stopped in a Stronghold of the player's.
const COMMON_AT_REST = {
  ...COMMON_CORRUPTION,
  "C5.fsNaz": {
    answer: false,
    why: "la Comunidad está en el Reino del Bosque, y los Nazgûl no pueden entrar en la región de un Baluarte tuyo que no esté asediado.",
  },
};

const TURN_5 = {
  faces: [
    FACE.EYE,
    FACE.EVENT,
    FACE.EYE,
    FACE.EYE,
    FACE.CHARACTER,
    FACE.EYE,
    FACE.EVENT,
    FACE.EYE,
  ],
  dice: { character: 1, event: 2, muster: 1 },
  declares: {
    map: [["fellowship", "woodlandRealm"]],
    fs: { progress: 0, inFPSettlement: true, inStrongholdOrSea: true },
    corruption: -1,
    discards: "sa009",
  },
  lessons: {
    p1: [
      {
        title: "Turno 5: recuperar y robar",
        do: [
          "Recoge tus cuatro dados y roba una carta de cada mazo.",
          "Si pasas de seis cartas, descarta las que sobren. Este turno vas a jugar «Libro de Mazarbul».",
          "Pulsa «Fase 1» para el Ojo. Ahora tiene nueve dados: el noveno es el del Rey Brujo.",
        ],
        why: "Cada Servidor le da un dado más. A ti te lo dan Gandalf el Blanco y Aragorn, Heredero de Isildur.",
        page: "18 y 19",
        art: ["cardBackCharacter", "cardBackStrategy"],
      },
    ],
    p2: [
      {
        title: "Fase 2: declara la Comunidad",
        do: [
          "La Ficha de Avance está en el 3: puedes mover la figura hasta 3 regiones.",
          "Llévala por Rhosgobel y el Viejo Camino del Bosque hasta el Reino del Bosque.",
          "Pon la Ficha de Avance en el 0. Déjala por el lado «Oculta».",
        ],
        why: "Declarar es decir tú dónde estás. No cuesta ningún dado, pero solo se puede hacer en esta fase.",
        page: "38",
        art: ["figBearers", "progressHidden"],
      },
      {
        title: "Y te curas",
        do: [
          "Baja la Ficha de Corrupción del 2 al 1.",
          "Quita de la mesa «Bandadas de Crebain»: la Sombra tiene que descartarla.",
          "Deja a Gandalf de Guía y pulsa «Fase 2». Yo apunto los cambios en el Seguimiento.",
        ],
        why: "Si declaras la Comunidad en una Ciudad o en un Baluarte tuyo que no haya conquistado la Sombra, curas 1 de Corrupción y activas esa Nación.",
        tip: "Planea la ruta para pasar por alguna plaza tuya: es la forma más barata de curarte.",
        page: "38",
        art: ["corruption", "stronghold"],
      },
    ],
    p3: [
      {
        title: "Fase 3: la Búsqueda",
        do: [
          "Pulsa «Fase 3». El Ojo aparta un dado.",
          "Pon un dado rojo en la Casilla de Búsqueda.",
        ],
        why: "Como el turno pasado avanzaste, tiene que poner al menos uno.",
        page: "19",
        art: ["boardHunt"],
      },
    ],
    p4: [
      {
        title: "Fase 4: los dados del turno 5",
        do: [
          "Pulsa «Fase 4». Al Ojo le salen 5 Ojos, 2 de Evento y 1 de Personaje.",
          "La Casilla de Búsqueda tiene 6 dados, aunque nunca se tiran más de 5.",
          "Pon los tuyos así: 1 de Personaje, 2 de Evento y 1 de Alistar.",
        ],
        why: "Hoy no es día de avanzar: lo más fácil es que te encontraran. En el Reino del Bosque estás a salvo de muchas cartas, así que usa los dados para preparar la guerra.",
        page: "19 y 40",
        art: [
          "boardHunt",
          "dieShEye",
          "dieFpCharacter",
          "dieFpEvent",
          "dieFpMuster",
        ],
      },
    ],
  },
  hints: {
    "C14.winOr7": {
      answer: false,
      why: "la Sombra tiene 9 dados, y con los 2 puntos de Lórien no ganaría la partida.",
    },
    "C14.route": {
      answer: false,
      why: "desde el Reino del Bosque, el camino más corto hacia Mordor no pasa por ningún Baluarte de la Sombra en las dos regiones siguientes, y tampoco has dejado ninguno atrás.",
    },
  },
  actions: [
    {
      fp: {
        face: "character",
        beats: [
          {
            title: "Meriadoc deja la Comunidad",
            do: [
              "Usa el dado de Personaje para separar a un Compañero: Meriadoc.",
              "Saca su ficha de la Casilla de Comunidad y su carta del montón del Guía.",
              "Pon su figura en Valle, la región vecina del Reino del Bosque por el este.",
            ],
            why: "Un Compañero separado se mueve tantas regiones como marque la Ficha de Avance, que es 0, más su Nivel, que es 1.",
            page: "24 y 39",
            art: ["dieFpCharacter", "figCompanion", "boardFellowship"],
          },
          {
            title: "Para qué sirve separarse",
            do: [
              "Valle es una Ciudad del Norte, y Meriadoc puede activar a cualquiera de tus Naciones si acaba en una Ciudad o en un Baluarte suyos.",
              "El Norte ya está activo, por el Rey Brujo: esta vez no hay nada que girar.",
              "En la Comunidad quedan seis Compañeros.",
            ],
            why: "Los Compañeros despiertan Naciones y dirigen Ejércitos. Pero en la Comunidad también ayudan: cada uno puede recibir un golpe en lugar del Portador.",
            tip: "Antes de separar a alguien, piensa adónde lo mandas y para qué.",
            careful:
              "Un Compañero que deja la Comunidad no puede volver a ella.",
            page: "25, 34 y 39",
            art: ["figCompanion", "nationActive"],
          },
        ],
        effect: { map: [["figure", "merry", "dale"]], leaves: ["merry"] },
      },
      shadow: {
        hints: {
          ...COMMON_AT_REST,
          ...NO_CARD_FOR_NOW,
          "EV.anyPlay:sa015": {
            answer: true,
            why: "los Hombres del Sur y del Este están En Guerra, les quedan al menos 5 Regulares en los refuerzos y en el Lejano Harad caben.",
          },
          "EV.playB:sa015": PLAYS_CARD,
        },
        ends: "EV.playB",
        after: {
          title: "Horda del Este",
          do: [
            "Pon 5 Regulares de los Hombres del Sur y Hombres del Este en el Lejano Harad. Ahora hay 8 Regulares y 1 Élite.",
          ],
          why: "La carta deja elegir una región de su Nación que toque el borde este del mapa. El Ojo prefiere una en la que ya tenga un Ejército que puede avanzar.",
          page: "27",
          art: ["cardShadowMuster", "shRegular"],
        },
      },
    },
    {
      fp: {
        face: "event",
        beats: [
          {
            title: "Juega «Libro de Mazarbul»",
            do: [
              "Usa un dado de Evento. Como la carta es de Alistar, también habría valido uno de Alistar.",
              "La carta mueve a los Compañeros que están en el mapa: lleva a Meriadoc de Valle a Erebor, que es vecina.",
              "Como ya hay un Compañero en Erebor, mueve la Ficha Política de los Enanos directamente a «En Guerra».",
              "Descarta la carta.",
            ],
            why: "Los Enanos seguían en la primera casilla: con dados habrías gastado tres acciones.",
            tip: "Lee tus cartas al empezar cada turno y busca las que encajen con lo que vas a hacer.",
            page: "20, 22, 23 y 34",
            art: ["dieFpEvent", "figCompanion", "boardPolitical"],
          },
          {
            title: "Y Gandalf te da otra",
            do: [
              "Roba una carta del mismo mazo del que salió «Libro de Mazarbul»: mira su dorso.",
            ],
            why: "Gandalf el Gris sigue siendo el Guía, y has jugado la carta con un dado de Evento.",
            page: "25",
            art: ["cardCharacter", "cardBackStrategy"],
          },
        ],
        effect: {
          map: [
            ["figure", "merry", "erebor"],
            ["politics", "dwarves", 3],
          ],
          nations: { dwarves: "war" },
        },
      },
      shadow: {
        hints: {
          ...COMMON_AT_REST,
          ...NO_CARD_FOR_NOW,
        },
        ends: "EV.endA",
        after: {
          title: "El Ojo roba una carta",
          do: ["No hay nada que mover en el tablero."],
          why: "No podía jugar ninguna de las que tiene. Varias piden que la Comunidad esté descubierta o lejos de tus Asentamientos.",
          tip: "Es otro motivo para hacer un alto en una plaza tuya.",
          page: "21 y 22",
          art: ["dieShEvent", "cardBackShadowCharacter"],
        },
      },
    },
    {
      fp: {
        face: "muster",
        beats: [
          {
            title: "Dos refuerzos en dos sitios",
            do: [
              "Usa el dado de Alistar para reclutar 2 Regulares.",
              "Pon 1 Regular de Gondor en Minas Tirith. Ahora hay 6 Regulares, 1 Élite y 1 Líder.",
              "Pon 1 Regular enano en Erebor. Ahora hay 2 Regulares, 2 Élites y 1 Líder.",
            ],
            why: "Dos figuras de un mismo dado van a dos Asentamientos distintos, y pueden ser de Naciones distintas si las dos están En Guerra.",
            page: "26",
            art: ["dieFpMuster", "figRegular", "recruitYes"],
          },
        ],
        effect: {
          map: [
            ["recruit", "minasTirith", "gondor", "regular"],
            ["recruit", "erebor", "dwarves", "regular"],
          ],
        },
      },
      shadow: {
        hints: {
          ...COMMON_AT_REST,
          "CH.aggr": {
            answer: true,
            why: "el Rey Brujo está con el Ejército que asedia Lórien, y ese Ejército es más fuerte que el de dentro.",
          },
          "CH.attack": {
            answer: "attacked",
            why: "El Ojo asalta el Baluarte. Pulsa «Atacó».",
          },
        },
        battle: {
          nazLead: 3,
          witchKing: true,
          shadowElite: true,
          seElite: false,
          isengardStronghold: false,
          defInFs: false,
          nearMoria: false,
        },
        ends: "CH.attack",
        after: {
          title: "Tu primera batalla, de verdad",
          do: [
            "El Rey Brujo ordena el asalto a Lórien. Esta batalla la decides tú y la deciden los dados. Yo sigo a tu lado.",
            "Mira tus Cartas de Combate, en la mitad de abajo de tus cartas, y elige una o ninguna.",
            "Pulsa «Batalla» y comprueba los datos, que ya he rellenado: 3 de Liderazgo, 1 del Nazgûl y 2 del Rey Brujo, y una Élite de la Sombra.",
          ],
          why: "El Ojo tira 5 dados y solo acierta con 6, porque estás dentro de un Baluarte. Tú tiras 3, uno por unidad, y aciertas con 5 o 6. Él puede repetir hasta 3 fallos y tú, 1: es el Liderazgo de cada uno.",
          careful:
            "Un asalto a un Baluarte dura una ronda, salvo que el atacante cambie una Élite suya por un Regular para seguir otra.",
          page: "29, 30 y 32",
          art: ["siegeYes", "dieCombat", "figLeader"],
        },
      },
    },
    {
      fp: {
        face: "armyMuster",
        ring: "event",
        beats: [
          {
            title: "Usa un Anillo Élfico",
            do: [
              "Te queda un dado de Evento, y para atacar necesitas uno de Ejército.",
              "Coge una ficha de Anillo Élfico, gírala al lado del Ojo y dásela a la Sombra.",
              "Cambia tu dado de Evento por uno de Alistar/Ejército.",
            ],
            why: "Un Anillo cambia el resultado de uno de tus dados. Solo puedes usar uno por turno, y no puede dar Voluntad del Oeste.",
            careful:
              "Ahora la Sombra podrá usarlo una vez. En una partida normal, guárdalo para un apuro: hoy lo gastas para ver cómo se hace.",
            page: "19",
            art: ["ringFp", "ringShadow", "dieFpEvent", "dieFpArmyMuster"],
          },
          {
            title: "Tu primer ataque",
            do: [
              "Ataca desde Rivendel a la Élite de Sauron que apareció en el Bosque de los Trolls.",
              "Ataca con todo: 3 Élites y 1 Líder. Podrías dejar una parte sin luchar, de retaguardia, pero hoy quieres todos los dados.",
              "Elige una Carta de Combate, si quieres.",
              "Pulsa el botón y después «Batalla»: ya he rellenado los datos.",
            ],
            why: "Es un ataque con ventaja: tú tiras 3 dados y puedes repetir 1 fallo; ella tira 1. En campo abierto los dos acertáis con 5 o 6. Necesitas 2 impactos, porque una Élite aguanta 2.",
            tip: "Si ganas, no avances: Rivendel se quedaría vacío.",
            page: "27, 28, 29 y 31",
            art: ["adjacentYes", "figElite", "figLeader", "dieCombat"],
          },
        ],
        effect: { map: [["battle", "rivendell", "trollshaws"]] },
        attack: {
          nazLead: 0,
          witchKing: false,
          shadowElite: true,
          seElite: false,
          isengardStronghold: false,
          defInFs: false,
          nearMoria: false,
        },
      },
      shadow: null,
    },
  ],
};

export const OPENING = {
  1: TURN_1,
  2: TURN_2,
  3: TURN_3,
  4: TURN_4,
  5: TURN_5,
};
// The extra step of the setup, before the first phase button.
export const OPENING_SETUP = {
  title: "Los cinco primeros turnos, preparados",
  do: [
    "Busca en tu mazo de Personaje la carta «Bastón del Mago» (número 8 de 24) y déjala encima, boca abajo.",
    "Busca en tu mazo de Estrategia «Libro de Mazarbul», que lleva el símbolo de Alistar, y déjala también encima.",
    "Las cartas del Ojo ya las he ordenado yo. No hace falta que toques sus mazos.",
    "En estos cinco turnos los dados también están elegidos: te diré qué poner en la mesa.",
  ],
  why: "Así verás, una a una, las cosas que pasan en cualquier partida. El Ojo juega con sus reglas de siempre: lo único preparado son los dados y las cartas.",
  careful:
    "Si un momento prefieres jugar a tu manera, pulsa «Quiero hacer otra cosa». Seguirás con una partida normal, conmigo de consejero.",
  art: ["cardBackCharacter", "cardBackStrategy", "cardParts"],
};
// What the mentor says when the script is over, or the player leaves it.
export const OPENING_ENDS = {
  finished: {
    title: "Ahora juegas tú",
    do: [
      "Desde este turno, los dados y las cartas son los que salgan.",
      "Antes de cada acción te diré qué haría yo, cómo se hace y por qué. Debajo tienes siempre las demás opciones.",
      "Todavía no has visto cómo entrar en Mordor, ni cómo vuelve Gandalf el Blanco. Te lo explicaré cuando llegue el momento.",
    ],
    why: "Ya has hecho lo que más se repite: avanzar, esconderte, declarar y curarte, preparar una Nación, reclutar, mover tropas, jugar cartas, separar a un Compañero, usar un Anillo, defender un Baluarte y atacar.",
    tip: "Antes de seguir, mira el mapa: Dol Guldur se ha quedado sin tropas. Un Baluarte de la Sombra vale 2 de los 4 puntos que necesitas para ganar por las armas.",
    page: "33 y 43",
  },
  left: {
    title: "Sales del guion",
    do: [
      "A partir de ahora la partida es tuya. Los dados que ya están sobre la mesa valen; desde el turno que viene, tíralos y roba las cartas con normalidad.",
      "Comprueba que tu tablero, el «Mapa» y el Seguimiento dicen lo mismo.",
      "Si ha sido sin querer, pulsa «Deshacer» y volverás a la partida preparada.",
    ],
    why: "Lo que has hecho ya no coincide con lo preparado, así que no puedo decirte de antemano qué va a pasar. Seguiré aconsejándote en cada acción.",
  },
};
