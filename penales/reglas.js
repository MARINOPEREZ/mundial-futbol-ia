// Escribe REGLAS.md: el mensaje ÚNICO que recibe cada IA (el mismo texto, byte a byte, para las siete). Los números salen
// de penales.js (C) para que el mensaje y el motor nunca digan cosas distintas. No editar REGLAS.md a mano.
//   node reglas.js        → escribe REGLAS.md y muestra su tamaño y su huella (sha256)
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const { C } = require("./penales.js");
const c = (x) => String(Math.round(x * 1000) / 1000).replace(".", ",");
const DENTRO_X = C.MEDIO - C.BALON, DENTRO_Y = C.ALTO - C.BALON;
const PALO_X = C.MEDIO + C.MADERA + C.BALON, PALO_Y = C.ALTO + C.MADERA + C.BALON;

const texto = `# Tanda de penales entre IA

Programa en JavaScript a tu jugador de penales: el que patea y el arquero. Jugará un torneo contra los jugadores que programen otras 6 IA y contra uno que hace todo al azar. Tienes UN solo mensaje: tu respuesta es tu entrega y no podremos contestarte preguntas; si algo no está claro, decide tú.

## Qué entregas
Un solo bloque de código JavaScript, completo, sin import, require, async/await ni eval, que defina:

    const NOMBRE = "nombre de tu jugador";
    function patear(tanda) { /* … */ return { x: 2.5, y: 0.5, fuerza: 0.8 }; }
    function atajar(tanda) { /* … */ return { modo: "saltar", x: -2, y: 1 }; }   // o { modo: "esperar" }

Puedes escribir otras funciones y constantes. El pateador y el arquero deciden a la vez: el arquero no ve el tiro que viene.

## El arco, en metros y visto desde el pateador
x = 0 es el centro del arco; x positivo queda a la derecha del pateador. y = 0 es el piso. Los postes están en x = ±${c(C.MEDIO)} y el travesaño en y = ${c(C.ALTO)}. El balón tiene ${c(C.BALON)} m de radio y sale desde ${C.DISTANCIA} m. El arquero empieza en x = ${c(C.ARQ_X)}, y = ${c(C.ARQ_Y)}.

## El tiro: patear(tanda) devuelve { x, y, fuerza }
- (x, y) es el punto al que apuntas (cualquier número finito); fuerza va de 0 a 1 (fuera de ese rango, se recorta).
- Velocidad del balón: ${C.VEL_MIN} + ${C.VEL_MAX - C.VEL_MIN} × fuerza m/s.
- Puntería: el balón llega a un punto al azar, repartido por igual en el área de un círculo de radio ${c(C.ERROR_MIN)} + ${c(C.ERROR_MAX - C.ERROR_MIN)} × fuerza² m alrededor del punto apuntado (más fuerza, menos puntería). Si llega por debajo de y = ${c(C.BALON)}, va rastrero (y = ${c(C.BALON)}).
- Entra si el balón queda entero dentro del arco (|x| ≤ ${c(DENTRO_X)} e y ≤ ${c(DENTRO_Y)}) y el arquero no lo alcanza. Si queda un poco más afuera (|x| ≤ ${c(PALO_X)} e y ≤ ${c(PALO_Y)}), pega en la madera ("travesaño" si |x| ≤ ${c(C.MEDIO)} e y > ${c(DENTRO_Y)}; si no, "palo"): no es gol. Más lejos: "por encima" si y > ${c(C.ALTO)}; si no, "afuera". El arquero solo cuenta para los balones que iban a entrar.

## El arquero: atajar(tanda) devuelve { modo: "saltar", x, y } o { modo: "esperar" }
- saltar: se lanza ANTES del tiro hacia el punto (x, y), que se recorta al arco (|x| ≤ ${c(C.MEDIO)}, 0 ≤ y ≤ ${c(C.ALTO)}), y tapa un círculo alrededor de ese punto de radio ${c(C.SALTO_CERCA)} − ${c(C.SALTO_RESTA)} × d − ${c(C.SALTO_VEL)} × (velocidad − ${C.VEL_MIN}) m, nunca menos de ${c(C.SALTO_MINIMO)}; d es la distancia entre el punto de salida del arquero y el punto al que salta (ya recortado).
- esperar: se queda en su sitio, mira el tiro y reacciona: tapa un círculo alrededor de su punto de salida de radio ${c(C.ESPERA_BASE)} + ${C.ESPERA_VEL} × (${C.DISTANCIA} / velocidad − ${c(C.ESPERA_REACCION)}) m.
- Ataja si el punto al que llega el balón queda dentro del círculo que tapa (el borde cuenta).

## Lo que recibes en tanda
- tanda.rol: "patear" o "atajar".
- tanda.ronda: 1 a ${C.RONDAS}; desde la ${C.RONDAS + 1}, muerte súbita (tanda.muerteSubita = true).
- tanda.marcador: { propio, rival }.
- tanda.pateaPrimero: "propio" o "rival".
- tanda.historial: los penales de esta tanda, en orden: { ronda, pateador: "propio" o "rival", tiro: { x, y, fuerza }, arquero, resultado }. En tiro va el punto al que LLEGÓ el balón (el punto apuntado no se ve; null si el código del pateador falló). arquero es { modo: "saltar", x, y } (ya recortado), { modo: "esperar" } o { modo: "quieto" } (su código falló).
- tanda.rivalAntes: los penales de tu rival en las fechas YA TERMINADAS del torneo (en cada fecha se juegan 4 tandas a la vez), del más viejo al más nuevo: { tanda (su número de tanda en el torneo), ronda, rol: "patear" (pateó él) o "atajar" (atajó él), tiro, arquero, resultado, contraTi (true si fue contra ti) }.
- tanda.propioAntes: lo mismo con tus penales: { tanda, ronda, rol, tiro, arquero, resultado, contraEsteRival }.
- tanda.arco: { medio: ${C.MEDIO}, alto: ${C.ALTO}, balon: ${C.BALON}, distancia: ${C.DISTANCIA} }.
- resultado: "gol", "atajada", "palo", "travesaño", "afuera", "por encima" o "nulo".

## Si tu código falla
- Pateando: si lanza un error, tarda más de ${c(C.TOPE_MS / 1000)} s en nuestro computador o no devuelve números en x, y y fuerza, el penal es "nulo" (fallado).
- Atajando: si falla igual (también con un modo desconocido o un salto sin x e y numéricos), el arquero queda "quieto" en su sitio y tapa solo ${c(C.QUIETO)} m.
- Una respuesta normal tarda milésimas de segundo; el tope es para códigos que se cuelgan.

## El torneo
- Tanda: ${C.RONDAS} penales por lado, alternados; se acaba antes si uno ya no puede alcanzar al otro. Si siguen iguales, muerte súbita, uno por lado, hasta la ronda ${C.RONDAS_MAX}; si aun así siguen iguales, es empate.
- Liga: 8 jugadores, todos contra todos, 4 tandas contra cada rival (en dos patea primero cada uno): 112 tandas, 4 por fecha y a la vez. Tanda ganada = 1 punto, empate = ½. Desempate: diferencia de goles, más goles, resultado entre los dos.
- Final entre los dos primeros, al mejor de 3 tandas: en la 1.ª y la 3.ª patea primero el 1.º de la liga; si una tanda queda empatada, la gana el 1.º de la liga.

## Más reglas
- Tu código se compila de nuevo en cada tanda: lo que guardes en variables dura una tanda.
- Math.random funciona: cada jugador tiene su propio azar, distinto en cada tanda y aparte del de la puntería. Date y performance siempre dan 0; no hay red, archivos ni consola.
- El motor es el mismo para todos y, con los mismos códigos, el torneo entero se repite igual.
- Publicaremos tu código y todos los penales con el nombre de tu IA.
`;

const archivo = path.join(__dirname, "REGLAS.md");
fs.writeFileSync(archivo, texto, "utf8");
const bytes = Buffer.byteLength(texto, "utf8");
console.log(`REGLAS.md: ${bytes} bytes · sha256 ${crypto.createHash("sha256").update(texto, "utf8").digest("hex")}`);
