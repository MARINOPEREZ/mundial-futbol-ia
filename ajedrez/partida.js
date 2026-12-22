// Árbitro de UNA partida relámpago 3+0 entre dos códigos (video 22 de MenteXYZ).
// EL RELOJ: cada jugador empieza con 180 s y no hay incremento. El tiempo NO se mide con el reloj de la máquina (cambia
// con la carga del equipo y el torneo no se podría repetir): se mide en «nodos», las posiciones que el código analiza
// con la posición que le da el motor. Cada llamada a jugadas(), mover() o estado() es un nodo; 1.000 nodos = 1 segundo
// de reloj, y cada jugada cuesta además 0,1 s fijos. Así la misma partida da el mismo resultado en cualquier computador.
// Límite de seguridad (para que nadie calcule por fuera del motor sin pagar reloj): ver topeReal. Un ciclo sin fin lo
// corta torneo.js desde fuera (la partida corre en un hilo aparte).
"use strict";
const A = require("./ajedrez.js");
const S = require("./aislar.js");
const RELOJ = Object.freeze({ INICIAL: 180, NODOS_POR_SEGUNDO: 1000, BASE: 0.1, TOPE_FIJO_MS: 250, TOPE_POR_SEGUNDO_MS: 100, TOPE_PRIMERA_MS: 1000 });
// Tope real de una jugada: 0,25 s + 0,1 s por cada segundo de reloj que cobró (+1 s en la primera de cada jugador). Las
// jugadas normales tardan unos 11 ms reales por segundo de reloj (medido el 21-dic): el tope deja un margen de 9 veces.
const topeReal = (cobrado, primera) => RELOJ.TOPE_FIJO_MS + RELOJ.TOPE_POR_SEGUNDO_MS * cobrado + (primera ? RELOJ.TOPE_PRIMERA_MS : 0);
const ahora = () => Number(process.hrtime.bigint() / 1000n) / 1000;     // ms reales (solo para el informe)

class SinTiempo extends Error {}

// La posición que recibe el código de una IA: una COPIA de la de la partida (lo que haga con ella no toca el tablero
// real), con métodos que cuentan los nodos. El contador vive en un cierre: el código no lo alcanza.
function vista(pos, cuenta) {
  const base = pos.pila.length;                       // no se puede deshacer más atrás de la posición real
  const cache = [];                                    // jugadas legales ya calculadas, por profundidad
  const legales = () => {
    const d = pos.pila.length, c = cache[d];
    if (c && c.h1 === pos.h1 && c.h2 === pos.h2) return c;
    const l = pos.legales(), u = l.map((m) => pos.uci(m)), mapa = new Map();
    for (let i = 0; i < l.length; i++) mapa.set(u[i], l[i]);
    return (cache[d] = { h1: pos.h1, h2: pos.h2, l, u, mapa });
  };
  const gasta = () => { if (++cuenta.nodos > cuenta.limite) throw new SinTiempo("Se te acabó el tiempo"); };
  const color = (t) => (t === "negras" || t === "b" || t === 1 ? 1 : 0);
  return Object.freeze({
    turno: () => (pos.turno ? "negras" : "blancas"),
    jugadas: () => { gasta(); return legales().u.slice(); },
    mover: (j) => {
      gasta();
      const c = legales();
      let m = c.mapa.get(typeof j === "string" ? j.trim().toLowerCase() : j);
      if (m === undefined) { m = pos.leer(j, c.l); if (m < 0) return false; }
      pos.hacer(m);
      return true;
    },
    deshacer: () => (pos.pila.length > base ? pos.deshacer() : false),
    jaque: () => pos.enJaque(),
    estado: () => {
      gasta();
      const f = pos.fin(legales().l);
      return !f ? "jugando" : f.motivo === "jaque mate" ? "mate" : f.motivo === "rey ahogado" ? "ahogado" : "tablas";
    },
    pieza: (c) => { const s = A.casilla(c); return s < 0 ? "" : pos.b[s] ? A.LETRA[pos.b[s]] : ""; },
    tablero: () => { const t = new Array(64); for (let i = 0; i < 64; i++) { const p = pos.b[(i >> 3) * 16 + (i & 7)]; t[i] = p ? A.LETRA[p] : ""; } return t; },
    fen: () => pos.fen(),
    captura: (j) => {
      if (typeof j !== "string" || j.length < 4) return "";
      const de = A.casilla(j.slice(0, 2)), a = A.casilla(j.slice(2, 4));
      if (de < 0 || a < 0 || !pos.b[de]) return "";
      if (pos.b[a]) return A.LETRA[pos.b[a]];
      if ((pos.b[de] & 7) === A.PEON && (de & 7) !== (a & 7) && a === pos.ep) return pos.turno ? "P" : "p";
      return "";
    },
    atacada: (c, por) => { const s = A.casilla(c); return s >= 0 && pos.atacada(s, color(por)); },
  });
}

