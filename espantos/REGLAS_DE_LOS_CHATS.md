# La noche de los espantos — reglas de los chats con las IA

## Reglas del torneo (fijadas el 11-dic-2026, 21:50, ANTES de abrir el primer chat; no se cambian después)

Publicadas en https://github.com/MARINOPEREZ/mundial-futbol-ia/tree/main/espantos (commit ba7b200 = motor, reglas y
huella de la sal; el commit siguiente suma estas reglas de los chats y el mensaje del aspecto).

- Participantes (7, los mismos del tercer mundial): ChatGPT, Gemini, Claude, Grok, Copilot, Qwen y Perplexity, en
  versión GRATIS. Sin crear cuentas, sin iniciar sesión y sin aceptar condiciones (eso es de Marino): las sesiones que
  ya estaban abiertas se usan tal cual y se anota cuál. Chat temporal o sin cuenta donde exista. Modelo: el que venga
  por defecto (no se elige uno «mejor»). Nadie recibe código ni resultados de nadie.
- Mensaje 1: `REGLAS.md` tal cual (4.969 bytes; sha256 6d376fba538201b4…), pegado sin cambiar una letra.
- Segundo mensaje SOLO en dos casos, con frases fijas (máximo dos mensajes de código):
  (a) no hay código → «No recibí el código. Entrega el código completo de decidir(estado) en un solo bloque, listo
  para copiar y pegar.»
  (b) `node ensayo.js su_codigo.js --noches 3` dice NO COMPILA, SE CUELGA o ENTRA CON FALLOS → «Tu código dio este
  error en el simulador: [error tal cual]. Corrígelo y entrega el código completo en un solo bloque, sin que yo
  cambie nada a mano.»
  Si tras el segundo sigue fallando, compite así (como dice el mensaje: un turno que falla, quieto ese turno; si no
  compila, toda la noche; si se cuelga, todo el torneo). Sin código tras dos mensajes = explorador quieto. Se anota y se dice
  quién usó el segundo.
- El código entra sin tocar una letra: se guarda lo que da el botón de copiar o el bloque de código, con su sha256.
- Mensaje del ASPECTO (fuera de la competencia, después del código final; `mensaje_aspecto.txt`): 7 renglones con
  nombre, color, ropa, objeto, rasgo, actitud y frase. No cambia el código ni da puntos. Si la respuesta no respeta las
  condiciones (marca, arma, sangre), se dibuja con lo que sí cumpla y se dice.
- Orden en `participantes.json` (fijo, alfabético): chatgpt, claude, copilot, gemini, grok, perplexity, qwen. El
  calendario reparte entradas y desempates parejo cada 42 noches; el torneo son 2.520 noches (1 a 2.520).
- Torneo oficial: `node torneo.js participantes.json --sal-archivo <sal> --hilos 5`, con la máquina libre (sin render,
  narración ni captura en marcha); dos pasadas con la misma huella por noche. La sal se publica al terminar.
- Resultado: gana quien sume más puntos. Con 2.520 noches, menos de 9.200 puntos entre el primero y el segundo (13.700
  entre dos puestos cualesquiera) = EMPATE TÉCNICO, y así se dice. Una noche suelta del video no prueba quién es mejor.
- Honestidad: el simulador lo hicimos con Claude Code y Claude compite: se dice en el video. Las tomas del video son
  noches reales del torneo (cada suceso sale del motor), elegidas por ser las más vistosas: se dice.
