// LAS REGLAS salen del motor: este programa ARMA los dos textos con los números de motor.js y de casa.js, para que no
// puedan decir otra cosa que el motor.     node reglas.js      → escribe REGLAS.md y REGLAS_DETALLE.md
//   REGLAS.md          el MENSAJE corto que recibe cada IA (y que va en la descripción del video). Tope: TOPE_BYTES.
//   REGLAS_DETALLE.md  la letra menuda para el repositorio público: el plano dibujado, los escondites, cada constante
//                      con su explicación (tomada de los comentarios de motor.js) y los casos de borde.
// `node pruebas.js` comprueba que los dos archivos sean exactamente lo que sale de aquí.
const fs = require("fs"), path = require("path");
const M = require("./motor.js"), CASAS = require("./casa.js");
const C = M.C, casa = CASAS.casona;
const TOPE_BYTES = 5000;                 // lo que cabe en la descripción de un video de YouTube
// PROPUESTAS que se congelan con las reglas (las confirma Marino antes de los chats):
const NOCHES_TORNEO = 2520;               // múltiplo de 42: cada IA pasa por cada entrada y por cada puesto de desempate las mismas veces
// EMPATE TÉCNICO (revisión r2, 11-dic): puntos que separan POR PURA SUERTE a dos programas IGUALES en el 95 % de los
// torneos, según cuántas noches se jueguen. Medido con 7 copias del mismo código (el personaje que escribió ChatGPT en el
// simulacro 3 y el mejor tonto, «codicioso»), 3 sales y 840 noches por sal, remuestreando bloques de 42 noches
// (_revision/r2/empate.js; salidas en empate_chatgpt.out y empate_codicioso.out). Aquí va, redondeada hacia arriba, la
// mayor de las dos medidas (ChatGPT: 4.456 · 6.071 · 7.561 · 8.938; codicioso: 5.537 · 8.593 · 11.269 · 13.356).
// REVISIÓN r3 (motor torneo-2): medido otra vez con el motor final y con un remuestreo que baraja las 7 copias en cada
// bloque (son iguales: el de r2 tomaba por ventaja real la suerte de la muestra e inflaba los torneos largos). Ver
// _revision/r2/r3/margen_r3.js y margen_r3.out. Entre DOS copias, 95 % de los torneos (el mayor de los dos códigos, hacia
// arriba): ChatGPT 3.914 · 5.516 · 6.779 · 7.827; codicioso 5.210 · 7.480 · 9.101 · 10.468.
const MARGEN_EMPATE = { 840: 5300, 1680: 7500, 2520: 9200, 3360: 10500 };
const LIMITE_ENSAYO = 60;                // segundos para 3 noches de ensayo en nuestro equipo (un código normal tarda menos de 2)
// EL VIGILANTE DEL TORNEO (torneo.js): un código «se cuelga» si UNA llamada a decidir tarda más de LIMITE_TURNO segundos
// (una normal tarda milésimas) o si una noche pasa de LIMITE_NOCHE (una normal, menos de 5 s).
const LIMITE_TURNO = 30, LIMITE_NOCHE = 300;
const VERSION_NODE = 24;                 // el torneo oficial se juega con esta versión mayor de Node (torneo.js lo comprueba)
// Lo mismo que MARGEN_EMPATE, pero entre la PRIMERA y la ÚLTIMA de 7 copias iguales (95 % de los torneos): es la vara
// para comparar dos puestos cualesquiera de la tabla (21 parejas), no solo al campeón con el segundo.
// (ChatGPT 5.931 · 8.335 · 10.213 · 11.841; codicioso 7.845 · 11.121 · 13.619 · 15.692.)
const MARGEN_TABLA = { 840: 7900, 1680: 11200, 2520: 13700, 3360: 15700 };

const n = (v) => String(Math.round(v * 1000) / 1000).replace(".", ",");            // números como se escriben en español
const p = (v) => String(v);                                                          // coordenadas, como en el código

