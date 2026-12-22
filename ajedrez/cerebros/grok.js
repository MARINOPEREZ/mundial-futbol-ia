const NOMBRE = "GrokBlitz";

function jugar(partida) {
  const pos = partida.posicion;
  const yo = partida.color;
  const tiempo = partida.tiempo();
  const moves = pos.jugadas();
  if (moves.length === 0) return moves[0] || "e2e4";
  if (moves.length === 1) return moves[0];

  // Valores y tablas
  const VAL = { P:100, N:320, B:330, R:500, Q:900, K:20000,
                p:-100, n:-320, b:-330, r:-500, q:-900, k:-20000 };
  const PST = {
    P: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
    N: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
    B: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
    R: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
    Q: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
    K: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20]
  };
  const PST_E = { // endgame king
    K: [-50,-40,-30,-20,-20,-30,-40,-50, -30,-20,-10,0,0,-10,-20,-30, -30,-10,20,30,30,20,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30, -30,-30,0,0,0,0,-30,-30, -50,-30,-30,-30,-30,-30,-30,-50]
  };

  function idx(sq) { return (sq.charCodeAt(0)-97) + 8*(sq.charCodeAt(1)-49); }
  function flip(i) { return 56 ^ i; }

  function materialAndPST(p) {
    const t = p.tablero();
    let s = 0, phase = 0, whiteMat = 0, blackMat = 0;
    for (let i = 0; i < 64; i++) {
      const c = t[i];
      if (!c) continue;
      const v = VAL[c] || 0;
      s += v;
      if (c === c.toUpperCase()) whiteMat += Math.abs(v);
      else blackMat += Math.abs(v);
      if (c === 'P' || c === 'p') phase += 0;
      else if (c === 'N' || c === 'n' || c === 'B' || c === 'b') phase += 1;
      else if (c === 'R' || c === 'r') phase += 2;
      else if (c === 'Q' || c === 'q') phase += 4;
      const isWhite = c === c.toUpperCase();
      const pt = c.toUpperCase();
      let pst = PST[pt];
      if (pt === 'K' && phase < 6) pst = PST_E.K;
      if (pst) {
        const ii = isWhite ? i : flip(i);
        s += (isWhite ? 1 : -1) * pst[ii];
      }
    }
    // mobility light
    const mymoves = p.jugadas().length;
    s += (p.turno() === "blancas" ? 1 : -1) * mymoves * 2;
    if (p.jaque()) s += (p.turno() === "blancas" ? -40 : 40);
    return s;
  }

  function evalPos(p) {
    let sc = materialAndPST(p);
    if (yo === "negras") sc = -sc;
    return sc;
  }

  // Ordenación simple
  function order(moves, p) {
    return moves.slice().sort((a, b) => {
      const ca = p.captura(a), cb = p.captura(b);
      const va = ca ? Math.abs(VAL[ca]||0) : 0;
      const vb = cb ? Math.abs(VAL[cb]||0) : 0;
      return vb - va;
    });
  }

  let nodes = 0;
  const maxNodes = Math.max(800, Math.floor(tiempo * 700)); // ~0.7s por segundo restante, conservador
  let stop = false;

  function search(p, depth, alpha, beta, maximizing) {
    if (stop || nodes > maxNodes) { stop = true; return 0; }
    nodes++;
    const st = p.estado();
    if (st === "mate") return maximizing ? -30000 + (10 - depth) : 30000 - (10 - depth);
    if (st === "ahogado" || st === "tablas") return 0;
    if (depth <= 0) {
      // quiescence muy ligera
      let stand = evalPos(p);
      if (stand >= beta) return beta;
      if (stand > alpha) alpha = stand;
      const caps = order(p.jugadas().filter(m => p.captura(m)), p);
      for (const m of caps.slice(0, 6)) {
        if (stop) break;
        if (!p.mover(m)) continue;
        const sc = -search(p, 0, -beta, -alpha, !maximizing);
        p.deshacer();
        if (sc >= beta) return beta;
        if (sc > alpha) alpha = sc;
      }
      return alpha;
    }

    let best = maximizing ? -99999 : 99999;
    const ms = order(p.jugadas(), p);
    for (const m of ms) {
      if (stop) break;
      if (!p.mover(m)) continue;
      const sc = -search(p, depth - 1, -beta, -alpha, !maximizing);
      p.deshacer();
      if (maximizing) {
        if (sc > best) best = sc;
        if (sc > alpha) alpha = sc;
      } else {
        if (sc < best) best = sc;
        if (sc < beta) beta = sc;
      }
      if (alpha >= beta) break;
    }
    return best;
  }

  // Time management / iterative deepening
  let bestMove = moves[0];
  let bestScore = -99999;
  const maxDepth = tiempo > 40 ? 4 : (tiempo > 15 ? 3 : 2);
  for (let d = 1; d <= maxDepth; d++) {
    if (partida.tiempo() < 0.4) break;
    stop = false;
    nodes = 0;
    let localBest = moves[0];
    let localScore = -99999;
    const ordered = order(moves, pos);
    for (const m of ordered) {
      if (partida.tiempo() < 0.25 || stop) break;
      if (!pos.mover(m)) continue;
      const sc = -search(pos, d - 1, -99999, 99999, false);
      pos.deshacer();
      if (!stop && sc > localScore) {
        localScore = sc;
        localBest = m;
      }
    }
    if (!stop) {
      bestMove = localBest;
      bestScore = localScore;
    } else break;
    if (partida.tiempo() < 1.5) break;
  }

  // Si aún hay tiempo y profundidad baja, prueba un poco más en el mejor
  if (partida.tiempo() > 2 && maxDepth < 4) {
    // ya tenemos algo decente
  }

  return bestMove;
}
