# El mapa en la aplicación

Este documento explica cómo se ha pasado el tablero de la 2.ª edición de Devir a datos (`src/ref/map.js`), cómo se comprobó, cómo se usa la ventana «Mapa» y cómo decide el Ojo con lo que ve en él.

## De dónde sale cada dato

| Dato                             | Fuente                                                                                                                                                |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nombres de las regiones          | Un ejemplar del juego, tal como están impresos (por eso «Carroca» y «Abismo de Helm», sin artículo)                                                   |
| Qué regiones se tocan            | El mismo ejemplar, frontera a frontera                                                                                                                |
| Nación de cada región            | El diagrama «Naciones» de la página 9 del manual, comparado con los bordes de color del tablero                                                       |
| Villas, Ciudades y Baluartes     | Los símbolos del tablero (página 11): el símbolo de la Nación solo es una Villa; con un dibujo pequeño, una Ciudad; con un dibujo grande, un Baluarte |
| Fortificaciones                  | Página 11: Osgiliath y Vados del Isen                                                                                                                 |
| Ejércitos al empezar y refuerzos | Despliegue de Ejércitos, páginas 16 y 17                                                                                                              |
| Marcador Político al empezar     | Preparativos, paso 11                                                                                                                                 |
| Personajes                       | La carta de Gandalf el Gris (página 25) y una hoja de resumen hecha por aficionados: véase «Fuentes que no son el manual»                             |

## Cómo se decide si dos regiones se tocan

Según la página 10 del manual:

- Una línea blanca, o un río entre dos líneas blancas, es una frontera normal: las regiones se tocan.
- Los bordes de color de las Naciones también son fronteras normales.
- Una línea negra gruesa es terreno impasable. Si recorre **toda** la frontera entre dos regiones, no se tocan «bajo ninguna circunstancia». Si solo cubre una parte, se tocan por el resto.
- Los mares y los lagos no son regiones. Las islas sin nombre tampoco.
- Dos regiones que solo se tocan en un punto (una esquina) no se tocan.
- Las líneas rectas de los pliegues del tablero no son fronteras.

## Lo que hay ahora

- **105 regiones**, cada una con su nombre, su Nación si la tiene y su Asentamiento o Fortificación si lo tiene.
- **235 fronteras**, todas comprobadas de cerca en un ejemplar del juego.
- **El despliegue inicial** de las ocho Naciones y sus refuerzos.
- **Diez zonas** (`ZONES`), que agrupan las regiones en el buscador de la ventana «Mapa».
- **La ventana «Mapa»** (`src/modals/map.js` y `src/modals/map-forms.js`): arriba, el mapa completo, a todo el ancho; debajo, todo lo que se hace en él. Primero dice qué tocar y tiene el buscador de regiones. Al elegir una región aparece qué hay en ella y «¿Qué ha cambiado aquí?», con «Mover», «Atacar», «Quitar bajas», «Añadir tropas», «Corregir» y «Control y Personajes», cada uno con una línea que dice para qué es. Con un formulario abierto, tocar otra región en el mapa la elige como destino y el mapa la marca. El botón dice lo que va a apuntar («Mover todo el Ejército a Osgiliath») y, después, la región lo confirma con «Apuntado: …» y con lo que se sigue de ello. «Volver al mapa» sube hasta el mapa. Si la acción es tuya, el mapa marca dónde puede empezar con el dado que usas y, al elegir el Ejército, solo los destinos que permiten las reglas; los demás se dicen aparte, con su motivo (`src/engine/legal.js`). Las otras partes de la ventana son «Jugadas», «Marcador Político», «Cartas en mesa» y «Ejércitos».
- **El Marcador Político** (`src/engine/track.js` y `src/modals/map-track.js`): las cuatro casillas con la ficha de cada Nación y, por Nación, «Avanza», «Retrocede» y «Activar» o «Pasiva». Una Nación pasiva no entra en «En Guerra». El manual no dice que una captura active una Nación pasiva, así que en ese caso se queda a una casilla. La casilla de los Pueblos Libres se guarda en `state.map.track`; la de la Sombra es la del seguimiento.
- **Las cartas en mesa**: las del Ojo, con lo que las retira, y las tuyas. El Ojo no valora los efectos de las tuyas, porque sus reglas solo dicen qué hacer cuando una carta en juego le impide una acción (regla 19). Mientras tengas apuntada alguna que pueda impedírsela, cada acción suya te la recuerda.
- **Un dibujo propio** (`src/ref/map-shapes.js` y `src/ref/map-layout.js`), que genera un programa: véase «El dibujo».
- **Como un mapa de verdad** (`src/modals/map-chains.js` y `src/modals/map-ink.js`): cada línea se suaviza y lleva un ligero temblor de pluma, siempre el mismo, y la tierra de cada región es el anillo de sus líneas, así que dos vecinas comparten la misma línea. Los grandes ríos (el Anduin, el Isen, el Brandivino, el Entaguas, el Celduin y otros) van por las fronteras que marcan en el juego y sustituyen ahí a la línea de puntos: el Anduin nace donde se juntan el Monte Gundabad, el Nido de Águilas y la Carroca y desemboca en la Bahía de Belfalas, y el Brandivino sale del lago Evendim. La tierra es de pergamino, con manchas suaves de papel viejo y sin color de bando: cada Nación lleva su color por dentro del borde de sus regiones, y Mordor va en un pergamino más oscuro. En los bosques hay copas de árboles vistas desde arriba, cada una con su sombra y un brillo; las colinas son lomas y las ciénagas, matas de juncos. Las montañas siguen la cresta de cada cordillera, con una ladera iluminada, otra en sombra y la línea de la cresta; delante van las grandes y detrás dos filas más pequeñas. Ninguno de estos dibujos tapa un Asentamiento, una ficha o un nombre. Cada Asentamiento es un dibujo pequeño (castillo, torre entre casas, casa o torre sola), oscuro si es de la Sombra. El papel tiene grano y los bordes más oscuros. El mar es más oscuro mar adentro y más claro junto a la costa, con líneas que la siguen y una rosa de los vientos. Los Ejércitos son chinchetas del color de su bando con el número de unidades; con el mapa entero a la vista se dibujan más grandes, para que se lea el número. El mapa se acerca en cuatro tamaños. Son adornos dibujados en el propio mapa: no hay imágenes copiadas ni se descarga nada.

