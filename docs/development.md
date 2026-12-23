# Desarrollo

Cómo preparar el proyecto, qué hace cada script de npm, cómo funcionan la construcción y el flujo de integración continua, y las convenciones que sigue el código. [architecture.md](architecture.md) describe cómo está organizado el código; [testing.md](testing.md) describe qué comprueba cada prueba y qué no pueden ver.

## Preparación

Node 24 (la versión que usa la integración continua) y después `npm ci`. Las pruebas de navegador necesitan una vez un Chromium para Playwright: `npx playwright install chromium`. Para usar un navegador ya instalado en lugar de descargarlo, define la variable de entorno `PLAYWRIGHT_CHANNEL` (`msedge` o `chrome`). La comprobación opcional con el lector de pantalla NVDA tiene su propia preparación, que se hace una sola vez y se describe en [testing.md](testing.md).

Los `overrides` de `package.json` suben dos dependencias, usadas solo en el desarrollo, por encima de versiones con avisos de seguridad que los intervalos de sus dependencias superiores impiden evitar. Quita cada uno cuando la dependencia superior amplíe su intervalo:

- `katex ^0.18.2`, bajo `micromark-extension-math` (GHSA-238p-pmpm-9mq7): `micromark-extension-math` 3.1.0, a través de `markdownlint`, declara `katex ^0.16.0`. markdownlint no dibuja nunca fórmulas, así que solo se carga la sintaxis matemática.
- `smol-toml ^1.9.0` (GHSA-r4xh-jqrq-34v2): `markdownlint-cli2` 0.23.3 fija exactamente `smol-toml` 1.8.0.

## Scripts

```text
npm run build           # reúne src/ en index.html (esbuild, minificado con los nombres conservados; define OJO_BUILT y OJO_COMMIT)
npm run map             # vuelve a dibujar src/ref/map-shapes.js a partir del boceto de scripts/map-sketch.js
npm run verify          # todos los linters + todas las pruebas de Node; ejecútalo antes de cada commit
npm run lint            # eslint + stylelint + markdownlint + prettier --check
npm run format          # prettier --write .
npm test                # check.js, verify.js, debuglog.js, render.js, ui.js, contrast.js, mentor.js, opening.js, map.js, forms.js, turns.js, plays.js, games.js, boards.js, fuzz.js 1
npm run coverage        # npm test con c8: un informe de texto; los archivos de src que no importa ninguna prueba cuentan como 0 %
npm run coverage:check  # los totales de la última ejecución de coverage frente al mínimo de .c8rc.json (ejecuta antes npm run coverage); falla por debajo de él
npm run smoke           # la prueba de navegador con Playwright del index.html generado (construye antes)
npm run a11y            # las comprobaciones de accesibilidad con Playwright del index.html generado: teclado, región dinámica, esquema de color, encadenamiento del desplazamiento, pantalla táctil (construye antes)
npm run reader          # la comprobación opcional con el lector de pantalla NVDA (Windows, con ventana, nunca en la integración continua; se omite cuando NVDA no puede ejecutarse)
```

Tres scripts se ejecutan solo a mano:

```text
node test/fuzz.js 7            # 400 partidas aleatorias con la semilla 7 en las 16 combinaciones de opciones; sirve cualquier entero, incluido el 0
node test/fuzz.js 7 --level hard  # todas las partidas en un nivel: easy, normal, hard o veryHard (sin --level, en Normal)
node test/fuzz.js 7 --digest   # (los argumentos en cualquier orden) imprime además un sha256 de todos los estados finales: una refactorización que conserva el comportamiento no lo cambia
npm run simulate -- 40 1 --plan   # el simulador: 40 partidas enteras de cada estilo de Pueblos Libres, desde la semilla 1, con el plan de campaña (sin --plan, fiel a los diagramas; --level=hard, otro nivel; --style=ring,defend,attack, solo esos estilos; --json, partida a partida)
node test/shot.js              # capturas de Playwright en test/shot-*.png, de escritorio y de teléfono en vertical y en horizontal (construye antes)
```

Cualquier prueba se puede ejecutar por separado con `node test/<nombre>.js`.

## Cómo están hechas las pruebas

