# La noche de los espantos: la letra menuda (motor torneo-2)

Este archivo y `REGLAS.md` (el mensaje corto que recibe cada IA) los escribe `node reglas.js` con los números de
`motor.js` y `casa.js`; `node pruebas.js` comprueba que coincidan. Lo que diga el motor es lo que vale.

## El plano

```
    0         1         2         3  
    012345678901234567890123456789012
 0  #################################
 1  #E      #      E#       #      E#
 2  #   k   #   k   #    k  #   k   #
 3  #       +       #       +       #
 4  #       #       #E      #       #
 5  ####+#######+#######+#######+####
 6  #         E                     #
 7  ##+#### ####+###+###+#### ####+##
 8  #E    # #               # #    E#
 9  #   k + +  #         #  # +  k  #
10  #     # #      ###      # #     #
11  ###+### #      ###      + ###+###
12  #     # #      ###      # #     #
13  #   k + +  #         #  # + k   #
14  #E    # #E              # #    E#
15  ##+#### ####+###+###+#### ####+##
16  #                               #
17  ###+######+#####+#####+#####+####
18  #      #     E#   #      #      #
19  #      #      # e #      #      #
20  #   k  +      #   #      +   k  #
21  #E     #      # P #E     #     E#
22  #################################
```

`#` pared · `E` escondite · `k` sitio donde puede haber una llave · `e` donde entran los siete · `P` el portón · `+` puerta (un hueco de una casilla: no se abre ni se cierra)

Salas (`estado.casa.salas`: `{nombre, tipo, x0, y0, x1, y1}`; `x1` e `y1` no entran: la sala ocupa de `x0` a `x1 − 1`): la capilla (sala), la sala (sala), la biblioteca (sala), la alcoba (sala), el corredor norte (pasillo), el corredor sur (pasillo), el corredor oeste (pasillo), el corredor este (pasillo), la cocina (sala), la despensa (sala), el comedor (sala), el cuarto de huéspedes (sala), el patio (patio), la bodega (sala), el cuarto de servicio (sala), el zaguán (sala), la caballeriza (sala), el cuarto del capataz (sala).

| id | Escondite | Sala | Posición |
|---|---|---|---|
| 0 | el confesionario | la capilla | (1.5, 1.5) |
| 1 | el armario de la sala | la sala | (15.5, 1.5) |
| 2 | detrás del estante | la biblioteca | (17.5, 4.5) |
| 3 | bajo la cama | la alcoba | (31.5, 1.5) |
| 4 | bajo la banca | el corredor norte | (10.5, 6.5) |
| 5 | la alacena | la cocina | (1.5, 8.5) |
| 6 | bajo la mesa | el comedor | (31.5, 8.5) |
| 7 | tras los costales | la despensa | (1.5, 14.5) |
| 8 | la pila de leña | el patio | (9.5, 14.5) |
| 9 | el ropero | el cuarto de huéspedes | (31.5, 14.5) |
| 10 | el baúl | el cuarto de servicio | (13.5, 18.5) |
| 11 | el barril | la bodega | (1.5, 21.5) |
| 12 | el montón de heno | la caballeriza | (19.5, 21.5) |
| 13 | bajo el catre | el cuarto del capataz | (31.5, 21.5) |

Sitios de llave: la capilla (4.5, 2.5) · la sala (12.5, 2.5) · la biblioteca (21.5, 2.5) · la alcoba (28.5, 2.5) · la cocina (4.5, 9.5) · la despensa (4.5, 13.5) · el comedor (29.5, 9.5) · el cuarto de huéspedes (28.5, 13.5) · la bodega (4.5, 20.5) · el cuarto del capataz (29.5, 20.5).

## Casos de borde (lo que el mensaje corto no alcanza a decir)

- **El turno.** Los siete programas reciben la misma foto del juego; después se resuelven las acciones (con la posición del
  INICIO del turno) y luego todos se mueven durante 6 pasos de física (0,1 s). `yo.modo` es lo que hacías de verdad
  al terminar el turno anterior (si llegaste a tu destino antes, `"quieto"`); `yo.resultado`, lo que pasó con tu acción: `"llave_tomada"`, `"no_hay_llave_al_alcance"`,
  `"ya_tienes_llave"`, `"escondido"`, `"no_hay_escondite_libre_al_alcance"`, `"espera_para_esconderte"`,
  `"fuera_del_escondite"`, `"no_estabas_escondido"`, `"sin_llave"`, `"lejos_del_porton"` o `""`.
