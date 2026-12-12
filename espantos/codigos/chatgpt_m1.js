function decidir(estado) {
    "use strict";

    var yo = estado.yo;
    var casa = estado.casa;
    var memoria = estado.memoria || (estado.memoria = {});
    var rejilla = casa.rejilla;
    var ancho = casa.ancho || 33;
    var alto = casa.alto || 23;
    var visibles = estado.visibles;
    var dx, dy, d, i, j, k, c, f, idx, nx, ny;
    var x, y, objetivo, modo, accion, peligro;
    var fantasmas = visibles.espantos || [];
    var llaves = visibles.llaves || [];
    var escondites = visibles.escondites || [];
    var px = yo.x;
    var py = yo.y;

    function distancia(a, b, c, e) {
        var vx = a - c;
        var vy = b - e;
        return Math.sqrt(vx * vx + vy * vy);
    }

    function libre(c, f) {
        return c >= 0 && c < ancho &&
            f >= 0 && f < alto &&
            rejilla[f] &&
            rejilla[f][c] === ".";
    }

    function centro(c, f) {
        return { x: c + 0.5, y: f + 0.5 };
    }

    function indice(c, f) {
        return f * ancho + c;
    }

    function lineaLibre(x1, y1, x2, y2) {
        var pasos = Math.ceil(
            Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)) * 4
        );
        var t, c, f;

        for (var n = 1; n <= pasos; n++) {
            t = n / pasos;
            c = Math.floor(x1 + (x2 - x1) * t);
            f = Math.floor(y1 + (y2 - y1) * t);

            if (!libre(c, f)) return false;
        }
        return true;
    }

    function buscar(origenX, origenY) {
        var inicioC = Math.floor(origenX);
        var inicioF = Math.floor(origenY);
        var total = ancho * alto;
        var dist = new Array(total);
        var primero = new Array(total);
        var cola = new Array(total);
        var cabeza = 0;
        var final = 0;
        var inicio, actual, cc, ff, vecino;
        var direcciones = [
            [1, 0], [-1, 0], [0, 1], [0, -1]
        ];

        for (var a = 0; a < total; a++) {
            dist[a] = -1;
            primero[a] = -1;
        }

        if (!libre(inicioC, inicioF)) return {
            dist: dist,
            primero: primero
        };

        inicio = indice(inicioC, inicioF);
        dist[inicio] = 0;
        cola[final++] = inicio;

        while (cabeza < final) {
            actual = cola[cabeza++];
            cc = actual % ancho;
            ff = Math.floor(actual / ancho);

            for (var b = 0; b < 4; b++) {
                nx = cc + direcciones[b][0];
                ny = ff + direcciones[b][1];

                if (!libre(nx, ny)) continue;

                vecino = indice(nx, ny);
                if (dist[vecino] !== -1) continue;

                dist[vecino] = dist[actual] + 1;
                primero[vecino] = actual === inicio
                    ? vecino
                    : primero[actual];

                cola[final++] = vecino;
            }
        }

        return { dist: dist, primero: primero };
    }

    function elegir(rutas, lista, tipo) {
        var mejor = null;
        var mejorCosto = Infinity;
        var pos, celda, distanciaRuta, amenaza, costo;
        var g, gd, target;

        for (var a = 0; a < lista.length; a++) {
            target = lista[a];
            if (!target || typeof target.x !== "number" ||
                typeof target.y !== "number") continue;

            var tc = Math.floor(target.x);
            var tf = Math.floor(target.y);

            if (!libre(tc, tf)) continue;

            celda = indice(tc, tf);
            distanciaRuta = rutas.dist[celda];

            if (distanciaRuta < 0) continue;

            amenaza = 0;

            for (var b = 0; b < fantasmas.length; b++) {
                g = fantasmas[b];
                gd = distancia(target.x, target.y, g.x, g.y);

                if (g.tipo === "llorona") {
                    amenaza += Math.max(0, 8 - gd) * 0.8;
                } else {
                    amenaza += Math.max(0, 10 - gd) * 0.65;
                }
            }

            costo = distanciaRuta + amenaza;

            if (tipo === "escondite" && !target.libre) continue;

            if (costo < mejorCosto) {
                mejorCosto = costo;
                pos = rutas.primero[celda];
                mejor = {
                    x: target.x,
                    y: target.y,
                    paso: pos,
                    distancia: distanciaRuta
                };
            }
        }

        return mejor;
    }

    function movimiento(rutas, destino, velocidad) {
        if (!destino) return {};

        var celda = rutas.primero[
            indice(Math.floor(destino.x), Math.floor(destino.y))
        ];

        if (celda === undefined || celda < 0) return {};

        var siguiente = centro(
            celda % ancho,
            Math.floor(celda / ancho)
        );

        if (distancia(px, py, siguiente.x, siguiente.y) < 0.13) {
            return {
                ir: centro(
                    Math.floor(destino.x),
                    Math.floor(destino.y)
                ),
                modo: velocidad
            };
        }

        return {
            ir: siguiente,
            modo: velocidad
        };
    }

    if (yo.resultado) return {};

    if (yo.escondido) {
        var amenazaCerca = false;

        for (i = 0; i < fantasmas.length; i++) {
            if (distancia(px, py, fantasmas[i].x, fantasmas[i].y) < 7) {
                amenazaCerca = true;
            }
        }

        if (estado.llanto && estado.llanto.suena &&
            estado.llanto.volumen < 0.20) {
            amenazaCerca = true;
        }

        if (amenazaCerca) return {};

        return { accion: "dejar_escondite", modo: "sigilo" };
    }

    // Si ya tenemos llave, la prioridad absoluta es escapar.
    if (yo.llave) {
        var porton = casa.porton;

        if (distancia(px, py, porton.x, porton.y) <= 0.9) {
            return { accion: "escapar" };
        }

        objetivo = porton;
        modo = "sigilo";

        peligro = false;

        for (i = 0; i < fantasmas.length; i++) {
            if (distancia(px, py, fantasmas[i].x, fantasmas[i].y) < 5) {
                peligro = true;
            }
        }

        if (peligro) modo = "correr";

        var rutasSalida = buscar(px, py);
        return movimiento(rutasSalida, objetivo, modo);
    }

    // Recoger una llave que esté al alcance.
    for (i = 0; i < llaves.length; i++) {
        if (distancia(px, py, llaves[i].x, llaves[i].y) <= 0.9) {
            return { accion: "tomar", modo: "sigilo" };
        }
    }

    // Detectar amenazas.
    var amenaza = 0;
    var fantasmaCercano = null;
    var distanciaFantasma = Infinity;

    for (i = 0; i < fantasmas.length; i++) {
        d = distancia(px, py, fantasmas[i].x, fantasmas[i].y);

        if (d < distanciaFantasma) {
            distanciaFantasma = d;
            fantasmaCercano = fantasmas[i];
        }

        if (fantasmas[i].tipo === "llorona" && d < 5) {
            amenaza += (5 - d) * 1.3;
        }

        if (fantasmas[i].tipo === "juan" && d < 7 &&
            lineaLibre(px, py, fantasmas[i].x, fantasmas[i].y)) {
            amenaza += (7 - d) * 1.2;
        }
    }

    if (estado.llanto && estado.llanto.suena) {
        var distanciaEstimada = estado.llanto.volumen * 30;

        if (distanciaEstimada < 6) {
            amenaza += (6 - distanciaEstimada) * 0.8;
        }
    }

    var rutas = buscar(px, py);

    // Ante peligro, priorizar un escondite libre.
    if (amenaza > 1.5) {
        objetivo = elegir(rutas, escondites, "escondite");

        if (objetivo) {
            if (distancia(px, py, objetivo.x, objetivo.y) <= 0.9) {
                return { accion: "esconderse", modo: "sigilo" };
            }

            return movimiento(rutas, objetivo, "correr");
        }

        // Si no hay escondites disponibles, alejarse del espanto.
        if (fantasmaCercano) {
            var mejorPaso = null;
            var mejorDistancia = -1;
            var dirs = [
                [1, 0], [-1, 0], [0, 1], [0, -1]
            ];

            for (i = 0; i < 4; i++) {
                c = Math.floor(px) + dirs[i][0];
                f = Math.floor(py) + dirs[i][1];

                if (!libre(c, f)) continue;

                var candidato = centro(c, f);
                var seguridad = distancia(
                    candidato.x, candidato.y,
                    fantasmaCercano.x, fantasmaCercano.y
                );

                if (seguridad > mejorDistancia) {
                    mejorDistancia = seguridad;
                    mejorPaso = candidato;
                }
            }

            if (mejorPaso) {
                return { ir: mejorPaso, modo: "correr" };
            }
        }
    }

    // Elegir la llave alcanzable más conveniente.
    objetivo = elegir(rutas, llaves, "llave");

    if (objetivo) {
        if (distancia(px, py, objetivo.x, objetivo.y) <= 0.9) {
            return { accion: "tomar", modo: "sigilo" };
        }

        modo = amenaza > 0.5 ? "correr" : "sigilo";

        return movimiento(rutas, objetivo, modo);
    }

    // Si no hay llaves visibles, explorar los diez posibles emplazamientos.
    if (!memoria.visitados) memoria.visitados = {};

    var sitios = casa.sitiosLlave || [];
    var explorables = [];

    for (i = 0; i < sitios.length; i++) {
        var clave = String(i);

        if (memoria.visitados[clave]) continue;

        explorables.push({
            x: sitios[i].x,
            y: sitios[i].y,
            indice: i
        });
    }

    if (explorables.length === 0) {
        memoria.visitados = {};
        for (i = 0; i < sitios.length; i++) {
            explorables.push({
                x: sitios[i].x,
                y: sitios[i].y,
                indice: i
            });
        }
    }

    objetivo = elegir(rutas, explorables, "llave");

    if (objetivo) {
        if (distancia(px, py, objetivo.x, objetivo.y) <= 0.8) {
            memoria.visitados[String(objetivo.indice)] = true;
        }

        return movimiento(
            rutas,
            objetivo,
            amenaza > 0.5 ? "correr" : "sigilo"
        );
    }

    // Último recurso: permanecer en movimiento silencioso.
    return { modo: "sigilo" };
}