`test/map.js` comprueba que no se repite ningún nombre ni ninguna frontera, que todas las fronteras unen regiones que existen, que desde Bree se llega a cualquier región, que hay 2 Fortificaciones, 8 Baluartes de los Pueblos Libres y 8 de la Sombra, que ningún Ejército inicial pasa de 10 unidades y que las figuras de Sauron, Isengard y los Hombres del Sur y del Este suman lo que dice el manual. También comprueba el dibujo: cada región tiene su punto en tierra dentro de la hoja, la tierra de cada región contiene su punto, dos regiones vecinas se tocan en tierra, dos que no lo son solo se tocan al otro lado de una cordillera, y ningún nombre pisa otro. De las líneas ya dibujadas comprueba que la tierra dibujada de cada región contiene su punto, que los puntos y los nombres quedan en tierra dentro de la costa irregular y que un río solo va por una frontera del juego, nunca por una cordillera.

## El dibujo

El mapa no copia el del juego. Lo dibuja `scripts/draw-map.js` a partir de un boceto, `scripts/map-sketch.js`, que solo tiene hechos y notas a ojo: qué regiones rodean a cada una, en el sentido de las agujas del reloj; en qué parte de la hoja cae cada una, más o menos; cuáles tienen bosque, por dónde van las cordilleras y dónde está la isla. Con eso:

1. Coloca los puntos donde se juntan tres regiones, cada uno en medio de los que lo rodean, de modo que ninguna línea se cruza y las vecinas del dibujo son exactamente las del juego.
2. Los mueve poco a poco, como las burbujas de una espuma: cada región empuja hasta tener el sitio que necesitan su nombre y sus fichas, y las líneas se acortan.
3. Dobla cada línea para que parezca una costa, un río o un camino, y no una recta.
4. Busca dentro de cada región el mejor sitio para su Asentamiento y su nombre, y pone los bosques y las crestas de las montañas.

El resultado, `src/ref/map-shapes.js`, es siempre el mismo con el mismo boceto. Las formas y los tamaños, por tanto, no son los del tablero; lo que importa, qué regiones se tocan, sí.

## Fronteras comprobadas de cerca

Estas eran las dudosas, y así están en el tablero.

### Se tocan

