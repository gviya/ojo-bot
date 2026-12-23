// What the bot's action and step boxes mean on the table, and how to read each of its priority lists, in plain words. Data
// only; ui/deeds.js renders it. "Tú" is always the Free Peoples player, and *term* marks a glossary term.
// test/check.js fails a key that no box has, a box the player carries out without an entry, and a list without the
// meaning of each of its lines.
const LEAVE_HUNTERS =
  "Si el Ejército sale de la región de la Comunidad, deja allí un Nazgûl y un Regular. Solo si hay dados en la Casilla de Búsqueda, la Comunidad aún no puede haber llegado a Mordor y lo que se mueve sigue siendo suficiente (regla 6).";
const STACK = "En una región caben 10 unidades como mucho.";
const CONQUERS =
  "Si entra en una Ciudad o en un Baluarte tuyo que esté vacío, lo conquista: pon un Indicador de Control de la Sombra y suma 1 punto por la Ciudad o 2 por el Baluarte.";
const GO_TO_BATTLE =
  "Pulsa «Batalla»: la aplicación elige la Carta de Combate del Ojo y te lleva por la ronda.";
const ALL_AT_WAR =
  "Atacan todas sus unidades de Naciones En Guerra. Las de una Nación que no lo esté se quedan en la región, de retaguardia.";
const CHARACTER_LEADS =
  "Con un dado de Personaje solo puede hacerlo un Ejército que lleve un Nazgûl o un Servidor.";
const FROM_RESERVES =
  "Coge las figuras de los refuerzos y ponlas en un Asentamiento de su propia Nación, que tiene que estar En Guerra. No vale uno asediado ni conquistado.";
const PRIMARY =
  "La *primaria* es el sitio donde puede reclutar que esté más cerca de lo que ha dicho el paso anterior. La *secundaria* es el siguiente más cercano a ese, en otro Asentamiento.";
const NAZGUL_FLY =
  "Los Nazgûl y el Rey Brujo llegan a cualquier región del mapa de una vez, menos a una con un Baluarte tuyo que no esté asediado.";

const attackThreat = {
  do: [
    "Ataca el Ejército que está al lado del tuyo, el que pone en peligro el Baluarte.",
    ALL_AT_WAR,
    GO_TO_BATTLE,
  ],
  page: "28",
};
const attackThreatCharacter = {
  ...attackThreat,
  do: [attackThreat.do[0], CHARACTER_LEADS, ...attackThreat.do.slice(1)],
};
const moveForThreat = {
  do: [
    "Haz el movimiento por el que has contestado Sí: juntar tropas al lado de tu Ejército, reforzar el Baluarte en peligro o acercarse.",
    STACK,
    LEAVE_HUNTERS,
  ],
  page: "27",
};
const threatDeeds = {
  atkChar: attackThreatCharacter,
  atkArmy: attackThreat,
  moveChar: {
    ...moveForThreat,
    do: [moveForThreat.do[0], CHARACTER_LEADS, STACK, LEAVE_HUNTERS],
  },
};
const onPage = (page, deeds) =>
  Object.fromEntries(
    Object.entries(deeds).map(([node, deed]) => [page + "." + node, deed]),
  );
const musterFigures = {
  title: "Reclutar tropas",
  do: [FROM_RESERVES, PRIMARY, STACK],
  page: "26",
  art: ["recruitYes", "shElite", "shRegular"],
};
const factionFigures =
  "Las figuras de facción siguen las reglas de Guerreros de la Tierra Media: míralas allí.";

