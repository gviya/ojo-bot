// The numbered rules the flowcharts refer to: [[section, [[number, text], ...]], ...].
// Reference text from "Queller Bot for War of the Ring" v3.3, draft of 2026-10-15 (Quitch, CC BY-NC 4.0), translated
// into Spanish with the terms of the Devir edition and adapted. Data only; ui/ and modals/ render it.
// In any text, *term* marks a glossary term (rendered as a tooltip link) and "\n•" starts a bullet line.
export const RULES = [
  [
    "Acciones",
    [
      [
        1,
        "Las reglas del juego tienen prioridad sobre las acciones del Ojo. Ejemplo: el Ojo no realiza una acción cuando no tiene el dado correcto.",
      ],
      [
        2,
        "El Ojo no debe realizar una acción que le haga perder. El Ojo no debe realizar una acción que desaproveche una victoria inmediata. Una acción hace perder al Ojo cuando da a los Pueblos Libres una victoria en una sola acción que antes no tenían: por ejemplo, el Ojo vacía una Ciudad o un Baluarte de la Sombra que un Ejército de los Pueblos Libres puede capturar entonces con un movimiento, y la captura daría a los Pueblos Libres 4 Puntos de Victoria.",
      ],
      [
        3,
        "Cuando el Ojo tenga dos o más opciones igual de válidas, tira un dado para elegir una.",
      ],
    ],
  ],
  [
    "Ejércitos",
    [
      [
        4,
        "El Ojo no debe hacer un movimiento que cree una *amenaza*, a menos que el movimiento reduzca la *distancia* a esa *amenaza*. «Crea una *amenaza*» significa: un Baluarte de la Sombra que no estaba *bajo amenaza* pasa a estar *bajo amenaza* debido al movimiento. Si dividir el Ejército evita la *amenaza*, divide el Ejército. La parte que se mueve debe conservar suficiente *valor* para la acción.",
      ],
      [
        5,
        "Un Ejército que asedia es *adyacente* a la *guarnición* que está dentro del Baluarte, y la *guarnición* es *adyacente* al Ejército que asedia. El Ejército que asedia también es *adyacente* a las regiones de alrededor.",
      ],
      [
        6,
        "Cuando un Ejército salga de la región de la Comunidad, deja atrás un Nazgûl, un Regular y una figura de facción. Hazlo solo cuando se cumpla todo esto: hay dados en la Casilla de Búsqueda; la Ficha de Avance sitúa a la Comunidad fuera de Mordor; el Ejército que se mueve sigue cumpliendo la condición del movimiento. No apliques esta regla a un ataque.",
      ],
      [
        7,
        "Una regla que dice que la *distancia* al *objetivo* más cercano no debe aumentar no impide que el *objetivo* más cercano cambie.",
      ],
      [8, "Mueve las figuras de facción con sus Ejércitos."],
      [
        9,
        "Para un dado de Ejército, evalúa cada decisión y prioridad con los dos movimientos disponibles. Los dos movimientos deben ser de dos Ejércitos diferentes: ninguna figura se mueve dos veces en una acción (regla del juego). Si dos movimientos de dos Ejércitos diferentes cumplen juntos una condición, la condición se cumple. Cuando se haya usado un movimiento, vuelve a recorrer la página Ejército desde el mismo punto de inicio con un movimiento disponible. El Ejército que ya se ha movido no es candidato.",
      ],
      [
        10,
        "Cuando haya más de un Baluarte *bajo amenaza*, responde en este orden: el Baluarte que *la amenaza* asedia; luego el Baluarte con la mayor diferencia entre el *valor* de *la amenaza* y el *valor* de su *guarnición*; luego el Baluarte más cercano a un Ejército *móvil*; luego la regla 3. Cuando un Baluarte tenga más de una *amenaza*, responde primero a la *amenaza* de mayor *valor*. En la columna de *amenaza*, un Nazgûl o Servidor que se mueve solo cuenta para «Un movimiento puede aumentar el valor de la guarnición del Baluarte bajo amenaza» únicamente cuando el Ojo tiene un dado de Personaje. Sin ningún dado de Personaje, la respuesta es No.",
      ],
      [
        11,
        "Para «Mover el Ejército más cercano hacia el expuesto», usa el Ejército que indica el glosario (*expuesto*) y mueve una unidad. Usa un dado de Ejército. Si el Ojo no tiene ninguno, usa un dado de Alistar/Ejército. Si no tiene ninguno de los dos, usa un dado de Personaje con un Ejército que contenga un Nazgûl o un Servidor.",
      ],
      [
        12,
        "Un *objetivo* asediado sigue siendo el *objetivo* más cercano del Ejército que lo asedia (consulta *objetivo*). El Ejército que asedia ataca mediante «Un Ejército móvil puede mover o atacar hacia su objetivo más cercano» (Ejército 4, o Ejército 3 en la cadena de alternativas), mediante la primera decisión de la página Personaje y, con la estrategia Militar, mediante «Ejército móvil adyacente a un objetivo o a un Ejército que bloquea la ruta al objetivo». Cada uno de estos ataques es una acción y una Ronda de Combate, a menos que el Ojo reduzca una Élite. Una *guarnición* asediada de la Sombra hace una salida mediante las mismas casillas solo cuando es *móvil* con su *valor* de salida (consulta *bloquear* y *móvil*).",
      ],
    ],
  ],
  [
    "Batallas",
    [
      [
        13,
        "Retira unidades de la Sombra para cumplir lo que pide una carta hasta que la siguiente retirada haría *pasivo* al Ejército.",
      ],
      [
        14,
        "Debes elegir y jugar tu Carta de Combate antes de que el Ojo elija la suya.",
      ],
      [15, "Solo los Ejércitos *agresivos* pueden atacar."],
    ],
  ],
  [
    "Cartas",
    [
      [
        16,
        "Para jugar cartas, usa la página de decisión que corresponda a la carta. Ejemplos: la asignación de Búsqueda de la Fase 3 para los Ojos; la página Ejército para los ataques; la página Evento o la página Facción para elegir descartes.",
      ],
      [
        17,
        "Cuando una carta dé al Ojo una elección que ningún diagrama contemple, usa la lista de prioridades del dado que corresponda a la carta (regla 16). Si nada encaja, elige la opción que mejor se ajuste a la estrategia actual. Si sigue sin estar claro, aplica la regla 3.",
      ],
      [
        18,
        "Si una carta indica al Ojo que retire Ejércitos enemigos de una región, usa la página Ejército para elegir la región. Trata al Ejército de la Sombra de esa región como *móvil*.",
      ],
      [
        19,
        "Si una carta en juego impide una acción del Ojo, el Ojo hace lo necesario para retirar esa carta del juego. El Ojo solo lo hace cuando intenta realizar la acción bloqueada. Si una sola acción no puede retirar la carta, la acción bloqueada no es posible (regla 36).",
      ],
      [
        20,
        "Juega las cartas que se quedan «en juego» a la primera oportunidad.",
      ],
      [
        21,
        "No juegues una carta cuando se cumpla algo de esto: un párrafo (un efecto descrito por separado) no es válido; un párrafo no tiene efecto; la carta hace lo mismo que el dado que usa el Ojo; la carta obliga a un Ejército *pasivo* a atacar.",
      ],
      [22, "Para «¡Huid, insensatos!», tira un dado. El Ojo pierde con un 1."],
      [
        23,
        "Mueve la Comunidad una casilla hacia atrás, a la ubicación que haga más fácil la Búsqueda y más difícil el avance. Si dos ubicaciones son iguales, aplica la regla 3.",
      ],
      [
        24,
        "Para una carta de Llamada a la Batalla, ignora la iniciativa. Elige al azar una carta válida.",
      ],
      [
        25,
        "Si el mazo de Eventos de Personaje o de Estrategia que nombra un diagrama está vacío, roba del otro de esos dos mazos. Si los dos están vacíos, no es posible robar (regla 36). Un mazo de eventos de facción se vuelve a barajar cuando se agota (reglas de GTM). Esta regla no cambia el robo de la Fase 1: con un mazo vacío, el Ojo roba una sola carta (regla del juego).",
      ],
    ],
  ],
  [
    "Personajes",
    [
      [26, "En este documento, «Nazgûl» no incluye al Rey Brujo."],
      [27, "No uses una habilidad de personaje que no tenga efecto."],
    ],
  ],
  [
    "Dados",
    [
      [
        28,
        "Usa el dado que tenga el mismo nombre que el diagrama, a menos que el diagrama diga otra cosa. Una casilla gris con un dado entre paréntesis es una excepción: sigue esa página, pero usa el dado que se nombra.",
      ],
      [
        29,
        "Si una carta o un efecto obliga al Ojo a descartar dados, descarta al azar entre los dados que no muestren un resultado *preferido* (consulta el glosario).",
      ],
      [
        30,
        "Si el Ojo no tiene un dado de Ejército o un dado de Alistar para una acción, usa un dado de Alistar/Ejército. Si necesita un dado de Ejército y no tiene un dado de Alistar/Ejército, usa un dado de Alistar como dado de Ejército con Mensajero de la Torre Oscura, si es posible (Boca de Sauron está en juego; una vez por turno). En la página Ejército, un dado de Alistar/Ejército prueba Alistar 3 antes del movimiento de último recurso («Se usa un dado de Alistar/Ejército»).",
      ],
      [
        31,
        "Para jugar una carta de evento de facción cuando el Ojo no tenga un dado con el icono de la carta, usa un resultado Comodín de un dado de facción.",
      ],
    ],
  ],
  [
    "Reclutamiento",
    [
      [
        32,
        "Si el tipo de unidad indicado no está disponible, usa el siguiente tipo de esta secuencia: Élite, Regular, Nazgûl, Élite. Aplícalo a la *primaria*. Cuando cambie el tipo de unidad, vuelve a elegir la *primaria*, porque las regiones válidas pueden cambiar: los Nazgûl solo se reclutan en un Baluarte de Sauron (regla del juego). Si el tipo de unidad de la *secundaria* no está disponible, usa el otro entre Regular y Nazgûl, nunca una Élite. Si la *primaria* pasa a ser una Élite, no reclutes nada en la *secundaria*.",
      ],
      [
        33,
        "Si Isengard es el origen de la *primaria* y Saruman está en juego, usa La Voz de Saruman. Si Orthanc está *bajo amenaza*, mejora unidades. Si Orthanc no está *bajo amenaza* y hay 3 Regulares disponibles, recluta con la habilidad. Si ninguna de las dos opciones es posible, recluta de forma normal.",
      ],
      [
        34,
        "Un dado de Alistar que «Reserva Alistar para usarlo como último dado» aparta solo se usa para reclutar al Servidor mediante Alistar 2: en «Usar el dado de Alistar reservado para un Servidor» al final de la Fase 5, o cuando es el único dado que le queda al Ojo. El Ojo no puede usar ese dado para nada más, y la regla 39 no lo descarta.",
      ],
    ],
  ],
  [
    "Diagramas",
    [
      [
        35,
        "Recorre un diagrama desde la elipse verde que lleva el nombre de la fase, de la Ronda de Combate o del punto que nombra una casilla gris o una regla. Cada vez que el Ojo pueda realizar una acción, y en cada Ronda de Combate, vuelve a recorrerlo desde esa elipse. Un recorrido no continúa desde el punto donde se detuvo el último.",
      ],
      [
        36,
        "Si el Ojo no puede realizar una acción roja, sigue la flecha que sale de la elipse. Si no hay flecha, vuelve a la casilla gris que te envió a la página (en el diagrama de la Fase 5 o en otra página de dado). Sigue la flecha que sale de esa casilla. En la página Batalla, «Retirarse al Baluarte» y «Retirarse» tienen una flecha que seguir cuando el Ojo no puede hacerlo.",
      ],
      [
        37,
        "Aplica una lista de prioridades como una secuencia de filtros. Aplica el criterio 1. Quédate solo con las opciones que lo cumplan. Si ninguna lo cumple, sáltatelo y quédate con todas las opciones. Si queda una opción, elígela. Si queda más de una opción, aplica el siguiente criterio a esas opciones. Si queda más de una opción después del último criterio, aplica la regla 3.",
      ],
      [
        38,
        "Un criterio que compara una cantidad (por ejemplo, «mayor valor») conserva todas las opciones empatadas como la mejor. Un criterio que empieza por «No…» conserva las opciones que evitan lo que se describe.",
      ],
      [
        39,
        "En «Descartar un dado que no se puede jugar», aparta un dado que el Ojo no haya podido usar, elegido al azar. No elijas el dado de Alistar reservado para un Servidor (regla 34). Esa es la acción del Ojo.",
      ],
    ],
  ],
  [
    "Búsqueda",
    [
      [
        40,
        "El Ojo usa cada repetición de la Tirada de Búsqueda que permitan las reglas del juego.",
      ],
      [
        41,
        "Si el diagrama da una asignación de Búsqueda inferior al mínimo del juego, coloca el mínimo. Si el diagrama da más del máximo del juego, coloca el máximo.",
      ],
      [
        42,
        "«Comunidad» en un diagrama significa la Comunidad del Anillo (reglas del juego). Su ubicación actual es la región que contiene la figura de los Portadores del Anillo: la última posición conocida (reglas del juego). Usa esa región para cada decisión sobre dónde está la Comunidad, qué es *adyacente* a ella y su *distancia*. Usa la Ficha de Avance solo donde una casilla la nombre («Avance», «figura más Avance»). Cuando la casilla necesite una región, cuenta la Ficha de Avance hacia delante desde la figura por la ruta más corta al Monte del Destino.",
      ],
    ],
  ],
  [
    "Anillos Élficos",
    [
      [
        43,
        "Cuando se cumpla una condición en negrita de un diagrama de la Fase 5 y el Ojo no tenga un dado del tipo que necesita el paso, usa un Anillo Élfico. Cambia otro dado del Ojo al resultado necesario (la regla 46 indica el resultado para cada casilla en negrita). Usa un Anillo Élfico solo cuando la acción a la que llega la página del dado sea posible con el nuevo dado (regla 1). Un dado de Alistar/Ejército cuenta como dado de Ejército o como dado de Alistar. Elige al azar el dado que cambias entre los dados que no muestren un resultado *preferido*. Si todos los dados muestran un resultado *preferido*, elige al azar entre todos.",
      ],
      [
        44,
        "En «Fase 5 (usar un Anillo Élfico para cualquier condición posible)», vuelve a recorrer el diagrama de la Fase 5 desde arriba. Usa un Anillo Élfico en la primera decisión, en negrita o no, en la que un resultado de dado diferente permita actuar al Ojo. Hazlo solo cuando el Ojo tenga un Anillo Élfico y no haya usado ninguno este turno (regla del juego: un Anillo Élfico por jugador y turno).",
      ],
      [
        45,
        "Después de que el Ojo haya usado un Anillo Élfico en un turno, lee cada condición en negrita como una condición normal durante el resto de ese turno.",
      ],
      [
        46,
        "La tabla indica el dado que crea un Anillo Élfico para cada casilla en negrita.\n• Sombra *bajo amenaza* o Pueblos Libres *expuestos* → Personaje, Ejército o Alistar. El dado del primer paso posible por debajo de la casilla: Personaje para «Atacar con un dado de Personaje» y «Mover con un dado de Personaje»; Ejército para «Atacar con un dado de Ejército», «Ejército» y «Puede mover hacia un expuesto»; Alistar para «Alistar».\n• Cartas de Personaje > 0 y se cumple ALGUNA condición: Comunidad en el Marcador de Mordor; Comunidad descubierta → Personaje o Evento. Personaje si hay una carta de Personaje *jugable*; si no, Evento.\n• El Rey Brujo está en juego y no está en un Ejército *móvil* → Personaje. Solo si puede unirse a un Ejército *móvil* o crear uno.\n• Se cumplen las condiciones para reclutar un Servidor → Alistar. No cuando la página Alistar fuera a reservar el dado.\n• Las casillas de ataque: en Corrupción, «Comunidad en el Marcador de Mordor» y «El objetivo ganaría la partida»; en Militar, «Ejército móvil adyacente a un objetivo o a un Ejército que bloquea la ruta al objetivo» → Personaje o Ejército. Personaje si el Ejército *móvil* adyacente contiene un Nazgûl o un Servidor; si no, Ejército.",
      ],
    ],
  ],
  [
    "Estrategia",
    [
      [
        47,
        "El Ojo cambia de estrategia solo donde lo indica un diagrama. La comparación es estricta: si los puntos de Corrupción y los Puntos de Victoria de la Sombra son iguales, el Ojo no cambia de estrategia.",
      ],
      [
        48,
        "Un cambio de estrategia se aplica de inmediato. Completa el turno actual en los diagramas de la nueva estrategia. Entra por la elipse verde que se nombra. Usa el diagrama de la Fase 5 de la nueva estrategia para cada acción posterior.",
      ],
    ],
  ],
  [
    "Nazgûl",
    [
      [
        49,
        "Coloca los Nazgûl de uno en uno según la lista de prioridades de colocación. Comprueba cada criterio en el tablero con los Nazgûl ya colocados. Un criterio solo cuenta mientras siga siendo cierto: «Uno en la región que contiene la Comunidad» se cumple con un Nazgûl, y «Liderazgo menor que el número de unidades de Ejército y que 5» deja de ser cierto para un Ejército que llega a ese límite.",
      ],
      [
        50,
        "La regla 4 se aplica a la colocación de los Nazgûl. Cuando reúnas a los Nazgûl, un Nazgûl cuya retirada dejaría su Baluarte *bajo amenaza* se queda donde está.",
      ],
    ],
  ],
  [
    "Jugador de los Pueblos Libres",
    [
      [
        51,
        "Puedes corregir una acción del Ojo que se deba a haber leído mal un diagrama. Solo puedes hacerlo si después de la acción no se han tirado dados ni se han robado o revelado cartas.",
      ],
    ],
  ],
];