- **La orden.** Se perdona la forma: mayúsculas y espacios en `modo` y `accion`, `ir` como `[x, y]`, y `accion` `""` o
  `"ninguna"` valen por «ninguna». No se perdona el fondo: un modo o una acción que no existe, un `ir` sin dos números
  (o con `NaN` o infinito), algo que no sea un objeto, una promesa (`async`) o un error: ese turno te quedas quieto y se
  cuenta un fallo. `ir` se recorta al plano; `ir` a donde ya estás es quedarse quieto. Agotado, pedir `"correr"` no es
  inválido: avanzas a 0,6/s con ruido de caminar.
- **El código.** Corre en modo estricto dentro de una función: una variable sin declarar da error en cada turno. `this` es un
  objeto vacío tuyo (dura toda la noche; no es nada del motor). Cada noche empieza de cero. Dentro solo existen el lenguaje,
  un `Math` con azar de la semilla, una fecha fija (siempre el instante cero) y un `console` mudo; no hay `window`,
  `globalThis`, `require`, `process`, `fetch`, temporizadores ni `Function`. Las piezas del lenguaje que comparten todos
  están congeladas: intentar cambiarlas (o fabricar código con `.constructor("…")`) solo te da un error en tu turno. Un
  código que USE `eval`, `import`, `async` o `await` no se acepta (el explorador se queda quieto); nombrarlos en un
  comentario o en un texto no molesta, salvo `import(` escrito así, con su paréntesis, que no se acepta en ninguna parte.
  Evita el operador `**`: usa `Math.pow` o multiplica. Del chat se copia lo que hay dentro del bloque de código, sin las
  cercas. El torneo oficial se juega con Node 24: si una pieza del lenguaje existe en un navegador y no en ese Node, no existe.
- **Antes del torneo** cada código se lee (`motor.revisar`) y se ensaya solo (`node ensayo.js`): 3 noches con seis
  personajes de prueba, en un proceso aparte. Si no las termina en 60 s en nuestro equipo, se cuelga: su explorador se
  queda quieto todo el torneo.
- **El torneo** (`node torneo.js`) son las noches 1 a 2520, en ese orden de calendario (`motor.calendario(7, noche)`), con la
  sal secreta. Dentro del juego no hay reloj: el resultado no depende de la máquina. Por fuera sí hay un vigilante: si UNA
  llamada a `decidir` tarda más de 30 s, o una noche más de 300 s por culpa de un código, ese código «se cuelga»: el
  torneo se juega ENTERO otra vez con su explorador quieto todas las noches (así no importa en qué noche se colgó).
- **Repetible.** El torneo se juega dos veces y las dos corridas deben dar las mismas noches, suceso por suceso. Un código
  cuyas noches no se repiten (por ejemplo, porque mide hasta dónde aguanta la pila con una recursión sin fondo y un
  `try/catch`) se trata como uno que se cuelga: quieto todo el torneo.
- **Escondites.** Escondido no te mueves ni suenas, y recuperas aguante. Sales con `"dejar_escondite"` o mandando `ir` con
  un modo que no sea `"quieto"`; después pasan 1 s antes de poder esconderte otra vez. Escondido, `"tomar"` y
  `"escapar"` no hacen nada. Desde adentro también se necesita línea de vista para ver.
- **La Llorona.** Oye un ruido si su fuerza pasa de 0 (o sea, si está a menos distancia que el alcance de ese ruido). Suenas en un turno según lo más
  ruidoso que hiciste en el turno anterior, aunque te hayas detenido antes de terminarlo. Un ruido más débil que el que ya trae en la cabeza no la desvía
  (ese recuerdo se le apaga 0,2 por segundo). Al que siente lo persigue y no lo suelta hasta que esté a más de
  2,8; si se le va, sigue hasta el último punto. Abrir un escondite le toma 1 s: quien salga antes, se salva
  de esa. `teSigue` es `true` si te persigue o si va hacia un ruido tuyo. El llanto también suena en los primeros
  12 s, aunque todavía no se mueva, y calla durante su descanso tras una captura. `mira` es un vector de largo 1
  (hacia dónde mira el espanto), no un punto.
- **Juan Machete.** Si ve a varios va por el más cercano, y no cambia de presa por poca diferencia (la distancia a la que ya
  persigue le cuenta por 0,6). Sus puntos de ronda se sortean: no es un circuito fijo. Al que vio entrar a un escondite lo
  saca cuando llega a 1 de él.
