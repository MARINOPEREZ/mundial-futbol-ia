function decidir(estado) {
    "use strict";

    var yo = estado.yo, mem = estado.memoria || {};
    estado.memoria = mem;

    function dist(a, b, c, d) {
        var dx = a - c, dy = b - d;
        return Math.sqrt(dx * dx + dy * dy);
    }

    function celda(x, y) {
        return { c: Math.max(0, Math.min(estado.casa.ancho - 1, Math.floor(x))), f: Math.max(0, Math.min(estado.casa.alto - 1, Math.floor(y))) };
    }

    function centro(c, f) {
        return { x: c + 0.5, y: f + 0.5 };
    }

    function libre(c, f) {
        return f >= 0 &&
            f < estado.casa.alto &&
            c >= 0 &&
            c < estado.casa.ancho &&
            estado.casa.rejilla[f][c] === ".";
    }

    function bfs(destinos) {
        var ini = celda(yo.x, yo.y);
        var cola = [[ini.c, ini.f]];
        var usado = {};
        var padre = {};
        var i, k, clave, c, f, nc, nf;

        usado[ini.c + "," + ini.f] = 1;

        var metas = {};
        for (i = 0; i < destinos.length; i++) {
            metas[destinos[i].c + "," + destinos[i].f] = 1;
        }

        while (cola.length) {
            var actual = cola.shift();
            c = actual[0];
            f = actual[1];
            clave = c + "," + f;

            if (metas[clave]) {
                var paso = clave;
                while (padre[paso] && padre[paso] !== ini.c + "," + ini.f) {
                    paso = padre[paso];
                }
                var p = paso.split(",");
                return centro(+p[0], +p[1]);
            }

            var dirs = [[1,0],[-1,0],[0,1],[0,-1]];
            for (k = 0; k < 4; k++) {
                nc = c + dirs[k][0];
                nf = f + dirs[k][1];
                clave = nc + "," + nf;

                if (!usado[clave] && libre(nc, nf)) {
                    usado[clave] = 1;
                    padre[clave] = c + "," + f;
                    cola.push([nc, nf]);
                }
            }
        }

        return null;
    }

    function peligro() {
        var i, e, p = 0;

        for (i = 0; i < estado.visibles.espantos.length; i++) {
            e = estado.visibles.espantos[i];

            if (e.distancia < 2.2) {
                p = Math.max(p, 100);
            } else if (e.distancia < 4) {
                p = Math.max(p, 70);
            } else if (e.distancia < 6) {
                p = Math.max(p, 40);
            }
        }

        if (estado.llanto && estado.llanto.suena && estado.llanto.volumen < 0.12) {
            p = Math.max(p, 80);
        }

        return p;
    }

    function esconditeLibreCercano() {
        var vis = estado.visibles.escondites || [];
        var i, h, mejor = null, d, md = 999;

        for (i = 0; i < vis.length; i++) {
            h = vis[i];
            if (h.libre) {
                d = dist(yo.x, yo.y, h.x, h.y);
                if (d < md) {
                    md = d;
                    mejor = h;
                }
            }
        }
        return mejor;
    }

    function objetivoLlave() {
        var i, l, d, mejor = null, md = 999;

        for (i = 0; i < estado.visibles.llaves.length; i++) {
            l = estado.visibles.llaves[i];
            d = dist(yo.x, yo.y, l.x, l.y);
            if (d < md) {
                md = d;
                mejor = { x: l.x, y: l.y };
            }
        }

        if (mejor) {
            return mejor;
        }

        if (!mem.sitios) {
            mem.sitios = 0;
        }

        var sitios = estado.casa.sitiosLlave || [];
        if (!sitios.length) {
            return null;
        }

        var idx = mem.sitios % sitios.length;
        mem.sitios++;

        return { x: sitios[idx].x, y: sitios[idx].y };
    }

    if (yo.escondido) {
        if (peligro() < 40 || estado.quedan < 25) {
            return { accion: "dejar_escondite" };
        }
        return {};
    }

    if (yo.llave) {
        var dp = dist(yo.x, yo.y, estado.casa.porton.x, estado.casa.porton.y);

        if (dp <= 0.9) {
            return { accion: "escapar" };
        }

        var modoSalida = (yo.aguante > 0.55 && peligro() < 40) ? "correr" : "caminar";
        return {
            ir: { x: estado.casa.porton.x, y: estado.casa.porton.y },
            modo: modoSalida
        };
    }

    var riesgo = peligro();

    if (riesgo >= 80) {
        var esc = esconditeLibreCercano();

        if (esc) {
            if (dist(yo.x, yo.y, esc.x, esc.y) <= 0.9) {
                return { accion: "esconderse" };
            }

            return {
                ir: { x: esc.x, y: esc.y },
                modo: yo.aguante > 0.25 ? "correr" : "sigilo"
            };
        }
    }

    var i, llave;
    for (i = 0; i < estado.visibles.llaves.length; i++) {
        llave = estado.visibles.llaves[i];
        if (dist(yo.x, yo.y, llave.x, llave.y) <= 0.9) {
            return { accion: "tomar", modo: "sigilo" };
        }
    }

    var obj = objetivoLlave();

    if (!obj) {
        return {};
    }

    var ruta = bfs([celda(obj.x, obj.y)]);
    var destino = ruta || obj;

    return {
        ir: { x: destino.x, y: destino.y },
        modo: riesgo > 30 ? "sigilo" : (yo.aguante > 0.8 && estado.tiempo > 12 ? "correr" : "caminar")
    };
}