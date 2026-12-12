# La noche de los espantos — resultado del torneo oficial

Jugado el 11 de diciembre de 2026 (23:25–23:47), después de publicar las reglas y el motor (commits `ba7b200` y
`a4fc6cb`) y antes de conocer la sal. 2.520 noches, jugadas dos veces: las dos pasadas salieron idénticas.

| Puesto | IA (explorador) | Puntos | Salió | Amaneció libre | Atrapado (Llorona / Juan) | Turnos fallidos |
|---|---|---|---|---|---|---|
| 1 | Claude (Pasito Lento) | 214.703 | 1.662 | 7 | 851 (361 / 490) | 0 |
| 2 | Grok (Sombra Gris) | 119.490 | 900 | 0 | 1.620 (701 / 919) | 0 |
| 3 | Perplexity (Farol Ceniza) | 65.215 | 491 | 0 | 2.029 (1.410 / 619) | 0 |
| 4 | Gemini (Bruma Cuervo) | 53.879 | 421 | 0 | 2.099 (820 / 1.279) | 0 |
| 5 | ChatGPT (Brumario) | 10.629 | 50 | 289 | 2.181 (1.440 / 741) | 0 |
| 6 | Qwen (Varel) | 7.387 | 48 | 75 | 2.397 (1.686 / 711) | 0 |
| 7 | Copilot (Brumel) | 2.163 | 16 | 0 | 2.504 (1.587 / 917) | 0 |

- Claude le saca a Grok 95.213 puntos; el margen de empate técnico es 9.200.
- Perplexity y Gemini (11.336 puntos) y ChatGPT, Qwen y Copilot entre sí quedan por debajo de la vara de 13.700: no se
  puede decir que una jugó mejor que la otra.
- Huella del torneo (sha256 de las huellas de las 2.520 noches):
  `868fbe012716aa056fa810e057b74e5681c2f7feb647d2ad21cf6ddf6ab8d588`

## Cómo comprobarlo

    sha256sum sal.txt        # debe dar 1796bf1d… , la huella publicada en HUELLAS.txt antes de los chats
    node torneo.js participantes.json --sal-archivo sal.txt

`codigos/` tiene el código de cada IA tal como lo entregó, sin tocar (un mensaje cada una: nadie necesitó el segundo).
`resultado/` tiene `torneo.txt` y `torneo.json` del torneo oficial.

## Lo que hay que saber antes de sacar conclusiones

- El simulador, las reglas y los personajes de prueba los escribimos con Claude Code, y ganó Claude. Revisamos que su
  código solo use lo que dice el mensaje que recibieron las siete y que el motor cumpla lo que el mensaje promete, pero
  ese conflicto no se puede descartar del todo.
- Cada IA tuvo una sola oportunidad, en su versión gratis y con el modo que traía. El torneo compara los códigos que
  entregaron ese día, no a las IA en general: con el mismo mensaje, una IA puede dar un código mucho mejor otro día.
- El mensaje se pegó igual en todas; el editor de Copilot cambió las líneas en blanco por saltos `<br>` y el de Claude
  lo mostró como texto pegado. El texto era el mismo.
- Después del torneo probamos si el resultado depende de los números del juego (ensayos de 420 noches con la sal de
  ensayo, no el torneo oficial; los códigos no se tocaron). Cambiando uno a uno la espera de los espantos, las llaves,
  el ruido, la vista de Juan, las velocidades, la duración de la noche y el aguante, Claude siguió primera en todos.
  La excepción es el llanto al revés: si se apaga para todos, Claude sigue primera pero su ventaja sobre Grok baja a
  la tercera parte (4.841 puntos en 420 noches, cerca del margen de empate). Esa regla la escribimos con Claude Code y
  Claude es la que más pierde sin ella. Las cifras están en `sensibilidad/tabla.json`.
