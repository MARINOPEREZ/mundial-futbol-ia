const NOMBRE = "CAISSA-TACTICA";

function jugar(partida) {
    const pos = partida.posicion;
    const COLOR = partida.color;
    const SIGNO = COLOR === "blancas" ? 1 : -1;

    const VALOR = {
        p: 100, n: 325, b: 335,
        r: 510, q: 1000, k: 0
    };

    const INF = 10000000;
    const MATE = 1000000;

    const TT = new Map();
    const killers = Array.from({ length: 80 }, () => ["", ""]);
    const history = Object.create(null);

    let nodos = 0;
    let abortar = false;
    let mejorGlobal = "";
    let mejorAnterior = "";
    let edad = 0;

    const tiempoInicial = partida.tiempo();
    const movimientosIniciales = pos.jugadas();

    if (movimientosIniciales.length === 0) return "";

    if (movimientosIniciales.length === 1) {
        return movimientosIniciales[0];
    }

    mejorGlobal = movimientosIniciales[0];

    const tiempo = Math.max(0, tiempoInicial);
    const jugadasHechas = partida.historial.length;
    const fase = Math.min(1, jugadasHechas / 75);

    // Presupuesto conservador: nunca consumir todo el reloj.
    let presupuesto;

    if (tiempo > 120) {
        presupuesto = 1.7 + fase * 0.6;
    } else if (tiempo > 70) {
        presupuesto = 1.25;
    } else if (tiempo > 35) {
        presupuesto = 0.75;
    } else if (tiempo > 15) {
        presupuesto = 0.35;
    } else if (tiempo > 5) {
        presupuesto = 0.12;
    } else {
        presupuesto = Math.max(0.008, tiempo * 0.012);
    }

    // Reservar tiempo para posiciones críticas y finales.
    if (pos.jaque()) presupuesto *= 1.35;

    presupuesto = Math.min(
        presupuesto,
        Math.max(0.003, tiempo * 0.045)
    );

    let limite = Math.floor(presupuesto * 1000);
    limite = Math.max(3, limite);

    // También limitar operaciones de JavaScript, no solo nodos.
    const limiteTrabajo = Math.max(1000, limite * 65);
    let trabajo = 0;

    const columnas = "abcdefgh";

    function sq(i) {
        return columnas[i & 7] + (1 + (i >> 3));
    }

    function idx(s) {
        return (s.charCodeAt(1) - 49) * 8 +
               s.charCodeAt(0) - 97;
    }

    function blanco(p) {
        return p && p === p.toUpperCase();
    }

    function valor(p) {
        return VALOR[p.toLowerCase()] || 0;
    }

    function consumir() {
        nodos++;
        if (nodos >= limite) abortar = true;
    }

    function mover(j) {
        if (abortar) return false;
        consumir();
        if (abortar) return false;
        return pos.mover(j);
    }

    function legales() {
        if (abortar) return [];
        consumir();
        if (abortar) return [];
        return pos.jugadas();
    }

    function estado() {
        if (abortar) return "jugando";
        consumir();
        if (abortar) return "jugando";
        return pos.estado();
    }

    function piezaValorPosicional(p, i, final) {
        const tipo = p.toLowerCase();
        const esBlanca = blanco(p);
        const f = i & 7;
        const r = i >> 3;
        const avance = esBlanca ? r : 7 - r;

        const centro =
            (3.5 - Math.abs(f - 3.5)) +
            (3.5 - Math.abs(r - 3.5));

        const centroF = 3.5 - Math.abs(f - 3.5);

        switch (tipo) {
            case "p":
                return avance * 9 +
                       centroF * 5 +
                       (avance >= 4 ? (avance - 3) * 10 : 0);

            case "n":
                return centro * 12 -
                       (avance === 0 ? 18 : 0);

            case "b":
                return centro * 6 +
                       avance * 2;

            case "r":
                return avance * 3 +
                       (avance === 6 ? 20 : 0);

            case "q":
                return centro * 2;

            case "k":
                if (final) {
                    return centro * 12;
                }
                return -centro * 10 +
                       (avance === 0 ? 15 : 0) +
                       ((f <= 2 || f >= 6) ? 12 : 0);
        }

        return 0;
    }

    function evaluar() {
        trabajo += 64;

        const t = pos.tablero();
        let material = 0;
        let totalPesado = 0;
        let alfilesB = 0;
        let alfilesN = 0;

        for (let i = 0; i < 64; i++) {
            const p = t[i];
            if (!p) continue;

            const v = valor(p);
            const s = blanco(p) ? 1 : -1;

            material += s * v;

            if (p.toLowerCase() !== "p" &&
                p.toLowerCase() !== "k") {
                totalPesado += v;
            }

            if (p === "B") alfilesB++;
            if (p === "b") alfilesN++;
        }

        const final = totalPesado < 2400;

        let score = material;

        if (alfilesB >= 2) score += 35;
        if (alfilesN >= 2) score -= 35;

        const peonesB = new Array(8).fill(0);
        const peonesN = new Array(8).fill(0);

        for (let i = 0; i < 64; i++) {
            const p = t[i];
            if (!p) continue;

            const s = blanco(p) ? 1 : -1;
            score += s * piezaValorPosicional(p, i, final);

            if (p === "P") peonesB[i & 7]++;
            if (p === "p") peonesN[i & 7]++;
        }

        for (let f = 0; f < 8; f++) {
            if (peonesB[f] > 1) {
                score -= (peonesB[f] - 1) * 17;
            }

            if (peonesN[f] > 1) {
                score += (peonesN[f] - 1) * 17;
            }

            const izqB = f > 0 ? peonesB[f - 1] : 0;
            const derB = f < 7 ? peonesB[f + 1] : 0;
            const izqN = f > 0 ? peonesN[f - 1] : 0;
            const derN = f < 7 ? peonesN[f + 1] : 0;

            if (peonesB[f] && !izqB && !derB) {
                score -= 13 * peonesB[f];
            }

            if (peonesN[f] && !izqN && !derN) {
                score += 13 * peonesN[f];
            }
        }

        // Peones pasados.
        for (let i = 0; i < 64; i++) {
            const p = t[i];

            if (p !== "P" && p !== "p") continue;

            const f = i & 7;
            const r = i >> 3;
            let pasado = true;

            for (let df = -1; df <= 1; df++) {
                const ff = f + df;
                if (ff < 0 || ff > 7) continue;

                if (p === "P") {
                    for (let rr = r + 1; rr < 8; rr++) {
                        if (t[rr * 8 + ff] === "p") {
                            pasado = false;
                            break;
                        }
                    }
                } else {
                    for (let rr = r - 1; rr >= 0; rr--) {
                        if (t[rr * 8 + ff] === "P") {
                            pasado = false;
                            break;
                        }
                    }
                }

                if (!pasado) break;
            }

            if (pasado) {
                const avance = p === "P" ? r : 7 - r;
                const bonus = 12 + avance * avance * 5;
                score += p === "P" ? bonus : -bonus;
            }
        }

        return score * (pos.turno() === "blancas" ? 1 : -1);
    }

    function clave() {
        // Incluye turno, enroques y captura al paso.
        const f = pos.fen();
        const partes = f.split(" ");
        return partes.slice(0, 4).join(" ");
    }

    function puntuar(j, ply, ttMove) {
        if (j === ttMove) return 10000000;

        const origen = j.slice(0, 2);
        const destino = j.slice(2, 4);

        const atacante = pos.pieza(origen);
        const victima = pos.captura(j);

        let s = 0;

        if (victima) {
            s += 100000 +
                 16 * valor(victima) -
                 valor(atacante);
        }

        if (j.length === 5) {
            const promo = j[4];
            s += 90000 + valor(promo);
            if (promo !== "q") s -= 20000;
        }

        if (!victima) {
            if (killers[ply] && j === killers[ply][0]) {
                s += 80000;
            } else if (killers[ply] && j === killers[ply][1]) {
                s += 70000;
            }

            s += history[j] || 0;
        }

        const a = idx(origen);
        const b = idx(destino);

        const centroAntes =
            Math.abs((a & 7) - 3.5) +
            Math.abs((a >> 3) - 3.5);

        const centroDespues =
            Math.abs((b & 7) - 3.5) +
            Math.abs((b >> 3) - 3.5);

        s += (centroAntes - centroDespues) * 3;

        if (atacante.toLowerCase() === "p") {
            const avance =
                blanco(atacante) ?
                (b >> 3) - (a >> 3) :
                (a >> 3) - (b >> 3);

            s += avance * 4;
        }

        if (atacante.toLowerCase() === "k" &&
            Math.abs((a & 7) - (b & 7)) === 2) {
            s += 150;
        }

        return s;
    }

    function ordenar(lista, ply, ttMove) {
        const a = new Array(lista.length);

        for (let i = 0; i < lista.length; i++) {
            a[i] = {
                j: lista[i],
                s: puntuar(lista[i], ply, ttMove)
            };
        }

        a.sort((x, y) => y.s - x.s);
        return a;
    }

    function quietud(alpha, beta, ply, profundidadQ) {
        if (abortar) return 0;

        trabajo++;
        if (trabajo >= limiteTrabajo) {
            abortar = true;
            return 0;
        }

        if (ply >= 48) return evaluar();

        const enJaque = pos.jaque();
        const stand = evaluar();

        if (!enJaque) {
            if (stand >= beta) return beta;
            if (stand > alpha) alpha = stand;
        }

        if (profundidadQ <= 0 && !enJaque) {
            return alpha;
        }

        const lista = legales();
        if (abortar) return 0;

        if (lista.length === 0) {
            return enJaque ? -MATE + ply : 0;
        }

        const candidatas = [];

        for (let i = 0; i < lista.length; i++) {
            const j = lista[i];
            const cap = pos.captura(j);

            if (enJaque || cap || j.length === 5) {
                if (!enJaque && cap &&
                    profundidadQ < 3 &&
                    stand + valor(cap) + 180 < alpha &&
                    j.length !== 5) {
                    continue;
                }

                candidatas.push(j);
            }
        }

        if (!candidatas.length) return alpha;

        const orden = ordenar(candidatas, ply, "");

        for (let i = 0; i < orden.length; i++) {
            if (abortar) break;

            const j = orden[i].j;

            if (!mover(j)) continue;

            const score = -quietud(
                -beta,
                -alpha,
                ply + 1,
                profundidadQ - 1
            );

            pos.deshacer();

            if (abortar) return 0;

            if (score >= beta) return beta;
            if (score > alpha) alpha = score;
        }

        return alpha;
    }

    function buscar(depth, alpha, beta, ply, permitirNulo) {
        if (abortar) return 0;

        trabajo++;
        if (trabajo >= limiteTrabajo) {
            abortar = true;
            return 0;
        }

        if (ply >= 48) return evaluar();

        const enJaque = pos.jaque();

        if (depth <= 0) {
            return quietud(alpha, beta, ply, 5);
        }

        const alphaOriginal = alpha;
        const key = clave();
        const entrada = TT.get(key);

        let ttMove = "";

        if (entrada) {
            ttMove = entrada.move;

            if (entrada.depth >= depth &&
                Math.abs(entrada.score) < MATE - 1000) {

                if (entrada.flag === 0) return entrada.score;

                if (entrada.flag === 1 &&
                    entrada.score >= beta) {
                    return entrada.score;
                }

                if (entrada.flag === 2 &&
                    entrada.score <= alpha) {
                    return entrada.score;
                }
            }
        }

        // Extensión limitada para responder a jaques.
        if (enJaque && depth < 8) depth++;

        const lista = legales();
        if (abortar) return 0;

        if (lista.length === 0) {
            return enJaque ? -MATE + ply : 0;
        }

        // Evitar buscar posiciones claramente repetidas.
        const orden = ordenar(lista, ply, ttMove);

        let best = -INF;
        let bestMove = orden[0].j;
        let movimientosBuscados = 0;

        for (let i = 0; i < orden.length; i++) {
            if (abortar) break;

            const j = orden[i].j;
            const captura = pos.captura(j);
            const promocion = j.length === 5;

            if (!mover(j)) continue;

            let score;
            const nuevoDepth = depth - 1;

            // PVS: ventana completa para la primera jugada.
            if (movimientosBuscados === 0) {
                score = -buscar(
                    nuevoDepth,
                    -beta,
                    -alpha,
                    ply + 1,
                    true
                );
            } else {
                let reduccion = 0;

                // Late Move Reductions.
                if (
                    depth >= 3 &&
                    i >= 4 &&
                    !enJaque &&
                    !captura &&
                    !promocion &&
                    !pos.jaque()
                ) {
                    reduccion = depth >= 6 && i >= 9 ? 2 : 1;
                }

                score = -buscar(
                    Math.max(0, nuevoDepth - reduccion),
                    -alpha - 1,
                    -alpha,
                    ply + 1,
                    true
                );

                if (!abortar &&
                    score > alpha &&
                    reduccion > 0) {
                    score = -buscar(
                        nuevoDepth,
                        -alpha - 1,
                        -alpha,
                        ply + 1,
                        true
                    );
                }

                if (!abortar &&
                    score > alpha &&
                    score < beta) {
                    score = -buscar(
                        nuevoDepth,
                        -beta,
                        -alpha,
                        ply + 1,
                        true
                    );
                }
            }

            pos.deshacer();

            if (abortar) return 0;

            movimientosBuscados++;

            if (score > best) {
                best = score;
                bestMove = j;
            }

            if (score > alpha) {
                alpha = score;
            }

            if (alpha >= beta) {
                if (!captura && !promocion) {
                    if (killers[ply][0] !== j) {
                        killers[ply][1] = killers[ply][0];
                        killers[ply][0] = j;
                    }

                    history[j] = Math.min(
                        20000,
                        (history[j] || 0) + depth * depth
                    );
                }

                break;
            }
        }

        if (!abortar) {
            let flag = 0;

            if (best <= alphaOriginal) flag = 2;
            else if (best >= beta) flag = 1;

            if (TT.size > 35000) TT.clear();

            TT.set(key, {
                depth: depth,
                score: best,
                flag: flag,
                move: bestMove,
                age: edad
            });
        }

        return best;
    }

    // Libro de aperturas compacto, legalmente verificado.
    const libro = {
        "": ["e2e4", "d2d4"],
        "e2e4": ["c7c5", "e7e5"],
        "d2d4": ["d7d5", "g8f6"],
        "e2e4 e7e5": ["g1f3"],
        "e2e4 c7c5": ["g1f3"],
        "d2d4 d7d5": ["c2c4"],
        "d2d4 g8f6": ["c2c4"],
        "e2e4 e7e5 g1f3": ["b8c6"],
        "e2e4 c7c5 g1f3": ["d7d6", "b8c6"],
        "d2d4 d7d5 c2c4": ["e7e6", "c7c6"],
        "e2e4 e7e5 g1f3 b8c6": ["f1b5"],
        "e2e4 c7c5 g1f3 d7d6": ["d2d4"],
        "e2e4 c7c5 g1f3 b8c6": ["d2d4"],
        "d2d4 d7d5 c2c4 e7e6": ["b1c3"],
        "d2d4 d7d5 c2c4 c7c6": ["g1f3"],
        "e2e4 e7e5 g1f3 b8c6 f1b5": ["a7a6"],
        "e2e4 c7c5 g1f3 d7d6 d2d4": ["c5d4"],
        "e2e4 c7c5 g1f3 b8c6 d2d4": ["c5d4"],
        "d2d4 d7d5 c2c4 e7e6 b1c3": ["g8f6"],
        "d2d4 d7d5 c2c4 c7c6 g1f3": ["g8f6"]
    };

    // Usar el libro solo en la apertura y si es legal.
    if (jugadasHechas <= 10) {
        const secuencia = partida.historial.join(" ");
        const opciones = libro[secuencia];

        if (opciones) {
            for (let i = 0; i < opciones.length; i++) {
                if (movimientosIniciales.includes(opciones[i])) {
                    return opciones[i];
                }
            }
        }
    }

    // Orden inicial basado en principios estratégicos.
    const ordenInicial = ordenar(
        movimientosIniciales,
        0,
        ""
    );

    mejorGlobal = ordenInicial[0].j;

    let mejorScore = -INF;
    let profundidadCompletada = 0;

    // Búsqueda iterativa con límite de nodos.
    for (let depth = 1; depth <= 20; depth++) {
        if (abortar) break;

        // Evitar empezar una iteración que probablemente
        // no podrá completarse.
        if (depth > 1 && nodos > limite * 0.42) break;

        edad++;

        const key = clave();
        const entrada = TT.get(key);

        const orden = ordenar(
            movimientosIniciales,
            0,
            mejorAnterior || (entrada ? entrada.move : "")
        );

        let alpha = -INF;
        let beta = INF;

        let mejorLocal = "";
        let scoreLocal = -INF;
        let completo = true;

        for (let i = 0; i < orden.length; i++) {
            if (abortar) {
                completo = false;
                break;
            }

            const j = orden[i].j;

            if (!mover(j)) {
                completo = false;
                break;
            }

            let score;

            if (i === 0) {
                score = -buscar(
                    depth - 1,
                    -beta,
                    -alpha,
                    1,
                    true
                );
            } else {
                score = -buscar(
                    depth - 1,
                    -alpha - 1,
                    -alpha,
                    1,
                    true
                );

                if (!abortar &&
                    score > alpha &&
                    score < beta) {
                    score = -buscar(
                        depth - 1,
                        -beta,
                        -alpha,
                        1,
                        true
                    );
                }
            }

            pos.deshacer();

            if (abortar) {
                completo = false;
                break;
            }

            if (score > scoreLocal) {
                scoreLocal = score;
                mejorLocal = j;
            }

            if (score > alpha) alpha = score;
        }

        if (!completo || !mejorLocal) break;

        mejorGlobal = mejorLocal;
        mejorAnterior = mejorLocal;
        mejorScore = scoreLocal;
        profundidadCompletada = depth;

        if (mejorScore >= MATE - 100) break;

        // Conservar margen de seguridad para la devolución.
        if (nodos >= limite * 0.55) break;
        if (trabajo >= limiteTrabajo * 0.65) break;
    }

    // Garantía final: devolver exclusivamente una jugada legal.
    if (movimientosIniciales.includes(mejorGlobal)) {
        return mejorGlobal;
    }

    return movimientosIniciales[0];
}
