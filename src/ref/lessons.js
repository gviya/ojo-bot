// What the mentor says: the learning game's lessons, by moment of the game. Data only; mentor/ chooses, ui/mentor.js
// draws. A lesson is {title, do: [steps], why?, careful?, example?, tip?, page?, art?}.
// Everything but `tip` is the rulebook's (Devir, 2nd edition) and `page` says where; `tip` is strategy advice of the
// mentor's own, and the screen says so. `art` lists ids of art/index.js.
// LESSONS holds the full lessons of each moment, shown the first time; BRIEF the short reminder shown afterwards.
// In any text, *term* marks a glossary term (rendered as a tooltip link).
export const LESSONS = {
  setup: [
    {
      title: "Bienvenida: cómo vamos a jugar",
      do: [
        "Tú llevas a los Pueblos Libres: la Comunidad del Anillo, Gondor, Rohan, el Norte, los Enanos y los Elfos.",
        "El Ojo, el jugador automático, lleva a la Sombra. Tú mueves sus piezas en el tablero, pero decide él.",
        "Yo te iré diciendo qué hacer, paso a paso. No pases al siguiente hasta haber hecho este en la mesa.",
      ],
      why: "En cada explicación pone de qué página del manual sale, por si quieres leerla entera. Cuando algo es un consejo mío y no una regla, lo digo.",
      careful:
        "No hay prisa. Puedes cerrar la aplicación cuando quieras: la partida se guarda sola y seguirás por donde ibas. Si te equivocas de botón, pulsa «Deshacer».",
    },
    {
      title: "Cómo se gana",
      do: [
        "Tú ganas en el acto si la Comunidad llega a la Grieta del Destino con menos de 12 puntos de Corrupción.",
        "La Sombra gana en el acto si los Portadores del Anillo llegan a 12 de Corrupción.",
        "Al final del turno, la Sombra gana si controla plazas tuyas por valor de 10 Puntos de Victoria o más.",
        "Si no, también al final del turno, ganas tú si controlas plazas de la Sombra por valor de 4 o más.",
      ],
      why: "Un Baluarte enemigo vale 2 puntos y una Ciudad, 1. Las Villas no dan puntos.",
      page: "44",
      art: ["corruption", "vpFp", "vpShadow", "city", "stronghold"],
      tip: "Tu camino más habitual es el Anillo: tus bajas no vuelven y las de la Sombra sí. Usa los Ejércitos para ganar tiempo.",
    },
    {
      title: "El tablero",
      do: [
        "Extiende el tablero y siéntate donde leas bien el mapa.",
        "Busca los símbolos: la Villa es un rombo; la Ciudad, un rectángulo con un rombo; el Baluarte, un cuadrado con un dibujo y un rombo. Los tres son Asentamientos.",
        "Busca también las dos Fortificaciones, Osgiliath y Vados del Isen: un rectángulo gris. No son Asentamientos.",
        "Fíjate en las fronteras: las negras gruesas no se pueden cruzar. Las de color rodean el territorio de una Nación.",
      ],
      why: "Vas a mover las piezas de los dos bandos, así que te conviene llegar bien a todo el mapa.",
      page: "10 a 13",
      art: [
        "town",
        "city",
        "stronghold",
        "fortification",
        "borderFree",
        "borderBlack",
        "borderNation",
      ],
    },
    {
      title: "Los Portadores del Anillo",
      do: ["Coloca la figura de los Portadores del Anillo en Rivendel."],
      why: "Esa figura marca la última posición conocida de la Comunidad. Mientras avanzas oculto, la figura no se mueve del sitio.",
      page: "14 y 36",
      art: ["figBearers"],
    },
    {
      title: "El Marcador de Comunidad",
      do: [
        "Busca arriba a la derecha el marcador numerado del 0 al 12.",
        "Pon la Ficha de Avance en la casilla 0, con el lado «Oculta» hacia arriba.",
        "Pon la Ficha de Corrupción también en el 0.",
      ],
      why: "La Ficha de Avance cuenta cuántas regiones te has alejado de la figura. La de Corrupción mide la carga del Anillo: si llega a 12, pierdes.",
      page: "36 y 37",
      art: ["boardFellowship", "progressHidden", "corruption"],
    },
    {
      title: "Las cartas de los Compañeros",
      do: [
        "Haz un montón con las cartas de Personaje de los siete Compañeros y ponlo en la Casilla de Guía, con Gandalf el Gris encima.",
        "Aparta las de Gollum, Gandalf el Blanco y Aragorn, Heredero de Isildur: entrarán más tarde, si entran.",
      ],
      why: "El de encima es el Guía. Solo funciona su habilidad marcada como «Guía», y siempre tiene que ser uno de los de Nivel más alto.",
      careful:
        "Lee ahora la carta de Gandalf el Gris. Como Guía, después de jugar una carta con un dado de Evento te deja robar otra del mismo mazo. La vas a usar pronto.",
      page: "25 y 37",
      art: ["boardGuide", "cardCharacter"],
    },
    {
      title: "La Casilla de Comunidad",
      do: [
        "Pon las figuras y las fichas de los siete Compañeros en la Casilla de Comunidad: Gandalf el Gris, Trancos, Boromir, Legolas, Gimli, Meriadoc y Peregrin.",
      ],
      why: "Los Compañeros viajan con el Anillo. Pueden caer para reducir el daño de la Búsqueda, o separarse para ayudar en la guerra.",
      careful:
        "La Sombra puede apartar como máximo tantos dados para buscarte como Compañeros haya en la Comunidad.",
      page: "19, 36 y 42",
      art: ["boardFellowship", "companionToken", "figCompanion"],
    },
    {
      title: "Los Anillos Élficos",
      do: [
        "Coloca tus tres fichas de Anillo Élfico en su casilla, con el lado del anillo hacia arriba.",
      ],
      why: "Al empezar una acción tuya, un Anillo Élfico cambia el resultado de uno de tus dados por otro, salvo Voluntad del Oeste. Solo se puede usar uno por turno.",
      careful:
        "Cuando usas uno, pasa a la Sombra, que podrá usarlo una vez. Después sale del juego.",
      page: "21",
      art: ["boardRings", "ringFp", "ringShadow"],
    },
    {
      title: "Los Servidores de la Sombra",
      do: [
        "Aparta las figuras y las cartas de Saruman, el Rey Brujo y Boca de Sauron.",
      ],
      why: "Entran en juego más adelante, con un dado de Alistar y cuando se cumple lo que pide su carta. Cada uno le da a la Sombra un Dado de Acción más desde el turno siguiente. Yo te avisaré cuando aparezcan.",
      page: "19 y 25",
      art: ["figMinion"],
    },
    {
      title: "Las cartas de Evento",
      do: [
        "Baraja por separado tus dos mazos: el de Personaje y el de Estrategia. Se distinguen por el dorso.",
        "Ponlos boca abajo en sus casillas, arriba a la izquierda del tablero.",
        "Deja a mano los dos mazos de la Sombra: la aplicación baraja y roba por el Ojo, y te dirá qué carta juega.",
      ],
      why: "Cada carta sirve para dos cosas: la parte de arriba es un Evento, que cuesta un dado; la de abajo es una Carta de Combate, que se juega en una batalla sin gastar dado.",
      page: "22 y 23",
      art: ["cardBackCharacter", "cardBackStrategy", "cardParts"],
    },
    {
      title: "Las Losetas de Búsqueda",
      do: [
        "Mete las losetas de fondo marrón claro en una taza o una bolsa que no deje ver dentro.",
        "Aparta las de fondo azul y las de fondo rojo: solo entran en juego con Cartas de Evento.",
      ],
      why: "Cada vez que la Sombra encuentra a la Comunidad se saca una loseta al azar, que dice cuánto daño recibes y si te descubren.",
      page: "40",
      art: ["tile1", "tile1Reveal", "tileEye", "tileBlue", "tileRed"],
    },
    {
      title: "Los dados",
      do: [
        "Coge tus cuatro Dados de Acción azules. Los otros dos son para cuando entren Aragorn y Gandalf el Blanco.",
        "Los siete dados rojos de la Sombra los tira la aplicación. Si te gusta verlos en la mesa, colócalos como te diga.",
        "Ten a mano los cinco Dados de Combate, los normales de seis caras. También sirven para la Búsqueda.",
      ],
      why: "Cada dado es una acción. Tú empiezas con cuatro y la Sombra, con siete.",
      page: "18 y 19",
      art: ["dieFpCharacter", "dieShEye", "dieCombat"],
    },
    {
      title: "El Marcador Político",
      do: [
        "Está a la derecha del tablero y tiene cuatro casillas. La última, abajo, es «En Guerra».",
        "Casilla más alejada: Rohan, el Norte, los Elfos y los Enanos.",
        "Segunda casilla: Gondor, y los Hombres del Sur y Hombres del Este.",
        "Tercera casilla, justo antes de «En Guerra»: Sauron e Isengard.",
        "Pon tus Naciones por el lado gris, «pasiva», salvo los Elfos, que empiezan por el lado azul, «activa».",
      ],
      why: "Solo una Nación En Guerra puede atacar, reclutar con dados y entrar en el territorio de otras Naciones.",
      careful:
        "Una Nación pasiva puede avanzar por el Marcador, pero no entrar en la casilla «En Guerra» hasta que se active.",
      page: "14, 34 y 35",
      art: ["boardPolitical", "nationPassive", "nationActive", "nationShadow"],
    },
    {
      title: "Tus Ejércitos",
      do: [
        "Gondor (azul oscuro): Minas Tirith 3 Regulares, 1 Élite y 1 Líder; Dol Amroth 3 Regulares; Osgiliath 2 Regulares; Pelargir 1 Regular.",
        "Rohan (verde oscuro): Edoras 1 Regular y 1 Élite; Vados del Isen 2 Regulares y 1 Líder; Abismo de Helm 1 Regular.",
        "El Norte (azul claro): Bree, La Carroca y La Comarca, 1 Regular en cada una; Valle 1 Regular y 1 Líder; Quebradas del Norte 1 Élite.",
        "Enanos (marrón): Erebor 1 Regular, 2 Élites y 1 Líder; Ered Luin 1 Regular; Colinas de Hierro 1 Regular.",
        "Elfos (verde claro): Puertos Grises 1 Regular, 1 Élite y 1 Líder; Rivendel 2 Élites y 1 Líder; Reino del Bosque 1 Regular, 1 Élite y 1 Líder; Lórien 1 Regular, 2 Élites y 1 Líder.",
        "Guarda a un lado, como refuerzos, las figuras que sobran.",
      ],
      why: "Un Regular aguanta 1 impacto y una Élite, 2. Los Líderes no tiran dados de combate propios, pero te dejan repetir dados que fallan.",
      careful:
        "Tus bajas salen del juego para siempre. Las de la Sombra vuelven a sus refuerzos.",
      page: "9, 16, 17 y 30",
      art: ["figRegular", "figElite", "figLeader"],
    },
    {
      title: "Y los Ejércitos de la Sombra",
      do: [
        "Sauron (rojo): Barad-dûr 4 Regulares, 1 Élite y 1 Nazgûl; Dol Guldur 5 Regulares, 1 Élite y 1 Nazgûl; Minas Morgul 5 Regulares y 1 Nazgûl; Morannon 5 Regulares y 1 Nazgûl.",
        "Sauron, además: Gorgoroth 3 Regulares; Moria, Monte Gundabad y Nurn, 2 Regulares en cada una.",
        "Isengard (amarillo): Orthanc 4 Regulares y 1 Élite; Tierras Brunas del Norte y Tierras Brunas del Sur, 1 Regular en cada una.",
        "Hombres del Sur y Hombres del Este (naranja): Lejano Harad, Cercano Harad y Rhûn del Sur, 3 Regulares y 1 Élite en cada una; Umbar 3 Regulares; Rhûn del Norte 2 Regulares.",
        "Deja a un lado sus refuerzos.",
      ],
      why: "Los Nazgûl son los Líderes de la Sombra, y además vuelan: con un dado de Personaje van a cualquier región, salvo a un Baluarte tuyo que no esté asediado.",
      page: "9, 16, 17 y 24",
      art: ["shRegular", "shElite", "figNazgul"],
    },
    {
      title: "Cómo juega el Ojo",
      do: [
        "El Ojo sigue unos diagramas. La aplicación los recorre y te hace preguntas sobre el tablero.",
        "Responde mirando tu tablero, sin pensar en lo que te conviene. Debajo de cada pregunta tienes «Cómo comprobarlo» y, si la aplicación lo sabe, lo que dice su mapa.",
        "Comprueba de vez en cuando que el «Mapa» y el «Seguimiento del tablero» dicen lo mismo que tu mesa: con ellos, la aplicación responde sola a muchas preguntas.",
      ],
      why: "Cada pregunta busca lo que más le interesa a la Sombra en ese momento. Si entiendes por qué la hace, aprenderás a ver venir sus golpes.",
      careful:
        "El Ojo tiene dos planes: corromper al Portador o conquistar el mapa. Un dado dice con cuál empieza: pulsa «Inicio de la partida».",
    },
  ],
  p1: [
    {
      title: "Fase 1: recuperar los dados",
      do: [
        "Recoge todos los Dados de Acción que usaste el turno pasado, también los que quedaron en la Casilla de Búsqueda.",
        "Si el turno pasado entró en juego Aragorn, Heredero de Isildur, o Gandalf el Blanco, añade un dado por cada uno.",
      ],
      why: "Los dados son tus acciones de este turno.",
      page: "18 y 19",
      art: ["dieFpCharacter", "dieFpMuster", "dieFpEvent"],
    },
    {
      title: "Fase 1: robar cartas",
      do: [
        "Roba una carta de tu mazo de Personaje y otra de tu mazo de Estrategia.",
        "Léelas con calma. Arriba a la derecha está el símbolo del dado con el que se juegan; un dado de Evento sirve para cualquiera.",
        "Si tienes más de seis, descarta boca abajo hasta quedarte con seis.",
      ],
      why: "Seis es el máximo de cartas en la mano, en cualquier momento.",
      careful:
        "Los mazos no se vuelven a barajar: las cartas descartadas no vuelven.",
      page: "18 y 22",
      art: ["cardBackCharacter", "cardBackStrategy", "cardParts"],
      tip: "Guarda las cartas que protegen a la Comunidad y las que reclutan: una carta puede reclutar aunque la Nación no esté En Guerra.",
    },
    {
      title: "Fase 1: ahora el Ojo",
      do: [
        "Pulsa «Fase 1» aquí abajo. La aplicación recupera sus dados y roba por él.",
      ],
      why: "El Ojo guarda sus cartas en secreto: solo verás una cuando la juegue o cuando haya que comprobar si puede jugarla.",
    },
  ],
  p2: [
    {
      title: "Fase 2: ¿declaro la Comunidad?",
      do: [
        "Declarar es decir dónde estás de verdad: mueves la figura hasta tantas regiones como marque la Ficha de Avance, o menos, y la ficha vuelve a 0. Sigues oculta.",
        "Si declaras en una Ciudad o un Baluarte tuyo que el enemigo no controle, te curas 1 punto de Corrupción y esa Nación se activa.",
        "Si la figura está en Morannon o en Minas Morgul en esta fase, puedes entrar en Mordor.",
        "Si no quieres nada de eso, no declares.",
      ],
      why: "La figura solo se mueve cuando declaras o cuando te descubren.",
      example:
        "La figura está en Rivendel y la ficha en el 5: puedes ir por Vados del Bruinen, Acebeda, Moria y Valle Sombrío hasta Lórien, que es un Baluarte tuyo, y curarte 1. Al declarar, pasar por Moria no cuesta ninguna loseta.",
      careful:
        "Solo puedes declarar si la Comunidad está oculta. Si declaras, dímelo aquí abajo para que la aplicación lo apunte.",
      page: "38 y 39",
      art: ["boardFellowship", "progressHidden", "figBearers"],
    },
    {
      title: "Fase 2: ¿cambio de Guía?",
      do: [
        "Al final de esta fase puedes poner de Guía a otro Compañero, siempre que tenga el Nivel más alto de los que quedan en la Comunidad.",
        "Al principio solo pueden serlo Gandalf el Gris y Trancos, los dos de Nivel 3.",
      ],
      why: "Como Guía, Gandalf el Gris te deja robar una carta después de jugar otra con un dado de Evento. Trancos te deja ocultar la Comunidad con cualquier dado.",
      tip: "Con cartas en la mano, deja a Gandalf. Si te acaban de descubrir, pon a Trancos.",
      careful: "Cuando termines, pulsa el botón de la fase siguiente.",
      page: "5, 25 y 37",
      art: ["boardGuide", "cardCharacter"],
    },
  ],
  p3: [
    {
      title: "Fase 3: el Ojo prepara la Búsqueda",
      do: [
        "Pulsa «Fase 3». El Ojo aparta algunos dados en la Casilla de Búsqueda, sin tirarlos.",
      ],
      why: "Cada dado de esa casilla es un dado que tirará cuando muevas la Comunidad, pero también una acción menos para él este turno.",
      careful:
        "Puede apartar como máximo tantos dados como Compañeros haya en la Comunidad, aunque siempre se le permite uno. Si el turno anterior recuperaste algún dado de esa casilla, tiene que poner al menos uno.",
      page: "19",
      art: ["boardHunt", "dieShEye"],
    },
  ],
  p4: [
    {
      title: "Fase 4: tirar los dados",
      do: [
        "Pulsa «Fase 4»: la aplicación tira los dados del Ojo. Los Ojos van a la Casilla de Búsqueda.",
        "Tira tú también tus dados azules y déjalos a la vista, sin cambiarlos.",
        "En cuanto empiece la Fase 5 te preguntaré qué ha salido.",
      ],
      why: "Los dados que hay ahora en la Casilla de Búsqueda son los que te buscarán este turno. En cada búsqueda se tiran cinco como máximo.",
      page: "19 y 41",
      art: ["boardHunt", "dieShEye"],
    },
  ],
  p5: [
    {
      title: "Fase 5: cómo se juega",
      do: [
        "Os vais turnando. Empiezas tú: eliges uno de tus dados, haces una acción y apartas el dado.",
        "Después actúa el Ojo con uno de los suyos, y vuelta a empezar.",
        "Cuando uno se queda sin dados, el otro hace seguidas las acciones que le quedan.",
      ],
      why: "Solo puede pasar quien tenga menos dados sin usar que el otro. Como la Sombra suele tener más, casi siempre podrás pasar tú y no ella.",
      page: "19 y 20",
    },
    {
      title: "Fase 5: qué hace cada dado",
      do: [
        "Personaje (la espada): avanzar u ocultar la Comunidad, separar o mover Compañeros, mover o atacar con un Ejército que tenga un Líder o un Personaje, o jugar una carta de Personaje.",
        "Alistar (el yelmo): avanzar una Nación en el Marcador Político, reclutar con una Nación En Guerra o jugar una carta de Alistar.",
        "Alistar/Ejército: vale como Alistar o como Ejército. Como Ejército mueve dos Ejércitos distintos, ataca con uno o juega una carta de Ejército.",
        "Evento (la palantír): robar una carta o jugar cualquiera de tu mano.",
        "Voluntad del Oeste: vale por cualquiera de los anteriores. También trae a Gandalf el Blanco y a Aragorn, Heredero de Isildur.",
      ],
      why: "El dado tiene dos caras de Personaje y una de cada una de las demás.",
      page: "19 a 21",
      art: [
        "dieFpCharacter",
        "dieFpMuster",
        "dieFpArmyMuster",
        "dieFpEvent",
        "dieFpWest",
      ],
    },
    {
      title: "Fase 5: yo te guío",
      do: [
        "Dime qué ha salido en tus dados.",
        "Te diré qué haría yo con ellos, cómo se hace y por qué. Debajo tienes todo lo demás que permiten las reglas.",
        "Cuando elijas, te llevaré paso a paso.",
      ],
      why: "Yo conozco las reglas y lo que está apuntado en la aplicación, pero no veo tu mesa ni tus cartas. La última palabra la tienes tú.",
    },
  ],
  p6: [
    {
      title: "Fase 6: ¿ha ganado alguien?",
      do: [
        "Mira los Puntos de Victoria: si la Sombra tiene 10 o más, gana. Si no, ganas tú con 4 o más.",
        "Si nadie ha ganado, empieza otro turno con el botón de abajo.",
      ],
      why: "Los puntos solo se miran ahora, al final del turno. Si recuperas una plaza, la Sombra pierde los puntos que le daba.",
      careful:
        "El Anillo no espera: 12 de Corrupción, o llegar a la Grieta del Destino con menos, terminan la partida en el acto.",
      page: "32 y 44",
      art: ["boardVp", "vpFp", "vpShadow"],
    },
  ],
  battle: [
    {
      title: "La batalla, paso 1: las Cartas de Combate",
      do: [
        "Si te atacan en una región con un Baluarte tuyo, decide primero, en cada ronda, si luchas en campo abierto o te encierras en él.",
        "Mira la parte de abajo de tus cartas. Puedes elegir una y ponerla boca abajo. Hazlo antes que el Ojo.",
        "Después deja que la aplicación elija la del Ojo, y enseñadlas a la vez.",
      ],
      why: "Jugar una Carta de Combate no cuesta ningún dado. Al acabar la ronda se descarta.",
      careful:
        "Algunas piden algo especial, en negrita. Además, en el manual elige carta primero quien ataca: que elijas siempre tú antes es una regla del Ojo, para que no juegues con ventaja.",
      page: "23, 29 y 31",
      art: ["cardParts"],
    },
    {
      title: "La batalla: qué carta actúa antes",
      do: [
        "El texto de cada carta dice en qué momento se usa: antes de tirar, al tirar o después.",
        "Si las dos actúan a la vez, mira el número de la esquina inferior izquierda, la iniciativa: primero se aplica la más baja.",
        "Si el número es el mismo, primero se aplica la de quien defiende.",
        "Haz lo que digan las dos y descártalas al final de la ronda.",
      ],
      why: "Importa mucho: una carta que te deja marcharte antes del combate no sirve de nada si la otra actúa primero.",
      example:
        "La Sombra ataca con «El Daño de Durin» (iniciativa 2) y tú juegas «Exploradores» (iniciativa 1). Exploradores va antes: tu Ejército se retira y el ataque especial ya no te alcanza.",
      page: "23, 29 y 30",
      art: ["cardParts"],
    },
    {
      title: "La batalla, paso 2: las tiradas",
      do: [
        "Cada bando tira un dado por unidad de Ejército, con un máximo de 5. Cada 5 o 6 es un impacto.",
        "Después, cada uno repite tantos dados fallados como Liderazgo tenga, con un máximo de 5.",
        "Contra un Baluarte asediado, el atacante solo acierta con 6. Contra una Ciudad o una Fortificación, también, pero solo en la primera ronda.",
      ],
      why: "Un 1 siempre falla y un 6 siempre acierta, digan lo que digan las cartas.",
      page: "29 a 32",
      art: ["dieCombat", "figRegular", "figLeader"],
    },
    {
      title: "La batalla, paso 3: las bajas",
      do: [
        "Por cada impacto recibido, retira un Regular o cambia una Élite por un Regular. Con dos impactos también puedes retirar una Élite.",
        "Primero decide sus bajas quien ataca.",
        "Tus bajas salen del juego. Las de la Sombra vuelven a sus refuerzos.",
      ],
      why: "Cada unidad que te queda es un dado en la ronda siguiente, hasta cinco.",
      careful:
        "Si mueren todas las unidades de un Ejército, caen también sus Líderes y sus Personajes.",
      page: "30",
      art: ["figRegular", "figElite"],
    },
    {
      title: "La batalla, paso 4: seguir, retirarse o encerrarse",
      do: [
        "El atacante decide si sigue otra ronda. Si es el Ojo, lo dice la aplicación.",
        "Si sigue, el defensor puede retirarse a una región libre vecina, o encerrarse en su Baluarte si la región lo tiene.",
        "En un Baluarte asediado caben 5 unidades: las que sobran se retiran, y pueden volver como refuerzos.",
        "Un asalto a un Baluarte dura una sola ronda. Para seguir otra, el atacante tiene que reducir una Élite a Regular.",
        "Al acabar la batalla, comprueba que el Seguimiento dice lo mismo que tu tablero: la Nación atacada se activa y avanza una casilla, y una plaza que cambia de manos da puntos.",
      ],
      why: "Desde dentro de un Baluarte puedes hacer una salida, y un Ejército vecino puede atacar a quien te asedia para socorrerte.",
      careful:
        "Si además conquistan un Asentamiento, su Nación avanza otra casilla.",
      page: "30 a 34",
      art: ["stronghold", "controlShadow"],
    },
  ],
};
// The reminder shown from the second time on, and always with "Solo consejos".
export const BRIEF = {
  setup: {
    title: "Antes de empezar",
    do: [
      "Prepara el tablero con el despliegue del manual.",
      "Pulsa «Inicio de la partida» para tirar la estrategia del Ojo.",
    ],
    page: "14 a 17",
  },
  p1: {
    title: "Fase 1: dados y cartas",
    do: [
      "Recoge tus dados (y uno más por cada personaje que te lo dé).",
      "Roba una carta de cada mazo y descarta hasta quedarte con seis.",
      "Pulsa «Fase 1» para el Ojo.",
    ],
    page: "18",
  },
  p2: {
    title: "Fase 2: la Comunidad",
    do: [
      "Decide si declaras la Comunidad y si cambias de Guía.",
      "Pulsa el botón de la fase siguiente.",
    ],
    page: "37 a 39",
  },
  p3: {
    title: "Fase 3: la Búsqueda",
    do: ["Pulsa «Fase 3»: el Ojo aparta dados para buscarte."],
    page: "19",
  },
  p4: {
    title: "Fase 4: los dados",
    do: ["Pulsa «Fase 4» para los dados del Ojo y tira también los tuyos."],
    page: "19",
  },
  p6: {
    title: "Fase 6: la victoria",
    do: [
      "Compara los Puntos de Victoria: 10 para la Sombra, 4 para ti.",
      "Si nadie ha ganado, empieza el turno siguiente.",
    ],
    page: "44",
  },
  battle: {
    title: "Batalla: recuerda",
    do: [
      "Si defiendes un Baluarte, decide si luchas fuera o te encierras. Después elige tu Carta de Combate, antes que el Ojo.",
      "Un dado por unidad, máximo 5; impacta con 5 o 6. Contra un Baluarte asediado se necesita un 6; contra una Ciudad o una Fortificación, solo en la primera ronda.",
      "Repite fallos según tu Liderazgo, máximo 5.",
      "Quita las bajas y decide si te retiras o te encierras.",
      "Al terminar, comprueba en el Seguimiento los Puntos de Victoria y las Naciones atacadas.",
    ],
    page: "28 a 32",
  },
};
// Ideas explained the first time the game shows them (mentor/story.js has the condition of each).
export const CONCEPTS = {
  planCorruption: {
    title: "El plan del Ojo: la Corrupción",
    do: [
      "El Ojo empieza buscando el Anillo: dará prioridad a sus dados y cartas de Personaje para alcanzar a la Comunidad.",
      "Puede cambiar de plan en la Fase 2.",
    ],
    why: "Con este plan quiere que llegues a 12 de Corrupción.",
    tip: "Avanza con cabeza y mira antes cuántos dados te buscan. Cuando tengas Corrupción, declara la Comunidad en un Baluarte tuyo que te pille de camino, como Lórien.",
  },
  planMilitary: {
    title: "El plan del Ojo: la conquista",
    do: [
      "El Ojo empieza con la guerra: moverá Ejércitos, traerá Servidores y atacará tus Baluartes.",
      "Puede cambiar de plan más adelante.",
    ],
    why: "Con este plan quiere 10 Puntos de Victoria.",
    tip: "Cada turno que aguante un Baluarte tuyo es un turno más para el Anillo. Aprovecha los turnos con pocos dados en la Casilla de Búsqueda para avanzar.",
  },
  revealed: {
    title: "¡Te han descubierto!",
    do: [
      "Mientras la Comunidad esté descubierta no puede avanzar.",
      "Ocúltala con un dado de Personaje. Si el Guía es Trancos, sirve cualquier dado.",
    ],
    why: "Ocultarse cuesta una acción entera, pero ese dado no va a la Casilla de Búsqueda.",
    careful:
      "Una Comunidad descubierta es más vulnerable a ciertas cartas de la Sombra.",
    page: "5, 38 y 39",
    art: ["progressRevealed", "progressHidden", "dieFpCharacter"],
  },
  fpWar: {
    title: "Ya tienes una Nación En Guerra",
    do: [
      "Ahora puedes reclutar en sus Asentamientos con los dados de Alistar.",
      "Sus Ejércitos ya pueden atacar y entrar en el territorio de otras Naciones.",
    ],
    why: "Hasta ahora sus tropas solo podían defenderse y moverse por regiones sin dueño o por su propio territorio.",
    careful:
      "Con un dado no se puede reclutar en un Asentamiento conquistado ni en un Baluarte asediado.",
    page: "26 y 35",
    art: ["boardPolitical", "dieFpMuster"],
  },
  attack: {
    title: "Tu primer ataque",
    do: [
      "Elige un Ejército tuyo y una región vecina con tropas de la Sombra. Con una frontera negra en medio no se puede.",
      "Decide quién ataca. Puedes dividir el Ejército y dejar una parte sin luchar, la retaguardia. Cada parte necesita al menos una unidad.",
      "Reparte a tus Líderes y Compañeros entre las dos partes. Si atacas con un dado de Personaje, tiene que ir alguno con los que atacan.",
      "Las figuras de una Nación que no esté En Guerra se quedan a la fuerza en la retaguardia.",
    ],
    why: "La retaguardia no lucha ni sufre bajas, y no avanza aunque ganes. Sirve para no dejar vacía una plaza tuya.",
    example:
      "En Rivendel tienes 3 Élites y 1 Líder. Si atacas con 2 Élites y el Líder, tiras 2 dados y la tercera Élite sigue guardando Rivendel. Con las 3 tirarías 3, pero si ganas y avanzan todas, Rivendel se queda vacío.",
    careful:
      "Tus Líderes nunca pueden quedarse solos en una región: si se van todas las unidades, se van con ellas.",
    page: "27, 28 y 29",
    art: ["figRegular", "figElite", "figLeader"],
  },
  siege: {
    title: "Cómo funciona un asedio",
    do: [
      "Los que defienden están encerrados: si no caben en la región, ponlos en la Casilla de Baluarte. Dentro caben 5 unidades y todos los Líderes. Las que sobran se retiran y pueden volver como refuerzos.",
      "El otro Ejército está en la región. El Baluarte sigue siendo de quien lo defiende: no hay puntos todavía.",
      "Para asaltarlo, quien asedia gasta un dado como en cualquier ataque. Solo acierta con 6, y el asalto dura una ronda. Para luchar otra tiene que cambiar una de sus Élites por un Regular.",
      "Los de dentro aciertan con 5 o 6, como siempre.",
    ],
    why: "Un Baluarte asediado puede aguantar varios turnos, y mientras tanto ese Ejército no va a ningún otro sitio.",
    tip: "Si el asediado eres tú, puedes atacar desde dentro (una salida: los dos aciertan con 5 o 6) o socorrerlo atacando a quien asedia desde una región vecina.",
    careful:
      "Desde dentro no te puedes retirar, y con un dado no se recluta en un Baluarte asediado. El asedio acaba si el que asedia se va o si uno de los dos se queda sin tropas.",
    page: "26, 31 y 32",
    art: ["siegeYes", "stronghold", "dieCombat"],
  },
  lost: {
    title: "La Sombra ha conquistado una plaza",
    do: [
      "Pon en la región un Indicador de Control de la Sombra.",
      "Sube su indicador en el Marcador de Puntos de Victoria: 1 por una Ciudad, 2 por un Baluarte. Una Villa no da puntos.",
      "Avanza una casilla la Nación que ha perdido la plaza, además de la que haya avanzado porque la atacaron.",
      "Comprueba que el Seguimiento dice lo mismo.",
    ],
    why: "Mientras la tenga la Sombra no puedes reclutar ahí, ni usarla para avanzar en el Marcador Político.",
    example:
      "La Sombra ataca Valle y la toma. El Norte se activa y avanza dos casillas: una por el ataque y otra por perder la Ciudad.",
    tip: "Si la recuperas, quita el Indicador de Control y resta esos puntos a la Sombra. Comprueba que el Seguimiento también los resta.",
    page: "32 a 35",
    art: ["controlShadow", "vpShadow", "boardVp"],
  },
  taken: {
    title: "¡Has conquistado una plaza!",
    do: [
      "Pon en la región un Indicador de Control de los Pueblos Libres.",
      "Sube tu indicador en el Marcador de Puntos de Victoria: 1 por una Ciudad, 2 por un Baluarte.",
      "Deja tropas dentro: si se queda vacía, a la Sombra le basta con entrar para recuperarla.",
    ],
    why: "Con 4 puntos al final de un turno ganas, siempre que la Sombra no llegue a 10. Son dos Baluartes.",
    careful:
      "Si la Sombra la recupera, pierdes los puntos. Comprueba que el Seguimiento también los resta.",
    page: "32, 33 y 44",
    art: ["controlFp", "vpFp", "boardVp"],
  },
  newGuide: {
    title: "Cambia el Guía",
    do: [
      "Retira la carta del Guía anterior del montón si ha dejado la Comunidad: déjala sobre la mesa si sigue en el mapa.",
      "El nuevo Guía tiene que ser uno de los que tengan el Nivel más alto de los que quedan. Pon su carta arriba.",
      "Lee su habilidad de Guía: es la que vale desde ahora. La del anterior deja de contar.",
    ],
    why: "Cada Guía ayuda de una forma: unos protegen mejor del daño y otros te ayudan a esconderte.",
    tip: "Al final de la Fase 2 de cada turno puedes cambiarlo por otro del mismo Nivel. Si se van todos, el Guía será Gollum.",
    page: "37, 39 y 42",
    art: ["boardGuide", "cardCharacter"],
  },
  gandalfReady: {
    title: "Ya puede volver Gandalf, el Blanco",
    do: [
      "Guarda el primer dado de Voluntad del Oeste que te salga.",
      "Cuando lo tengas, te ofreceré la acción «Traer a Gandalf el Blanco».",
    ],
    why: "Puede entrar porque Gandalf el Gris ya no está en la Comunidad y ha aparecido algún Servidor. Te da un Dado de Acción más en cada turno.",
    tip: "Cuanto antes llegue, más turnos tendrás ese dado.",
    page: "19 y 25",
    art: ["dieFpWest", "figCompanion"],
  },
  gandalfWhite: {
    title: "Ha llegado Gandalf el Blanco",
    do: [
      "Desde el turno que viene tira un dado más.",
      "Llévalo con un Ejército: aporta su Liderazgo, que está en su carta.",
      "Al empezar una batalla en la que participe puedes renunciar a su Liderazgo para anular todo el de los Nazgûl, también el del Rey Brujo, hasta que termine.",
    ],
    why: "Es tu mejor defensa contra un Ejército cargado de Nazgûl: sin Liderazgo no repiten dados.",
    tip: "Si se mueve solo o con un Hobbit, cuenta como de Nivel 4, pero solo para moverse.",
    careful: "Si cae en una batalla, pierdes también su dado.",
    page: "19 y 25",
    art: ["dieFpWest", "figCompanion", "nazgulYes"],
  },
  aragorn: {
    title: "Aragorn es ya el Heredero de Isildur",
    do: [
      "Desde el turno que viene tira un dado más.",
      "Lee su carta nueva: sustituye a la de Trancos.",
    ],
    why: "Un dado más en cada turno es una acción más para el resto de la partida.",
    careful: "Si cae en una batalla, pierdes también su dado.",
    page: "8 y 19",
    art: ["dieFpWest", "figCompanion"],
  },
  minion: {
    title: "Ha llegado un Servidor de la Sombra",
    do: [
      "Desde el turno que viene el Ojo tirará un dado más.",
      "Lee su carta para saber qué hace.",
    ],
    why: "Hay algo bueno: desde que entra en juego el primer Servidor, aunque después muera, ya puedes traer a Gandalf el Blanco con un dado de Voluntad del Oeste. Eso sí: Gandalf el Gris tiene que haber dejado la Comunidad o haber sido eliminado.",
    page: "19 y 25",
    art: ["figMinion", "dieFpWest"],
  },
  corruption: {
    title: "Cuidado con la Corrupción",
    do: [
      "Llevas la mitad del camino hacia los 12 puntos.",
      "Cúrate: declara la Comunidad en una Ciudad o un Baluarte tuyo en la Fase 2. Si te quedas allí, puedes volver a hacerlo cada turno.",
      "Cuando recibas daño, puedes perder a un Compañero en vez de sumar toda la Corrupción.",
    ],
    why: "Dentro de Mordor sacarás una loseta en cada paso, sin tirada que te salve.",
    page: "39, 42 y 43",
    art: ["corruption", "boardFellowship"],
    tip: "Intenta entrar en Mordor con la Corrupción lo más baja que puedas.",
  },
  mordor: {
    title: "Has entrado en Mordor",
    do: [
      "Pasa la figura a la primera casilla del Marcador de Mordor. Te quedan 5 pasos hasta la Grieta del Destino.",
      "Vuelve a meter en la bolsa las losetas de Ojo que hayan salido, y añade las especiales, azules y rojas, que estén en juego.",
      "Cada turno, avanza, u oculta la Comunidad si la descubren.",
    ],
    why: "Aquí no hay tirada: cada paso saca una loseta. Si un turno no intentas ni avanzar ni ocultarte, sumas 1 de Corrupción.",
    careful:
      "Un Ojo hace tanto daño como dados haya en la Casilla de Búsqueda, contando los tuyos. Ya no puedes separar Compañeros, pero sí perderlos para reducir el daño.",
    page: "43",
    art: ["boardMordor", "tileEye", "tileRed"],
  },
  gollum: {
    title: "Gollum es ahora el Guía",
    do: [
      "Pon su carta en la Casilla de Guía y léela: cambia la forma de resolver algunas losetas.",
    ],
    why: "Sin Compañeros ya no puedes sufrir bajas para reducir el daño. A cambio, la Sombra solo puede apartar un dado en la Fase 3.",
    page: "5, 19 y 37",
    art: ["boardGuide"],
  },
  shadowVP: {
    title: "La Sombra se acerca a la victoria",
    do: [
      "Cuenta cuántos puntos le faltan para 10 y qué plazas puede tomar: un Baluarte son 2; una Ciudad, 1.",
      "Recuerda que se cuentan al final del turno, en la Fase 6.",
    ],
    why: "Si recuperas una plaza tuya, la Sombra pierde los puntos que le daba.",
    page: "32 y 44",
    art: ["boardVp", "vpShadow"],
    tip: "Encierra a tus tropas en los Baluartes que pueda atacar, o acelera hacia la Grieta del Destino. Conviene elegir una de las dos cosas.",
  },
  tableCard: {
    title: "El Ojo tiene una carta sobre la mesa",
    do: [
      "Lee la carta: su efecto dura mientras siga ahí.",
      "Mira si dice cómo se descarta.",
    ],
    why: "Las cartas que ponen «Juégala sobre la mesa» se quedan en juego hasta que se cumple lo que las descarta.",
    page: "22",
    art: ["cardShadow"],
  },
  shadowRing: {
    title: "La Sombra tiene un Anillo Élfico",
    do: [
      "El Ojo podrá usarlo una vez para cambiar uno de sus dados.",
      "Después sale del juego.",
    ],
    why: "Es el precio de haberlo usado tú. La aplicación decide cuándo lo gasta.",
    page: "21",
    art: ["ringShadow"],
  },
};