// Juega una partida completa. codigos = [blancas, negras] (texto); opciones: { semilla, tiempos: [180, 180],
// inicio: [jugadas UCI ya hechas, p. ej. una apertura], empateGanaNegras (Armagedón), alAvanzar(evento) }. Devuelve { resultado, motivo, jugadas: [...], nombres, fen }.
function jugar(codigos, opciones) {
  opciones = opciones || {};
  const semilla = opciones.semilla >>> 0;
  const tiempos = (opciones.tiempos || [RELOJ.INICIAL, RELOJ.INICIAL]).slice();
  const aviso = opciones.alAvanzar || (() => {});
  const pos = new A.Posicion(opciones.fen || undefined);
  const jugadores = [], jugadas = [];
  let fin = null;
  for (let c = 0; c < 2; c++) {
    try { jugadores.push(S.compilar(codigos[c], (semilla ^ (c ? 0x9E3779B9 : 0)) >>> 0)); }
    catch (e) { jugadores.push(null); if (!fin) fin = { resultado: c ? "1-0" : "0-1", motivo: (c ? "las negras" : "las blancas") + " no compilan: " + String(e && e.message || e).slice(0, 160), perdedor: c }; }
  }
  if (fin && !jugadores[0] && !jugadores[1]) fin = { resultado: "0-0", motivo: "ninguno compila", perdedor: -1 };
  const historial = [];
  for (const j of opciones.inicio || []) {
    const m = pos.leer(j);
    if (m < 0) throw new Error("apertura imposible: " + j);
    jugadas.push({ uci: pos.uci(m), san: pos.san(m), color: pos.turno, apertura: true, reloj: tiempos[pos.turno], nodos: 0, ms: 0 });
    pos.hacer(m); historial.push(j);
  }
  const primera = [true, true];
  while (!fin) {
    const legales = pos.legales();
    fin = pos.fin(legales);
    if (fin) break;
    const yo = pos.turno, quedan = tiempos[yo];
    const cuenta = { nodos: 0, limite: Math.floor((quedan - RELOJ.BASE) * RELOJ.NODOS_POR_SEGUNDO) };
    const gastado = () => RELOJ.BASE + cuenta.nodos / RELOJ.NODOS_POR_SEGUNDO;
    const partida = Object.freeze({
      posicion: vista(pos.copia(), cuenta),
      color: yo ? "negras" : "blancas",
      tiempo: () => Math.max(0, quedan - gastado()),
      tiempoRival: tiempos[yo ^ 1],
      historial: Object.freeze(historial.slice()),
      jugada: pos.numero,
    });
    aviso({ tipo: "piensa", color: yo, numero: jugadas.length });
    let r, error = null;
    const t0 = ahora();
    if (cuenta.limite < 0) error = new SinTiempo("sin tiempo");
    else { try { r = jugadores[yo].jugar(partida); } catch (e) { error = e; } }
    const ms = ahora() - t0;
    aviso({ tipo: "pensó", color: yo, numero: jugadas.length });
    const lento = !(error instanceof SinTiempo) && ms > topeReal(gastado(), primera[yo]);
    primera[yo] = false;
    const sinTiempo = error instanceof SinTiempo || cuenta.nodos > cuenta.limite || lento;
    if (sinTiempo) {
      tiempos[yo] = 0;
      const quien = (lento ? "pasó el tope real de tiempo de una jugada (" + Math.round(ms) + " ms): pierden por tiempo las " : "se le cayó la bandera a las ") + (yo ? "negras" : "blancas");
      fin = pos.puedeDarMate(yo ^ 1) ? { resultado: yo ? "1-0" : "0-1", motivo: quien, perdedor: yo }
        : { resultado: "1/2-1/2", motivo: quien + ", pero el rival no tiene material para dar mate", perdedor: -1 };
      jugadas.push({ bandera: true, lento, color: yo, nodos: cuenta.nodos, ms: Math.round(ms) });
      break;
    }
    if (error) {
      fin = { resultado: yo ? "1-0" : "0-1", motivo: "el código de las " + (yo ? "negras" : "blancas") + " dio un error: " + String(error && error.message || error).slice(0, 160), perdedor: yo };
      jugadas.push({ error: true, color: yo, nodos: cuenta.nodos, ms: Math.round(ms) });
      break;
    }
    const m = pos.leer(typeof r === "string" ? r : "", legales);
    if (m < 0) {
      let txt; try { txt = JSON.stringify(r); } catch (x) { txt = String(typeof r); }
      fin = { resultado: yo ? "1-0" : "0-1", motivo: "las " + (yo ? "negras" : "blancas") + " devolvieron una jugada ilegal: " + String(txt).slice(0, 60), perdedor: yo };
      jugadas.push({ ilegal: true, color: yo, devolvio: String(txt).slice(0, 60), nodos: cuenta.nodos, ms: Math.round(ms) });
      break;
    }
    const san = pos.san(m, legales), uci = pos.uci(m);
    tiempos[yo] = Math.max(0, Math.round((quedan - gastado()) * 1000) / 1000);
    pos.hacer(m);
    historial.push(uci);
    jugadas.push({ uci, san, color: yo, reloj: tiempos[yo], nodos: cuenta.nodos, ms: Math.round(ms * 10) / 10 });
    aviso({ tipo: "jugada", registro: jugadas[jugadas.length - 1] });
  }
  if (opciones.empateGanaNegras && fin.resultado === "1/2-1/2") fin = { resultado: "0-1", motivo: fin.motivo + " (Armagedón: el empate lo ganan las negras)", perdedor: 0 };
  return {
    resultado: fin.resultado, motivo: fin.motivo, perdedor: fin.perdedor === undefined ? null : fin.perdedor,
    nombres: jugadores.map((j) => (j ? j.nombre : "")), jugadas, fen: pos.fen(), tiempos,
  };
}