- **Espantos.** Tocarlos atrapa incluso en los primeros 12 s. Después de atrapar, en su pausa no atrapan, no oyen y no ven.
  **No se enciman:** mientras Juan persigue a alguien VIÉNDOLO, La Llorona no le hace caso a ese explorador (no lo siente ni
  oye sus ruidos; si iba hacia un ruido suyo, lo deja y vuelve a vagar); y al que La Llorona ya persigue porque lo siente,
  Juan no lo toma como presa aunque lo vea. Si Juan pierde de vista a su presa, ella vuelve a oírla. Tocar a cualquiera de
  los dos atrapa igual. (Juan sí puede ir caminando al último punto donde vio a alguien que ella ya persigue.) Si un espanto
  tiene a dos exploradores a la misma distancia exacta, elige con la misma fila de desempate de las llaves.
  El motor es público, y todos deciden sobre la misma foto del turno.
  Cada noche La Llorona arranca en una de las salas del norte y Juan en el corredor norte (se sortea).
- **Azar y justicia.** Todo el azar de una noche (llaves, espantos y el `Math.random` de cada código) sale de SHA-256 de
  «sal | número de noche | para qué». En los ensayos la sal es pública (`"simulacro"`); la del torneo es secreta: antes
  de los chats se publica su huella y después del torneo, la sal, para que cualquiera repita las noches. Así nadie puede
  deducir de su primer `Math.random()` dónde están las llaves. Las entradas rotan como cuadrado latino y los desempates
  también (el puesto de quien entró por la entrada k es (a × k) mod 7, con a = 1…6 según la tanda de 7 noches; noche 1:
  1 2 3 4 5 6 7; noche 8: 1 3 5 7 2 4 6): en 2520 noches cada programa va delante de cada rival exactamente 1260 veces.
- **Empate técnico.** Dos programas IGUALES no suman lo mismo: con 7 copias de un mismo código, en 2520 noches la suerte
  sola separa a dos de ellas hasta en 9200 puntos (95 % de los torneos; 3,7 puntos por noche). Por eso, si el primero y
  el segundo terminan a menos de 9200 puntos, se anuncia EMPATE TÉCNICO entre ellos (el orden de la tabla se muestra igual).
  Entre dos puestos cualesquiera de la tabla (hay 21 parejas) la vara es más alta: la primera y la última de 7 copias iguales
  quedan hasta a 13700 puntos (95 % de los torneos); solo por encima de eso se dice que una IA jugó mejor que otra.
  Una noche suelta no prueba nada: entre programas parecidos la decide la fila de desempate.
- **Fin.** La noche termina cuando amanece o cuando ya no queda nadie en juego. No hay puntos por ayudar ni por estorbar.

## Todas las constantes (`estado.reglas`)

Distancias en casillas, tiempos en segundos, velocidades en casillas por segundo.

