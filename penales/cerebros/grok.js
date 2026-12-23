const NOMBRE = "GrokArquero";

// Constantes del arco (para claridad)
const POSTE = 3.66;
const TRAVESAÑO = 2.44;
const RADIO_BALON = 0.11;
const META_X = 3.55;   // límite efectivo para gol
const META_Y = 2.33;

// Puntos de tiro preferidos (esquinas interiores con margen de error)
const TIROS = [
  { x: -3.15, y: 0.35 },  // bajo izquierda
  { x:  3.15, y: 0.35 },  // bajo derecha
  { x: -3.05, y: 2.05 },  // alto izquierda
  { x:  3.05, y: 2.05 },  // alto derecha
  { x: -2.70, y: 1.20 },  // media-baja izq
  { x:  2.70, y: 1.20 },  // media-baja der
  { x:  0.00, y: 2.15 },  // centro alto (sorpresa)
];

// Fuerzas típicas (balance velocidad vs precisión)
const FUERZAS = [0.72, 0.78, 0.85, 0.88, 0.92];

function rand(a, b) {
  return a + Math.random() * (b - a);
}

function elegir(arr) {
  return arr[(Math.random() * arr.length) | 0];
}

function clip(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

// Analiza historial del rival para detectar sesgos de lado / altura
function analizarRival(tanda) {
  const tiros = [];
  // Historial de esta tanda (cuando el rival pateó)
  if (tanda.historial) {
    for (const p of tanda.historial) {
      if (p.pateador === "rival" && p.tiro && typeof p.tiro.x === "number") {
        tiros.push(p.tiro);
      }
    }
  }
  // Historial previo del rival (cuando él pateó)
  if (tanda.rivalAntes) {
    for (const p of tanda.rivalAntes) {
      if (p.rol === "patear" && p.tiro && typeof p.tiro.x === "number") {
        tiros.push(p.tiro);
      }
    }
  }

  if (tiros.length < 3) return null;

  let sumX = 0, sumY = 0, n = 0;
  let izq = 0, der = 0, bajo = 0, alto = 0;
  for (const t of tiros) {
    sumX += t.x; sumY += t.y; n++;
    if (t.x < -0.8) izq++;
    else if (t.x > 0.8) der++;
    if (t.y < 1.0) bajo++;
    else if (t.y > 1.6) alto++;
  }
  return {
    mediaX: sumX / n,
    mediaY: sumY / n,
    sesgoIzq: izq / n,
    sesgoDer: der / n,
    sesgoBajo: bajo / n,
    sesgoAlto: alto / n,
    total: n
  };
}

function patear(tanda) {
  // Estrategia base: apuntar a esquinas con fuerza media-alta
  // Variamos según ronda y situación para no ser predecibles

  const ronda = tanda.ronda || 1;
  const muerte = !!tanda.muerteSubita;
  const marcador = tanda.marcador || { propio: 0, rival: 0 };
  const diff = (marcador.propio || 0) - (marcador.rival || 0);

  // En muerte súbita o cuando vamos perdiendo, un poco más de seguridad
  // (fuerza un poco menor = más precisión)
  let fuerzaBase = muerte || diff < 0 ? 0.78 : 0.86;

  // Elegir zona
  let idx;
  if (ronda <= 2 || Math.random() < 0.18) {
    // Primeros tiros o sorpresa: a veces centro alto
    idx = Math.random() < 0.22 ? 6 : (Math.random() * 4) | 0;
  } else {
    // Preferir esquinas
    idx = (Math.random() * 4) | 0;
    // Pequeña probabilidad de media altura
    if (Math.random() < 0.15) idx = 4 + ((Math.random() * 2) | 0);
  }

  const base = TIROS[idx];
  // Pequeña perturbación para no repetir exactamente el mismo punto
  const x = base.x + rand(-0.18, 0.18);
  const y = base.y + rand(-0.12, 0.15);

  // Fuerza con algo de ruido
  let fuerza = fuerzaBase + rand(-0.06, 0.07);
  fuerza = clip(fuerza, 0.55, 0.97);

  // En las últimas rondas de muerte súbita, a veces forzar un tiro muy potente a esquina
  if (muerte && ronda >= 8 && Math.random() < 0.28) {
    fuerza = 0.93 + rand(0, 0.05);
  }

  return { x, y, fuerza };
}

function atajar(tanda) {
  const stats = analizarRival(tanda);
  const ronda = tanda.ronda || 1;
  const muerte = !!tanda.muerteSubita;

  // Decisión: saltar o esperar
  // Esperar es bueno contra tiros lentos/centro; saltar contra esquinas potentes
  // Por defecto saltamos la mayoría de las veces (más cobertura potencial)

  let modoEsperar = false;

  // Si el rival tiende mucho al centro o tenemos pocos datos, a veces esperamos
  if (stats && stats.total >= 5) {
    const centroProb = 1 - (stats.sesgoIzq + stats.sesgoDer);
    if (centroProb > 0.45 && Math.random() < 0.35) {
      modoEsperar = true;
    }
  } else if (Math.random() < 0.18) {
    // Sin datos: pequeña probabilidad de esperar
    modoEsperar = true;
  }

  // En muerte súbita preferimos saltar (más agresivo)
  if (muerte && Math.random() < 0.7) modoEsperar = false;

  if (modoEsperar) {
    return { modo: "esperar" };
  }

  // Saltar: elegir punto de llegada
  let x, y;

  if (stats && stats.total >= 4) {
    // Sesgar hacia el lado que más usa el rival
    if (stats.sesgoIzq > 0.42 && Math.random() < 0.62) {
      x = rand(-3.2, -2.1);
    } else if (stats.sesgoDer > 0.42 && Math.random() < 0.62) {
      x = rand(2.1, 3.2);
    } else {
      // Según media o aleatorio
      if (Math.abs(stats.mediaX) > 1.0) {
        x = stats.mediaX > 0 ? rand(1.8, 3.25) : rand(-3.25, -1.8);
      } else {
        x = Math.random() < 0.5 ? rand(-3.25, -1.6) : rand(1.6, 3.25);
      }
    }

    // Altura
    if (stats.sesgoBajo > 0.45 && Math.random() < 0.55) {
      y = rand(0.25, 0.95);
    } else if (stats.sesgoAlto > 0.40 && Math.random() < 0.55) {
      y = rand(1.55, 2.25);
    } else {
      y = rand(0.4, 2.15);
    }
  } else {
    // Sin datos suficientes: saltos a esquinas o medias, con sesgo bajo
    const r = Math.random();
    if (r < 0.38) {
      // Esquina baja
      x = Math.random() < 0.5 ? rand(-3.25, -2.4) : rand(2.4, 3.25);
      y = rand(0.25, 0.85);
    } else if (r < 0.68) {
      // Esquina alta
      x = Math.random() < 0.5 ? rand(-3.2, -2.3) : rand(2.3, 3.2);
      y = rand(1.65, 2.25);
    } else {
      // Media altura / un poco más al centro
      x = Math.random() < 0.5 ? rand(-2.8, -1.3) : rand(1.3, 2.8);
      y = rand(0.7, 1.7);
    }
  }

  // Pequeña corrección aleatoria final
  x += rand(-0.15, 0.15);
  y += rand(-0.12, 0.12);

  // El motor ya recorta, pero nos aseguramos de valores razonables
  x = clip(x, -POSTE, POSTE);
  y = clip(y, 0, TRAVESAÑO);

  return { modo: "saltar", x, y };
}
