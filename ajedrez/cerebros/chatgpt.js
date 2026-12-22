const NOMBRE = "ALPHA-NOVA";

const VAL = {
  P: 100, N: 320, B: 335, R: 500, Q: 900, K: 20000,
  p: -100, n: -320, b: -335, r: -500, q: -900, k: -20000
};

const TT = Object.create(null);
const MAX_TT = 50000;

function jugar(partida) {
  const pos = partida.posicion;
  const blancas = partida.color === "blancas";
  const inicio = pos.fen();

  let nodos = 0;
  let limite = Math.min(1700, Math.max(120,
    partida.tiempo() * 1000 /
    Math.max(25, 55 - partida.jugada * 0.35)
  ));

  const raiz = pos.jugadas();
  if (!raiz.length) return "a1a1";

  let mejor = raiz[0];
  let interrumpido = false;

  const piezas = "PNBRQKpnbrqk";

  function comprobar() {
    if (interrumpido) return false;
    if (nodos >= limite || partida.tiempo() < 0.25) {
      interrumpido = true;
      return false;
    }
    return true;
  }

  function evaluar() {
    const b = pos.tablero();
    let s = 0;
    let material = [0, 0];

    for (let i = 0; i < 64; i++) {
      const p = b[i];
      if (!p) continue;

      const v = VAL[p];
      const blanca = v > 0;
      const tipo = p.toUpperCase();
      const x = i & 7;
      const y = i >> 3;
      const avance = blanca ? y : 7 - y;

      material[blanca ? 0 : 1] += Math.abs(v);

      let centro = 7 - Math.abs(3.5 - x) - Math.abs(3.5 - y);
      let bonus = 0;

      if (tipo === "P") {
        bonus = avance * 9 + centro * 2;
        if (x === 0 || x === 7) bonus -= 5;
      }

      if (tipo === "N") bonus = centro * 9;
      if (tipo === "B") bonus = centro * 5;
      if (tipo === "R") bonus = avance * 2;
      if (tipo === "Q") bonus = centro * 2;

      if (tipo === "K") {
        bonus = material[0] + material[1] < 1800
          ? centro * 8
          : -centro * 5;
      }

      s += v + (blanca ? bonus : -bonus);
    }

    return blancas === (pos.turno() === "blancas") ? s : -s;
  }

  function ordenar(lista, hashMove) {
    return lista.map(j => {
      const cap = pos.captura(j);
      let score = 0;

      if (j === hashMove) score += 1000000;

      if (cap) {
        score += 10000 +
          Math.abs(VAL[cap]) * 10;
      }

      if (j.length === 5) score += 9000;

      return [j, score];
    }).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  }

  function quiescencia(alpha, beta, profundidad) {
    if (!comprobar()) return evaluar();

    nodos++;
    const stand = evaluar();

    if (profundidad <= 0) return stand;
    if (stand >= beta) return beta;
    if (stand > alpha) alpha = stand;

    const jaque = pos.jaque();
    let lista = pos.jugadas();

    if (!lista.length) return jaque ? -30000 : 0;

    if (!jaque) {
      lista = lista.filter(j => pos.captura(j) || j.length === 5);
      if (!lista.length) return alpha;
    }

    lista = ordenar(lista, "");

    for (let i = 0; i < lista.length; i++) {
      if (!comprobar()) break;

      const j = lista[i];
      nodos++;

      if (!pos.mover(j)) continue;

      const v = -quiescencia(-beta, -alpha, profundidad - 1);
      pos.deshacer();

      if (interrumpido) break;
      if (v >= beta) return beta;
      if (v > alpha) alpha = v;
    }

    return alpha;
  }

  function buscar(profundidad, alpha, beta, ply) {
    if (!comprobar()) return evaluar();

    nodos++;

    if (ply > 30) return evaluar();

    const fen = pos.fen();
    const entrada = TT[fen];
    const alphaOriginal = alpha;

    if (entrada && entrada.depth >= profundidad) {
      if (entrada.flag === 0) return entrada.score;
      if (entrada.flag === 1 && entrada.score <= alpha) return alpha;
      if (entrada.flag === 2 && entrada.score >= beta) return beta;
    }

    if (profundidad <= 0) {
      return quiescencia(alpha, beta, 3);
    }

    let lista = pos.jugadas();
    const jaque = pos.jaque();

    if (!lista.length) {
      return jaque ? -30000 + ply : 0;
    }

    lista = ordenar(lista, entrada ? entrada.move : "");

    let mejorLocal = lista[0];
    let maximo = -31000;

    for (let i = 0; i < lista.length; i++) {
      if (!comprobar()) break;

      const j = lista[i];
      nodos++;

      if (!pos.mover(j)) continue;

      let v;

      if (i === 0) {
        v = -buscar(profundidad - 1, -beta, -alpha, ply + 1);
      } else {
        v = -buscar(profundidad - 1, -alpha - 1, -alpha, ply + 1);

        if (!interrumpido && v > alpha && v < beta) {
          v = -buscar(profundidad - 1, -beta, -alpha, ply + 1);
        }
      }

      pos.deshacer();

      if (interrumpido) break;

      if (v > maximo) {
        maximo = v;
        mejorLocal = j;
      }

      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }

    if (!interrumpido) {
      if (Object.keys(TT).length > MAX_TT) {
        for (const k in TT) delete TT[k];
      }

      TT[fen] = {
        depth: profundidad,
        score: maximo,
        move: mejorLocal,
        flag: maximo <= alphaOriginal ? 1 : maximo >= beta ? 2 : 0
      };
    }

    return maximo;
  }

  let mejorValor = -31000;

  // Búsqueda iterativa: conserva siempre una jugada legal.
  for (let profundidad = 1; profundidad <= 20; profundidad++) {
    if (!comprobar()) break;

    let candidato = mejor;
    let valor = -31000;
    let alpha = -31000;
    const beta = 31000;

    const entrada = TT[inicio];
    const lista = ordenar(raiz, entrada ? entrada.move : "");

    let completo = true;

    for (let i = 0; i < lista.length; i++) {
      if (!comprobar()) {
        completo = false;
        break;
      }

      const j = lista[i];
      nodos++;

      if (!pos.mover(j)) continue;

      let v;

      if (i === 0) {
        v = -buscar(profundidad - 1, -beta, -alpha, 1);
      } else {
        v = -buscar(profundidad - 1, -alpha - 1, -alpha, 1);

        if (!interrumpido && v > alpha && v < beta) {
          v = -buscar(profundidad - 1, -beta, -alpha, 1);
        }
      }

      pos.deshacer();

      if (interrumpido) {
        completo = false;
        break;
      }

      if (v > valor) {
        valor = v;
        candidato = j;
      }

      if (v > alpha) alpha = v;
    }

    if (!completo) break;

    mejor = candidato;
    mejorValor = valor;

    TT[inicio] = {
      depth: profundidad,
      score: valor,
      move: mejor,
      flag: 0
    };

    // No comenzar otra iteración si queda poco tiempo.
    if (partida.tiempo() < 1.5) break;
  }

  return mejor;
}
