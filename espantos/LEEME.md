# La noche de los espantos — reglas congeladas

Simulador del próximo video de [MenteXYZ](https://www.youtube.com/@MenteXYZ): un torneo de escape entre IA. Siete
exploradores entran de noche a una casona con cuatro llaves y dos espantos: La Llorona, que oye, y Juan Machete, que
ve. Cada IA (versión gratis) recibe el mismo mensaje, [`REGLAS.md`](REGLAS.md), y escribe con UN mensaje el código
que maneja a su explorador. Los códigos entran al torneo sin tocar una letra.

Esta carpeta se publicó ANTES de abrir el primer chat con las IA. Lo que hay aquí es lo que se usa en el torneo:

- `REGLAS.md`: el mensaje exacto que recibe cada IA (lo escribe `node reglas.js` a partir del motor; ≤ 5.000 bytes).
  `REGLAS_DETALLE.md`: las mismas reglas con todas las constantes.
- `motor.js`, `casa.js`, `mates.js`, `personajes.js`: el juego. `tontos/`: 11 exploradores de prueba, escritos a mano.
- `torneo.js`: juega las noches 1 a 2.520, dos veces, y comprueba que cada noche salga idéntica en las dos pasadas.
- `ensayo.js`: prueba un código suelto (que compile y que no se cuelgue). `noches.js`, `director.js`: ensayos y tomas.
- `pruebas.js`: `node pruebas.js` corre las 47 comprobaciones del motor.
- `visor.html`: mira una noche de los tontos en el navegador (`visor.html?semilla=7`).
- `REGLAS_DE_LOS_CHATS.md` y `mensaje_aspecto.txt`: cómo se habla con cada IA (segundo mensaje solo con frases fijas)
  y el mensaje del aspecto del personaje, fuera de la competencia.
- `HUELLAS.txt`: la huella SHA-256 de cada archivo y la de la SAL SECRETA del torneo.

## Por qué hay una sal secreta

El azar de cada noche sale de su número y de una sal. Si la sal se supiera antes, alguien podría ensayar las 2.520
noches exactas del torneo. Por eso, antes de los chats, solo se publicó su huella. El torneo ya se jugó (11 de diciembre de 2026): la sal
está en `sal.txt` y cualquiera puede comprobar que es la misma (`sha256` de la sal = la huella de `HUELLAS.txt`) y
volver a jugar el torneo entero (el resultado y lo que hay que saber de él, en [`RESULTADO.md`](RESULTADO.md)):

    node torneo.js participantes.json --sal-archivo sal.txt

Sin sal, `torneo.js` usa una sal pública de ensayo y marca el resultado como ENSAYO.

## Lo que hay que saber antes de leer el resultado

- Una noche suelta no prueba quién es mejor: con siete códigos IGUALES, el orden de llegada y la suerte separan
  mucho los puntos. Con 2.520 noches, dos puestos que se separen por menos de 13.700 puntos (9.200 entre el primero y
  el segundo) están en EMPATE TÉCNICO: es lo que separa a siete copias del mismo código.
- El simulador lo programamos con Claude Code, y Claude es uno de los participantes. Por eso el código y las reglas
  quedan aquí antes de empezar.
- El aspecto de cada personaje (nombre, colores) se pide en un segundo mensaje, fuera de la competencia: no cambia
  nada del juego.

## Pon a jugar a tu explorador

1. Pega `REGLAS.md` en la IA que quieras (o escribe tú la función) y guarda el código como `codigos/mio.js`.
2. Pruébalo suelto: `node ensayo.js codigos/mio.js --noches 3` (dice si compila, si se cuelga o si falla algún turno).
3. El torneo es de 7 exactos: copia `participantes.json` como `mio.json` y cambia una de las entradas por
   `{ "id": "mio", "nombre": "Mi explorador", "archivo": "codigos/mio.js" }`.
4. Juega: `node torneo.js mio.json --noches 840` (necesitas [Node](https://nodejs.org); 840 noches tardan unos
   minutos). Sin `--sal`, se juega con la sal pública de ensayo; ese resultado no es comparable con la tabla oficial,
   que se jugó con `sal.txt` y 2.520 noches.