// The action (red) and step (white) boxes the player carries out on the table. `title` replaces a box text that says too
// little on its own, and `only` holds the line for whoever the box names.
export const DEEDS = {
  ...onPage("C5", threatDeeds),
  ...onPage("M5", threatDeeds),
  // ---- Character
  "CH.attack": {
    do: [
      "Ataca el Ejército por el que has contestado Sí: el que lleva al Rey Brujo o más Liderazgo.",
      ALL_AT_WAR,
      GO_TO_BATTLE,
    ],
    page: "28",
  },
  "CH.moveMuster": {
    title: "Coloca al Rey Brujo",
    do: [
      "Ponlo en la región que ha salido de la lista de antes.",
      "Si ya estaba en el mapa, muévelo. Si acaba de entrar en juego, ponlo en una región con un Ejército que tenga alguna unidad de Sauron.",
      NAZGUL_FLY,
    ],
    page: "24 y 25",
    art: ["figMinion"],
  },
  "CH.move": {
    title: "Coloca a los Nazgûl",
    do: [
      "Recoge los Nazgûl del mapa. Deja donde está al que haga falta para que su Baluarte no quede en peligro.",
      "Vuelve a ponerlos de uno en uno, con la lista de antes. Antes de cada uno, mira otra vez el mapa: lo que ya has colocado cuenta.",
      NAZGUL_FLY,
    ],
    page: "24",
    art: ["figNazgul"],
  },
  "CH.moveToArmy": {
    title: "Mueve a Boca de Sauron",
    do: [
      "Llévalo hacia el Ejército que ha salido de la lista, hasta 3 regiones si va solo.",
      "No cruza fronteras negras. Pasa sin pararse junto a tus Ejércitos, pero no entra en un Baluarte tuyo que no esté asediado.",
    ],
    page: "24",
    art: ["figMinion", "borderBlack"],
  },
  "CH.endA": {
    title: "Ha movido a sus personajes",
    do: [
      "Comprueba que el Rey Brujo está donde han dicho los pasos anteriores. No hay nada más que mover.",
    ],
  },
  "CH.endB": {
    title: "Ha movido a sus personajes",
    do: [
      "Comprueba que los Nazgûl y los Servidores están donde han dicho los pasos anteriores. No hay nada más que mover.",
    ],
  },
  // ---- Army
  "AR.attackT": attackThreat,
  "AR.moveT": moveForThreat,
  "AR.moveExposed": {
    do: [
      "Mueve una sola unidad del Ejército de la Sombra más cercano a tu plaza vacía, por el camino más corto.",
      "Si es de una Nación que no está En Guerra, no puede entrar en el territorio de otra Nación: usa el siguiente más cercano.",
      CONQUERS,
    ],
    page: "27, 33 y 35",
    art: ["exposedYes"],
  },
  "AR.attackA": {
    do: [
      "Ataca el Ejército que ha salido de la lista, contra el *objetivo* que tiene al lado.",
      ALL_AT_WAR,
      GO_TO_BATTLE,
    ],
    page: "28",
  },
  "AR.moveFs": {
    do: [
      "Lleva el Ejército por el que has contestado Sí a la región donde está la figura de los Portadores del Anillo.",
      STACK,
    ],
    page: "27 y 41",
    art: ["figBearers", "shRegular"],
  },
  "AR.move1": {
    do: [
      "Lleva una sola unidad a tu Asentamiento vacío. El resto del Ejército no se mueve, porque se alejaría de su *objetivo*.",
      CONQUERS,
    ],
    page: "27 y 33",
  },
  "AR.moveSet": {
    do: [
      "Lleva el Ejército entero a tu Asentamiento vacío.",
      CONQUERS,
      LEAVE_HUNTERS,
    ],
    page: "27 y 33",
  },
  "AR.moveM": {
    do: [
      "Junta los dos Ejércitos que han salido de la lista: mueve uno a la región del otro.",
      "Si entre los dos pasan de 10 unidades, deja las que sobren donde estaban.",
      LEAVE_HUNTERS,
    ],
    page: "27",
    art: ["mergeYes"],
  },
  "AR.moveAttack": {
    do: [
      "Coge el Ejército que ha salido de la lista y mira la región siguiente del camino más corto hacia su *objetivo*.",
      "Si allí no hay tropas tuyas, muévelo. Si las hay, o si ya está asediando la plaza, ataca: pulsa «Batalla».",
      "Para atacar se queda de retaguardia lo que sea de una Nación que no está En Guerra.",
      CONQUERS,
      LEAVE_HUNTERS,
    ],
    page: "27, 28 y 33",
    art: ["mobileYes"],
  },
  "AR.moveN": {
    do: [
      "Mueve una región el Ejército que ha salido de la lista, hacia donde ha dicho la lista.",
      "No puede levantar un asedio, ni dejar vacío un Baluarte o una plaza conquistada.",
      STACK,
      LEAVE_HUNTERS,
    ],
    page: "27",
  },
  // ---- Muster
  "MU.musterMinion": {
    only: {
      Saruman: "Pon a Saruman en Orthanc. Ya no sale de allí.",
      "Rey Brujo":
        "Pon al Rey Brujo en una región con un Ejército que tenga alguna unidad de Sauron. Si el mapa no te dice cuál, pulsa «Pedir otra decisión al Ojo» y elige «Dónde aparece el Rey Brujo».",
      "Boca de Sauron":
        "Pon a Boca de Sauron en una región con un Baluarte de Sauron que no hayas conquistado; compruébalo en su carta. Si el mapa no te dice cuál, pulsa «Pedir otra decisión al Ojo» y elige «Dónde aparece Boca de Sauron».",
    },
    do: [
      "Deja su carta junto al tablero y márcalo «en juego» en el Seguimiento.",
      "Desde el turno que viene, la Sombra tiene un dado más.",
    ],
    page: "19, 24 y 25",
    art: ["figMinion"],
  },
  "MU.polTrack": {
    do: [
      "Avanza una casilla su Ficha Política, hacia «En Guerra».",
      "Si ya ha llegado a «En Guerra», desde ahora recluta con dados, y sus Ejércitos atacan y salen de su territorio.",
    ],
    page: "34 y 35",
    art: ["boardPolitical", "nationShadow"],
  },
  "MU.musterCardA": {
    title: "Reclutar con la carta",
    do: [
      "Haz lo que dice la carta: qué figuras pone y dónde. Una carta puede reclutar donde un dado no puede.",
      STACK,
    ],
    page: "26 y 27",
    art: ["cardShadowMuster"],
  },
  "MU.musterE": musterFigures,
  "MU.musterEnd": musterFigures,
  // ---- Battle
  "BA.rearGuard": {
    do: [
      "Solo quien ataca: aparta un poco sus unidades cuya Nación no está En Guerra. Se quedan en la región, pero ni luchan ni sufren bajas.",
      "Quien defiende lucha con todas, estén o no En Guerra.",
      "Si todas las de quien ataca son de Naciones En Guerra, no hay nada que apartar.",
    ],
    page: "28",
  },
  "BA.downgrade": {
    do: [
      "Solo en un asalto a un Baluarte: para luchar otra ronda, quien ataca cambia una de sus Élites por un Regular.",
      "Si no es un asalto, sigue sin hacer nada.",
    ],
    page: "32",
    art: ["shElite", "shRegular"],
  },
  "BA.retreatIn": {
    do: [
      "El Ejército de la Sombra se encierra en su Baluarte. Dentro caben 5 unidades: las que sobran vuelven a los refuerzos.",
      "Puedes entrar en la región: empieza un asedio y la batalla termina.",
    ],
    page: "31",
    art: ["siegeYes"],
  },
  "BA.retreat": {
    do: [
      "El Ejército de la Sombra se va a la región vecina que ha salido de la lista. La batalla termina y puedes avanzar.",
      "Si está dentro de un Baluarte asediado, o no tiene ninguna región libre al lado, pulsa «No es posible».",
    ],
    page: "30 y 32",
  },
  "BA.playCard": {
    do: [
      "Enseñad las dos Cartas de Combate a la vez y aplica sus textos. Si las dos actúan en el mismo momento, va antes la de iniciativa más baja; si empatan, la de quien defiende.",
    ],
    page: "29 y 30",
    art: ["cardParts"],
  },
  "BA.rollDice": {
    do: [
      "Cada bando tira un dado por unidad, 5 como mucho. Cada 5 o 6 es un impacto.",
      "Solo vale el 6 contra un Baluarte asediado, y también contra una Ciudad o una Fortificación en la primera ronda.",
    ],
    page: "29 a 32",
    art: ["dieCombat"],
  },
  "BA.reroll": {
    do: [
      "Cada bando vuelve a tirar dados fallados: tantos como su Liderazgo, 5 como mucho.",
      "El de la Sombra es 1 por Nazgûl, más el de sus Servidores.",
    ],
    page: "29",
    art: ["dieCombat", "figNazgul", "figLeader"],
  },
  "BA.removeCas": {
    do: [
      "Decide primero sus bajas quien ataca.",
      "Por cada impacto, retira un Regular o cambia una Élite por un Regular. Con dos impactos también se puede retirar una Élite.",
      "Las figuras de la Sombra vuelven a sus refuerzos. Las tuyas salen del juego.",
    ],
    page: "30",
    art: ["shRegular", "shElite"],
  },
  "BA.moveMax": {
    title: "Avanza a la región",
    do: [
      "Mueve a la región conquistada las tropas que han luchado, las más fuertes si no caben todas. La retaguardia no avanza.",
      "Deja atrás lo necesario para que ningún Baluarte de la Sombra quede en peligro.",
      CONQUERS,
    ],
    page: "30 y 33",
    art: ["controlShadow"],
  },
  // ---- Factions (Warriors of Middle-earth)
  "FA.moveC": { do: [factionFigures] },
  "FA.moveF": {
    do: [
      "Lleva las figuras al destino que ha salido de la lista.",
      factionFigures,
    ],
  },
  "FA.musterFig": { do: [factionFigures] },
  "FA.bringIn": { do: [factionFigures] },
};

