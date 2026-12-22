const NOMBRE = "Gambito de Nodos";

const MATE = 100000, UMBRAL = 90000, FIN = {};
const VAL = { p: 100, n: 320, b: 335, r: 500, q: 950, k: 0 };
const CAS = [];
for (let i = 0; i < 64; i++) CAS.push("abcdefgh"[i & 7] + ((i >> 3) + 1));

// Tablas vistas desde blancas, de la fila 8 a la fila 1
const PST = {
  p: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,27,27,10,5,5,
      0,0,0,25,25,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-22,-22,10,10,5, 0,0,0,0,0,0,0,0],
  n: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30,
      -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
  b: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10,
      -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
  r: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5,
      -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
  q: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5,
      0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
  k: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30,
      -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,-5,-10,-10,-5,20,20, 20,35,10,0,0,10,35,20]
};
const REY_FINAL = [-50,-40,-30,-20,-20,-30,-40,-50, -30,-20,-10,0,0,-10,-20,-30, -30,-10,20,30,30,20,-10,-30, -30,-10,30,40,40,30,-10,-30,
  -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30, -30,-30,0,0,0,0,-30,-30, -50,-30,-30,-30,-30,-30,-30,-50];
const PASADO = [0, 8, 12, 22, 38, 65, 105, 0];

const LIBRO = [
  "e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 f8e7 f1e1 b7b5 a4b3 d7d6 c2c3 e8g8",
  "e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3 d7d6 e1g1 e8g8",
  "e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6 c1e3 e7e5 d4b3 c8e6",
  "e2e4 c7c5 g1f3 b8c6 d2d4 c5d4 f3d4 g8f6 b1c3 e7e5 d4b5 d7d6",
  "e2e4 c7c5 g1f3 e7e6 d2d4 c5d4 f3d4 a7a6 f1d3 g8f6 e1g1",
  "e2e4 e7e6 d2d4 d7d5 b1c3 g8f6 c1g5 f8e7 e4e5 f6d7",
  "e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5 e4g3 f5g6",
  "d2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7 e2e3 e8g8 g1f3 h7h6 g5h4",
  "d2d4 d7d5 c2c4 c7c6 g1f3 g8f6 b1c3 d5c4 a2a4 c8f5 e2e3 e7e6 f1c4",
  "d2d4 g8f6 c2c4 e7e6 b1c3 f8b4 e2e3 e8g8 f1d3 d7d5 g1f3",
  "c2c4 e7e5 b1c3 g8f6 g1f3 b8c6",
  "g1f3 d7d5 d2d4 g8f6 c2c4 e7e6"
];

const vistas = new Set();
const tabla = new Map();

function desde(m) { return m.charCodeAt(0) - 97 + (m.charCodeAt(1) - 49) * 8; }
function hacia(m) { return m.charCodeAt(2) - 97 + (m.charCodeAt(3) - 49) * 8; }

function aplicar(t, m) {
  const b = t.slice(), f = desde(m), h = hacia(m), p = b[f], tipo = p.toLowerCase();
  if (tipo === "p" && (f & 7) !== (h & 7) && b[h] === "") b[(f >> 3) * 8 + (h & 7)] = "";
  if (tipo === "k" && Math.abs(h - f) === 2) {
    if (h > f) { b[f + 1] = b[f + 3]; b[f + 3] = ""; }
    else { b[f - 1] = b[f - 4]; b[f - 4] = ""; }
  }
  b[h] = m.length > 4 ? (p === "P" ? m[4].toUpperCase() : m[4]) : p;
  b[f] = "";
  return b;
}

