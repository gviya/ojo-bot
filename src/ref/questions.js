// The flowchart questions in plain words: what to ask the player instead of the box's statement, what to look at on the
// board, an example, why the bot wants to know, and which step-by-step helper (ref/helpers.js) can work it out.
// The diagrams and the trail keep the original text. Data only; ui/questions.js renders it.
// `art` lists ids of art/index.js: the component to look at, or what a Yes and a No look like on the map.
// Keys: the exact text of the prompt, or "PAGE.node" where two boxes share a text ("Se cumple ALGUNA condición:").
// test/check.js fails a key that no box or prompt has, and a decision box without an entry.
// Every `ask` keeps the Yes and No of the original statement. "Tú" is always the Free Peoples player.
// In any text, *term* marks a glossary term (rendered as a tooltip link).
const THREAT_LOOK =
  "*Amenaza*: un Ejército tuyo, fuera de tus Baluartes, a 1 o 2 regiones de un Baluarte de la Sombra y con más *valor* que su *guarnición*. Solo cuentan tus Naciones En Guerra, o las activas a una casilla de En Guerra.";
const EXPOSED_LOOK =
  "*Expuesto*: un Baluarte tuyo, o una Ciudad tuya de una Nación activa o En Guerra, sin ningún Ejército dentro, al que la Sombra puede llegar sin encontrarse con ninguno de tus Ejércitos.";
const MOBILE_LOOK =
  "*Móvil*: un Ejército de la Sombra que puede acercarse a su *objetivo* y que tiene fuerza para tomarlo: 10 unidades, o un *valor* igual o mayor que el de cada Ejército tuyo que se encontrará.";
const TARGET_LOOK =
  "*Objetivo*: casi siempre, el Baluarte tuyo más cercano a ese Ejército o la Ciudad más cercana de una Nación activa o En Guerra.";

