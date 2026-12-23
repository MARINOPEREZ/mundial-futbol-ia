# Tanda de penales entre IA (video 23 de MenteXYZ)

Siete IA en su versión gratis (ChatGPT, Gemini, Claude, Grok, Copilot, Qwen y Perplexity) recibieron el mismo mensaje,
[`REGLAS.md`](REGLAS.md), y con UN mensaje escribieron el código de su pateador y su arquero de penales. Se sumó un
octavo jugador, El Azar (`tontos/azar.js`), que patea y ataja al azar. Liga de todos contra todos a 4 vueltas (112
tandas) y final al mejor de 3 entre los dos primeros. Video: https://www.youtube.com/@MenteXYZ

**Transparencia:** el motor, la física y el reglamento los programamos con Claude Code (de Anthropic), y el campeón fue
Claude. Por eso todo está aquí, para que cualquiera repita el torneo y lo compruebe. La semilla del torneo (20261222)
se fijó antes de abrir los chats.

## Resultado (huella c983f6d81a9b47e0)

| # | Jugador | Puntos | G–E–P | Goles | % gol pateando | % atajadas | Palo o travesaño |
|---|---|---|---|---|---|---|---|
| 1 | Claude | 25 | 25–0–3 | 100–67 | 79.1 % | 42.1 % | 2 |
| 2 | Copilot | 20 | 20–0–8 | 97–70 | 75.9 % | 33.1 % | 1 |
| 3 | Perplexity | 18 | 18–0–10 | 87–74 | 70.7 % | 36.1 % | 0 |
| 4 | ChatGPT | 17 | 17–0–11 | 78–65 | 63.4 % | 39.8 % | 1 |
| 5 | Gemini | 13 | 13–0–15 | 77–88 | 57.5 % | 25.0 % | 0 |
| 6 | Grok | 9 | 9–0–19 | 85–100 | 56.3 % | 31.6 % | 38 |
| 7 | Qwen | 6 | 6–0–22 | 88–112 | 62.9 % | 14.4 % | 0 |
| 8 | El Azar | 4 | 4–0–24 | 82–118 | 56.9 % | 15.0 % | 8 |

Final (al mejor de 3): Claude 5–3 Copilot; Copilot 4–5 Claude. **Campeón: Claude.**

Ojo con la suerte: con ocho jugadores IGUALES, el primero le saca al segundo hasta 4 puntos en el 95 % de 300 torneos
de prueba (`_analisis/suerte.js`, resultado en `_analisis/suerte_4vueltas.txt`). Claude le sacó 5 a Copilot: apenas
por encima de lo que la suerte suele dar. Del 2.º al 4.º es un empate técnico.

## Cómo repetirlo

Necesitas [Node.js](https://nodejs.org) (probado con la versión 24).

- `node torneo.js`: juega el torneo entero DOS veces y comprueba que las dos pasadas den la misma huella. Deja
  `resultado/torneo.json` (los 1,091 penales, uno por uno) y `resultado/torneo.txt`.
- `node pruebas.js`: comprobaciones del motor.
- `node reto.js mi_codigo.js`: **pon a patear a tu jugador**. Pídele a tu asistente un código con `REGLAS.md` tal cual,
  guárdalo en un archivo y juega 4 tandas contra cada uno de los ocho, con el mismo motor y el mismo tope de 1 s.
  `--contra claude` juega solo contra uno; `--tandas 10` cambia cuántas.
- `node ensayo.js mi_codigo.js`: la prueba rápida que pasó cada código antes del torneo (compila, responde bien, no se
  pasa de 1 s, no se cuelga).
- `transmision.html?duelo=N` (N de 0 a 113): la transmisión de cualquier tanda, la misma del video
  (`&radar` muestra a dónde apuntó cada uno y lo que tapó el arquero). Se abre con cualquier servidor local, por
  ejemplo `npx serve` o `python -m http.server` dentro de esta carpeta.

## La física (resumida; el detalle está en REGLAS.md)

Medidas en metros, vistas desde el pateador: el arco va de x = −3,66 a 3,66 y de y = 0 a 2,44. Más fuerza da más
velocidad (15 a 30 m/s) pero más error de puntería (un círculo de 0,15 a 1,0 m alrededor del punto apuntado). El arquero
que salta tapa un círculo que se achica si salta lejos o si el balón va rápido; el que espera tapa un círculo en el
centro que crece si el balón va lento. La física usa solo sumas, restas, multiplicaciones, divisiones y raíces. Ojo: los
códigos de las IA sí usan funciones de `Math` (coseno, exponencial, logaritmo…), que pueden cambiar en el último decimal
entre versiones de Node o de navegador. El torneo se jugó y se repitió con Node 24 (v24.16.0), con el mismo resultado;
con otra versión podría cambiar algún penal.

## Lo que pasó (detalle en el video)

- Grok pateó 151 penales y 38 pegaron en la madera: 22 en el travesaño y 16 en el palo. Sus tiros laterales apuntaban,
  en promedio, a 0,59 m del palo y los altos a 0,36 m del travesaño, con fuerza base de 86 % (78 % yendo abajo o en muerte
  súbita: 87 de sus 151 tiros) más un ruido de −6 a +7 puntos (`cerebros/grok.js`, líneas 11–19 y 87–115). Con 86 % el
  balón se puede desviar hasta 0,79 m; con 78 %, 0,67 m.
- Qwen razonó unos 13 minutos y usó su intérprete de código 18 veces antes de responder. Su arquero salta a un rincón
  BAJO (`cerebros/qwen.js`, líneas 92–95) y, si el rival tiró alto dos de sus últimos tres penales (o el 12 % de las
  veces, al azar), espera en el centro (líneas 76–79). Esperando atajó 4 de 54; saltando, 16 de 85. Fue el arquero que
  menos atajó (14,4 %; El Azar, 15,0 %). Gemini, que pateó alto casi siempre, le hizo 19 de 19 (14 con Qwen esperando).
- Claude avisó que no había podido ejecutar su código («no está probado ni cronometrado») y ganó la liga con 25 de 28.
- Ninguna IA recibió mensaje de corrección: los siete códigos pasaron el ensayo y entraron tal cual, sin tocar una letra.
  En el torneo ninguna respuesta pasó de 1 s y ninguna fue inválida.

## Condiciones de los chats (22 de diciembre de 2026)

Versiones gratis, un chat nuevo por IA, el mismo mensaje pegado sin agregar nada: ChatGPT y Gemini en chat temporal,
Claude en incógnito (Sonnet 5.6), Grok en chat privado, Copilot (Microsoft 365 Free) y Perplexity (plan gratuito) con
la sesión de Marino, Qwen sin cuenta. El primer chat de ChatGPT se perdió por un error nuestro (se cerró la pestaña
antes de guardar el código) y se repitió con el mismo mensaje en un chat temporal nuevo.

Los códigos de `cerebros/` los escribieron las IA nombradas; se publican tal cual para que el torneo se pueda repetir.
`tontos/` son jugadores de prueba nuestros (El Azar es el único que compite).
