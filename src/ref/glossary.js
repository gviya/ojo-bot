// The bot glossary: GLOSSARY is {term: definition}; GLOSSARY_ALIASES maps other spellings to a term.
// Reference text from "Queller Bot for War of the Ring" v3.3, draft of 2026-10-15 (Quitch, CC BY-NC 4.0), translated
// into Spanish with the terms of the Devir edition and adapted. Data only; ui/ and modals/ render it.
// In any text, *term* marks a glossary term (rendered as a tooltip link) and "\n•" starts a bullet line.
export const GLOSSARY = {
  adyacente:
    "Dos regiones son *adyacentes* cuando un Ejército puede moverse directamente de una a otra. Para un asedio, consulta la regla 5.",
  agresivo:
    "Un Ejército es *agresivo* contra un Ejército enemigo cuando se cumple una de estas condiciones:\n• Su *valor* es igual o mayor que el *valor* del Ejército enemigo (con las bonificaciones defensivas del enemigo).\n• El Ejército tiene 10 unidades y contiene al Rey Brujo o 5 de Liderazgo.",
  bloquear:
    "Un Ejército enemigo *bloquea* cuando está en la ruta más corta de un Ejército *móvil* hacia su *objetivo* más cercano. Para una *guarnición* asediada de la Sombra, el Ejército que la asedia es el que *bloquea*. Un ataque a un Ejército que *bloquea* cuenta como un movimiento hacia el *objetivo*.",
  distancia:
    "El número de regiones entre un Ejército y un destino, contadas por la ruta más corta que puede seguir un Ejército. Ignora los Ejércitos enemigos. No cruces terreno impasable (fronteras negras). «A 2 regiones o menos» significa una *distancia* de 2 o menos.",
  expuesto:
    "Un *objetivo* está *expuesto* cuando se cumplen estas dos condiciones:\n• No hay ningún Ejército enemigo en la región del *objetivo*.\n• El Ejército de la Sombra más cercano que puede moverse legalmente al *objetivo* tiene al menos una ruta más corta hasta él sin ningún Ejército enemigo en ella.\nPara comprobarlo: mide desde el Ejército de la Sombra más cercano al que las reglas del juego permitan hacer el movimiento (con su Nación En Guerra, o con una ruta dentro de las fronteras de su propia Nación). Si dos rutas son igual de cortas y una está despejada, el *objetivo* está *expuesto*. Mueve una unidad. La regla 11 indica el dado.",
  "mano llena":
    "El número máximo de cartas que las reglas del juego permiten tener al Ojo. Con GTM, el Ojo tiene dos manos: Cartas de Evento y cartas de evento de facción.",
  guarnición:
    "Un Ejército dentro de un Baluarte, o un Ejército en la región de un Baluarte. Un Ejército que asedia un Baluarte no es una *guarnición*.",
  móvil:
    "Un Ejército es *móvil* cuando puede mover o atacar hacia su *objetivo* más cercano sin crear una *amenaza*, y se cumple una de estas condiciones:\n• Es *agresivo* contra un *objetivo* de la misma Nación que su *objetivo* más cercano, y contra cada Ejército enemigo que haya en la ruta más corta hacia ese *objetivo* de la misma Nación. Compara cada Ejército por separado.\n• Su movimiento convertiría un asedio *pasivo* en su *objetivo* más cercano en un asedio *agresivo*.\n• Tiene 10 unidades.\nPara comprobarlo: Paso 1: busca el *objetivo* más cercano del Ejército. Paso 2: ¿puede acercarse una región a ese *objetivo* sin crear una *amenaza* (regla 4), o atacar al *objetivo*, a un Ejército que *bloquea* o, cuando asedia al *objetivo*, a la *guarnición*? Un ataque cuenta como un movimiento hacia el *objetivo*. Si no es posible ninguna de las dos cosas, no es *móvil*. Si lo es, comprueba las tres condiciones. Para una *guarnición* asediada, usa el *valor* de salida.",
  pasivo:
    "Un Ejército que no es *agresivo*. Una Nación *pasiva* muestra su lado «Pasivo» en el Marcador Político. Un asedio *pasivo* es un asedio de un Ejército *pasivo*.",
  jugable:
    "Una carta es *jugable* cuando el Ojo puede usar legalmente ahora cada uno de sus párrafos y la regla 21 no la excluye.",
  preferido:
    "Una carta *preferida*: con la estrategia de Corrupción, una carta con el símbolo de Personaje; con la estrategia Militar, una carta con el símbolo de Ejército o de Alistar. Un resultado de dado *preferido*: con la estrategia de Corrupción, Personaje; con la estrategia Militar, Ejército, Alistar y Alistar/Ejército.",
  primaria:
    "La región de reclutamiento más cercana al *objetivo* o al Ejército que indica el diagrama. Una región solo es válida si las reglas del juego permiten que el Ojo reclute allí ahora.",
  secundaria:
    "La región de reclutamiento más cercana a la *primaria*, en un Asentamiento diferente. La *secundaria* solo recibe una unidad cuando la unidad *primaria* es un Regular o un Nazgûl. Un dado de Alistar que coloca una Élite no coloca nada más (regla del juego). Si no existe ninguna *secundaria* válida, recluta solo la unidad *primaria*. Estos límites se aplican a un dado de Alistar. Una carta que recluta sigue su propio texto (regla del juego): cuando la carta coloca sus unidades en una sola región, reclútalas todas allí.",
  "límite de apilamiento":
    "Diez unidades de Ejército en una región (regla del juego).",
  objetivo:
    "Solo los elementos de esta lista son *objetivos*. Cuando dos *objetivos* están a la misma *distancia*, tiene prioridad el que esté más arriba en la lista:\n1. Baluarte de la Sombra capturado\n2. Ejército de los Pueblos Libres que crea una *amenaza* (ignóralo para *expuesto*)\n3. Baluarte que no esté bajo asedio de un Ejército *agresivo* de la Sombra (un Baluarte bajo un asedio así sigue siendo el *objetivo* solo del Ejército que lo asedia): Nación En Guerra; Nación activa; Nación *pasiva*\n4. Ciudad invicta de los Pueblos Libres: Nación En Guerra; Nación activa\n5. *Guarnición* de los Pueblos Libres de menor *valor*, solo cuando no existe ningún *objetivo* de los tipos 1 a 4\nPara comprobarlo: busca el *objetivo* más cercano de cada Ejército de la Sombra por separado. Mide la *distancia* a cada candidato. Quédate con el más cercano. Si dos están a la misma *distancia*, usa el orden de la lista. Si son del mismo tipo, aplica la regla 3. Consulta el estado de cada Nación en el Marcador Político. Un Baluarte bajo asedio de un Ejército *agresivo* de la Sombra es el *objetivo* más cercano de ese Ejército; ningún otro Ejército lo trata, ni a su *guarnición*, como un *objetivo* mientras exista un *objetivo* de los tipos 1 a 4.",
  amenaza:
    "Una región es una *amenaza* cuando se cumple una de estas condiciones:\n• La región contiene un Ejército de los Pueblos Libres de una Nación En Guerra, o de una Nación activa a una casilla de En Guerra. El Ejército no es una *guarnición*. El Ejército está a 1 o 2 regiones de un Baluarte invicto de la Sombra. El *valor* del Ejército es mayor que el *valor* de la *guarnición* de la Sombra de ese Baluarte.\n• La *guarnición* de Orthanc con Saruman tiene menos de 4 impactos en unidades de la Sombra, y se cumple una de estas condiciones: con GTM, la facción de los Ents está en juego; sin GTM, Gandalf el Blanco está en juego y hay un Compañero en Fangorn. La *amenaza* es la región que contiene a los Ents o al Compañero.\nPara comprobarlo: di «el Baluarte está *bajo amenaza*» y «el Ejército enemigo es *la amenaza*». Para cada Baluarte invicto de la Sombra, enumera los Ejércitos de los Pueblos Libres a dos regiones o menos que sean de una Nación En Guerra, o de una Nación activa a una casilla de En Guerra, y que no sean *guarniciones*. Compara el *valor* de cada uno de esos Ejércitos como atacante (sin bonificación defensiva) con el *valor* de la *guarnición* de la Sombra como defensora (con la bonificación de ×1,5 del Baluarte). Si el del atacante es mayor, el Baluarte está *bajo amenaza*. Un Baluarte vacío tiene *valor* 0.",
  valor:
    "El *valor* de un Ejército es el total de estos puntos:\n• +1 por cada impacto que el Ejército puede recibir (página 30 del reglamento)\n• +1 por cada Dado de Combate (máximo 5)\n• +1 por cada punto de Liderazgo (máximo 5, y no más que el número de unidades de Ejército)\n• +1 cuando el Ejército defiende en una región con Fortificación o Ciudad\n• ×1,5 (redondeando hacia abajo) cuando el Ejército defiende en un Baluarte. *Móvil* y *amenaza* siempre usan esta bonificación, incluso cuando no hay asedio. Solo cuentan los impactos de las cinco unidades más fuertes de la región.\n• ×0,5 (redondeando hacia abajo) para una salida\n• No cuentes a Saruman cuando compruebes si un Ejército es *móvil*\n• Para un ataque (*agresivo*, *móvil*), cuenta solo las unidades de Naciones En Guerra, más los Líderes (con un Liderazgo no mayor que el número de esas unidades). Las unidades de Naciones que no están En Guerra forman la retaguardia y no cuentan. Un Ejército sin ninguna unidad de una Nación En Guerra no puede atacar.",
};
export const GLOSSARY_ALIASES = {
  agresiva: "agresivo",
  agresivas: "agresivo",
  bloquea: "bloquear",
  bloquean: "bloquear",
  expuesta: "expuesto",
  expuestas: "expuesto",
  "objetivo expuesto": "expuesto",
  guarniciones: "guarnición",
  móviles: "móvil",
  pasiva: "pasivo",
  pasivas: "pasivo",
  preferida: "preferido",
  preferidas: "preferido",
  amenazado: "amenaza",
  "bajo amenaza": "amenaza",
  "la amenaza": "amenaza",
};
