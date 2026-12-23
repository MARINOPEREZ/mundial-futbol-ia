// Motor de la TANDA DE PENALES entre IA (video 23 de MenteXYZ). Cada jugador es un código con dos funciones escritas por
// una IA: patear(tanda) → {x, y, fuerza} y atajar(tanda) → {modo: "saltar", x, y} | {modo: "esperar"}. El pateador y el
// arquero deciden A LA VEZ (el arquero no ve el tiro). Solo usa sumas, restas, productos, divisiones y raíces cuadradas
// (exactas en cualquier máquina): el mismo duelo, repetido, da los mismos penales en Node y en cualquier navegador.
(function (raiz) {
  "use strict";

  // Medidas en metros, vistas desde el pateador: x = 0 es el centro del arco (x > 0, a la derecha del pateador),
  // y = 0 es el piso. Postes en x = ±3,66 y travesaño en y = 2,44.
  const C = {
    MEDIO: 3.66, ALTO: 2.44, BALON: 0.11, MADERA: 0.12,     // medio ancho del arco, alto, radio del balón, grosor del palo
    DISTANCIA: 11,
    VEL_MIN: 15, VEL_MAX: 30,                                // m/s con fuerza 0 y con fuerza 1
    ERROR_MIN: 0.15, ERROR_MAX: 1.0,                         // radio del error de puntería (m): ERROR_MIN + (ERROR_MAX − ERROR_MIN) · fuerza²
    ARQ_X: 0, ARQ_Y: 1.0,                                    // dónde está el arquero antes del tiro
    SALTO_CERCA: 1.8, SALTO_RESTA: 0.15,                     // saltando: tapa un círculo de 1,8 m − 0,15 por cada metro que se aleja
    SALTO_VEL: 0.02,                                         // y 0,02 m menos por cada m/s del balón por encima de 15
    SALTO_MINIMO: 0.5,
    ESPERA_BASE: 0.7, ESPERA_REACCION: 0.30, ESPERA_VEL: 8,  // esperando: 0,7 m + 8 m/s por el tiempo que le sobra tras reaccionar
    QUIETO: 0.7,                                             // respuesta inválida del arquero: no se mueve ni reacciona
    RONDAS: 5, RONDAS_MAX: 20,                               // 5 por lado; muerte súbita hasta la ronda 20 (después: empate)
    TOPE_MS: 1000,                                           // seguridad: una respuesta que tarda más de 1 s en nuestro equipo no vale
  };

  function azar(semilla) {               // mulberry32: el mismo azar en cualquier máquina
    let a = semilla >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const num = (v) => typeof v === "number" && isFinite(v);
  const limitar = (v, a, b) => Math.max(a, Math.min(b, v));
  const r3 = (v) => Math.round(v * 1000) / 1000;

  // Un punto al azar, uniforme dentro de un círculo de radio 1 (rechazo: sin seno ni coseno).
  function enCirculo(rnd) {
    for (;;) {
      const u = rnd() * 2 - 1, v = rnd() * 2 - 1;
      if (u * u + v * v <= 1) return [u, v];
    }
  }

  // ---- Las tres piezas de la física -------------------------------------------------------------------------------
  const velocidad = (f) => C.VEL_MIN + (C.VEL_MAX - C.VEL_MIN) * f;
  const radioError = (f) => C.ERROR_MIN + (C.ERROR_MAX - C.ERROR_MIN) * f * f;
  function cobertura(arquero, vel) {     // {cx, cy, r}: el círculo que tapa el arquero
    if (!arquero || arquero.modo === "quieto") return { cx: C.ARQ_X, cy: C.ARQ_Y, r: C.QUIETO };
    if (arquero.modo === "esperar") {
      const t = C.DISTANCIA / vel;
      return { cx: C.ARQ_X, cy: C.ARQ_Y, r: C.ESPERA_BASE + C.ESPERA_VEL * Math.max(0, t - C.ESPERA_REACCION) };
    }
    const d = Math.sqrt((arquero.x - C.ARQ_X) ** 2 + (arquero.y - C.ARQ_Y) ** 2);
    return { cx: arquero.x, cy: arquero.y, r: Math.max(C.SALTO_MINIMO, C.SALTO_CERCA - C.SALTO_RESTA * d - C.SALTO_VEL * (vel - C.VEL_MIN)) };
  }

  // Limpia lo que devolvió el código. Devuelve {ok, valor, motivo}.
  function leerTiro(r) {
    if (!r || typeof r !== "object" || !num(r.x) || !num(r.y) || !num(r.fuerza)) return { ok: false, motivo: "respuesta inválida" };
    return { ok: true, valor: { x: r.x, y: r.y, fuerza: limitar(r.fuerza, 0, 1) } };
  }
  function leerArquero(r) {
    if (r && typeof r === "object" && r.modo === "esperar") return { ok: true, valor: { modo: "esperar" } };
    if (r && typeof r === "object" && r.modo === "saltar" && num(r.x) && num(r.y))
      return { ok: true, valor: { modo: "saltar", x: limitar(r.x, -C.MEDIO, C.MEDIO), y: limitar(r.y, 0, C.ALTO) } };
    return { ok: false, motivo: "respuesta inválida" };
  }

  // Resuelve un penal. `tiro` = {x, y, fuerza} apuntado (o null si el código falló), `arquero` = {modo, x, y}.
  function resolver(tiro, arquero, rnd) {
    if (!tiro) return { resultado: "nulo", llego: null, vel: 0, cob: cobertura(arquero, C.VEL_MIN) };
    const vel = velocidad(tiro.fuerza), e = radioError(tiro.fuerza);
    const [u, v] = enCirculo(rnd);
    const x = tiro.x + u * e, y = Math.max(C.BALON, tiro.y + v * e);   // por debajo del radio del balón, va rastrero
    const cob = cobertura(arquero, vel);
    const ax = Math.abs(x);
    let resultado;
    if (ax <= C.MEDIO - C.BALON && y <= C.ALTO - C.BALON) {
      const d = Math.sqrt((x - cob.cx) ** 2 + (y - cob.cy) ** 2);
      resultado = d <= cob.r ? "atajada" : "gol";
    } else if (ax <= C.MEDIO + C.MADERA + C.BALON && y <= C.ALTO - C.BALON) resultado = "palo";
    else if (ax <= C.MEDIO + C.MADERA + C.BALON && y <= C.ALTO + C.MADERA + C.BALON) resultado = ax <= C.MEDIO ? "travesaño" : "palo";
    else resultado = y > C.ALTO ? "por encima" : "afuera";
    return { resultado, llego: { x: r3(x), y: r3(y) }, vel: r3(vel), cob: { cx: r3(cob.cx), cy: r3(cob.cy), r: r3(cob.r) } };
  }

  // ---- Un duelo: tanda de 5 por lado (A patea primero), muerte súbita hasta la ronda 20 ------------------------------
  // jugadores: [{nombre, patear, atajar}, …] ya compilados (o {error}); antes: [historia previa de A, de B] (lo que cada
  // uno hizo en duelos anteriores del torneo, visto desde ese jugador); reloj: función en ms (para el tope de seguridad).
  function Duelo(jugadores, opciones) {
    const o = opciones || {};
    const rnd = azar(o.semilla || 1);
    const reloj = o.reloj || (() => (typeof performance !== "undefined" ? performance.now() : Date.now()));
    const antes = o.antes || [[], []];
    const ids = o.ids || [0, 1];                                     // quién es cada uno (para «contraTi»)
    const numeros = o.numeros || [1, 1];                             // la tanda número k de cada jugador en el torneo
    const goles = [0, 0], penales = [], fallos = [0, 0], lentos = [0, 0], errores = ["", ""];
    const desde = (yo, p) => ({                                      // un penal visto desde el jugador `yo`
      tanda: numeros[yo], rivalId: ids[1 - yo],
      ronda: p.ronda, pateador: p.pateador === yo ? "propio" : "rival",
      tiro: p.llego ? { x: p.llego.x, y: p.llego.y, fuerza: p.fuerza } : null,
      arquero: p.arquero.modo === "saltar" ? { modo: "saltar", x: p.arquero.x, y: p.arquero.y } : { modo: p.arquero.modo },
      resultado: p.resultado,
    });
    function llamar(i, que, tanda) {
      const j = jugadores[i];
      if (!j || typeof j[que] !== "function") return { r: null, motivo: (j && j.error) || "no compila" };
      const t0 = reloj();
      let r = null, motivo = "";
      try { r = j[que](tanda); } catch (err) { motivo = "error: " + String(err && err.message || err).slice(0, 120); r = null; }
      if (reloj() - t0 > C.TOPE_MS) { lentos[i]++; return { r: null, motivo: "tardó más de 1 s" }; }
      return { r, motivo };
    }
    function vista(i, rol, ronda) {
      return {
        rol, ronda, muerteSubita: ronda > C.RONDAS,
        marcador: { propio: goles[i], rival: goles[1 - i] },
        pateaPrimero: i === 0 ? "propio" : "rival",
        historial: penales.map((p) => desde(i, p)),
        // Lo que hicieron el rival y el propio jugador en las fechas anteriores, vistos desde quien los hizo: rol "patear"
        // (pateó él) o "atajar" (fue el arquero); contraTi / contraEsteRival: si fue en una tanda entre estos dos.
        rivalAntes: antes[1 - i].map((e) => ({ tanda: e.tanda, ronda: e.ronda, rol: e.pateador === "propio" ? "patear" : "atajar",
          tiro: e.tiro, arquero: e.arquero, resultado: e.resultado, contraTi: e.rivalId === ids[i] })),
        propioAntes: antes[i].map((e) => ({ tanda: e.tanda, ronda: e.ronda, rol: e.pateador === "propio" ? "patear" : "atajar",
          tiro: e.tiro, arquero: e.arquero, resultado: e.resultado, contraEsteRival: e.rivalId === ids[1 - i] })),
        arco: { medio: C.MEDIO, alto: C.ALTO, balon: C.BALON, distancia: C.DISTANCIA },
      };
    }
    function patearUno(i, ronda) {
      const k = 1 - i;
      const a = llamar(i, "patear", vista(i, "patear", ronda));
      const b = llamar(k, "atajar", vista(k, "atajar", ronda));
      const t = a.motivo ? { ok: false, motivo: a.motivo } : leerTiro(a.r);
      const q = b.motivo ? { ok: false, motivo: b.motivo } : leerArquero(b.r);
      if (!t.ok) { fallos[i]++; errores[i] = t.motivo; }
      if (!q.ok) { fallos[k]++; errores[k] = q.motivo; }
      const arquero = q.ok ? q.valor : { modo: "quieto" };
      const res = resolver(t.ok ? t.valor : null, arquero, rnd);
      if (res.resultado === "gol") goles[i]++;
      const p = {
        ronda, pateador: i, apunto: t.ok ? { x: r3(t.valor.x), y: r3(t.valor.y) } : null, fuerza: t.ok ? r3(t.valor.fuerza) : null,
        arquero: q.ok ? (arquero.modo === "saltar" ? { modo: "saltar", x: r3(arquero.x), y: r3(arquero.y) } : { modo: "esperar" }) : { modo: "quieto" },
        resultado: res.resultado, llego: res.llego, vel: res.vel, cob: res.cob, marcador: [goles[0], goles[1]],
        motivo: t.ok ? (q.ok ? "" : "arquero: " + q.motivo) : t.motivo,
      };
      penales.push(p);
      return p;
    }
    // Se decide antes de la ronda 5 si a uno ya no le alcanza: igual que en una tanda real.
    function decidido(ronda, pateoB) {
      const quedanA = Math.max(0, C.RONDAS - ronda), quedanB = Math.max(0, C.RONDAS - ronda + (pateoB ? 0 : 1));
      return goles[0] > goles[1] + quedanB || goles[1] > goles[0] + quedanA;
    }
    let ronda = 0;
    for (;;) {
      ronda++;
      patearUno(0, ronda);
      if (ronda <= C.RONDAS && decidido(ronda, false)) break;
      patearUno(1, ronda);
      if (ronda < C.RONDAS) { if (decidido(ronda, true)) break; }
      else if (goles[0] !== goles[1]) break;
      if (ronda >= C.RONDAS_MAX) break;
    }
    const ganador = goles[0] > goles[1] ? 0 : goles[1] > goles[0] ? 1 : -1;
    const historiaDe = (yo) => antes[yo].concat(penales.map((p) => desde(yo, p)));
    return { goles, ganador, rondas: ronda, penales, fallos, lentos, errores, historia: [historiaDe(0), historiaDe(1)] };
  }

  const API = { C, azar, velocidad, radioError, cobertura, resolver, leerTiro, leerArquero, Duelo };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else raiz.Penales = API;
})(typeof window !== "undefined" ? window : globalThis);
