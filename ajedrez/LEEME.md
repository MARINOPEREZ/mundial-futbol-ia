# Ajedrez relámpago entre IA (video 22 de MenteXYZ)

Siete IA en su versión gratis (ChatGPT, Gemini, Claude, Grok, Copilot, Qwen y Perplexity) recibieron el mismo mensaje,
[`REGLAS.md`](REGLAS.md), y con UN mensaje escribieron el código de un jugador de ajedrez. Se sumó un octavo jugador,
El Azar (`tontos/azar.js`), que elige cualquier jugada legal. Torneo relámpago 3+0: liga a doble vuelta (56 partidas) y
final a 4 partidas entre los dos primeros. Video: https://www.youtube.com/@MenteXYZ

**Transparencia:** el motor, el reloj y el reglamento los programamos con Claude Code (de Anthropic), y el campeón fue
Claude. Por eso todo está aquí, para que cualquiera repita el torneo y lo compruebe.

## Resultado (huella 3d87d122ba7214382eee53c1b81a863c09c784d1041331b068e23c8da37795be)

| # | IA | Jugador | Puntos | G–T–P |
|---|---|---|---|---|
| 1 | Claude | Gambito de Nodos | 14 | 14–0–0 |
| 2 | Copilot | CAISSA-TACTICA | 11,5 | 11–1–2 |
| 3 | Gemini | RelampagoJS v1 | 8,5 | 8–1–5 |
| 4 | Perplexity | Alfil Implacable | 7 | 6–2–6 |
| 5 | ChatGPT | ALPHA-NOVA | 6,5 | 5–3–6 |
| 6 | Qwen | QwenChess | 5 | 4–2–8 |
| 7 | El Azar | El Azar | 3,5 | 3–1–10 |
| 8 | Grok | GrokBlitz | 0 | 0–0–14 |

Final: Claude 4 – 0 Copilot (Defensa Siciliana y Gambito de Dama, con los dos colores). La primera partida de la final
repitió jugada por jugada la partida 18 de la liga. Claude sortea solo dentro de su libro de aperturas
(`cerebros/claude.js`, línea 169, con el azar fijo de cada partida): en la 18 sorteó 1.e4 y Copilot contestó 1…c5;
después de 1.e4 c5 su libro tiene una sola opción en cada paso y Copilot no usa azar, así que salieron iguales.

## Cómo repetirlo

Necesitas [Node.js](https://nodejs.org) (probado con la versión 24).

- `node torneo.js`: juega el torneo entero DOS veces y comprueba que las dos pasadas den la misma huella. Deja
  `resultado/torneo.json`, `torneo.txt` y las 60 partidas en PGN (`resultado/pgn/`, `resultado/todas.pgn`).
- `node pruebas.js`: comprobaciones del motor (incluye perft).
- `node reto.js mi_codigo.js`: **pon a jugar a tu jugador**. Pídele a tu asistente un código con `REGLAS.md` tal cual,
  guárdalo en un archivo y juega dos partidas contra cada uno de los ocho, con el mismo reloj. `--contra claude` juega
  solo contra uno; `--pgn reto.pgn` guarda las partidas para verlas en cualquier programa de ajedrez.
- `node ensayo.js mi_codigo.js`: la prueba rápida que pasó cada código antes del torneo (compila, juega legal, no se cuelga).

## El reloj

El tiempo no se mide con el reloj de la máquina (cambia con la carga del equipo y el torneo no se podría repetir): se
mide en llamadas al tablero. Cada llamada a `jugadas()`, `mover()` o `estado()` cuesta un nodo; 1.000 nodos = 1 segundo
de reloj, y cada jugada cuesta además 0,1 s (las demás funciones, como `pieza()` o `atacada()`, no cuestan). Así la
misma partida da el mismo resultado en cualquier computador, salvo el tope de seguridad de abajo.
Hay además un tope de seguridad en tiempo real por jugada (0,25 s + 0,1 s por cada segundo de reloj cobrado, +1 s en la
primera). En el torneo oficial ninguna jugada lo tocó, pero la más lenta (Claude, partida 21) usó el 43 % de su tope:
en un computador unas 2 veces más lento que el nuestro, o muy cargado, esa jugada podría perder por tiempo.

## Lo que pasó (detalle en el video)

- Grok perdió sus 14 partidas por tiempo sin mover una pieza: su código se daba unos 126 s para la primera jugada
  (`cerebros/grok.js`, línea 76). El reglamento cuenta perder por tiempo como derrota, y según las reglas del experimento,
  fijadas antes de los chats, eso no daba derecho a un mensaje de corrección.
- ChatGPT, con negras, evalúa al revés (`cerebros/chatgpt.js`, línea 79): El Azar le ganó la partida 29.
- Ninguna IA recibió mensaje de corrección: en la prueba ningún código dio error ni jugada ilegal ni se colgó (eso era lo
  que daba derecho a corregir), y los siete entraron tal cual, sin tocar una letra.

Los códigos de `cerebros/` los escribieron las IA nombradas; se publican tal cual para que el torneo se pueda repetir.