- **Forlindon con Ered Luin del Norte y con Ered Luin.** La línea de la cresta es granate, el borde de los Enanos, igual que su frontera con Evendim. No es negra.
- **Colinas del Viento con Quebradas del Norte.** Un tramo entre Bree y las Landas de Etten.
- **Los Gamos con Cardolan.** Cardolan sube entre el Bosque Viejo y las Quebradas del Sur hasta Los Gamos.
- **Quebradas del Sur con Tierras Brunas del Norte.** Un tramo de río en la punta de abajo de las Quebradas del Sur.
- **Bosque de los Trolls con Acebeda.** Un tramo de río en la punta de abajo del Bosque de los Trolls.
- **Moria con Tierras Brunas del Norte.** El río en el borde de abajo de Moria, sin línea negra.
- **Carroca con Viejo Camino del Bosque.** El Viejo Camino sube por debajo del Bosque Negro Occidental hasta la Carroca.
- **Carroca con Bosque Negro Septentrional.** Toda la orilla este de la Carroca, por encima del Bosque Negro Occidental.
- **Dol Guldur con Tierras Pardas Orientales.** Un tramo corto en el borde de abajo de Dol Guldur.
- **Bosque Negro Meridional con Rhovanion Septentrional.** El borde de arriba del Bosque Negro Meridional, a la derecha del Bosque Negro Oriental.
- **Tierras de Nadie con Montañas de Ceniza.** Un tramo entre Dagorlad y Dorwinion Meridional.
- **Bosque de Druadan con Estemnet.** Al otro lado del río, en las bocas del Entaguas.
- **Minas Morgul con Ithilien del Norte y con Ithilien del Sur.** Su borde oeste es una línea blanca; la línea negra empieza más arriba (Morannon) y más abajo (Gorgoroth).
- **Osgiliath con Harondor del Oeste.** Al otro lado del Anduin, entre Pelargir e Ithilien del Sur.
- **Dagorlad con Morannon.** Un tramo de línea blanca entre las montañas.

### No se tocan

- **Orthanc con Fangorn.** Línea negra en toda la frontera.
- **Abismo de Helm con Edoras.** Oestemnet baja entre los dos hasta la montaña.
- **Lórien con Fangorn, y Lórien con Moria.** Línea negra.
- **Nido de Águilas con Puerta de los Trasgos.** Una franja del Antiguo Vado los separa.
- **Paso Alto con Acebeda.** Vados del Bruinen está en medio.
- **Paso Alto, Vados del Bruinen, Antiguo Vado y Campos Gladios con Moria.** Línea negra.
- **Monte Gundabad con el Bosque de los Trolls, Rivendel y la Carroca.** Línea negra. Con las Landas de Etten y el Nido de Águilas sí se toca, por un tramo de línea blanca.
- **Dagorlad con Dorwinion Meridional.** Solo se tocan en una esquina.
- **Minas Morgul con Morannon.** Línea negra.
- **Harondor del Este con Khand.** Una punta de Cercano Harad llega entre los dos hasta Mordor.

### El número de regiones

Hay 105 regiones con nombre. El manual no da la cifra; una página no oficial habla de 104 «localizaciones», sin decir cuáles cuenta.

## Las regiones, por zonas

- **Noroeste:** Forlindon, Ered Luin del Norte, Ered Luin, Puertos Grises, Harlindon, Colinas de la Torre, Ered Luin del Sur, Evendim, Arnor, La Comarca, Los Gamos, Bosque Viejo, Quebradas del Norte, Bree, Colinas del Viento, Quebradas del Sur, Cardolan, Minhiriath.
- **Montañas Nubladas:** Angmar, Monte Gram, Monte Gundabad, Landas de Etten, Bosque de los Trolls, Rivendel, Vados del Bruinen, Paso Alto, Puerta de los Trasgos, Nido de Águilas, Antiguo Vado, Acebeda, Moria, Campos Gladios, Valle Sombrío, Lórien.
- **Isengard y el oeste:** Tharbad, Tierras Brunas del Norte, Tierras Brunas del Sur, Enedwaith, Quebrada de Rohan, Orthanc, Fangorn, Drúwaith Iaur, Andrast.
- **Rohan:** Vados del Isen, Abismo de Helm, Oestemnet, Edoras, Folde, Estemnet, Parth Celebrant.
- **Gondor:** Anfalas, Erech, Dol Amroth, Lamedon, Lossarnach, Pelargir, Minas Tirith, Bosque de Druadan, Osgiliath.
- **Bosque Negro:** Carroca, Rhosgobel, Bosque Negro Septentrional, Bosque Negro Occidental, Brezal Marchito, Reino del Bosque, Viejo Camino del Bosque, Estrechos del Bosque, Bosque Negro Oriental, Valle Septentrional del Anduin, Valle Meridional del Anduin, Dol Guldur, Bosque Negro Meridional.
- **Erebor y Rhûn:** Erebor, Colinas de Hierro, Valle, Valle del Carnen, Rhovanion Septentrional, Valle del Celduin, Rhûn del Norte, Rhûn del Este, Rhovanion Meridional, Dorwinion Septentrional, Dorwinion Meridional, Rhûn del Sur.
- **Entre el Anduin y Mordor:** Tierras Pardas Occidentales, Tierras Pardas Orientales, Tierras de Nadie, Emyn Muil Occidentales, Emyn Muil Orientales, Dagorlad, Montañas de Ceniza, Ciénaga de los Muertos, Ithilien del Norte, Ithilien del Sur.
- **Mordor:** Morannon, Minas Morgul, Barad-dûr, Gorgoroth, Nurn.
- **Sur:** Harondor del Oeste, Harondor del Este, Cercano Harad, Lejano Harad, Umbar, Khand.

