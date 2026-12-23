// The quick guide to the board game itself (the Guide window, modals/guide.js): what somebody who has played once needs to
// play again. Written for the Free Peoples player, from the Spanish rulebook (second edition); `page` is its page.
// A section has loose `points`, ordered `steps` or a `table` (a header row, then the rows; a cell may be {art}: the drawing and its name).
export const GUIDE = [
  {
    title: "Cómo se gana",
    page: "44",
    art: ["boardVp", "corruption", "boardMordor"],
    points: [
      "**Ganas tú** en el acto si la Comunidad llega a la Grieta del Destino con menos de 12 de Corrupción. También al final de un turno, con 4 Puntos de Victoria, si la Sombra no tiene 10.",
      "**Gana la Sombra** en el acto si llegas a 12 de Corrupción. También al final de un turno, con 10 Puntos de Victoria.",
      "Conquistar una Ciudad da 1 punto y un Baluarte, 2. Una Villa no da ninguno. Si el dueño la recupera, se pierden.",
    ],
  },
  {
    title: "Un turno, en orden",
    page: "18 a 20",
    steps: [
      "**Fase 1.** Recoge tus dados: 4, más uno por Gandalf el Blanco y otro por Aragorn, Heredero de Isildur. Roba una carta de cada mazo y descarta hasta quedarte con 6.",
      "**Fase 2.** Decide si declaras la Comunidad, si entra en Mordor y, al final, si cambias de Guía.",
      "**Fase 3.** El Ojo aparta dados en la Casilla de Búsqueda.",
      "**Fase 4.** Tirad los dados. Los Ojos que saque el rival van también a esa casilla.",
      "**Fase 5.** Una acción cada uno, empezando por ti, hasta que no queden dados. Solo puedes pasar si te quedan menos que a él.",
      "**Fase 6.** Mirad los Puntos de Victoria. Si nadie ha ganado, empieza otro turno.",
    ],
  },
  {
    title: "Qué puedes hacer con cada dado",
    page: "19 a 21",
    table: [
      ["Dado", "Elige una de estas acciones"],
      [
        { art: "dieFpCharacter" },
        "Avanzar la Comunidad u ocultarla. Separar Compañeros. Mover a todos los Compañeros que estén en el mapa. Mover un Ejército, o atacar con él, si tiene un Líder o un Personaje. Jugar una carta de Personaje.",
      ],
      [
        { art: "dieFpMuster" },
        "Avanzar una Nación en el Marcador Político. Reclutar con Naciones En Guerra. Jugar una carta de Alistar.",
      ],
      [
        { art: "dieFpArmyMuster" },
        "Lo mismo que Alistar. Además, mover dos Ejércitos distintos, atacar con uno o jugar una carta de Ejército.",
      ],
      [
        { art: "dieFpEvent" },
        "Robar una carta del mazo que quieras. Jugar cualquier carta de tu mano.",
      ],
      [
        { art: "dieFpWest" },
        "Cualquiera de las anteriores. Traer a Gandalf el Blanco o a Aragorn, Heredero de Isildur.",
      ],
    ],
    points: [
      "Una vez por turno puedes usar un **Anillo Élfico** para cambiar un dado a otro resultado, menos a Voluntad del Oeste. La ficha pasa a la Sombra, que podrá usarla una vez.",
      "También puedes gastar un dado sin hacer nada.",
    ],
  },
  {
    title: "La Comunidad: avanzar y que te busquen",
    page: "37 a 42",
    art: ["progressHidden", "boardHunt", "tile1Reveal", "tileEye"],
    steps: [
      "**Avanza.** Solo si está oculta. Adelanta la Ficha de Avance una casilla. La figura no se mueve.",
      "**La Sombra tira** tantos dados como haya puesto en la Casilla de Búsqueda, 5 como mucho. Acierta con 6. Cada dado tuyo que ya esté allí suma 1 a la tirada.",
      "**Repite** un dado fallado por cada cosa que haya donde está la figura: un Baluarte de la Sombra, tropas de la Sombra, algún Nazgûl.",
      "**Si acierta,** saca una loseta. El número es el daño; un Ojo hace tanto daño como aciertos.",
      "**El daño** lo paga el Anillo, en Corrupción, o un Compañero, que muere y para tanto como su Nivel. Puede ser el Guía o uno al azar. Lo que sobre es Corrupción.",
      "**Si sale el icono de Descubrir,** mueve la figura tantas regiones como marque la ficha, contando el paso nuevo, y ponla en 0 por el lado «Descubierta». No puede acabar en una Ciudad ni en un Baluarte tuyos.",
      "**Pon tu dado** en la Casilla de Búsqueda.",
    ],
  },
  {
    title: "La Comunidad: esconderse, curarse y cambiar de Guía",
    page: "37 a 39",
    art: ["progressRevealed", "figBearers", "boardGuide"],
    points: [
      "**Ocultarse** cuesta un dado de Personaje. Ese dado no va a la Casilla de Búsqueda. Descubierto no puedes avanzar.",
      "**Declarar** es gratis, en la Fase 2 y solo si estás oculto: mueves la figura hasta tantas regiones como marque la ficha, que vuelve a 0. Sigues oculto.",
      "**Curarse.** Si declaras en una Ciudad o en un Baluarte tuyo que no esté conquistado, quitas 1 de Corrupción y activas esa Nación. Puedes repetirlo cada turno que te quedes.",
      "**El Guía** es siempre uno de los de Nivel más alto. Se cambia al final de la Fase 2. Sin Compañeros, el Guía es Gollum.",
    ],
  },
  {
    title: "Mordor",
    page: "39 y 43",
    art: ["boardMordor", "tileRed", "tileBlue"],
    points: [
      "Entras en la Fase 2, si la figura está en Morannon o en Minas Morgul.",
      "Vuelven a la bolsa las losetas de Ojo que hayan salido y se añaden las especiales que estén en juego.",
      "Son 5 pasos. Cada uno saca una loseta, sin tirada. Un Ojo hace tanto daño como dados haya en la Casilla de Búsqueda, contando los tuyos.",
      "Si en un turno no avanzas ni te ocultas, sumas 1 de Corrupción. Ya no puedes separar Compañeros.",
    ],
  },
  {
    title: "Los Compañeros",
    page: "24, 25 y 39",
    art: ["figCompanion", "cardCharacter"],
    points: [
      "**Separar.** Uno o varios salen juntos y se mueven tantas regiones como marque la Ficha de Avance más el Nivel más alto del grupo. No pueden volver.",
      "**Mover.** Un solo dado de Personaje mueve a todos los del mapa, cada grupo hasta su Nivel más alto.",
      "Si acaban en una Ciudad o en un Baluarte de una Nación que puedan activar, la activan.",
      "Con un Ejército aportan su Liderazgo y lo que diga su carta.",
    ],
  },
  {
    title: "La política",
    page: "34 y 35",
    art: ["boardPolitical", "nationPassive", "nationActive"],
    points: [
      "Cada Nación avanza casilla a casilla hasta «En Guerra». Una tuya que esté pasiva no puede dar el último paso.",
      "**Se activa** si la atacan, si un Ejército de la Sombra entra en su territorio, si declaras la Comunidad en una Ciudad o un Baluarte suyos, o con un Compañero.",
      "**Avanza** con un dado de Alistar, con algunas cartas, cada vez que la atacan y cada vez que pierde un Asentamiento.",
      "**Si no está En Guerra,** no recluta con dados, no ataca y no entra en el territorio de otra Nación. Sí se defiende, y se mueve por su tierra y por las regiones sin dueño.",
    ],
  },
  {
    title: "Reclutar",
    page: "26 y 27",
    art: ["figRegular", "figElite", "figLeader"],
    points: [
      "Con un dado: 1 Élite, o bien 2 figuras entre Regulares y Líderes, en dos Asentamientos distintos.",
      "Solo Naciones En Guerra, y en sus propios Asentamientos. No valen los conquistados ni los asediados.",
      "Una carta sigue su propio texto: puede reclutar aunque la Nación no esté En Guerra.",
      "Tus bajas no vuelven. Las de la Sombra sí.",
    ],
  },
  {
    title: "Mover tropas",
    page: "27 y 33",
    art: ["borderFree", "borderNation", "borderBlack"],
    points: [
      "A una región vecina sin tropas enemigas. Las fronteras negras no se cruzan.",
      "Caben 10 unidades por región. Los Líderes no pueden quedarse solos.",
      "Puedes dejar atrás parte del Ejército.",
      "Si entras en una Ciudad, una Villa o un Baluarte enemigo vacío, lo conquistas: pon tu Indicador de Control.",
    ],
  },
  {
    title: "Una batalla, ronda a ronda",
    page: "28 a 31",
    art: ["cardParts", "dieCombat"],
    steps: [
      "**Quién lucha.** Quien ataca puede dejar una parte de retaguardia. Las Naciones que no estén En Guerra se quedan en ella a la fuerza.",
      "**¿Dentro o fuera?** Si defiendes en un Baluarte, elige en cada ronda entre luchar en campo abierto o encerrarte.",
      "**Cartas de Combate.** Elige una, o ninguna, antes que el Ojo. Enseñadlas a la vez. Si coinciden en el momento, va antes la de iniciativa más baja; si empatan, la del defensor.",
      "**Tirada.** Un dado por unidad, 5 como mucho.",
      "**Repetición.** Tantos dados fallados como Liderazgo, 5 como mucho.",
      "**Bajas.** Decide primero quien ataca. Por cada impacto, retira un Regular o cambia una Élite por un Regular. Con dos, también puedes retirar una Élite.",
      "**¿Seguimos?** Quien ataca decide si hay otra ronda. Si la hay, quien defiende puede retirarse a una región libre vecina.",
      "**Final.** Si el atacante gana, puede avanzar con los que han luchado. La Nación atacada se activa y avanza una casilla.",
    ],
  },
  {
    title: "Qué hay que sacar para acertar",
    page: "29 a 32",
    table: [
      ["Dónde", "Ataca", "Defiende"],
      ["Campo abierto", "5 o 6", "5 o 6"],
      ["Ciudad o Fortificación, primera ronda", "6", "5 o 6"],
      ["Ciudad o Fortificación, las demás", "5 o 6", "5 o 6"],
      ["Baluarte asediado", "6", "5 o 6"],
      ["Salida desde un Baluarte", "5 o 6", "5 o 6"],
    ],
  },
  {
    title: "Asedios y conquistas",
    page: "31 a 33",
    art: ["siegeYes", "controlFp", "controlShadow"],
    points: [
      "Dentro de un Baluarte asediado caben 5 unidades y todos los Líderes. Las que sobran pueden volver como refuerzos.",
      "Un asalto dura una ronda. Para seguir otra, quien ataca cambia una Élite por un Regular.",
      "Desde dentro no hay retirada, pero puedes hacer una salida. También puedes socorrerlo atacando a quien asedia desde una región vecina.",
      "Al conquistar una plaza se pone un Indicador de Control y se suman los puntos. Nadie recluta en ella con dados, y su Nación avanza una casilla.",
    ],
  },
  {
    title: "Las cartas",
    page: "22 y 23",
    art: ["cardParts"],
    points: [
      "La parte de arriba es el Evento. Se juega con el dado de su símbolo o con uno de Evento.",
      "La de abajo es la Carta de Combate. Se juega en una batalla y no cuesta ningún dado.",
      "Cada carta vale para una de las dos cosas, y después se descarta. Las que ponen «Juégala sobre la mesa» se quedan hasta que se cumpla lo que las descarta.",
      "Si pone una condición en negrita, tiene que cumplirse para jugarla.",
    ],
  },
  {
    title: "Despistes frecuentes",
    page: "19, 25, 26 y 41",
    points: [
      "Avanzar la Comunidad y no poner tu dado en la Casilla de Búsqueda.",
      "Reclutar dos figuras en el mismo Asentamiento con un solo dado.",
      "Esperar a ver la Carta de Combate del Ojo para elegir la tuya.",
      "Olvidar la carta que te da Gandalf el Gris: si es el Guía, robas una del mismo mazo después de jugar otra con un dado de Evento.",
      "No apuntar en la aplicación lo que cambia en tu mesa: el Ojo decide con lo que pone ahí.",
    ],
  },
];