export const QUESTIONS = {
  // ---- Threats (the first column of Phase 5, and the top of the Army page)
  "Sombra *bajo amenaza* o Pueblos Libres *expuestos*": {
    ask: "¿Pones en peligro algún Baluarte de la Sombra, o has dejado algún *objetivo* vacío y con el camino libre?",
    look: [THREAT_LOOK, EXPOSED_LOOK, "Basta con una de las dos cosas."],
    example:
      "Tu Ejército de Gondor está en Osgiliath, a 2 regiones de Minas Morgul. Si Gondor está En Guerra y tu Ejército vale 14 contra una *guarnición* que vale 12, responde Sí.",
    why: "Antes de atacar, el Ojo se asegura de no perder sus propios Baluartes: dos bastan para que ganes por Puntos de Victoria. Y una plaza vacía es un regalo que no deja pasar.",
    helper: ["threat", "exposed"],
    art: ["threatYes", "exposedYes"],
  },
  "Existe una *amenaza*": {
    ask: "¿Hay un Ejército tuyo que ponga en peligro un Baluarte de la Sombra?",
    look: [THREAT_LOOK],
    example:
      "Tu Ejército de Rohan en los Vados del Isen está junto a Orthanc. Si Rohan está En Guerra y tu Ejército vale más que la *guarnición* de Orthanc, responde Sí.",
    why: "Defender va primero: si no lo hace ahora, en tu próxima acción puedes atacar el Baluarte.",
    helper: ["threat"],
    art: ["threatYes", "threatNo"],
  },
  "Un Baluarte está *bajo amenaza* y puede reclutar": {
    ask: "¿Hay un Baluarte de la Sombra en peligro donde el Ojo pueda reclutar ahora mismo?",
    look: [
      THREAT_LOOK,
      "Puede reclutar si la Nación del Baluarte está En Guerra, el Baluarte no está asediado ni capturado y quedan figuras en los refuerzos.",
    ],
    example:
      "Amenazas Orthanc desde los Vados del Isen, Isengard está En Guerra y Orthanc no está asediado: responde Sí.",
    why: "Reclutar dentro del Baluarte es la forma más rápida de que deje de estar en peligro.",
    helper: ["threat"],
    art: ["threatYes", "recruitYes", "recruitNo"],
  },
  "Ejército *móvil* *adyacente* a la *amenaza*": {
    ask: "¿Hay un Ejército de la Sombra junto a ese Ejército tuyo, con fuerza suficiente para atacarlo?",
    look: [
      "Mira solo las regiones que tocan la de tu Ejército (el que crea la *amenaza*).",
      MOBILE_LOOK,
    ],
    example:
      "Tu Ejército amenaza Minas Morgul desde Osgiliath y hay 10 unidades de Sauron en Ithilien del Sur: responde Sí.",
    why: "La mejor defensa es quitar de en medio al Ejército que amenaza.",
    helper: ["mobile", "aggressive"],
    art: ["aggressiveYes", "aggressiveNo"],
  },
  "Un movimiento puede crear un Ejército *móvil* *adyacente* a la *amenaza*": {
    ask: "Con un solo movimiento, ¿puede el Ojo juntar tropas al lado de tu Ejército hasta tener fuerza para atacarlo?",
    look: [
      "Busca dos grupos de la Sombra que puedan unirse en una región que toque la de tu Ejército.",
      MOBILE_LOOK,
      "Como máximo, 10 unidades en una región.",
    ],
    example:
      "Hay 5 unidades en Minas Morgul y 5 en Ithilien del Sur; tu Ejército está en Osgiliath. Juntas en Ithilien del Sur son 10: responde Sí.",
    why: "Si todavía no puede atacar, prepara el ataque para la acción siguiente.",
    helper: ["mobile"],
    art: ["mergeYes", "mergeNo"],
  },
  "Es posible formar un Ejército *móvil* *adyacente* a la *amenaza*": {
    ask: "¿Puede el Ojo mover tropas ahora y dejar, al lado de tu Ejército, un grupo con fuerza para atacarlo?",
    look: [
      "Con un dado de Ejército puede mover dos Ejércitos distintos (regla 9): cuéntalos juntos.",
      MOBILE_LOOK,
    ],
    example:
      "Tu Ejército está en Osgiliath. Un movimiento trae 5 unidades desde Minas Morgul a Ithilien del Sur y otro, 5 desde el Oeste de Harondor: juntas son 10, responde Sí.",
    why: "Si todavía no puede atacar, prepara el ataque para la acción siguiente.",
    helper: ["mobile"],
    art: ["mergeYes", "mergeNo"],
  },
  "Un movimiento puede aumentar el *valor* de la *guarnición* del Baluarte *bajo amenaza*":
    {
      ask: "Con un movimiento, ¿puede el Ojo meter tropas o Nazgûl en el Baluarte que pones en peligro?",
      look: [
        "Mira si hay tropas de la Sombra en una región que toque el Baluarte.",
        "Un Nazgûl o un Servidor que vaya solo cuenta únicamente si el Ojo tiene un dado de Personaje (regla 10).",
        "Un Baluarte asediado no admite tropas por movimiento normal.",
      ],
      example:
        "Amenazas Minas Morgul y hay 3 Regulares en Gorgoroth, que es *adyacente*: responde Sí.",
      why: "Si no puede quitarte de en medio, refuerza el Baluarte para que tu ataque no salga a cuenta.",
      helper: ["threat"],
      art: ["garrisonYes"],
    },
  "Es posible mover un Ejército para aumentar el *valor* de la *guarnición* del Baluarte *bajo amenaza*":
    {
      ask: "¿Puede mover el Ojo algún Ejército hasta dentro del Baluarte que pones en peligro?",
      look: [
        "Mira si hay tropas de la Sombra en una región que toque el Baluarte.",
        "Al moverlas no debe quedar otro Baluarte en peligro (regla 4).",
      ],
      example:
        "Amenazas Minas Morgul y hay 3 Regulares en Gorgoroth, que es *adyacente*: responde Sí.",
      why: "Si no puede quitarte de en medio, refuerza el Baluarte para que tu ataque no salga a cuenta.",
      helper: ["threat"],
      art: ["garrisonYes"],
    },
  "La ruta de un Ejército *móvil* a su *objetivo* más cercano lo lleva hacia la *amenaza*":
    {
      ask: "¿Hay un Ejército fuerte de la Sombra cuyo camino hacia su *objetivo* lo acerque también a ese Ejército tuyo?",
      look: [
        MOBILE_LOOK,
        TARGET_LOOK,
        "Si al dar el primer paso queda más cerca del Ejército que amenaza, responde Sí.",
      ],
      example:
        "Un Ejército de 10 unidades en Gorgoroth va hacia Minas Tirith y tu Ejército amenaza Minas Morgul desde Osgiliath: va en esa dirección, responde Sí.",
      why: "Así aprovecha el mismo movimiento para avanzar y para defenderse.",
      helper: ["mobile"],
      art: ["mobileYes", "mobileNo"],
    },
  "El *objetivo* más cercano de un Ejército *móvil* lo lleva hacia la causa de la *amenaza*":
    {
      ask: "¿Hay un Ejército fuerte de la Sombra cuyo camino hacia su *objetivo* lo acerque también a ese Ejército tuyo?",
      look: [
        MOBILE_LOOK,
        TARGET_LOOK,
        "Si al dar el primer paso queda más cerca del Ejército que amenaza, responde Sí.",
      ],
      example:
        "Un Ejército de 10 unidades en Gorgoroth va hacia Minas Tirith y tu Ejército amenaza Minas Morgul desde Osgiliath: responde Sí.",
      why: "Así aprovecha el mismo movimiento para avanzar y para defenderse.",
      helper: ["mobile"],
      art: ["mobileYes", "mobileNo"],
    },
  "El Baluarte *bajo amenaza* es válido para reclutar": {
    ask: "¿Puede reclutar el Ojo ahora mismo en el Baluarte que pones en peligro?",
    look: [
      "Su Nación tiene que estar En Guerra.",
      "El Baluarte no puede estar asediado ni capturado.",
      "Deben quedar figuras de esa Nación en los refuerzos.",
    ],
    example:
      "Amenazas Dol Guldur, Sauron está En Guerra y no lo asedias: responde Sí.",
    why: "Reclutar dentro del Baluarte es la forma más rápida de que deje de estar en peligro.",
    art: ["recruitYes", "recruitNo"],
  },
  "La *amenaza* asedia un Baluarte de la Sombra que puede aprovechar más Liderazgo":
    {
      ask: "¿Estás asediando un Baluarte de la Sombra cuyos defensores tienen poco Liderazgo?",
      look: [
        "Responde Sí si tu Ejército asedia el Baluarte y dentro hay menos Liderazgo que unidades, y menos de 5.",
        "Cada Nazgûl suma 1 de Liderazgo; el Rey Brujo, 2.",
      ],
      example:
        "Asedias Dol Guldur, con 4 unidades y 1 Nazgûl dentro: caben 3 puntos más de Liderazgo, responde Sí.",
      why: "Los Nazgûl vuelan hasta el Baluarte asediado y le dan repeticiones de tirada.",
      art: ["recruitNo", "figNazgul"],
    },
  "Puede mover hacia un *expuesto*": {
    ask: "¿Puede un Ejército de la Sombra acercarse ahora a ese *objetivo* que has dejado vacío?",
    look: [
      EXPOSED_LOOK,
      "El Ejército más cercano debe poder dar un paso hacia él: su Nación está En Guerra, o el paso no sale de sus fronteras.",
      "Si se mueve, no debe quedar un Baluarte de la Sombra en peligro (regla 4).",
    ],
    example:
      "Pelargir está vacía, Gondor está activa y hay tropas de los Hombres del Sur En Guerra camino de allí: responde Sí.",
    why: "Con una sola unidad se queda una Ciudad (1 Punto de Victoria) o un Baluarte (2).",
    helper: ["exposed"],
    art: ["exposedYes", "exposedNo"],
  },
  "Existe un *objetivo* *expuesto*": {
    ask: "¿Hay algún *objetivo* sin defensa y con el camino libre para la Sombra?",
    look: [EXPOSED_LOOK],
    example:
      "Pelargir está vacía, Gondor está activa y no tienes tropas entre ella y el Ejército de la Sombra más cercano: responde Sí.",
    why: "Con una sola unidad se queda una Ciudad (1 Punto de Victoria) o un Baluarte (2).",
    helper: ["exposed"],
    art: ["exposedYes", "exposedNo"],
  },
  // ---- The Fellowship, the Nazgûl and the minions
  "Cartas de Personaje > 0 y se cumple ALGUNA condición:": {
    ask: "¿Tiene el Ojo alguna carta de Personaje y, además, se cumple una de estas cosas?",
    look: [
      "Cuenta las cartas con el dorso de Personaje que tiene en la mano: con una basta.",
    ],
    example:
      "Tiene 2 cartas con el dorso de Personaje y la Comunidad está descubierta: responde Sí. Si todas sus cartas son de Estrategia, responde No.",
    why: "Las cartas de Personaje castigan sobre todo a la Comunidad, y ahora es cuando más daño hacen.",
    art: ["cardBackShadowCharacter", "progressRevealed", "boardMordor"],
  },
  "Cartas de Personaje > 0 (la Comunidad está en el Marcador de Mordor o descubierta)":
    {
      ask: "¿Tiene el Ojo alguna carta de Personaje en la mano?",
      look: ["Mira los dorsos de sus cartas: con una de Personaje basta."],
      example: "Tiene 3 cartas y una lleva el dorso de Personaje: responde Sí.",
      why: "La Comunidad está en Mordor o descubierta, que es cuando esas cartas hacen más daño.",
      art: ["cardBackShadowCharacter", "cardBackShadowStrategy"],
    },
  "La Comunidad está en el Marcador de Mordor o descubierta": {
    ask: "¿Está la Comunidad en el Marcador de Mordor, o descubierta?",
    look: [
      "Descubierta: la Ficha de Avance muestra su lado «Descubierta».",
      "En Mordor: la figura de los Portadores del Anillo está en los círculos de Gorgoroth.",
    ],
    example:
      "La Ficha de Avance muestra el lado rojo: está descubierta, responde Sí. Muestra el lado azul y la figura sigue en el mapa: responde No.",
    why: "Es cuando las cartas del Ojo hacen más daño a los Portadores del Anillo.",
    art: ["progressRevealed", "progressHidden", "boardMordor"],
  },
  "La Comunidad está en una región sin Nazgûl a la que pueden mover los Nazgûl":
    {
      ask: "¿Está la Comunidad en una región del mapa donde no hay ningún Nazgûl, y pueden volar hasta allí?",
      look: [
        "Mira la región donde está la figura de los Portadores del Anillo, no su Avance.",
        "Los Nazgûl vuelan a cualquier sitio, salvo a un Baluarte tuyo que la Sombra no esté asediando.",
        "En el Marcador de Mordor no pueden entrar: responde No.",
      ],
      example:
        "La figura está en Rivendel, que es un Baluarte tuyo: los Nazgûl no pueden ir, responde No. Si está en Acebeda y no hay ninguno allí, responde Sí.",
      why: "Un Nazgûl en la región de la Comunidad le da a la Búsqueda una repetición de tirada.",
      art: ["nazgulYes", "nazgulNo"],
    },
  "No hay Nazgûl en la región de la Comunidad y pueden mover allí": {
    ask: "¿Está la Comunidad en una región sin ningún Nazgûl, a la que puedan volar?",
    look: [
      "Mira la región donde está la figura de los Portadores del Anillo, no su Avance.",
      "Los Nazgûl vuelan a cualquier sitio, salvo a un Baluarte tuyo que la Sombra no esté asediando.",
      "En el Marcador de Mordor no pueden entrar: responde No.",
    ],
    example:
      "La figura está en Puerta de los Trasgos y no hay ningún Nazgûl allí: responde Sí.",
    why: "Un Nazgûl en la región de la Comunidad le da a la Búsqueda una repetición de tirada.",
    art: ["nazgulYes", "nazgulNo"],
  },
  "El Rey Brujo está en juego y no está en un Ejército *móvil*": {
    ask: "¿Está el Rey Brujo en el tablero, pero solo o con un Ejército que no tiene fuerza para avanzar?",
    look: [
      "Si todavía no se ha reclutado, o ha sido eliminado, responde No.",
      MOBILE_LOOK,
    ],
    example:
      "El Rey Brujo está en Minas Morgul con 2 Regulares, y un Ejército de 10 unidades espera en Ithilien del Norte: responde Sí.",
    why: "El Rey Brujo vale mucho en batalla; el Ojo quiere tenerlo siempre con un Ejército que pueda atacar.",
    helper: ["mobile"],
    art: ["figMinion", "mobileYes", "mobileNo"],
  },
  "El Rey Brujo no está en un Ejército *móvil* y puede unirse a uno o crearlo":
    {
      ask: "¿Está el Rey Brujo fuera de un Ejército fuerte, y hay alguno al que pueda unirse (o que pase a ser fuerte con él)?",
      look: [
        MOBILE_LOOK,
        "Vuela como un Nazgûl: llega a cualquier región salvo a un Baluarte tuyo que la Sombra no asedie.",
        "Si no está en juego, responde No.",
      ],
      example:
        "Está solo en Minas Morgul y hay 10 unidades en Ithilien del Norte: responde Sí.",
      why: "El Rey Brujo vale mucho en batalla; el Ojo quiere tenerlo siempre con un Ejército que pueda atacar.",
      helper: ["mobile"],
      art: ["figMinion", "mobileYes", "mobileNo"],
    },
  "Hay Nazgûl fuera de un Ejército *móvil* que pueden unirse a uno o crearlo": {
    ask: "¿Hay algún Nazgûl que no esté con un Ejército fuerte y pueda unirse a uno (o hacerlo fuerte con su Liderazgo)?",
    look: [
      "Aquí «Nazgûl» no incluye al Rey Brujo (regla 26).",
      MOBILE_LOOK,
      "Solo sirve si ese Ejército tiene menos Liderazgo que unidades, y menos de 5.",
    ],
    example:
      "Hay un Nazgûl en Dol Guldur y un Ejército de 10 unidades sin Líderes en Ithilien del Norte: responde Sí.",
    why: "Sin Nazgûl, un Ejército de la Sombra no repite tiradas ni puede moverse con dados de Personaje.",
    helper: ["mobile"],
    art: ["figNazgul", "mobileYes", "mobileNo"],
  },
  "Boca de Sauron no está en un Ejército *móvil*": {
    ask: "¿Está Boca de Sauron en el tablero, pero fuera de un Ejército con fuerza para avanzar?",
    look: [
      "Si no está en juego, responde No.",
      MOBILE_LOOK,
      "Se mueve hasta 3 regiones si va solo.",
    ],
    example:
      "Está solo en Morannon, y el Ejército más cercano con fuerza para avanzar está en Dagorlad: responde Sí.",
    why: "El Ojo quiere que su Liderazgo acompañe a un Ejército que vaya a pelear.",
    helper: ["mobile"],
    art: ["figMinion", "mobileYes", "mobileNo"],
  },
  "Nazgûl o Rey Brujo en juego": {
    ask: "¿Hay en el tablero algún Nazgûl, o el Rey Brujo?",
    look: [
      "Al empezar la partida hay cuatro Nazgûl: casi siempre es Sí.",
      "Solo es No si los has eliminado a todos.",
    ],
    example:
      "Has eliminado dos Nazgûl, pero quedan otros dos en el mapa: responde Sí.",
    why: "Si no hay ninguno que mover, el dado de Personaje se aprovecha mejor con una carta.",
    art: ["figNazgul"],
  },
  "Se ha reclutado al Rey Brujo": {
    ask: "En esta misma acción, ¿acaba de entrar en juego el Rey Brujo?",
    look: [
      "Sí: lo has colocado ahora mismo en el tablero con un dado de Alistar.",
      "No: ya estaba en juego y solo lo has movido.",
    ],
    example:
      "El Ojo ha gastado un dado de Alistar y acabas de colocar su figura: responde Sí.",
    why: "Reclutarlo gasta el dado entero; moverlo permite mover también a los Nazgûl.",
    art: ["dieShMuster", "figMinion"],
  },
  "Se ha usado el dado": {
    ask: "¿Ha movido el Ojo alguna figura con este dado?",
    look: [
      "Sí: ha movido al Rey Brujo, a los Nazgûl o a Boca de Sauron.",
      "No: ninguno tenía a dónde ir.",
    ],
    example:
      "Has volado un Nazgûl de Dol Guldur a Minas Morgul: responde Sí. No se ha movido ninguna figura: responde No.",
    why: "Si el dado sigue libre, el Ojo lo usa para jugar o robar una carta.",
    art: ["dieShCharacter", "figNazgul"],
  },
  "Se cumplen las condiciones para reclutar un Servidor": {
    ask: "¿Puede entrar en juego ahora Saruman, el Rey Brujo o Boca de Sauron?",
    look: [
      "Saruman: Isengard está En Guerra y la Sombra controla Orthanc.",
      "Rey Brujo: Sauron y al menos una de tus Naciones están En Guerra.",
      "Boca de Sauron: todas tus Naciones están En Guerra, o la Comunidad está en el Marcador de Mordor.",
      "Uno que ya está en juego, o que has eliminado, no cuenta.",
    ],
    example:
      "Isengard está En Guerra, Orthanc sigue siendo de la Sombra y Saruman no ha entrado: responde Sí.",
    why: "Cada Servidor le da a la Sombra un Dado de Acción más todos los turnos.",
    art: ["figMinion", "atWarYes", "atWarNo"],
  },
  "Puede reclutar un Servidor": {
    ask: "¿Puede entrar en juego ahora Saruman, el Rey Brujo o Boca de Sauron?",
    look: [
      "Saruman: Isengard está En Guerra y la Sombra controla Orthanc.",
      "Rey Brujo: Sauron y al menos una de tus Naciones están En Guerra.",
      "Boca de Sauron: todas tus Naciones están En Guerra, o la Comunidad está en el Marcador de Mordor.",
      "Uno que ya está en juego, o que has eliminado, no cuenta.",
    ],
    example:
      "Isengard está En Guerra, Orthanc sigue siendo de la Sombra y Saruman no ha entrado: responde Sí.",
    why: "Cada Servidor le da a la Sombra un Dado de Acción más todos los turnos.",
    art: ["figMinion", "atWarYes", "atWarNo"],
  },
  "Los Hombres del Sur y Hombres del Este no están En Guerra": {
    ask: "¿Siguen sin estar En Guerra los Hombres del Sur y Hombres del Este?",
    look: [
      "Mira su Ficha Política: responde Sí si no ha llegado a la última casilla del Marcador Político.",
    ],
    example:
      "Su ficha está en la tercera casilla, justo antes de «En Guerra»: responde Sí.",
    why: "Una Nación que no está En Guerra no ataca ni recluta con dados: el Ojo la moviliza pronto.",
    art: ["atWarNo", "atWarYes"],
  },
  "Los Hombres del Sur y Hombres del Este no están En Guerra o no se ha reclutado ninguna facción":
    {
      ask: "¿Siguen sin estar En Guerra los Hombres del Sur y Hombres del Este, o no ha entrado todavía ninguna facción de la Sombra?",
      look: ["Con una de las dos cosas basta."],
      example:
        "Ya están En Guerra, pero no ha entrado ninguna facción de la Sombra: responde Sí.",
      why: "Movilizar Naciones y facciones le da a la Sombra más tropas y más dados.",
      art: ["atWarNo", "atWarYes"],
    },
  "MU.notWar": {
    ask: "¿Se cumple alguna de estas cosas?",
    look: [
      "Las Naciones de la Sombra son Isengard, Sauron y los Hombres del Sur y Hombres del Este. Están En Guerra en la última casilla del Marcador Político.",
    ],
    example:
      "La ficha de los Hombres del Sur y Hombres del Este está una casilla antes de «En Guerra»: con esa línea basta, responde Sí.",
    why: "Una Nación que no está En Guerra no ataca ni recluta con dados: el Ojo las moviliza antes de reclutar.",
    art: ["atWarNo", "atWarYes"],
  },
  "Se cumplen TODAS las condiciones:": {
    ask: "¿Se cumplen todas estas cosas a la vez?",
    look: [
      "El dado de Voluntad del Oeste tiene que ser uno tuyo de este turno, todavía sin usar.",
      "Si falla una sola, responde No.",
    ],
    example:
      "Tienes un dado de Voluntad del Oeste sin usar, pero Saruman ya ha entrado en juego: falla una, responde No.",
    why: "Un Servidor en juego te permite traer a Gandalf el Blanco con ese dado. El Ojo espera a que lo hayas gastado.",
    art: ["dieFpWest"],
  },
  "Los Pueblos Libres tienen un dado de Voluntad del Oeste": {
    ask: "¿Te queda sin usar algún dado de Voluntad del Oeste?",
    look: ["Cuenta solo los dados de este turno que aún no has gastado."],
    example: "Este turno te salió uno y ya lo has gastado: responde No.",
    why: "Un Servidor en juego te permite traer a Gandalf el Blanco con ese dado. El Ojo espera a que lo hayas gastado.",
    art: ["dieFpWest"],
  },
  // ---- Armies and targets
  "Ejército *móvil* *adyacente* a un *objetivo*": {
    ask: "¿Hay un Ejército de la Sombra junto a un Baluarte o una Ciudad tuyos, con fuerza para atacarlo?",
    look: [
      TARGET_LOOK,
      MOBILE_LOOK,
      "Un Ejército que asedia un Baluarte también cuenta como *adyacente* a él (regla 5).",
    ],
    example:
      "Hay 10 unidades de Sauron en Osgiliath, junto a Minas Tirith: responde Sí.",
    why: "Es la oportunidad de ganar Puntos de Victoria.",
    helper: ["mobile", "aggressive"],
    art: ["adjacentYes", "adjacentNo"],
  },
  "Ejército *móvil* *adyacente* a un *objetivo* que no está bajo asedio": {
    ask: "¿Hay un Ejército de la Sombra junto a un Baluarte o una Ciudad tuyos que aún no esté asediando, con fuerza para atacarlo?",
    look: [TARGET_LOOK, MOBILE_LOOK],
    example:
      "Hay 10 unidades en Osgiliath y Minas Tirith no está asediada: responde Sí.",
    why: "Abrir un frente nuevo vale más que insistir en un asedio lento.",
    helper: ["mobile", "aggressive"],
    art: ["adjacentYes", "adjacentNo", "freeNo"],
  },
  "Ejército *móvil* *adyacente* a un *objetivo* o a un Ejército que *bloquea* la ruta al *objetivo*":
    {
      ask: "¿Hay un Ejército de la Sombra con fuerza para atacar, junto a un Baluarte o Ciudad tuyos o junto a un Ejército tuyo que le corta el paso?",
      look: [
        TARGET_LOOK,
        MOBILE_LOOK,
        "Te corta el paso quien está en su camino más corto hacia el *objetivo*.",
      ],
      example:
        "10 unidades en Ithilien del Sur van hacia Minas Tirith y tienes tropas en Osgiliath, en medio: responde Sí.",
      why: "Con la estrategia Militar, el Ojo ataca en cuanto tiene fuerza para hacerlo.",
      helper: ["mobile", "aggressive"],
      art: ["blockedYes", "adjacentYes", "adjacentNo"],
    },
  "Ejército *móvil* *adyacente* a un *objetivo* que ganaría la partida": {
    ask: "¿Hay un Ejército de la Sombra junto a un Baluarte o una Ciudad tuyos con el que llegaría a 10 Puntos de Victoria?",
    look: [
      "Suma los puntos que ya tiene la Sombra y los de esa plaza: 2 un Baluarte, 1 una Ciudad.",
      MOBILE_LOOK,
    ],
    example:
      "La Sombra tiene 8 Puntos de Victoria y un Ejército fuerte junto a Minas Tirith: 8 + 2 = 10, responde Sí.",
    why: "Con la victoria a mano, el Ojo reserva los dados para atacar y deja uno solo en la Búsqueda.",
    helper: ["mobile"],
    art: ["adjacentYes", "vpWin", "vpNotWin"],
  },
  "Ejército *móvil* *adyacente* a un *objetivo* que ganaría la partida, o la Sombra solo tiene 7 dados":
    {
      ask: "¿Tiene la Sombra solo 7 dados, o un Ejército junto a una plaza tuya con la que llegaría a 10 Puntos de Victoria?",
      look: [
        "La Sombra tiene 7 dados mientras no haya ningún Servidor en juego.",
        "Para lo segundo: suma 2 puntos por un Baluarte o 1 por una Ciudad a los que ya tiene.",
      ],
      example:
        "No ha entrado ningún Servidor, así que la Sombra sigue con 7 dados: responde Sí sin mirar nada más.",
      why: "Con pocos dados, o con la victoria a mano, el Ojo deja uno solo en la Búsqueda.",
      helper: ["mobile"],
      art: ["vpWin", "vpNotWin"],
    },
  "El *objetivo* ganaría la partida": {
    ask: "Si el Ojo toma esa plaza, ¿llega a 10 Puntos de Victoria?",
    look: [
      "Suma a los puntos de la Sombra 2 por un Baluarte o 1 por una Ciudad.",
    ],
    example: "Tiene 8 puntos y el *objetivo* es un Baluarte: responde Sí.",
    why: "Si puede ganar, lo intenta aunque tenga que usar un Anillo Élfico.",
    art: ["vpWin", "vpNotWin"],
  },
  "Comunidad en el Marcador de Mordor o el *objetivo* ganaría la partida": {
    ask: "¿Está la Comunidad en el Marcador de Mordor, o llegaría el Ojo a 10 Puntos de Victoria con esa plaza?",
    look: [
      "Suma a los puntos de la Sombra 2 por un Baluarte o 1 por una Ciudad.",
    ],
    example:
      "La Comunidad sigue en el mapa, y la Sombra tiene 8 puntos y ataca un Baluarte: 8 + 2 = 10, responde Sí.",
    why: "Queda poco tiempo: o gana ya con sus Ejércitos, o el Anillo puede llegar al Monte del Destino.",
    art: ["boardMordor", "vpWin", "vpNotWin"],
  },
  "El *objetivo* no está bajo asedio y es de una Nación En Guerra": {
    ask: "¿Es esa plaza de una Nación tuya que ya está En Guerra, y está sin asediar?",
    look: [
      "Mira la Ficha Política de esa Nación: debe estar en la última casilla.",
    ],
    example:
      "Quiere atacar Lórien, los Elfos están En Guerra y nadie la asedia: responde Sí.",
    why: "Atacar a una Nación que aún no está En Guerra la empuja a entrar en ella; el Ojo prefiere no hacerte ese favor.",
    art: ["fpAtWarYes", "freeYes", "freeNo"],
  },
  "El *objetivo* no está bajo asedio": {
    ask: "¿Está sin asediar la plaza que el Ojo quiere atacar?",
    look: [
      "Está asediada si tus tropas están encerradas en la casilla del Baluarte y la Sombra ocupa la región.",
    ],
    example:
      "Hay tropas de la Sombra junto a Minas Tirith, pero no en su región: no está asediada, responde Sí.",
    why: "Esta parte busca ataques nuevos; los asedios en marcha se tratan más adelante.",
    art: ["freeYes", "freeNo"],
  },
  "C5.minion": {
    ask: "¿Se cumple alguna de estas cosas?",
    look: [
      "Saruman: Isengard está En Guerra y la Sombra controla Orthanc.",
      "Rey Brujo: Sauron y al menos una de tus Naciones están En Guerra.",
      "Boca de Sauron: todas tus Naciones están En Guerra, o la Comunidad está en el Marcador de Mordor.",
      "Para los Hombres del Sur y del Este, mira si su Ficha Política ha llegado a la última casilla.",
    ],
    example:
      "Isengard está En Guerra, Orthanc sigue siendo de la Sombra y Saruman no ha entrado: puede reclutar un Servidor, responde Sí.",
    why: "Un Servidor da un dado más cada turno, y una Nación En Guerra puede atacar y reclutar: las dos cosas urgen.",
    art: ["figMinion", "atWarYes", "atWarNo"],
  },
  "M5.minion": {
    ask: "¿Se cumple alguna de estas cosas?",
    look: [
      "Saruman: Isengard está En Guerra y la Sombra controla Orthanc.",
      "Rey Brujo: Sauron y al menos una de tus Naciones están En Guerra.",
      "Boca de Sauron: todas tus Naciones están En Guerra, o la Comunidad está en el Marcador de Mordor.",
      "Para los Hombres del Sur y del Este, mira si su Ficha Política ha llegado a la última casilla.",
    ],
    example:
      "Isengard está En Guerra, Orthanc sigue siendo de la Sombra y Saruman no ha entrado: puede reclutar un Servidor, responde Sí.",
    why: "Un Servidor da un dado más cada turno, y una Nación En Guerra puede atacar y reclutar: las dos cosas urgen.",
    art: ["figMinion", "atWarYes", "atWarNo"],
  },
  "C5.mordorWin": {
    ask: "¿Se cumple alguna de estas cosas?",
    look: [
      "Ganaría la partida si los puntos de la Sombra, más 2 por un Baluarte o 1 por una Ciudad, llegan a 10.",
      "No cuenta como asediado un Baluarte que no tiene ningún Ejército de la Sombra en su región.",
    ],
    example:
      "La Comunidad no está en Mordor, y con esa plaza la Sombra llegaría a 10 puntos: con esto basta, responde Sí.",
    why: "El Ojo solo se arriesga a atacar con esta estrategia cuando el ataque le acerca de verdad a ganar.",
    art: ["boardMordor", "vpWin"],
  },
  "M5.anyCond": {
    ask: "¿Se cumple alguna de estas cosas?",
    look: [
      "Para la primera: suma a los puntos de la Sombra 2 por un Baluarte o 1 por una Ciudad, y mira si llega a 10.",
      "Para la segunda: la Ficha Política de esa Nación debe estar en la última casilla.",
    ],
    example:
      "Quiere atacar Lórien, la Sombra tiene 0 puntos y los Elfos están En Guerra: se cumple la segunda, responde Sí.",
    why: "Atacar a una Nación que aún no está En Guerra la empuja a entrar en ella: el Ojo solo lo hace si le compensa.",
    art: ["vpWin", "fpAtWarYes", "fpAtWarNo"],
  },
  "Un Ejército *móvil* puede mover o atacar hacia su *objetivo* más cercano": {
    ask: "¿Hay un Ejército fuerte de la Sombra que pueda dar ahora un paso hacia su *objetivo*, o atacar a quien tiene delante?",
    look: [
      MOBILE_LOOK,
      TARGET_LOOK,
      "Comprueba que sea legal: su Nación está En Guerra, o el paso no sale de sus fronteras; y como máximo 10 unidades en la región de destino.",
    ],
    example:
      "Hay 10 unidades en Minas Morgul y su *objetivo* más cercano es Minas Tirith: pueden avanzar a Ithilien del Sur, responde Sí.",
    why: "Es el avance normal de la Sombra hacia tus plazas.",
    helper: ["mobile"],
    art: ["mobileYes", "mobileNo"],
  },
  "Ejército *móvil* con Liderazgo puede mover/atacar hacia el *objetivo* disponible más cercano":
    {
      ask: "¿Hay un Ejército fuerte de la Sombra con un Nazgûl o un Servidor, que pueda avanzar o atacar hacia su *objetivo*?",
      look: [
        "El dado de Personaje solo mueve Ejércitos que lleven un Nazgûl o un Servidor.",
        MOBILE_LOOK,
      ],
      example:
        "Hay 10 unidades y 1 Nazgûl en Minas Morgul, con el camino a Minas Tirith abierto: responde Sí.",
      why: "Usa el dado de Personaje para hacer avanzar a sus mejores Ejércitos.",
      helper: ["mobile"],
      art: ["figNazgul", "mobileYes", "mobileNo"],
    },
  "Ejército *agresivo* contra un *objetivo* *adyacente* que contiene al Rey Brujo o el máximo Liderazgo posible":
    {
      ask: "¿Hay un Ejército de la Sombra junto a una plaza tuya, al menos tan fuerte como su defensa, que lleve al Rey Brujo o todo el Liderazgo que puede aprovechar?",
      look: [
        "*Agresivo*: su *valor* es igual o mayor que el de la defensa, contando la ventaja del Baluarte o la Ciudad.",
        "El máximo Liderazgo útil es 5, o el número de unidades si tiene menos de 5.",
      ],
      example:
        "8 unidades y el Rey Brujo en Osgiliath, y Minas Tirith vale menos que ellas: responde Sí.",
      why: "Con el Rey Brujo o cinco repeticiones de tirada, es su mejor momento para atacar.",
      helper: ["aggressive"],
      art: ["aggressiveYes", "aggressiveNo"],
    },
  "Un Ejército puede entrar en la región de la Comunidad sin aumentar la *distancia* al *objetivo*":
    {
      ask: "¿Hay un Ejército de la Sombra junto a la Comunidad que pueda entrar en su región sin alejarse de su *objetivo*?",
      look: [
        "Mira las regiones que tocan la de la figura de los Portadores del Anillo.",
        TARGET_LOOK,
        "En el Marcador de Mordor no se puede entrar: responde No.",
      ],
      example:
        "La Comunidad está en Acebeda y las tropas de Moria, que está al lado, pueden entrar sin alejarse de su *objetivo*: responde Sí.",
      why: "Un Ejército en la región de la Comunidad le da a la Búsqueda otra repetición de tirada.",
      art: ["figBearers", "progress"],
    },
  "Hay dados en la Casilla de Búsqueda, el Avance sitúa a la Comunidad fuera de Mordor y no hay Ejército en la región":
    {
      ask: "¿Hay dados de la Sombra en la Casilla de Búsqueda, la Comunidad todavía no puede estar en Mordor y no hay ningún Ejército de la Sombra en su región?",
      look: [
        "Cuenta el Avance desde la figura de la Comunidad por el camino más corto a Mordor: si no llega a Morannon ni a Minas Morgul, sigue fuera.",
        "Tienen que cumplirse las tres cosas.",
      ],
      example:
        "Hay 2 dados en la Casilla de Búsqueda, la figura está en Rivendel con Avance 1 y allí no hay tropas de la Sombra: se cumplen las tres, responde Sí.",
      why: "La repetición de tirada solo sirve si va a haber Búsqueda.",
      art: ["boardHunt", "progress"],
    },
  "Un Ejército puede entrar en un Asentamiento de los Pueblos Libres de una Nación En Guerra sin unidades enemigas ni Indicador de Control de la Sombra":
    {
      ask: "¿Hay una Villa, Ciudad o Baluarte tuyo vacío, de una Nación En Guerra, en el que pueda entrar ahora un Ejército de la Sombra?",
      look: [
        "Vacío: sin unidades tuyas y sin Indicador de Control de la Sombra.",
        "El Ejército tiene que estar en una región que lo toque, y su Nación, En Guerra.",
      ],
      example:
        "Gondor está En Guerra, Lossarnach está vacía y hay tropas de la Sombra al lado: responde Sí.",
      why: "Capturar tus Asentamientos te quita sitios donde reclutar, y las Ciudades y Baluartes dan puntos.",
      art: ["town", "city", "stronghold", "controlShadow"],
    },
  "Aumenta la *distancia* al *objetivo*": {
    ask: "Al entrar ahí, ¿se aleja ese Ejército de su *objetivo* más cercano?",
    look: [
      "Cuenta las regiones hasta el *objetivo* antes y después del movimiento.",
      "Si después hay más, responde Sí.",
    ],
    example:
      "Estaba a 2 regiones de Minas Tirith y al entrar en la Villa queda a 3: responde Sí.",
    why: "Si se desvía, manda una sola unidad y el resto sigue su camino.",
    art: ["adjacentNo"],
  },
  "Dos Ejércitos de la Sombra pueden unirse dentro del *límite de apilamiento* y al menos uno no es *móvil*":
    {
      ask: "¿Hay dos Ejércitos de la Sombra que puedan juntarse sin pasar de 10 unidades, y al menos uno es demasiado débil para avanzar solo?",
      look: [
        "Tienen que estar en regiones que se toquen (o a un paso los dos de la misma región).",
        MOBILE_LOOK,
      ],
      example:
        "3 unidades en Nurn y 3 en Gorgoroth: suman 6 y ninguno avanza solo, responde Sí.",
      why: "El Ojo junta grupos pequeños hasta formar Ejércitos capaces de atacar.",
      helper: ["mobile"],
      art: ["mergeYes", "mergeNo"],
    },
  "Aumentaría el número de Ejércitos *móviles*, o crearía un Ejército de mayor *valor* que cualquiera de los dos sin aumentar la *distancia* de un Ejército *móvil* a su *objetivo* más cercano":
    {
      ask: "Al juntarlos, ¿queda un Ejército más fuerte que cualquiera de los dos, sin que ningún Ejército ya fuerte tenga que retroceder?",
      look: [
        "También es Sí si, gracias a la unión, hay más Ejércitos con fuerza para avanzar que antes.",
        MOBILE_LOOK,
      ],
      example:
        "3 Regulares de Nurn se unen a 3 de Gorgoroth: quedan 6 unidades y nadie retrocede, responde Sí.",
      why: "Unir tropas solo compensa si el resultado es mejor y nadie pierde terreno.",
      helper: ["mobile"],
      art: ["mergeYes"],
    },
  "Se usa un dado de Alistar/Ejército": {
    ask: "¿Está usando el Ojo un dado de Alistar/Ejército (el que tiene los dos símbolos)?",
    example:
      "El dado muestra el yelmo y el pendón juntos: responde Sí. Solo el yelmo: responde No.",
    why: "Con ese dado también puede reclutar, y es mejor que un movimiento sin importancia.",
    art: ["dieShArmyMuster", "dieShMuster", "dieShArmy"],
  },
  "Un Ejército puede mover sin terminar un asedio, vaciar un Baluarte o un Asentamiento capturado, ni aumentar la *distancia* a su *objetivo* más cercano":
    {
      ask: "¿Queda algún Ejército de la Sombra que pueda moverse sin estropear nada?",
      look: [
        "No puede abandonar un asedio.",
        "No puede dejar vacío un Baluarte suyo ni un Asentamiento que haya capturado.",
        "No puede alejarse de su *objetivo* más cercano.",
        "Si hay al menos uno que cumpla las tres cosas, responde Sí.",
      ],
      example:
        "Los 2 Regulares de Rhûn del Norte pueden acercarse a Valle: responde Sí.",
      why: "Es el último recurso: antes que perder el dado, acerca tropas al frente.",
      art: ["shRegular"],
    },
  // ---- Recruiting
  "La Sombra puede reclutar": {
    ask: "¿Puede reclutar el Ojo en algún Asentamiento?",
    look: [
      "Necesita una Nación En Guerra con figuras en los refuerzos.",
      "Y un Asentamiento de esa Nación que no esté asediado ni capturado.",
    ],
    example:
      "Sauron está En Guerra, le quedan Regulares y Dol Guldur no está asediado: responde Sí.",
    why: "Solo las Naciones En Guerra reclutan con dados.",
    art: ["recruitYes", "recruitNo", "atWarYes"],
  },
  "Tiene una carta de Alistar *jugable*": {
    ask: "¿Tiene el Ojo una carta de Alistar (símbolo del yelmo) que pueda jugar ahora?",
    look: [
      "Se tiene que cumplir la condición de la carta y todos sus párrafos deben servir de algo (regla 21).",
    ],
    example:
      "Tiene una carta con el yelmo que recluta en Moria, y Moria es suya y sin asediar: responde Sí.",
    why: "Una carta suele reclutar más tropas que un dado.",
    art: ["cardShadowMuster"],
  },
  "Cartas de Estrategia de Alistar *jugables* > 0": {
    ask: "¿Tiene el Ojo alguna carta de Alistar (símbolo del yelmo) que pueda jugar ahora?",
    look: [
      "Se tiene que cumplir la condición de la carta y todos sus párrafos deben servir de algo (regla 21).",
    ],
    example:
      "Tiene una carta con el yelmo que recluta en Moria, y Moria es suya y sin asediar: responde Sí.",
    why: "Una carta suele reclutar más tropas que un dado.",
    art: ["cardShadowMuster"],
  },
  "La carta permite elegir dónde reclutar": {
    ask: "¿Deja la carta elegir en qué sitio se colocan las tropas?",
    look: [
      "Si nombra una sola región, responde No.",
      "Si dice «cualquier» Asentamiento, o da varias opciones, responde Sí.",
    ],
    example:
      "«Recluta en Orthanc»: responde No. «Recluta en dos Asentamientos de Sauron»: responde Sí.",
    why: "Si hay que elegir, el diagrama busca el mejor sitio.",
    art: ["cardShadowMuster"],
  },
  "Puede crear un *objetivo* *expuesto*": {
    ask: "Si recluta tropas en algún sitio, ¿tendrá el Ojo camino libre hasta una plaza tuya vacía?",
    look: [
      EXPOSED_LOOK,
      "Se trata de que las tropas nuevas pasen a ser las más cercanas, con el camino despejado.",
    ],
    example:
      "Pelargir está vacía y reclutar en Umbar deja tropas con el camino libre hasta ella: responde Sí.",
    why: "Una plaza vacía se captura con una sola unidad.",
    helper: ["exposed"],
    art: ["exposedYes", "exposedNo"],
  },
  "Comunidad *adyacente* a un Asentamiento de la Sombra, el Avance la sitúa fuera de Mordor y no hay Ejército en su región ni *adyacente*":
    {
      ask: "¿Está la Comunidad junto a un Asentamiento de la Sombra, todavía fuera de Mordor y sin ningún Ejército de la Sombra en su región ni al lado?",
      look: [
        "Mira la región de la figura de los Portadores del Anillo y las que la tocan.",
        "Tienen que cumplirse las tres cosas.",
      ],
      example:
        "La Comunidad está en Acebeda, junto a Moria, y Moria está vacía de tropas: responde Sí.",
      why: "Reclutando allí puede entrar luego en la región de la Comunidad y mejorar la Búsqueda.",
      art: ["figBearers", "progress"],
    },
  "Puede reclutar en una región que contiene un Ejército de la Sombra": {
    ask: "¿Puede reclutar el Ojo en un Asentamiento donde ya tiene tropas?",
    look: [
      "La Nación debe estar En Guerra, el Asentamiento sin asediar y con sitio hasta 10 unidades.",
    ],
    example:
      "Sauron está En Guerra y en Dol Guldur hay 6 unidades, sin asedio: responde Sí.",
    why: "Prefiere hacer crecer los Ejércitos que ya tiene a repartir tropas sueltas.",
    art: ["recruitYes", "recruitNo"],
  },
  "Menos de seis Nazgûl en juego": {
    ask: "¿Hay menos de seis Nazgûl en el tablero?",
    look: ["Aquí no cuentes al Rey Brujo (regla 26). Al empezar hay cuatro."],
    example:
      "Hay cinco Nazgûl y el Rey Brujo: el Rey Brujo no cuenta, son cinco, responde Sí.",
    why: "Hasta tener seis, un Nazgûl más le da Liderazgo y movilidad.",
    art: ["figNazgul"],
  },
  // ---- Cards
  "Más de 6 Cartas de Evento en la mano": {
    ask: "¿Tiene el Ojo más de 6 cartas en la mano?",
    look: ["No cuentes las cartas de evento de facción."],
    example: "Tenía 6 y acaba de robar una: son 7, responde Sí.",
    why: "El límite de la mano es 6: lo que sobra se descarta.",
    art: ["cardShadow"],
  },
  "Más de 4 cartas de evento de facción en la mano": {
    ask: "¿Tiene el Ojo más de 4 cartas de evento de facción en la mano?",
    example: "Tiene 5: responde Sí. Tiene 4 justas: responde No.",
    why: "El límite es 4: lo que sobra se descarta.",
  },
  "Tiene más de 1 carta de Estrategia": {
    ask: "¿Tiene el Ojo dos o más cartas con el dorso de Estrategia?",
    example: "Tiene 2 de Estrategia y 4 de Personaje: responde Sí.",
    why: "Con la estrategia de Corrupción le interesan más las de Personaje, así que descarta antes las de Estrategia.",
    art: ["cardBackShadowStrategy", "cardBackShadowCharacter"],
  },
  "Supera la *mano llena*": {
    ask: "¿Tiene el Ojo más cartas de las permitidas?",
    look: ["Máximo: 6 Cartas de Evento y, con GTM, 4 de evento de facción."],
    example: "Tiene 7 Cartas de Evento: responde Sí. Tiene 6: responde No.",
    why: "Lo que sobra se descarta enseguida.",
    art: ["cardShadow"],
  },
  "Tiene una carta *preferida* *jugable*": {
    ask: "¿Tiene el Ojo una carta de las que prefiere su estrategia y que pueda jugar ahora?",
    look: [
      "Con Corrupción prefiere las que llevan el símbolo de Personaje (la espada).",
      "Con Militar, las de Ejército (el estandarte) y las de Alistar (el yelmo).",
    ],
    example:
      "Con estrategia Militar, tiene una carta con el yelmo y se cumple lo que pide: responde Sí.",
    why: "Primero juega las cartas que ayudan a su plan.",
    art: ["cardShadowCharacter", "cardShadowArmy", "cardShadowMuster"],
  },
  "Tiene una Carta de Evento o de evento de facción *jugable*": {
    ask: "¿Tiene el Ojo alguna carta, sea cual sea, que pueda jugar ahora?",
    look: [
      "Se tiene que cumplir la condición de la carta y todos sus párrafos deben servir de algo (regla 21).",
    ],
    example:
      "Tiene «La Locura de Denethor», pero Minas Tirith no está asediada: esa no se puede jugar. Mira si las demás se pueden.",
    why: "Mejor jugar una carta cualquiera que desperdiciar el dado.",
    art: ["cardShadow"],
  },
  "Tiene una carta de Personaje *jugable*": {
    ask: "¿Tiene el Ojo una carta de Personaje que pueda jugar ahora?",
    look: [
      "Se tiene que cumplir la condición de la carta y todos sus párrafos deben servir de algo (regla 21).",
      "En una batalla, mira la mitad de abajo de la carta.",
    ],
    example:
      "Tiene una carta con el dorso de Personaje que pide que la Comunidad esté descubierta, y lo está: responde Sí.",
    why: "Cada carta útil que juega es una ventaja sin gastar tropas.",
    art: ["cardBackShadowCharacter"],
  },
  "Cartas de Personaje *jugables* > 0": {
    ask: "¿Tiene el Ojo alguna carta de Personaje que pueda jugar ahora?",
    look: [
      "Se tiene que cumplir la condición de la carta y todos sus párrafos deben servir de algo (regla 21).",
    ],
    example:
      "Tiene una carta con el dorso de Personaje que pide que la Comunidad esté descubierta, y lo está: responde Sí.",
    why: "Con la estrategia de Corrupción son sus mejores armas contra la Comunidad.",
    art: ["cardBackShadowCharacter"],
  },
  "Se usa un dado de Personaje y tiene una carta de Personaje *jugable*": {
    ask: "¿Usa el Ojo un dado de Personaje y tiene una carta de Personaje que pueda jugar?",
    look: ["Tienen que cumplirse las dos cosas."],
    example:
      "Usa el dado de la daga, pero ninguna de sus cartas de Personaje se puede jugar: responde No.",
    why: "Un dado de Personaje solo sirve para jugar cartas de Personaje.",
    art: ["dieShCharacter", "cardBackShadowCharacter"],
  },
  "El Ojo usa un dado de Personaje": {
    ask: "¿Está usando el Ojo un dado de Personaje (la espada) en esta acción?",
    example: "El dado que está gastando muestra la daga: responde Sí.",
    why: "Un dado de Personaje solo sirve para jugar cartas de Personaje.",
    art: ["dieShCharacter"],
  },
  "El Ojo usa un dado de Evento": {
    ask: "¿Está usando el Ojo un dado de Evento (la Palantír) en esta acción?",
    example: "El dado que está gastando muestra la palantír: responde Sí.",
    why: "Solo el dado de Evento permite robar cartas.",
    art: ["dieShEvent"],
  },
  "El Ojo usa un dado de Alistar/Ejército": {
    ask: "¿Está usando el Ojo un dado de Alistar/Ejército (el que tiene los dos símbolos)?",
    example:
      "El dado muestra el yelmo y el pendón juntos: responde Sí. Solo el yelmo: responde No.",
    why: "Ese dado permite elegir entre reclutar y mover.",
    art: ["dieShArmyMuster", "dieShMuster", "dieShArmy"],
  },
  "Se usa un dado de Evento": {
    ask: "¿Está usando el Ojo un dado de Evento (la Palantír) en esta acción?",
    example: "El dado que está gastando muestra la palantír: responde Sí.",
    why: "Solo el dado de Evento permite robar cartas.",
    art: ["dieShEvent"],
  },
  "Tiene menos de 4 Cartas de Evento (sin contar las de facción)": {
    ask: "¿Tiene el Ojo 3 cartas o menos en la mano?",
    look: ["No cuentes las de evento de facción."],
    example: "Tiene 3 cartas: responde Sí. Tiene 4: responde No.",
    why: "Con pocas cartas le interesa robar antes que jugar cualquiera.",
    art: ["cardShadow"],
  },
  "Se usa un dado de Evento y tiene menos de 4 Cartas de Evento (sin contar las de facción)":
    {
      ask: "¿Usa el Ojo un dado de Evento y tiene 3 cartas o menos en la mano?",
      look: ["No cuentes las de evento de facción."],
      example:
        "El dado muestra la palantír y tiene 3 cartas: se cumplen las dos, responde Sí.",
      why: "Con pocas cartas le interesa robar.",
      art: ["dieShEvent", "cardShadow"],
    },
  "Tiene menos de 3 cartas de evento de facción": {
    ask: "¿Tiene el Ojo 2 cartas de evento de facción o menos?",
    example: "Tiene 2: responde Sí. Tiene 3: responde No.",
    why: "Con pocas cartas de facción le interesa robar una.",
  },
  "Tiene una carta de Personaje que usa el término «Comunidad descubierta»": {
    ask: "¿Tiene el Ojo una carta de Personaje cuyo texto hable de la «Comunidad descubierta»?",
    look: [
      "Lee la parte de arriba de sus cartas de Personaje y busca esas palabras.",
    ],
    example:
      "Una de sus cartas de Personaje solo se puede jugar si la Comunidad está descubierta: responde Sí.",
    why: "Son las cartas que castigan a una Comunidad descubierta.",
    art: ["cardBackShadowCharacter", "progressRevealed"],
  },
  "Tiene una carta que usa el término «Comunidad descubierta»": {
    ask: "¿Tiene el Ojo una carta cuyo texto hable de la «Comunidad descubierta»?",
    look: ["Lee la parte de arriba de sus cartas y busca esas palabras."],
    example:
      "Una de sus cartas solo se puede jugar si la Comunidad está descubierta: responde Sí.",
    why: "Son las cartas que castigan a una Comunidad descubierta.",
    art: ["cardShadow", "progressRevealed"],
  },
  "Tiene una carta que puede añadir Corrupción o una Loseta de Búsqueda": {
    ask: "¿Tiene el Ojo una carta que añada Corrupción o una Loseta de Búsqueda?",
    look: [
      "Cuentan las que suman puntos de Corrupción, las que hacen robar una loseta y las que añaden una loseta especial a la reserva.",
    ],
    example:
      "«El Antro de Ella-Laraña» pone en juego una loseta especial: responde Sí.",
    why: "Acercan la victoria por Corrupción.",
    art: ["corruption", "tileRed"],
  },
  // ---- The strategy and the Hunt
  "Puntos de Corrupción por debajo de los Puntos de Victoria de la Sombra": {
    ask: "¿Hay menos puntos de Corrupción que Puntos de Victoria de la Sombra?",
    look: ["Compara los dos marcadores. Si están igualados, responde No."],
    example:
      "La Comunidad tiene 2 de Corrupción y la Sombra 3 Puntos de Victoria: 2 es menos que 3, responde Sí.",
    why: "Si la guerra va mejor que la Búsqueda, el Ojo cambia a la estrategia Militar.",
    art: ["corruption", "vpShadow"],
  },
  "Puntos de Victoria de la Sombra por debajo de los puntos de Corrupción": {
    ask: "¿Tiene la Sombra menos Puntos de Victoria que puntos de Corrupción hay?",
    look: ["Compara los dos marcadores. Si están igualados, responde No."],
    example:
      "La Sombra tiene 1 Punto de Victoria y la Comunidad 4 de Corrupción: 1 es menos que 4, responde Sí.",
    why: "Si la Búsqueda va mejor que la guerra, el Ojo cambia a la estrategia de Corrupción.",
    art: ["vpShadow", "corruption"],
  },
  "Comunidad en su posición inicial y Ficha de Avance en 0": {
    ask: "¿Sigue la Comunidad en Rivendel, con la Ficha de Avance en 0?",
    example:
      "La figura está en Rivendel, pero la ficha está en el 1: responde No.",
    why: "Si todavía no te has movido, el Ojo no gasta dados en buscarte.",
    art: ["figBearers", "progressHidden", "boardFellowship"],
  },
  "Comunidad en el Marcador de Mordor": {
    ask: "¿Está la Comunidad en el Marcador de Mordor?",
    look: [
      "La figura de los Portadores del Anillo está en los círculos dibujados en Gorgoroth.",
    ],
    example:
      "La figura está en Minas Morgul, pero todavía no ha entrado: responde No.",
    why: "En Mordor las losetas con un Ojo hacen tanto daño como dados haya en la Casilla de Búsqueda: el Ojo pone todos los que puede.",
    art: ["figBearers", "boardMordor"],
  },
  "La Ficha de Avance de la Comunidad es mayor que 4": {
    ask: "¿Está la Ficha de Avance en la casilla 5 o más allá?",
    example: "La ficha está en el 5: responde Sí. Está en el 4: responde No.",
    why: "Cuanto más lejos estés de tu última posición, más vale descubrirte.",
    art: ["progressHidden", "boardFellowship"],
  },
  "La Ficha de Avance de la Comunidad es mayor que 5": {
    ask: "¿Está la Ficha de Avance en la casilla 6 o más allá?",
    example: "La ficha está en el 6: responde Sí. Está en el 5: responde No.",
    why: "Cuanto más lejos estés de tu última posición, más vale descubrirte.",
    art: ["progressHidden", "boardFellowship"],
  },
  "Hay un Baluarte de la Sombra, incluidos Morannon y Minas Morgul, en la ruta más corta de la Comunidad (figura más Avance) a 2 regiones o menos por delante, o la Comunidad ya ha pasado uno":
    {
      ask: "Por el camino más corto a Mordor, ¿tiene la Comunidad un Baluarte de la Sombra a 2 regiones o menos, o ya ha dejado uno atrás?",
      look: [
        "Cuenta desde la figura tantas regiones como marque la Ficha de Avance: ahí está la Comunidad.",
        "Mira las 2 regiones siguientes hacia Mordor: Moria, Dol Guldur, Morannon y Minas Morgul son Baluartes de la Sombra.",
        "Si el camino que ha recorrido ya pasa por uno, también es Sí.",
      ],
      example:
        "La figura está en Rivendel con Avance 2: está en Acebeda, junto a Moria. Responde Sí.",
      why: "Si te descubre junto a un Baluarte suyo, puede hacerte robar otra loseta.",
      art: ["progress", "stronghold"],
    },
  "¿Ha pasado ya la Comunidad por algún Baluarte de la Sombra desde que salió de Rivendel?":
    {
      ask: "Desde que salió de Rivendel, ¿ha pasado la Comunidad por algún Baluarte de la Sombra?",
      look: [
        "Mira el camino que siguió hasta la región donde está su figura: Moria, Dol Guldur, Monte Gundabad y Orthanc son Baluartes de la Sombra.",
        "Por delante, la aplicación ya ve en el mapa que no tiene ninguno a 2 regiones o menos.",
      ],
      example:
        "La declaraste en Lórien después de cruzar Moria: responde Sí. Si llegó a Lórien por el Paso Alto, responde No.",
      why: "El Ojo pone más dados en la Búsqueda cuando la Comunidad ya ha dejado atrás uno de sus Baluartes. No te lo volverá a preguntar mientras la figura no se mueva.",
      art: ["figBearers", "stronghold"],
    },
  "¿Sacaron los Pueblos Libres un dado de la Casilla de Búsqueda en la Fase 1?":
    {
      ask: "Al empezar este turno, ¿has recuperado algún dado tuyo de la Casilla de Búsqueda?",
      look: [
        "Están ahí los dados con los que moviste la Comunidad el turno pasado.",
      ],
      example:
        "El turno pasado avanzaste la Comunidad una vez y hoy has recogido ese dado de la casilla: responde Sí.",
      why: "Si la moviste, el reglamento obliga a la Sombra a dejar al menos un dado en la Búsqueda.",
      art: ["dieFpCharacter", "boardHunt"],
    },
  // ---- Battle
  "Ataca la Sombra y el Ejército de los Pueblos Libres se ha retirado": {
    ask: "¿Atacaba el Ojo y has retirado tu Ejército de la región?",
    look: [
      "Si el ataque acaba de empezar, o era tuyo, responde No.",
      "Meterte en el Baluarte a resistir el asedio también cuenta como dejar la región libre: responde Sí.",
    ],
    example:
      "El Ojo ataca Lórien y, antes de la primera ronda, te encierras en el Baluarte: responde Sí.",
    why: "Si te has ido, no hay más tiradas: el Ojo decide si ocupa la región.",
    art: ["siegeYes"],
  },
  "Ejército de la Sombra que defiende en una región con un Baluarte controlado por la Sombra y no está bajo asedio":
    {
      ask: "¿Atacas tú a un Ejército de la Sombra que está en la región de uno de sus Baluartes, sin asediarlo todavía?",
      look: ["Si ataca la Sombra, o si ya estaba asediada, responde No."],
      example:
        "Atacas Dol Guldur por primera vez: responde Sí. Si ya lo tenías asediado, No.",
      why: "Puede esconderse dentro del Baluarte, donde se defiende mucho mejor.",
      art: ["recruitYes", "recruitNo"],
    },
  "*Valor* del Ejército menor o igual que el enemigo y menos de 8 unidades": {
    ask: "¿Vale el Ejército de la Sombra lo mismo que el tuyo o menos, y tiene menos de 8 unidades?",
    look: [
      "Compara los dos valores con la calculadora.",
      "Tienen que cumplirse las dos cosas.",
    ],
    example:
      "El suyo vale 9 con 6 unidades y el tuyo vale 11: se cumplen las dos, responde Sí.",
    why: "Si va perdiendo en campo abierto, se refugia en el Baluarte.",
    helper: ["aggressive"],
  },
  "Ataca un Ejército de la Sombra": {
    ask: "¿Es el Ojo quien ataca en esta batalla?",
    example:
      "Ha sido el Ojo quien ha gastado el dado para empezar la batalla: responde Sí.",
    why: "Atacando y defendiendo elige cartas distintas.",
    art: ["shRegular"],
  },
  "El Ejército hace una salida": {
    ask: "¿Está la Sombra encerrada en un Baluarte y sale a atacar a quien la asedia?",
    look: ["Si ataca desde fuera de un Baluarte, responde No."],
    example:
      "Asedias Moria, y la Sombra ataca desde dentro del Baluarte: responde Sí.",
    why: "Una salida es un ataque débil: solo usa una carta de Personaje.",
    art: ["recruitNo"],
  },
  "La Sombra está asediando": {
    ask: "¿Es un asedio: tus tropas están dentro de un Baluarte y la Sombra las ataca?",
    look: [
      "Si todavía peleáis en campo abierto delante del Baluarte, responde No.",
    ],
    example:
      "Tus tropas están encerradas en Lórien y la Sombra ocupa la región: responde Sí.",
    why: "En un asedio solo impacta con 6, así que necesita cartas.",
    art: ["siegeYes", "siegeNo"],
  },
  "Tiene más de cuatro Cartas de Evento (sin contar las de facción)": {
    ask: "¿Tiene el Ojo 5 cartas o más en la mano?",
    look: ["No cuentes las de evento de facción."],
    example: "Tiene 5 cartas: responde Sí. Tiene 4: responde No.",
    why: "Con la mano llena puede gastar una en la batalla.",
    art: ["cardShadow"],
  },
  "Tiene una carta de Llamada a la Batalla *jugable*": {
    ask: "¿Puede usar el Ojo una carta de Llamada a la Batalla en esta batalla?",
    look: [
      "Necesita que la facción de la carta participe y que se cumpla su condición.",
    ],
    example:
      "La carta es de los Corsarios y hay Corsarios en la batalla: responde Sí.",
    why: "Esas cartas no salen de su mano: le salen gratis.",
  },
  "El Ejército incluye al Rey Brujo y es la primera ronda de la batalla": {
    ask: "¿Es la primera ronda y está el Rey Brujo en la batalla?",
    example:
      "El Rey Brujo ataca con su Ejército, pero ya vais por la segunda ronda: responde No.",
    why: "Por su habilidad Hechicero, si usa una carta en la primera ronda roba otra.",
    art: ["figMinion"],
  },
  "El Ejército incluye al Rey Brujo (esta es la primera ronda)": {
    ask: "¿Está el Rey Brujo en el Ejército que ataca?",
    example:
      "La figura del Rey Brujo está en la región desde la que ataca el Ojo: responde Sí.",
    why: "Por su habilidad Hechicero, si usa una carta en la primera ronda roba otra.",
    art: ["figMinion"],
  },
  "Asediado, o defiende en una región con un Baluarte controlado por la Sombra":
    {
      ask: "¿Defiende el Ojo dentro de un Baluarte suyo, o en la región donde está?",
      example:
        "Atacas a las tropas de Dol Guldur, que es un Baluarte suyo: responde Sí.",
      why: "Nunca abandona un Baluarte: si puede, usa una carta para resistir.",
      art: ["recruitNo"],
    },
  "Primera Ronda de Combate": {
    ask: "¿Es la primera ronda de esta batalla?",
    example: "Aún no habéis tirado ningún dado en esta batalla: responde Sí.",
    why: "En la primera ronda se defiende; después puede preferir retirarse.",
    art: ["dieCombat"],
  },
  "El Ejército de los Pueblos Libres sigue en la región": {
    ask: "Después de las bajas, ¿te queda Ejército en la región atacada?",
    look: [
      "Si lo ha destruido, te has retirado o te has metido en el Baluarte, responde No.",
    ],
    example:
      "Has perdido 2 Regulares, pero te quedan una Élite y un Líder: responde Sí.",
    why: "Si ya no estás, la batalla ha terminado y puede ocupar la región.",
    art: ["figElite", "figLeader"],
  },
  "BA.anyCond": {
    ask: "¿Le conviene al Ojo ocupar la región? Basta con una de estas cosas:",
    look: [
      "Para «gana la partida»: suma 2 puntos por un Baluarte o 1 por una Ciudad a los que ya tiene la Sombra, y mira si llega a 10.",
    ],
    example:
      "La Sombra tiene 8 puntos y acaba de despejar la región de un Baluarte tuyo: con 2 más llega a 10, responde Sí.",
    why: "Solo avanza si gana algo: puntos, terreno hacia su *objetivo*, seguridad o un asedio.",
    art: ["vpWin", "vpNotWin"],
  },
  "Batalla de Campo, estrategia Militar o Comunidad en el Marcador de Mordor": {
    ask: "¿Es una batalla en campo abierto, usa el Ojo la estrategia Militar o está la Comunidad en Mordor?",
    look: [
      "Campo abierto: no es un asedio.",
      "Con una de las tres cosas basta.",
    ],
    example:
      "Estáis en pleno asedio, pero el Ojo juega con estrategia Militar: con una basta, responde Sí.",
    why: "En un asedio con la estrategia de Corrupción, no insiste más de una ronda.",
    art: ["siegeNo", "siegeYes"],
  },
  "Batalla de Campo (sin estrategia Militar y sin la Comunidad en el Marcador de Mordor)":
    {
      ask: "¿Es una batalla en campo abierto?",
      look: [
        "Si tus tropas están dentro de un Baluarte asediado, responde No.",
      ],
      example: "Peleáis en Osgiliath, sin ningún Baluarte: responde Sí.",
      why: "En un asedio con la estrategia de Corrupción, no insiste más de una ronda.",
      art: ["fortification"],
    },
  "El Ejército de la Sombra es *agresivo* si la batalla continúa, o defiende, o la Comunidad está en el Marcador de Mordor":
    {
      ask: "¿Sigue teniendo el Ojo al menos tanta fuerza como tú, o es él quien defiende, o está la Comunidad en Mordor?",
      look: [
        "Compara los valores después de quitar las bajas.",
        "Con una de las tres cosas basta.",
      ],
      example:
        "Tras la ronda, su Ejército vale 15 y el tuyo 12: responde Sí y la batalla sigue.",
      why: "Sigue atacando mientras tenga ventaja; si la pierde, para.",
      helper: ["aggressive"],
      art: ["aggressiveYes", "aggressiveNo"],
    },
  // ---- Warriors of Middle-earth
  "Todas las facciones en juego": {
    ask: "¿Han entrado ya en juego las tres facciones de la Sombra?",
    look: ["Corsarios, Dunlendinos y Arañas."],
    example:
      "Han entrado los Corsarios y los Dunlendinos, pero no las Arañas: responde No.",
    why: "Cada facción le da tropas especiales; primero intenta tenerlas todas.",
  },
  "La facción era la mayor prioridad": {
    ask: "De la lista anterior, ¿ha tocado «Facción»?",
    example: "La lista te ha mandado a la línea de «Facción»: responde Sí.",
    why: "Si ha tocado, recluta una facción en vez de mover una Ficha Política.",
  },
  "Tiene una carta de evento de facción *jugable*": {
    ask: "¿Tiene el Ojo una carta de evento de facción que pueda jugar ahora?",
    look: ["Se tiene que cumplir la condición de la carta (regla 21)."],
    example:
      "La carta pide que los Corsarios estén en juego, y lo están: responde Sí.",
    why: "Las cartas de facción dan tropas o efectos especiales.",
  },
  "Velas Negras sobre la mesa y Corsarios en juego": {
    ask: "¿Están los Corsarios en juego y la carta «Velas Negras» sobre la mesa?",
    example:
      "La carta está sobre la mesa, pero los Corsarios no han entrado: responde No.",
    why: "Con esa carta los Corsarios pueden moverse por la costa.",
  },
  "Uno o más Corsarios podrían mover a un asedio": {
    ask: "¿Puede algún Corsario llegar a un asedio de la Sombra?",
    example:
      "La Sombra asedia Dol Amroth y hay Corsarios que pueden llegar por mar: responde Sí.",
    why: "En un asedio es donde más ayudan.",
  },
  "Se usa un dado de Jugar Carta de Facción": {
    ask: "¿Está usando el Ojo el dado de facción con el resultado de jugar carta?",
    example:
      "El dado de facción muestra el resultado de jugar una carta: responde Sí.",
    why: "Con ese dado solo puede jugar, no robar.",
  },
  "Figura de facción en la región de la Comunidad": {
    ask: "¿Hay alguna figura de facción de la Sombra en la región de la Comunidad?",
    example:
      "Hay una Araña en la región de la figura de los Portadores del Anillo: responde Sí.",
    why: "Allí ayudan a la Búsqueda.",
    art: ["figBearers"],
  },
  "La Comunidad está en un Baluarte o en el mar": {
    ask: "¿Está la Comunidad en un Baluarte o en una región de mar?",
    example: "La figura está en Lórien, que es un Baluarte: responde Sí.",
    why: "Ahí no pueden ir a buscarla: las facciones van a otro sitio.",
    art: ["figBearers", "stronghold"],
  },
  "Facción que puede entrar en juego": {
    ask: "¿Puede entrar en juego ahora esa facción?",
    look: ["Mira la condición de entrada en su tarjeta de referencia."],
    example:
      "Se cumple todo lo que pide la tarjeta de los Corsarios: responde Sí.",
    why: "Una facción en juego da tropas especiales y su dado.",
  },
};