function mensaje() {
  const s = casa.salas, e0 = casa.entradas[0], po = casa.porton;
  const lado = n(2 * C.RADIO);
  return `LA NOCHE DE LOS ESPANTOS · reglas (motor ${M.VERSION})

Escribe en JavaScript UNA función decidir(estado), en un solo bloque de código. Maneja a 1 de 7 exploradores (de 7 IA distintas) en una casona con 2 espantos. Hay ${C.LLAVES} llaves y un portón: sale quien llega al portón con una llave. La noche dura ${C.DURACION} s y el motor llama a decidir ${Math.round(1 / (C.DT * C.CADA))} veces por segundo. No podrás probarla.

CÓDIGO. Síncrono y en modo estricto (declara todas tus variables); sin import, export, require, eval, async, red ni relojes. Tus variables de fuera de la función y estado.memoria duran toda la noche. Si un turno lanza un error o devuelve algo inválido, ese turno te quedas quieto; si el código no compila, toda la noche; si se cuelga, todo el torneo. Se usa tal cual, sin corregirlo, y se publica.

CASA. Rejilla de ${casa.ancho} × ${casa.alto} casillas: estado.casa.rejilla[fila][columna] es "#" (pared) o "." (piso). Las posiciones son puntos (x, y) con decimales, en casillas: x hacia la derecha, y hacia ABAJO; el centro de la casilla (columna c, fila f) es (c + 0.5, f + 0.5). Pasillos y puertas miden 1 casilla de ancho y tu cuerpo es un cuadrado de ${lado}. «ir» te mueve EN LÍNEA RECTA: contra una pared resbalas o te trancas; el camino lo buscas tú (por ejemplo, búsqueda en anchura, de centro en centro de casilla). Los 7 entran por (${p(e0.x)}, ${p(e0.y)}) y no se estorban; el portón está en (${p(po.x)}, ${p(po.y)}). estado.casa trae también ancho, alto, porton {x, y}, sitiosLlave [{x, y}] (${casa.sitiosLlave.length} sitios; cada noche hay llave en ${C.LLAVES}, por sorteo), escondites [{id, x, y}] (${casa.escondites.length}; cabe 1 en cada uno), salas y puertas.

TÚ. Modos: "quieto"; "sigilo" (${n(C.VEL_SIGILO)} casillas/s, se oye a ${n(C.RUIDO_SIGILO)} casillas); "caminar" (${n(C.VEL_CAMINAR)}/s, se oye a ${n(C.RUIDO_CAMINAR)}); "correr" (${n(C.VEL_CORRER)}/s, se oye a ${n(C.RUIDO_CORRER)}). Correr gasta el aguante (de 1 a 0) en ${n(C.AGUANTE_CORRER)} s; se recupera en ${n(C.AGUANTE_QUIETO)} s quieto, en sigilo o escondido y en ${n(C.AGUANTE_CAMINAR)} s caminando; en 0 quedas agotado (${n(C.VEL_AGOTADO)}/s) hasta que vuelva a ${n(C.AGUANTE_MINIMO)}. Ves a ${n(C.VISTA)} casillas si no hay pared en medio (a ${n(C.VISTA_ESCONDIDO)} desde un escondite). Una llave por explorador; si te atrapan, cae donde estabas (suena a ${n(C.RUIDO_LLAVE_CAE)}) y otro puede tomarla.

ESTADO (son copias). tiempo y quedan (segundos); fase ("noche" o "madrugada"); yo {x, y, sala, modo, aguante, agotado, llave, escondido, escondite, resultado}; llanto {suena, volumen}; visibles {llaves [{x, y}], espantos [{tipo: "llorona" o "juan", x, y, mira {x, y} (dirección), estado, distancia, teSigue}], exploradores [{id, x, y, modo, llave}], escondites [{id, x, y, libre}]}; marcador {llavesEnCasa, libres, escapados, atrapados}; casa; reglas (todas las constantes); memoria (objeto tuyo).

ORDEN. Devuelve {ir: {x, y}, modo, accion}; los tres son opcionales ({} = quieto; sin modo = "caminar"). accion: "tomar" (la llave del piso que esté a ${n(C.ALCANCE)} o menos; suena a ${n(C.RUIDO_TOMAR)}), "esconderse" (en el escondite libre a ${n(C.ALCANCE)} o menos; entrar o salir suena a ${n(C.RUIDO_ESCONDITE)}), "dejar_escondite", "escapar" (con llave y a ${n(C.ALCANCE)} o menos del portón) o null. Las distancias se miden donde estás al empezar el turno. Nada es automático: pisar una llave no la toma y llegar al portón no te saca. Puedes moverte y actuar en el mismo turno. Escondido, devuelve {} para seguir adentro: mandar «ir» te saca. Ejemplo: {ir: {x: 4.5, y: 2.5}, modo: "sigilo", accion: "tomar"}.

LA LLORONA OYE (casi no ve). Va hacia el ruido más fuerte (fuerza = 1 − distancia ÷ alcance del ruido), a ${n(C.LLORONA_CAZA)}/s; las paredes no tapan el ruido; quieto o escondido no suenas. Si te tiene a ${n(C.LLORONA_SIENTE)} o menos sin pared en medio, te siente. Cuando llega a un ruido y no hay nadie, abre ${C.LLORONA_MAX_REVISA === 1 ? "el escondite más cercano" : "hasta " + C.LLORONA_MAX_REVISA + " escondites"} que esté${C.LLORONA_MAX_REVISA === 1 ? "" : "n"} a ${n(C.LLORONA_RADIO_REVISA)} o menos de ese ruido (tarda ${n(C.LLORONA_REVISAR)} s). Sin ruido, vaga a ${n(C.LLORONA_VAGA)}/s llorando. SU LLANTO VA AL REVÉS: llanto.volumen = tu distancia a ella ÷ ${n(C.LLANTO_ALCANCE)} (máximo 1). Fuerte = está lejos; apenas se oye = la tienes encima. No da la dirección. Si va hacia un ruido, persigue, revisa o descansa, calla (suena: false, volumen 0).

JUAN MACHETE VE (es sordo). Ve a ${n(C.JUAN_VISTA)} casillas sin pared en medio, ${n(C.JUAN_CONO)} grados a cada lado de «mira» (a ${n(C.JUAN_CERCA)} o menos, también a su espalda). Hace su ronda a ${n(C.JUAN_PATRULLA)}/s y al llegar a un cuarto o al patio da una vuelta entera mirando (${n(C.JUAN_BARRE)} s). Persigue a ${n(C.JUAN_PERSIGUE)}/s. Si te pierde, va a donde te vio y mira alrededor ${n(C.JUAN_BUSCA)} s. A un escondido no lo encuentra, salvo que lo haya visto entrar (${n(C.JUAN_MEMORIA)} s antes o menos).

CAPTURA: un espanto a ${n(C.CAPTURA)} o menos de ti; después descansa ${n(C.PAUSA_CAPTURA)} s. No persiguen los dos al mismo: La Llorona ignora al que Juan persigue viéndolo y él, al que ella ya siente. Los primeros ${n(C.DESPERTAR)} s los espantos no se mueven (arrancan en la mitad norte). MADRUGADA (últimos ${n(C.MADRUGADA)} s): van ${n(C.MADRUGADA_VEL)} veces más rápido, Juan ve a ${n(C.JUAN_VISTA + C.MADRUGADA_VISTA)} y ronda solo el sur (corredor sur y sus cuartos), y La Llorona abre escondite por escondite.

PUNTOS por noche: salir = ${C.PUNTOS_ESCAPE} + redondear(${C.PUNTOS_PRISA} × quedan ÷ ${C.DURACION}); seguir libre al amanecer = ${C.PUNTOS_AMANECER}; atrapado = ${C.PUNTOS_ATRAPADO}. Se juegan ${NOCHES_TORNEO} noches y gana quien sume más (empate: quien salió más veces). Mismas reglas y mismo azar para los 7 (Math.random() es repetible; Date.now() vale 0); los desempates (dos que piden la misma llave a la misma distancia) rotan entre noches.
`;
}

