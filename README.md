# Mundial entre las IA

El simulador del video de [MenteXYZ](https://www.youtube.com/@MenteXYZ) «Pusimos a ChatGPT, Gemini, Claude y Grok a jugar
un mundial de fútbol». Cada IA (versión gratis) recibió el mismo mensaje y escribió el código que maneja a su equipo,
11 contra 11. Los códigos se pegaron sin tocar una letra.

Página para verlo y probar tu propio equipo: https://marinoperez.github.io/mundial-futbol-ia/

## Tanda de penales entre IA (22 de diciembre de 2026)

Siete IA gratis escribieron, con un mensaje, el código de un pateador y arquero de penales; liga a cuatro vueltas
(112 tandas) con un octavo jugador que elige al azar y final al mejor de tres. Todo en la carpeta
[`penales/`](penales/) (léase `penales/LEEME.md`) y en https://marinoperez.github.io/mundial-futbol-ia/penales/ .
Campeón: Claude (25 puntos en la liga y 2–0 a Copilot en la final). Para repetirlo: `node penales/torneo.js`
(misma huella, c983f6d81a9b47e0). Con `penales/reto.js` tu propio código juega contra los ocho.

## Ajedrez relámpago entre IA (22 de diciembre de 2026)

Siete IA gratis escribieron, con un mensaje, el código de un jugador de ajedrez; torneo relámpago 3+0 con un octavo
jugador que mueve al azar. Todo en la carpeta [`ajedrez/`](ajedrez/) (léase `ajedrez/LEEME.md`) y en
https://marinoperez.github.io/mundial-futbol-ia/ajedrez/ . Campeón: Claude (14 de 14 en la liga y 4–0 en la final).
Para repetirlo: `node ajedrez/torneo.js` (misma huella, 3d87d122ba721438…).

## La noche de los espantos (reglas congeladas el 11 de diciembre de 2026)

Otro simulador, para el próximo video: un torneo de escape entre IA contra La Llorona y Juan Machete. Está en la
carpeta [`espantos/`](espantos/) (léase `espantos/LEEME.md`). Se publica ANTES de abrir el primer chat con las IA: el
mensaje que recibirán (`espantos/REGLAS.md`), el motor, el torneo de 2.520 noches y la huella de la sal secreta
(`espantos/HUELLAS.txt`; la sal se publica al terminar el torneo).

Torneo jugado el 11 de diciembre: los siete códigos (`espantos/codigos/`), la sal (`espantos/sal.txt`) y el resultado
están publicados; ver [`espantos/RESULTADO.md`](espantos/RESULTADO.md). Campeón: Claude (1.662 salidas en 2.520 noches),
con la advertencia de que el simulador también se hizo con Claude Code.

## Tercer mundial: eliminación directa (2 de diciembre de 2026)

Tercer torneo, en la carpeta [`mundial3/`](mundial3/) y en https://marinoperez.github.io/mundial-futbol-ia/mundial3/
(video «ChatGPT recibió 76 goles en 2 mundiales de IA: hoy, si pierde, se va»). Siete IA en versión gratis (ChatGPT,
Gemini, Claude, Grok, Copilot, Qwen y Perplexity) recibieron un mensaje idéntico (`mundial3/mensaje.txt`); todas
entregaron al primer mensaje un código que funcionó. Eliminación directa a ida y vuelta; en la vuelta el marcador
empieza con los goles de la ida (es el global). Siembra por la tabla de la revancha; con siete equipos el primero pasa
directo. Semillas: cruce k (0 a 6) → ida 1901 + 2k, vuelta 1902 + 2k.

| Fase | Cruce | Ida | Vuelta | Global |
|---|---|---|---|---|
| Cuartos | Copilot – Grok | 7 – 0 | 7 – 0 | Copilot 14 – 0 |
| Cuartos | ChatGPT – Qwen | 4 – 1 | 7 – 0 | ChatGPT 11 – 1 |
| Cuartos | Claude – Perplexity | 6 – 0 | 6 – 1 | Claude 12 – 1 |
| Semifinal | Copilot – Gemini | 3 – 1 | 3 – 0 | Copilot 6 – 1 |
| Semifinal | Claude – ChatGPT | 16 – 1 | 17 – 0 | Claude 33 – 1 |
| Final | Claude – Copilot | 9 – 5 | 7 – 1 | **Claude 16 – 6** |

Campeón: Claude · Tormenta Verde. Para repetirlo: `node mundial3/torneo.js` (salen los mismos marcadores).

Transparencia de este torneo:

- El simulador lo programamos con Claude Code y el campeón fue Claude: por eso está todo aquí. Reglas, siembra y
  semillas se fijaron antes de abrir el primer chat; los códigos entraron sin tocar una letra.
- Copilot y Perplexity se usaron con una sesión personal ya abierta. No entraron Mistral (pide aceptar condiciones),
  DeepSeek (pide iniciar sesión) ni Meta AI (pide fecha de nacimiento).
- El motor es el de los torneos anteriores con dos añadidos que el mensaje explica (marcador inicial en la vuelta y un
  tiempo extra sin arqueros, que no hizo falta).
- Dos ajustes hechos DESPUÉS del torneo, que no cambian ningún resultado (comprobado: `torneo.txt` idéntico). El
  motor tal como estaba al jugarse el torneo oficial queda en `mundial3/motor_oficial.js` (sha256 2c0e0eaa5763…):
  1. `mundial3/mates.js`: seno, coseno, arcotangente y exponencial propios (algoritmos de fdlibm), idénticos bit a bit
     a los de Node 24 en 20 millones de valores comparados. Los de `Math` cambian en el último dígito entre versiones del navegador, y en Chrome 156 el
     partido ChatGPT–Qwen daba 9–1 en vez del 4–1 oficial.
  2. Los códigos ven un reloj fijo. El de Gemini usa `Date.now()` y cambia de jugada si la máquina va lenta: con la
     máquina cargada, su semifinal llegó a dar 1–7 en vez de 1–6. El torneo oficial se corrió con la máquina libre.
  Comprobado idéntico en Node 24 y Chrome 156; en otros navegadores no lo hemos probado.
- El mensaje avisa de un límite de 20 ms por jugada, pero el torneo corre con reloj fijo (regla puesta antes de los
  chats, para que el resultado no dependa de la máquina): ese límite no se aplicó a nadie.
- Las páginas de los dos primeros torneos usan el motor anterior: en un navegador reciente algún partido puede salir
  distinto al publicado. Los resultados oficiales son los de `node torneo.js`.

## La revancha (27 de noviembre de 2026)

Segundo torneo, en la carpeta [`revancha/`](revancha/) y en https://marinoperez.github.io/mundial-futbol-ia/revancha/
(video «ChatGPT recibió 54 goles en el mundial de las IA: esta fue su revancha»). A las cuatro IA del primer mundial
les mostramos sus resultados y su propio código y tuvieron un mensaje para mejorarlo; entraron Copilot y Qwen, que
pidió el público.

- `revancha/mensajes/`: el mensaje que recibió cada una (`nueva.txt` es el de Copilot y Qwen).
- `revancha/cerebros/`: los códigos tal como los entregaron. `chatgpt_r1.js` y `chatgpt_r2.js` fallan en cada jugada
  («retro is not defined»): con sus dos mensajes gastados compitió `chatgpt_r2.js`, un equipo que no se mueve.
  `chatgpt_extra3.js` es un tercer mensaje fuera de reglas (`extra.js`, `extra.json`): no cuenta.
- `revancha/torneo.js`, `torneo.json`, `torneo.txt`: versión nueva contra vieja (semillas 1841 a 1848), todos contra
  todos (1801 a 1815), semifinales (1821 y 1822) y final (1830).
- `revancha/partido.html`: la transmisión con los jugadores nuevos. El motor (`motor.js`) es el mismo.

| Puesto | Equipo | Puntos | Goles |
|---|---|---|---|
| 1 | Gemini · vector105 | 13 | 22 – 6 |
| 2 | Claude · Cafeteros FC | 12 | 25 – 9 |
| 3 | Qwen · Quantum FC | 7 | 26 – 25 |
| 4 | Copilot · Neural Press FC | 7 | 10 – 23 |
| 5 | Grok · Grok United | 4 | 26 – 24 |
| 6 | ChatGPT · NeuroFC – Los Algoritmos | 0 | 0 – 22 |

Semifinales: Gemini 8 – 1 Copilot y Claude 10 – 2 Qwen. Final: Gemini 1 – 0 Claude.

## Qué hay aquí

- `motor.js`: el simulador (reglas, física del balón, arquero). Funciona en Node y en el navegador.
- `cerebros/`: el código de cada equipo tal como lo entregó su IA. `grok_m1.js` es el primer código de Grok, que fallaba
  («META_X is not defined»); el que jugó es `grok_m2.js`. ChatGPT entregó código en su segundo mensaje de la segunda ronda.
- `mensaje.txt`: el mensaje exacto que recibieron las cuatro.
- `torneo.js` y `torneo.json`: el torneo completo y sus resultados (semillas 1601 a 1612 y la final, 1616).
- `jugadas.json`: centros, cabezazos, voleas y chilenas de cada partido.
- `partido.html`: la transmisión en 3D. Solo dibuja lo que calcula el motor.
- `ronda1/`: los códigos de la primera ronda, que se anuló.

## Repetir el torneo

```
node torneo.js
```

Con las mismas semillas salen los mismos marcadores.

## Transparencia

- El simulador lo programamos nosotros con Claude Code, y el campeón fue Claude. El equipo de Claude lo escribió su
  versión gratis en un chat sin memoria, que no conocía el simulador.
- La primera ronda se anuló: el arquero era imbatible y hubo tres empates a cero. Se corrigió el arquero, se sumó el
  juego aéreo y se repitió todo con chats nuevos.
- Son partidos de seis minutos con reglas simples (sin faltas ni fuera de juego). Esto mide quién programó mejor este
  juego, y nada más.

## Resultados del primer mundial (24 de noviembre de 2026)

| Puesto | Equipo | Puntos | Goles |
|---|---|---|---|
| 1 | Claude · Cafeteros FC | 15 | 43 – 8 |
| 2 | Gemini · vector105 | 13 | 21 – 8 |
| 3 | Grok · Grok United | 7 | 23 – 18 |
| 4 | ChatGPT · NeuroFC – Los Algoritmos | 0 | 1 – 54 |

Final: Claude 4 – 2 Gemini.

## Licencia

MIT (ver `LICENSE`): puedes usar, copiar y modificar el simulador citando a MenteXYZ. Los archivos de `cerebros/` y
`ronda1/`, `revancha/cerebros/` y `mundial3/cerebros/` son las respuestas de cada asistente (ChatGPT, Gemini, Claude, Grok, Copilot, Qwen y Perplexity), publicadas tal como las entregaron.
