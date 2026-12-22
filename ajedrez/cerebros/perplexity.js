const NOMBRE = "Alfil Implacable";

function jugar(partida) {
  const pos = partida.posicion;
  let nodes = 0;
  let stop = false;

  const t = Math.max(0, partida.tiempo());
  let MAXN;
  if (t > 150) MAXN = 1100;
  else if (t > 100) MAXN = 950;
  else if (t > 60) MAXN = 750;
  else if (t > 30) MAXN = 480;
  else if (t > 15) MAXN = 260;
  else MAXN = 100;

  const VAL = {
    P: 100, N: 320, B: 330, R: 500, Q: 900, K: 0,
    p: 100, n: 320, b: 330, r: 500, q: 900, k: 0
  };
  const MATE = 100000;

  function evaluar() {
    const b = pos.tablero();
    let score = 0;
    let blancasB = 0;
    let negrasB = 0;

    for (let i = 0; i < 64; i++) {
      const p = b[i];
      if (!p) continue;

      const baja = p.toLowerCase();
      const esBlanca = p === p.toUpperCase();
      const fila = i % 8;
      const columna = (i / 8) | 0;
      const centro = Math.abs(fila - 3.5) + Math.abs(columna - 3.5);

      let bonus = 0;
      if (baja !== "k") bonus += Math.max(0, 7 - centro) * 2;

      if (baja === "p") {
        const avance = esBlanca ? columna : 7 - columna;
        bonus += avance * avance * 2;
      }

      if (baja === "b") {
        if (esBlanca) blancasB++;
        else negrasB++;
      }

      score += (esBlanca ? 1 : -1) * (VAL[p] + bonus);
    }

    if (blancasB >= 2) score += 30;
    if (negrasB >= 2) score -= 30;

    return pos.turno() === "blancas" ? score : -score;
  }

  function ordenar(ms) {
    const lista = [];
    for (let i = 0; i < ms.length; i++) {
      const m = ms[i];
      let s = 0;
      const c = pos.captura(m);
      if (c) s += 1000 + VAL[c];
      if (m.length === 5) s += 800;
      const destino = m.slice(2, 4);
      if (destino === "d4" || destino === "e4" || destino === "d5" || destino === "e5") s += 20;
      lista.push({ m: m, s: s });
    }
    lista.sort(function (a, b) { return b.s - a.s; });
    const res = [];
    for (let i = 0; i < lista.length; i++) res.push(lista[i].m);
    return res;
  }

  function quiesce(alpha, beta, qd) {
    if (stop) return 0;

    const stand = evaluar();
    if (stand >= beta) return beta;
    if (stand > alpha) alpha = stand;
    if (qd <= 0) return alpha;

    let ms = pos.jugadas();
    nodes++;
    if (nodes >= MAXN) {
      stop = true;
      return alpha;
    }

    const caps = [];
    for (let i = 0; i < ms.length; i++) {
      const m = ms[i];
      if (pos.captura(m) || m.length === 5) caps.push(m);
    }
    if (caps.length === 0) return alpha;

    const orden = ordenar(caps);
    for (let i = 0; i < orden.length; i++) {
      if (stop) break;
      const m = orden[i];
      pos.mover(m);
      nodes++;
      const sc = -quiesce(-beta, -alpha, qd - 1);
      pos.deshacer();

      if (stop) return alpha;
      if (sc >= beta) return beta;
      if (sc > alpha) alpha = sc;
    }

    return alpha;
  }

  function negamax(depth, alpha, beta, ply) {
    if (stop) return 0;
    if (nodes >= MAXN) {
      stop = true;
      return 0;
    }

    if (depth <= 0) return quiesce(alpha, beta, 2);

    let ms = pos.jugadas();
    nodes++;
    if (nodes >= MAXN) {
      stop = true;
      return 0;
    }

    if (ms.length === 0) {
      if (pos.jaque()) return -MATE + ply;
      return 0;
    }

    ms = ordenar(ms);
    let best = -Infinity;

    for (let i = 0; i < ms.length; i++) {
      if (stop) break;
      const m = ms[i];
      pos.mover(m);
      nodes++;
      const sc = -negamax(depth - 1, -beta, -alpha, ply + 1);
      pos.deshacer();

      if (stop) return best === -Infinity ? 0 : best;
      if (sc > best) best = sc;
      if (sc > alpha) alpha = sc;
      if (alpha >= beta) break;
    }

    return best;
  }

  let legales = pos.jugadas();
  nodes++;
  if (!legales || legales.length === 0) return "0000";

  function esLegal(m) {
    return legales.indexOf(m) !== -1;
  }

  const hist = Array.isArray(partida.historial) ? partida.historial : [];
  const linea = hist.join(" ");

  const libro = {
    "": ["e2e4", "d2d4"],
    "e2e4": ["c7c5", "e7e5"],
    "d2d4": ["d7d5", "g8f6"],
    "e2e4 c7c5": ["g1f3", "b1c3"],
    "e2e4 e7e5": ["g1f3"],
    "d2d4 d7d5": ["c2c4"],
    "d2d4 g8f6": ["c2c4"]
  };

  if (libro[linea]) {
    const opciones = libro[linea];
    for (let i = 0; i < opciones.length; i++) {
      if (esLegal(opciones[i])) return opciones[i];
    }
  }

  let mejor = legales[0];
  let ordenRaiz = ordenar(legales);
  let mejorPrevio = null;

  for (let d = 1; d <= 7; d++) {
    if (stop) break;

    let alpha = -Infinity;
    const beta = Infinity;
    let bestScore = -Infinity;
    let bestMove = null;

    let ordenActual = ordenRaiz;
    if (mejorPrevio) {
      ordenActual = [mejorPrevio];
      for (let i = 0; i < ordenRaiz.length; i++) {
        if (ordenRaiz[i] !== mejorPrevio) ordenActual.push(ordenRaiz[i]);
      }
    }

    for (let i = 0; i < ordenActual.length; i++) {
      if (stop) break;
      const m = ordenActual[i];
      pos.mover(m);
      nodes++;

      let sc;
      if (i === 0) {
        sc = -negamax(d - 1, -beta, -alpha, 1);
      } else {
        sc = -negamax(d - 1, -alpha - 1, -alpha, 1);
        if (sc > alpha && !stop) {
          sc = -negamax(d - 1, -beta, -alpha, 1);
        }
      }

      pos.deshacer();
      if (stop) break;

      if (sc > bestScore) {
        bestScore = sc;
        bestMove = m;
      }
      if (sc > alpha) alpha = sc;
    }

    if (bestMove && !stop) {
      mejor = bestMove;
      mejorPrevio = bestMove;
    }

    if (stop) break;
    if (bestScore > MATE - 100) break;
  }

  return mejor;
}
