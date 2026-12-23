# Cómo contribuir

El Ojo sin Párpado es un proyecto personal, pero los avisos de fallos y las mejoras son bienvenidos.

## Informar de un problema

Abre una [incidencia en GitHub](https://github.com/gviya/ojo-bot/issues). Cuenta qué hiciste, qué esperabas y qué pasó, y adjunta el registro de depuración (Opciones, «Exportar registro de depuración»). El registro contiene el estado de la partida y las últimas acciones, y revela las cartas ocultas del Ojo.

## Preparar el proyecto

Necesitas Node 24.

```text
git clone https://github.com/gviya/ojo-bot.git
cd ojo-bot
npm ci
npm run build
npx playwright install chromium   # una vez, para las pruebas de navegador
```

`npm run build` escribe `index.html`; ábrelo en un navegador.

## Hacer un cambio

1. Crea una rama desde `main`.
2. Lee las [convenciones](docs/development.md#convenciones) antes de tocar el recorrido, el motor, los diagramas o las hojas de estilo.
3. La corrección de un comportamiento lleva un escenario en `test/verify.js`. Si el cambio no debería alterar ninguna partida, comprueba que `node test/fuzz.js 7 --digest` da lo mismo que en `main`.
4. Ejecuta `npm run verify` antes de cada commit. Para cualquier cosa que vea quien juega, ejecuta también `npm run build`, `npm run smoke` y `npm run a11y`.
5. Abre un pull request que diga qué cambia y por qué.

## Licencia

Al enviar un cambio aceptas que el código se publique con la [licencia MIT](LICENSE) y los textos y dibujos con la CC BY-NC 4.0, y confirmas que son tuyos o que tienes derecho a enviarlos. No añadas imágenes del juego ni texto del reglamento o de las cartas. [CREDITOS.md](CREDITOS.md) explica de dónde viene cada parte.
