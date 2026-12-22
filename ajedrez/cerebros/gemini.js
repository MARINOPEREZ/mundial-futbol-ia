const NOMBRE = "RelampagoJS v1";

function jugar(partida) {
  const pos = partida.posicion;
  const legales = pos.jugadas();
  if (!legales || legales.length === 0) return "";
  if (legales.length === 1) return legales[0];

  const turnoInicial = pos.turno();
  const esBlancas = turnoInicial === "blancas";
  const signoRaiz = esBlancas ? 1 : -1;

  // Valores de piezas (centipeones)
  const VAL = {
    p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000,
    P: 100, N: 320, B: 330, R: 500, Q: 900, K: 20000
  };

  // Tablas posicionales simplificadas (desde perspectiva de blancas, fila 0 = rank 1)
  const PST_P = [
      0,  0,  0,  0,  0,  0,  0,  0,
     50, 50, 50, 50, 50, 50, 50, 50,
     10, 10, 20, 30, 30, 20, 10, 10,
      5,  5, 10, 25, 25, 10,  5,  5,
      0,  0,  0, 20, 20,  0,  0,  0,
      5, -5,-10,  0,  0,-10, -5,  5,
      5, 10, 10,-20,-20, 10, 10,  5,
      0,  0,  0,  0,  0,  0,  0,  0
  ];
  const PST_N = [
    -50,-40,-30,-30,-30,-30,-40,-50,
    -40,-20,  0,  0,  0,  0,-20,-40,
    -30,  0, 10, 15, 15, 10,  0,-30,
    -30,  5, 15, 20, 20, 15,  5,-30,
    -30,  0, 15, 20, 20, 15,  0,-30,
    -30,  5, 10, 15, 15, 10,  5,-30,
    -40,-20,  0,  5,  5,  0,-20,-40,
    -50,-40,-30,-30,-30,-30,-40,-50
  ];
  const PST_B = [
    -20,-10,-10,-10,-10,-10,-10,-20,
    -10,  0,  0,  0,  0,  0,  0,-10,
    -10,  0,  5, 10, 10,  5,  0,-10,
    -10,  5,  5, 10, 10,  5,  5,-10,
    -10,  0, 10, 10, 10, 10,  0,-10,
    -10, 10, 10, 10, 10, 10, 10,-10,
    -10,  5,  0,  0,  0,  0,  5,-10,
    -20,-10,-10,-10,-10,-10,-10,-20
  ];
  const PST_K_MG = [
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -20,-30,-30,-40,-40,-30,-30,-20,
    -10,-20,-20,-20,-20,-20,-20,-10,
     20, 20,  0,  0,  0,  0, 20, 20,
     20, 30, 10,  0,  0, 10, 30, 20
  ];

  // Libro de apertura corto en UCI (verificado contra jugadas legales)
  const LIBRO = {
    "": ["e2e4", "d2d4", "c2c4", "g1f3"],
    "e2e4": ["c7c5", "e7e5", "e7e6", "c7c6"],
    "d2d4": ["d7d5", "g8f6", "e7e6"],
    "c2c4": ["e7e5", "g8f6", "c7c5"],
    "g1f3": ["d7d5", "g8f6", "c7c5"],
    "e2e4 c7c5": ["g1f3", "d2d4", "b1c3"],
    "e2e4 c7c5 g1f3": ["d7d6", "b8c6", "e7e6"],
    "e2e4 e7e5": ["g1f3", "f1c4", "b1c3"],
    "e2e4 e7e5 g1f3": ["b8c6", "g8f6"],
    "d2d4 d7d5": ["c2c4", "g1f3"],
    "d2d4 d7d5 c2c4": ["e7e6", "c7c6"],
    "d2d4 g8f6": ["c2c4", "g1f3"],
    "d2d4 g8f6 c2c4": ["e7e6", "g7g6"]
  };

  const hist = partida.historial || [];
  if (hist.length <= 14) {
    const clave = hist.join(" ");
    const candidatos = LIBRO[clave];
    if (candidatos) {
      for (let i = 0; i < candidatos.length; i++) {
        if (legales.indexOf(candidatos[i]) !== -1) {
          return candidatos[i];
        }
      }
    }
  }

  // Control de presupuesto en segundos (1s ~ 1000 nodos del motor)
  const tiempoRestante = Math.max(0, partida.tiempo());
  const jugadasEstimadasRestantes = Math.max(12, 45 - Math.floor((partida.jugada || 1) / 2));
  let presupuestoSeg = tiempoRestante / jugadasEstimadasRestantes;

  if (partida.jugada <= 3) {
    presupuestoSeg = Math.min(presupuestoSeg, 0.8);
  } else {
    presupuestoSeg = Math.min(presupuestoSeg, tiempoRestante * 0.22);
  }
  if (tiempoRestante < 10) {
    presupuestoSeg = Math.min(presupuestoSeg, tiempoRestante * 0.12);
  }
  const limiteNodos = Math.max(80, Math.floor(presupuestoSeg * 900));

  let nodosGastados = 0;
  let agotado = false;
  const tt = new Map();
  const killers = [[null, null], [null, null], [null, null], [null, null], [null, null]];

  // Conteo de repeticiones recientes en historial para evitar tablas si vamos ganando
  const freqHist = new Map();
  for (let i = 0; i < hist.length; i++) {
    const m = hist[i];
    freqHist.set(m, (freqHist.get(m) || 0) + 1);
  }

  function evaluar() {
    const tab = pos.tablero();
    let scoreW = 0;
    let scoreB = 0;
    let matNoPeon = 0;

    for (let i = 0; i < 64; i++) {
      const p = tab[i];
      if (!p) continue;
      const v = VAL[p] || 0;
      const fila = i >> 3;
      const col = i & 7;

      if (p >= "A" && p <= "Z") {
        let pst = 0;
        const idx = (7 - fila) * 8 + col;
        if (p === "P") pst = PST_P[idx];
        else if (p === "N") pst = PST_N[idx];
        else if (p === "B") pst = PST_B[idx];
        else if (p === "K") pst = PST_K_MG[idx];
        scoreW += v + pst;
        if (p !== "P" && p !== "K") matNoPeon += v;
      } else {
        let pst = 0;
        const idx = fila * 8 + col;
        if (p === "p") pst = PST_P[idx];
        else if (p === "n") pst = PST_N[idx];
        else if (p === "b") pst = PST_B[idx];
        else if (p === "k") pst = PST_K_MG[idx];
        scoreB += v + pst;
        if (p !== "p" && p !== "k") matNoPeon += v;
      }
    }

    // Pequeño incentivo a la pareja de alfiles si no hay demasiada simplificación
    if (matNoPeon > 600) {
      let bW = 0, bB = 0;
      for (let i = 0; i < 64; i++) {
        if (tab[i] === "B") bW++;
        else if (tab[i] === "b") bB++;
      }
      if (bW >= 2) scoreW += 30;
      if (bB >= 2) scoreB += 30;
    }

    return scoreW - scoreB;
  }

  function ordenarJugadas(lista, profundidad, pvMove) {
    const scored = new Array(lista.length);
    const kList = killers[profundidad] || [];

    for (let i = 0; i < lista.length; i++) {
      const j = lista[i];
      let s = 0;
      if (j === pvMove) {
        s += 100000;
      }
      const cap = pos.captura(j);
      if (cap) {
        const vic = VAL[cap] || 100;
        const atk = VAL[pos.pieza(j.slice(0, 2))] || 100;
        s += 10000 + vic * 10 - atk;
      }
      if (j.length === 5) {
        s += j[4] === "q" ? 9000 : 2000;
      }
      if (j === kList[0]) s += 5000;
      else if (j === kList[1]) s += 4000;

      // Bonificación central suave para jugadas tranquilas
      const dest = j.slice(2, 4);
      if (dest === "e4" || dest === "d4" || dest === "e5" || dest === "d5") s += 40;
      else if (dest === "c4" || dest === "f4" || dest === "c5" || dest === "f5") s += 20;

      scored[i] = { j, s };
    }

    scored.sort((a, b) => b.s - a.s);
    const out = new Array(scored.length);
    for (let i = 0; i < scored.length; i++) out[i] = scored[i].j;
    return out;
  }

  function verificarTiempo() {
    if (agotado) return true;
    if (nodosGastados >= limiteNodos) {
      agotado = true;
      return true;
    }
    if ((nodosGastados & 127) === 0) {
      const rem = partida.tiempo();
      if (rem <= 0.4) {
        agotado = true;
        return true;
      }
    }
    return false;
  }

  function quiescence(alpha, beta, ply) {
    if (verificarTiempo()) return 0;

    const turno = pos.turno();
    const signo = turno === "blancas" ? 1 : -1;
    const est = pos.estado();
    if (est === "mate") return -29000 + ply;
    if (est === "ahogado" || est === "tablas") return 0;

    const standPat = evaluar() * signo;
    if (standPat >= beta) return beta;
    if (standPat > alpha) alpha = standPat;

    if (ply >= 4) return alpha;

    nodosGastados++;
    const moves = pos.jugadas();
    const caps = [];
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      if (pos.captura(m) || m.length === 5) caps.push(m);
    }
    if (caps.length === 0) return alpha;

    const ordenadas = ordenarJugadas(caps, 0, null);
    for (let i = 0; i < ordenadas.length; i++) {
      const m = ordenadas[i];
      const cap = pos.captura(m);
      if (cap && standPat + (VAL[cap] || 100) + 200 < alpha) continue;

      nodosGastados++;
      if (!pos.mover(m)) continue;
      const score = -quiescence(-beta, -alpha, ply + 1);
      pos.deshacer();

      if (agotado) return alpha;
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  }

  function negamax(profundidad, alpha, beta, ply, pvHint) {
    if (verificarTiempo()) return 0;

    const turno = pos.turno();
    const signo = turno === "blancas" ? 1 : -1;

    nodosGastados++;
    const estado = pos.estado();
    if (estado === "mate") return -29000 + ply;
    if (estado === "ahogado" || estado === "tablas") return 0;

    if (profundidad <= 0) {
      return quiescence(alpha, beta, ply);
    }

    const fenKey = pos.fen().split(" ").slice(0, 4).join(" ");
    const entrada = tt.get(fenKey);
    let pvMove = pvHint;
    if (entrada && entrada.profundidad >= profundidad) {
      if (entrada.flag === "EXACT") return entrada.valor;
      if (entrada.flag === "LOWER" && entrada.valor > alpha) alpha = entrada.valor;
      else if (entrada.flag === "UPPER" && entrada.valor < beta) beta = entrada.valor;
      if (alpha >= beta) return entrada.valor;
      if (entrada.mejor) pvMove = entrada.mejor;
    }

    nodosGastados++;
    const moves = pos.jugadas();
    if (!moves || moves.length === 0) {
      return pos.jaque() ? -29000 + ply : 0;
    }

    const ordenadas = ordenarJugadas(moves, Math.min(ply, 4), pvMove);
    const alphaOrig = alpha;
    let mejorValor = -Infinity;
    let mejorJugadaLocal = ordenadas[0];

    for (let i = 0; i < ordenadas.length; i++) {
      const m = ordenadas[i];
      nodosGastados++;
      if (!pos.mover(m)) continue;

      let valor;
      if (i === 0) {
        valor = -negamax(profundidad - 1, -beta, -alpha, ply + 1, null);
      } else {
        // Reducción tardía de jugadas (LMR) suave para jugadas tranquilas
        let reduccion = 0;
        if (profundidad >= 3 && i >= 4 && !pos.captura(m) && m.length !== 5 && !pos.jaque()) {
          reduccion = 1;
        }
        valor = -negamax(profundidad - 1 - reduccion, -alpha - 1, -alpha, ply + 1, null);
        if (!agotado && valor > alpha && reduccion > 0) {
          valor = -negamax(profundidad - 1, -alpha - 1, -alpha, ply + 1, null);
        }
        if (!agotado && valor > alpha && valor < beta) {
          valor = -negamax(profundidad - 1, -beta, -alpha, ply + 1, null);
        }
      }

      pos.deshacer();

      if (agotado) {
        return mejorValor === -Infinity ? 0 : mejorValor;
      }

      if (valor > mejorValor) {
        mejorValor = valor;
        mejorJugadaLocal = m;
      }
      if (valor > alpha) alpha = valor;
      if (alpha >= beta) {
        if (!pos.captura(m) && ply < 5) {
          if (killers[ply][0] !== m) {
            killers[ply][1] = killers[ply][0];
            killers[ply][0] = m;
          }
        }
        break;
      }
    }

    if (tt.size < 25000) {
      let flag = "EXACT";
      if (mejorValor <= alphaOrig) flag = "UPPER";
      else if (mejorValor >= beta) flag = "LOWER";
      tt.set(fenKey, { profundidad, valor: mejorValor, flag, mejor: mejorJugadaLocal });
    }

    return mejorValor;
  }

  let mejorGlobal = legales[0];
  let profundidadAlcanzada = 0;

  // Búsqueda iterativa
  for (let prof = 1; prof <= 5; prof++) {
    if (verificarTiempo()) break;

    let alpha = -Infinity;
    const beta = Infinity;
    let mejorEnProf = mejorGlobal;
    let mejorScoreProf = -Infinity;

    const ordenRaiz = ordenarJugadas(legales, 0, mejorGlobal);
    let huboCompleta = true;

    for (let i = 0; i < ordenRaiz.length; i++) {
      const m = ordenRaiz[i];
      nodosGastados++;
      if (!pos.mover(m)) continue;

      let score = -negamax(prof - 1, -beta, -alpha, 1, null);
      pos.deshacer();

      if (agotado) {
        huboCompleta = false;
        break;
      }

      // Evitar repetir jugada si vamos claramente mejor
      const evalActual = evaluar() * signoRaiz;
      if (evalActual > 250 && (freqHist.get(m) || 0) >= 1) {
        score -= 120;
      }

      if (score > mejorScoreProf) {
        mejorScoreProf = score;
        mejorEnProf = m;
      }
      if (score > alpha) alpha = score;
    }

    if (huboCompleta || (prof === 1 && mejorEnProf)) {
      mejorGlobal = mejorEnProf;
      profundidadAlcanzada = prof;
    }
    if (agotado || profundidadAlcanzada >= 4) break;
  }

  return mejorGlobal;
}