## Cómo usa el Ojo el mapa

En Opciones, «Usar el mapa» tiene tres valores (`settings.map`):

- **Responder** (`auto`): lo que el mapa sabe seguro lo contesta la aplicación y queda en el registro. Así empieza una partida normal.
- **Sugerir** (`suggest`): la pregunta se hace igual, con «El mapa dice: …» al lado. Así empieza la partida para aprender, para que el mentor explique qué mira el Ojo. El botón «Que conteste siempre el mapa», junto a esa nota, cambia a Responder y contesta la pregunta que está abierta.
- **No usarlo** (`off`): el mapa se puede consultar, pero el Ojo no lo mira.

### Tres respuestas: sí, no y no se sabe

`src/engine/sense.js` y `src/engine/mobile.js` leen en el mapa las palabras del glosario del Ojo: _valor_, _guarnición_, _amenaza_, _objetivo_, _agresivo_, _móvil_, _expuesto_ y _bloquear_. Cada lectura da verdadero, falso o «el mapa no basta», y los valores son intervalos. Una casilla se contesta solo cuando todas las formas de leerla dan lo mismo; si no, te lo pregunta.

Lo que el Ojo **contesta** y lo que el Ojo **hace** salen de las mismas opciones. Por eso un Sí siempre lleva a un movimiento que se puede hacer, y un No nunca esconde uno. Si el mapa sabe que una acción no es posible, el Ojo sigue con la siguiente (regla 36) y lo dice: «según el mapa, …».

Los empates los decide un dado (regla 3): con «Responder» lo tira la aplicación, y si no, el botón «Tirar el dado». El resultado se guarda hasta que el Ojo actúa, para que el mismo empate no cambie de respuesta a mitad de una decisión.

### Qué decide

- **La Fase 3 y la estrategia** (`src/engine/fellowship.js`): la ruta más corta de la Comunidad desde su figura hasta el Monte del Destino, con el Avance contado desde ella, y si hay o ha habido un Baluarte de la Sombra en el camino. La aplicación apunta cada movimiento de la figura, así que casi siempre sabe por dónde ha pasado. Si no lo sabe, te lo pregunta una vez.
- **Las amenazas y las plazas expuestas** (C5, M5 y la página Ejército): qué Baluarte está _bajo amenaza_ y cuál se atiende antes (regla 10), si se puede atacar al Ejército que amenaza, crear un Ejército _móvil_ a su lado, reforzar la guarnición o reclutar en ella.
- **Los Ejércitos** (`src/engine/army-plan.js`): qué Ejército mueve o ataca con cada casilla de la página Ejército y con un dado de Personaje, hacia dónde y con qué parte. Los dos movimientos de un dado de Ejército son de dos Ejércitos distintos (regla 9). También calcula las uniones de dos Ejércitos, la entrada en una plaza tuya vacía y en la región de la Comunidad.
- **El reclutamiento** (`src/engine/muster-plan.js`): qué figuras y en qué regiones, línea a línea de cada lista. Una línea que nadie cumple se salta (regla 38). Con Saruman en juego, la aplicación resuelve «La Voz de Saruman» (véase «Fuentes que no son el manual»).
- **Los Nazgûl, el Rey Brujo y Boca de Sauron** (`src/engine/figure-plan.js`): los recoge y los coloca de uno en uno, y mira el mapa otra vez antes de cada uno (reglas 49 y 50).
- **Las cartas** (`src/engine/card-plan.js` y `src/walk/decisions/card-reading.js`): si se pueden jugar, sin enseñártelas; dónde ponen sus tropas; qué Baluarte asaltan, con sus tres rondas; y qué Ejércitos mueven, de uno en uno, con la página de los diagramas que corresponde a la carta (regla 16).
- **Las batallas** (`src/engine/battle-plan.js`): quién lucha y quién forma la retaguardia, cuántos dados tira cada bando y con qué impacta, qué Carta de Combate le sirve al Ojo, qué figuras pierde, si sigue un asalto reduciendo una Élite, si se encierra o se retira, y si avanza al ganar. A ti te propone tus bajas y te ofrece encerrarte o retirarte cuando el manual lo permite.

Cuando el Ojo tiene un plan, lo dice en la pantalla: «Según el mapa, el Ojo recluta 1 Élite en Moria (más cerca de un objetivo de una Nación activa)». Al pulsar el botón del paso, la aplicación lo pone en el mapa dentro de la misma acción, así que «Deshacer» lo quita todo junto. Con «No es posible» no se mueve nada.

### Lo que se sigue de cada cambio

Los movimientos del Ojo y los tuyos pasan por `src/engine/consequences.js`, que aplica lo que manda el manual y lo cuenta en el registro y en «En tu mesa, además»:

- un Asentamiento vacío cambia de manos cuando entra un Ejército enemigo, y su Nación avanza en el Marcador Político;
- una Nación atacada se activa y avanza una casilla, una sola vez por batalla;
- un asedio empieza, con lo que no cabe en el Baluarte de vuelta a los refuerzos, y acaba cuando se va quien asedia o cae la guarnición;
- cuando cae la última unidad de un Ejército, caen sus Líderes y sus Personajes, y los Nazgûl vuelven a los refuerzos. Si ha sido por una carta de Evento, los Nazgûl y los Personajes se quedan (manual, páginas 23 y 30).

El seguimiento del tablero va detrás (`src/engine/follow.js`): los Puntos de Victoria, los Nazgûl en juego, dónde está la Comunidad y qué Compañeros la han dejado. Sigue los cambios, no los totales, así que lo que corriges a mano se queda como lo dejas.

### Lo que apuntas tú

En la Fase 5, la tarjeta «Te toca a ti» tiene «¿Qué has hecho?». `src/engine/fellowship.js` y `src/engine/hunt.js` llevan la Comunidad: avanzar, la Tirada de Búsqueda del Ojo con sus repeticiones, el daño, esconderse, declararla, entrar en Mordor y cada paso por su Marcador. Los demás botones abren la ventana «Mapa» por el formulario que toca. La aplicación rechaza lo que el manual no permite, con el motivo: entrar donde hay un enemigo (es un ataque), pasar de 10 unidades (o de 5 dentro de un Baluarte asediado) o llevar a otra región un Ejército asediado sin atacar.

La aplicación cuenta los dados que os quedan (`src/engine/turns.js`), así que sabe a quién le toca y cuándo puede pasar el Ojo. Si le dices qué te ha salido, o los tira ella, eliges el dado con el que actúas y la tarjeta enseña solo lo que ese dado paga (`src/engine/fp-dice.js`). En las batallas del mapa también puede tirar los dados de los dos (`src/engine/battle-roll.js`): un 1 siempre falla y un 6 siempre impacta (manual, página 29).

La copia del tablero recuerda las últimas jugadas de los dos bandos (`src/engine/plays.js`).

### El lector de jugadas

La parte «Jugadas» de la ventana «Mapa» (`src/engine/reader.js`) dice qué puede hacer cada bando con las figuras que hay en el mapa, y tu tarjeta de turno lo resume en «Qué puede hacer el Ojo y qué teme»:

- **Las plazas que puede tomar sin luchar**: Villas, Ciudades y Baluartes del enemigo sin ningún Ejército dentro, a uno o dos movimientos del mismo Ejército, con los Puntos de Victoria que valen y si bastan para ganar.
- **A quién puede atacar**, con los dados que tira cada uno. Del Ojo dice también si su Ejército es _agresivo_ (regla 15).
- **Adónde van sus Ejércitos**: el objetivo más cercano de cada Ejército _móvil_, cuando es uno solo y es seguro.
- **Lo que teme**: tus Ejércitos que _amenazan_ un Baluarte suyo, según el glosario.
- **Hacia dónde vas**: la Ciudad o el Baluarte de la Sombra más cercano al que te acercan tus movimientos de este turno y del anterior. Es una suposición.

Es una explicación. El Ojo no la usa: sigue decidiendo con sus diagramas y, si lo tiene, con su plan, así que puede dejar pasar una plaza abierta que aquí aparece. No cuenta las cartas ni los dados que queden.

### El plan de campaña

Con el mismo tablero, los diagramas acaban casi siempre en la misma elección, así que las primeras jugadas del Ojo se repetían mucho. Con la opción «Con su propio plan» (`src/engine/campaign.js`), el Ojo mira el mapa al empezar cada turno y elige un frente:

| Frente    | Plazas que quiere                   | Naciones, por orden          |
| --------- | ----------------------------------- | ---------------------------- |
| Gondor    | Minas Tirith, Dol Amroth y Pelargir | Sauron, Isengard, Sur y Este |
| Rohan     | Abismo de Helm y Edoras             | Isengard, Sauron, Sur y Este |
| Los Elfos | Lórien y Rivendel                   | Sauron, Isengard, Sur y Este |
| El norte  | Erebor, Valle y el Reino del Bosque | Sauron, Isengard, Sur y Este |

