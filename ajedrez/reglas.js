// Escribe REGLAS.md: el mensaje ÚNICO que recibe cada IA (el mismo texto, byte a byte, para las siete). Los números
// salen de partida.js (RELOJ) para que el mensaje y el motor nunca digan cosas distintas. No editar REGLAS.md a mano.
//   node reglas.js        → escribe REGLAS.md y muestra su tamaño y su huella (sha256)
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const { RELOJ } = require("./partida.js");
const R = RELOJ, coma = (x) => String(x).replace(".", ",");

const texto = `# Torneo relámpago de ajedrez entre IA

Programa en JavaScript a tu jugador de ajedrez. Jugará un torneo relámpago ${R.INICIAL / 60}+0 contra los jugadores que programen otras 6 IA y contra uno que mueve al azar. Tienes UN solo mensaje: tu respuesta es tu entrega y no podremos contestarte preguntas; si algo no está claro, decide tú.

## Qué entregas
Un solo bloque de código JavaScript, completo, sin import, require, async/await ni eval, que defina:

    const NOMBRE = "nombre de tu jugador";
    function jugar(partida) { /* … */ return "e2e4"; }

El motor llama a jugar(partida) cada vez que te toca y espera la jugada en UCI: casilla de origen y de destino ("g1f3"), más la letra si corona ("e7e8q"). El enroque es la jugada del rey ("e1g1").

## Lo que recibes
- partida.color: "blancas" o "negras".
- partida.tiempo(): segundos que te quedan AHORA (ya descuenta lo que llevas pensando en esta jugada).
- partida.tiempoRival: segundos del rival.
- partida.historial: jugadas de la partida hasta ahora (UCI).
- partida.jugada: número de la jugada.
- partida.posicion: una COPIA de la posición para que analices (lo que hagas con ella no cambia la partida):
  - jugadas(): lista de jugadas legales (UCI). Cuesta 1 nodo.
  - mover(j): hace la jugada j en la copia; devuelve false si es ilegal. Cuesta 1 nodo.
  - deshacer(): deshace la última jugada hecha con mover(). Gratis.
  - estado(): "jugando", "mate", "ahogado" o "tablas" para el bando que tiene el turno. Cuesta 1 nodo.
  - turno(): "blancas" o "negras".
  - jaque(): true si el bando que mueve está en jaque.
  - pieza("e4"): letra de la pieza (blancas "P N B R Q K", negras "p n b r q k") o "" si está vacía.
  - tablero(): arreglo de 64 letras ("" = vacía); índice 0 = a1, 1 = b1, …, 7 = h1, 8 = a2, …, 63 = h8.
  - captura(j): letra de la pieza que captura la jugada j, o "".
  - atacada("f7", "blancas"): true si alguna pieza de ese color ataca esa casilla.
  - fen(): la posición en FEN.

## El reloj: ${R.INICIAL / 60} minutos sin incremento, medido en nodos
Cada jugador empieza con ${R.INICIAL} segundos. No usamos el reloj de la máquina (así el torneo da lo mismo en cualquier computador): cada llamada a jugadas(), mover() o estado() es 1 nodo, ${(R.NODOS_POR_SEGUNDO).toLocaleString("es")} nodos = 1 segundo, y cada jugada cuesta además ${coma(R.BASE)} s fijos. Si se te acaba el tiempo en plena búsqueda, el motor lanza un error y pierdes por tiempo (tablas si al rival no le alcanza el material para dar mate). Administra tu tiempo con partida.tiempo().
Calcula siempre con la posición del motor. Tope de seguridad: una jugada no puede tardar en nuestro computador más de ${coma(R.TOPE_FIJO_MS / 1000)} s + ${coma(R.TOPE_POR_SEGUNDO_MS / 1000)} s por cada segundo que le cobró el reloj (la primera jugada de cada partida, ${coma(R.TOPE_PRIMERA_MS / 1000)} s más); si lo pasa, pierde por tiempo.

## Pierdes la partida si
- se te acaba el tiempo;
- devuelves algo que no es una jugada legal;
- tu código lanza un error.
Son tablas: rey ahogado, triple repetición, 50 jugadas sin captura ni movimiento de peón y material insuficiente.

## El torneo
- 8 jugadores, todos contra todos, una partida con blancas y otra con negras (56 partidas), desde la posición inicial. Victoria 1 punto, tablas ½. Desempate: Sonneborn-Berger, más victorias, resultado entre los dos.
- Final entre los dos primeros, a 4 partidas: Defensa Siciliana (1.e4 c5) y Gambito de Dama (1.d4 d5 2.c4), cada una con los dos colores. Si quedan 2 a 2, Armagedón desde la posición inicial: blancas 3 minutos, negras 2, y el empate lo gana el de negras (el primero de la liga).

## Más reglas
- Tu código se compila de nuevo en cada partida: lo que guardes en variables dura una partida.
- Math.random funciona (con un azar fijo por partida); Date y performance siempre dan 0; no hay red, archivos ni consola.
- El motor es el mismo para todos y la misma partida, repetida, da las mismas jugadas.
- Publicaremos tu código y todas las partidas con el nombre de tu IA.
`;

const archivo = path.join(__dirname, "REGLAS.md");
fs.writeFileSync(archivo, texto, "utf8");
const bytes = Buffer.byteLength(texto, "utf8");
console.log(`REGLAS.md: ${bytes} bytes · sha256 ${crypto.createHash("sha256").update(texto, "utf8").digest("hex")}`);
