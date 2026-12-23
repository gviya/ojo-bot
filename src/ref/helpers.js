// The step-by-step helpers: each works out one glossary idea (threat, exposed, mobile, aggressive) with one small
// question at a time. Data only; modals/helper.js runs them.
// A step is a question ({ask, hint?, yes, no}) or a comparison of two Armies ({compare, yes, no}); yes / no name the
// next step or an end ("end:…"). A comparison's `needs` is the result the first Army must reach against the second:
// "more" (greater) or "equal" (greater or equal); `stronghold` starts with the second Army defending in a Stronghold.
// In any text, *term* marks a glossary term (rendered as a tooltip link). test/check.js fails a step that leads nowhere.
export const HELPERS = {
  threat: {
    title: "¿Hay una amenaza?",
    intro:
      "Vamos a ver si alguno de tus Ejércitos pone en peligro un Baluarte de la Sombra.",
    start: "near",
    steps: {
      near: {
        ask: "¿Tienes algún Ejército, fuera de tus Baluartes, a 1 o 2 regiones de un Baluarte de la Sombra?",
        hint: "Baluartes de la Sombra: Orthanc, Moria, Monte Gundabad, Dol Guldur, Morannon, Minas Morgul, Barad-dûr y Umbar. Cuenta las regiones por el camino más corto, sin cruzar líneas negras.",
        yes: "nation",
        no: "orthanc",
      },
      nation: {
        ask: "¿Es ese Ejército de una Nación tuya En Guerra, o activa y a una sola casilla de En Guerra?",
        hint: "Mira su Ficha Política. Si la Nación sigue pasiva, el Ejército no puede atacar y no cuenta.",
        yes: "value",
        no: "another",
      },
      value: {
        compare: {
          text: "Compara tu Ejército con las tropas de la Sombra que hay en ese Baluarte.",
          first: "Tu Ejército",
          second: "La Sombra en el Baluarte",
          needs: "more",
          stronghold: true,
        },
        yes: "end:yes",
        no: "another",
      },
      another: {
        ask: "¿Hay otro Ejército tuyo cerca de un Baluarte de la Sombra que no hayamos mirado?",
        yes: "nation",
        no: "orthanc",
      },
      orthanc: {
        ask: "Caso especial de Orthanc: ¿está Saruman allí con menos de 4 impactos de tropas, está en juego Gandalf el Blanco y hay un Compañero en Fangorn?",
        hint: "Un Regular son 1 impacto y una Élite, 2. Con la expansión Guerreros de la Tierra Media, en lugar de Gandalf y el Compañero cuenta que los Ents estén en juego.",
        yes: "end:yes",
        no: "end:no",
      },
    },
    ends: {
      yes: "Sí hay una *amenaza*: ese Baluarte de la Sombra está en peligro.",
      no: "No hay ninguna *amenaza*: ningún Baluarte de la Sombra está en peligro.",
    },
  },
  exposed: {
    title: "¿Hay un objetivo expuesto?",
    intro:
      "Vamos a ver si has dejado alguna plaza vacía a la que la Sombra pueda llegar sin estorbos.",
    start: "empty",
    steps: {
      empty: {
        ask: "¿Hay algún Baluarte tuyo, o una Ciudad tuya de una Nación activa o En Guerra, sin ninguna unidad dentro?",
        hint: "Un Baluarte de la Sombra que hayas capturado y dejado vacío también cuenta. Las Villas no.",
        yes: "army",
        no: "end:no",
      },
      army: {
        ask: "Busca el Ejército de la Sombra más cercano a esa plaza que pueda ir hasta allí. ¿Hay alguno?",
        hint: "Puede ir si su Nación está En Guerra. Si no lo está, no puede cruzar las fronteras de otra Nación.",
        yes: "path",
        no: "another",
      },
      path: {
        ask: "¿Hay un camino de los más cortos hasta la plaza en el que no se encuentre con ninguno de tus Ejércitos?",
        hint: "Si hay dos caminos igual de cortos y uno está libre, responde Sí.",
        yes: "end:yes",
        no: "another",
      },
      another: {
        ask: "¿Queda otra plaza vacía por mirar?",
        yes: "army",
        no: "end:no",
      },
    },
    ends: {
      yes: "Sí hay un *objetivo* *expuesto*: la Sombra puede llegar hasta esa plaza vacía.",
      no: "No hay ningún *objetivo* *expuesto*.",
    },
  },
  aggressive: {
    title: "¿Es agresivo ese Ejército?",
    intro:
      "Vamos a ver si un Ejército de la Sombra tiene fuerza para atacar a uno tuyo.",
    start: "full",
    steps: {
      full: {
        ask: "¿Tiene el Ejército de la Sombra 10 unidades y, además, al Rey Brujo o 5 puntos de Liderazgo?",
        hint: "Cada Nazgûl suma 1 de Liderazgo; el Rey Brujo, 2. No cuentes las tropas de Naciones que no están En Guerra.",
        yes: "end:yes",
        no: "value",
      },
      value: {
        compare: {
          text: "Compara el Ejército de la Sombra que atacaría con tu Ejército que se defiende.",
          first: "La Sombra (ataca)",
          second: "Tu Ejército (se defiende)",
          needs: "equal",
        },
        yes: "end:yes",
        no: "end:no",
      },
    },
    ends: {
      yes: "Sí es *agresivo*: tiene fuerza suficiente para atacar.",
      no: "No es *agresivo*: tu Ejército vale más que el suyo.",
    },
  },
  mobile: {
    title: "¿Es móvil ese Ejército?",
    intro:
      "Elige un Ejército de la Sombra. Vamos a ver si puede avanzar y tiene fuerza para tomar su *objetivo*.",
    start: "step",
    steps: {
      step: {
        ask: "Busca su *objetivo*: el Baluarte tuyo más cercano, o la Ciudad más cercana de una Nación activa o En Guerra. ¿Puede acercarse una región a él, o atacar ya a quien tiene delante?",
        hint: "Para atacar, o para cruzar la frontera de otra Nación, la Nación del Ejército tiene que estar En Guerra. Un Ejército que ya asedia su *objetivo* puede atacarlo: responde Sí.",
        yes: "leaves",
        no: "end:no",
      },
      leaves: {
        ask: "Si se mueve, ¿deja en peligro un Baluarte de la Sombra que ahora no lo está?",
        hint: "Pasa cuando se va la guarnición y tienes un Ejército a 1 o 2 regiones. Si puede dejar allí unas cuantas unidades y seguir teniendo fuerza, responde No.",
        yes: "end:no",
        no: "full",
      },
      full: {
        ask: "¿Tiene 10 unidades?",
        yes: "end:yes",
        no: "value",
      },
      value: {
        compare: {
          text: "Compara el Ejército de la Sombra con la defensa de su *objetivo*. No cuentes a Saruman.",
          first: "La Sombra (ataca)",
          second: "Tu defensa en el objetivo",
          needs: "equal",
          stronghold: true,
        },
        yes: "blocked",
        no: "siege",
      },
      blocked: {
        ask: "¿Hay otros Ejércitos tuyos en el camino más corto hasta ese *objetivo*?",
        yes: "valueBlocked",
        no: "end:yes",
      },
      valueBlocked: {
        compare: {
          text: "Compáralo ahora con el más fuerte de los Ejércitos tuyos que hay en el camino.",
          first: "La Sombra (ataca)",
          second: "Tu Ejército en el camino",
          needs: "equal",
        },
        yes: "end:yes",
        no: "siege",
      },
      siege: {
        ask: "¿Hay ya un asedio de la Sombra en ese *objetivo*, y al unirse este Ejército juntarían fuerza suficiente para atacar?",
        hint: "Suma las dos fuerzas (máximo 10 unidades) y compáralas con tu defensa.",
        yes: "end:yes",
        no: "end:no",
      },
    },
    ends: {
      yes: "Sí es *móvil*: puede avanzar y tiene fuerza para hacerlo.",
      no: "No es *móvil*: no puede avanzar, o no tiene fuerza para hacerlo. Prueba con los demás Ejércitos de la Sombra antes de responder.",
    },
  },
};