// How to read a list, whatever it chooses (rules 3 and 37).
export const HOW_TO_READ = [
  "Piensa en todas las opciones posibles y lee la lista de arriba abajo.",
  "En cada línea, quédate solo con las opciones que la cumplen. Si no la cumple ninguna, sáltatela.",
  "Cuando quede una sola opción, esa es. Si llegas al final con varias, tira un dado para elegir.",
];
// The battle form: how to check its facts.
export const BATTLE_FACTS = [
  "Es solo la batalla de ahora. No cuentan ni la retaguardia ni lo que haya en otras regiones.",
  "Liderazgo: 1 por cada Nazgûl y 2 por el Rey Brujo. Saruman y Boca de Sauron no cuentan aquí.",
  "Élite de la Sombra: la figura grande, de cualquiera de sus Naciones.",
  "El defensor es quien recibe el ataque. Puedes ser tú o puede ser el Ojo.",
  "La región de la Comunidad es donde está la figura de los Portadores del Anillo, no donde estaría si la declarases.",
  "A dos regiones o menos de Moria: en Moria, al lado, o con una sola región en medio. Las fronteras negras no se cruzan.",
];
// The lists the player resolves: what is being chosen and an example. `recap` is said again with the action that follows.
const elite = (place) => ({
  ask: "Qué recluta y dónde",
  look: [
    "Pon 1 Élite " +
      place +
      ". Con una Élite el dado se acaba: no recluta nada más.",
    "Si no quedan Élites, pon 1 Regular ahí y otro en la *secundaria*. Si tampoco quedan Regulares, pon Nazgûl, pero solo en un Baluarte de Sauron.",
    PRIMARY,
  ],
  recap:
    "1 Élite " +
    place +
    ". Si no quedan, 1 Regular ahí y otro en la *secundaria*.",
  art: ["shElite", "recruitYes"],
});
const NAZGUL_PLACE = "Los Nazgûl solo se reclutan en un Baluarte de Sauron.";
export const LISTS = {
  "CH.wkPri": {
    ask: "Dónde se coloca el Rey Brujo",
    look: [
      "Cada opción es una región con un Ejército de la Sombra.",
      NAZGUL_FLY,
    ],
    example:
      "Hay dos Ejércitos con fuerza para atacar: uno va hacia Minas Tirith (Gondor, En Guerra) y otro hacia el Abismo de Helm (Rohan, activa). Los dos cumplen la línea 2; solo el primero cumple la 3: va allí.",
  },
  "CH.nazPri": {
    ask: "Dónde se coloca cada Nazgûl",
    look: [
      "Recoge primero a todos los Nazgûl y colócalos de uno en uno, empezando la lista desde el principio con cada uno.",
      "Una línea deja de contar cuando ya se cumple. Por ejemplo, la 1 solo sirve para el primero.",
      NAZGUL_FLY,
    ],
    example:
      "Tienes 3 Nazgûl. El primero va con la figura de los Portadores del Anillo. Para el segundo, un Ejército de 6 unidades con 1 de Liderazgo cumple la línea 3, y va allí. Ahora tiene 2, que siguen siendo menos de 5: el tercero va también con él.",
  },
  "CH.mosPri": {
    ask: "Con qué Ejército va Boca de Sauron",
    look: [
      "Cada opción es un Ejército de la Sombra.",
      "Se mueve hasta 3 regiones si va solo.",
    ],
    example:
      "Un Ejército de 5 unidades tiene 2 de Liderazgo y otro de 4 unidades tiene 4. Solo el primero tiene menos Liderazgo que unidades: va hacia él.",
  },
  "AR.atkPri": {
    ask: "Qué Ejército ataca",
    look: [
      "Cada opción es un Ejército *móvil* que está al lado de su *objetivo*.",
    ],
    example:
      "Uno puede atacar Edoras (Rohan, En Guerra) y otro, Lórien (Elfos, activos). La línea 1 se queda con el de Edoras.",
  },
  "AR.mergePri": {
    ask: "Qué dos Ejércitos se juntan, y dónde",
    look: [
      "Cada opción es una pareja de Ejércitos que pueden acabar juntos, y la región donde se unen.",
    ],
    example:
      "Un grupo de 3 unidades puede subir hacia otro de 5, o el de 5 bajar hacia el de 3. Solo lo primero deja a las 8 más cerca de tu plaza: la línea 1 lo elige.",
  },
  "AR.movePri": {
    ask: "Qué Ejército se mueve o ataca",
    look: [
      "Cada opción es un Ejército *móvil*, con el paso siguiente hacia su *objetivo*.",
    ],
    example:
      "El Ejército de Orthanc está a 2 regiones del Abismo de Helm, y otro está en Osgiliath, al lado de Minas Tirith. La línea 1 se queda con el de Osgiliath.",
  },
  "AR.nonMobPri": {
    ask: "Qué Ejército débil se mueve",
    look: [
      "Cada opción es un Ejército sin fuerza para atacar todavía, con un movimiento de una región.",
    ],
    example:
      "Un grupo de 2 unidades puede unirse a otro de 3, y uno de 1 unidad a otro de 1. La línea 2 se queda con el primero, porque forma el más fuerte.",
  },
  "MU.pEliteReg1": elite("en el Baluarte en peligro"),
  "MU.pEliteReg2": elite("en el Asentamiento más cercano a tu plaza vacía"),
  "MU.pEliteReg3": elite("donde está el Ejército que ha salido de la lista"),
  "MU.pRegNaz": {
    ask: "Qué recluta y dónde",
    look: [
      "Pon 1 Regular en la *primaria*: el Asentamiento donde puede reclutar más cercano a la figura de la Comunidad.",
      "Pon 1 Nazgûl en la *secundaria*. " +
        NAZGUL_PLACE +
        " Si no puede ser, otro Regular.",
      PRIMARY,
    ],
    recap:
      "1 Regular lo más cerca posible de la figura de la Comunidad y 1 Nazgûl en un Baluarte de Sauron; si no puede ser, otro Regular.",
    art: ["shRegular", "figNazgul"],
  },
  "MU.pEliteNaz": {
    ask: "Qué recluta y dónde",
    look: [
      "Pon 1 Élite en el Asentamiento que ha salido de la lista. Con una Élite el dado se acaba.",
      "Si no quedan Élites, pon 1 Regular ahí y 1 Nazgûl en la *secundaria*. " +
        NAZGUL_PLACE,
      PRIMARY,
    ],
    recap:
      "1 Élite en el Asentamiento que ha salido de la lista. Si no quedan, 1 Regular ahí y 1 Nazgûl en un Baluarte de Sauron.",
    art: ["shElite", "recruitYes"],
  },
  "MU.pNazNaz": {
    ask: "Qué recluta y dónde",
    look: [
      "Pon 2 Nazgûl en dos Baluartes de Sauron distintos, los más cercanos a lo que ha dicho la lista.",
      "Si no queda ninguno, usa una Élite. Si solo cabe uno, pon un Regular en el otro Asentamiento.",
      PRIMARY,
    ],
    recap: "2 Nazgûl, en dos Baluartes de Sauron distintos.",
    art: ["figNazgul", "recruitYes"],
  },
  "MU.armyPri": {
    ask: "Qué Ejército recibe los refuerzos",
    look: [
      "Cada opción es un Ejército de la Sombra que está en un Asentamiento donde puede reclutar ahora.",
    ],
    example:
      "Hay tropas en Orthanc, con fuerza para salir, y en Barad-dûr, que no la tienen. La línea 2 se queda con Orthanc.",
  },
  "MU.settlePri": {
    ask: "En qué Asentamiento recluta",
    look: [
      "Aquí no hay tropas en ningún sitio donde pueda reclutar. Busca, línea a línea, el Asentamiento libre más cercano a lo que dice.",
    ],
    example:
      "Gondor está En Guerra: la línea 1 elige el Asentamiento que esté a menos regiones de una plaza de Gondor.",
  },
  "BA.regionPri": {
    ask: "Adónde se retira la Sombra",
    look: [
      "Cada opción es una región vecina libre para ella: sin tropas tuyas, sin una plaza tuya sin conquistar y sin una frontera negra en medio.",
    ],
    example:
      "Puede ir a una región vacía o a otra donde hay 4 unidades suyas. Si juntas ya tienen fuerza para atacar, la línea 3 elige la segunda.",
  },
  "BA.casualties": {
    ask: "Qué figuras pierde la Sombra",
    look: [
      "Por cada impacto puede retirar un Regular o cambiar una Élite por un Regular. Con dos, retirar una Élite.",
      "Mira cómo quedaría el Ejército con cada opción y compáralo con la calculadora.",
    ],
    example:
      "Con 4 Regulares y 1 Élite recibe 1 impacto. Si cambia la Élite por un Regular le quedan 5 unidades, que son 5 dados. Si retira un Regular le quedan 4: se queda con lo primero. Con 6 Regulares y 1 Élite las dos opciones valen lo mismo, y retira un Regular porque así deja menos unidades.",
  },
  "FA.siegePri": { ask: "Qué Ejército recibe a los Corsarios" },
  "FA.destA": { ask: "Adónde van las figuras de facción" },
  "FA.destB": { ask: "Adónde van las figuras de facción" },
  "FA.destC": { ask: "Adónde van las figuras de facción" },
};

