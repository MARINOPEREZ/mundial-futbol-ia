const NOMBRE = "Estratega X";

function azar(a, b) {
    return a + Math.random() * (b - a);
}

function limitar(v, min, max) {
    return Math.max(min, Math.min(max, v));
}

function patear(tanda) {
    const fuerza = 0.62;

    // Estudiar las decisiones anteriores del arquero rival.
    let izquierda = 0;
    let derecha = 0;
    let centro = 0;

    function analizarArquero(a) {
        if (!a || a.modo !== "saltar" ||
            !Number.isFinite(a.x)) return;

        if (a.x < -1) izquierda++;
        else if (a.x > 1) derecha++;
        else centro++;
    }

    // Historial de esta tanda.
    for (const p of tanda.historial || []) {
        if (p.pateador === "propio") {
            analizarArquero(p.arquero);
        }
    }

    // Historial del torneo contra este jugador.
    for (const p of tanda.rivalAntes || []) {
        if (p.contraTi && p.rol === "atajar") {
            analizarArquero(p.arquero);
        }
    }

    // Elegir preferentemente el lado menos defendido.
    let probIzquierda = 0.5;

    if (izquierda + derecha > 0) {
        probIzquierda = (derecha + 1.5) /
            (izquierda + derecha + 3);
    }

    const lado = Math.random() < probIzquierda ? -1 : 1;

    // Pequeñas variaciones evitan ser completamente predecible.
    const x = lado * azar(2.96, 3.10);
    const y = azar(1.80, 1.91);

    return {
        x: x,
        y: y,
        fuerza: fuerza
    };
}

function atajar(tanda) {
    const tiros = [];

    // Recopilar los tiros del rival.
    for (const p of tanda.historial || []) {
        if (p.pateador === "rival" && p.tiro &&
            Number.isFinite(p.tiro.x) &&
            Number.isFinite(p.tiro.y)) {
            tiros.push({
                x: p.tiro.x,
                y: p.tiro.y,
                peso: 3
            });
        }
    }

    for (const p of tanda.rivalAntes || []) {
        if (p.rol === "patear" && p.tiro &&
            Number.isFinite(p.tiro.x) &&
            Number.isFinite(p.tiro.y)) {
            tiros.push({
                x: p.tiro.x,
                y: p.tiro.y,
                peso: p.contraTi ? 2 : 1
            });
        }
    }

    // Sin información: cubrir una esquina aleatoria.
    if (tiros.length === 0) {
        const lado = Math.random() < 0.5 ? -1 : 1;

        return {
            modo: "saltar",
            x: lado * azar(2.6, 3.35),
            y: azar(1.4, 2.05)
        };
    }

    // Buscar la zona de mayor concentración de disparos.
    let mejorX = 0;
    let mejorY = 1;
    let mejorPuntuacion = -1;

    for (let i = 0; i < tiros.length; i++) {
        let sumaX = 0;
        let sumaY = 0;
        let sumaPeso = 0;

        for (let j = 0; j < tiros.length; j++) {
            const dx = tiros[i].x - tiros[j].x;
            const dy = tiros[i].y - tiros[j].y;
            const distancia2 = dx * dx + dy * dy;

            // Agrupar tiros próximos.
            if (distancia2 < 2.8 * 2.8) {
                const peso = tiros[j].peso *
                    Math.exp(-distancia2 / 3.5);

                sumaX += tiros[j].x * peso;
                sumaY += tiros[j].y * peso;
                sumaPeso += peso;
            }
        }

        if (sumaPeso > mejorPuntuacion) {
            mejorPuntuacion = sumaPeso;
            mejorX = sumaX / sumaPeso;
            mejorY = sumaY / sumaPeso;
        }
    }

    // Mezclar la predicción con variación aleatoria
    // para evitar que el rival explote una defensa fija.
    if (Math.random() < 0.18) {
        const lado = Math.random() < 0.5 ? -1 : 1;

        return {
            modo: "saltar",
            x: lado * azar(2.5, 3.4),
            y: azar(1.2, 2.2)
        };
    }

    return {
        modo: "saltar",
        x: limitar(mejorX + azar(-0.18, 0.18), -3.66, 3.66),
        y: limitar(mejorY + azar(-0.18, 0.18), 0, 2.44)
    };
}
