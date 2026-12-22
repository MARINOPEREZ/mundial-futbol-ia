// Reglas del ajedrez para el torneo del video 22 de MenteXYZ. Escritas desde cero, sin bibliotecas, con tablero 0x88.
// pruebas.js las comprueba con «perft» (cuántas posiciones hay a N jugadas) contra los números publicados.
// Casillas internas: fila * 16 + columna (a1 = 0, h1 = 7, a8 = 112). Piezas: blancas 1..6 (P C A T D R = P N B R Q K),
// negras 9..14 (8 + tipo). Jugadas internas: entero con origen, destino, coronación y marcas.
"use strict";
const PEON = 1, CABALLO = 2, ALFIL = 3, TORRE = 4, DAMA = 5, REY = 6, NEGRA = 8;
const LETRA = ".PNBRQK..pnbrqk";                       // pieza → letra (FEN, en inglés)
const DIR_C = [33, 31, 18, 14, -33, -31, -18, -14], DIR_A = [17, 15, -17, -15], DIR_T = [16, 1, -16, -1], DIR_R = DIR_A.concat(DIR_T);
const CAPTURA = 1, AL_PASO = 2, ENROQUE = 4, DOBLE = 8;
const MASCARA = new Int8Array(128).fill(15);           // derechos de enroque que sobreviven a tocar cada casilla
MASCARA[0] = 15 & ~2; MASCARA[7] = 15 & ~1; MASCARA[4] = 15 & ~3; MASCARA[112] = 15 & ~8; MASCARA[119] = 15 & ~4; MASCARA[116] = 15 & ~12;

function nombre(sq) { return "abcdefgh"[sq & 7] + ((sq >> 4) + 1); }
function casilla(t) {
  if (typeof t !== "string" || t.length !== 2) return -1;
  const f = t.charCodeAt(0) - 97, r = t.charCodeAt(1) - 49;
  return f < 0 || f > 7 || r < 0 || r > 7 ? -1 : r * 16 + f;
}
// Claves para reconocer posiciones repetidas (Zobrist, dos números de 32 bits; azar fijo).
const Z = (function () {
  let a = 20261221 >>> 0;
  const rnd = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return (t ^ (t >>> 14)) >>> 0; };
  const pieza1 = new Uint32Array(16 * 128), pieza2 = new Uint32Array(16 * 128), enr1 = new Uint32Array(16), enr2 = new Uint32Array(16), ep1 = new Uint32Array(8), ep2 = new Uint32Array(8);
  for (let i = 0; i < pieza1.length; i++) { pieza1[i] = rnd(); pieza2[i] = rnd(); }
  for (let i = 0; i < 16; i++) { enr1[i] = rnd(); enr2[i] = rnd(); }
  for (let i = 0; i < 8; i++) { ep1[i] = rnd(); ep2[i] = rnd(); }
  return { pieza1, pieza2, enr1, enr2, ep1, ep2, turno1: rnd(), turno2: rnd() };
})();

const INICIAL = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