// Las constantes con la explicación que traen en motor.js.
function constantes() {
  const fuente = fs.readFileSync(path.join(__dirname, "motor.js"), "utf8").replace(/\r\n/g, "\n");
  const bloque = fuente.slice(fuente.indexOf("const C = {"), fuente.indexOf("const MODOS"));
  const que = {};
  let ultima = null;
  for (const linea of bloque.split("\n")) {
    const m = linea.match(/^\s+([A-Z][A-Z_0-9]*):\s*[^,]+,\s*(?:\/\/\s*(.*))?$/);
    if (m) { que[m[1]] = (m[2] || "").trim(); ultima = m[1]; continue; }
    const c = linea.match(/^\s+\/\/\s{10,}(.*)$/);                  // comentario que sigue en la línea de abajo
    if (c && ultima) que[ultima] += " " + c[1].trim();
  }
  return Object.keys(C).map((k) => `| \`${k}\` | ${C[k] === 1 / 60 ? "1/60" : C[k]} | ${(que[k] || "").replace(/\|/g, "/")} |`).join("\n");
}

function detalle() {
  const dibujo = CASAS.dibujar(casa).split("\n").map((f, y) => String(y).padStart(2) + "  " + f.replace(/·/g, " ")).join("\n");
  const fila = M.filaDeDesempate;
  return `# La noche de los espantos: la letra menuda (motor ${M.VERSION})

Este archivo y \`REGLAS.md\` (el mensaje corto que recibe cada IA) los escribe \`node reglas.js\` con los números de
\`motor.js\` y \`casa.js\`; \`node pruebas.js\` comprueba que coincidan. Lo que diga el motor es lo que vale.

## El plano

\`\`\`
    ${"0         1         2         3  "}
    ${"012345678901234567890123456789012"}
${dibujo}
\`\`\`

\`#\` pared · \`E\` escondite · \`k\` sitio donde puede haber una llave · \`e\` donde entran los siete · \`P\` el portón · \`+\` puerta (un hueco de una casilla: no se abre ni se cierra)

Salas (\`estado.casa.salas\`: \`{nombre, tipo, x0, y0, x1, y1}\`; \`x1\` e \`y1\` no entran: la sala ocupa de \`x0\` a \`x1 − 1\`): ${casa.salas.map((s) => `${s.nombre} (${s.tipo})`).join(", ")}.

| id | Escondite | Sala | Posición |
|---|---|---|---|
${casa.escondites.map((h) => `| ${h.id} | ${h.nombre} | ${h.sala} | (${h.x}, ${h.y}) |`).join("\n")}

Sitios de llave: ${casa.sitiosLlave.map((s) => `${s.sala} (${s.x}, ${s.y})`).join(" · ")}.

## Casos de borde (lo que el mensaje corto no alcanza a decir)

- **El turno.** Los siete programas reciben la misma foto del juego; después se resuelven las acciones (con la posición del
  INICIO del turno) y luego todos se mueven durante ${C.CADA} pasos de física (${n(C.DT * C.CADA)} s). \`yo.modo\` es lo que hacías de verdad
  al terminar el turno anterior (si llegaste a tu destino antes, \`"quieto"\`); \`yo.resultado\`, lo que pasó con tu acción: \`"llave_tomada"\`, \`"no_hay_llave_al_alcance"\`,
  \`"ya_tienes_llave"\`, \`"escondido"\`, \`"no_hay_escondite_libre_al_alcance"\`, \`"espera_para_esconderte"\`,
  \`"fuera_del_escondite"\`, \`"no_estabas_escondido"\`, \`"sin_llave"\`, \`"lejos_del_porton"\` o \`""\`.
- **La orden.** Se perdona la forma: mayúsculas y espacios en \`modo\` y \`accion\`, \`ir\` como \`[x, y]\`, y \`accion\` \`""\` o
  \`"ninguna"\` valen por «ninguna». No se perdona el fondo: un modo o una acción que no existe, un \`ir\` sin dos números
  (o con \`NaN\` o infinito), algo que no sea un objeto, una promesa (\`async\`) o un error: ese turno te quedas quieto y se
  cuenta un fallo. \`ir\` se recorta al plano; \`ir\` a donde ya estás es quedarse quieto. Agotado, pedir \`"correr"\` no es
  inválido: avanzas a ${n(C.VEL_AGOTADO)}/s con ruido de caminar.
- **El código.** Corre en modo estricto dentro de una función: una variable sin declarar da error en cada turno. \`this\` es un
  objeto vacío tuyo (dura toda la noche; no es nada del motor). Cada noche empieza de cero. Dentro solo existen el lenguaje,
  un \`Math\` con azar de la semilla, una fecha fija (siempre el instante cero) y un \`console\` mudo; no hay \`window\`,
  \`globalThis\`, \`require\`, \`process\`, \`fetch\`, temporizadores ni \`Function\`. Las piezas del lenguaje que comparten todos
  están congeladas: intentar cambiarlas (o fabricar código con \`.constructor("…")\`) solo te da un error en tu turno. Un
  código que USE \`eval\`, \`import\`, \`async\` o \`await\` no se acepta (el explorador se queda quieto); nombrarlos en un
  comentario o en un texto no molesta, salvo \`import(\` escrito así, con su paréntesis, que no se acepta en ninguna parte.
  Evita el operador \`**\`: usa \`Math.pow\` o multiplica. Del chat se copia lo que hay dentro del bloque de código, sin las
  cercas. El torneo oficial se juega con Node ${VERSION_NODE}: si una pieza del lenguaje existe en un navegador y no en ese Node, no existe.
- **Antes del torneo** cada código se lee (\`motor.revisar\`) y se ensaya solo (\`node ensayo.js\`): 3 noches con seis
  personajes de prueba, en un proceso aparte. Si no las termina en ${LIMITE_ENSAYO} s en nuestro equipo, se cuelga: su explorador se
  queda quieto todo el torneo.
- **El torneo** (\`node torneo.js\`) son las noches 1 a ${NOCHES_TORNEO}, en ese orden de calendario (\`motor.calendario(7, noche)\`), con la
  sal secreta. Dentro del juego no hay reloj: el resultado no depende de la máquina. Por fuera sí hay un vigilante: si UNA
  llamada a \`decidir\` tarda más de ${LIMITE_TURNO} s, o una noche más de ${LIMITE_NOCHE} s por culpa de un código, ese código «se cuelga»: el
  torneo se juega ENTERO otra vez con su explorador quieto todas las noches (así no importa en qué noche se colgó).
- **Repetible.** El torneo se juega dos veces y las dos corridas deben dar las mismas noches, suceso por suceso. Un código
  cuyas noches no se repiten (por ejemplo, porque mide hasta dónde aguanta la pila con una recursión sin fondo y un
  \`try/catch\`) se trata como uno que se cuelga: quieto todo el torneo.
- **Escondites.** Escondido no te mueves ni suenas, y recuperas aguante. Sales con \`"dejar_escondite"\` o mandando \`ir\` con
  un modo que no sea \`"quieto"\`; después pasan ${n(C.ESPERA_ESCONDITE)} s antes de poder esconderte otra vez. Escondido, \`"tomar"\` y
  \`"escapar"\` no hacen nada. Desde adentro también se necesita línea de vista para ver.
- **La Llorona.** Oye un ruido si su fuerza pasa de ${n(C.LLORONA_UMBRAL)}${C.LLORONA_UMBRAL === 0 ? " (o sea, si está a menos distancia que el alcance de ese ruido)" : ""}. Suenas en un turno según lo más
  ruidoso que hiciste en el turno anterior, aunque te hayas detenido antes de terminarlo. Un ruido más débil que el que ya trae en la cabeza no la desvía
  (ese recuerdo se le apaga ${n(C.LLORONA_OLVIDA)} por segundo). Al que siente lo persigue y no lo suelta hasta que esté a más de
  ${n(C.LLORONA_SIENTE + C.LLORONA_NO_SUELTA)}; si se le va, sigue hasta el último punto. Abrir un escondite le toma ${n(C.LLORONA_REVISAR)} s: quien salga antes, se salva
  de esa. \`teSigue\` es \`true\` si te persigue o si va hacia un ruido tuyo. El llanto también suena en los primeros
  ${n(C.DESPERTAR)} s, aunque todavía no se mueva, y calla durante su descanso tras una captura. \`mira\` es un vector de largo 1
  (hacia dónde mira el espanto), no un punto.
- **Juan Machete.** Si ve a varios va por el más cercano, y no cambia de presa por poca diferencia (la distancia a la que ya
  persigue le cuenta por ${n(C.JUAN_FIEL)}). Sus puntos de ronda se sortean: no es un circuito fijo. Al que vio entrar a un escondite lo
  saca cuando llega a ${n(C.JUAN_SACA)} de él.
- **Espantos.** Tocarlos atrapa incluso en los primeros ${n(C.DESPERTAR)} s. Después de atrapar, en su pausa no atrapan, no oyen y no ven.
  **No se enciman:** mientras Juan persigue a alguien VIÉNDOLO, La Llorona no le hace caso a ese explorador (no lo siente ni
  oye sus ruidos; si iba hacia un ruido suyo, lo deja y vuelve a vagar); y al que La Llorona ya persigue porque lo siente,
  Juan no lo toma como presa aunque lo vea. Si Juan pierde de vista a su presa, ella vuelve a oírla. Tocar a cualquiera de
  los dos atrapa igual. (Juan sí puede ir caminando al último punto donde vio a alguien que ella ya persigue.) Si un espanto
  tiene a dos exploradores a la misma distancia exacta, elige con la misma fila de desempate de las llaves.
  El motor es público, y todos deciden sobre la misma foto del turno.
  Cada noche La Llorona arranca en una de las salas del norte y Juan en el corredor norte (se sortea).
- **Azar y justicia.** Todo el azar de una noche (llaves, espantos y el \`Math.random\` de cada código) sale de SHA-256 de
  «sal | número de noche | para qué». En los ensayos la sal es pública (\`"${M.SAL_ENSAYO}"\`); la del torneo es secreta: antes
  de los chats se publica su huella y después del torneo, la sal, para que cualquiera repita las noches. Así nadie puede
  deducir de su primer \`Math.random()\` dónde están las llaves. Las entradas rotan como cuadrado latino y los desempates
  también (el puesto de quien entró por la entrada k es (a × k) mod 7, con a = 1…6 según la tanda de 7 noches; noche 1:
  ${fila(1).map((x) => x + 1).join(" ")}; noche 8: ${fila(8).map((x) => x + 1).join(" ")}): en ${NOCHES_TORNEO} noches cada programa va delante de cada rival exactamente ${NOCHES_TORNEO / 2} veces.
- **Empate técnico.** Dos programas IGUALES no suman lo mismo: con 7 copias de un mismo código, en ${NOCHES_TORNEO} noches la suerte
  sola separa a dos de ellas hasta en ${n(MARGEN_EMPATE[NOCHES_TORNEO])} puntos (95 % de los torneos; ${n(Math.round(10 * MARGEN_EMPATE[NOCHES_TORNEO] / NOCHES_TORNEO) / 10)} puntos por noche). Por eso, si el primero y
  el segundo terminan a menos de ${MARGEN_EMPATE[NOCHES_TORNEO]} puntos, se anuncia EMPATE TÉCNICO entre ellos (el orden de la tabla se muestra igual).
  Entre dos puestos cualesquiera de la tabla (hay 21 parejas) la vara es más alta: la primera y la última de 7 copias iguales
  quedan hasta a ${MARGEN_TABLA[NOCHES_TORNEO]} puntos (95 % de los torneos); solo por encima de eso se dice que una IA jugó mejor que otra.
  Una noche suelta no prueba nada: entre programas parecidos la decide la fila de desempate.
- **Fin.** La noche termina cuando amanece o cuando ya no queda nadie en juego. No hay puntos por ayudar ni por estorbar.

## Todas las constantes (\`estado.reglas\`)

Distancias en casillas, tiempos en segundos, velocidades en casillas por segundo.

| Constante | Valor | Qué es |
|---|---|---|
${constantes()}
`;
}

module.exports = { mensaje, detalle, TOPE_BYTES, NOCHES_TORNEO, LIMITE_ENSAYO, LIMITE_TURNO, LIMITE_NOCHE, VERSION_NODE, MARGEN_EMPATE, MARGEN_TABLA };

if (require.main === module) {
  const m = mensaje(), d = detalle();
  fs.writeFileSync(path.join(__dirname, "REGLAS.md"), m);
  fs.writeFileSync(path.join(__dirname, "REGLAS_DETALLE.md"), d);
  console.log(`REGLAS.md: ${m.length} caracteres, ${Buffer.byteLength(m, "utf8")} bytes (${Buffer.byteLength(m.replace(/\n/g, "\r\n"), "utf8")} con saltos de línea de Windows; tope ${TOPE_BYTES}) · REGLAS_DETALLE.md: ${d.length} caracteres`);
}