- **Qué mira**: los Puntos de Victoria que quedan por tomar en cada frente, las tropas de la Sombra que pueden llegar (cuentan menos cuanto más lejos están) y las que tienes tú en esas plazas y al lado. Con eso puntúa cada frente y elige uno al azar: los mejores salen más veces, pero salen todos.
- **Cuándo cambia**: si ya no queda nada que tomar allí, o si el frente vale menos del 40 % que el mejor, porque lo has reforzado o porque el Ojo ha perdido sus tropas. Con 5 Puntos de Victoria deja el plan y va a por los que le faltan como dicen sus diagramas.
- **En qué influye**: una plaza de su plan cuenta como si estuviera dos regiones más cerca; entre los Ejércitos y las uniones posibles, y después de las prioridades de los diagramas, van antes los de la zona del plan; recluta cerca de esas plazas, y lleva a la guerra primero a la Nación que tiene al lado.
- **En qué no influye**: las reglas del juego, las casillas de los diagramas, las amenazas a sus Baluartes, la Comunidad, la Búsqueda, las cartas y los dados.

**No es del manual ni de los diagramas de Queller Bot**: es propio de esta aplicación. Por eso es una opción. Sin ella, el Ojo sigue los diagramas al pie de la letra; así empiezan las partidas para aprender.

Se ajustó con el simulador (`test/simulate.js`, véase `docs/testing.md`). Con 300 partidas de cada clase, las mismas semillas y el nivel Normal:

| Medida                                                   | Sin plan | Con plan |
| -------------------------------------------------------- | -------- | -------- |
| Partidas que gana el Ojo                                 | 77 %     | 77 %     |
| Turnos que dura la partida                               | 14,9     | 14,7     |
| Parecido entre las seis primeras jugadas de dos partidas | 0,27     | 0,21     |
| Primer ataque a Minas Tirith                             | 8 %      | 18 %     |
| Primer ataque al Abismo de Helm                          | 28 %     | 17 %     |
| Primera plaza que toma, la más repetida                  | 33 %     | 20 %     |

El parecido va de 0 (ninguna jugada en común) a 1 (las mismas). El frente con más ataques de toda la partida cambia poco (Gondor, un 47 % sin plan y un 46 % con él): el plan varía sobre todo cómo empieza la guerra. En Difícil no está claro si el plan le cuesta algo: en una muestra de 300 partidas ganó el 78 % con él y el 79 % sin él, y en otra de 360, el 72 % y el 79 %. También se probó un plan que iba antes que las prioridades de los diagramas y que no se dejaba nunca: variaba algo más, pero el Ojo parecía ganar menos (78 % frente a 86 % en 120 partidas).

El mentor también usa el mapa: «Lo que veo en el mapa» (`src/mentor/map.js`) avisa de lo que amenaza a tus Ejércitos y a tus plazas, y las acciones que guía quedan apuntadas en él (`src/mentor/on-map.js`). Los cinco turnos preparados llevan sus propios movimientos (`src/mentor/opening-board.js`), así que al terminar el turno 5 el mapa ya coincide con tu mesa.

## Cómo se han leído las frases que admiten más de una lectura

Los diagramas y el glosario no lo dicen todo. Estas son las lecturas que usa la aplicación. Puedes corregir al Ojo siempre que no estés de acuerdo (regla 51).

### Ejércitos

- Basta con que se pueda ganar en una de las rutas igual de cortas hacia el objetivo para que un Ejército sea _móvil_.
- El Ojo solo ataca con Ejércitos _agresivos_ (regla 15). Por eso, un Ejército de 10 unidades junto a una guarnición más fuerte no es _móvil_ si no lleva al Rey Brujo ni 5 de Liderazgo.
- Cuando un Ejército no puede moverse entero (regla 4, límite de apilamiento, fronteras de una Nación que no está En Guerra), se mueve la parte de más _valor_ que no incumple ninguna regla, y el resto se queda.
- Una guarnición encerrada en mitad del camino deja la ruta sin decidir, salvo que también se le pueda ganar.
- Dos objetivos del mismo tipo a la misma distancia se deciden con un dado. En las casillas y las líneas que dicen «un objetivo» sin más, vale cualquiera de los del Ejército.
- Atacar a un Ejército que _bloquea_ el camino cuenta como avanzar hacia el objetivo. Si pasa en la casilla «Mover» de la _amenaza_, la pregunta ofrece también «Atacó», que gasta el dado entero.
- Cuando se mueve una sola unidad, es un Regular si lo hay. Con un dado de Personaje la acompaña un Nazgûl, porque hace falta un Líder.
- Para unir dos Ejércitos se comparan sus valores sin la bonificación de la región. Si se mueven los dos, los dos tienen que acercarse a su objetivo.
- En el segundo movimiento de un dado de Ejército, las casillas que preguntan por el tablero se leen tal como está. Las que preguntan qué puede hacer un Ejército dejan fuera al que ya se ha movido, también si se ha unido a otro (regla 9).
- Boca de Sauron entra en juego en una región con un Baluarte de Sauron que no hayas conquistado ni asedies. El Ojo la elige por donde empieza el propio diagrama («MoS»): si alguna tiene un Ejército de la Sombra, con «Prioridad de Ejército»; si no, con «Prioridad de Asentamiento».
- La regla 4 vale también para el Rey Brujo y Boca de Sauron cuando dejan una guarnición.
- Boca de Sauron no entra ni sale de una región con un Baluarte de la Sombra que tú asedias. Si tiene dos caminos iguales, decide un dado.
- La _amenaza_ compara el _valor_ del Ejército «como atacante». El glosario no dice si cuentan todas sus unidades o solo las de las Naciones que ya están cerca de la guerra: se calcula de las dos formas y, si no coinciden, se pregunta.
- En C5 y M5, un No a «Un movimiento puede crear un Ejército móvil» lo dices tú cuando un dado de Ejército, con sus dos movimientos, quizá sí podría. Lo mismo pasa con «puede aumentar el valor de la guarnición» cuando quizá baste un Nazgûl o un Servidor (regla 10).
- En «Puede crear un objetivo expuesto», la primaria es el Asentamiento más cercano a la plaza que quedaría expuesta.

