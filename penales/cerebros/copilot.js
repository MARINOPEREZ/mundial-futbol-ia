const NOMBRE = "CERBERO | Precision Adaptativa";

const PI = Math.PI;
const LIM_X = 3.55;
const LIM_Y = 2.33;

function limitar(v, a, b) {
    return Math.max(a, Math.min(b, v));
}

function distancia2(x1, y1, x2, y2) {
    const dx = x1 - x2;
    const dy = y1 - y2;
    return dx * dx + dy * dy;
}

function aleatorio(a, b) {
    return a + Math.random() * (b - a);
}

function normal() {
    return Math.sqrt(-2 * Math.log(Math.max(1e-12, Math.random()))) *
           Math.cos(2 * PI * Math.random());
}

function datos(tanda, rol, anteriores) {
    const salida = [];

    const h = Array.isArray(tanda.historial) ? tanda.historial : [];

    for (let i = 0; i < h.length; i++) {
        const p = h[i];
        if (!p) continue;

        if (rol === "arquero" && p.pateador === "rival") {
            salida.push(p);
        }

        if (rol === "tiro" && p.pateador === "propio") {
            salida.push(p);
        }
    }

    const prev = Array.isArray(anteriores) ? anteriores : [];

    for (let i = 0; i < prev.length; i++) {
        const p = prev[i];
        if (!p) continue;

        if (rol === "arquero" && p.rol === "atajar") {
            salida.push(p);
        }

        if (rol === "tiro" && p.rol === "patear") {
            salida.push(p);
        }
    }

    return salida;
}

function historialArqueroRival(tanda) {
    const a = [];
    const h = Array.isArray(tanda.historial) ? tanda.historial : [];

    for (let i = 0; i < h.length; i++) {
        const p = h[i];
        if (p && p.pateador === "propio" && p.arquero) {
            a.push({
                arquero: p.arquero,
                peso: 2.5
            });
        }
    }

    const prev = Array.isArray(tanda.rivalAntes) ? tanda.rivalAntes : [];

    for (let i = 0; i < prev.length; i++) {
        const p = prev[i];

        if (p && p.rol === "atajar" && p.arquero) {
            a.push({
                arquero: p.arquero,
                peso: p.contraTi ? 1.5 : 1
            });
        }
    }

    return a;
}

function radioSalto(x, y, fuerza) {
    const d = Math.sqrt(x * x + (y - 1) * (y - 1));
    const velocidad = 15 + 15 * fuerza;

    return Math.max(
        0.5,
        1.8 - 0.15 * d - 0.02 * (velocidad - 15)
    );
}

function radioEspera(fuerza) {
    const velocidad = 15 + 15 * fuerza;
    return Math.max(0, 0.7 + 8 * (11 / velocidad - 0.3));
}

function probabilidadCirculo(cx, cy, radio, x, y, dispersion) {
    const d = Math.sqrt(distancia2(cx, cy, x, y));

    if (d + dispersion <= radio) return 1;
    if (d >= radio + dispersion) return 0;

    if (dispersion <= 0) return d <= radio ? 1 : 0;

    const r = dispersion;
    const R = radio;

    if (d < 1e-9) {
        return limitar((R * R) / (r * r), 0, 1);
    }

    if (d + Math.min(r, R) <= Math.max(r, R)) {
        if (R >= r) return 1;
        return limitar((R * R) / (r * r), 0, 1);
    }

    const a = limitar((d*d + r*r - R*R) / (2*d*r), -1, 1);
    const b = limitar((d*d + R*R - r*r) / (2*d*R), -1, 1);

    const k = Math.max(
        0,
        (-d+r+R)*(d+r-R)*(d-r+R)*(d+r+R)
    );

    const area =
        r*r*Math.acos(a) +
        R*R*Math.acos(b) -
        0.5*Math.sqrt(k);

    return limitar(area / (PI*r*r), 0, 1);
}

function estimarArquero(registros) {
    let esperar = 1.5;
    let saltar = 1.5;

    const saltos = [];

    for (let i = 0; i < registros.length; i++) {
        const p = registros[i];
        const a = p.arquero;
        const w = p.peso;

        if (!a) continue;

        if (a.modo === "esperar" || a.modo === "quieto") {
            esperar += w;
        }

        if (a.modo === "saltar" &&
            Number.isFinite(a.x) &&
            Number.isFinite(a.y)) {

            saltar += w;

            saltos.push({
                x: limitar(a.x, -3.66, 3.66),
                y: limitar(a.y, 0, 2.44),
                peso: w
            });
        }
    }

    return {
        pEsperar: esperar / (esperar + saltar),
        saltos: saltos
    };
}

function peligroSalto(x, y, fuerza, modelo) {
    const dispersion = 0.15 + 0.85*fuerza*fuerza;

    let total = 0;
    let pesos = 0;

    for (let i = 0; i < modelo.saltos.length; i++) {
        const s = modelo.saltos[i];
        const r = radioSalto(s.x, s.y, fuerza);

        const p = probabilidadCirculo(
            s.x, s.y, r, x, y, dispersion
        );

        total += s.peso * p;
        pesos += s.peso;
    }

    if (pesos > 0) {
        return total / pesos;
    }

    return 0;
}