Las pruebas son scripts sencillos de Node, sin ejecutor de pruebas; cada una termina con código 1 si falla. Las pruebas de Node no tocan nunca el DOM: `test/load.js` es el único sitio desde el que entran en `src/`, y todos los módulos de `ui/` y `modals/` se importan sin un DOM, así que `test/render.js` construye en Node la página entera y el contenido de todas las ventanas. Solo las conexiones con el DOM quedan para los scripts de Playwright, a los que `test/browser.js` sirve la página generada. `test/play.js` es el conductor de partidas aleatorias que comparten `fuzz.js` y `render.js`: un `Math.random` con semilla, una respuesta al azar para cada pregunta, el `afterWalk` de la aplicación después de cada recorrido, y ganchos (`onGameStart`, `onWalkStart`, `onPrompt`, `afterAnswer`, `onWalkEnd`, `afterPhase`) para las comprobaciones propias de cada prueba.

La corrección de un comportamiento lleva un escenario programado en `test/verify.js`: una función con nombre incluida en `SCENARIOS`, normalmente `phase5State()` y `driveWalk()` con reglas `[patrón, respuesta]` que responden a las preguntas mediante expresiones regulares hasta que termina el recorrido (un recorrido que no termina hace fallar el escenario; `{ strict: true }` también hace fallar una pregunta que no responde ninguna regla, para un escenario que afirma que algo no ocurrió). Los patrones se comparan con el texto en español, así que cambiar una traducción puede exigir cambiar el patrón. La prueba de partidas aleatorias es la red de seguridad para excepciones, recorridos que se quedan sin pregunta, conservación del número de cartas e invariantes de los dados, la mano, los anillos y el resultado de los recorridos, y su `--digest` muestra si un cambio ha alterado el resultado de alguna partida.

## La construcción

`build.js` reúne `src/` con esbuild: sigue las importaciones desde `src/main.js` y los `@import` desde `src/styles/index.css`, y escribe en `index.html` una hoja de estilo y un script clásico (una IIFE, minificada con los nombres de funciones y clases conservados para que las trazas del registro de depuración sigan nombrando la función que falló). `OJO_BUILT` se define en el script como la hora UTC de la construcción y `OJO_COMMIT` como el hash corto de `HEAD`, con `-dirty` cuando un archivo del control de versiones difiere de él o git no puede saberlo (los archivos que no están en el control de versiones no cuentan, como en `git describe --dirty`), o `null` cuando la construcción se ejecuta fuera de un clon de git; el registro de depuración muestra ambos. El sello nombra el commit del que se construyó el archivo: un sello `-dirty` significa que había archivos con cambios sin confirmar, así que el resultado no corresponde a ningún árbol confirmado, y una construcción de la integración continua para un pull request lleva el commit de fusión que crea GitHub, no la cabeza del pull request. Usa los tipos de letra que ya tiene el sistema, así que no descarga ninguno. `index.html` no está en el control de versiones.

La página se abre directamente desde el disco, así que lleva su propio `<!doctype html>`, el idioma, la codificación UTF-8 y la ventana gráfica: sin ellos, un navegador podría mostrar mal las tildes. También funciona publicada en cualquier servidor de páginas. `test/browser.js` envuelve el archivo en un documento con codificación UTF-8 para servirlo a los scripts de Playwright.

## Integración continua

El flujo `Verify` (`.github/workflows/verify.yml`) se ejecuta en cada envío a `main` y en cada pull request, en dos trabajos; en `main`, un tercero publica la demo:

- **Lint, test, build**: `npm run lint`, `npm run coverage`, `npm run build`, `npm run coverage:check` y una ejecución de partidas aleatorias con una semilla que cambia cada vez, que se ejecuta aunque falle un paso anterior. `npm run coverage:check` compara los totales de todo `src` (líneas, sentencias, funciones y ramas) con el mínimo de `.c8rc.json`. Sube un mínimo cuando suba la cobertura; bájalo solo con un motivo en el commit. Los módulos que solo se ejecutan en un navegador (`main.js`, `ui/boot.js`, `ui/wire.js`, `ui/tooltip.js`, `modals/framework.js`) cuentan como no cubiertos: deja las conexiones con el DOM en ellos y la lógica pura donde lleguen las pruebas de Node.
- **Browser tests**: instala el Chromium de Playwright, construye y después ejecuta `smoke.js` y `a11y.js`; el segundo se ejecuta también cuando falla el primero, para que un fallo no oculte otro.
- **Publish the demo**: solo en un envío a `main` y solo si los dos anteriores han pasado; genera `index.html` y lo publica en <https://gviya.github.io/ojo-bot/> con GitHub Pages (en los ajustes del repositorio, la fuente de Pages es «GitHub Actions»).

`reader.js` y `shot.js` no se ejecutan nunca en la integración continua.

Dependabot (`.github/dependabot.yml`) propone cada semana las versiones nuevas, agrupadas para no repetir el flujo entero con cada paquete: stylelint va con su configuración, porque esta pide una versión mayor concreta, y las demás herramientas van juntas.