### Batallas

- Al retirarse, el Ejército va entero a una región libre. Las unidades de una Nación que no está En Guerra pueden cruzar la frontera, y Saruman se queda.
- Al avanzar después de ganar, va la parte de más _valor_ que no incumple ninguna regla. Las Naciones que no están En Guerra se quedan como retaguardia. La regla 6 no se aplica, porque el avance es parte del ataque.
- «Gana la partida» cuenta los Puntos de Victoria del seguimiento o los del mapa, los que sean más. «Anula una amenaza» es una amenaza que ahora es segura y desaparece con el avance.
- A una guarnición asediada solo la puede asaltar el Ejército que la asedia (regla 5). Uno que está en la región de al lado, por fuerte que sea, tiene que entrar antes en el asedio.
- «Agresivo si la batalla continúa», en un asalto, se mide después de reducir la Élite que hace falta para seguir.
- Lo que pasa de cinco unidades sale del Baluarte cuando entra el enemigo y empieza el asedio. El Ojo conserva las cinco que más valen, y una de cada Nación si puede.
- El ×1,5 de un Baluarte y el límite de cinco unidades cuentan en las bajas solo cuando el Ejército está dentro.
- La Élite que se reduce es la que deja el Ejército con más _valor_.
- Dos repartos de bajas igual de buenos se deciden con un dado, que la aplicación tira una vez por paso.
- Las tres rondas de «Grond, Martillo Infernal» y «Los Combatientes Uruk-hai» no piden reducir una Élite, y el Ojo las lucha con cualquier estrategia mientras su Ejército sea _agresivo_ (regla 1). Después de la tercera sí hace falta.
- Con «Asalto Implacable», el Ojo se hace tantos de los dos impactos como pueda sin que su Ejército deje de ser _agresivo_ (regla 13). Lo demás que una Carta de Combate deja elegir sigue la estrategia y, si no está claro, un dado (regla 17).
- Si defiende el Ojo, la regla 13 se contesta solo cuando sale lo mismo contando y sin contar su propia bonificación de defensa.
- En los datos de la batalla, el Rey Brujo cuenta 2 de Liderazgo de los Nazgûl, y las Naciones que no están En Guerra no cuentan cuando atacan.

### El turno y la Comunidad

- El Ojo pasa siempre que llega a la casilla y puede, es decir, cuando le quedan menos dados que a ti (manual, páginas 18 a 21).
- «Baluarte de la Sombra» en la ruta de la Comunidad es uno de los suyos que todavía controla (manual, página 39). La ruta va a la puerta más cercana, Morannon o Minas Morgul.
- Si dos rutas igual de cortas no dan lo mismo, un dado elige en el cruce que importa (regla 3).
- «Ya ha pasado uno» cuenta el viaje entero. Desde Rivendel, todas las rutas más cortas pasan por Moria.
- La aplicación descarta «Bandadas de Crebain» en la primera Tirada de Búsqueda con dados.
- «Asentamiento de los Pueblos Libres» va por la Nación de la plaza, aunque la controle la Sombra.

### Cartas

