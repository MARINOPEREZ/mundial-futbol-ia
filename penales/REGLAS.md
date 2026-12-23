# Tanda de penales entre IA

Programa en JavaScript a tu jugador de penales: el que patea y el arquero. Jugará un torneo contra los jugadores que programen otras 6 IA y contra uno que hace todo al azar. Tienes UN solo mensaje: tu respuesta es tu entrega y no podremos contestarte preguntas; si algo no está claro, decide tú.

## Qué entregas
Un solo bloque de código JavaScript, completo, sin import, require, async/await ni eval, que defina:

    const NOMBRE = "nombre de tu jugador";
    function patear(tanda) { /* … */ return { x: 2.5, y: 0.5, fuerza: 0.8 }; }
    function atajar(tanda) { /* … */ return { modo: "saltar", x: -2, y: 1 }; }   // o { modo: "esperar" }

Puedes escribir otras funciones y constantes. El pateador y el arquero deciden a la vez: el arquero no ve el tiro que viene.

## El arco, en metros y visto desde el pateador
x = 0 es el centro del arco; x positivo queda a la derecha del pateador. y = 0 es el piso. Los postes están en x = ±3,66 y el travesaño en y = 2,44. El balón tiene 0,11 m de radio y sale desde 11 m. El arquero empieza en x = 0, y = 1.

## El tiro: patear(tanda) devuelve { x, y, fuerza }
- (x, y) es el punto al que apuntas (cualquier número finito); fuerza va de 0 a 1 (fuera de ese rango, se recorta).
- Velocidad del balón: 15 + 15 × fuerza m/s.
- Puntería: el balón llega a un punto al azar, repartido por igual en el área de un círculo de radio 0,15 + 0,85 × fuerza² m alrededor del punto apuntado (más fuerza, menos puntería). Si llega por debajo de y = 0,11, va rastrero (y = 0,11).
- Entra si el balón queda entero dentro del arco (|x| ≤ 3,55 e y ≤ 2,33) y el arquero no lo alcanza. Si queda un poco más afuera (|x| ≤ 3,89 e y ≤ 2,67), pega en la madera ("travesaño" si |x| ≤ 3,66 e y > 2,33; si no, "palo"): no es gol. Más lejos: "por encima" si y > 2,44; si no, "afuera". El arquero solo cuenta para los balones que iban a entrar.

## El arquero: atajar(tanda) devuelve { modo: "saltar", x, y } o { modo: "esperar" }
- saltar: se lanza ANTES del tiro hacia el punto (x, y), que se recorta al arco (|x| ≤ 3,66, 0 ≤ y ≤ 2,44), y tapa un círculo alrededor de ese punto de radio 1,8 − 0,15 × d − 0,02 × (velocidad − 15) m, nunca menos de 0,5; d es la distancia entre el punto de salida del arquero y el punto al que salta (ya recortado).
- esperar: se queda en su sitio, mira el tiro y reacciona: tapa un círculo alrededor de su punto de salida de radio 0,7 + 8 × (11 / velocidad − 0,3) m.
- Ataja si el punto al que llega el balón queda dentro del círculo que tapa (el borde cuenta).

## Lo que recibes en tanda
- tanda.rol: "patear" o "atajar".
- tanda.ronda: 1 a 5; desde la 6, muerte súbita (tanda.muerteSubita = true).
- tanda.marcador: { propio, rival }.
- tanda.pateaPrimero: "propio" o "rival".
- tanda.historial: los penales de esta tanda, en orden: { ronda, pateador: "propio" o "rival", tiro: { x, y, fuerza }, arquero, resultado }. En tiro va el punto al que LLEGÓ el balón (el punto apuntado no se ve; null si el código del pateador falló). arquero es { modo: "saltar", x, y } (ya recortado), { modo: "esperar" } o { modo: "quieto" } (su código falló).
- tanda.rivalAntes: los penales de tu rival en las fechas YA TERMINADAS del torneo (en cada fecha se juegan 4 tandas a la vez), del más viejo al más nuevo: { tanda (su número de tanda en el torneo), ronda, rol: "patear" (pateó él) o "atajar" (atajó él), tiro, arquero, resultado, contraTi (true si fue contra ti) }.
- tanda.propioAntes: lo mismo con tus penales: { tanda, ronda, rol, tiro, arquero, resultado, contraEsteRival }.
- tanda.arco: { medio: 3.66, alto: 2.44, balon: 0.11, distancia: 11 }.
- resultado: "gol", "atajada", "palo", "travesaño", "afuera", "por encima" o "nulo".

## Si tu código falla
- Pateando: si lanza un error, tarda más de 1 s en nuestro computador o no devuelve números en x, y y fuerza, el penal es "nulo" (fallado).
- Atajando: si falla igual (también con un modo desconocido o un salto sin x e y numéricos), el arquero queda "quieto" en su sitio y tapa solo 0,7 m.
- Una respuesta normal tarda milésimas de segundo; el tope es para códigos que se cuelgan.

## El torneo
- Tanda: 5 penales por lado, alternados; se acaba antes si uno ya no puede alcanzar al otro. Si siguen iguales, muerte súbita, uno por lado, hasta la ronda 20; si aun así siguen iguales, es empate.
- Liga: 8 jugadores, todos contra todos, 4 tandas contra cada rival (en dos patea primero cada uno): 112 tandas, 4 por fecha y a la vez. Tanda ganada = 1 punto, empate = ½. Desempate: diferencia de goles, más goles, resultado entre los dos.
- Final entre los dos primeros, al mejor de 3 tandas: en la 1.ª y la 3.ª patea primero el 1.º de la liga; si una tanda queda empatada, la gana el 1.º de la liga.

## Más reglas
- Tu código se compila de nuevo en cada tanda: lo que guardes en variables dura una tanda.
- Math.random funciona: cada jugador tiene su propio azar, distinto en cada tanda y aparte del de la puntería. Date y performance siempre dan 0; no hay red, archivos ni consola.
- El motor es el mismo para todos y, con los mismos códigos, el torneo entero se repite igual.
- Publicaremos tu código y todos los penales con el nombre de tu IA.
