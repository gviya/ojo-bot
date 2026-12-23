// The Components window (modals/components.js): every piece of the game with its drawing (art/), what it is for and when
// it is used, and what the rulebook says of each Character. `page` is the page of the Spanish rulebook (second edition).
// A Character's own card always rules: `card` says what only it tells.
export const COMPONENTS = [
  {
    title: "Tus Dados de Acción (azules)",
    page: "19 a 21",
    items: [
      {
        art: "dieFpCharacter",
        text: "La espada. Avanza u oculta la Comunidad, separa o mueve Compañeros, mueve o ataca con un Ejército que tenga un Líder o un Personaje, o juega una carta de Personaje. Está en dos caras del dado.",
      },
      {
        art: "dieFpMuster",
        text: "El yelmo. Avanza una Nación en el Marcador Político, recluta con una Nación En Guerra o juega una carta de Alistar.",
      },
      {
        art: "dieFpArmyMuster",
        text: "El yelmo con el estandarte. Elige: vale como Alistar o como Ejército (mover dos Ejércitos, atacar con uno o jugar una carta de Ejército).",
      },
      {
        art: "dieFpEvent",
        text: "La palantír. Roba una carta de uno de tus mazos o juega cualquiera de tu mano.",
      },
      {
        art: "dieFpWest",
        text: "La Voluntad del Oeste. Vale por cualquier otro resultado. Es el único que trae a Gandalf el Blanco y a Aragorn, Heredero de Isildur.",
      },
    ],
  },
  {
    title: "Los dados de la Sombra (rojos) y los de combate",
    page: "19 a 21, 29 y 41",
    items: [
      {
        art: "dieShEye",
        text: "El Ojo. No da ninguna acción: va siempre a la Casilla de Búsqueda, para buscar a la Comunidad.",
      },
      {
        art: "dieShCharacter",
        text: "Mueve a los Nazgûl y a los Servidores, mueve o ataca con un Ejército que lleve un Líder o un Personaje, o juega una carta de Personaje.",
      },
      {
        art: "dieShArmy",
        text: "Mueve dos Ejércitos, ataca con uno o juega una carta de Ejército.",
      },
      {
        art: "dieShMuster",
        text: "Avanza una Nación de la Sombra, recluta, trae a un Servidor o juega una carta de Alistar.",
      },
      {
        art: "dieShArmyMuster",
        text: "Vale como Alistar o como Ejército, a elegir.",
      },
      {
        art: "dieShEvent",
        text: "Roba una carta o juega cualquiera de la mano.",
      },
      {
        art: "dieCombat",
        text: "Dado de Combate, el normal de seis caras. Se tira en las batallas y también cuando la Sombra busca a la Comunidad.",
      },
    ],
  },
  {
    title: "La Comunidad y la Corrupción",
    page: "36 a 39",
    items: [
      {
        art: "figBearers",
        text: "Los Portadores del Anillo. Marcan en el mapa la última posición conocida. Solo se mueven cuando declaras la Comunidad o cuando la descubren.",
      },
      {
        art: "progressHidden",
        text: "La Ficha de Avance, por su lado «Oculta». Cuenta cuántas regiones te has alejado de la figura.",
      },
      {
        art: "progressRevealed",
        text: "La misma ficha, «Descubierta». Así no puedes avanzar: antes tienes que ocultarte con un dado de Personaje.",
      },
      {
        art: "corruption",
        text: "La Ficha de Corrupción. Con 12, la Sombra gana en el acto.",
      },
      {
        art: "companionToken",
        text: "Las fichas de Compañero. Se mezclan para elegir uno al azar, cuando la Búsqueda se lleva a un Compañero que no eliges tú.",
      },
      {
        art: "boardFellowship",
        text: "El Marcador de Comunidad, arriba a la derecha del tablero. Lleva la Ficha de Avance y la de Corrupción.",
      },
      {
        art: "boardGuide",
        text: "La Casilla de Guía. Aquí está la carta del Compañero que guía a la Comunidad, uno de los de Nivel más alto.",
      },
      {
        art: "boardMordor",
        text: "El Marcador de Mordor. La Comunidad entra por Morannon o por Minas Morgul y llega a la Grieta del Destino en cinco pasos.",
      },
    ],
  },
  {
    title: "La Búsqueda",
    page: "19, 40 a 43",
    items: [
      {
        art: "boardHunt",
        text: "La Casilla de Búsqueda. Cada dado rojo que hay en ella tira por la Sombra cuando avanzas (cinco como máximo). Cada dado tuyo suma 1 a esas tiradas.",
      },
      {
        art: "tile1",
        text: "Una loseta normal. El número es el daño: Corrupción, o Compañeros que se pierden para evitarla.",
      },
      {
        art: "tile1Reveal",
        text: "La misma, con el icono de Descubrir: después del daño, la Comunidad queda descubierta.",
      },
      {
        art: "tileEye",
        text: "Un Ojo. El daño es el número de éxitos de la tirada. Mira si lleva también el icono de Descubrir.",
      },
      {
        art: "tileBlue",
        text: "Loseta especial de la Comunidad. Te ayuda. Entra en la bolsa cuando una carta tuya la ha puesto en juego y la Comunidad está en Mordor.",
      },
      {
        art: "tileRed",
        text: "Loseta especial de la Sombra. Te perjudica. Entra en la bolsa igual que las azules, con una carta de la Sombra.",
      },
    ],
  },
  {
    title: "Las figuras de los Ejércitos",
    page: "9, 24, 26 y 30",
    items: [
      {
        art: "figRegular",
        text: "Unidad Regular tuya. Tira un dado y aguanta 1 impacto.",
      },
      {
        art: "figElite",
        text: "Unidad de Élite tuya. Tira un dado y aguanta 2 impactos: con el primero se cambia por un Regular.",
      },
      {
        art: "figLeader",
        text: "Líder tuyo. No tira dados propios, pero deja repetir uno que haya fallado.",
      },
      {
        art: "figCompanion",
        text: "Un Compañero que ha dejado la Comunidad. Puede ir con un Ejército, darle Liderazgo y activar Naciones.",
      },
      {
        art: "shRegular",
        text: "Unidad Regular de la Sombra: 1 impacto.",
      },
      {
        art: "shElite",
        text: "Unidad de Élite de la Sombra: 2 impactos.",
      },
      {
        art: "figNazgul",
        text: "Un Nazgûl. Es el Líder de la Sombra y vuela a cualquier región, salvo a un Baluarte tuyo que no esté asediado.",
      },
      {
        art: "figMinion",
        text: "Un Servidor: Saruman, el Rey Brujo o Boca de Sauron. Cada uno le da a la Sombra un dado más desde el turno siguiente.",
      },
    ],
  },
  {
    title: "El mapa",
    page: "10 a 13",
    items: [
      {
        art: "town",
        text: "Villa. Es un Asentamiento, pero no da Puntos de Victoria.",
      },
      {
        art: "city",
        text: "Ciudad. Vale 1 Punto de Victoria. En la primera ronda, quien la ataca solo acierta con 6.",
      },
      {
        art: "stronghold",
        text: "Baluarte. Vale 2 Puntos de Victoria. Quien lo defiende puede encerrarse, y entonces hay que asediarlo.",
      },
      {
        art: "fortification",
        text: "Fortificación: Osgiliath y Vados del Isen. Protege como una Ciudad, pero no es un Asentamiento.",
      },
      { art: "borderFree", text: "Frontera normal: se puede cruzar." },
      {
        art: "borderBlack",
        text: "Frontera negra y gruesa: alta montaña, que no se puede cruzar nunca.",
      },
      {
        art: "borderNation",
        text: "Frontera de una Nación. Los Ejércitos de una Nación que no está En Guerra no pueden entrar en el territorio de otra.",
      },
      {
        art: "boardStrongholds",
        text: "Las casillas de Baluarte, a los lados del tablero. Aquí se pone al Ejército asediado.",
      },
    ],
  },
  {
    title: "Política y victoria",
    page: "32, 34, 35 y 44",
    items: [
      {
        art: "boardPolitical",
        text: "El Marcador Político. La casilla de abajo es «En Guerra».",
      },
      {
        art: "nationPassive",
        text: "Ficha de una Nación pasiva, por el lado gris: puede avanzar, pero no llegar a «En Guerra».",
      },
      {
        art: "nationActive",
        text: "Ficha de una Nación activa, por el lado azul. Se activa cuando un Ejército enemigo entra en una región suya, cuando atacan a sus tropas, cuando declaras la Comunidad en una de sus Ciudades o Baluartes, o cuando termina allí su movimiento un Compañero que pueda activarla.",
      },
      {
        art: "nationShadow",
        text: "Ficha de una Nación de la Sombra. Todas están activas desde el principio.",
      },
      {
        art: "controlShadow",
        text: "Indicador de Control de la Sombra: la plaza tuya que lo lleva ha sido capturada.",
      },
      {
        art: "controlFp",
        text: "Indicador de Control de los Pueblos Libres, sobre una plaza de la Sombra que has capturado.",
      },
      {
        art: "boardVp",
        text: "El marcador de Puntos de Victoria. La Sombra gana con 10 al final del turno; tú, con 4.",
      },
    ],
  },
  {
    title: "Cartas y Anillos",
    page: "21 a 23 y 25",
    items: [
      {
        art: "cardParts",
        text: "Una Carta de Evento. La mitad de arriba es el Evento y cuesta un dado; la de abajo es la Carta de Combate, que se juega en una batalla sin gastar dado.",
      },
      {
        art: "cardBackCharacter",
        text: "Tu mazo de Personaje: la Comunidad, los Compañeros y la Búsqueda.",
      },
      {
        art: "cardBackStrategy",
        text: "Tu mazo de Estrategia: los Ejércitos y la política.",
      },
      {
        art: "cardBackShadowCharacter",
        text: "El mazo de Personaje de la Sombra. Si la aplicación lleva las cartas, no lo toques: te dirá cuál busca y juega el Ojo.",
      },
      {
        art: "cardBackShadowStrategy",
        text: "El mazo de Estrategia de la Sombra. Igual que el anterior.",
      },
      {
        art: "ringFp",
        text: "Anillo Élfico tuyo. Cambia el resultado de un dado, menos a Voluntad del Oeste. Solo uno por turno.",
      },
      {
        art: "ringShadow",
        text: "El mismo Anillo por el otro lado: lo has usado y ahora puede usarlo la Sombra, una sola vez.",
      },
    ],
  },
];
const SYMBOL_FP =
  "Su símbolo es el de los Pueblos Libres: puede activar a cualquier Nación tuya.";
