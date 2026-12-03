function decidir(estado) {
    const C = estado.cancha;
    const B = estado.balon;
    const M = estado.mios;
    const R = estado.rivales;

    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

    const bx = clamp(B.x + B.vx * 0.35, 0, 105);
    const by = clamp(B.y + B.vy * 0.35, 0, 68);
    const objetivo = { x: bx, y: by };

    const ordenes = [];

    let cercano = 0;
    let distanciaCercano = Infinity;

    for (let i = 0; i < 11; i++) {
        const d = dist(M[i], B);
        if (d < distanciaCercano) {
            distanciaCercano = d;
            cercano = i;
        }
    }

    let rivalCercano = null;
    let distanciaRival = Infinity;

    for (let i = 0; i < 11; i++) {
        const d = dist(R[i], B);
        if (d < distanciaRival) {
            distanciaRival = d;
            rivalCercano = R[i];
        }
    }

    const posesionPropia =
        distanciaCercano < 2.2 &&
        (distanciaCercano < distanciaRival || distanciaCercano < 1.3);

    function puntoSeguro(x, y) {
        return {
            x: clamp(x, 1, 104),
            y: clamp(y, 2, 66)
        };
    }

    function elegirPase(jugador) {
        let mejor = null;
        let mejorPuntaje = -Infinity;

        for (let i = 1; i < 11; i++) {
            if (i === jugador.n) continue;

            const compañero = M[i];
            const avance = compañero.x - M[jugador.n].x;
            const distancia = dist(compañero, M[jugador.n]);

            if (distancia < 8 || distancia > 38) continue;

            let espacio = 0;
            for (let j = 0; j < 11; j++) {
                const d = dist(compañero, R[j]);
                if (d < 5) espacio -= (5 - d) * 2;
            }

            const puntaje =
                avance * 2 +
                espacio -
                distancia * 0.25;

            if (puntaje > mejorPuntaje) {
                mejorPuntaje = puntaje;
                mejor = compañero;
            }
        }

        return mejor;
    }

    function patear(jugador) {
        const x = jugador.x;
        const y = jugador.y;

        if (x > 66) {
            const portero = R[0] || { x: 100, y: 34 };

            let destinoY = 34;
            if (portero.y < 34) destinoY = 38.5;
            else destinoY = 29.5;

            destinoY += (Math.random() - 0.5) * 2.5;

            return {
                x: 105,
                y: clamp(destinoY, 30, 38),
                fuerza: 0.82,
                altura: 0.02
            };
        }

        if (x > 48) {
            const pase = elegirPase(jugador);

            if (pase) {
                return {
                    x: clamp(pase.x + 5, x + 8, 104),
                    y: clamp(pase.y, 3, 65),
                    fuerza: clamp(dist(jugador, pase) / 45, 0.35, 0.85),
                    altura: 0.08
                };
            }

            return {
                x: 104,
                y: clamp(34 + (Math.random() - 0.5) * 12, 25, 43),
                fuerza: 0.95,
                altura: 0.12
            };
        }

        const pase = elegirPase(jugador);

        if (pase) {
            return {
                x: clamp(pase.x + 6, x + 8, 104),
                y: clamp(pase.y, 3, 65),
                fuerza: clamp(dist(jugador, pase) / 45, 0.35, 0.9),
                altura: 0.12
            };
        }

        return {
            x: 78,
            y: clamp(y + (Math.random() - 0.5) * 18, 5, 63),
            fuerza: 0.9,
            altura: 0.15
        };
    }

    for (let i = 0; i < 11; i++) {
        const p = M[i];

        let ir;

        if (i === 0 && estado.mitad !== 4) {
            const enArea =
                B.x < C.areaX + 5 &&
                Math.abs(B.y - 34) < C.areaY / 2 + 5;

            if (enArea) {
                ir = puntoSeguro(
                    clamp(B.x, 2, 13),
                    clamp(B.y, 24, 44)
                );
            } else {
                ir = puntoSeguro(
                    4 + Math.max(0, B.x - 60) * 0.05,
                    34 + (B.y - 34) * 0.15
                );
            }
        } else {
            const posiciones = [
                [12, 34],
                [25, 12],
                [25, 27],
                [25, 41],
                [25, 56],
                [43, 12],
                [43, 29],
                [43, 39],
                [43, 56],
                [64, 25],
                [64, 43]
            ];

            const base = posiciones[i];

            if (posesionPropia) {
                const avance = clamp((B.x - 35) * 0.35, 0, 20);
                ir = puntoSeguro(
                    base[0] + avance,
                    base[1] + (B.y - 34) * 0.18
                );
            } else {
                ir = puntoSeguro(
                    base[0] + (B.x - 52) * 0.25,
                    base[1] + (B.y - 34) * 0.2
                );
            }
        }

        const d = dist(p, objetivo);

        if (i !== 0 || estado.mitad === 4) {
            if (i === cercano || d < 18) {
                ir = puntoSeguro(bx, by);
            } else if (!posesionPropia && d < 35) {
                ir = puntoSeguro(
                    bx + (p.x - bx) * 0.12,
                    by + (p.y - by) * 0.12
                );
            }
        }

        const orden = { ir: ir };

        if (distanciaCercano < 1.3 && i === cercano) {
            orden.patear = patear(p);
        }

        ordenes.push(orden);
    }

    return ordenes;
}
