const NOMBRE = "CairoVector";

const ARCO_DEF = { medio: 3.66, alto: 2.44, balon: 0.11, distancia: 11 };
const PUNTOS_OBJETIVO = [
  { x: -3.28, y: 0.25 },
  { x:  3.28, y: 0.25 },
  { x: -3.22, y: 2.08 },
  { x:  3.22, y: 2.08 },
  { x: -2.95, y: 1.22 },
  { x:  2.95, y: 1.22 },
  { x:  0.00, y: 2.05 }
];

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function dist(x1, y1, x2, y2) {
  return Math.hypot(x1 - x2, y1 - y2);
}

function esFinito(n) {
  return typeof n === "number" && Number.isFinite(n);
}

function extraerTirosRival(tanda) {
  const tiros = [];
  const hist = Array.isArray(tanda.historial) ? tanda.historial : [];
  for (const p of hist) {
    if (p && p.pateador === "rival" && p.tiro && esFinito(p.tiro.x) && esFinito(p.tiro.y)) {
      tiros.push({
        x: p.tiro.x,
        y: p.tiro.y,
        fuerza: esFinito(p.tiro.fuerza) ? clamp(p.tiro.fuerza, 0, 1) : 0.5,
        resultado: p.resultado
      });
    }
  }
  const prev = Array.isArray(tanda.rivalAntes) ? tanda.rivalAntes : [];
  for (const p of prev) {
    if (p && p.rol === "patear" && p.tiro && esFinito(p.tiro.x) && esFinito(p.tiro.y)) {
      tiros.push({
        x: p.tiro.x,
        y: p.tiro.y,
        fuerza: esFinito(p.tiro.fuerza) ? clamp(p.tiro.fuerza, 0, 1) : 0.5,
        resultado: p.resultado,
        contraTi: !!p.contraTi
      });
    }
  }
  return tiros;
}

function extraerAtajadasRival(tanda) {
  const atos = [];
  const hist = Array.isArray(tanda.historial) ? tanda.historial : [];
  for (const p of hist) {
    if (p && p.pateador === "propio" && p.arquero && p.arquero.modo) {
      atos.push({ arquero: p.arquero, resultado: p.resultado });
    }
  }
  const prev = Array.isArray(tanda.rivalAntes) ? tanda.rivalAntes : [];
  for (const p of prev) {
    if (p && p.rol === "atajar" && p.arquero && p.arquero.modo) {
      atos.push({ arquero: p.arquero, resultado: p.resultado, contraTi: !!p.contraTi });
    }
  }
  return atos;
}

function evaluarCoberturaRival(atos, x, y) {
  if (!atos.length) return 0;
  let score = 0;
  const recientes = atos.slice(-24);
  for (let i = 0; i < recientes.length; i++) {
    const peso = 0.5 + 0.5 * ((i + 1) / recientes.length);
    const aq = recientes[i].arquero;
    if (aq.modo === "esperar") {
      const d = dist(x, y, 0, 1);
      if (d < 1.35) score += peso * (1.35 - d);
    } else if (aq.modo === "saltar" && esFinito(aq.x) && esFinito(aq.y)) {
      const d = dist(x, y, aq.x, aq.y);
      if (d < 1.65) score += peso * (1.65 - d);
    }
  }
  return score / recientes.length;
}

function elegirFuerzaOptima(tanda) {
  const diff = (tanda.marcador ? tanda.marcador.propio - tanda.marcador.rival : 0);
  const ronda = tanda.ronda || 1;
  if (tanda.muerteSubita) return 0.36;
  if (ronda >= 5 && diff <= -1) return 0.52;
  if (ronda >= 4 && diff >= 2) return 0.26;
  return 0.34;
}

