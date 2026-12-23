# El Ojo sin Párpado

**Un rival automático para jugar en solitario a Guerra del Anillo.** Tú llevas a los Pueblos Libres; el Ojo lleva a la Sombra: tira sus dados, guarda sus cartas, lee el mapa, decide y mueve.

**[Jugar en el navegador](https://gviya.github.io/ojo-bot/)**, sin instalar nada.

![El mapa de la aplicación al empezar una partida](docs/img/mapa.jpg)

Proyecto de [gviya](https://github.com/gviya), hecho con ayuda de IA (Claude) y basado en [Queller Bot](https://boardgamegeek.com/filepage/141333/queller-bot-solo-play), de Quitch. No es oficial y no se vende: es una herramienta gratuita hecha por afición. En [Licencia y créditos](#licencia-y-créditos) está qué viene de cada sitio.

## Qué hace

En papel, un rival automático te obliga a tirar sus dados, guardar sus cartas y recorrer sus diagramas. Aquí lo hace la aplicación, y tú solo mueves las piezas en la mesa:

- **El Ojo juega solo.** Tira sus dados, lleva la Casilla de Búsqueda, roba y juega sus cartas, y solo te enseña una cuando la juega. Te dice qué hace, cómo se hace en la mesa y por qué.
- **Sabe leer el mapa.** Tú apuntas lo que haces; el Ojo mueve ahí sus propias figuras y mira lo que necesita saber, así que casi no pregunta. Cuando pregunta, lo hace con palabras sencillas y te ayuda a comprobarlo.
- **Tiene su propio plan.** Mira el tablero y decide por dónde llevar la guerra, para que dos partidas no se parezcan. También puede seguir al pie de la letra los diagramas de Queller Bot.
- **Cuenta las batallas contigo:** cuántos dados tira cada bando, con qué impacta y qué figuras pierde.
- **Te enseña a jugar.** Un mentor te acompaña en una partida para aprender, con los cinco primeros turnos preparados.
- **Cuatro niveles de dificultad**, sin trampas.
- **Material de consulta:** una guía rápida del juego de mesa, un glosario y un dibujo de cada componente, con la página del manual.

Necesitas un ejemplar de Guerra del Anillo (2.ª edición): la aplicación no sustituye el tablero, las figuras, los dados ni las cartas. Se puede jugar con Guerreros de la Tierra Media, y para eso necesitas esa expansión.

Se puede usar con el teclado y con un lector de pantalla, en el ordenador, en una tableta y en un teléfono. Su objetivo es cumplir las WCAG 2.2 en el nivel AAA; [docs/wcag-2.2.md](docs/wcag-2.2.md) es el registro de conformidad.

| Una partida                                   | El mapa, de noche                                      |
| --------------------------------------------- | ------------------------------------------------------ |
| ![La pantalla de juego](docs/img/partida.jpg) | ![El mapa con el tema oscuro](docs/img/mapa-noche.jpg) |

## Cómo se usa

### Ponerla en marcha

Lo más rápido es [abrirla en el navegador](https://gviya.github.io/ojo-bot/). Las partidas se guardan en ese navegador y no se envían a ningún sitio.

Es una página web de un solo archivo, así que también puedes generarla y usarla sin conexión. Necesitas [Node.js](https://nodejs.org/) 24 o posterior:

```text
git clone https://github.com/gviya/ojo-bot.git
cd ojo-bot
npm ci
npm run build
```

`npm run build` escribe `index.html`: ábrelo en un navegador. Las partidas se guardan solas en el navegador en el que juegas; Guardar / Cargar conserva copias en ranuras y puede escribir una partida en un archivo para continuarla en otro dispositivo.

### Aprender a jugar con el mentor

Elige «Para aprender, con un mentor» en la pantalla Nueva partida y pulsa «Empezar la partida». Es una partida lenta con el juego básico: el panel «Tu mentor» te dice qué hacer, cómo se hace y por qué.

- **En los cinco primeros turnos**, si los quieres preparados, los dados y las cartas ya están elegidos: el mentor te dice qué pieza mover, adónde y por qué, y cada turno enseña algo nuevo. Después la partida sigue al azar.
- **Antes de empezar**, te guía por la preparación, componente a componente, y explica cómo se gana.
- **En cada fase**, la primera vez la explica entera; después solo la recuerda.
- **En tu turno**, le dices qué ha salido en tus dados (o los tira él) y te propone las acciones por orden, con sus motivos. Eliges una y te guía: si avanzas la Comunidad, tira por la Sombra, resuelve la Loseta de Búsqueda, te aconseja cómo asumir el daño y actualiza el seguimiento del tablero.
- **En el turno del Ojo**, te dice qué buscaba la Sombra con su acción y te guía en las batallas. En esta partida el Ojo te hace sus preguntas a ti, con lo que dice el mapa al lado, para que aprendas qué mira. Cuando ya te las sepas, pulsa «Que conteste siempre el mapa» y solo te preguntará lo que el mapa no sabe.
- **Cuando aparece algo nuevo** (te descubren, llega un Servidor, un ataque, un asedio, una plaza que cae, otro Guía, Gandalf el Blanco, Aragorn, la entrada en Mordor), se para y lo explica.
- **Los Compañeros**: recuerda quiénes siguen en la Comunidad y quién es el Guía, y te avisa cuando hay que elegir otro.

El mentor conoce las reglas y lo que hay en el mapa: apunta en él lo que haces guiado por él y, en tu turno, te avisa en «Lo que veo en el mapa» de los Ejércitos de la Sombra que pueden atacar a los tuyos, de tus Ciudades y Baluartes expuestos, de lo peligrosa que es la Búsqueda donde está la Comunidad y de los Baluartes que amenazas. No ve tus cartas. En Opciones puedes cambiar su ayuda a «Solo consejos y recordatorios», quitarla o ponerla en una partida normal.

Para la siguiente partida, el botón «Guía rápida» resume el juego en una ventana: el turno, los dados, la Comunidad, la política, las batallas y lo demás, con la página del manual.

### Elegir la dificultad

Se elige en Nueva partida y se puede cambiar en Opciones. **Normal** juega como Queller Bot, si además le quitas su propio plan (véase más abajo). **Fácil** es más prudente y menos hábil. **Difícil** y **Muy difícil** atacan antes, te buscan más y aprovechan mejor las cartas y los dados. En ningún nivel hace trampas: tira los mismos dados, roba las mismas cartas y cumple el manual.

Fácil, Difícil y Muy difícil son propios de esta aplicación: no son de Queller Bot ni del manual.

### Elegir cómo juega el Ojo

Con los diagramas de Queller Bot, el Ojo empieza casi todas las partidas de la misma manera. **Con su propio plan**, mira el mapa al empezar cada turno y decide hacia dónde lleva la guerra: Gondor, Rohan, los Elfos de Lórien y Rivendel o el norte. Elige al azar, pero con más probabilidad donde ve más ventaja, y cambia de idea si le cierras el paso. Las reglas y las prioridades más urgentes de sus diagramas no cambian.

En Nueva partida viene marcado. Desactívalo, allí o en Opciones, para jugar contra Queller Bot tal como es. En las partidas para aprender viene desactivado. El plan es propio de esta aplicación: no es de Queller Bot ni del manual.

### Jugar una partida

1. **Nueva partida.** Elige cómo quieres jugar. En una «Partida completa», la aplicación lleva los dados, las cartas y las figuras del Ojo. «A mi medida» te deja elegir qué lleva ella y qué llevas tú en la mesa. Si juegas con Guerreros de la Tierra Media, márcalo aquí. La primera tirada decide la estrategia inicial del Ojo: tira tú el dado o pulsa «Tíralo por mí».
2. **Qué toca ahora.** Esa tarjeta dice siempre en qué momento estáis, qué haces tú en la mesa y qué botón sigue. El Ojo se prepara (Fases 1 a 4) con uno o dos botones. En la Fase 5 enseña los dados que os quedan a cada uno y a quién le toca. Puedes solo contar los tuyos, decirle qué te ha salido («Apuntar mis dados») o dejar que los tire ella: en los dos últimos casos eliges el dado con el que actúas y te enseña solo lo que puedes hacer con él. El Ojo pasa él solo cuando debe pasar.
3. **Apunta lo que haces.** En «¿Qué has hecho?» tienes «Muevo la Comunidad» (la aplicación avanza la Ficha de Avance y te dice cuántos dados tira el Ojo en la Búsqueda y con qué resultado te encuentra), «Muevo un Ejército», «Ataco», «Recluto», «Avanzo una Nación» y «Otra cosa en el mapa». Cada uno abre el mapa por donde hace falta, con las regiones donde puedes hacerlo marcadas y, después, solo los destinos que permiten las reglas. «Qué puede hacer el Ojo y qué teme» te resume lo que tiene a su alcance. Después pulsa «Ya he actuado: le toca al Ojo», o «Paso».
4. **El Ojo actúa.** Te dice qué hace: «Según el mapa, el Ojo mueve el Ejército de Minas Morgul a Ithilien del Norte». Hazlo en tu mesa y pulsa «Hecho»: la aplicación lo pone en el mapa. Si pasa algo más (cae una plaza, una Nación avanza en el Marcador Político), lo dice en «En tu mesa, además». Si las reglas del juego se lo impiden, pulsa «No es posible» y buscará otra cosa. Con una carta, «No se puede jugar» hace que elija otra. «Tirar el dado» resuelve un empate entre dos opciones iguales. En «Cómo se hace» y «Cómo lo ha decidido el Ojo» tienes los detalles.
5. **Cuando pregunta.** El Ojo mira el mapa y solo te pregunta lo que no puede saber: una carta tuya, por dónde llegó la Comunidad o una situación que admite varias lecturas. «Cómo comprobarlo» dice qué mirar en el tablero y «Ayúdame a comprobarlo» lo resuelve con preguntas más pequeñas. Los términos en cursiva muestran su definición al pasar el ratón, situar el foco o tocarlos. En Opciones, «Usar el mapa» cambia quién contesta: la aplicación, tú con su sugerencia al lado, o tú sin el mapa.
6. **Las batallas.** Pulsa «Batalla» en la tarjeta (o «Atacar» en el mapa, si atacas tú). La aplicación dice quién lucha y quién se queda en la retaguardia, y cuántos dados tira cada uno y con qué impacta. Elige tu Carta de Combate antes que el Ojo (regla 14). Tirad los dados en la mesa y cuenta los impactos, o pulsa «Que la aplicación tire por los dos» y los cuenta ella: después dice qué pierde el Ojo, te propone tus bajas y las quita del mapa. Antes de cada ronda puedes encerrarte en el Baluarte o retirarte. Si prefieres resolverla entera en la mesa, pulsa «Ya la he resuelto: apuntar las bajas».
7. **Errores al jugar.** Deshacer revierte tu última acción, hasta 60 pasos. Guardar / Cargar conserva copias en ranuras o lleva una partida a otro dispositivo.
8. **Guía rápida, Componentes, Glosario, Diagramas, Reglas y Valor de Ejército** están en el menú **Consultar** de la cabecera de la pantalla de juego; **Mapa**, **Ayuda** y **Opciones** tienen su propio botón. En una pantalla estrecha quedan a la vista Deshacer y Mapa, y el resto se agrupa en el menú Herramientas. La cabecera de la pantalla Nueva partida tiene Ayuda, Guía rápida y Componentes.

Las opciones de las cartas y de la expansión no cambian durante la partida; las otras se pueden cambiar en Opciones. Cuando la aplicación guarda las cartas del Ojo, si pulsas «No es posible» en una acción de la Fase 5 te pregunta si la han bloqueado tus cartas «Un Poder Demasiado Grande» o «El Poder de Tom Bombadil»: en ese caso, el Ojo retira la carta si puede pagarlo (un Dado de Acción, una Carta de Evento de Ejército y una de Personaje), y esa es su acción.

### El mapa

El botón «Mapa» abre el mapa completo y, debajo, todo lo que se hace en él.

- **Tablero.** Es un dibujo propio: las regiones, sus nombres y las que se tocan son las del juego, pero las formas no copian las del tablero. Cada Nación lleva su franja de color. Encima están las tropas: el número son las unidades y el color, el bando. Toca una región, o búscala por su nombre, y debajo del mapa verás qué hay en ella y «¿Qué ha cambiado aquí?»: «Mover», «Atacar», «Quitar bajas», «Añadir tropas», «Corregir» y «Control y Personajes». Para mover, elige si va todo el Ejército o una parte y toca en el mapa adónde va. El botón dice lo que va a apuntar («Mover todo el Ejército a Osgiliath»). La aplicación aplica lo que se sigue de ello según el manual: una plaza que cambia de manos, un asedio que empieza o acaba, una Nación que se activa.
- **Jugadas.** Qué plazas puede tomar cada uno sin luchar, a quién puede atacar y con cuántos dados, qué teme el Ojo y hacia dónde parece que vas. Es una explicación del tablero: el Ojo sigue decidiendo con sus reglas, y no cuenta las cartas. Si juega con su propio plan, «Ver el plan del Ojo» te lo enseña; está cerrado para que no lo veas sin querer.
- **Marcador Político.** Empieza como en tu mesa. Avanza solo con los ataques, las capturas y las acciones del Ojo; lo demás lo mueves con «Avanza», «Retrocede» y «Activar».
- **Cartas en mesa.** Las del Ojo (como «La Locura de Denethor», con lo que la retira; si la aplicación no lleva sus cartas, las eliges de una lista) y las tuyas, que eliges de una lista de las que se quedan sobre la mesa o apuntas por su título. El Ojo no valora los efectos de tus cartas, porque sus reglas no lo hacen: mientras tengas alguna apuntada, cada acción suya te la recuerda y, si una se la impide, pulsas «No es posible» y el Ojo intenta retirarla (regla 19).
- **Ejércitos.** La lista de lo que hay en cada región, para comprobar de un vistazo que el mapa y tu mesa coinciden.

El seguimiento del tablero (los puntos, la Corrupción, los Personajes, las Naciones) sigue al mapa: lo que apuntas en uno no hay que repetirlo en el otro. [docs/mapa.md](docs/mapa.md) explica qué sabe leer el Ojo en el mapa, cómo decide y qué sigue preguntando.

### Informar de un problema

Si la propia aplicación falla (un paso que no tiene sentido o que no coincide con las reglas o los diagramas, una carta o un dado mal gestionados, un botón que no hace nada), abre Opciones y pulsa Exportar registro de depuración. El registro contiene el estado de la partida, las últimas acciones que hiciste y los errores. También muestra las cartas ocultas del Ojo, así que léelo solo si no te importa verlas.

Abre una [incidencia en GitHub](https://github.com/gviya/ojo-bot/issues) con ese registro y una descripción de lo que esperabas. No se los envíes al autor de Queller Bot: los fallos de esta aplicación no son suyos.

## Desarrollo

Las fuentes son módulos ES en `src/`, que esbuild reúne en un único archivo, `index.html`. Con Node 24 instalado, `npm ci` prepara el proyecto, `npm run build` genera la página y `npm run verify` ejecuta todos los linters y todas las pruebas de Node; ejecútalo antes de cada commit.

- [CONTRIBUTING.md](CONTRIBUTING.md): cómo informar de un problema y cómo enviar un cambio.
- [docs/development.md](docs/development.md): todos los scripts de npm, la construcción, el flujo de integración continua y las convenciones.
- [docs/architecture.md](docs/architecture.md): cómo está organizado el código, capa por capa.
- [docs/mapa.md](docs/mapa.md): cómo se pasó el tablero a datos, qué lee el Ojo en él y cómo decide.
- [docs/testing.md](docs/testing.md): qué comprueba cada prueba y qué no pueden ver.
- [docs/wcag-2.2.md](docs/wcag-2.2.md): el registro de conformidad con las WCAG 2.2.

## Licencia y créditos

El Ojo sin Párpado es de gviya y está hecho con ayuda de IA: Claude, de Anthropic. Se apoya en el trabajo de Quitch:

- **Queller Bot for War of the Ring** (versión 3.3), © Quitch, con licencia [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/deed.es): los diagramas, las reglas y el glosario con los que decide el Ojo. Aquí están traducidos al español y adaptados.
- **[Queller Bot Runner](https://github.com/Quitch/wotr-queller-bot)**, © Quitch, con licencia MIT: el programa del que parte este código.

El mapa y sus decisiones, el plan de campaña, los niveles, las batallas, el mentor, la guía rápida, los dibujos y el simulador se han hecho para este proyecto. [CREDITOS.md](CREDITOS.md) lo explica con detalle.

El código tiene [licencia MIT](LICENSE). Los textos, los diagramas, el mapa y los dibujos, licencia CC BY-NC 4.0. **La aplicación, por tanto, no se puede vender ni usar con fines comerciales.**

War of the Ring (Guerra del Anillo), Middle-earth y The Lord of the Rings, así como los personajes, objetos, acontecimientos y lugares que aparecen en ellos, son marcas registradas de Middle-earth Enterprises, LLC, utilizadas bajo licencia por Ares Games srl. War of the Ring Second Edition y Warriors of Middle-earth © Ares Games srl. El repositorio no contiene imágenes del juego ni el texto de sus cartas: lo que se dice de cada carta es un resumen. Es una herramienta no oficial: no tiene el respaldo de Ares Games, Middle-earth Enterprises, Devir ni Quitch.