// Valoración desde el punto de vista de las blancas
function evaluar(t) {
  const minB = [8,8,8,8,8,8,8,8], maxN = [-1,-1,-1,-1,-1,-1,-1,-1];
  const peonesB = [0,0,0,0,0,0,0,0], peonesN = [0,0,0,0,0,0,0,0];
  let reyB = 4, reyN = 60, fase = 0, mat = 0, pB = 0, pN = 0;
  let mayorB = 0, mayorN = 0, menorB = 0, menorN = 0, caballosB = 0, caballosN = 0, alfilB = 0, alfilN = 0;
  for (let s = 0; s < 64; s++) {
    const c = t[s];
    if (c === "") continue;
    const f = s & 7, r = s >> 3;
    switch (c) {
      case "P": pB++; peonesB[f]++; if (r < minB[f]) minB[f] = r; mat += 100; break;
      case "p": pN++; peonesN[f]++; if (r > maxN[f]) maxN[f] = r; mat -= 100; break;
      case "N": menorB++; caballosB++; fase++; mat += 320; break;
      case "n": menorN++; caballosN++; fase++; mat -= 320; break;
      case "B": menorB++; alfilB++; fase++; mat += 335; break;
      case "b": menorN++; alfilN++; fase++; mat -= 335; break;
      case "R": mayorB++; fase += 2; mat += 500; break;
      case "r": mayorN++; fase += 2; mat -= 500; break;
      case "Q": mayorB++; fase += 4; mat += 950; break;
      case "q": mayorN++; fase += 4; mat -= 950; break;
      case "K": reyB = s; break;
      case "k": reyN = s; break;
    }
  }
  if (!pB && !pN && !mayorB && !mayorN) {
    if (menorB <= 1 && menorN <= 1) return 0;
    if ((menorB === 2 && caballosB === 2 && !menorN) || (menorN === 2 && caballosN === 2 && !menorB)) return 0;
  }
  if (fase > 24) fase = 24;
  const fin = 1 - fase / 24;
  let e = mat + (alfilB > 1 ? 35 : 0) - (alfilN > 1 ? 35 : 0);

  for (let s = 0; s < 64; s++) {
    const c = t[s];
    if (c === "") continue;
    const blanca = c < "a", tipo = c.toLowerCase(), f = s & 7, r = s >> 3;
    const i = blanca ? s ^ 56 : s;
    let v = tipo === "k" ? PST.k[i] * (1 - fin) + REY_FINAL[i] * fin : PST[tipo][i];
    if (tipo === "p") {
      const propios = blanca ? peonesB : peonesN;
      if (propios[f] > 1) v -= 12;
      if (!(f > 0 && propios[f - 1]) && !(f < 7 && propios[f + 1])) v -= 14;
      let pasado = true;
      for (let g = Math.max(0, f - 1); g <= Math.min(7, f + 1); g++) {
        if (blanca ? maxN[g] > r : minB[g] < r) pasado = false;
      }
      if (pasado) v += PASADO[blanca ? r : 7 - r] * (0.7 + fin);
      v += 15 * fin;
    } else if (tipo === "r") {
      if (!(blanca ? peonesB : peonesN)[f]) v += (blanca ? peonesN : peonesB)[f] ? 12 : 24;
      if ((blanca ? r : 7 - r) === 6) v += 18;
    }
    e += blanca ? v : -v;
  }

  // Seguridad del rey en el medio juego
  if (fin < 0.8) {
    for (let lado = 0; lado < 2; lado++) {
      const rey = lado ? reyN : reyB, peon = lado ? "p" : "P", d = lado ? -8 : 8;
      const f = rey & 7;
      let v = 0;
      for (let g = Math.max(0, f - 1); g <= Math.min(7, f + 1); g++) {
        const s = rey - f + g + d;
        if (s >= 0 && s < 64 && t[s] === peon) v += 14;
        else if (s + d >= 0 && s + d < 64 && t[s + d] === peon) v += 7;
        if (!(lado ? peonesN : peonesB)[g]) v -= 18;
      }
      e += (lado ? -v : v) * (1 - fin);
    }
  }

  // Finales ganados: arrinconar al rey rival y acercar el propio
  const gana = e > 0 ? 1 : -1;
  if (Math.abs(mat) >= 300 && (gana > 0 ? pN : pB) === 0) {
    const perdedor = gana > 0 ? reyN : reyB;
    const f = perdedor & 7, r = perdedor >> 3;
    const centro = Math.max(3 - f, f - 4) + Math.max(3 - r, r - 4);
    const dist = Math.abs((reyB & 7) - (reyN & 7)) + Math.abs((reyB >> 3) - (reyN >> 3));
    e += gana * (12 * centro + 6 * (14 - dist));
  }
  if ((gana > 0 ? pB : pN) === 0 && (gana > 0 ? mayorB : mayorN) === 0 && Math.abs(mat) < 400) e /= 6;
  return Math.round(e);
}