class Posicion {
  constructor(fen) {
    this.b = new Int8Array(128);
    this.turno = 0; this.enroque = 0; this.ep = -1; this.medio = 0; this.numero = 1;
    this.rey = [-1, -1]; this.h1 = 0; this.h2 = 0;
    this.pila = [];                      // para deshacer
    this.k1 = []; this.k2 = [];          // claves de cada posición de la partida (para la triple repetición)
    if (fen !== null) this.ponerFEN(fen || INICIAL);
  }
  copia() {
    const p = new Posicion(null);
    p.b.set(this.b); p.turno = this.turno; p.enroque = this.enroque; p.ep = this.ep; p.medio = this.medio; p.numero = this.numero;
    p.rey = this.rey.slice(); p.h1 = this.h1; p.h2 = this.h2;
    const desde = Math.max(0, this.k1.length - this.medio - 1);          // solo importan desde la última captura o peón
    p.k1 = this.k1.slice(desde); p.k2 = this.k2.slice(desde);
    return p;
  }
  ponerFEN(fen) {
    const [tab, t, enr, ep, medio, num] = String(fen).trim().split(/\s+/);
    this.b.fill(0); this.rey = [-1, -1];
    let r = 7, f = 0;
    for (const c of tab) {
      if (c === "/") { r--; f = 0; continue; }
      if (c >= "1" && c <= "8") { f += +c; continue; }
      const i = LETRA.indexOf(c);
      if (i <= 0 || f > 7 || r < 0) throw new Error("FEN inválido: " + fen);
      this.b[r * 16 + f] = i;
      if ((i & 7) === REY) this.rey[i >> 3] = r * 16 + f;
      f++;
    }
    this.turno = t === "b" ? 1 : 0;
    this.enroque = (enr || "").indexOf("K") >= 0 ? 1 : 0;
    if ((enr || "").indexOf("Q") >= 0) this.enroque |= 2;
    if ((enr || "").indexOf("k") >= 0) this.enroque |= 4;
    if ((enr || "").indexOf("q") >= 0) this.enroque |= 8;
    this.ep = ep && ep !== "-" ? casilla(ep) : -1;
    this.medio = medio ? +medio : 0; this.numero = num ? +num : 1;
    this.pila = []; this.calcularClave(); this.k1 = [this.h1]; this.k2 = [this.h2];
  }
  // El al paso solo cuenta para repetir posiciones si de verdad se puede capturar.
  epUtil() {
    const e = this.ep;
    if (e < 0) return false;
    const peon = this.turno === 0 ? PEON : PEON | NEGRA, d = this.turno === 0 ? -16 : 16;
    for (const x of [d - 1, d + 1]) { const s = e + x; if (!(s & 0x88) && this.b[s] === peon) return true; }
    return false;
  }
  calcularClave() {
    let h1 = 0, h2 = 0;
    for (let s = 0; s < 128; s++) if (!(s & 0x88) && this.b[s]) { h1 ^= Z.pieza1[this.b[s] * 128 + s]; h2 ^= Z.pieza2[this.b[s] * 128 + s]; }
    h1 ^= Z.enr1[this.enroque]; h2 ^= Z.enr2[this.enroque];
    if (this.epUtil()) { h1 ^= Z.ep1[this.ep & 7]; h2 ^= Z.ep2[this.ep & 7]; }
    if (this.turno) { h1 ^= Z.turno1; h2 ^= Z.turno2; }
    this.h1 = h1 >>> 0; this.h2 = h2 >>> 0;
  }
  fen() {
    let s = "";
    for (let r = 7; r >= 0; r--) {
      let vacias = 0;
      for (let f = 0; f < 8; f++) {
        const p = this.b[r * 16 + f];
        if (!p) { vacias++; continue; }
        if (vacias) { s += vacias; vacias = 0; }
        s += LETRA[p];
      }
      if (vacias) s += vacias;
      if (r) s += "/";
    }
    let e = (this.enroque & 1 ? "K" : "") + (this.enroque & 2 ? "Q" : "") + (this.enroque & 4 ? "k" : "") + (this.enroque & 8 ? "q" : "");
    return s + " " + (this.turno ? "b" : "w") + " " + (e || "-") + " " + (this.ep >= 0 ? nombre(this.ep) : "-") + " " + this.medio + " " + this.numero;
  }
  atacada(sq, por) {                     // ¿la casilla sq está atacada por el color `por` (0 blancas, 1 negras)?
    const b = this.b, c = por ? NEGRA : 0;
    if (por === 0) { if ((!((sq - 15) & 0x88) && b[sq - 15] === PEON) || (!((sq - 17) & 0x88) && b[sq - 17] === PEON)) return true; }
    else if ((!((sq + 15) & 0x88) && b[sq + 15] === (PEON | NEGRA)) || (!((sq + 17) & 0x88) && b[sq + 17] === (PEON | NEGRA))) return true;
    for (let i = 0; i < 8; i++) { const t = sq + DIR_C[i]; if (!(t & 0x88) && b[t] === (CABALLO | c)) return true; }
    for (let i = 0; i < 8; i++) { const t = sq + DIR_R[i]; if (!(t & 0x88) && b[t] === (REY | c)) return true; }
    for (let i = 0; i < 4; i++) {
      const d = DIR_A[i];
      for (let t = sq + d; !(t & 0x88); t += d) { const p = b[t]; if (p) { if (p === (ALFIL | c) || p === (DAMA | c)) return true; break; } }
    }
    for (let i = 0; i < 4; i++) {
      const d = DIR_T[i];
      for (let t = sq + d; !(t & 0x88); t += d) { const p = b[t]; if (p) { if (p === (TORRE | c) || p === (DAMA | c)) return true; break; } }
    }
    return false;
  }
  enJaque() { return this.atacada(this.rey[this.turno], this.turno ^ 1); }
  generar(lista) {                       // jugadas posibles sin mirar si dejan al rey en jaque
    const b = this.b, yo = this.turno, c = yo ? NEGRA : 0;
    const agregar = (de, a, cor, marca) => lista.push(de | (a << 7) | (cor << 14) | (marca << 17));
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = b[s];
      if (!p || (p & NEGRA) !== c) continue;
      const tipo = p & 7;
      if (tipo === PEON) {
        const d = yo ? -16 : 16, fila = s >> 4, ultima = yo ? 0 : 7, inicio = yo ? 6 : 1;
        const t = s + d;
        if (!(t & 0x88) && !b[t]) {
          if (t >> 4 === ultima) { for (const k of [DAMA, TORRE, ALFIL, CABALLO]) agregar(s, t, k, 0); }
          else {
            agregar(s, t, 0, 0);
            if (fila === inicio && !b[t + d]) agregar(s, t + d, 0, DOBLE);
          }
        }
        for (const x of [d - 1, d + 1]) {
          const u = s + x;
          if (u & 0x88) continue;
          const q = b[u];
          if (q && (q & NEGRA) !== c) {
            if (u >> 4 === ultima) { for (const k of [DAMA, TORRE, ALFIL, CABALLO]) agregar(s, u, k, CAPTURA); }
            else agregar(s, u, 0, CAPTURA);
          } else if (u === this.ep) agregar(s, u, 0, CAPTURA | AL_PASO);
        }
      } else if (tipo === CABALLO || tipo === REY) {
        const dirs = tipo === CABALLO ? DIR_C : DIR_R;
        for (let i = 0; i < 8; i++) {
          const t = s + dirs[i];
          if (t & 0x88) continue;
          const q = b[t];
          if (!q) agregar(s, t, 0, 0); else if ((q & NEGRA) !== c) agregar(s, t, 0, CAPTURA);
        }
        if (tipo === REY) {
          const ene = yo ^ 1, base = yo ? 112 : 0, corto = yo ? 4 : 1, largo = yo ? 8 : 2;
          if (s === base + 4 && (this.enroque & (corto | largo))) {
            if ((this.enroque & corto) && !b[base + 5] && !b[base + 6] && b[base + 7] === (TORRE | c) &&
                !this.atacada(base + 4, ene) && !this.atacada(base + 5, ene) && !this.atacada(base + 6, ene)) agregar(s, base + 6, 0, ENROQUE);
            if ((this.enroque & largo) && !b[base + 3] && !b[base + 2] && !b[base + 1] && b[base] === (TORRE | c) &&
                !this.atacada(base + 4, ene) && !this.atacada(base + 3, ene) && !this.atacada(base + 2, ene)) agregar(s, base + 2, 0, ENROQUE);
          }
        }
      } else {
        const dirs = tipo === ALFIL ? DIR_A : tipo === TORRE ? DIR_T : DIR_R;
        for (let i = 0; i < dirs.length; i++) {
          const d = dirs[i];
          for (let t = s + d; !(t & 0x88); t += d) {
            const q = b[t];
            if (!q) { agregar(s, t, 0, 0); continue; }
            if ((q & NEGRA) !== c) agregar(s, t, 0, CAPTURA);
            break;
          }
        }
      }
    }
    return lista;
  }
  hacer(m) {
    const b = this.b, de = m & 127, a = (m >> 7) & 127, cor = (m >> 14) & 7, marca = m >> 17;
    const p = b[de], c = p & NEGRA, yo = this.turno;
    let sqCap = a, cap = b[a];
    if (marca & AL_PASO) { sqCap = a + (yo ? 16 : -16); cap = b[sqCap]; }
    this.pila.push([m, cap, this.enroque, this.ep, this.medio, this.h1, this.h2]);
    let h1 = this.h1, h2 = this.h2;
    if (this.epUtil()) { h1 ^= Z.ep1[this.ep & 7]; h2 ^= Z.ep2[this.ep & 7]; }
    h1 ^= Z.enr1[this.enroque]; h2 ^= Z.enr2[this.enroque];
    h1 ^= Z.pieza1[p * 128 + de]; h2 ^= Z.pieza2[p * 128 + de];
    if (cap) { h1 ^= Z.pieza1[cap * 128 + sqCap]; h2 ^= Z.pieza2[cap * 128 + sqCap]; b[sqCap] = 0; }
    const nueva = cor ? (cor | c) : p;
    b[a] = nueva; b[de] = 0;
    h1 ^= Z.pieza1[nueva * 128 + a]; h2 ^= Z.pieza2[nueva * 128 + a];
    if (marca & ENROQUE) {
      const base = yo ? 112 : 0, torre = TORRE | c;
      const [td, ta] = a === base + 6 ? [base + 7, base + 5] : [base, base + 3];
      b[td] = 0; b[ta] = torre;
      h1 ^= Z.pieza1[torre * 128 + td] ^ Z.pieza1[torre * 128 + ta]; h2 ^= Z.pieza2[torre * 128 + td] ^ Z.pieza2[torre * 128 + ta];
    }
    if ((p & 7) === REY) this.rey[yo] = a;
    this.enroque &= MASCARA[de] & MASCARA[a];
    h1 ^= Z.enr1[this.enroque]; h2 ^= Z.enr2[this.enroque];
    this.ep = marca & DOBLE ? (de + a) >> 1 : -1;
    this.medio = (p & 7) === PEON || cap ? 0 : this.medio + 1;
    if (yo) this.numero++;
    this.turno = yo ^ 1;
    h1 ^= Z.turno1; h2 ^= Z.turno2;
    if (this.epUtil()) { h1 ^= Z.ep1[this.ep & 7]; h2 ^= Z.ep2[this.ep & 7]; }
    this.h1 = h1 >>> 0; this.h2 = h2 >>> 0;
    this.k1.push(this.h1); this.k2.push(this.h2);
  }
  deshacer() {
    const u = this.pila.pop();
    if (!u) return false;
    const [m, cap, enr, ep, medio, h1, h2] = u;
    const b = this.b, de = m & 127, a = (m >> 7) & 127, cor = (m >> 14) & 7, marca = m >> 17;
    this.turno ^= 1;
    const yo = this.turno, c = yo ? NEGRA : 0;
    const p = cor ? (PEON | c) : b[a];
    b[de] = p; b[a] = 0;
    if (marca & AL_PASO) b[a + (yo ? 16 : -16)] = cap; else if (cap) b[a] = cap;
    if (marca & ENROQUE) {
      const base = yo ? 112 : 0;
      const [td, ta] = a === base + 6 ? [base + 7, base + 5] : [base, base + 3];
      b[td] = TORRE | c; b[ta] = 0;
    }
    if ((p & 7) === REY) this.rey[yo] = de;
    if (yo) this.numero--;
    this.enroque = enr; this.ep = ep; this.medio = medio; this.h1 = h1; this.h2 = h2;
    this.k1.pop(); this.k2.pop();
    return true;
  }
  legales() {
    const todas = this.generar([]), buenas = [], yo = this.turno;
    for (const m of todas) {
      this.hacer(m);
      if (!this.atacada(this.rey[yo], yo ^ 1)) buenas.push(m);
      this.deshacer();
    }
    return buenas;
  }
  repeticiones() {                       // cuántas veces ha aparecido la posición actual (contando esta)
    let n = 0;
    const L = this.k1.length;
    for (let i = L - 1; i >= 0 && i >= L - 1 - this.medio; i -= 2) if (this.k1[i] === this.h1 && this.k2[i] === this.h2) n++;
    return n;
  }
  materialInsuficiente() {               // nadie puede dar mate: rey solo, o rey y una pieza menor, o alfiles del mismo color
    let menores = 0, alfilClaro = 0, alfilOscuro = 0;
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) { s += 7; continue; }
      const t = this.b[s] & 7;
      if (t === PEON || t === TORRE || t === DAMA) return false;
      if (t === CABALLO) menores++;
      if (t === ALFIL) { menores++; if (((s >> 4) + (s & 7)) & 1) alfilClaro++; else alfilOscuro++; }
    }
    if (menores <= 1) return true;
    return menores === alfilClaro + alfilOscuro && (alfilClaro === 0 || alfilOscuro === 0);
  }
  puedeDarMate(color) {                  // para la caída de bandera: ¿le queda a `color` material para dar mate?
    let menores = 0;
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = this.b[s];
      if (!p || ((p & NEGRA) ? 1 : 0) !== color) continue;
      const t = p & 7;
      if (t === PEON || t === TORRE || t === DAMA) return true;
      if (t === CABALLO || t === ALFIL) menores++;
    }
    return menores >= 2;
  }
  // Fin de la partida (sin contar el reloj): null si sigue; si no, { resultado, motivo }.
  fin(legales) {
    const l = legales || this.legales();
    if (!l.length) return this.enJaque() ? { resultado: this.turno ? "1-0" : "0-1", motivo: "jaque mate" } : { resultado: "1/2-1/2", motivo: "rey ahogado" };
    if (this.materialInsuficiente()) return { resultado: "1/2-1/2", motivo: "material insuficiente" };
    if (this.repeticiones() >= 3) return { resultado: "1/2-1/2", motivo: "triple repetición" };
    if (this.medio >= 100) return { resultado: "1/2-1/2", motivo: "regla de las 50 jugadas" };
    return null;
  }
  uci(m) { return nombre(m & 127) + nombre((m >> 7) & 127) + (((m >> 14) & 7) ? "  nbrq"[(m >> 14) & 7] : ""); }
  // Lee una jugada en UCI («e2e4», «e7e8q») o en notación algebraica en inglés («Nf3», «exd5», «O-O»). Devuelve la
  // jugada interna o -1. Una coronación sin letra corona dama.
  leer(texto, legales) {
    if (typeof texto !== "string") return -1;
    const l = legales || this.legales();
    const t = texto.trim();
    const u = /^([a-h][1-8])-?([a-h][1-8])=?([qrbnQRBN])?$/.exec(t);
    if (u) {
      const de = casilla(u[1]), a = casilla(u[2]), cor = u[3] ? " pnbrqk".indexOf(u[3].toLowerCase()) : 0;
      let sinLetra = -1;
      for (const m of l) {
        if ((m & 127) !== de || ((m >> 7) & 127) !== a) continue;
        const k = (m >> 14) & 7;
        if (k === cor) return m;
        if (!cor && k === DAMA) sinLetra = m;
      }
      return sinLetra;
    }
    const limpio = t.replace(/[+#!?]+$/, "").replace(/0/g, "O");
    for (const m of l) if (this.san(m, l).replace(/[+#]$/, "") === limpio) return m;
    return -1;
  }
  san(m, legales) {
    const de = m & 127, a = (m >> 7) & 127, cor = (m >> 14) & 7, marca = m >> 17, tipo = this.b[de] & 7;
    let s;
    if (marca & ENROQUE) s = (a & 7) === 6 ? "O-O" : "O-O-O";
    else if (tipo === PEON) {
      s = (marca & CAPTURA ? "abcdefgh"[de & 7] + "x" : "") + nombre(a) + (cor ? "=" + "  NBRQ"[cor] : "");
    } else {
      s = " PNBRQK"[tipo];
      const l = legales || this.legales();
      let otras = 0, mismaCol = 0, mismaFila = 0;
      for (const n of l) {
        if (n === m || ((n >> 7) & 127) !== a || (this.b[n & 127] & 7) !== tipo) continue;
        otras++;
        if (((n & 127) & 7) === (de & 7)) mismaCol++;
        if (((n & 127) >> 4) === (de >> 4)) mismaFila++;
      }
      if (otras) s += !mismaCol ? "abcdefgh"[de & 7] : !mismaFila ? String((de >> 4) + 1) : nombre(de);
      s += (marca & CAPTURA ? "x" : "") + nombre(a);
    }
    this.hacer(m);
    if (this.enJaque()) s += this.legales().length ? "+" : "#";
    this.deshacer();
    return s;
  }
  perft(d) {
    if (d === 0) return 1;
    const l = this.generar([]), yo = this.turno;
    let n = 0;
    for (const m of l) {
      this.hacer(m);
      if (!this.atacada(this.rey[yo], yo ^ 1)) n += this.perft(d - 1);
      this.deshacer();
    }
    return n;
  }
}

module.exports = { Posicion, INICIAL, nombre, casilla, LETRA, PEON, CABALLO, ALFIL, TORRE, DAMA, REY, NEGRA };
