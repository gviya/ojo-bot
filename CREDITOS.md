# Créditos y licencias

El Ojo sin Párpado es un proyecto personal de [gviya](https://github.com/gviya), hecho por afición, con ayuda de IA (Claude, de Anthropic) y sin ánimo de lucro.

## En qué se basa

### Queller Bot for War of the Ring

- Autor: Quitch. Versión 3.3, borrador del 15 de octubre de 2026.
- Página: <https://boardgamegeek.com/filepage/141333/queller-bot-solo-play>.
- Licencia: [Creative Commons Atribución-NoComercial 4.0 Internacional](https://creativecommons.org/licenses/by-nc/4.0/deed.es).
- Qué se usa: los diez diagramas (`src/flow/`), las reglas, el glosario y la secuencia del turno (`src/ref/rules.js`, `src/ref/glossary.js` y `src/ref/turn.js`).
- Qué se ha cambiado: están traducidos del inglés al español con los términos de la edición de Devir, algunos textos se han acortado para que quepan en su casilla, y el jugador automático se llama aquí «el Ojo».

### Queller Bot Runner

- Autor: Quitch. Repositorio: <https://github.com/Quitch/wotr-queller-bot>.
- Licencia: MIT, con el aviso de copyright que conserva [LICENSE](LICENSE).
- Qué se usa: el programa del que parte este, con el recorrido de los diagramas, los dados, las cartas, el guardado, la estructura de las ventanas y las pruebas.
- Qué se ha cambiado: casi todos los archivos, además de lo que se añade más abajo.

Quitch no ha participado en este proyecto, no lo ha revisado y no lo respalda.

## Qué se ha hecho para este proyecto

- El mapa: las regiones y sus fronteras como datos, el dibujo y el programa que lo genera (`scripts/draw-map.js`).
- Lo que el Ojo sabe leer en el mapa y los movimientos que hace en él (`src/engine/`: `sense.js`, `mobile.js`, `army-plan.js`, `muster-plan.js`, `battle-plan.js` y otros).
- El plan de campaña, los cuatro niveles y el lector de jugadas.
- El mentor, la partida para aprender y los cinco turnos preparados.
- Las preguntas explicadas, la guía rápida, los dibujos de los componentes y el aspecto de la aplicación.
- Los resúmenes de las cartas.
- El simulador de partidas y las pruebas de todo lo anterior.

## Licencias

| Qué                                             | Licencia                                                                        |
| ----------------------------------------------- | ------------------------------------------------------------------------------- |
| El código                                       | [MIT](LICENSE), © Quitch y © gviya                                              |
| Los textos y los diagramas de Queller Bot       | CC BY-NC 4.0, © Quitch; la traducción y la adaptación, de gviya                 |
| Los demás textos, el mapa y los dibujos propios | [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/deed.es), © gviya |

En la práctica: puedes usar, copiar y modificar la aplicación si citas a sus autores, dices qué has cambiado y no la vendes ni la usas con fines comerciales.

## Guerra del Anillo

War of the Ring (Guerra del Anillo), Middle-earth y The Lord of the Rings, así como los personajes, objetos, acontecimientos y lugares que aparecen en ellos, son marcas registradas de Middle-earth Enterprises, LLC, utilizadas bajo licencia por Ares Games srl. War of the Ring Second Edition y Warriors of Middle-earth © Ares Games srl. La edición en español es de Devir.

Este repositorio no contiene imágenes del tablero, de las cartas ni del manual. Los títulos de las cartas y los nombres de las regiones se usan para que sepas de qué pieza se habla. Lo que hace cada carta está resumido con palabras propias: manda siempre la carta impresa. Para jugar hace falta el juego.

Esta es una herramienta no oficial hecha por aficionados. No está afiliada a Ares Games, Middle-earth Enterprises ni Devir, ni cuenta con su respaldo o patrocinio.

## Otras fuentes

Las figuras de los Personajes que el manual no enseña y el funcionamiento de «La Voz de Saruman» salen de páginas de aficionados, que se citan en [docs/mapa.md](docs/mapa.md#fuentes-que-no-son-el-manual).