function jugar(partida) {
  const pos = partida.posicion;
  const inicio = partida.tiempo();
  const yo = partida.color;
  const tableroRaiz = pos.tablero();
  const rival = yo === "blancas" ? "negras" : "blancas";
  vistas.add(tableroRaiz.join() + yo);

  const legales = pos.jugadas();
  function elegir(m) {
    vistas.add(aplicar(tableroRaiz, m).join() + rival);
    return m;
  }
  if (legales.length === 1) return elegir(legales[0]);

  // Libro de aperturas
  const hist = partida.historial.join(" ");
  const opciones = [];
  for (const linea of LIBRO) {
    if (hist === "" || linea.startsWith(hist + " ")) {
      const sig = linea.slice(hist === "" ? 0 : hist.length + 1).split(" ")[0];
      if (legales.includes(sig)) opciones.push(sig);
    }
  }
  if (opciones.length) return elegir(opciones[Math.floor(Math.random() * opciones.length)]);

  const medio = parseInt(pos.fen().split(" ")[4], 10) || 0;
  const matadoras = [], historia = new Map(), camino = new Set();
  let limite = 0, hondura = 1;

  function valorOrden(m, t, ply, el) {
    const f = desde(m), h = hacia(m), p = t[f].toLowerCase();
    const victima = pos.captura(m).toLowerCase();
    if (m.length > 4) return m[4] === "q" ? 20000 + (victima ? VAL[victima] : 0) : -20000;
    const atacado = pos.atacada(CAS[h], el);
    if (victima) {
      if (atacado && VAL[p] > VAL[victima] + 50) return VAL[victima] - VAL[p];
      return 10000 + VAL[victima] * 10 - VAL[p] / 10;
    }
    const k = matadoras[ply];
    if (k && k[0] === m) return 9000;
    if (k && k[1] === m) return 8900;
    const blanca = t[f] < "a";
    let v = PST[p][blanca ? h ^ 56 : h] - PST[p][blanca ? f ^ 56 : f];
    v += Math.min(historia.get(m) || 0, 2000);
    if (p === "k") {
      if (Math.abs(h - f) === 2) v += 120;
    } else {
      if (atacado) v -= VAL[p] / 2;
      if (p !== "p" && pos.atacada(CAS[f], el)) v += VAL[p] / 3;
    }
    return v;
  }

  function ordenar(lista, t, ply, el) {
    const a = lista.map(m => [valorOrden(m, t, ply, el), m]);
    a.sort((x, y) => y[0] - x[0]);
    return a.map(x => x[1]);
  }

  function quieta(alfa, beta, ply, qd, t, jaque, mio, el) {
    const blancas = mio === "blancas";
    let quieto = (blancas ? evaluar(t) : -evaluar(t)) + 10;
    if (ply > 40) return quieto;

    if (jaque && qd < 2) {
      const evas = pos.jugadas();
      if (!evas.length) return -MATE + ply;
      let mejor = -MATE + ply;
      for (const m of ordenar(evas, t, ply, el)) {
        if (partida.tiempo() < limite) throw FIN;
        if (!pos.mover(m)) continue;
        const s = -quieta(-beta, -alfa, ply + 1, qd + 1, pos.tablero(), pos.jaque(), el, mio);
        pos.deshacer();
        if (s > mejor) mejor = s;
        if (s > alfa) alfa = s;
        if (alfa >= beta) break;
      }
      return mejor;
    }

    // Rey solo: comprobar ahogado
    let solo = true, fuerte = false;
    for (let s = 0; s < 64; s++) {
      const c = t[s];
      if (c === "") continue;
      if ((c < "a") === blancas) { if (c !== "K" && c !== "k") solo = false; }
      else if ("qrQR".includes(c)) fuerte = true;
    }
    if (solo && fuerte && !pos.jugadas().length) return jaque ? -MATE + ply : 0;

    if (quieto >= beta) return quieto;
    let hay = false;
    for (let s = 0; s < 64 && !hay; s++) {
      const c = t[s];
      if (c === "") continue;
      if ((c < "a") !== blancas) {
        const tipo = c.toLowerCase();
        if (tipo !== "k" && quieto + VAL[tipo] + 150 > alfa && pos.atacada(CAS[s], mio)) hay = true;
      } else if (blancas ? (c === "P" && s >= 48 && t[s + 8] === "") : (c === "p" && s < 16 && t[s - 8] === "")) {
        hay = true;
      }
    }
    if (!hay) return quieto;

    const lista = [];
    for (const m of pos.jugadas()) {
      const victima = pos.captura(m).toLowerCase();
      const corona = m.length > 4;
      if (corona ? m[4] !== "q" : !victima) continue;
      const p = t[desde(m)].toLowerCase();
      if (!corona) {
        if (quieto + VAL[victima] + 150 <= alfa) continue;
        if (VAL[p] > VAL[victima] + 50 && pos.atacada(CAS[hacia(m)], el)) continue;
      }
      lista.push([(corona ? 9000 : 0) + (victima ? VAL[victima] * 10 : 0) - VAL[p] / 10, m]);
    }
    lista.sort((x, y) => y[0] - x[0]);
    let mejor = quieto;
    if (quieto > alfa) alfa = quieto;
    for (const par of lista) {
      if (partida.tiempo() < limite) throw FIN;
      if (!pos.mover(par[1])) continue;
      const s = -quieta(-beta, -alfa, ply + 1, qd + 1, pos.tablero(), pos.jaque(), el, mio);
      pos.deshacer();
      if (s > mejor) mejor = s;
      if (s > alfa) alfa = s;
      if (alfa >= beta) break;
    }
    return mejor;
  }

  function buscar(prof, alfa, beta, ply, mio, el) {
    if (partida.tiempo() < limite) throw FIN;
    const t = pos.tablero();
    const clave = t.join() + mio;
    if (camino.has(clave) || vistas.has(clave)) return 0;
    const jaque = pos.jaque();
    if (jaque && ply < hondura * 2) prof++;
    if (prof <= 0 || ply > 30) return quieta(alfa, beta, ply, 0, t, jaque, mio, el);

    const ent = tabla.get(clave);
    let primera = null;
    if (ent) {
      primera = ent.m;
      if (ent.d >= prof) {
        let s = ent.s;
        if (s > UMBRAL) s -= ply; else if (s < -UMBRAL) s += ply;
        if (ent.f === 0 || (ent.f === 1 && s >= beta) || (ent.f === 2 && s <= alfa)) return s;
      }
    }

    const pv = beta - alfa > 1;
    const estatica = (mio === "blancas" ? evaluar(t) : -evaluar(t)) + 10;
    let piezas = false;
    const min = mio === "blancas" ? "NBRQ" : "nbrq";
    for (let s = 0; s < 64; s++) if (t[s] !== "" && min.includes(t[s])) { piezas = true; break; }
    if (!pv && !jaque && piezas && prof <= 2 && Math.abs(beta) < UMBRAL && estatica - 170 * prof >= beta) {
      // Solo podar si la posición sigue siendo buena tras resolver las capturas
      const q = quieta(beta - 1, beta, ply, 0, t, jaque, mio, el);
      if (q >= beta) return q;
    }

    const alfa0 = alfa;
    let mejor = -Infinity, mejorM = null, n = 0;
    camino.add(clave);

    // Devuelve true si hay corte
    function probar(m, silenciosa) {
      if (!pos.mover(m)) return false;
      let s;
      if (n === 0) {
        s = -buscar(prof - 1, -beta, -alfa, ply + 1, el, mio);
      } else {
        let r = 0;
        if (prof >= 3 && n >= 3 && silenciosa && !jaque && !pos.jaque()) r = n >= 9 && prof >= 4 ? 2 : 1;
        s = -buscar(prof - 1 - r, -alfa - 1, -alfa, ply + 1, el, mio);
        if (r && s > alfa) s = -buscar(prof - 1, -alfa - 1, -alfa, ply + 1, el, mio);
        if (s > alfa && s < beta) s = -buscar(prof - 1, -beta, -alfa, ply + 1, el, mio);
      }
      pos.deshacer();
      n++;
      if (s > mejor) { mejor = s; mejorM = m; }
      if (s > alfa) alfa = s;
      if (alfa < beta) return false;
      if (silenciosa) {
        const k = matadoras[ply] || (matadoras[ply] = [null, null]);
        if (k[0] !== m) { k[1] = k[0]; k[0] = m; }
        historia.set(m, (historia.get(m) || 0) + prof * prof * 4);
      }
      return true;
    }

    // La jugada guardada se prueba antes de generar las demás (ahorra un nodo)
    let corte = false;
    if (primera) corte = probar(primera, !pos.captura(primera) && primera.length === 4);
    if (!corte) {
      const lista = pos.jugadas();
      if (!lista.length) {
        camino.delete(clave);
        return jaque ? -MATE + ply : 0;
      }
      for (const m of ordenar(lista, t, ply, el)) {
        if (m === primera) continue;
        const silenciosa = !pos.captura(m) && m.length === 4;
        if (silenciosa && !jaque && piezas && n > 0 && mejor > -UMBRAL) {
          if (prof === 1 && estatica + 130 <= alfa) continue;
          if (prof <= 3 && !pv && n >= 4 + 2 * prof * prof) continue;
        }
        if (probar(m, silenciosa)) break;
      }
    }
    camino.delete(clave);

    let guardar = mejor;
    if (guardar > UMBRAL) guardar += ply; else if (guardar < -UMBRAL) guardar -= ply;
    if (tabla.size > 150000) tabla.clear();
    tabla.set(clave, { d: prof, s: guardar, f: mejor >= beta ? 1 : (mejor <= alfa0 ? 2 : 0), m: mejorM });
    return mejor;
  }

  let orden = ordenar(legales, tableroRaiz, 0, rival);
  let elegida = orden[0];
  if (inicio < 1.5) return elegir(elegida);

  const restantes = Math.max(24, 44 - partida.jugada * 0.4);
  const cuota = inicio > 20 ? (inicio - 3) / restantes : inicio / 55;
  limite = inicio - Math.min(cuota * 2.8, inicio * 0.12);

  try {
    for (hondura = 1; hondura <= 24; hondura++) {
      let alfa = -Infinity, primero = true;
      for (const m of orden) {
        if (partida.tiempo() < limite) throw FIN;
        const progreso = medio >= 50 && (pos.captura(m) !== "" || tableroRaiz[desde(m)].toLowerCase() === "p");
        if (!pos.mover(m)) continue;
        const extra = progreso && alfa > 150 ? 200 : 0;
        let s;
        if (primero) {
          s = -buscar(hondura - 1, -Infinity, Infinity, 1, rival, yo);
          if (progreso && s > 150) s += 200;
        } else {
          s = -buscar(hondura - 1, -(alfa - extra) - 1, -(alfa - extra), 1, rival, yo);
          if (s > alfa - extra) s = -buscar(hondura - 1, -Infinity, -(alfa - extra), 1, rival, yo);
          s += extra;
        }
        pos.deshacer();
        primero = false;
        if (s > alfa) {
          alfa = s;
          elegida = m;
        }
      }
      orden = [elegida].concat(orden.filter(m => m !== elegida));
      if (alfa > UMBRAL || alfa < -UMBRAL) break;
      if (inicio - partida.tiempo() > cuota * 0.55) break;
    }
  } catch (error) {
    if (error !== FIN) throw error;
  }
  return elegir(elegida);
}