function estimarGol(x, y, fuerza, modelo) {
    const dispersion = 0.15 + 0.85*fuerza*fuerza;

    const puntos = 36;
    let dentro = 0;
    let supervivencia = 0;

    const rEspera = radioEspera(fuerza);

    for (let i = 0; i < puntos; i++) {
        const ang = 2 * PI * ((i * 0.618033988749895) % 1);
        const rad = dispersion * Math.sqrt((i + 0.5) / puntos);

        const px = x + rad * Math.cos(ang);
        const py = Math.max(0.11, y + rad * Math.sin(ang));

        if (Math.abs(px) > LIM_X || py > LIM_Y) continue;

        dentro++;

        const d = Math.sqrt(distancia2(px, py, 0, 1));

        const salvaEspera = d > rEspera ? 1 : 0;

        let salvaSalto = 0;
        let pesoTotal = 0;

        for (let j = 0; j < modelo.saltos.length; j++) {
            const s = modelo.saltos[j];
            const r = radioSalto(s.x, s.y, fuerza);

            salvaSalto += s.peso *
                (distancia2(px, py, s.x, s.y) > r*r ? 1 : 0);

            pesoTotal += s.peso;
        }

        if (pesoTotal > 0) {
            salvaSalto /= pesoTotal;
        } else {
            const rCentro = radioSalto(0, 1, fuerza);
            const rIzq = radioSalto(-2.15, 1.15, fuerza);
            const rDer = radioSalto(2.15, 1.15, fuerza);

            salvaSalto = (
                (distancia2(px, py, 0, 1) > rCentro*rCentro ? 1 : 0) +
                (distancia2(px, py, -2.15, 1.15) > rIzq*rIzq ? 1 : 0) +
                (distancia2(px, py, 2.15, 1.15) > rDer*rDer ? 1 : 0)
            ) / 3;
        }

        supervivencia +=
            modelo.pEsperar * salvaEspera +
            (1 - modelo.pEsperar) * salvaSalto;
    }

    const prob = supervivencia / puntos;

    return {
        prob: prob,
        dentro: dentro / puntos
    };
}

function patear(tanda) {
    try {
        const registros = historialArqueroRival(tanda);
        const modelo = estimarArquero(registros);

        const candidatos = [];

        const fuerzas = [
            0.25, 0.35, 0.45, 0.55,
            0.65, 0.75, 0.85, 0.95, 1
        ];

        const xs = [
            -3.05, -2.85, -2.65, -2.45, -2.2,
             2.2,  2.45,  2.65,  2.85,  3.05
        ];

        const ys = [
            0.11, 0.25, 0.45, 0.7,
            1.0, 1.35, 1.65, 1.9, 2.1
        ];

        for (let f = 0; f < fuerzas.length; f++) {
            for (let i = 0; i < xs.length; i++) {
                for (let j = 0; j < ys.length; j++) {
                    const fuerza = fuerzas[f];
                    const x = xs[i];
                    const y = ys[j];

                    const e = estimarGol(x, y, fuerza, modelo);

                    const puntuacion =
                        e.prob +
                        0.002 * e.dentro +
                        aleatorio(0, 0.012);

                    candidatos.push({
                        x: x,
                        y: y,
                        fuerza: fuerza,
                        valor: puntuacion
                    });
                }
            }
        }

        candidatos.sort(function(a, b) {
            return b.valor - a.valor;
        });

        const mejores = candidatos.slice(0, 8);

        let elegido = mejores[0];

        if (Math.random() < 0.23) {
            elegido = mejores[Math.floor(Math.random() * mejores.length)];
        }

        return {
            x: elegido.x,
            y: elegido.y,
            fuerza: elegido.fuerza
        };

    } catch (e) {
        return {
            x: Math.random() < 0.5 ? -2.8 : 2.8,
            y: 0.65,
            fuerza: 0.55
        };
    }
}

function tirosRival(tanda) {
    const lista = [];

    const h = Array.isArray(tanda.historial) ? tanda.historial : [];

    for (let i = 0; i < h.length; i++) {
        const p = h[i];

        if (p &&
            p.pateador === "rival" &&
            p.tiro &&
            Number.isFinite(p.tiro.x) &&
            Number.isFinite(p.tiro.y)) {

            lista.push({
                x: p.tiro.x,
                y: p.tiro.y,
                fuerza: Number.isFinite(p.tiro.fuerza)
                    ? limitar(p.tiro.fuerza, 0, 1) : 0.6,
                peso: 3
            });
        }
    }

    const prev = Array.isArray(tanda.rivalAntes)
        ? tanda.rivalAntes : [];

    for (let i = 0; i < prev.length; i++) {
        const p = prev[i];

        if (p &&
            p.rol === "patear" &&
            p.tiro &&
            Number.isFinite(p.tiro.x) &&
            Number.isFinite(p.tiro.y)) {

            lista.push({
                x: p.tiro.x,
                y: p.tiro.y,
                fuerza: Number.isFinite(p.tiro.fuerza)
                    ? limitar(p.tiro.fuerza, 0, 1) : 0.6,
                peso: p.contraTi ? 2 : 1
            });
        }
    }

    return lista;
}

