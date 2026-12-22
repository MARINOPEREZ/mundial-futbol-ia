const NOMBRE = "QwenChess";

function jugar(partida) {
    const pos = partida.posicion;
    const legalMoves = pos.jugadas();
    
    if (legalMoves.length === 1) return legalMoves[0];
    
    const tiempoRestante = partida.tiempo();
    const maxNodes = Math.floor(tiempoRestante * 35);
    
    const state = { nodes: 0, maxNodes: maxNodes };
    let bestMove = legalMoves[0];
    
    for (let depth = 1; depth <= 20; depth++) {
        const result = searchRoot(pos, depth, state);
        
        if (result.move) {
            bestMove = result.move;
        }
        
        if (state.nodes > maxNodes * 0.65) break;
    }
    
    return bestMove;
}

function searchRoot(pos, depth, state) {
    const moves = pos.jugadas();
    state.nodes++;
    
    const orderedMoves = moves.slice().sort((a, b) => {
        const capA = pos.captura(a) ? 1 : 0;
        const capB = pos.captura(b) ? 1 : 0;
        return capB - capA;
    });
    
    let bestMove = null;
    let bestScore = -Infinity;
    let alpha = -Infinity;
    
    for (const move of orderedMoves) {
        pos.mover(move);
        state.nodes++;
        const score = -negamax(pos, depth - 1, -Infinity, -alpha, state);
        pos.deshacer();
        
        if (score > bestScore) {
            bestScore = score;
            bestMove = move;
            alpha = Math.max(alpha, score);
        }
        
        if (state.nodes > state.maxNodes * 0.8) break;
    }
    
    return { move: bestMove, score: bestScore };
}

function negamax(pos, depth, alpha, beta, state) {
    if (state.nodes > state.maxNodes) return evaluate(pos);
    
    const estado = pos.estado();
    state.nodes++;
    
    if (estado === "mate") return -100000 - depth;
    if (estado === "ahogado" || estado === "tablas") return 0;
    
    if (depth === 0) return quiesce(pos, alpha, beta, state);
    
    const moves = pos.jugadas();
    state.nodes++;
    
    moves.sort((a, b) => {
        const capA = pos.captura(a) ? 1 : 0;
        const capB = pos.captura(b) ? 1 : 0;
        return capB - capA;
    });
    
    let bestScore = -Infinity;
    
    for (const move of moves) {
        pos.mover(move);
        state.nodes++;
        const score = -negamax(pos, depth - 1, -beta, -alpha, state);
        pos.deshacer();
        
        if (score > bestScore) {
            bestScore = score;
        }
        
        if (bestScore > alpha) {
            alpha = bestScore;
        }
        
        if (alpha >= beta) break;
    }
    
    return bestScore;
}

function quiesce(pos, alpha, beta, state) {
    const standPat = evaluate(pos);
    
    if (standPat >= beta) return beta;
    if (standPat > alpha) alpha = standPat;
    
    const moves = pos.jugadas().filter(m => pos.captura(m));
    state.nodes++;
    
    for (const move of moves) {
        pos.mover(move);
        state.nodes++;
        const score = -quiesce(pos, -beta, -alpha, state);
        pos.deshacer();
        
        if (score >= beta) return beta;
        if (score > alpha) alpha = score;
    }
    
    return alpha;
}

function evaluate(pos) {
    const tablero = pos.tablero();
    let score = 0;
    
    const pieceValues = {
        'P': 100, 'N': 320, 'B': 330, 'R': 500, 'Q': 900, 'K': 0
    };
    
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
    
    const PST_R = [
         0,  0,  0,  0,  0,  0,  0,  0,
         5, 10, 10, 10, 10, 10, 10,  5,
        -5,  0,  0,  0,  0,  0,  0, -5,
        -5,  0,  0,  0,  0,  0,  0, -5,
        -5,  0,  0,  0,  0,  0,  0, -5,
        -5,  0,  0,  0,  0,  0,  0, -5,
        -5,  0,  0,  0,  0,  0,  0, -5,
         0,  0,  0,  5,  5,  0,  0,  0
    ];
    
    const PST_Q = [
        -20,-10,-10, -5, -5,-10,-10,-20,
        -10,  0,  0,  0,  0,  0,  0,-10,
        -10,  0,  5,  5,  5,  5,  0,-10,
         -5,  0,  5,  5,  5,  5,  0, -5,
          0,  0,  5,  5,  5,  5,  0, -5,
        -10,  5,  5,  5,  5,  5,  0,-10,
        -10,  0,  5,  0,  0,  0,  0,-10,
        -20,-10,-10, -5, -5,-10,-10,-20
    ];
    
    const PST_K = [
        -30,-40,-40,-50,-50,-40,-40,-30,
        -30,-40,-40,-50,-50,-40,-40,-30,
        -30,-40,-40,-50,-50,-40,-40,-30,
        -30,-40,-40,-50,-50,-40,-40,-30,
        -20,-30,-30,-40,-40,-30,-30,-20,
        -10,-20,-20,-20,-20,-20,-20,-10,
         20, 20,  0,  0,  0,  0, 20, 20,
         20, 30, 10,  0,  0, 10, 30, 20
    ];
    
    const PST = { 'P': PST_P, 'N': PST_N, 'B': PST_B, 'R': PST_R, 'Q': PST_Q, 'K': PST_K };
    
    for (let i = 0; i < 64; i++) {
        const piece = tablero[i];
        if (piece) {
            const isWhite = piece === piece.toUpperCase();
            const pieceType = piece.toUpperCase();
            const value = pieceValues[pieceType];
            
            const pstIndex = isWhite ? i : (56 + (i % 8) - 8 * Math.floor(i / 8));
            const pstValue = PST[pieceType][pstIndex];
            
            score += (value + pstValue) * (isWhite ? 1 : -1);
        }
    }
    
    if (pos.turno() === "negras") score = -score;
    
    return score;
}