- Una carta que solo puede cumplir una parte de lo que dice se juega igual, y se cumple hasta donde se pueda (manual, página 22). Solo la deja fuera un párrafo sin ningún efecto. Dos textos alternativos no son dos párrafos.
- Una carta de reclutamiento puede hacer «lo mismo que el dado» (regla 21) solo cuando lo que le queda por poner son dos unidades o menos, cada una en su región. En ese caso te lo pregunta.
- Las Cartas de Combate se juzgan con la situación del principio de la ronda, y solo mientras los datos de la batalla sean los del mapa.
- Una carta de asedio no se juega si el Ejército que asedia es pasivo (regla 21).
- Una carta que recluta en tres sitios va a la primaria y a los dos más cercanos a ella.
- «Las Sombras se Reúnen» (un Ejército, hasta tres regiones) y «La Sombra se Extiende» (dos Ejércitos, hasta dos regiones) juntan Ejércitos con la «Prioridad de unir» de la página Ejército. Van primero las uniones que un dado no puede hacer, las de regiones que no son vecinas (regla 21), y de ellas, las que aceptaría esa página. Entre dos caminos posibles se toma el que puede seguir el Ejército entero, después el que despierta a menos Naciones pasivas y después el más corto. El segundo Ejército nunca es el que ya se ha movido.
- «Regular o de Élite» es primero Élite, salvo donde la lista pone antes el Regular. Si no hay sitio para todas, entran antes las Élites. Si los refuerzos no llegan para todas las regiones, las repartes tú.
- «Trolls de las Colinas» mejora dos Regulares de un mismo Ejército, elegido con «Prioridad de Ejército» (regla 16).
- «El Capitán Negro al Mando», «Los Espectros del Anillo Están de Viaje» y «La Sombra se Mueve» recorren la página Ejército una vez por cada Ejército. Solo el primero puede atacar, y un ataque acaba la carta.
- En las cartas de Evento, el Rey Brujo cuenta como un Nazgûl (manual, página 24). En las que mueven a los Nazgûl, va el primero si no está con un Ejército _móvil_ y puede unirse a uno o crearlo.

Siempre puedes pulsar «No se puede jugar»: el Ojo elige otra carta.

## Fuentes que no son el manual

- **Liderazgo, Fuerza de Combate y Nivel de los Personajes.** El manual solo enseña la carta de Gandalf el Gris (página 25). Los demás salen de la [hoja de resumen de Order of Gamers](https://www.orderofgamers.com/games/war-of-the-ring) (versión 7.5), hecha por aficionados. Compáralos con tus cartas:

  | Personaje               | Nivel | Fuerza de Combate | Liderazgo |
  | ----------------------- | ----- | ----------------- | --------- |
  | Gandalf el Gris         | 3     | +1                | 1         |
  | Gandalf el Blanco       | 3     | no suma           | 1         |
  | Trancos                 | 3     | +1                | 1         |
  | Aragorn                 | 3     | +1                | 2         |
  | Boromir, Legolas, Gimli | 2     | +1                | 1         |
  | Meriadoc, Peregrin      | 1     | no suma           | 1         |
  | Rey Brujo               | vuela | no suma           | 2         |
  | Boca de Sauron          | 3     | no suma           | 2         |
  | Saruman                 | 0     | no suma           | 1 o 2     |

- **El Liderazgo de Saruman** no se ha podido confirmar. Cuando entra en juego, la aplicación te pide una vez que lo mires en su carta. Mientras no lo sepa, calcula con los dos valores y pregunta si no dan lo mismo.
- **La Voz de Saruman.** El manual no reproduce la carta. La regla 33 dice cuándo la usa el Ojo, y cómo funciona se ha tomado de la [página de preguntas frecuentes de RulesPal](https://www.rulespal.com/war-of-the-ring/faq/voice-of-saruman), que recoge el consenso de quienes juegan, no una respuesta oficial. La pantalla te recuerda que lo compruebes en la carta. Te lo deja a ti cuando no sabe si Orthanc está bajo amenaza, cuando solo se puede mejorar una unidad y cuando un Asentamiento de Isengard no puede recibir su Regular.
- **Tus cartas que se quedan sobre la mesa.** La lista de siete (`src/ref/fp-table-cards.js`) sale de la guía de estrategia de Ares Games sobre los Eventos de los Pueblos Libres. Algunos de sus títulos en español son una traducción propia: manda el de tu carta.

## Qué sigue preguntando el Ojo

- **Si una carta es jugable**, cuando el mapa no está seguro: por ejemplo «Gran Hueste», como Carta de Combate.
- **Por dónde llegó la Comunidad**, si el mapa no la ha visto moverse o hay dos caminos posibles.
- **Tus cartas y tus dados**: la aplicación no ve tu mano y, si no le dices tus dados, tampoco qué resultado tiene cada uno. Por eso pregunta, por ejemplo, si te queda un dado de Voluntad del Oeste.
- **Un _objetivo_ o un Ejército _móvil_ que depende de algo dudoso**: el Liderazgo de Saruman, una guarnición encerrada en el camino o dos formas de contar que no coinciden.
- **Sin el seguimiento del tablero**, todo lo que depende de qué Naciones están En Guerra.
- **Con Guerreros de la Tierra Media**, la amenaza de los Ents a Orthanc y lo que depende de las facciones.
- **En una partida guardada antes de que hubiera mapa**, todo, hasta que pulses «Ya coincide con mi mesa».