// What the rulebook confirms of each Character. `level` and `leadership` are null when only the card shows them.
export const CHARACTERS = [
  {
    title: "Tus Compañeros",
    people: [
      {
        name: "Gandalf el Gris",
        level: "3",
        leadership: "1",
        points: [
          "Es el primer Guía. Como Guía: si juegas una carta con un dado de Evento, puedes robar otra del mazo del mismo tipo.",
          "Capitán del Oeste: suma 1 a la Fuerza de Combate de su Ejército, hasta un máximo de 5 dados.",
          SYMBOL_FP,
        ],
        page: "4, 25 y 34",
      },
      {
        name: "Trancos",
        level: "3",
        leadership: null,
        points: [
          "Como Guía: cualquier dado sirve para ocultar a la Comunidad descubierta.",
          "Capitán del Oeste: suma 1 a la Fuerza de Combate de su Ejército, hasta un máximo de 5 dados.",
          "Puede convertirse en Aragorn, Heredero de Isildur. Cómo y dónde lo dice la carta de Aragorn.",
          SYMBOL_FP,
        ],
        page: "5 y 34",
      },
      {
        name: "Legolas",
        level: "2",
        leadership: null,
        points: [],
        page: "39",
      },
      {
        name: "Gimli",
        level: "2",
        leadership: null,
        points: [],
        page: "42",
      },
      {
        name: "Boromir",
        level: null,
        leadership: null,
        points: [],
        page: "24",
      },
      {
        name: "Meriadoc",
        level: "1",
        leadership: null,
        points: [SYMBOL_FP],
        page: "34 y 39",
      },
      {
        name: "Peregrin",
        level: null,
        leadership: null,
        points: [SYMBOL_FP],
        page: "34",
      },
    ],
  },
  {
    title: "Los que llegan más tarde",
    people: [
      {
        name: "Aragorn, Heredero de Isildur",
        level: null,
        leadership: null,
        points: [
          "Entra con un dado de Voluntad del Oeste y sustituye a Trancos.",
          "Te da un Dado de Acción más desde el turno siguiente.",
        ],
        page: "19, 21 y 25",
      },
      {
        name: "Gandalf el Blanco",
        level: "3",
        leadership: "1",
        points: [
          "Entra con un dado de Voluntad del Oeste, si Gandalf el Gris ha sido eliminado o ha dejado la Comunidad, y si algún Servidor está o ha estado en juego.",
          "Sustituye a Gandalf el Gris si está en el mapa. Si no, aparece en Fangorn o en un Baluarte Élfico tuyo, aunque esté asediado.",
          "Te da un Dado de Acción más desde el turno siguiente.",
          "Sombragrís: si va solo o con un Hobbit, se mueve como si fuera de Nivel 4.",
          "Caballero Blanco: puede renunciar a su Liderazgo para anular el de los Nazgûl.",
        ],
        page: "8, 19 y 25",
      },
      {
        name: "Gollum",
        level: null,
        leadership: null,
        points: [
          "Es el Guía cuando ya no quedan Compañeros en la Comunidad.",
          "Con él, las losetas normales con número y con el icono de Descubrir no te descubren.",
          "Puedes descubrir tú la Comunidad para reducir el daño de la Búsqueda. Cuándo y cuánto lo dice su carta.",
        ],
        page: "5 y 37",
      },
    ],
  },
  {
    title: "Los Servidores de la Sombra",
    people: [
      {
        name: "El Rey Brujo",
        level: "sin límite",
        leadership: "2",
        points: [
          "Entra con un dado de Alistar, si Sauron y al menos una de tus Naciones están En Guerra, en una región con un Ejército de la Sombra que tenga alguna unidad de Sauron.",
          "Al entrar, activa todas tus Naciones.",
          "Le da a la Sombra un dado más desde el turno siguiente.",
          "Hechicero: cuando la Sombra juega una Carta de Combate en la primera ronda de su batalla, después roba otra del mazo del mismo tipo.",
        ],
        page: "3, 19 y 25",
      },
      {
        name: "Saruman",
        level: null,
        leadership: null,
        points: [
          "No puede salir nunca de Orthanc.",
          "Le da a la Sombra un dado más desde el turno siguiente.",
        ],
        page: "19 y 25",
      },
      {
        name: "Boca de Sauron",
        level: null,
        leadership: null,
        points: [
          "Si se mueve solo, hasta tres regiones, sin hacer caso de tus Ejércitos. No cruza las fronteras negras.",
          "Le da a la Sombra un dado más desde el turno siguiente.",
        ],
        page: "19, 20 y 25",
      },
    ],
  },
];