// PGN (para Lichess o cualquier programa de ajedrez), con el reloj de cada jugada.
function pgn(p, cab) {
  const reloj = (s) => { s = Math.max(0, Math.round(s)); return "0:" + String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); };
  const h = Object.assign({ Event: "Torneo relámpago de IA (MenteXYZ)", Site: "Simulador de MenteXYZ", Date: "????.??.??", Round: "?", White: "?", Black: "?" }, cab || {});
  h.Result = p.resultado === "0-0" ? "*" : p.resultado; h.TimeControl = "180"; h.Termination = p.motivo;
  let s = Object.keys(h).map((k) => `[${k} "${String(h[k]).replace(/"/g, "'")}"]`).join("\n") + "\n\n";
  let n = 1, linea = "";
  for (const j of p.jugadas) {
    if (!j.san) continue;
    const pieza = (j.color === 0 ? n + ". " : (linea === "" && s.endsWith("\n\n") ? n + "... " : "")) + j.san + " {[%clk " + reloj(j.reloj) + "]} ";
    if (j.color === 1) n++;
    if ((linea + pieza).length > 90) { s += linea.trimEnd() + "\n"; linea = ""; }
    linea += pieza;
  }
  return s + linea + h.Result + "\n";
}

module.exports = { jugar, pgn, vista, RELOJ, SinTiempo };
