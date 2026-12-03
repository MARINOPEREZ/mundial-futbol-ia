let memoria = {
  ultimoLado: 1,
  posesion: false
};

function decidir(estado) {
  const C = estado.cancha;
  const B = estado.balon;
  const mios = estado.mios;
  const rivales = estado.rivales;

  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }

  function dist(a, b) {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    return Math.hypot(dx, dy);
  }

  function libre(x, y, radio) {
    for (let r of rivales) {
      if (Math.hypot(r.x - x, r.y - y) < radio) return false;
    }
    return true;
  }

  function rivalMasCercano(x, y) {
    let mejor = 9999;
    for (let r of rivales) {
      mejor = Math.min(mejor, Math.hypot(r.x - x, r.y - y));
    }
    return mejor;
  }

  function estimarBalon() {
    return {
      x: clamp(B.x + B.vx * 0.6, 0, 105),
      y: clamp(B.y + B.vy * 0.6, 0, 68)
    };
  }

  function puedePatear(j) {
    return dist(j, B) <= C.alcance + 0.05;
  }

  function centroArcoRival() {
    return { x: 105, y: 34 };
  }

  function disparo(j) {
    let yObjetivo = 34;

    const arquero = rivales[0];
    if (arquero) {
      if (arquero.y > 34) yObjetivo = 31;
      else yObjetivo = 37;
    }

    return {
      x: 105,
      y: yObjetivo,
      fuerza: 1,
      altura: (B.z > 1.2 ? 0.1 : 0)
    };
  }

  function paseSeguro(j) {
    let mejor = null;
    let puntaje = -9999;

    for (let c of mios) {
      if (c.n === j.n) continue;

      const avance = c.x - j.x;
      const riesgo = rivalMasCercano(c.x, c.y);

      let p = avance * 2 + riesgo;

      if (c.x > 80) p += 15;
      if (c.n >= 8) p += 4;

      if (p > puntaje) {
        puntaje = p;
        mejor = c;
      }
    }

    if (!mejor) {
      mejor = mios[10];
    }

    const d = dist(j, mejor);

    return {
      x: mejor.x + mejor.vx * 0.8,
      y: mejor.y + mejor.vy * 0.8,
      fuerza: clamp(d / 35, 0.35, 1),
      altura: d > 25 ? 0.5 : 0
    };
  }

  const formacion = [
    { x: 4,  y: 34 }, // GK
    { x: 18, y: 10 },
    { x: 22, y: 25 },
    { x: 22, y: 43 },
    { x: 18, y: 58 },
    { x: 40, y: 12 },
    { x: 45, y: 28 },
    { x: 45, y: 40 },
    { x: 40, y: 56 },
    { x: 72, y: 24 },
    { x: 72, y: 44 }
  ];

  const pred = estimarBalon();

  let equipoAdelantado = clamp((B.x - 52.5) * 0.25, -14, 14);

  if (
    estado.marcador.propio < estado.marcador.rival &&
    (estado.duracion - estado.tiempo < 90 || estado.mitad >= 3)
  ) {
    equipoAdelantado += 10;
  }

  if (
    estado.marcador.propio > estado.marcador.rival &&
    estado.duracion - estado.tiempo < 60
  ) {
    equipoAdelantado -= 8;
  }

  const ordenes = [];

  for (let i = 0; i < 11; i++) {
    const j = mios[i];

    let destino = {
      x: formacion[i].x + equipoAdelantado,
      y: formacion[i].y
    };

    if (i === 0) {
      destino.x = clamp(Math.min(B.x * 0.18 + 2, 14), 2, 14);
      destino.y = clamp(B.y, 24, 44);

      if (estado.mitad === 4) {
        destino.x = 35;
      }
    } else {
      const influencia = i >= 9 ? 0.35 : (i >= 5 ? 0.23 : 0.14);

      destino.x += (pred.x - 52.5) * influencia;
      destino.y += (pred.y - 34) * influencia;
    }

    destino.x = clamp(destino.x, 0, 105);
    destino.y = clamp(destino.y, 0, 68);

    ordenes[i] = { ir: destino };
  }

  let recuperador = 1;
  let mejorD = 9999;

  for (let i = 1; i < 11; i++) {
    const d = dist(mios[i], pred);
    if (d < mejorD) {
      mejorD = d;
      recuperador = i;
    }
  }

  ordenes[recuperador].ir = pred;

  let segundo = -1;
  mejorD = 9999;

  for (let i = 1; i < 11; i++) {
    if (i === recuperador) continue;
    const d = dist(mios[i], pred);
    if (d < mejorD) {
      mejorD = d;
      segundo = i;
    }
  }

  if (segundo >= 0) {
    ordenes[segundo].ir = {
      x: clamp(pred.x + 4, 0, 105),
      y: clamp(pred.y, 0, 68)
    };
  }

  for (let i = 0; i < 11; i++) {
    const j = mios[i];

    if (!puedePatear(j)) continue;

    memoria.posesion = true;

    const cercaArco = j.x > 82;
    const muyCerca = j.x > 92;

    if (i === 0) {
      ordenes[i].patear = {
        x: 72,
        y: libre(72, 20, 8) ? 20 : 48,
        fuerza: 1,
        altura: 0.75
      };
      continue;
    }

    if (estado.saque === "propio") {
      const objetivo = paseSeguro(j);
      ordenes[i].patear = objetivo;
      continue;
    }

    if (muyCerca) {
      ordenes[i].patear = disparo(j);
      continue;
    }

    if (cercaArco && rivalMasCercano(j.x, j.y) < 3.5) {
      ordenes[i].patear = disparo(j);
      continue;
    }

    if (j.x > 70) {
      let delantero = mios[10].x > mios[9].x ? mios[10] : mios[9];

      if (delantero.x > j.x + 3) {
        ordenes[i].patear = {
          x: delantero.x + 4,
          y: delantero.y,
          fuerza: 0.8,
          altura: 0.15
        };
      } else {
        ordenes[i].patear = disparo(j);
      }
      continue;
    }

    if (j.x > 50 && libre(j.x + 12, j.y, 6)) {
      // conducir
      continue;
    }

    ordenes[i].patear = paseSeguro(j);
  }

  if (estado.mitad === 4) {
    for (let i = 0; i < 11; i++) {
      if (i >= 7) {
        ordenes[i].ir = {
          x: clamp(B.x + 6, 0, 105),
          y: clamp(20 + (i - 7) * 9, 0, 68)
        };
      }
    }
  }

  return ordenes;
}
