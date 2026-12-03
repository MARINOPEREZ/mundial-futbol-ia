let memoriaCerebro = {
  ultimoTiempo: -1,
  posesionPrevia: null,
  ticksConBalon: 0,
  idJugadorConBalon: -1,
  tiroDesviadoSigno: 1
};

function decidir(estado) {
  const inicioMs = Date.now();
  const c = estado.cancha || {};
  const largo = c.largo || 105;
  const ancho = c.ancho || 68;
  const centroY = ancho / 2;
  const arcoMitad = (c.arco || 7.32) / 2;
  const areaX = c.areaX || 16.5;
  const areaY = c.areaY || 40.32;
  const alcance = c.alcance || 1.3;
  const alturaArco = c.alturaArco || 2.44;
  const alturaJugador = c.alturaJugador || 2.4;

  const balon = estado.balon || { x: largo / 2, y: centroY, z: 0, vx: 0, vy: 0, vz: 0 };
  const bx = Number.isFinite(balon.x) ? balon.x : largo / 2;
  const by = Number.isFinite(balon.y) ? balon.y : centroY;
  const bz = Number.isFinite(balon.z) ? balon.z : 0;
  const bvx = Number.isFinite(balon.vx) ? balon.vx : 0;
  const bvy = Number.isFinite(balon.vy) ? balon.vy : 0;

  const mios = Array.isArray(estado.mios) ? estado.mios : [];
  const rivales = Array.isArray(estado.rivales) ? estado.rivales : [];
  const mitad = estado.mitad || 1;
  const sinArqueros = mitad === 4;
  const saque = estado.saque || null;
  const tiempo = Number.isFinite(estado.tiempo) ? estado.tiempo : 0;

  if (tiempo < memoriaCerebro.ultimoTiempo) {
    memoriaCerebro.ticksConBalon = 0;
    memoriaCerebro.idJugadorConBalon = -1;
  }
  memoriaCerebro.ultimoTiempo = tiempo;

  const dist2 = (ax, ay, px, py) => {
    const dx = ax - px;
    const dy = ay - py;
    return dx * dx + dy * dy;
  };
  const dist = (ax, ay, px, py) => Math.sqrt(dist2(ax, ay, px, py));
  const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

  // Predicción simple de dónde estará el balón en t segundos (con leve amortiguación en piso)
  const predecirBalon = (t) => {
    const factorFreno = bz <= 0.15 ? Math.max(0.45, 1 - 0.35 * t) : 0.96;
    return {
      x: clamp(bx + bvx * t * factorFreno, 0.5, largo - 0.5),
      y: clamp(by + bvy * t * factorFreno, 0.5, ancho - 0.5)
    };
  };

  // Alcance efectivo de un jugador según altura del balón y área del arquero
  const alcanceEfectivo = (p, zAltura) => {
    const esArquero = p.n === 0 && !sinArqueros;
    const enAreaPropia = p.x <= areaX && Math.abs(p.y - centroY) <= areaY / 2;
    if (esArquero) {
      if (enAreaPropia && zAltura <= 2.8) return Math.max(alcance, 2.2);
      return zAltura <= 2.8 ? alcance : 0;
    }
    return zAltura <= alturaJugador ? alcance : 0;
  };

  // Identificar quién está más cerca del balón y quién lo tiene controlado
  let jugadorMasCercano = mios[0] || null;
  let menorDistMio = Infinity;
  let jugadorConBalon = null;

  for (let i = 0; i < mios.length; i++) {
    const p = mios[i];
    if (!p) continue;
    const pred = predecirBalon(0.18);
    const dPred = dist(p.x, p.y, pred.x, pred.y);
    const dAct = dist(p.x, p.y, bx, by);
    const dScore = dPred * 0.65 + dAct * 0.35;
    if (dScore < menorDistMio) {
      menorDistMio = dScore;
      jugadorMasCercano = p;
    }
    if (dAct <= alcanceEfectivo(p, bz) && bz <= 1.2) {
      if (!jugadorConBalon || dAct < dist(jugadorConBalon.x, jugadorConBalon.y, bx, by)) {
        jugadorConBalon = p;
      }
    }
  }

  if (jugadorConBalon) {
    if (memoriaCerebro.idJugadorConBalon === jugadorConBalon.n) {
      memoriaCerebro.ticksConBalon += 1;
    } else {
      memoriaCerebro.idJugadorConBalon = jugadorConBalon.n;
      memoriaCerebro.ticksConBalon = 1;
    }
  } else {
    memoriaCerebro.idJugadorConBalon = -1;
    memoriaCerebro.ticksConBalon = 0;
  }

  let rivalMasCercano = rivales[0] || null;
  let menorDistRival = Infinity;
  for (let i = 0; i < rivales.length; i++) {
    const r = rivales[i];
    if (!r) continue;
    const d = dist(r.x, r.y, bx, by);
    if (d < menorDistRival) {
      menorDistRival = d;
      rivalMasCercano = r;
    }
  }

  // Encontrar arquero rival para apuntar al lado opuesto
  let arqueroRival = null;
  for (let i = 0; i < rivales.length; i++) {
    if (rivales[i] && rivales[i].n === 0) {
      arqueroRival = rivales[i];
      break;
    }
  }

  // Elegir mejor punto de tiro al arco rival
  const calcularTiroAlArco = (p) => {
    const dArco = dist(p.x, p.y, largo, centroY);
    const margen = 0.75;
    const ySup = centroY + arcoMitad - margen;
    const yInf = centroY - arcoMitad + margen;
    let objetivoY = centroY;

    if (arqueroRival) {
      const distSup = Math.abs(ySup - arqueroRival.y);
      const distInf = Math.abs(yInf - arqueroRival.y);
      objetivoY = distSup >= distInf ? ySup : yInf;
    } else {
      objetivoY = p.y < centroY ? ySup : yInf;
    }

    // Pequeña variación alternada para no ser predecibles
    memoriaCerebro.tiroDesviadoSigno *= -1;
    objetivoY = clamp(objetivoY + memoriaCerebro.tiroDesviadoSigno * 0.2, yInf, ySup);

    // Fuerza ideal según distancia (máx 0.6 si es cabezazo)
    let fuerza = clamp(0.45 + (dArco / 42) * 0.55, 0.45, 1.0);
    if (bz > 1.3) {
      fuerza = Math.min(fuerza, 0.6);
    }
    const altura = dArco > 26 && bz <= 0.4 ? 0.18 : (dArco < 14 && bz <= 0.4 ? 0.12 : 0.05);
    return { x: largo, y: objetivoY, fuerza, altura };
  };

  // Evaluar si conviene patear a gol
  const convieneTirar = (p) => {
    const dArco = dist(p.x, p.y, largo, centroY);
    if (p.x > largo * 0.62 && dArco < 34) return true;
    if (p.x > largo * 0.52 && dArco < 24 && Math.abs(p.y - centroY) < 22) return true;
    return false;
  };

  // Encontrar mejor compañero para pase
  const buscarMejorPase = (p) => {
    let mejorComp = null;
    let mejorPuntaje = -Infinity;

    for (let i = 0; i < mios.length; i++) {
      const comp = mios[i];
      if (!comp || comp.n === p.n) continue;
      if (!sinArqueros && comp.n === 0 && p.x > 25) continue;

      const dComp = dist(p.x, p.y, comp.x, comp.y);
      if (dComp < 5.5 || dComp > 48) continue;

      // Verificar si hay rival muy cerca en la línea de pase
      let bloqueado = false;
      for (let j = 0; j < rivales.length; j++) {
        const r = rivales[j];
        if (!r) continue;
        const dRivalComp = dist(r.x, r.y, comp.x, comp.y);
        const dRivalP = dist(r.x, r.y, p.x, p.y);
        if (dRivalComp < 4.2 || dRivalP < 3.2) {
          bloqueado = true;
          break;
        }
      }
      if (bloqueado) continue;

      // Adelantar el pase ligeramente hacia donde corre el compañero
      const targetX = clamp(comp.x + (comp.vx || 0) * 0.25 + 2.5, 4, largo - 3);
      const targetY = clamp(comp.y + (comp.vy || 0) * 0.25, 3, ancho - 3);

      let puntaje = (targetX - p.x) * 1.4;
      if (targetX > largo * 0.68) puntaje += 18;
      if (dComp >= 10 && dComp <= 28) puntaje += 8;
      puntaje -= Math.abs(dComp - 18) * 0.25;

      if (puntaje > mejorPuntaje) {
        mejorPuntaje = puntaje;
        mejorComp = { comp, targetX, targetY, dComp };
      }
    }

    if (!mejorComp) return null;

    // Si es un pase largo o centro, usar altura
    const esCentro = mejorComp.targetX > largo * 0.75 && Math.abs(mejorComp.targetY - centroY) < 16 && Math.abs(p.y - centroY) > 18;
    const fuerza = clamp(0.24 + (mejorComp.dComp / 45) * 0.52, 0.22, 0.78);
    const altura = esCentro ? 0.45 : (mejorComp.dComp > 28 ? 0.35 : 0.05);

    return {
      x: mejorComp.targetX,
      y: mejorComp.targetY,
      fuerza,
      altura
    };
  };

  // Despeje de emergencia si estamos cerca de nuestro propio arco y el balón viene peligroso
  const despejeSeguro = (p) => {
    const ladoSalidaY = p.y < centroY ? 5 : ancho - 5;
    let mejorDespeje = { x: clamp(p.x + 28, 20, largo - 10), y: ladoSalidaY, fuerza: 0.72, altura: 0.35 };

    for (let i = 0; i < mios.length; i++) {
      const comp = mios[i];
      if (!comp || comp.n === 0 || comp.n === p.n) continue;
      if (comp.x > p.x + 8) {
        let libre = true;
        for (let j = 0; j < rivales.length; j++) {
          if (rivales[j] && dist(rivales[j].x, rivales[j].y, comp.x, comp.y) < 4.5) {
            libre = false;
            break;
          }
        }
        if (libre) {
          mejorDespeje = {
            x: clamp(comp.x + 2, 15, largo - 8),
            y: clamp(comp.y, 4, ancho - 4),
            fuerza: clamp(0.3 + dist(p.x, p.y, comp.x, comp.y) / 45 * 0.45, 0.3, 0.75),
            altura: 0.15
          };
          break;
        }
      }
    }
    return mejorDespeje;
  };

  // Formación base 4-4-2 dinámica según posición del balón en x
  const factorX = clamp(bx / largo, 0.1, 0.9);
  const offsetAtaque = (factorX - 0.5) * 34;

  const baseFormacion = [
    { x: 4.5, y: centroY },                       // 0: Arquero
    { x: 22 + offsetAtaque * 0.65, y: 12 },        // 1: Lateral izquierdo
    { x: 18 + offsetAtaque * 0.55, y: 26 },        // 2: Central izquierdo
    { x: 18 + offsetAtaque * 0.55, y: 42 },        // 3: Central derecho
    { x: 22 + offsetAtaque * 0.65, y: 56 },        // 4: Lateral derecho
    { x: 46 + offsetAtaque * 0.85, y: 10 },        // 5: Volante izquierdo
    { x: 42 + offsetAtaque * 0.85, y: 26 },        // 6: Mediocentro izquierdo
    { x: 42 + offsetAtaque * 0.85, y: 42 },        // 7: Mediocentro derecho
    { x: 46 + offsetAtaque * 0.85, y: 56 },        // 8: Volante derecho
    { x: 68 + offsetAtaque * 0.95, y: 25 },        // 9: Delantero izquierdo
    { x: 68 + offsetAtaque * 0.95, y: 43 }         // 10: Delantero derecho
  ];

  const ordenes = [];

  for (let i = 0; i < 11; i++) {
    const p = mios[i] || { n: i, x: baseFormacion[i].x, y: baseFormacion[i].y, vx: 0, vy: 0 };
    const base = baseFormacion[i];

    // Posición táctica ajustada hacia el carril y profundidad del balón
    let irX = clamp(base.x + (by - centroY) * 0.08, 2, largo - 4);
    let irY = clamp(base.y + (by - base.y) * 0.22, 3, ancho - 3);

    // Caso especial: Arquero (n === 0) cuando hay arqueros (mitad !== 4)
    if (i === 0 && !sinArqueros) {
      const anguloArco = Math.atan2(by - centroY, Math.max(12, bx));
      const xArquero = clamp(3.2 + Math.cos(anguloArco) * 2.2, 1.5, 6.8);
      const yArquero = clamp(centroY + (by - centroY) * 0.22, centroY - arcoMitad + 0.6, centroY + arcoMitad - 0.6);

      let pateoArq = null;
      const dBalonArq = dist(p.x, p.y, bx, by);
      const alcArq = alcanceEfectivo(p, bz);

      if (dBalonArq <= alcArq && alcArq > 0) {
        // Si está en su área y el balón viene lento o medio, puede detenerlo o despejar rápido
        const velBalon = Math.hypot(bvx, bvy);
        if (bx < 15 && velBalon > 14) {
          pateoArq = despejeSeguro(p);
        } else if (bx > 10 || Math.random() < 0.35) {
          pateoArq = despejeSeguro(p);
        }
        // Si no pateamos, el arquero detiene/controla el balón sin que se le escape
      }

      ordenes.push(pateoArq ? { ir: { x: xArquero, y: yArquero }, patear: pateoArq } : { ir: { x: xArquero, y: yArquero } });
      continue;
    }

    // Jugadores de campo (o todos si mitad === 4 sin arqueros)
    const esPresionador = jugadorMasCercano && jugadorMasCercano.n === p.n;
    const tieneBalon = jugadorConBalon && jugadorConBalon.n === p.n;

    if (tieneBalon) {
      // Conducir o patear según contexto
      const rivalCerca = menorDistRival < 4.5;
      const enZonaPeligrosaPropia = p.x < 22 && rivalCerca;

      if (convieneTirar(p)) {
        ordenes.push({
          ir: { x: clamp(p.x + 5, 2, largo - 2), y: clamp(p.y, 3, ancho - 3) },
          patear: calcularTiroAlArco(p)
        });
        continue;
      }

      if (enZonaPeligrosaPropia) {
        ordenes.push({
          ir: { x: clamp(p.x + 6, 4, largo - 4), y: clamp(p.y, 4, ancho - 4) },
          patear: despejeSeguro(p)
        });
        continue;
      }

      // Si llevamos un rato conduciendo o hay presión rival fuerte, buscar pase
      if ((rivalCerca && memoriaCerebro.ticksConBalon >= 2) || memoriaCerebro.ticksConBalon >= 9) {
        const pase = buscarMejorPase(p);
        if (pase) {
          ordenes.push({
            ir: { x: clamp(p.x + 4, 4, largo - 4), y: clamp(p.y, 4, ancho - 4) },
            patear: pase
          });
          continue;
        }
      }

      // Conducir hacia el arco rival evitando la banda muy pegada
      const targetConduccionX = clamp(p.x + 8, 5, largo - 5);
      const targetConduccionY = clamp(p.y + (centroY - p.y) * 0.25, 6, ancho - 6);
      ordenes.push({ ir: { x: targetConduccionX, y: targetConduccionY } });
      continue;
    }

    // Si el jugador está dentro del alcance del balón y no lo tiene controlado aún
    const dBalon = dist(p.x, p.y, bx, by);
    const alc = alcanceEfectivo(p, bz);
    if (dBalon <= alc && alc > 0) {
      if (convieneTirar(p)) {
        ordenes.push({
          ir: { x: clamp(p.x + 4, 2, largo - 2), y: clamp(p.y, 3, ancho - 3) },
          patear: calcularTiroAlArco(p)
        });
        continue;
      }
      if (p.x < 20 && menorDistRival < 5) {
        ordenes.push({
          ir: { x: clamp(p.x + 5, 4, largo - 4), y: clamp(p.y, 4, ancho - 4) },
          patear: despejeSeguro(p)
        });
        continue;
      }
      // Si es el más cercano o está bien perfilado, pasar rápido o controlar
      const pase = buscarMejorPase(p);
      if (pase && (p.x < 35 || menorDistRival < 3.5)) {
        ordenes.push({
          ir: { x: clamp(p.x + 4, 4, largo - 4), y: clamp(p.y, 4, ancho - 4) },
          patear: pase
        });
        continue;
      }
      // Controlar el balón (omitir patear) y avanzar
      ordenes.push({
        ir: { x: clamp(p.x + 6, 4, largo - 4), y: clamp(p.y + (centroY - p.y) * 0.2, 5, ancho - 5) }
      });
      continue;
    }

    // El más cercano va a buscar el balón (respetando saque rival si aplica)
    if (esPresionador) {
      const pred = predecirBalon(0.22);
      let destX = pred.x;
      let destY = pred.y;

      if (saque === "rival") {
        // Mantener distancia mínima segura de 7.5m del balón durante saque rival
        const ang = Math.atan2(p.y - by, p.x - bx);
        destX = clamp(bx + Math.cos(ang) * 7.8, 3, largo - 3);
        destY = clamp(by + Math.sin(ang) * 7.8, 3, ancho - 3);
      }

      ordenes.push({ ir: { x: destX, y: destY } });
      continue;
    }

    // Desmarque ofensivo para delanteros y volantes cuando atacamos
    if (bx > largo * 0.55 && i >= 5) {
      irX = clamp(irX + 9, 15, largo - 6);
      if (i === 9 || i === 10) {
        irY = i === 9 ? clamp(centroY - 11, 10, ancho - 10) : clamp(centroY + 11, 10, ancho - 10);
      }
    }

    // Cobertura defensiva compacta cuando el balón está en nuestra mitad
    if (bx < largo * 0.45 && i >= 1 && i <= 4) {
      irX = clamp(Math.min(irX, bx - 4), 7, largo * 0.55);
    }

    // Si hay saque rival, asegurar que ningún jugador invada el radio de 7m del balón
    if (saque === "rival") {
      const dAlBalon = dist(irX, irY, bx, by);
      if (dAlBalon < 7.6) {
        const ang = Math.atan2(irY - by, irX - bx) || (i % 2 === 0 ? 0.5 : -0.5);
        irX = clamp(bx + Math.cos(ang) * 8.0, 2, largo - 2);
        irY = clamp(by + Math.sin(ang) * 8.0, 2, ancho - 2);
      }
    }

    // Salvaguarda de tiempo de ejecución (< 20 ms)
    if (Date.now() - inicioMs > 15) {
      while (ordenes.length < 11) {
        const idx = ordenes.length;
        const f = baseFormacion[idx] || { x: largo / 2, y: centroY };
        ordenes.push({ ir: { x: f.x, y: f.y } });
      }
      return ordenes;
    }

    ordenes.push({ ir: { x: irX, y: irY } });
  }

  return ordenes.slice(0, 11);
}
