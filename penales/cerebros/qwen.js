const NOMBRE = "Qwen-ElTirador";

// ---- utilidades del arco ----
const ARCO_MEDIO = 3.66;
const ARCO_ALTO  = 2.44;

function clamp(v, a, b){ return v < a ? a : (v > b ? b : v); }
function rnd(a, b){ return a + Math.random() * (b - a); }

// Rincón bajo: seguro frente a "esperar" (radio de reacción ~2.3 m no alcanza)
// y frente a saltos mal dirigidos. Sólo lo tapa un salto al MISMO rincón.
const ESQUINAS_BAJAS = [ { x:  3.0, y: 0.55 }, { x: -3.0, y: 0.55 } ];
const ESQUINAS_MEDIAS = [ { x:  3.1, y: 1.25 }, { x: -3.1, y: 1.25 } ];
const CENTRO_ALTO = { x: 0.0, y: 2.0 };   // castiga arqueros que saltan a los lados

// ------------------------------------------------------------------
// PATEADOR
// ------------------------------------------------------------------
function patear(tanda) {
    // Historial propio como pateador en esta tanda (si existe).
    const propios = (tanda && Array.isArray(tanda.historial))
        ? tanda.historial.filter(h => h.pateador === "propio")
        : [];

    // Sesgo anti-patrón: si repito mucho un lado, cambio de lado.
    let biasIzq = 0, biasDer = 0;
    for (let i = Math.max(0, propios.length - 3); i < propios.length; i++) {
        const t = propios[i].tiro;
        if (t && typeof t.x === "number") {
            if (t.x > 0) biasDer++; else if (t.x < 0) biasIzq++;
        }
    }

    // Elección principal: rincón bajo (máxima tasa de gol ~0.8+ vs arqueros medios).
    let objetivo = ESQUINAS_BAJAS[0];
    if (biasDer > biasIzq)      objetivo = ESQUINAS_BAJAS[1]; // voy al lado menos usado
    else if (biasIzq > biasDer) objetivo = ESQUINAS_BAJAS[0];
    else                        objetivo = ESQUINAS_BAJAS[Math.floor(Math.random() * 2)];

    // Un poco de variación de altura/fuerza para no ser predecible.
    const r = Math.random();
    if (r < 0.78) {
        // rincón bajo
        objetivo = ESQUINAS_BAJAS[Math.floor(Math.random() * 2)];
        return { x: objetivo.x + rnd(-0.15, 0.15), y: rnd(0.45, 0.75), fuerza: rnd(0.42, 0.50) };
    } else if (r < 0.92) {
        // rincón medio (por si el rival espera abajo)
        objetivo = ESQUINAS_MEDIAS[Math.floor(Math.random() * 2)];
        return { x: objetivo.x + rnd(-0.15, 0.15), y: rnd(1.15, 1.45), fuerza: rnd(0.40, 0.48) };
    } else {
        // centro alto tipo panenka (castiga saltos laterales)
        return { x: CENTRO_ALTO.x + rnd(-0.2, 0.2), y: CENTRO_ALTO.y, fuerza: rnd(0.25, 0.35) };
    }
}

// ------------------------------------------------------------------
// ARQUERO
// ------------------------------------------------------------------
function atajar(tanda) {
    // Historial del rival como pateador en esta tanda.
    const rivales = (tanda && Array.isArray(tanda.historial))
        ? tanda.historial.filter(h => h.pateador === "rival")
        : [];

    // Sesgo anti-patrón del rival: si tira mucho a un lado, cubro ese lado.
    let sesgoIzq = 0, sesgoDer = 0, sesgoAlto = 0;
    for (let i = Math.max(0, rivales.length - 3); i < rivales.length; i++) {
        const t = rivales[i].tiro;
        if (t && typeof t.x === "number") {
            if (t.x > 0) sesgoDer++; else if (t.x < 0) sesgoIzq++;
            if (typeof t.y === "number" && t.y > 1.6) sesgoAlto++;
        }
    }

    const r = Math.random();

    // Si sospecho panenka / centro alto, me quedo esperando (cubre el centro).
    if (sesgoAlto >= 2 || r < 0.12) {
        return { modo: "esperar" };
    }

    // Estrategia principal: saltar a un rincón bajo (cubre todo el círculo de
    // puntería de un tiro a esquina si acierto el lado).
    let lado;
    if (sesgoDer > sesgoIzq)      lado =  1;   // el rival va a la derecha -> cubro derecha
    else if (sesgoIzq > sesgoDer) lado = -1;   // cubro izquierda
    else                          lado = Math.random() < 0.5 ? 1 : -1;

    // A veces cubro el lado opuesto por si cambia de patrón.
    if (Math.random() < 0.25) lado = -lado;

    const xObj = clamp(lado * 3.0, -ARCO_MEDIO, ARCO_MEDIO);
    const yObj = clamp(rnd(0.5, 0.8), 0, ARCO_ALTO);

    return { modo: "saltar", x: xObj, y: yObj };
}