function construirDistribucion(tiros) {
    const distribucion = [];

    const base = [
        [-2.9, 0.35, 1.0],
        [-2.9, 1.1, 0.8],
        [-2.9, 1.95, 0.8],
        [ 2.9, 0.35, 1.0],
        [ 2.9, 1.1, 0.8],
        [ 2.9, 1.95, 0.8],
        [-1.9, 0.35, 0.35],
        [ 1.9, 0.35, 0.35],
        [ 0, 0.35, 0.2],
        [ 0, 1.8, 0.15]
    ];

    for (let i = 0; i < base.length; i++) {
        distribucion.push({
            x: base[i][0],
            y: base[i][1],
            fuerza: 0.65,
            peso: base[i][2]
        });
    }

    let totalHist = 0;

    for (let i = 0; i < tiros.length; i++) {
        totalHist += tiros[i].peso;
    }

    const escala = totalHist > 0
        ? Math.min(1, 35 / totalHist)
        : 1;

    for (let i = 0; i < tiros.length; i++) {
        const t = tiros[i];

        distribucion.push({
            x: limitar(t.x, -3.55, 3.55),
            y: limitar(t.y, 0.11, 2.33),
            fuerza: t.fuerza,
            peso: t.peso * escala
        });
    }

    return distribucion;
}

function coberturaSalto(x, y, distribucion) {
    let cubiertos = 0;
    let total = 0;

    for (let i = 0; i < distribucion.length; i++) {
        const t = distribucion[i];

        const r = radioSalto(x, y, t.fuerza);

        const dispersionHist = 0.18 +
            0.35 * t.fuerza * t.fuerza;

        const p = probabilidadCirculo(
            x, y, r,
            t.x, t.y,
            dispersionHist
        );

        cubiertos += t.peso * p;
        total += t.peso;
    }

    return total > 0 ? cubiertos / total : 0;
}

function coberturaEspera(distribucion) {
    let cubiertos = 0;
    let total = 0;

    for (let i = 0; i < distribucion.length; i++) {
        const t = distribucion[i];

        const r = radioEspera(t.fuerza);

        const dispersionHist = 0.18 +
            0.35 * t.fuerza * t.fuerza;

        const p = probabilidadCirculo(
            0, 1, r,
            t.x, t.y,
            dispersionHist
        );

        cubiertos += t.peso * p;
        total += t.peso;
    }

    return total > 0 ? cubiertos / total : 0;
}

function atajar(tanda) {
    try {
        const tiros = tirosRival(tanda);
        const distribucion = construirDistribucion(tiros);

        const candidatos = [];

        for (let x = -3.3; x <= 3.31; x += 0.3) {
            for (let y = 0.2; y <= 2.31; y += 0.3) {
                const cobertura = coberturaSalto(
                    x, y, distribucion
                );

                candidatos.push({
                    x: x,
                    y: y,
                    valor: cobertura
                });
            }
        }

        candidatos.sort(function(a, b) {
            return b.valor - a.valor;
        });

        let mejor = candidatos[0];

        for (let paso = 0; paso < 2; paso++) {
            let nuevo = mejor;

            const escala = paso === 0 ? 0.12 : 0.04;

            for (let dx = -1; dx <= 1; dx++) {
                for (let dy = -1; dy <= 1; dy++) {
                    const x = limitar(
                        mejor.x + dx * escala,
                        -3.66, 3.66
                    );

                    const y = limitar(
                        mejor.y + dy * escala,
                        0, 2.44
                    );

                    const valor = coberturaSalto(
                        x, y, distribucion
                    );

                    if (valor > nuevo.valor) {
                        nuevo = {
                            x: x,
                            y: y,
                            valor: valor
                        };
                    }
                }
            }

            mejor = nuevo;
        }

        const espera = coberturaEspera(distribucion);

        if (espera > mejor.valor + 0.015) {
            return { modo: "esperar" };
        }

        let elegido = mejor;

        if (Math.random() < 0.12 && candidatos.length > 3) {
            const top = candidatos.slice(0, 5);
            elegido = top[Math.floor(Math.random() * top.length)];
        }

        return {
            modo: "saltar",
            x: limitar(elegido.x, -3.66, 3.66),
            y: limitar(elegido.y, 0, 2.44)
        };

    } catch (e) {
        return {
            modo: "saltar",
            x: Math.random() < 0.5 ? -2.1 : 2.1,
            y: 1.05
        };
    }
}