// What each line of those lists means, keyed by its exact text.
export const LINE_MEANING = {
  "*Adyacente* a una *amenaza* que asedia":
    "Al lado de un Ejército tuyo que está asediando un Baluarte de la Sombra.",
  "El Ejército es *móvil*":
    "Con un Ejército que ya tiene fuerza para ir a por su *objetivo*.",
  "La Nación *objetivo* está En Guerra":
    "La plaza a la que va ese Ejército es de una Nación tuya En Guerra.",
  "El Ejército pasa a ser *móvil* al añadir al Rey Brujo":
    "Con los 2 puntos de Liderazgo del Rey Brujo ya tendría fuerza. Si llega a 10 unidades con él dentro, siempre la tiene.",
  "El Ejército enemigo no contiene a Gandalf el Blanco":
    "El Ejército tuyo que se va a encontrar no lleva a Gandalf el Blanco, que puede anular el Liderazgo de los Nazgûl.",
  "El Ejército enemigo no contiene Hobbits":
    "El Ejército tuyo que se va a encontrar no lleva a Meriadoc ni a Peregrin.",
  "*Adyacente* a una *amenaza*":
    "Al lado de un Ejército tuyo que pone en peligro un Baluarte de la Sombra.",
  Asedia: "El Ejército está asediando un Baluarte tuyo.",
  "*Adyacente* a un *objetivo*":
    "El Ejército está al lado de la plaza a la que va.",
  "Ejército de la Sombra de mayor *valor*":
    "El más fuerte. Compáralos con la calculadora.",
  "Uno en la región que contiene la Comunidad":
    "Donde está la figura de los Portadores del Anillo. Con uno basta: en cada Búsqueda deja repetir un dado.",
  "Liderazgo menor que el número de unidades de Ejército y que 5":
    "Un Ejército al que le falta Liderazgo: menos puntos que unidades, y menos de 5. Más no le serviría, porque no se repiten más dados de los que se tiran.",
  "Contiene al Rey Brujo": "El Ejército donde está el Rey Brujo.",
  "Baluarte de la Sombra bajo asedio":
    "Un Baluarte de la Sombra que estás asediando tú.",
  "Ejército *móvil*": "Un Ejército con fuerza para ir a por su *objetivo*.",
  "La Nación *objetivo* está activa":
    "La plaza a la que va ese Ejército es de una Nación tuya activa.",
  "El Ejército pasa a ser *móvil* con los Nazgûl":
    "Con el Liderazgo que le dan ya tendría fuerza para atacar.",
  "No asedia": "El Ejército no está asediando nada.",
  "Ejército *adyacente* a un *objetivo*":
    "Un Ejército que está al lado de la plaza a la que va.",
  "Se puede alcanzar con este dado":
    "Boca de Sauron llega hasta él en este mismo movimiento.",
  "Ejército más cercano": "El que esté a menos regiones.",
  "El *objetivo* es una Nación En Guerra":
    "Ataca una plaza de una Nación tuya En Guerra.",
  "El ataque no llevaría la Nación a la guerra":
    "Al atacarla, esa Nación avanza una casilla. Prefiere que no llegue a «En Guerra».",
  "*Objetivo* en una Nación activa":
    "Una plaza de una Nación tuya que está activa.",
  "Reduce la *distancia* al *objetivo*":
    "Después de moverse, las tropas quedan a menos regiones de una plaza tuya.",
  "Crea el Ejército de mayor *valor* posible":
    "Al juntarse forman el Ejército más fuerte.",
  "Mueve el Ejército más lejano a su *objetivo* más cercano":
    "De los que pueden moverse, el que está más lejos de su plaza.",
  "Menos unidades sobrantes":
    "Solo caben 10 en una región: prefiere que sobren las menos posibles.",
  "El destino contiene un Baluarte": "Se juntan en una región con un Baluarte.",
  "Ejército de la Sombra *adyacente* a un *objetivo*":
    "Ya está al lado de la plaza a la que va, o asediándola.",
  "*Objetivo* de una Nación En Guerra":
    "La plaza a la que va es de una Nación tuya En Guerra.",
  "*Objetivo* en una Nación En Guerra":
    "Una plaza de una Nación tuya En Guerra.",
  "*Objetivo* en una Nación *pasiva*":
    "Una plaza de una Nación tuya que sigue pasiva.",
  "No activa una Nación *pasiva*":
    "Una Nación tuya pasiva se despierta si la atacan o si entran en su territorio. Prefiere no despertarla.",
  "No pone En Guerra a una Nación":
    "Prefiere que ninguna Nación tuya llegue a «En Guerra» por este movimiento o ataque.",
  "Por orden de prioridad del *objetivo*":
    "Primero, un Baluarte suyo que hayas conquistado. Después, un Ejército tuyo que la amenace; luego, tus Baluartes y, al final, tus Ciudades.",
  "No obstruye la ruta más corta de otro Ejército *móvil* a su *objetivo* más cercano":
    "Donde acabe no estorba a otro Ejército fuerte. Recuerda que solo caben 10 unidades por región.",
  "La región contiene la Comunidad":
    "Termina donde está la figura de los Portadores del Anillo.",
  "Su *objetivo* más cercano tiene un Ejército *pasivo* *adyacente*":
    "Al lado de la plaza a la que va hay otro Ejército de la Sombra que todavía no puede tomarla solo.",
  "El movimiento termina *adyacente* a otro Ejército de la Sombra":
    "Acaba al lado de otro Ejército de la Sombra, para unirse después.",
  "Reduce la *distancia* al *objetivo* más cercano":
    "Se queda a menos regiones de su plaza más cercana.",
  "Mantiene un asedio": "El Ejército está asediando un Baluarte tuyo.",
  "Pasaría a ser *móvil*":
    "Con las figuras nuevas ya tendría fuerza para atacar.",
  "Contiene a Saruman": "El Ejército de Orthanc, si Saruman está allí.",
  "Mayor *valor*": "El más fuerte. Compáralos con la calculadora.",
  "No crea una *amenaza*":
    "Al irse allí no deja en peligro un Baluarte de la Sombra.",
  "Reduce la *distancia* al *objetivo* o *expuesto* más cercano":
    "Queda a menos regiones de una plaza tuya.",
  "Región que aumenta el número de Ejércitos *móviles*":
    "Al unirse allí con otras tropas, hay un Ejército más con fuerza para ir a por tus plazas.",
  "Región que aumenta el número de Ejércitos *agresivos*":
    "Al unirse allí con otras tropas, hay un Ejército más que puede con alguno de los tuyos.",
  Asentamiento: "En la región hay una Villa, una Ciudad o un Baluarte.",
  "Región con el Ejército de la Sombra de mayor *valor* posible":
    "Donde formen el Ejército más fuerte.",
  "Región *adyacente* al Ejército de la Sombra de mayor *valor* posible":
    "Al lado del Ejército más fuerte de la Sombra.",
  "Maximiza los efectos de las cartas jugadas":
    "Si la carta de esta ronda necesita una figura, o cuenta las que hay, quita otra.",
  "Mantén el mayor *valor* del Ejército con el menor número de unidades de Ejército":
    "Que quede lo más fuerte posible. Si dos opciones valen lo mismo, la que deje menos unidades.",
  "Conserva al menos una unidad de cada Nación":
    "Si luchan varias Naciones, que no desaparezca ninguna.",
  Asedio: "Un Ejército que está asediando.",
  "Ejército de mayor *valor*": "El más fuerte.",
  "Ejército *móvil* más cercano":
    "El Ejército con fuerza para atacar que esté a menos regiones.",
  "Región del Avance de la Comunidad (solo la figura de facción más cercana)":
    "Donde estaría la Comunidad según su Ficha de Avance.",
  "Comunidad (solo la figura de facción más cercana; dos si una se va a descartar)":
    "Donde está la figura de los Portadores del Anillo.",
};
