// The help modal.
import { FAIR_PLAY, LEVELS } from "../ref/levels.js";
import * as ui from "../ui/index.js";

const helpContent = () => ({ title: "Ayuda", body: helpHTML(), narrow: true });
function helpHTML() {
  return (
    '<div class="body"><div class="notice" style="max-width:75ch;font-size:.9rem;color:var(--ink)">' +
    "<h3>Qué hace esta aplicación</h3><p>Juega el bando de la Sombra: su jugador automático es el Ojo. Tú juegas con los Pueblos Libres en tu copia física de Guerra del Anillo. La aplicación tira los dados del Ojo, guarda sus cartas, mueve sus figuras en el mapa y decide qué hace. Tú lo haces en la mesa y apuntas aquí lo que haces tú. Cuando le falta saber algo del tablero, te lo pregunta.</p>" +
    "<h3>Partida para aprender</h3><p>Si es tu primera partida, elige «Para aprender, con un mentor» en la pantalla Nueva partida. Haz en la mesa lo que dice el panel «Tu mentor» y pulsa el botón. Te explica:</p><ul><li>Cómo preparar el tablero y qué hacer en cada fase.</li><li>Qué acción te conviene con tus dados y por qué.</li><li>Cómo te busca la Sombra.</li><li>Qué ha pretendido el Ojo con cada acción.</li></ul><p>«Con los cinco primeros turnos preparados», los dados y las cartas de esos turnos ya están elegidos y el mentor te dice qué pieza mover y adónde. Si prefieres otra cosa, pulsa «Quiero hacer otra cosa» y la partida sigue al azar.</p><p>Cuando ya te sepas el juego, deja el mentor en «Solo consejos y recordatorios» en Opciones. Desde ahí también puedes llamarlo en una partida normal. El mentor sabe lo que está apuntado en la aplicación, pero no ve tu mesa ni tus cartas: aconseja, y decides tú.</p>" +
    "<h3>Guía rápida</h3><p>El botón «Guía rápida» resume las reglas del juego de mesa: el turno, los dados, la Comunidad, las batallas, la política y lo demás. Es para cuando ya has jugado una vez y quieres recordar algo. El botón «Reglas» tiene las del Ojo.</p>" +
    "<h3>Componentes</h3><p>El botón «Componentes» enseña un dibujo de cada pieza, para qué sirve y en qué página del manual está, y un resumen de cada Personaje. Los dibujos son propios: se parecen a las piezas, pero no son sus imágenes.</p>" +
    "<h3>Dificultad</h3><p>Hay cuatro niveles: " +
    LEVELS.map(({ name, summary }) => "<b>" + name + "</b>. " + summary).join(
      " ",
    ) +
    " " +
    FAIR_PLAY +
    " Se elige en Nueva partida y se puede cambiar en Opciones.</p>" +
    "<h3>Un turno</h3><p>La tarjeta de «Qué toca ahora» dice cuál es el paso siguiente, y su botón destacado lo da:</p><ol><li><b>Empieza el turno.</b> Los dos recuperáis los dados y robáis dos cartas.</li><li><b>La Comunidad.</b> Puedes declararla, entrar en Mordor o cambiar el Guía. Después, el Ojo revisa su estrategia, aparta dados para la Búsqueda y tira los demás.</li><li><b>Las acciones, una cada vez.</b> Empiezas tú. Haz tu acción en la mesa, apunta en «¿Qué has hecho?» lo que cambie y pulsa «Ya he actuado». La tarjeta cuenta los dados que os quedan a los dos; si no coincide con tu mesa, corrígelo ahí.</li><li><b>¿Ha ganado alguien?</b> Cuando nadie tiene dados se miran los Puntos de Victoria y empieza otro turno.</li></ol><p>Cuando mueves la Comunidad, el Ojo tira su Búsqueda, y la tarjeta te dice qué hacer con la loseta y dónde te descubren. Cuando hay una batalla, «Batalla» resuelve cada ronda: la Carta de Combate del Ojo, sus bajas y si sigue o avanza.</p>" +
    "<h3>El mapa</h3><p>Es la copia de tu tablero que el Ojo mira para decidir. Él mueve ahí sus figuras y te dice qué mover en la mesa. Tú apuntas las tuyas: toca una región y elige debajo qué ha cambiado. Cuanto más se parezca a tu mesa, menos pregunta. Si no coinciden, «Corregir» pone lo que haya de verdad.</p>" +
    "<h3>Responder</h3><p>Cada paso tiene el color del diagrama en papel y se nombra en la línea que hay encima: una decisión hace una pregunta, una acción te dice lo que hace el Ojo (pulsa Hecho, o No es posible si las reglas del juego lo impiden) y un paso es algo que hay que hacer antes de continuar. Debajo de cada pregunta, «Cómo comprobarlo» dice qué mirar, con un ejemplo y con el motivo de la pregunta; en cada acción, «Cómo se hace» dice qué mover en la mesa, y en cada lista, «Cómo leer la lista» explica sus líneas. Los botones de «Ayúdame a comprobarlo» lo resuelven con preguntas más pequeñas y comparan los Ejércitos por ti. Si prefieres el texto original de los diagramas, desactiva «Preguntas explicadas» en Opciones. Los términos en cursiva muestran su definición al pasar el ratón, situar el foco o tocarlos; pulsa Intro o toca otra vez para abrir el glosario en ese término.</p>" +
    "<h3>El seguimiento del tablero</h3><p>Guarda los puntos, la Corrupción, la Comunidad, los Personajes y las Naciones. Lo que apuntas en el mapa cambia aquí solo; lo demás lo cambias tú: abre su grupo y ajústalo. Con él, el Ojo responde muchas de sus preguntas y sabe qué cartas puede jugar sin enseñarte el resto de la mano. Un Servidor marcado como eliminado no vuelve a reclutarse. Las comprobaciones de cartas que te pregunta se recuerdan durante esa acción del Ojo; pulsa Olvidar si el tablero ha cambiado.</p>" +
    "<h3>Errores al jugar</h3><p>Deshacer revierte tu última acción (hasta " +
    ui.UNDO_DEPTH +
    " pasos). La partida se guarda automáticamente en este navegador; Guardar / Cargar conserva copias con nombre o lleva una partida a otro dispositivo.</p>" +
    "<h3>Informar de un fallo</h3><p>Si la propia aplicación falla (un paso que no tiene sentido, una carta o un dado mal gestionados, un botón que no hace nada), abre Opciones y pulsa Exportar registro de depuración. El registro contiene el estado de la partida, las últimas acciones que hiciste y los errores; envíalo con una breve descripción de lo que esperabas. También muestra las cartas ocultas del Ojo, así que léelo solo si no te importa verlas.</p>" +
    "<h3>Abreviaturas</h3><p>GTM: Guerreros de la Tierra Media. PV: Puntos de Victoria. PL: Pueblos Libres.</p></div></div>"
  );
}

// What the modal framework needs to show this modal.
export const help = {
  content: helpContent,
};