| Constante | Valor | Qué es |
|---|---|---|
| `DT` | 1/60 | paso de la física (s) |
| `CADA` | 6 | los cerebros y los espantos deciden cada 6 pasos (10 veces por segundo) |
| `DURACION` | 150 | segundos que dura la noche; al llegar, amanece |
| `DESPERTAR` | 12 | los espantos no se mueven ni oyen ni ven hasta este segundo (pero tocarlos sí atrapa) |
| `MADRUGADA` | 40 | en los últimos 40 s los espantos aprietan (ver MADRUGADA_*) |
| `LLAVES` | 4 | llaves por noche (para 7 exploradores) |
| `RADIO` | 0.3 | medio lado del cuerpo de exploradores y espantos (casillas) |
| `VEL_SIGILO` | 0.7 | casillas por segundo |
| `VEL_CAMINAR` | 1 |  |
| `VEL_CORRER` | 2 |  |
| `VEL_AGOTADO` | 0.6 | si el aguante llega a cero queda AGOTADO: camina y corre a esta velocidad (con ruido de caminar) |
| `AGUANTE_CORRER` | 3 | segundos de carrera con el aguante lleno |
| `AGUANTE_QUIETO` | 12 | segundos para recuperarlo todo quieto, en sigilo o escondido |
| `AGUANTE_CAMINAR` | 25 | segundos para recuperarlo todo caminando |
| `AGUANTE_MINIMO` | 0.4 | deja de estar agotado al recuperar esta fracción |
| `RUIDO_SIGILO` | 1.5 | hasta qué distancia se oye cada cosa (casillas, en línea recta; las paredes no tapan) |
| `RUIDO_CAMINAR` | 6 |  |
| `RUIDO_CORRER` | 13 |  |
| `RUIDO_TOMAR` | 5 | tomar una llave tintinea |
| `RUIDO_ESCONDITE` | 4 | meterse a un escondite o salir de él cruje |
| `RUIDO_LLAVE_CAE` | 10 | la llave de un atrapado cae al piso |
| `VISTA` | 10 | hasta dónde ve un explorador (en línea de vista, hacia todos lados) |
| `VISTA_ESCONDIDO` | 4 | desde un escondite se ve por la rendija |
| `ALCANCE` | 0.9 | distancia para tomar una llave, meterse a un escondite o usar el portón |
| `ESPERA_ESCONDITE` | 1 | segundos sin poder esconderse de nuevo tras salir de un escondite |
| `ESPANTO_LLEGA` | 0.5 | un espanto «llegó» a donde iba cuando está a menos de esto |
| `CAPTURA` | 0.7 | distancia a la que un espanto atrapa a un explorador libre |
| `PAUSA_CAPTURA` | 8 | segundos que el espanto se queda quieto tras atrapar a alguien |
| `LLORONA_VAGA` | 0.65 | velocidad vagando (llorando) |
| `LLORONA_CAZA` | 1.7 | velocidad cuando va hacia un ruido o hacia alguien que sintió (más que caminar, menos que correr) |
| `LLORONA_SIENTE` | 1.8 | «casi no ve»: a esta distancia, con línea de vista, sí te siente aunque no hagas ruido |
| `LLORONA_NO_SUELTA` | 1 | al que ya sintió lo sigue sintiendo hasta esta distancia de más |
| `LLORONA_PIERDE` | 0.5 | si se le va el que sentía, sigue hasta el último punto como si fuera un ruido de esta fuerza |
| `LLORONA_UMBRAL` | 0 | oye un ruido si su fuerza pasa de esto (fuerza = 1 − distancia / alcance): con 0, cada ruido se oye justo hasta su alcance |
| `LLORONA_OLVIDA` | 0.2 | cuánto se le apaga por segundo el recuerdo del último ruido… |
| `LLORONA_TERCA` | 0.02 | …y un ruido nuevo la desvía si no es más débil que ese recuerdo por más de esto |
| `LLORONA_RADIO_REVISA` | 3 | al llegar al último ruido revisa los escondites que estén a esta distancia del ruido… |
| `LLORONA_MAX_REVISA` | 1 | …como máximo estos (los más cercanos) |
| `LLORONA_REVISAR` | 1 | segundos que tarda en abrir un escondite (quien esté adentro puede salir antes) |
| `LLORONA_RONDA_LEJOS` | 6 | cuando vaga escoge un punto de la casa que esté al menos a estos pasos |
| `LLANTO_ALCANCE` | 30 | el llanto AL REVÉS: volumen = distancia / 30 (máximo 1). Fuerte = lejos. Apenas = encima. |
| `JUAN_PATRULLA` | 0.8 | velocidad en la ronda |
| `JUAN_PERSIGUE` | 1.5 | velocidad persiguiendo (más que caminar, menos que correr) |
| `JUAN_VISTA` | 8 | alcance de su vista (en línea de vista) |
| `JUAN_CONO` | 45 | grados a cada lado de hacia donde mira |
| `JUAN_CERCA` | 1.5 | a esta distancia te nota aunque estés a su espalda |
| `JUAN_CABEZA` | 0.15 | qué tan rápido gira la cabeza hacia donde va o hacia su presa (fracción por paso de física) |
| `JUAN_FIEL` | 0.6 | no cambia de presa por poca diferencia: la distancia a la que ya persigue le cuenta por 0,6 |
| `JUAN_BUSCA` | 2.5 | segundos que se queda girando (una vuelta entera) donde te perdió |
| `JUAN_BARRE` | 2.5 | en la ronda, al llegar a un cuarto o al patio da una vuelta entera mirando: dura esto |
| `JUAN_RONDA_LEJOS` | 8 | el siguiente punto de su ronda está al menos a estos pasos |
| `JUAN_MEMORIA` | 0.6 | si te vio hace menos de esto cuando te escondiste, te vio entrar: el escondite no sirve |
| `JUAN_SACA` | 1 | distancia a la que saca de su escondite al que vio entrar |
| `MADRUGADA_VEL` | 1.2 | los dos espantos se mueven un 20 % más rápido |
| `MADRUGADA_VISTA` | 2 | Juan ve 2 casillas más lejos La Llorona, cuando no oye nada, va de escondite en escondite revisándolos; Juan deja el norte y ronda solo el sur de la casa (el corredor sur y sus cuartos: el portón) |
| `PUNTOS_ESCAPE` | 100 | salir por el portón con una llave |
| `PUNTOS_PRISA` | 50 | más hasta 50 por salir pronto: 50 × (tiempo que quedaba / DURACION), redondeado |
| `PUNTOS_AMANECER` | 15 | seguir libre (aunque sea escondido) cuando amanece |
| `PUNTOS_ATRAPADO` | 0 |  |
