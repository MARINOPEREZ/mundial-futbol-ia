// Motor de «La noche de los espantos» (video 21 de MenteXYZ).
// Siete exploradores entran juntos a una casona embrujada; a cada uno lo maneja una función `decidir(estado)` escrita
// por una IA. Hay menos llaves que exploradores y una sola salida (el portón). Dos espantos: LA LLORONA, que OYE, y
// JUAN MACHETE, que VE. El motor es el mismo para todos, con el mismo azar (semilla), y da el MISMO resultado, bit a
// bit, en Node y en el navegador: seno, coseno y compañía salen de mates.js, las distancias de Math.sqrt (que es exacta
// en todas partes) y no se usa el reloj de la máquina.
(function (raiz) {
  "use strict";
  const enNode = typeof module !== "undefined" && module.exports;
  const T = enNode ? require("./mates.js") : raiz.Mates;
  const CASAS = enNode ? require("./casa.js") : raiz.Casa;
  const G = typeof globalThis !== "undefined" ? globalThis : raiz;
  const Fabrica = G.Function;                       // para compilar los códigos (la puerta de atrás la cierra blindar)
  const PromesaReal = G.Promise;
  const VERSION = "torneo-2";

  // Todas las constantes del juego. Se entregan completas a cada explorador en estado.reglas.
  const C = {
    DT: 1 / 60,                // paso de la física (s)
    CADA: 6,                   // los cerebros y los espantos deciden cada 6 pasos (10 veces por segundo)
    DURACION: 150,             // segundos que dura la noche; al llegar, amanece
    DESPERTAR: 12,             // los espantos no se mueven ni oyen ni ven hasta este segundo (pero tocarlos sí atrapa)
    MADRUGADA: 40,             // en los últimos 40 s los espantos aprietan (ver MADRUGADA_*)
    LLAVES: 4,                 // llaves por noche (para 7 exploradores)
    RADIO: 0.3,                // medio lado del cuerpo de exploradores y espantos (casillas)
    // Exploradores
    VEL_SIGILO: 0.7,           // casillas por segundo
    VEL_CAMINAR: 1,
    VEL_CORRER: 2,
    VEL_AGOTADO: 0.6,          // si el aguante llega a cero queda AGOTADO: camina y corre a esta velocidad (con ruido de caminar)
    AGUANTE_CORRER: 3,         // segundos de carrera con el aguante lleno
    AGUANTE_QUIETO: 12,        // segundos para recuperarlo todo quieto, en sigilo o escondido
    AGUANTE_CAMINAR: 25,       // segundos para recuperarlo todo caminando
    AGUANTE_MINIMO: 0.4,       // deja de estar agotado al recuperar esta fracción
    RUIDO_SIGILO: 1.5,         // hasta qué distancia se oye cada cosa (casillas, en línea recta; las paredes no tapan)
    RUIDO_CAMINAR: 6,
    RUIDO_CORRER: 13,
    RUIDO_TOMAR: 5,            // tomar una llave tintinea
    RUIDO_ESCONDITE: 4,        // meterse a un escondite o salir de él cruje
    RUIDO_LLAVE_CAE: 10,       // la llave de un atrapado cae al piso
    VISTA: 10,                 // hasta dónde ve un explorador (en línea de vista, hacia todos lados)
    VISTA_ESCONDIDO: 4,        // desde un escondite se ve por la rendija
    ALCANCE: 0.9,              // distancia para tomar una llave, meterse a un escondite o usar el portón
    ESPERA_ESCONDITE: 1.0,     // segundos sin poder esconderse de nuevo tras salir de un escondite
    // Los dos espantos
    ESPANTO_LLEGA: 0.5,        // un espanto «llegó» a donde iba cuando está a menos de esto
    CAPTURA: 0.7,              // distancia a la que un espanto atrapa a un explorador libre
    PAUSA_CAPTURA: 8,          // segundos que el espanto se queda quieto tras atrapar a alguien
    // La Llorona (oye)
    LLORONA_VAGA: 0.65,        // velocidad vagando (llorando)
    LLORONA_CAZA: 1.7,         // velocidad cuando va hacia un ruido o hacia alguien que sintió (más que caminar, menos que correr)
    LLORONA_SIENTE: 1.8,       // «casi no ve»: a esta distancia, con línea de vista, sí te siente aunque no hagas ruido
    LLORONA_NO_SUELTA: 1.0,    // al que ya sintió lo sigue sintiendo hasta esta distancia de más
    LLORONA_PIERDE: 0.5,       // si se le va el que sentía, sigue hasta el último punto como si fuera un ruido de esta fuerza
    LLORONA_UMBRAL: 0,         // oye un ruido si su fuerza pasa de esto (fuerza = 1 − distancia / alcance): con 0, cada ruido se oye justo hasta su alcance
    LLORONA_OLVIDA: 0.2,       // cuánto se le apaga por segundo el recuerdo del último ruido…
    LLORONA_TERCA: 0.02,       // …y un ruido nuevo la desvía si no es más débil que ese recuerdo por más de esto
    LLORONA_RADIO_REVISA: 3,   // al llegar al último ruido revisa los escondites que estén a esta distancia del ruido…
    LLORONA_MAX_REVISA: 1,     // …como máximo estos (los más cercanos)
    LLORONA_REVISAR: 1.0,      // segundos que tarda en abrir un escondite (quien esté adentro puede salir antes)
    LLORONA_RONDA_LEJOS: 6,    // cuando vaga escoge un punto de la casa que esté al menos a estos pasos
    LLANTO_ALCANCE: 30,        // el llanto AL REVÉS: volumen = distancia / 30 (máximo 1). Fuerte = lejos. Apenas = encima.
    // Juan Machete (ve)
    JUAN_PATRULLA: 0.8,        // velocidad en la ronda
    JUAN_PERSIGUE: 1.5,        // velocidad persiguiendo (más que caminar, menos que correr)
    JUAN_VISTA: 8,             // alcance de su vista (en línea de vista)
    JUAN_CONO: 45,             // grados a cada lado de hacia donde mira
    JUAN_CERCA: 1.5,           // a esta distancia te nota aunque estés a su espalda
    JUAN_CABEZA: 0.15,         // qué tan rápido gira la cabeza hacia donde va o hacia su presa (fracción por paso de física)
    JUAN_FIEL: 0.6,            // no cambia de presa por poca diferencia: la distancia a la que ya persigue le cuenta por 0,6
    JUAN_BUSCA: 2.5,           // segundos que se queda girando (una vuelta entera) donde te perdió
    JUAN_BARRE: 2.5,           // en la ronda, al llegar a un cuarto o al patio da una vuelta entera mirando: dura esto
    JUAN_RONDA_LEJOS: 8,       // el siguiente punto de su ronda está al menos a estos pasos
    JUAN_MEMORIA: 0.6,         // si te vio hace menos de esto cuando te escondiste, te vio entrar: el escondite no sirve
    JUAN_SACA: 1.0,            // distancia a la que saca de su escondite al que vio entrar
    // Madrugada (últimos MADRUGADA segundos): esconderse o quedarse quieto toda la noche no es negocio
    MADRUGADA_VEL: 1.2,        // los dos espantos se mueven un 20 % más rápido
    MADRUGADA_VISTA: 2,        // Juan ve 2 casillas más lejos
    //                            La Llorona, cuando no oye nada, va de escondite en escondite revisándolos;
    //                            Juan deja el norte y ronda solo el sur de la casa (el corredor sur y sus cuartos: el portón)
    // Puntos de cada noche
    PUNTOS_ESCAPE: 100,        // salir por el portón con una llave
    PUNTOS_PRISA: 50,          // más hasta 50 por salir pronto: 50 × (tiempo que quedaba / DURACION), redondeado
    PUNTOS_AMANECER: 15,       // seguir libre (aunque sea escondido) cuando amanece
    PUNTOS_ATRAPADO: 0,
  };

  const MODOS = ["quieto", "sigilo", "caminar", "correr"];
  const ESTADOS = ["libre", "escondido", "atrapado", "escapo"];
  const ACCIONES = ["tomar", "esconderse", "dejar_escondite", "escapar"];
  const SIN_ACCION = ["", "ninguna"];              // también valen como «ninguna acción» (además de null o no poner el campo)
  const E_LLORONA = ["vaga", "caza", "persigue", "busca", "revisa", "pausa"];
  const E_JUAN = ["patrulla", "persigue", "busca", "pausa", "barre"];
  const LIBRE = 0, ESCONDIDO = 1, ATRAPADO = 2, ESCAPO = 3;

  function azar(semilla) {               // mulberry32: el mismo azar en cualquier equipo y navegador
    let a = semilla >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function barajar(lista, rnd) {
    const a = lista.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  const num = (v, d) => (typeof v === "number" && isFinite(v) ? v : d);
  const limitar = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay; return Math.sqrt(dx * dx + dy * dy); };
  const r2 = (v) => Math.round(v * 100) / 100;
  const r3 = (v) => Math.round(v * 1000) / 1000;
  // El texto de un error lanzado por un código ajeno: puede ser cualquier cosa, incluso algo que estalla al leerlo.
  function textoDe(err) {
    try { const t = String((err && err.message) || err); return typeof t === "string" ? t.slice(0, 200) : "error raro"; }
    catch (x) { return "error que no se deja leer"; }
  }

  // ---------------------------------------------------------------------------------------------------------------
  // LA SAL. Todo el azar de una noche (llaves, espantos y el Math.random de cada código) sale de SHA-256 de
  // «sal | número de noche | para qué». Sin conocer la sal, un código no puede deducir del primer Math.random dónde
  // están las llaves ni por dónde andarán los espantos, aunque conozca este motor entero y el número de la noche.
  // En los simulacros la sal es pública (SAL_ENSAYO). En el torneo es un texto secreto: ANTES de los chats se publica
  // solo su huella (sha256) y DESPUÉS del torneo la sal, para que cualquiera compruebe y repita las noches.
  const SAL_ENSAYO = "simulacro";
  const K256 = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
    0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152,
    0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb,
    0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c,
    0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  function sha256Palabras(texto) {       // SHA-256 del texto (en UTF-8): ocho enteros de 32 bits. Solo sumas, giros y xor: igual en todas partes.
    const b = [];
    texto = String(texto);
    for (let i = 0; i < texto.length; i++) {
      let c = texto.charCodeAt(i);
      if (c >= 0xd800 && c < 0xdc00 && i + 1 < texto.length) { const d = texto.charCodeAt(i + 1); if (d >= 0xdc00 && d < 0xe000) { c = 0x10000 + ((c & 0x3ff) << 10) + (d & 0x3ff); i++; } }
      if (c < 0x80) b.push(c);
      else if (c < 0x800) b.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c < 0x10000) b.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      else b.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    const bits = b.length * 8;
    b.push(0x80);
    while (b.length % 64 !== 56) b.push(0);
    b.push(0, 0, 0, Math.floor(bits / 4294967296) & 255, (bits >>> 24) & 255, (bits >>> 16) & 255, (bits >>> 8) & 255, bits & 255);
    const h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19], w = new Array(64);
    const gira = (x, n) => (x >>> n) | (x << (32 - n));
    for (let p = 0; p < b.length; p += 64) {
      for (let i = 0; i < 16; i++) w[i] = (b[p + 4 * i] << 24) | (b[p + 4 * i + 1] << 16) | (b[p + 4 * i + 2] << 8) | b[p + 4 * i + 3];
      for (let i = 16; i < 64; i++) {
        const s0 = gira(w[i - 15], 7) ^ gira(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = gira(w[i - 2], 17) ^ gira(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      let a = h[0], bb = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
      for (let i = 0; i < 64; i++) {
        const t1 = (hh + (gira(e, 6) ^ gira(e, 11) ^ gira(e, 25)) + ((e & f) ^ (~e & g)) + K256[i] + w[i]) | 0;
        const t2 = ((gira(a, 2) ^ gira(a, 13) ^ gira(a, 22)) + ((a & bb) ^ (a & c) ^ (bb & c))) | 0;
        hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
      }
      h[0] = (h[0] + a) | 0; h[1] = (h[1] + bb) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0;
      h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0; h[6] = (h[6] + g) | 0; h[7] = (h[7] + hh) | 0;
    }
    return h.map((x) => x >>> 0);
  }
  const sha256 = (texto) => sha256Palabras(texto).map((x) => ("00000000" + x.toString(16)).slice(-8)).join("");
  const semillaDe = (sal, noche, canal) => sha256Palabras(sal + "|" + noche + "|" + canal)[0];

  // ---------------------------------------------------------------------------------------------------------------
  // Matemáticas para los códigos de las IA: todo lo que en un navegador podría dar otro último dígito se rehace con
  // sumas, restas, multiplicaciones, divisiones y raíces (que son exactas en cualquier máquina).
  const F64 = new Float64Array(1), U32 = new Uint32Array(F64.buffer);
  const LN2_HI = 6.93147180369123816490e-01, LN2_LO = 1.90821492927058770002e-10,
    LG1 = 6.666666666666735130e-01, LG2 = 3.999999999940941908e-01, LG3 = 2.857142874366239149e-01,
    LG4 = 2.222219843214978396e-01, LG5 = 1.818357216161805012e-01, LG6 = 1.531383769920937332e-01,
    LG7 = 1.479819860511658591e-01;
  function ln(x) {                        // logaritmo natural (algoritmo de fdlibm, dominio público)
    x = +x;
    if (x !== x || x < 0) return NaN;
    if (x === 0) return -Infinity;
    if (x === Infinity) return Infinity;
    let k = 0;
    F64[0] = x; let hx = U32[1];
    if (hx < 0x00100000) { k -= 54; x *= 18014398509481984; F64[0] = x; hx = U32[1]; }
    if (hx === 0x3ff00000 && U32[0] === 0) return 0;
    hx += 0x3ff00000 - 0x3fe6a09e;
    k += (hx >>> 20) - 0x3ff;
    U32[1] = (hx & 0x000fffff) + 0x3fe6a09e;
    x = F64[0];
    const f = x - 1.0, hfsq = 0.5 * f * f, s = f / (2.0 + f), z = s * s, w = z * z;
    const t1 = w * (LG2 + w * (LG4 + w * LG6)), t2 = z * (LG1 + w * (LG3 + w * (LG5 + w * LG7)));
    return s * (hfsq + (t2 + t1)) + k * LN2_LO - hfsq + f + k * LN2_HI;
  }
  function potencia(x, y) {
    x = +x; y = +y;
    if (y === 0) return 1;
    if (x !== x || y !== y) return NaN;
    if (y === 0.5) return Math.sqrt(x);
    if (Math.floor(y) === y && Math.abs(y) <= 1024) {            // exponente entero: multiplicaciones
      let n = Math.abs(y), b = x, r = 1;
      while (n > 0) { if (n % 2 === 1) r *= b; b *= b; n = Math.floor(n / 2); }
      return y < 0 ? 1 / r : r;
    }
    if (x < 0) return NaN;
    if (x === 0) return y > 0 ? 0 : Infinity;
    return T.exp(y * ln(x));
  }
  // Logaritmo en base 2 o 10: exacto cuando el número es una potencia entera de la base (log10(1000) = 3, no 2,9999…).
  function logBase(x, base, lnBase) {
    const r = ln(x) / lnBase, n = Math.round(r);
    return r !== n && Math.abs(r - n) < 1e-9 && potencia(base, n) === +x ? n : r;
  }
  function raizCubica(x) {
    x = +x;
    if (x !== x || x === 0 || x === Infinity || x === -Infinity) return x;
    const a = Math.abs(x), r = potencia(a, 1 / 3), n = Math.round(r), v = n * n * n === a ? n : r;
    return x < 0 ? -v : v;
  }
  function hipotenusa() {
    let s = 0, m = 0;
    for (let i = 0; i < arguments.length; i++) { const v = Math.abs(+arguments[i]); if (v !== v) return NaN; if (v > m) m = v; s += v * v; }
    if (m === Infinity) return Infinity;
    if (m === 0 || (s !== Infinity && s > 1e-290)) return Math.sqrt(s);
    s = 0;                                                         // números enormes o diminutos: se escala por el mayor
    for (let i = 0; i < arguments.length; i++) { const v = Math.abs(+arguments[i]) / m; s += v * v; }
    return m * Math.sqrt(s);
  }
  const chico = (x) => x > -1e-5 && x < 1e-5;                       // cerca de cero se usa la serie (la resta directa pierde decimales)
  function matesSeguras(rnd) {
    const m = {};
    for (const k of Object.getOwnPropertyNames(Math)) m[k] = Math[k];
    m.random = rnd;
    m.sin = T.sin; m.cos = T.cos; m.atan = T.atan; m.atan2 = T.atan2; m.exp = T.exp;
    m.tan = (x) => T.sin(x) / T.cos(x);
    m.asin = (x) => T.atan2(+x, Math.sqrt(1 - x * x));
    m.acos = (x) => T.atan2(Math.sqrt(1 - x * x), +x);
    m.hypot = hipotenusa;
    m.log = ln; m.log2 = (x) => logBase(x, 2, Math.LN2); m.log10 = (x) => logBase(x, 10, Math.LN10);
    m.log1p = (x) => { x = +x; return chico(x) ? x - x * x / 2 + x * x * x / 3 : ln(1 + x); };
    m.expm1 = (x) => { x = +x; return chico(x) ? x + x * x / 2 + x * x * x / 6 : T.exp(x) - 1; };
    m.pow = potencia;
    m.cbrt = raizCubica;
    m.sinh = (x) => { x = +x; return chico(x) ? x + x * x * x / 6 : (T.exp(x) - T.exp(-x)) / 2; };
    m.cosh = (x) => (T.exp(x) + T.exp(-x)) / 2;
    m.tanh = (x) => { x = +x; if (x > 20) return 1; if (x < -20) return -1; if (chico(x)) return x - x * x * x / 3; const a = T.exp(x), b = T.exp(-x); return (a - b) / (a + b); };
    m.asinh = (x) => { x = +x; return chico(x) ? x - x * x * x / 6 : (x < 0 ? -ln(-x + Math.sqrt(x * x + 1)) : ln(x + Math.sqrt(x * x + 1))); };
    m.acosh = (x) => ln(x + Math.sqrt(x * x - 1));
    m.atanh = (x) => { x = +x; return chico(x) ? x + x * x * x / 3 : 0.5 * ln((1 + x) / (1 - x)); };
    return Object.freeze(m);
  }

  // ---------------------------------------------------------------------------------------------------------------
  // AISLAMIENTO. Convierte el texto que entregó la IA en una función que no ve el motor, ni a los demás, ni la
  // máquina. Dentro del código solo existen el lenguaje (PERMITIDOS), un Math con azar de la semilla, una fecha fija y
  // un console mudo; TODOS los demás nombres globales de la máquina (los de Node y los del navegador) quedan tapados.
  // (Es un aislamiento contra descuidos y trampas conocidas, no una caja fuerte: además cada código se lee y se ensaya
  // antes del torneo; ver revisar() y ensayo.js.)
  const PERMITIDOS = ["Object", "Array", "Number", "String", "Boolean", "Symbol", "BigInt", "JSON", "Map", "Set", "WeakMap", "WeakSet", "RegExp",
    "Error", "TypeError", "RangeError", "SyntaxError", "ReferenceError", "EvalError", "URIError", "AggregateError",
    "parseInt", "parseFloat", "isNaN", "isFinite", "Infinity", "NaN", "undefined", "ArrayBuffer", "DataView",
    "Int8Array", "Uint8Array", "Uint8ClampedArray", "Int16Array", "Uint16Array", "Int32Array", "Uint32Array", "Float32Array", "Float64Array", "BigInt64Array", "BigUint64Array"];
  const PROPIOS = ["Math", "Date", "performance", "console", "module", "exports"];      // los pone el motor (versiones inofensivas)
  // Los nombres que un navegador (Chrome 158) cuelga de `window` y Node no tiene. Se tapan también en Node (revisión r3):
  // sin esto, un código con una variable SIN declarar llamada `stop`, `find`, `closed`, `event`… fallaba en cada turno en
  // Node («is not defined») y funcionaba en el navegador, y la repetición filmada no sería la noche oficial.
  const NOMBRES_DE_NAVEGADOR =
    "AbsoluteOrientationSensor AbstractRange Accelerometer AnalyserNode Animation AnimationEffect AnimationEvent AnimationPlaybackEvent AnimationTimeline " +
    "AnimationTrigger Attr Audio AudioBuffer AudioBufferSourceNode AudioContext AudioData AudioDecoder AudioDestinationNode AudioEncoder AudioListener " +
    "AudioNode AudioParam AudioParamMap AudioPlaybackStats AudioProcessingEvent AudioScheduledSourceNode AudioSinkInfo AudioWorklet AudioWorkletNode " +
    "AuthenticatorAssertionResponse AuthenticatorAttestationResponse AuthenticatorResponse BackgroundFetchManager BackgroundFetchRecord " +
    "BackgroundFetchRegistration BarProp BaseAudioContext BatteryManager BeforeInstallPromptEvent BeforeUnloadEvent BiquadFilterNode BlobEvent Bluetooth " +
    "BluetoothCharacteristicProperties BluetoothDevice BluetoothRemoteGATTCharacteristic BluetoothRemoteGATTDescriptor BluetoothRemoteGATTServer " +
    "BluetoothRemoteGATTService BluetoothUUID BrowserCaptureMediaStreamTrack CDATASection CSPViolationReportBody CSS CSSAnimation CSSConditionRule " +
    "CSSContainerRule CSSCounterStyleRule CSSFontFaceRule CSSFontFeatureValuesRule CSSFontPaletteValuesRule CSSFunctionDeclarations CSSFunctionDescriptors " +
    "CSSFunctionRule CSSGroupingRule CSSImageValue CSSImportRule CSSKeyframeRule CSSKeyframesRule CSSKeywordValue CSSLayerBlockRule CSSLayerStatementRule " +
    "CSSMarginRule CSSMathClamp CSSMathInvert CSSMathMax CSSMathMin CSSMathNegate CSSMathProduct CSSMathSum CSSMathValue CSSMatrixComponent CSSMediaRule " +
    "CSSNamespaceRule CSSNestedDeclarations CSSNumericArray CSSNumericValue CSSPageRule CSSPerspective CSSPositionTryDescriptors CSSPositionTryRule " +
    "CSSPositionValue CSSPropertyRule CSSPseudoElement CSSRotate CSSRule CSSRuleList CSSScale CSSScopeRule CSSSkew CSSSkewX CSSSkewY CSSStartingStyleRule " +
    "CSSStyleDeclaration CSSStyleRule CSSStyleSheet CSSStyleValue CSSSupportsRule CSSTransformComponent CSSTransformValue CSSTransition CSSTranslate " +
    "CSSUnitValue CSSUnparsedValue CSSVariableReferenceValue CSSViewTransitionRule Cache CacheStorage CanvasCaptureMediaStreamTrack CanvasGradient " +
    "CanvasPaintEvent CanvasPattern CanvasRenderingContext2D CaptureController CaretPosition ChannelMergerNode ChannelSplitterNode ChapterInformation " +
    "CharacterBoundsUpdateEvent CharacterData Clipboard ClipboardChangeEvent ClipboardEvent ClipboardItem CloseWatcher CommandEvent Comment " +
    "CompositionEvent ConstantSourceNode ContentVisibilityAutoStateChangeEvent ConvolverNode CookieChangeEvent CookieStore CookieStoreManager " +
    "CrashReportContext CreateMonitor Credential CredentialsContainer CropTarget CustomElementRegistry CustomStateSet DOMError DOMImplementation DOMMatrix " +
    "DOMMatrixReadOnly DOMParser DOMPoint DOMPointReadOnly DOMQuad DOMRect DOMRectList DOMRectReadOnly DOMStringList DOMStringMap DOMTokenList DataTransfer " +
    "DataTransferItem DataTransferItemList DelayNode DelegatedInkTrailPresenter DeviceMotionEvent DeviceMotionEventAcceleration " +
    "DeviceMotionEventRotationRate DeviceOrientationEvent DevicePosture DigitalCredential Document DocumentFragment DocumentPictureInPicture " +
    "DocumentPictureInPictureEvent DocumentTimeline DocumentType DragEvent DynamicsCompressorNode EditContext Element ElementGeometryUpdateEvent " +
    "ElementImage ElementInternals EncodedAudioChunk EncodedVideoChunk ErrorEvent EventCounts External EyeDropper FeaturePolicy FederatedCredential Fence " +
    "FencedFrameConfig FetchLaterResult FileList FileReader FileSystemDirectoryHandle FileSystemFileHandle FileSystemHandle FileSystemObserver " +
    "FileSystemWritableFileStream FocusEvent FontData FontFace FontFaceSet FontFaceSetLoadEvent FormDataEvent FragmentDirective GPU GPUAdapter " +
    "GPUAdapterInfo GPUBindGroup GPUBindGroupLayout GPUBuffer GPUBufferUsage GPUCanvasContext GPUColorWrite GPUCommandBuffer GPUCommandEncoder " +
    "GPUCompilationInfo GPUCompilationMessage GPUComputePassEncoder GPUComputePipeline GPUDevice GPUDeviceLostInfo GPUError GPUExternalTexture " +
    "GPUInternalError GPUMapMode GPUOutOfMemoryError GPUPipelineError GPUPipelineLayout GPUQuerySet GPUQueue GPURenderBundle GPURenderBundleEncoder " +
    "GPURenderPassEncoder GPURenderPipeline GPUSampler GPUShaderModule GPUShaderStage GPUSupportedFeatures GPUSupportedLimits GPUTexture GPUTextureUsage " +
    "GPUTextureView GPUUncapturedErrorEvent GPUValidationError GainNode Gamepad GamepadButton GamepadEvent GamepadHapticActuator Geolocation " +
    "GeolocationCoordinates GeolocationPosition GeolocationPositionError GravitySensor Gyroscope HID HIDConnectionEvent HIDDevice HIDInputReportEvent " +
    "HTMLAllCollection HTMLAnchorElement HTMLAreaElement HTMLAudioElement HTMLBRElement HTMLBaseElement HTMLBodyElement HTMLButtonElement HTMLCameraElement " +
    "HTMLCanvasElement HTMLCollection HTMLDListElement HTMLDataElement HTMLDataListElement HTMLDetailsElement HTMLDialogElement HTMLDirectoryElement " +
    "HTMLDivElement HTMLDocument HTMLElement HTMLEmbedElement HTMLFencedFrameElement HTMLFieldSetElement HTMLFontElement HTMLFormControlsCollection " +
    "HTMLFormElement HTMLFrameElement HTMLFrameSetElement HTMLGeolocationElement HTMLHRElement HTMLHeadElement HTMLHeadingElement HTMLHtmlElement " +
    "HTMLIFrameElement HTMLImageElement HTMLInputElement HTMLInstallElement HTMLLIElement HTMLLabelElement HTMLLegendElement HTMLLinkElement HTMLMapElement " +
    "HTMLMarqueeElement HTMLMediaElement HTMLMenuElement HTMLMetaElement HTMLMeterElement HTMLMicrophoneElement HTMLModElement HTMLOListElement " +
    "HTMLObjectElement HTMLOptGroupElement HTMLOptionElement HTMLOptionsCollection HTMLOutputElement HTMLParagraphElement HTMLParamElement " +
    "HTMLPictureElement HTMLPreElement HTMLProgressElement HTMLQuoteElement HTMLScriptElement HTMLSelectElement HTMLSelectedContentElement HTMLSlotElement " +
    "HTMLSourceElement HTMLSpanElement HTMLStyleElement HTMLTableCaptionElement HTMLTableCellElement HTMLTableColElement HTMLTableElement " +
    "HTMLTableRowElement HTMLTableSectionElement HTMLTemplateElement HTMLTextAreaElement HTMLTimeElement HTMLTitleElement HTMLTrackElement HTMLUListElement " +
    "HTMLUnknownElement HTMLUserMediaElement HTMLVideoElement HashChangeEvent Highlight HighlightRegistry History IDBCursor IDBCursorWithValue IDBDatabase " +
    "IDBFactory IDBIndex IDBKeyRange IDBObjectStore IDBOpenDBRequest IDBRecord IDBRequest IDBTransaction IDBVersionChangeEvent IIRFilterNode " +
    "IdentityCredential IdentityCredentialError IdentityProvider IdleDeadline IdleDetector ImageBitmap ImageBitmapRenderingContext ImageCapture ImageData " +
    "ImageDecoder ImageTrack ImageTrackList Ink InputDeviceCapabilities InputDeviceInfo InputEvent InstallResultEvent IntegrityViolationReportBody " +
    "InteractionContentfulPaint InterestEvent IntersectionObserver IntersectionObserverEntry Keyboard KeyboardEvent KeyboardLayoutMap KeyframeEffect " +
    "LanguageDetector LanguageModel LargestContentfulPaint LaunchParams LaunchQueue LayoutShift LayoutShiftAttribution LinearAccelerationSensor Location " +
    "Lock LockManager MIDIAccess MIDIConnectionEvent MIDIInput MIDIInputMap MIDIMessageEvent MIDIOutput MIDIOutputMap MIDIPort MathMLElement " +
    "MediaCapabilities MediaDeviceInfo MediaDevices MediaElementAudioSourceNode MediaEncryptedEvent MediaError MediaKeyMessageEvent MediaKeySession " +
    "MediaKeyStatusMap MediaKeySystemAccess MediaKeys MediaList MediaMetadata MediaQueryList MediaQueryListEvent MediaRecorder MediaSession MediaSource " +
    "MediaSourceHandle MediaStream MediaStreamAudioDestinationNode MediaStreamAudioSourceNode MediaStreamEvent MediaStreamTrack MediaStreamTrackAudioStats " +
    "MediaStreamTrackEvent MediaStreamTrackGenerator MediaStreamTrackProcessor MediaStreamTrackVideoStats MimeType MimeTypeArray MouseEvent " +
    "MutationObserver MutationRecord NamedNodeMap NavigateEvent Navigation NavigationActivation NavigationCurrentEntryChangeEvent NavigationDestination " +
    "NavigationHistoryEntry NavigationPrecommitController NavigationPreloadManager NavigationTransition NavigatorLogin NavigatorManagedData NavigatorUAData " +
    "NetworkInformation Node NodeFilter NodeIterator NodeList NodeRange NotRestoredReasonDetails NotRestoredReasons Notification OTPCredential Observable " +
    "OfflineAudioCompletionEvent OfflineAudioContext OffscreenCanvas OffscreenCanvasRenderingContext2D OpaqueRange Option OrientationSensor Origin " +
    "OscillatorNode OverconstrainedError PERSISTENT PageRevealEvent PageSwapEvent PageTransitionEvent PannerNode PasswordCredential Path2D PaymentAddress " +
    "PaymentManager PaymentMethodChangeEvent PaymentRequest PaymentRequestUpdateEvent PaymentResponse PerformanceElementTiming PerformanceEventTiming " +
    "PerformanceLongAnimationFrameTiming PerformanceLongTaskTiming PerformanceNavigation PerformanceNavigationTiming PerformancePaintTiming " +
    "PerformanceScriptTiming PerformanceServerTiming PerformanceSoftNavigation PerformanceTiming PerformanceTimingConfidence PeriodicSyncManager " +
    "PeriodicWave PermissionStatus Permissions PermissionsPolicy PictureInPictureEvent PictureInPictureWindow Plugin PluginArray PointerEvent PopStateEvent " +
    "Presentation PresentationAvailability PresentationConnection PresentationConnectionAvailableEvent PresentationConnectionCloseEvent " +
    "PresentationConnectionList PresentationReceiver PresentationRequest PressureObserver PressureRecord ProcessingInstruction Profiler ProgressEvent " +
    "PromiseRejectionEvent ProtectedAudience PublicKeyCredential PushManager PushSubscription PushSubscriptionOptions QuotaExceededError RTCCertificate " +
    "RTCDTMFSender RTCDTMFToneChangeEvent RTCDataChannel RTCDataChannelEvent RTCDtlsTransport RTCEncodedAudioFrame RTCEncodedVideoFrame RTCError " +
    "RTCErrorEvent RTCIceCandidate RTCIceTransport RTCPeerConnection RTCPeerConnectionIceErrorEvent RTCPeerConnectionIceEvent RTCRtpReceiver " +
    "RTCRtpScriptTransform RTCRtpSender RTCRtpTransceiver RTCSctpTransport RTCSessionDescription RTCStatsReport RTCTrackEvent RadioNodeList Range " +
    "RelativeOrientationSensor RemotePlayback ReportBody ReportingObserver ResizeObserver ResizeObserverEntry ResizeObserverSize RestrictionTarget " +
    "SVGAElement SVGAngle SVGAnimateElement SVGAnimateMotionElement SVGAnimateTransformElement SVGAnimatedAngle SVGAnimatedBoolean SVGAnimatedEnumeration " +
    "SVGAnimatedInteger SVGAnimatedLength SVGAnimatedLengthList SVGAnimatedNumber SVGAnimatedNumberList SVGAnimatedPreserveAspectRatio SVGAnimatedRect " +
    "SVGAnimatedString SVGAnimatedTransformList SVGAnimationElement SVGCircleElement SVGClipPathElement SVGComponentTransferFunctionElement SVGDefsElement " +
    "SVGDescElement SVGElement SVGEllipseElement SVGFEBlendElement SVGFEColorMatrixElement SVGFEComponentTransferElement SVGFECompositeElement " +
    "SVGFEConvolveMatrixElement SVGFEDiffuseLightingElement SVGFEDisplacementMapElement SVGFEDistantLightElement SVGFEDropShadowElement SVGFEFloodElement " +
    "SVGFEFuncAElement SVGFEFuncBElement SVGFEFuncGElement SVGFEFuncRElement SVGFEGaussianBlurElement SVGFEImageElement SVGFEMergeElement " +
    "SVGFEMergeNodeElement SVGFEMorphologyElement SVGFEOffsetElement SVGFEPointLightElement SVGFESpecularLightingElement SVGFESpotLightElement " +
    "SVGFETileElement SVGFETurbulenceElement SVGFilterElement SVGForeignObjectElement SVGGElement SVGGeometryElement SVGGradientElement SVGGraphicsElement " +
    "SVGImageElement SVGLength SVGLengthList SVGLineElement SVGLinearGradientElement SVGMPathElement SVGMarkerElement SVGMaskElement SVGMatrix " +
    "SVGMetadataElement SVGNumber SVGNumberList SVGPathElement SVGPatternElement SVGPoint SVGPointList SVGPolygonElement SVGPolylineElement " +
    "SVGPreserveAspectRatio SVGRadialGradientElement SVGRect SVGRectElement SVGSVGElement SVGScriptElement SVGSetElement SVGStopElement SVGStringList " +
    "SVGStyleElement SVGSwitchElement SVGSymbolElement SVGTSpanElement SVGTextContentElement SVGTextElement SVGTextPathElement SVGTextPositioningElement " +
    "SVGTitleElement SVGTransform SVGTransformList SVGUnitTypes SVGUseElement SVGViewElement Sanitizer Scheduler Scheduling Screen ScreenDetailed " +
    "ScreenDetails ScreenOrientation ScriptProcessorNode ScrollTimeline SecurityPolicyViolationEvent Selection Sensor SensorErrorEvent Serial SerialPort " +
    "ServiceWorker ServiceWorkerContainer ServiceWorkerRegistration ShadowRoot SharedWorker SnapEvent SourceBuffer SourceBufferList SpeechGrammar " +
    "SpeechGrammarList SpeechRecognition SpeechRecognitionErrorEvent SpeechRecognitionEvent SpeechRecognitionPhrase SpeechSynthesis " +
    "SpeechSynthesisErrorEvent SpeechSynthesisEvent SpeechSynthesisUtterance SpeechSynthesisVoice StaticRange StereoPannerNode Storage StorageBucket " +
    "StorageBucketManager StorageEvent StorageManager StylePropertyMap StylePropertyMapReadOnly StyleSheet StyleSheetList SubmitEvent Subscriber Summarizer " +
    "SyncManager TEMPORARY TaskAttributionTiming TaskController TaskPriorityChangeEvent TaskSignal Temporal Text TextEvent TextFormat TextFormatUpdateEvent " +
    "TextMetrics TextTrack TextTrackCue TextTrackCueList TextTrackList TextUpdateEvent TimeRanges TimelineTrigger TimelineTriggerRange " +
    "TimelineTriggerRangeList ToggleEvent Touch TouchEvent TouchList TrackEvent TransitionEvent Translator TreeWalker TrustedHTML TrustedHTMLParserOptions " +
    "TrustedScript TrustedScriptURL TrustedTypePolicy TrustedTypePolicyFactory UIEvent USB USBAlternateInterface USBConfiguration USBConnectionEvent " +
    "USBDevice USBEndpoint USBInTransferResult USBInterface USBIsochronousInTransferPacket USBIsochronousInTransferResult USBIsochronousOutTransferPacket " +
    "USBIsochronousOutTransferResult USBOutTransferResult UserActivation VTTCue ValidityState VideoColorSpace VideoDecoder VideoEncoder VideoFrame " +
    "VideoPlaybackQuality ViewTimeline ViewTransition ViewTransitionTypeSet Viewport VirtualKeyboard VirtualKeyboardGeometryChangeEvent " +
    "VisibilityStateEntry VisualViewport WGSLLanguageFeatures WakeLock WakeLockSentinel WaveShaperNode WebGL2RenderingContext WebGLActiveInfo WebGLBuffer " +
    "WebGLContextEvent WebGLFramebuffer WebGLObject WebGLProgram WebGLQuery WebGLRenderbuffer WebGLRenderingContext WebGLSampler WebGLShader " +
    "WebGLShaderPrecisionFormat WebGLSync WebGLTexture WebGLTransformFeedback WebGLUniformLocation WebGLVertexArrayObject WebKitCSSMatrix " +
    "WebKitMutationObserver WebSocketError WebSocketStream WebTransport WebTransportBidirectionalStream WebTransportDatagramDuplexStream WebTransportError " +
    "WheelEvent Window WindowControlsOverlay WindowControlsOverlayGeometryChangeEvent Worklet XMLDocument XMLHttpRequestEventTarget XMLHttpRequestUpload " +
    "XMLSerializer XPathEvaluator XPathExpression XPathResult XRAnchor XRAnchorSet XRBoundedReferenceSpace XRCPUDepthInformation XRCamera " +
    "XRCompositionLayer XRCubeLayer XRCylinderLayer XRDOMOverlayState XRDepthInformation XREquirectLayer XRFrame XRHand XRHitTestResult XRHitTestSource " +
    "XRInputSource XRInputSourceArray XRInputSourceEvent XRInputSourcesChangeEvent XRJointPose XRJointSpace XRLayer XRLayerEvent XRLightEstimate " +
    "XRLightProbe XRPlane XRPlaneSet XRPose XRProjectionLayer XRQuadLayer XRRay XRReferenceSpace XRReferenceSpaceEvent XRRenderState XRRigidTransform " +
    "XRSession XRSessionEvent XRSpace XRSubImage XRSystem XRTransientInputHitTestResult XRTransientInputHitTestSource XRView XRViewerPose XRViewport " +
    "XRVisibilityMaskChangeEvent XRWebGLBinding XRWebGLDepthInformation XRWebGLLayer XRWebGLSubImage blur cancelAnimationFrame cancelIdleCallback " +
    "captureEvents chrome clientInformation closed crashReport createImageBitmap credentialless crossOriginIsolated customElements devicePixelRatio " +
    "documentPictureInPicture event external fence fetchLater find focus frameElement getComputedStyle getScreenDetails getSelection innerHeight innerWidth " +
    "isSecureContext launchQueue locationbar matchMedia menubar moveBy moveTo navigation offscreenBuffering onabort onafterprint onanimationcancel " +
    "onanimationend onanimationiteration onanimationstart onappinstalled onauxclick onbeforeinput onbeforeinstallprompt onbeforematch onbeforeprint " +
    "onbeforetoggle onbeforeunload onbeforexrselect onblur oncancel oncanplay oncanplaythrough onchange onclick onclose oncommand " +
    "oncontentvisibilityautostatechange oncontextlost oncontextmenu oncontextrestored oncuechange ondblclick ondevicemotion ondeviceorientation " +
    "ondeviceorientationabsolute ondrag ondragend ondragenter ondragleave ondragover ondragstart ondrop ondurationchange onemptied onended onerror onfocus " +
    "onformdata ongamepadconnected ongamepaddisconnected ongotpointercapture onhashchange oninput oninstallresult oninvalid onkeydown onkeypress onkeyup " +
    "onlanguagechange onload onloadeddata onloadedmetadata onloadstart onlostpointercapture onmessage onmessageerror onmousedown onmouseenter onmouseleave " +
    "onmousemove onmouseout onmouseover onmouseup onmousewheel onoffline ononline onpagehide onpagereveal onpageshow onpageswap onpause onplay onplaying " +
    "onpointercancel onpointerdown onpointerenter onpointerleave onpointermove onpointerout onpointerover onpointerrawupdate onpointerup onpopstate " +
    "onprogress onratechange onrejectionhandled onreset onresize onscroll onscrollend onscrollsnapchange onscrollsnapchanging onsearch " +
    "onsecuritypolicyviolation onseeked onseeking onselect onselectionchange onselectstart onslotchange onstalled onstorage onsubmit onsuspend ontimeupdate " +
    "ontoggle ontransitioncancel ontransitionend ontransitionrun ontransitionstart onunhandledrejection onunload onvolumechange onwaiting " +
    "onwebkitanimationend onwebkitanimationiteration onwebkitanimationstart onwebkittransitionend onwheel originAgentCluster outerHeight outerWidth " +
    "pageXOffset pageYOffset personalbar print queryLocalFonts releaseEvents removeEventListener reportError requestIdleCallback requestResize resizeBy " +
    "resizeTo scheduler screenLeft screenTop screenX screenY scroll scrollBy scrollTo scrollX scrollY scrollbars showDirectoryPicker showOpenFilePicker " +
    "showSaveFilePicker speechSynthesis statusbar stop styleMedia toolbar trustedTypes viewport visualViewport webkitCancelAnimationFrame webkitMediaStream " +
    "webkitRTCPeerConnection webkitRequestAnimationFrame webkitRequestFileSystem webkitResolveLocalFileSystemURL webkitSpeechGrammar " +
    "webkitSpeechGrammarList webkitSpeechRecognition webkitSpeechRecognitionError webkitSpeechRecognitionEvent webkitURL when";
  // Nombres que se tapan SIEMPRE, existan o no en esta máquina (así Node y el navegador ven lo mismo: undefined)…
  const OCULTOS_FIJOS = ["window", "document", "globalThis", "self", "global", "require", "process", "fetch", "XMLHttpRequest",
    "WebSocket", "Worker", "importScripts", "localStorage", "sessionStorage", "indexedDB", "navigator", "location",
    "setTimeout", "setInterval", "setImmediate", "clearTimeout", "clearInterval", "clearImmediate", "queueMicrotask", "requestAnimationFrame",
    "Function", "Intl", "Atomics", "SharedArrayBuffer", "WebAssembly", "crypto", "Promise", "Proxy", "Reflect", "WeakRef", "FinalizationRegistry", "Iterator",
    "top", "parent", "frames", "opener", "Image", "alert", "confirm", "prompt", "open", "close", "history", "EventSource", "Buffer", "structuredClone", "URL", "URLSearchParams",
    "TextEncoder", "TextDecoder", "AbortController", "AbortSignal", "MessageChannel", "MessagePort", "BroadcastChannel", "EventTarget", "Event", "Blob", "File", "Response", "Request", "Headers",
    "escape", "unescape", "encodeURI", "encodeURIComponent", "decodeURI", "decodeURIComponent", "constructor", "toString", "valueOf", "hasOwnProperty", "toLocaleString",
    "name", "status", "length", "origin", "screen", "caches", "cookieStore", "postMessage", "addEventListener", "dispatchEvent", "Espantos", "Casa", "Mates", "TONTOS"]
    .concat(NOMBRES_DE_NAVEGADOR.split(" "));
  // …más todo lo que esta máquina tenga colgado de su objeto global en el momento de compilar.
  const nombreValido = {};
  function sirveDeNombre(n) {
    if (nombreValido[n] !== undefined) return nombreValido[n];
    let ok = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(n) && n !== "eval" && n !== "arguments";
    if (ok) { try { new Fabrica(n, '"use strict";'); } catch (x) { ok = false; } }
    return (nombreValido[n] = ok);
  }
  function ocultos() {
    const fuera = {}, lista = [];
    for (const n of PERMITIDOS.concat(PROPIOS)) fuera[n] = true;
    const pon = (n) => { if (typeof n === "string" && !fuera[n] && sirveDeNombre(n)) { fuera[n] = true; lista.push(n); } };
    OCULTOS_FIJOS.forEach(pon);
    for (let o = G; o; o = Object.getPrototypeOf(o)) Object.getOwnPropertyNames(o).forEach(pon);
    return lista;
  }
  // La fecha dentro del juego: siempre el instante cero, se pida como se pida. No es pariente del Date de la máquina
  // (por ahí se alcanzaban el reloj de verdad y la zona horaria).
  function hacerFecha() {
    const cero = () => 0;
    function Fecha() { if (!(this instanceof Fecha)) return "1970-01-01T00:00:00.000Z"; }
    Fecha.now = cero; Fecha.parse = cero; Fecha.UTC = cero;
    const p = Fecha.prototype;
    for (const k of ["getTime", "valueOf", "getTimezoneOffset", "getMonth", "getUTCMonth", "getHours", "getUTCHours", "getMinutes", "getUTCMinutes", "getSeconds", "getUTCSeconds",
      "getMilliseconds", "getUTCMilliseconds"]) p[k] = cero;
    p.getFullYear = p.getUTCFullYear = () => 1970; p.getDate = p.getUTCDate = () => 1; p.getDay = p.getUTCDay = () => 4;
    p.toISOString = p.toJSON = p.toString = () => "1970-01-01T00:00:00.000Z";
    Object.freeze(p);
    return Object.freeze(Fecha);
  }
  // PALABRAS QUE NO SE ACEPTAN: eval, import, async y await (alcanzan la máquina por fuera de los nombres tapados o
  // dejan tareas para después del turno). Revisión r3: se buscan en lo que el código EJECUTA, no en sus comentarios ni en
  // sus textos (antes, un código honesto con el comentario «// sin eval ni async» se quedaba quieto todo el torneo), y
  // «import(» se rechaza además en CUALQUIER parte del texto (antes se podía esconder detrás de un comentario falso,
  // como  var a = "/*"; import("node:fs"); var b = "*/";  y compilaba).
  // soloCodigo deja en blanco comentarios, textos, plantillas y expresiones regulares. Una «/» detrás de «)», «}», «++»
  // o «--» puede ser una división o el comienzo de una expresión regular: `duda` dice cómo leerla, y se prueba de las
  // dos formas (basta que la palabra aparezca en una para rechazar).
  const TRAS_REGEX = { return: 1, typeof: 1, instanceof: 1, in: 1, of: 1, new: 1, delete: 1, void: 1, throw: 1, case: 1, do: 1, else: 1, yield: 1 };
  function soloCodigo(s, duda) {
    const n = s.length, finLinea = (c) => c === "\n" || c === "\r" || c === "\u2028" || c === "\u2029";
    const letra = (c) => (c >= "a" && c <= "z") || (c >= "A" && c <= "Z") || (c >= "0" && c <= "9") || c === "_" || c === "$" || c > "\x7f";
    const llaves = [];                    // por cada ${ abierto dentro de una plantilla, cuántas { lleva dentro
    let out = "", i = 0, ultimo = "", penultimo = "", palabra = "", enPalabra = false, lineaVacia = true;
    const valor = () => { out += " "; penultimo = ultimo; ultimo = '"'; enPalabra = false; lineaVacia = false; };
    function plantilla() {                // desde después de la comilla invertida (o del } que cierra un ${…})
      while (i < n) {
        const c = s[i];
        if (c === "\\") { i += 2; continue; }
        if (c === "`") { i++; valor(); return; }
        if (c === "$" && s[i + 1] === "{") { i += 2; llaves.push(0); out += " "; penultimo = ultimo; ultimo = "("; enPalabra = false; return; }
        i++;
      }
    }
    while (i < n) {
      const c = s[i], d = s[i + 1];
      if (finLinea(c)) { out += "\n"; i++; lineaVacia = true; enPalabra = false; continue; }
      if (c === " " || c === "\t" || c === "\v" || c === "\f" || c === "\xa0" || c === "\ufeff") { out += " "; i++; enPalabra = false; continue; }
      if ((c === "/" && d === "/") || (c === "<" && d === "!" && s[i + 2] === "-" && s[i + 3] === "-") || (lineaVacia && c === "-" && d === "-" && s[i + 2] === ">")) {
        while (i < n && !finLinea(s[i])) i++;
        out += " "; enPalabra = false; continue;
      }
      if (c === "/" && d === "*") {
        const k = s.indexOf("*/", i + 2);
        i = k < 0 ? n : k + 2; out += " "; enPalabra = false; continue;
      }
      if (c === '"' || c === "'") {
        i++;
        while (i < n && s[i] !== c && !finLinea(s[i])) i += s[i] !== "\\" ? 1 : (s[i + 1] === "\r" && s[i + 2] === "\n" ? 3 : 2);
        i++; valor(); continue;
      }
      if (c === "`") { i++; plantilla(); continue; }
      if (c === "/") {
        let regex;
        if (ultimo === "" || "(,=:[!&|?{;*%<>~^".indexOf(ultimo) >= 0) regex = true;
        else if (ultimo === ")" || ultimo === "}") regex = duda;
        else if (ultimo === "+" || ultimo === "-") regex = penultimo === ultimo ? duda : true;
        else if (letra(ultimo)) regex = TRAS_REGEX[palabra] === 1;
        else regex = false;
        if (regex) {
          let clase = false;
          i++;
          while (i < n && !finLinea(s[i])) {
            const q = s[i];
            if (q === "\\") { i += 2; continue; }
            if (q === "[") clase = true; else if (q === "]") clase = false; else if (q === "/" && !clase) break;
            i++;
          }
          i++;
          while (i < n && letra(s[i])) i++;
          valor(); continue;
        }
      }
      if (c === "{" && llaves.length) llaves[llaves.length - 1]++;
      if (c === "}" && llaves.length) {
        if (llaves[llaves.length - 1] === 0) { llaves.pop(); i++; out += " "; plantilla(); continue; }
        llaves[llaves.length - 1]--;
      }
      if (letra(c) || c === "\\") { if (!enPalabra) palabra = ""; palabra += c; enPalabra = true; }
      else enPalabra = false;
      out += c; penultimo = ultimo; ultimo = c; lineaVacia = false; i++;
    }
    return out;
  }
  const PROHIBIDAS = ["eval", "import", "async", "await"];
  function prohibidas(codigo) {
    codigo = String(codigo);
    const usa = {};
    for (const duda of [false, true]) {
      // Los escapes (eval) se deshacen DESPUÉS de quitar textos y comentarios: en un nombre valen por su letra.
      const t = soloCodigo(codigo, duda).replace(/\\u\{([0-9a-fA-F]+)\}|\\u([0-9a-fA-F]{4})/g, (m, a, b) => { try { return String.fromCodePoint(parseInt(a || b, 16)); } catch (x) { return m; } });
      const re = /[A-Za-z_$][A-Za-z0-9_$]*/g;
      let m;
      while ((m = re.exec(t))) {
        if (PROHIBIDAS.indexOf(m[0]) < 0) continue;
        let k = m.index - 1;
        while (k >= 0 && (t[k] === " " || t[k] === "\n")) k--;
        if (k > 0 && t[k] === "." && t[k - 1] !== ".") {                     // una propiedad (estado.memoria.await = 1) no es la palabra…
          let j = k - 1;
          while (j > 0 && /[A-Za-z0-9_$]/.test(t[j - 1])) j--;
          if (!/[0-9]/.test(t[j])) continue;                                 // …salvo que el punto sea el de un número (1.)
        }
        usa[m[0]] = true;
      }
    }
    if (/\bimport(?:\s|\/\*[\s\S]*?\*\/|\/\/[^\n\r\u2028\u2029]*)*\(/.test(codigo)) usa.import = true;
    return usa;
  }
  // propio: el objeto que el código verá como `this` (uno por explorador y por noche; nunca un objeto del motor).
  function compilar(codigo, semilla, propio) {
    codigo = String(codigo);
    const usa = prohibidas(codigo);
    if (usa.eval) throw new Error("El código usa eval: no se acepta");
    if (usa.async || usa.await) throw new Error("El código usa async o await: no se acepta");
    if (usa.import) throw new Error("El código usa import: no se acepta");
    const mates = matesSeguras(azar(semilla));
    const mudo = function () {};
    const consola = Object.freeze({ log: mudo, warn: mudo, error: mudo, info: mudo, debug: mudo, table: mudo, trace: mudo, assert: mudo, group: mudo, groupEnd: mudo });
    const modulo = { exports: {} };
    // El código va dentro de una función interior: así sus propias variables pueden llamarse como un nombre tapado
    // (const self = …, let top = …) sin chocar, y `this` es su objeto propio.
    const f = new Fabrica(...PROPIOS, ...ocultos(),
      '"use strict";\nreturn (function () {\n' + codigo + '\n;return (typeof decidir === "function") ? decidir : ' +
      '(typeof module.exports === "function" ? module.exports : (module.exports && typeof module.exports.decidir === "function" ? module.exports.decidir : ' +
      '(this && typeof this.decidir === "function" ? this.decidir : null)));\n}).call(this);');
    const d = f.call(propio || {}, mates, hacerFecha(), Object.freeze({ now: () => 0 }), consola, modulo, modulo.exports);
    if (typeof d !== "function") throw new Error("El código no define la función decidir(estado)");
    return d;
  }

  // BLINDAJE (lo llaman noches.js, director.js, pruebas.js, ensayo.js y el visor antes de jugar; es para el torneo, no
  // para una página que además cargue otras bibliotecas). Los códigos de las IA comparten con el motor las piezas del
  // lenguaje (Object, Array, RegExp, Error…). Sin esto, uno podría cambiarle Array.prototype.push o RegExp.prototype.test
  // a todos los demás, dejarse recados en una función compartida (Object.keys.recado = …) o fabricar código nuevo con
  // (function () {}).constructor("…") y salirse del aislamiento. Aquí se anula esa puerta y se CONGELA todo lo que un
  // código puede alcanzar: cada pieza permitida, su prototipo y cada función suya, una por una. No se puede deshacer en
  // la misma página o proceso. El juego da el mismo resultado con o sin blindaje (lo comprueba pruebas.js): solo cambia
  // que la trampa, en vez de funcionar, lanza un error en el turno del tramposo.
  let blindado = false, congelados = 0;
  function blindar() {
    if (blindado) return true;
    const muerto = function Function() { throw new Error("En este juego no se puede fabricar código a partir de un texto"); };
    const familias = [function () {}, async function () {}, function* () {}, async function* () {}].map((f) => Object.getPrototypeOf(f));
    for (const p of familias) Object.defineProperty(p, "constructor", { value: muerto, writable: false, enumerable: false, configurable: false });
    // Con un prototipo congelado, `miObjeto.toString = …` o `error.name = …` fallarían en el código de una IA honesta
    // (la propiedad heredada no se deja pisar). Estas se cambian por un par leer/poner que devuelve lo mismo de siempre
    // y deja que cada objeto guarde su PROPIA versión.
    const pisable = (proto, claves) => {
      for (const k of claves) {
        const d = Object.getOwnPropertyDescriptor(proto, k);
        if (!d || !d.configurable || !("value" in d)) continue;
        const valor = d.value;
        Object.defineProperty(proto, k, {
          get: function () { return valor; },
          set: function (v) {
            if (this === proto || this === null || this === undefined) throw new TypeError("Esa pieza del lenguaje no se puede cambiar");
            Object.defineProperty(this, k, { value: v, writable: true, enumerable: true, configurable: true });
          },
          enumerable: false, configurable: false,
        });
      }
    };
    pisable(Object.prototype, Object.getOwnPropertyNames(Object.prototype).filter((k) => k !== "__proto__"));
    for (const n of ["Error", "TypeError", "RangeError", "SyntaxError", "ReferenceError", "EvalError", "URIError", "AggregateError"])
      if (G[n] && G[n].prototype) pisable(G[n].prototype, ["name", "message", "toString", "constructor"]);
    pisable(Function.prototype, ["toString"]);
    // La pila de un error traía nombres de archivos y funciones del motor (distintos en cada máquina): sin pila.
    try { if (Object.getOwnPropertyDescriptor(Error, "stackTraceLimit")) Error.stackTraceLimit = 0; } catch (x) { /* otro navegador */ }
    // Congelar todo lo alcanzable desde las piezas permitidas (y desde lo que la sintaxis da sin nombrarlo: funciones,
    // iteradores, promesas de las funciones async, expresiones regulares…).
    try { delete G.eval; delete Array.fromAsync; } catch (x) { /* nada */ }
    const raices = PERMITIDOS.concat(["Math", "Date", "Promise", "Proxy", "Reflect", "Iterator", "WeakRef", "FinalizationRegistry", "Intl"]).map((n) => G[n]);
    raices.push(muerto, T, C, ln, potencia, logBase, raizCubica, hipotenusa, chico, azar, MODOS, ESTADOS, ACCIONES, SIN_ACCION, E_LLORONA, E_JUAN);
    for (const f of familias) raices.push(f, f.prototype);
    const muestra = (f) => { try { raices.push(f()); } catch (x) { /* esta máquina no lo tiene */ } };
    muestra(() => [][Symbol.iterator]()); muestra(() => new Map()[Symbol.iterator]()); muestra(() => new Set()[Symbol.iterator]()); muestra(() => ""[Symbol.iterator]());
    muestra(() => /a/[Symbol.matchAll]("a")); muestra(() => [].values().map((x) => x)); muestra(() => G.Iterator.from({ next() { return { done: true }; } }));
    muestra(() => (function* () {})()); muestra(() => (async function* () {})()); muestra(() => (function () { return arguments; })());
    muestra(() => Object.getOwnPropertyDescriptor(Object.getPrototypeOf(function () {}), "caller").get);
    muestra(() => Object.getOwnPropertyDescriptor(new Error("x"), "stack").get); muestra(() => Object.getOwnPropertyDescriptor(new Error("x"), "stack").set);
    const vistos = new Set(), pila = raices.slice();
    while (pila.length) {
      const o = pila.pop();
      if (o === null || (typeof o !== "object" && typeof o !== "function") || o === G || vistos.has(o)) continue;
      vistos.add(o);
      try { Object.freeze(o); } catch (x) { continue; }
      pila.push(Object.getPrototypeOf(o));
      for (const k of Reflect.ownKeys(o)) {
        const d = Object.getOwnPropertyDescriptor(o, k);
        if (!d) continue;
        if ("value" in d) pila.push(d.value); else { pila.push(d.get); pila.push(d.set); }
      }
    }
    congelados = vistos.size;
    blindado = true;
    return true;
  }

  // Lectura previa de un código: palabras que no deberían estar en un decidir(estado) honesto. No bloquea nada; es la
  // lista que se mira a ojo antes de aceptar el código de una IA (y que se publica con el torneo).
  function revisar(codigo) {
    const avisos = [];
    const reglas = [
      [/\.constructor\s*\(|\[\s*["']constructor["']\s*\]\s*\(/, "llama al «constructor» de algo (con el blindaje, fabricar código así lanza un error)"],
      [/\beval\b|\bFunction\b|\bimport\b/, "nombra eval, Function o import (si eval o import están en el código y no en un comentario, no compila)"],
      [/^\s*```|```\s*$/, "trae las cercas de markdown (```): del chat se pega solo lo de dentro del bloque de código"],
      [/\bexport\b/, "usa export (no compila: se entrega la función suelta)"],
      [/__proto__|\.prototype\.[A-Za-z_$]+\s*=[^=]|\bReflect\b|\bProxy\b|PrototypeOf|defineProperty|prepareStackTrace/, "toca prototipos o piezas del lenguaje (con el blindaje están congeladas: da error en su turno)"],
      [/\bglobalThis\b|\bwindow\b|\bdocument\b|\bprocess\b|\brequire\b|\bfetch\b/, "nombra la máquina o la red (no existen dentro del juego)"],
      [/\*\*/, "usa el operador ** (el motor no puede fijarlo como hace con la potencia de Math)"],
      [/toLocale|\bIntl\b|localeCompare/, "depende del idioma de la máquina"],
      [/\bDate\b|getTimezoneOffset|\bperformance\b/, "pide la fecha o el reloj (dentro del juego siempre valen cero)"],
      [/\bwhile\s*\(\s*(true|1)\s*\)|\bfor\s*\(\s*;\s*;\s*\)/, "tiene un ciclo sin fin a la vista"],
      [/\basync\b|\bawait\b|\bPromise\b|\bsetTimeout\b/, "usa tareas asíncronas (el motor espera la respuesta en el acto: una promesa cuenta como orden inválida)"],
      [/\bWeakRef\b|FinalizationRegistry|\.stack\b/, "usa algo que cambia de una máquina a otra (no existe dentro del juego)"],
      [/sumPrecise|getOrInsert|fromBase64|toBase64|fromHex|toHex|Float16Array|\bf16round\b|\bTemporal\b/, "usa una pieza del lenguaje que no está en todas las versiones de Node y de los navegadores (manda la versión de Node del torneo)"],
      [/RangeError|Maximum call stack|too much recursion/, "atrapa o nombra el desborde de la pila (su profundidad cambia de una corrida a otra: las noches podrían no repetirse)"],
    ];
    for (const [re, texto] of reglas) if (re.test(codigo)) avisos.push(texto);
    // Una función que se llama a sí misma, en un código con try/catch: si la recursión se desboca y el error se atrapa,
    // el resultado depende de la profundidad de la pila (cambia de una corrida a otra). Solo es un aviso para leerla.
    const limpio = soloCodigo(String(codigo), false);
    if (/\bcatch\b/.test(limpio)) {
      const re = /\bfunction\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*\(/g;
      let m, recursivas = [];
      while ((m = re.exec(limpio))) {
        let k = limpio.indexOf("{", limpio.indexOf(")", m.index)), hondo = 0, fin = k;      // el cuerpo: hasta la llave que cierra
        if (k < 0) continue;
        for (; fin < limpio.length; fin++) { if (limpio[fin] === "{") hondo++; else if (limpio[fin] === "}" && --hondo === 0) break; }
        const llama = new RegExp("(^|[^A-Za-z0-9_$.])" + m[1].replace(/\$/g, "\\$") + "\\s*\\(");
        if (llama.test(limpio.slice(k, fin)) && recursivas.indexOf(m[1]) < 0) recursivas.push(m[1]);
      }
      if (recursivas.length) avisos.push("tiene try/catch y funciones que quizá se llaman a sí mismas (" + recursivas.slice(0, 4).join(", ") + "): comprobar que la recursión tiene fondo; si se desborda la pila y lo atrapa, la noche no se repite igual");
    }
    return avisos;
  }

  // Qué exploradores entran una noche y por cuál entrada, a partir del número de la noche (el mismo reparto en Node y
  // en el visor). Con 7 personajes es un cuadrado latino: en 7 noches seguidas cada uno pasa por las 7 entradas. Con
  // más de 7 descansan por turnos. Devuelve [{ cual, entrada }] ordenado por entrada.
  function calendario(cuantos, semilla) {
    const n = Math.min(cuantos, 7), lista = [];
    const mod = (a, b) => ((a % b) + b) % b;
    for (let j = 0; j < cuantos; j++) {
      const p = mod(j - semilla, cuantos);
      if (p < n) lista.push({ cual: j, entrada: mod(p + 2 * semilla, n) });
    }
    return lista.sort((a, b) => a.entrada - b.entrada);
  }
  // DESEMPATES (dos que piden la misma llave a la misma distancia exacta, por ejemplo). No se sortean: ROTAN. El
  // puesto en la fila de quien entró por la entrada k es (a × k) mod 7, con a = 1, 2, … 6 según la tanda de 7 noches
  // (noches 1–7: a = 1; 8–14: a = 2; …; 36–42: a = 6; y vuelve a empezar). Con el calendario de 7 participantes, en
  // cada tanda de 7 noches cada uno es primero, segundo… y séptimo una vez, y en 42 noches cada uno va delante de cada
  // rival exactamente 21 veces. Por eso el torneo se juega en múltiplos de 42 noches.
  function filaDeDesempate(semilla) {
    const mod = (a, b) => ((a % b) + b) % b;
    const a = 1 + mod(Math.floor((semilla - 1) / 7), 6);
    return [0, 1, 2, 3, 4, 5, 6].map((k) => mod(a * k, 7));         // puesto (0 = primero) de cada entrada
  }

  // ---------------------------------------------------------------------------------------------------------------
  // participantes: [{ id, nombre, color, codigo, entrada? }] (hasta 7). opciones: { semilla, sal, casa, grabar, reloj }
  // semilla = número de la noche (entero); sal = texto (por defecto SAL_ENSAYO, pública).
  // reloj (opcional, p. ej. () => performance.now()) solo sirve para MEDIR cuánto tarda cada código (queda en
  // noche.exploradores[i].ms); no cambia nada del juego ni entra en el resumen ni en la repetición.
  function Noche(participantes, opciones) {
    const o = opciones || {}, N = this;
    const semilla = Math.floor(num(o.semilla, 1));
    const sal = o.sal === undefined || o.sal === null ? SAL_ENSAYO : String(o.sal);
    const casa = o.casa || CASAS.casona;
    const grabar = o.grabar !== false;
    const A = casa.ancho, H = casa.alto;
    if (participantes.length > casa.entradas.length) throw new Error("Hay más exploradores que entradas");
    // Un azar aparte para cada cosa: lo que haga un espanto no le cambia la suerte al otro ni al reparto de llaves.
    const rCasa = azar(semillaDe(sal, semilla, "casa")), rLlorona = azar(semillaDe(sal, semilla, "llorona")), rJuan = azar(semillaDe(sal, semilla, "juan"));
    const DT_TURNO = C.DT * C.CADA;
    const COS_CONO = T.cos(C.JUAN_CONO * 3.141592653589793 / 180);
    const giro = (segundos) => { const g = 2 * 3.141592653589793 / (segundos * 60); return [T.cos(g), T.sin(g)]; };
    const GIRO_BUSCA = giro(C.JUAN_BUSCA), GIRO_BARRE = giro(C.JUAN_BARRE);
    const VEL = [0, C.VEL_SIGILO, C.VEL_CAMINAR, C.VEL_CORRER];
    const RUIDO = [0, C.RUIDO_SIGILO, C.RUIDO_CAMINAR, C.RUIDO_CORRER];
    const LIMPIA = /(?:)/;                                 // ver pensar()

    N.C = C; N.casa = casa; N.semilla = semilla; N.t = 0; N.pasos = 0; N.terminada = false; N.fase = "noche";
    N.eventos = []; N.cuadros = []; N.ruidos = [];
    let sueltos = [];                                      // ruidos de un instante (llave, escondite) hasta el próximo turno
    let cola = -1;                                         // pasos que faltan para cerrar si ya no queda nadie adentro

    // --- La casa -------------------------------------------------------------------------------------------------
    const pared = (cx, cy) => cx < 0 || cy < 0 || cx >= A || cy >= H || casa.rejilla[cy].charCodeAt(cx) === 35;
    const choca = (x, y) => {
      const r = C.RADIO, x0 = Math.floor(x - r), x1 = Math.floor(x + r), y0 = Math.floor(y - r), y1 = Math.floor(y + r);
      return pared(x0, y0) || pared(x1, y0) || pared(x0, y1) || pared(x1, y1);
    };
    const salaDe = (x, y) => casa.salaDe[Math.floor(x) + Math.floor(y) * A];
    const nombreSala = (x, y) => { const k = salaDe(x, y); return k >= 0 ? casa.salas[k].nombre : ""; };
    // ¿Hay línea de vista entre dos puntos? Recorre las casillas que cruza el segmento.
    function linea(x0, y0, x1, y1) {
      let cx = Math.floor(x0), cy = Math.floor(y0);
      const fx = Math.floor(x1), fy = Math.floor(y1), dx = x1 - x0, dy = y1 - y0;
      const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
      const tdx = dx !== 0 ? Math.abs(1 / dx) : Infinity, tdy = dy !== 0 ? Math.abs(1 / dy) : Infinity;
      let tmx = dx !== 0 ? (dx > 0 ? cx + 1 - x0 : x0 - cx) * tdx : Infinity;
      let tmy = dy !== 0 ? (dy > 0 ? cy + 1 - y0 : y0 - cy) * tdy : Infinity;
      for (let n = 0; (cx !== fx || cy !== fy) && n < 200; n++) {
        if (tmx < tmy) { tmx += tdx; cx += sx; } else { tmy += tdy; cy += sy; }
        if (pared(cx, cy)) return false;
      }
      return true;
    }
    // Distancias por casillas desde un destino (para que los ESPANTOS caminen por el camino más corto).
    if (!casa._campos) casa._campos = new Array(A * H).fill(null);
    function campo(cx, cy) {
      const k = cx + cy * A;
      if (casa._campos[k]) return casa._campos[k];
      const d = new Int16Array(A * H).fill(-1), q = new Int32Array(A * H);
      let ini = 0, fin = 0;
      d[k] = 0; q[fin++] = k;
      while (ini < fin) {
        const a = q[ini++], x = a % A, y = (a - x) / A;
        if (!pared(x + 1, y) && d[a + 1] < 0) { d[a + 1] = d[a] + 1; q[fin++] = a + 1; }
        if (!pared(x - 1, y) && d[a - 1] < 0) { d[a - 1] = d[a] + 1; q[fin++] = a - 1; }
        if (!pared(x, y + 1) && d[a + A] < 0) { d[a + A] = d[a] + 1; q[fin++] = a + A; }
        if (!pared(x, y - 1) && d[a - A] < 0) { d[a - A] = d[a] + 1; q[fin++] = a - A; }
      }
      return (casa._campos[k] = d);
    }
    const pasosEntre = (ax, ay, bx, by) => campo(Math.floor(bx), Math.floor(by))[Math.floor(ax) + Math.floor(ay) * A];

    // Mueve un cuerpo hacia un punto sin atravesar paredes (resbala por ellas). Devuelve lo que avanzó.
    // RESBALAR SIN FRENARSE (revisión r2): si una pared tapa UN solo eje (la jamba de una puerta al doblar, o empujar en
    // diagonal contra un muro), el paso entero se da por el eje libre, sin pasarse de la coordenada del destino. Antes
    // solo avanzaba la parte del paso que iba por el eje libre: al doblar hacia una puerta de una casilla el cuerpo (0,6)
    // se quedaba casi en el sitio alrededor de un segundo (medido en 100 noches de tontos: 8.856 turnos de 333.000 con
    // movimiento avanzaban menos del 30 % de lo debido; con el arreglo, 8). De frente contra una pared se tranca igual que
    // antes, y nadie avanza en un paso más que su velocidad × DT.
    function mover(c, tx, ty, vel) {
      const dx = tx - c.x, dy = ty - c.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d < 1e-9 || vel <= 0) return 0;
      const paso = vel * C.DT, k = d <= paso ? 1 : paso / d;
      const x0 = c.x, y0 = c.y;
      const mx = dx * k, my = dy * k;
      const okx = !choca(c.x + mx, c.y);
      if (okx) c.x += mx;
      const oky = !choca(c.x, c.y + my);
      if (oky) c.y += my;
      if (okx !== oky) {
        if (oky) { const extra = limitar(dy, -paso, paso) - my; if (!choca(c.x, c.y + extra)) c.y += extra; }
        else { const extra = limitar(dx, -paso, paso) - mx; if (!choca(c.x + extra, c.y)) c.x += extra; }
      }
      c.hx = dx / d; c.hy = dy / d;
      return dist(x0, y0, c.x, c.y);
    }
    // Un paso de un espanto hacia un destino, por el camino más corto (de centro en centro de casilla).
    function irA(c, tx, ty, vel) {
      const cx = Math.floor(c.x), cy = Math.floor(c.y), ox = Math.floor(tx), oy = Math.floor(ty);
      let px = tx, py = ty;
      if (cx !== ox || cy !== oy) {
        const d = campo(ox, oy);
        let dm = 1e9, mx = cx, my = cy;
        const prueba = (x, y) => { if (!pared(x, y)) { const q = d[x + y * A]; if (q >= 0 && q < dm) { dm = q; mx = x; my = y; } } };
        prueba(cx + 1, cy); prueba(cx - 1, cy); prueba(cx, cy + 1); prueba(cx, cy - 1);
        px = mx + 0.5; py = my + 0.5;
      }
      return mover(c, px, py, vel);
    }

    function evento(tipo, extra) { const ev = Object.assign({ t: r3(N.t), tipo }, extra); N.eventos.push(ev); return ev; }

    // --- Llaves, exploradores y espantos -----------------------------------------------------------------------
    N.llaves = barajar(casa.sitiosLlave.map((s, i) => i), rCasa).slice(0, C.LLAVES).sort((a, b) => a - b)
      .map((s, i) => ({ i, x: casa.sitiosLlave[s].x, y: casa.sitiosLlave[s].y, estado: "suelo", quien: -1 }));   // suelo | mano | fuera
    const llavesIniciales = N.llaves.map((l) => ({ x: l.x, y: l.y, sala: nombreSala(l.x, l.y) }));

    // Se ordenan por entrada: el orden en que se escriba la lista de participantes no cambia nada.
    const usadas = {};
    const inscritos = participantes.map((p, k) => ({ p, entrada: Math.floor(num(p.entrada, k)) })).sort((a, b) => a.entrada - b.entrada);
    const E = N.exploradores = inscritos.map((ins, i) => {
      const p = ins.p, entrada = ins.entrada;
      if (!casa.entradas[entrada] || usadas[entrada]) throw new Error("Entrada repetida o inexistente: " + p.entrada);
      usadas[entrada] = true;
      const e = {
        i, id: String(p.id != null ? p.id : "e" + i), nombre: String(p.nombre || p.id || "e" + i), color: p.color || "#cccccc", entrada,
        x: casa.entradas[entrada].x, y: casa.entradas[entrada].y, hx: 0, hy: -1,
        modo: 0, suena: 0, estado: LIBRE, llave: -1, aguante: 1, agotado: false, escondite: -1, espera: 0,
        delatado: false, vistoJuan: -1e9, orden: null, resultado: "", memoria: {}, propio: {},
        decidir: null, fallos: 0, error: "", errores: [], turnos: 0, ms: 0, msPeor: 0,
        tFin: null, por: null, puntos: 0, distancia: 0, tEscondido: 0, tCorriendo: 0, llaveTomada: null,
        casaPropia: casa.publica(), reglasPropias: Object.assign({}, C),
      };
      try { e.decidir = compilar(String(p.codigo), semillaDe(sal, semilla, "explorador " + entrada), e.propio); }
      catch (err) { e.error = textoDe(err); e.errores.push(e.error); e.fallos = -1; }
      return e;
    });
    const fila = filaDeDesempate(semilla);
    const prioridad = E.map((e) => e.i).sort((a, b) => fila[E[a].entrada] - fila[E[b].entrada]);
    const puesto = E.map((e) => prioridad.indexOf(e.i));
    const gana = (a, b) => b < 0 || puesto[a] < puesto[b];
    const activo = (e) => e.estado === LIBRE || e.estado === ESCONDIDO;

    const iL = casa.inicioLlorona[Math.floor(rCasa() * casa.inicioLlorona.length)];
    const iJ = casa.inicioJuan[Math.floor(rCasa() * casa.inicioJuan.length)];
    const L = N.llorona = { tipo: "llorona", x: iL.x, y: iL.y, hx: 0, hy: 1, estado: "vaga", destino: null, fuerza: 0, quien: -1,
      objetivo: -1, cola: [], escondite: -1, deBusca: false, reloj: 0, pausa: 0, revisados: [], capturas: 0, llora: true, avisado: -1, avisadoEn: -100 };
    const J = N.juan = { tipo: "juan", x: iJ.x, y: iJ.y, hx: 0, hy: 1, estado: "patrulla", destino: null, objetivo: -1,
      mira: null, reloj: 0, pausa: 0, capturas: 0, punto: -1, visitas: casa.ronda.map(() => -1e9) };
    const madrugada = () => N.fase === "madrugada";
    const apuro = () => (madrugada() ? C.MADRUGADA_VEL : 1);

    // --- Lo que ve un explorador (todo son copias nuevas: cambiarlas no cambia el juego) ---------------------------
    function vista(e) {
      const escondido = e.estado === ESCONDIDO;
      const alcance = escondido ? C.VISTA_ESCONDIDO : C.VISTA;
      const veo = (x, y) => { const d = dist(e.x, e.y, x, y); return d <= alcance && linea(e.x, e.y, x, y); };
      const llaves = [], espantos = [], exploradores = [], escondites = [];
      for (const l of N.llaves) if (l.estado === "suelo" && veo(l.x, l.y)) llaves.push({ x: l.x, y: l.y });
      for (const s of [L, J]) if (veo(s.x, s.y)) {
        espantos.push({ tipo: s.tipo, x: s.x, y: s.y, mira: { x: s.hx, y: s.hy }, estado: s.pausa > 0 ? "pausa" : s.estado,
          distancia: dist(e.x, e.y, s.x, s.y), teSigue: (s.objetivo === e.i) || (s === L && s.estado === "caza" && s.quien === e.i) });
      }
      for (const q of E) if (q !== e && q.estado === LIBRE && veo(q.x, q.y))
        exploradores.push({ id: q.id, nombre: q.nombre, x: q.x, y: q.y, modo: MODOS[q.modo], llave: q.llave >= 0 });
      for (const h of casa.escondites) if (veo(h.x, h.y))
        escondites.push({ id: h.id, nombre: h.nombre, x: h.x, y: h.y, libre: !E.some((q) => q.estado === ESCONDIDO && q.escondite === h.id) });
      const dL = dist(e.x, e.y, L.x, L.y);
      let enCasa = 0, libres = 0, escapados = 0, atrapados = 0;
      for (const l of N.llaves) if (l.estado !== "fuera") enCasa++;
      for (const q of E) { if (activo(q)) libres++; else if (q.estado === ESCAPO) escapados++; else atrapados++; }
      return {
        tiempo: r3(N.t), duracion: C.DURACION, quedan: r3(C.DURACION - N.t), fase: N.fase,
        yo: { id: e.id, nombre: e.nombre, x: e.x, y: e.y, sala: nombreSala(e.x, e.y), modo: MODOS[e.modo], aguante: e.aguante, agotado: e.agotado,
          llave: e.llave >= 0, escondido, escondite: escondido ? e.escondite : null, resultado: e.resultado },
        llanto: { suena: L.llora, volumen: L.llora ? r2(Math.min(1, dL / C.LLANTO_ALCANCE)) : 0 },
        visibles: { llaves, espantos, exploradores, escondites },
        marcador: { llavesEnCasa: enCasa, libres, escapados, atrapados },
        casa: e.casaPropia, reglas: e.reglasPropias, memoria: e.memoria,
      };
    }

    // Revisa lo que devolvió un cerebro. null = orden inválida (se queda quieto y se cuenta el fallo).
    // Se perdona la FORMA (mayúsculas, espacios, «ir» como [x, y], accion "" o "ninguna"); no el fondo.
    function validar(orden) {
      if (orden === null || typeof orden !== "object" || Array.isArray(orden)) return null;
      if (typeof orden.then === "function") return null;             // una promesa (async): el motor no espera
      let ir = orden.ir, modo = orden.modo, accion = orden.accion;
      const v = { mover: false, tx: 0, ty: 0, modo: 2, accion: null };
      if (accion !== undefined && accion !== null) {
        if (typeof accion !== "string") return null;
        accion = accion.trim().toLowerCase();
        if (SIN_ACCION.indexOf(accion) < 0) {
          if (ACCIONES.indexOf(accion) < 0) return null;
          v.accion = accion;
        }
      }
      if (modo !== undefined && modo !== null) {
        if (typeof modo !== "string") return null;
        modo = modo.trim().toLowerCase();
        if (MODOS.indexOf(modo) < 0) return null;
        v.modo = MODOS.indexOf(modo);
      }
      if (ir !== undefined && ir !== null) {
        if (typeof ir !== "object") return null;
        const lista = Array.isArray(ir), x = lista ? ir[0] : ir.x, y = lista ? ir[1] : ir.y;
        if (typeof x !== "number" || typeof y !== "number" || !isFinite(x) || !isFinite(y)) return null;
        v.mover = v.modo > 0; v.tx = limitar(x, 0, A); v.ty = limitar(y, 0, H);
      }
      return v;
    }
    function pensar(e, estado) {
      e.turnos++;
      if (!e.decidir) return null;
      let v = null, fallo = "", r;
      const t0 = o.reloj ? o.reloj() : 0;
      LIMPIA.test("");                                               // borra RegExp.$1 y compañía: lo único del lenguaje que guarda algo de un código a otro
      try {
        const f = e.decidir;
        r = f.call(e.propio, estado);                                // `this` es un objeto del propio código, nunca del motor
        v = validar(r);
        if (!v) fallo = r && typeof r === "object" && !Array.isArray(r) && typeof r.then === "function" ? "devolvió una promesa (async): orden inválida" : "orden inválida";
      } catch (err) { v = null; fallo = textoDe(err); }
      try { if (r instanceof PromesaReal) PromesaReal.prototype.then.call(r, undefined, function () {}); } catch (x) { /* nada */ }
      if (o.reloj) { const ms = o.reloj() - t0; e.ms += ms; if (ms > e.msPeor) e.msPeor = ms; }
      if (!v) {
        e.fallos++; e.error = fallo;
        if (e.errores.length < 3 && e.errores.indexOf(fallo) < 0) e.errores.push(fallo);
        if (e.fallos <= 3) evento("fallo", { quien: e.id, texto: fallo.slice(0, 120) });
      }
      return v;
    }

    function ruido(x, y, alcance, quien) { sueltos.push({ x, y, alcance, quien }); }
    function soltarLlave(e) {
      if (e.llave < 0) return;
      const l = N.llaves[e.llave];
      l.estado = "suelo"; l.x = e.x; l.y = e.y; l.quien = -1; e.llave = -1;
      evento("llave_cae", { quien: e.id, x: r2(l.x), y: r2(l.y), sala: nombreSala(l.x, l.y) });
      ruido(l.x, l.y, C.RUIDO_LLAVE_CAE, e.i);
    }
    function salirDeEscondite(e) {
      const h = casa.escondites[e.escondite];
      e.estado = LIBRE; e.escondite = -1; e.delatado = false; e.espera = C.ESPERA_ESCONDITE;
      evento("sale_escondite", { quien: e.id, escondite: h.nombre, sala: h.sala });
      ruido(e.x, e.y, C.RUIDO_ESCONDITE, e.i);
    }
    function atrapar(e, s) {
      const escondido = e.estado === ESCONDIDO;
      evento("atrapado", { quien: e.id, espanto: s.tipo, x: r2(e.x), y: r2(e.y), sala: nombreSala(e.x, e.y), escondido, conLlave: e.llave >= 0 });
      soltarLlave(e);
      e.estado = ATRAPADO; e.escondite = -1; e.delatado = false; e.modo = 0; e.tFin = r3(N.t); e.por = s.tipo; e.puntos = C.PUNTOS_ATRAPADO;
      s.capturas++; s.pausa = C.PAUSA_CAPTURA; s.objetivo = -1; s.destino = null;
      if (s === L) { L.estado = "vaga"; L.fuerza = 0; L.quien = -1; L.cola = []; L.escondite = -1; L.deBusca = false; }
      else { J.estado = "busca"; J.reloj = C.JUAN_BUSCA; J.mira = null; }
    }

    // --- Un turno (10 por segundo): todos deciden sobre la MISMA foto del juego y luego se resuelven las acciones ---
    function turno() {
      if (N.fase === "noche" && N.t >= C.DURACION - C.MADRUGADA - 1e-9) {
        N.fase = "madrugada"; L.revisados = []; evento("madrugada", {});
        if (J.estado === "patrulla" || J.estado === "barre") { J.estado = "patrulla"; J.destino = null; }     // Juan baja al sur
      }
      const fotos = E.map((e) => (activo(e) ? vista(e) : null));
      for (const e of E) { if (!fotos[e.i]) continue; e.orden = pensar(e, fotos[e.i]); e.resultado = ""; }

      // Tomar llave: si varios la piden en el mismo turno, se la lleva el más cercano (medido al EMPEZAR el turno).
      for (const l of N.llaves) {
        if (l.estado !== "suelo") continue;
        let m = -1, dm = 0;
        for (const e of E) {
          if (e.estado !== LIBRE || !e.orden || e.orden.accion !== "tomar" || e.llave >= 0) continue;
          const d = dist(e.x, e.y, l.x, l.y);
          if (d <= C.ALCANCE && (m < 0 || d < dm || (d === dm && gana(e.i, m)))) { m = e.i; dm = d; }
        }
        if (m >= 0) {
          const e = E[m];
          l.estado = "mano"; l.quien = m; e.llave = l.i; e.resultado = "llave_tomada"; if (e.llaveTomada === null) e.llaveTomada = r3(N.t);
          evento("toma_llave", { quien: e.id, x: r2(l.x), y: r2(l.y), sala: nombreSala(l.x, l.y) });
          ruido(l.x, l.y, C.RUIDO_TOMAR, m);
        }
      }
      // Esconderse: cabe uno por escondite; si llegan dos a la vez, entra el más cercano.
      for (const h of casa.escondites) {
        if (E.some((q) => q.estado === ESCONDIDO && q.escondite === h.id)) continue;
        let m = -1, dm = 0;
        for (const e of E) {
          if (e.estado !== LIBRE || !e.orden || e.orden.accion !== "esconderse" || e.espera > 0) continue;
          const d = dist(e.x, e.y, h.x, h.y);
          if (d <= C.ALCANCE && (m < 0 || d < dm || (d === dm && gana(e.i, m)))) { m = e.i; dm = d; }
        }
        if (m >= 0) {
          const e = E[m];
          e.estado = ESCONDIDO; e.escondite = h.id; e.x = h.x; e.y = h.y; e.modo = 0; e.resultado = "escondido";
          e.delatado = N.t - e.vistoJuan <= C.JUAN_MEMORIA;       // Juan lo estaba viendo: lo vio entrar
          evento("se_esconde", { quien: e.id, escondite: h.nombre, sala: h.sala, x: h.x, y: h.y, delatado: e.delatado });
          ruido(h.x, h.y, C.RUIDO_ESCONDITE, m);
        }
      }
      for (const e of E) {
        if (!activo(e)) continue;
        const or = e.orden;
        if (!or) continue;
        if (e.estado === ESCONDIDO) {
          // Sale si lo pide o si manda moverse (y no acaba de entrar en este mismo turno).
          if (e.resultado !== "escondido" && (or.accion === "dejar_escondite" || (or.mover && or.accion !== "esconderse"))) { salirDeEscondite(e); e.resultado = "fuera_del_escondite"; }
          continue;
        }
        if (or.accion === "escapar") {
          if (e.llave >= 0 && dist(e.x, e.y, casa.porton.x, casa.porton.y) <= C.ALCANCE) {
            N.llaves[e.llave].estado = "fuera"; e.llave = -2;        // −2: se fue con ella
            e.estado = ESCAPO; e.modo = 0; e.tFin = r3(N.t);
            e.puntos = C.PUNTOS_ESCAPE + Math.round(C.PUNTOS_PRISA * (C.DURACION - N.t) / C.DURACION);
            evento("escapa", { quien: e.id, puntos: e.puntos, x: r2(e.x), y: r2(e.y), sala: nombreSala(e.x, e.y) });
          } else e.resultado = e.llave >= 0 ? "lejos_del_porton" : "sin_llave";
        } else if (or.accion === "tomar" && e.resultado === "") e.resultado = e.llave >= 0 ? "ya_tienes_llave" : "no_hay_llave_al_alcance";
        else if (or.accion === "esconderse" && e.resultado === "") e.resultado = e.espera > 0 ? "espera_para_esconderte" : "no_hay_escondite_libre_al_alcance";
        else if (or.accion === "dejar_escondite") e.resultado = "no_estabas_escondido";
      }

      // Los ruidos de este turno: lo que cada uno venía haciendo más los ruidos de un instante. Cada uno suena según lo MÁS
      // ruidoso que hizo en los 6 pasos del turno anterior (revisión r3: antes contaba solo el último paso, y quien pedía «ir»
      // a un punto a 5 pasos o menos terminaba el turno quieto y caminaba a 0,83/s sin sonar nunca).
      N.ruidos = sueltos; sueltos = [];
      for (const e of E) { if (e.estado === LIBRE && e.suena > 0) N.ruidos.push({ x: e.x, y: e.y, alcance: RUIDO[e.suena], quien: e.i }); e.suena = 0; }

      piensaLlorona();
      piensaJuan();
      if (grabar) cuadro();
    }

    // --- La Llorona: oye --------------------------------------------------------------------------------------------
    function piensaLlorona() {
      L.fuerza = Math.max(0, L.fuerza - C.LLORONA_OLVIDA * DT_TURNO);
      L.llora = L.estado === "vaga" && L.pausa <= 0;
      if (L.pausa > 0 || L.estado === "revisa" || N.t < C.DESPERTAR) return;
      // NO SE ENCIMAN (revisión r2): al explorador que Juan ya persigue VIÉNDOLO, La Llorona no le hace caso (ni lo siente
      // ni oye sus ruidos; si iba hacia un ruido suyo, lo deja). Tocarlo sí lo atrapa. Ver también piensaJuan.
      const deJuan = J.pausa <= 0 && J.estado === "persigue" && J.mira && J.objetivo >= 0 && E[J.objetivo].estado === LIBRE && !(L.estado === "persigue" && L.objetivo === J.objetivo) ? J.objetivo : -1;
      if (deJuan >= 0 && L.estado === "caza" && L.quien === deJuan) { L.estado = "vaga"; L.quien = -1; L.destino = null; L.fuerza = 0; L.escondite = -1; }
      // «Casi no ve»: a quien tiene muy cerca sí lo siente, aunque no haga ruido.
      let m = -1, dm = 0;
      for (const e of E) {
        if (e.estado !== LIBRE || e.i === deJuan) continue;
        const d = dist(L.x, L.y, e.x, e.y);
        if (d <= C.LLORONA_SIENTE && (m < 0 || d < dm || (d === dm && gana(e.i, m))) && linea(L.x, L.y, e.x, e.y)) { m = e.i; dm = d; }
      }
      if (m < 0 && L.estado === "persigue" && L.objetivo >= 0) {     // al que ya sintió no lo suelta hasta que se aleje un poco más
        const e = E[L.objetivo];
        if (e.estado === LIBRE && dist(L.x, L.y, e.x, e.y) <= C.LLORONA_SIENTE + C.LLORONA_NO_SUELTA && linea(L.x, L.y, e.x, e.y)) m = e.i;
      }
      if (m >= 0) {
        // (un solo aviso por persecución: si lo pierde un instante y lo vuelve a sentir, es la misma)
        if ((L.estado !== "persigue" || L.objetivo !== m) && (L.avisado !== m || N.t - L.avisadoEn > 4)) evento("persigue", { espanto: "llorona", quien: E[m].id, sala: nombreSala(E[m].x, E[m].y) });
        L.avisado = m; L.avisadoEn = N.t;
        L.estado = "persigue"; L.objetivo = m; L.quien = m; L.destino = { x: E[m].x, y: E[m].y }; L.fuerza = 1; L.cola = []; L.escondite = -1; L.llora = false;
        return;
      }
      if (L.estado === "persigue") { L.estado = "caza"; L.objetivo = -1; L.fuerza = C.LLORONA_PIERDE; }      // se le fue: sigue al último punto
      // El ruido más fuerte de este turno. Uno más débil que el que ya trae en la cabeza no la desvía.
      let mejor = null, fm = 0;
      for (const r of N.ruidos) {
        if (r.quien === deJuan) continue;
        const f = 1 - dist(L.x, L.y, r.x, r.y) / r.alcance;
        if (f > C.LLORONA_UMBRAL && (!mejor || f > fm || (f === fm && gana(r.quien, mejor.quien)))) { mejor = r; fm = f; }
      }
      if (mejor && fm >= L.fuerza - C.LLORONA_TERCA) {
        if (L.estado !== "caza" || L.quien !== mejor.quien) evento("oye", { espanto: "llorona", quien: E[mejor.quien].id, fuerza: r2(fm), sala: nombreSala(mejor.x, mejor.y) });
        L.estado = "caza"; L.quien = mejor.quien; L.destino = { x: mejor.x, y: mejor.y }; L.fuerza = fm; L.cola = []; L.escondite = -1; L.llora = false;
      }
      if (L.estado === "caza") {
        if (dist(L.x, L.y, L.destino.x, L.destino.y) < C.ESPANTO_LLEGA) {      // llegó al ruido y no hay nadie: revisa los escondites de cerca
          const p = L.destino;
          L.cola = casa.escondites.filter((h) => dist(p.x, p.y, h.x, h.y) <= C.LLORONA_RADIO_REVISA)
            .sort((a, b) => dist(p.x, p.y, a.x, a.y) - dist(p.x, p.y, b.x, b.y) || a.id - b.id).slice(0, C.LLORONA_MAX_REVISA).map((h) => h.id);
          L.estado = "busca"; L.destino = null;
        }
      }
      if (L.estado === "busca") {
        if (!L.destino) {
          if (L.cola.length) { L.escondite = L.cola.shift(); L.deBusca = true; const h = casa.escondites[L.escondite]; L.destino = { x: h.x, y: h.y }; }
          else {
            evento("pierde_rastro", { espanto: "llorona", quien: L.quien >= 0 ? E[L.quien].id : null });
            L.estado = "vaga"; L.quien = -1; L.fuerza = 0; L.deBusca = false;
          }
        }
        if (L.destino && dist(L.x, L.y, L.destino.x, L.destino.y) < C.ESPANTO_LLEGA) empiezaRevisa();
      }
      if (L.estado === "vaga") {
        if (L.destino && dist(L.x, L.y, L.destino.x, L.destino.y) < C.ESPANTO_LLEGA) {
          if (L.escondite >= 0) { empiezaRevisa(); return; }
          L.destino = null;
        }
        if (!L.destino) {
          if (madrugada()) {                                      // de escondite en escondite, el más cercano sin revisar
            if (L.revisados.length >= casa.escondites.length) L.revisados = [];
            let h = -1, hm = 0;
            for (const c of casa.escondites) {
              if (L.revisados.indexOf(c.id) >= 0) continue;
              const d = pasosEntre(L.x, L.y, c.x, c.y);
              if (h < 0 || d < hm) { h = c.id; hm = d; }
            }
            L.escondite = h; L.deBusca = false; L.destino = { x: casa.escondites[h].x, y: casa.escondites[h].y };
          } else {
            L.escondite = -1;
            const lista = casa.ronda.filter((p) => pasosEntre(L.x, L.y, p.x, p.y) >= C.LLORONA_RONDA_LEJOS);
            const p = lista[Math.floor(rLlorona() * lista.length)];
            L.destino = { x: p.x, y: p.y };
          }
        }
        L.llora = true;
      }
    }
    function empiezaRevisa() {
      const h = casa.escondites[L.escondite];
      L.estado = "revisa"; L.reloj = C.LLORONA_REVISAR; L.destino = null; L.llora = false;
      evento("revisa", { espanto: "llorona", escondite: h.nombre, sala: h.sala, x: h.x, y: h.y });
    }
    function terminaRevisa() {
      const id = L.escondite;
      if (L.revisados.indexOf(id) < 0) L.revisados.push(id);
      L.escondite = -1; L.estado = L.deBusca ? "busca" : "vaga"; L.destino = null;
      const e = E.find((q) => q.estado === ESCONDIDO && q.escondite === id);
      if (e) atrapar(e, L);
    }

    // --- Juan Machete: ve -------------------------------------------------------------------------------------------
    // La ronda: sortea DOS puntos de la casa (lejos de donde está) y va al que lleva más tiempo sin visitar. Así recorre
    // toda la casa sin que sea un circuito fijo. En la madrugada solo cuentan los puntos del sur.
    function rondaDeJuan() {
      const sur = madrugada();
      let lista = [];
      for (let k = 0; k < casa.ronda.length; k++) { const p = casa.ronda[k]; if ((!sur || p.sur) && pasosEntre(J.x, J.y, p.x, p.y) >= C.JUAN_RONDA_LEJOS) lista.push(k); }
      if (!lista.length) for (let k = 0; k < casa.ronda.length; k++) { const p = casa.ronda[k]; if ((!sur || p.sur) && pasosEntre(J.x, J.y, p.x, p.y) >= 1) lista.push(k); }
      const a = lista[Math.floor(rJuan() * lista.length)], b = lista[Math.floor(rJuan() * lista.length)];
      const k = J.visitas[b] < J.visitas[a] ? b : a;
      J.punto = k;
      return { x: casa.ronda[k].x, y: casa.ronda[k].y };
    }
    function piensaJuan() {
      if (J.pausa > 0 || N.t < C.DESPERTAR) return;
      const alcance = C.JUAN_VISTA + (madrugada() ? C.MADRUGADA_VISTA : 0);
      // NO SE ENCIMAN (revisión r2): al explorador que La Llorona ya persigue (lo siente), Juan lo deja y busca a otro,
      // salvo que él ya lo viniera persiguiendo viéndolo (entonces es ella la que no le hace caso: ver piensaLlorona).
      // Como ella piensa primero en cada turno, nunca persiguen los dos al mismo. Tocarlo sí lo atrapa.
      const deLlorona = L.pausa <= 0 && L.estado === "persigue" && L.objetivo >= 0 && !(J.estado === "persigue" && J.mira && J.objetivo === L.objetivo) ? L.objetivo : -1;
      let m = -1, pm = 0;
      for (const e of E) {
        if (!activo(e)) continue;
        const d = dist(J.x, J.y, e.x, e.y);
        let ve = false;
        if (e.estado === LIBRE) {
          if (d <= alcance && linea(J.x, J.y, e.x, e.y))
            ve = d <= C.JUAN_CERCA || ((e.x - J.x) * J.hx + (e.y - J.y) * J.hy) / d >= COS_CONO;
          if (ve) e.vistoJuan = N.t;
        } else if (e.delatado) ve = true;                           // lo vio meterse: sabe dónde está
        if (!ve || e.i === deLlorona) continue;
        const peso = d * (e.i === J.objetivo ? C.JUAN_FIEL : 1);    // no cambia de presa por poca diferencia
        if (m < 0 || peso < pm || (peso === pm && gana(e.i, m))) { m = e.i; pm = peso; }
      }
      if (m >= 0) {
        const e = E[m];
        if (J.objetivo !== m) evento("ve", { espanto: "juan", quien: e.id, sala: nombreSala(e.x, e.y), distancia: r2(dist(J.x, J.y, e.x, e.y)) });
        if (J.estado !== "persigue") evento("persigue", { espanto: "juan", quien: e.id, sala: nombreSala(e.x, e.y) });
        J.estado = "persigue"; J.objetivo = m; J.destino = { x: e.x, y: e.y }; J.mira = e.estado === LIBRE ? J.destino : null;
        return;
      }
      J.mira = null;
      if (J.estado === "persigue") {                                // lo perdió de vista: va hasta donde lo vio por última vez
        if (!J.destino || dist(J.x, J.y, J.destino.x, J.destino.y) < C.ESPANTO_LLEGA) { J.estado = "busca"; J.reloj = C.JUAN_BUSCA; J.destino = null; }
      } else if (J.estado === "busca") {
        if (J.reloj <= 0) {
          if (J.objetivo >= 0) evento("pierde_rastro", { espanto: "juan", quien: E[J.objetivo].id });
          J.estado = "patrulla"; J.objetivo = -1; J.destino = null;
        }
      } else if (J.estado === "barre") {
        if (J.reloj <= 0) { J.estado = "patrulla"; J.destino = null; }
      }
      if (J.estado === "patrulla") {
        if (J.destino && dist(J.x, J.y, J.destino.x, J.destino.y) < C.ESPANTO_LLEGA) {
          J.destino = null;
          if (J.punto >= 0) J.visitas[J.punto] = N.t;
          const k = salaDe(J.x, J.y);
          if (k >= 0 && casa.salas[k].tipo !== "pasillo") {         // en un cuarto o en el patio: una vuelta entera mirando
            J.estado = "barre"; J.reloj = C.JUAN_BARRE;
            evento("barre", { espanto: "juan", sala: casa.salas[k].nombre });
          }
        }
        if (J.estado === "patrulla" && !J.destino) J.destino = rondaDeJuan();
      }
    }

    // --- Repetición: una foto por turno ---------------------------------------------------------------------------
    function cuadro() {
      N.cuadros.push([r2(N.t),
        E.map((e) => [r2(e.x), r2(e.y), e.modo, e.estado, salaDe(e.x, e.y), e.llave >= 0 ? 1 : 0, r2(e.aguante)]),
        [r2(L.x), r2(L.y), r2(T.atan2(L.hy, L.hx)), E_LLORONA.indexOf(L.pausa > 0 ? "pausa" : L.estado), salaDe(L.x, L.y), L.estado === "persigue" ? L.objetivo : (L.estado === "caza" ? L.quien : -1)],
        [r2(J.x), r2(J.y), r2(T.atan2(J.hy, J.hx)), E_JUAN.indexOf(J.pausa > 0 ? "pausa" : J.estado), salaDe(J.x, J.y), J.objetivo]]);
    }

    // --- Un paso de física ------------------------------------------------------------------------------------------
    N.paso = function () {
      if (N.terminada) return;
      if (N.pasos % C.CADA === 0) turno();
      N.pasos++; N.t = N.pasos * C.DT;

      for (const e of E) {
        if (!activo(e)) continue;
        if (e.espera > 0) e.espera -= C.DT;
        let modo = 0;
        if (e.estado === ESCONDIDO) e.tEscondido += C.DT;
        else if (e.orden && e.orden.mover) {
          modo = e.orden.modo;
          if (modo === 3 && e.agotado) modo = 2;                    // sin aguante no hay carrera…
          const d = mover(e, e.orden.tx, e.orden.ty, e.agotado && modo >= 1 ? Math.min(VEL[modo], C.VEL_AGOTADO) : VEL[modo]);   // …y agotado, también en sigilo, arrastra los pies
          if (d < 1e-7) modo = 0; else e.distancia += d;
        }
        e.modo = modo;
        if (modo > e.suena) e.suena = modo;
        if (modo === 3) { e.tCorriendo += C.DT; e.aguante -= C.DT / C.AGUANTE_CORRER; if (e.aguante <= 0) { e.aguante = 0; e.agotado = true; } }
        else {
          e.aguante = Math.min(1, e.aguante + C.DT / (modo === 2 ? C.AGUANTE_CAMINAR : C.AGUANTE_QUIETO));
          if (e.agotado && e.aguante >= C.AGUANTE_MINIMO) e.agotado = false;
        }
      }

      // La Llorona
      if (L.pausa > 0) L.pausa -= C.DT;
      else if (L.estado === "revisa") { L.reloj -= C.DT; if (L.reloj <= 0) terminaRevisa(); }
      else if (L.destino) irA(L, L.destino.x, L.destino.y, (L.estado === "vaga" ? C.LLORONA_VAGA : C.LLORONA_CAZA) * apuro());

      // Juan Machete
      if (J.pausa > 0) J.pausa -= C.DT;
      else if (J.estado === "busca" || J.estado === "barre") {      // gira mirando alrededor
        J.reloj -= C.DT;
        const g = J.estado === "busca" ? GIRO_BUSCA : GIRO_BARRE;
        const hx = J.hx * g[0] - J.hy * g[1], hy = J.hx * g[1] + J.hy * g[0];
        J.hx = hx; J.hy = hy;
      } else if (J.destino) {
        const hx = J.hx, hy = J.hy;
        const e = J.objetivo >= 0 ? E[J.objetivo] : null;
        // Persiguiendo va derecho si ya lo tiene al lado; si no, por el camino más corto.
        if (J.estado === "persigue" && J.mira && dist(J.x, J.y, J.destino.x, J.destino.y) < C.JUAN_CERCA) mover(J, J.destino.x, J.destino.y, C.JUAN_PERSIGUE * apuro());
        else irA(J, J.destino.x, J.destino.y, (J.estado === "persigue" ? C.JUAN_PERSIGUE : C.JUAN_PATRULLA) * apuro());
        // Mira a su presa si la ve; si no, hacia donde camina. La cabeza gira de a poco (no de golpe).
        let qx = J.hx, qy = J.hy;
        if (J.mira && e) { const d = dist(J.x, J.y, e.x, e.y); if (d > 1e-6) { qx = (e.x - J.x) / d; qy = (e.y - J.y) / d; } }
        let nx = hx + (qx - hx) * C.JUAN_CABEZA, ny = hy + (qy - hy) * C.JUAN_CABEZA;
        let n = Math.sqrt(nx * nx + ny * ny);
        if (n < 0.05) { nx = -hy; ny = hx; n = 1; }                 // media vuelta exacta: empieza a girar por un lado
        J.hx = nx / n; J.hy = ny / n;
      }

      // Capturas: cada espanto atrapa al que tenga más cerca dentro de su alcance.
      for (const s of [L, J]) {
        if (s.pausa > 0) continue;
        let m = -1, dm = 0;
        for (const e of E) {
          let alc;
          if (e.estado === LIBRE) alc = C.CAPTURA;
          else if (e.estado === ESCONDIDO && s === J && e.delatado) alc = C.JUAN_SACA;
          else continue;
          const d = dist(s.x, s.y, e.x, e.y);
          if (d <= alc && (m < 0 || d < dm || (d === dm && gana(e.i, m)))) { m = e.i; dm = d; }
        }
        if (m >= 0) atrapar(E[m], s);
      }

      // Fin de la noche
      if (N.pasos >= Math.round(C.DURACION / C.DT)) {
        const libres = E.filter(activo);
        for (const e of libres) { e.tFin = C.DURACION; e.puntos = C.PUNTOS_AMANECER; }
        evento("amanece", { libres: libres.map((e) => e.id) });
        cerrar();
      } else if (!E.some(activo)) {
        if (cola < 0) cola = Math.round(2 / C.DT);                  // dos segundos de cola para la repetición
        else if (--cola === 0) { evento("fin", {}); cerrar(); }
      }
    };
    function cerrar() { N.terminada = true; if (grabar) cuadro(); }

    N.jugarCompleta = function () { while (!N.terminada) N.paso(); return N.resumen(); };

    N.resumen = function () {
      const cuenta = {};
      for (const ev of N.eventos) cuenta[ev.tipo] = (cuenta[ev.tipo] || 0) + 1;
      return {
        version: VERSION, semilla, sal: sha256(sal), casa: casa.nombre, blindado, duracion: r3(N.t), llaves: llavesIniciales,
        exploradores: E.map((e) => ({
          id: e.id, nombre: e.nombre, entrada: e.entrada, desempate: puesto[e.i] + 1,
          resultado: e.estado === ESCAPO ? "escapo" : e.estado === ATRAPADO ? "atrapado" : (N.terminada ? "amanecer" : "jugando"),
          t: e.tFin, por: e.por, puntos: e.puntos, llave: e.llaveTomada, distancia: r2(e.distancia), escondido: r2(e.tEscondido),
          corriendo: r2(e.tCorriendo), turnos: e.turnos, fallos: e.fallos, error: e.error, errores: e.errores.slice(),
        })),
        capturas: { llorona: L.capturas, juan: J.capturas },
        eventos: cuenta,
      };
    };
    N.repeticion = function () {
      return {
        version: VERSION, semilla, casa: casa.nombre, turno: DT_TURNO, duracionNoche: C.DURACION, madrugada: C.MADRUGADA,
        claves: { modos: MODOS, estados: ESTADOS, llorona: E_LLORONA, juan: E_JUAN, salas: casa.salas.map((s) => s.nombre),
          cuadro: "[t, exploradores[[x, y, modo, estado, sala, llave, aguante]], llorona[x, y, ángulo, estado, sala, objetivo], juan[igual]]" },
        exploradores: E.map((e) => ({ id: e.id, nombre: e.nombre, color: e.color, entrada: e.entrada })),
        llaves: llavesIniciales, cuadros: N.cuadros, eventos: N.eventos, resumen: N.resumen(),
      };
    };
    // Para las pruebas y el visor.
    N.interno = { pared, choca, linea, campo, pasosEntre, salaDe, nombreSala, prioridad, vista, validar };
  }

  const API = { VERSION, C, MODOS, ESTADOS, ACCIONES, E_LLORONA, E_JUAN, PERMITIDOS, SAL_ENSAYO, Noche, compilar, blindar, revisar, calendario, filaDeDesempate,
    azar, barajar, ln, potencia, matesSeguras, sha256, semillaDe, ocultos, prohibidas, congelados: () => congelados };
  if (enNode) module.exports = API; else raiz.Espantos = API;
})(typeof window !== "undefined" ? window : globalThis);