function patear(tanda) {
  try {
    const arco = tanda && tanda.arco ? tanda.arco : ARCO_DEF;
    const maxX = Math.max(0.5, arco.medio - arco.balon - 0.14);
    const maxY = Math.max(0.5, arco.alto - arco.balon - 0.14);

    const fuerza = elegirFuerzaOptima(tanda);
    const radioDisp = 0.15 + 0.85 * fuerza * fuerza;
    const margenX = clamp(radioDisp * 0.65, 0.22, 0.72);
    const margenY = clamp(radioDisp * 0.55, 0.18, 0.55);

    const atos = extraerAtajadasRival(tanda);
    let mejor = PUNTOS_OBJETIVO[0];
    let mejorValor = -Infinity;

    for (const pt of PUNTOS_OBJETIVO) {
      const x = clamp(pt.x, -maxX + margenX * 0.35, maxX - margenX * 0.35);
      const y = clamp(pt.y, arco.balon + 0.14, maxY - margenY * 0.25);

      const cobertura = evaluarCoberturaRival(atos, x, y);
      const esquinaBonus = (Math.abs(x) / maxX) * 0.75 + (y / maxY) * 0.25;
      const ruido = (Math.random() - 0.5) * 0.22;
      const valor = esquinaBonus - cobertura * 1.45 + ruido;

      if (valor > mejorValor) {
        mejorValor = valor;
        mejor = { x, y };
      }
    }

    return {
      x: clamp(mejor.x, -arco.medio + 0.1, arco.medio - 0.1),
      y: clamp(mejor.y, arco.balon + 0.05, arco.alto - 0.05),
      fuerza: clamp(fuerza, 0, 1)
    };
  } catch (e) {
    return { x: 2.8, y: 0.4, fuerza: 0.35 };
  }
}

function atajar(tanda) {
  try {
    const arco = tanda && tanda.arco ? tanda.arco : ARCO_DEF;
    const tiros = extraerTirosRival(tanda);

    if (tiros.length === 0) {
      return Math.random() < 0.25
        ? { modo: "esperar" }
        : { modo: "saltar", x: Math.random() < 0.5 ? -2.2 : 2.2, y: 0.75 };
    }

    const recientes = tiros.slice(-20);
    let sumX = 0;
    let sumY = 0;
    let pesoTotal = 0;
    let cntIzq = 0;
    let cntDer = 0;
    let cntBajo = 0;
    let cntAlto = 0;
    let cntCentro = 0;

    for (let i = 0; i < recientes.length; i++) {
      const t = recientes[i];
      const peso = 0.4 + 0.6 * ((i + 1) / recientes.length);
      sumX += t.x * peso;
      sumY += t.y * peso;
      pesoTotal += peso;

      if (t.x < -0.9) cntIzq += peso;
      else if (t.x > 0.9) cntDer += peso;
      else cntCentro += peso;

      if (t.y < 1.05) cntBajo += peso;
      else cntAlto += peso;
    }

    const mediaX = sumX / pesoTotal;
    const mediaY = sumY / pesoTotal;

    const ultimo = recientes[recientes.length - 1];
    const rachaMismoLado =
      recientes.length >= 2 &&
      Math.sign(ultimo.x) !== 0 &&
      Math.sign(ultimo.x) === Math.sign(recientes[recientes.length - 2].x);

    const totalLados = cntIzq + cntDer + cntCentro;
    const sesgoCentro = totalLados > 0 ? cntCentro / totalLados : 0;

    if (sesgoCentro > 0.55 && Math.random() < 0.45) {
      return { modo: "esperar" };
    }

    let objetivoX;
    let objetivoY;

    if (rachaMismoLado && Math.random() < 0.55) {
      objetivoX = ultimo.x;
      objetivoY = ultimo.y;
    } else if (Math.random() < 0.7) {
      const lado = cntIzq >= cntDer ? -1 : 1;
      objetivoX = lado * clamp(Math.abs(mediaX), 1.35, arco.medio - 0.35);
      objetivoY = clamp(mediaY, 0.35, arco.alto - 0.35);
    } else {
      const lado = Math.random() < 0.5 ? -1 : 1;
      objetivoX = lado * (1.5 + Math.random() * 1.6);
      objetivoY = cntBajo >= cntAlto ? 0.45 + Math.random() * 0.65 : 1.35 + Math.random() * 0.75;
    }

    return {
      modo: "saltar",
      x: clamp(objetivoX, -arco.medio, arco.medio),
      y: clamp(objetivoY, 0, arco.alto)
    };
  } catch (e) {
    return { modo: "esperar" };
  }
}