## El mapa

`npm run map` ejecuta `scripts/draw-map.js`, que dibuja el mapa a partir de `scripts/map-sketch.js` y escribe `src/ref/map-shapes.js`. El boceto dice qué hay alrededor de cada región, más o menos dónde está, qué bosques y cordilleras tiene y dónde está la isla. No edites `map-shapes.js` a mano: cambia el boceto y vuelve a generarlo. El resultado es siempre el mismo con el mismo boceto. [mapa.md](mapa.md#el-dibujo) explica cómo trabaja.

## Los textos

Los términos del juego son los de la edición de Devir de Guerra del Anillo (2.ª edición) y de Guerreros de la Tierra Media. Los títulos de las cartas son los que usan los reglamentos de Devir, cuando los nombran; los demás son una traducción propia. Para corregir uno, cámbialo en `src/cards/` y busca el título anterior en el resto de `src/` y `test/`. Lo que hace cada carta es un resumen escrito para la aplicación, no el texto impreso: mantenlo así.

- Lo que ve quien juega y la documentación están en español. Los comentarios, los identificadores, los nombres de los archivos y los mensajes de las pruebas siguen en inglés.
- Los valores que se guardan en una partida (las enumeraciones, `card.type`, `card.faction`) y las etiquetas `Yes` / `No` de las aristas siguen en inglés en los datos. `faceName()`, `factionName()` y `strategyName()` (`engine/constants.js`) y `EDGE.shownLabel()` (`flow/index.js`) dan el texto que se muestra.
- Una decisión se convierte en pregunta en `ui/prompts.js` (`asQuestion`), que añade «¿» y «?»; un texto que ya lleva «¿» o que termina en dos puntos se deja como está.
- El texto de un nodo debe caber en la casilla del diagrama original. Si no cabe ni acortándolo, `small: true` en los datos adicionales del nodo lo dibuja con una letra algo menor.

## Convenciones

- Sube `VERSION` en `src/engine/constants.js` en cada versión publicada; las partidas guardadas la llevan y `migrate` actualiza las antiguas.
- El recorrido compara el texto de los nodos de `src/flow/`. Al añadir un nodo a un diagrama o cambiar el texto de uno, actualiza `src/walk/` para que coincida y ejecuta `node test/check.js`. Las tablas de manejadores del recorrido tienen como claves cadenas literales `"PAGE.node"`, que `check.js` valida examinando todos los archivos de `src/walk/`, así que mantén las claves literales.
- Al añadir un indicador o un efecto de carta, añádelo a las listas permitidas que impone `check.js`.
- Los valores de las enumeraciones (`PROMPT`, `TRAIL`, `DIE_STATE`, …) y los nombres de los campos de la partida guardada se conservan en los autoguardados y las ranuras: cambiar uno cambia lo que contienen las partidas guardadas, así que necesita un paso de `migrate` en cuanto haya partidas publicadas que actualizar (`VERSION` solo se sube cuando se publica una versión). Los nombres de clases de CSS como `k-D`, `st-used` y `t-skip` también se derivan de esos valores.
- Un módulo exporta solo lo que importa otro módulo; `engine/index.js`, `walk/index.js`, `ui/index.js` y `modals/index.js` son las superficies públicas. El estado mutable de un módulo (`ui/session.js`, `debug.js`, el estado propio de los módulos de ventanas) solo cambia dentro de su módulo o con un setter que este exporta.
- Prettier se encarga del formato (eslint-config-prettier va el último en la configuración de ESLint). `endOfLine` es `auto`; `.gitattributes` normaliza a LF.
- Las hojas de estilo se escriben a propósito con una declaración por línea, y sus nombres de clases e identificadores están en camelCase porque JS los usa; stylelint está configurado para permitir ambas cosas.
- `docs/wcag-2.2.md` es el registro de conformidad con las WCAG 2.2: un cambio que afecta a la accesibilidad (marcado, variables de color, gestión del foco, tamaño de los objetivos, regiones dinámicas) actualiza las filas afectadas y su registro de cambios en el mismo commit. `test/contrast.js` vigila las variables de color, la prueba de navegador ejecuta axe-core, y `test/a11y.js` comprueba el comportamiento del teclado, la región dinámica, el esquema de color, el encadenamiento del desplazamiento y la pantalla táctil.
- `docs/testing.md` recoge lo que las pruebas no pueden comprobar y cómo ejecutar el script opcional de NVDA; un límite nuevo o un script de prueba nuevo también se anota allí.
