// Estado persistente entre ticks
let ultimoBalon = null;
let posesion = 0;
let ultimoGol = 0;
let formacion = "442";

function decidir(estado) {
  const C = estado.cancha;
  const B = estado.balon;
  const mios = estado.mios;
  const rivales = estado.rivales;
  const yo = mios;
  const ellos = rivales;
  const tiempo = estado.tiempo;
  const mitad = estado.mitad;
  const marcador = estado.marcador;
  const saque = estado.saque;
  const esExtra = mitad >= 3;
  const sinArquero = mitad === 4;

  // Helpers
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const dist3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z||0) - (b.z||0));
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const angulo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const puntoEnDireccion = (p, ang, d) => ({ x: p.x + Math.cos(ang)*d, y: p.y + Math.sin(ang)*d });
  const dentroCancha = (p) => ({
    x: clamp(p.x, 1, C.largo - 1),
    y: clamp(p.y, 1, C.ancho - 1)
  });
  const balonEnAire = B.z > 0.4;
  const balonBajo = B.z < 0.3;
  const velocidadBalon = Math.hypot(B.vx, B.vy, B.vz || 0);

  // Predecir posición del balón en t segundos (simple)
  function predecirBalon(t) {
    const freno = 0.985;
    let x = B.x, y = B.y, z = B.z || 0;
    let vx = B.vx, vy = B.vy, vz = B.vz || 0;
    for (let i = 0; i < t * 10; i++) {
      x += vx * 0.1;
      y += vy * 0.1;
      z += vz * 0.1;
      vx *= freno;
      vy *= freno;
      vz -= 9.8 * 0.1;
      if (z < 0) { z = 0; vz *= -0.4; }
    }
    return { x, y, z };
  }

  // Quién está más cerca del balón
  function masCercano(lista, punto = B) {
    let best = null, bestD = 1e9;
    for (const p of lista) {
      const d = dist(p, punto);
      if (d < bestD) { bestD = d; best = p; }
    }
    return { jugador: best, dist: bestD };
  }

  const miCercano = masCercano(yo);
  const rivalCercano = masCercano(ellos);
  const tengoBalon = miCercano.dist < rivalCercano.dist + 0.8 && miCercano.dist < 2.2;
  const rivalTiene = rivalCercano.dist < miCercano.dist - 0.5;

  // Actualizar memoria de posesión
  if (tengoBalon) posesion = Math.min(posesion + 1, 30);
  else if (rivalTiene) posesion = Math.max(posesion - 2, 0);
  else posesion = Math.max(posesion - 0.5, 0);

  // Zonas de formación (x relativa a ataque)
  const zonas = {
    arquero: { x: 4, y: 34 },
    def: [
      { x: 18, y: 12 }, { x: 16, y: 26 }, { x: 16, y: 42 }, { x: 18, y: 56 }
    ],
    mid: [
      { x: 38, y: 14 }, { x: 42, y: 28 }, { x: 42, y: 40 }, { x: 38, y: 54 }
    ],
    del: [
      { x: 72, y: 22 }, { x: 72, y: 46 }
    ]
  };

  // Ajuste dinámico según marcador y tiempo
  const gano = marcador.propio > marcador.rival;
  const pierdo = marcador.propio < marcador.rival;
  const empatados = marcador.propio === marcador.rival;
  const pocoTiempo = tiempo > 300 || (esExtra && tiempo > 420);
  const muyPoco = tiempo > 340 || (esExtra && tiempo > 450);

  // Empujar líneas según necesidad
  let empujar = 0;
  if (pierdo) empujar = 12;
  else if (empatados && pocoTiempo) empujar = 8;
  else if (gano && muyPoco) empujar = -6;
  else if (tengoBalon && posesion > 8) empujar = 6;

  // Posiciones base de cada jugador
  const posBase = [
    { x: 5, y: 34 }, // 0 arquero
    { x: 18 + empujar*0.4, y: 11 }, // 1
    { x: 16 + empujar*0.5, y: 25 }, // 2
    { x: 16 + empujar*0.5, y: 43 }, // 3
    { x: 18 + empujar*0.4, y: 57 }, // 4
    { x: 40 + empujar*0.7, y: 12 }, // 5
    { x: 44 + empujar*0.8, y: 27 }, // 6
    { x: 44 + empujar*0.8, y: 41 }, // 7
    { x: 40 + empujar*0.7, y: 56 }, // 8
    { x: 75 + empujar, y: 22 }, // 9
    { x: 75 + empujar, y: 46 }  // 10
  ];

  // Ajuste lateral del balón
  const balonY = clamp(B.y, 8, 60);
  for (let i = 1; i < 11; i++) {
    posBase[i].y += (balonY - 34) * 0.18;
  }

  // Función de orden vacía
  function orden(ir, patear = null) {
    const o = { ir: dentroCancha(ir) };
    if (patear) o.patear = patear;
    return o;
  }

  // ===== ARQUERO =====
  function decidirArquero(j) {
    if (sinArquero) {
      // En tiempo sin arqueros actúa como defensa
      return decidirDefensa(j, 0);
    }
    const area = B.x < 22 && B.y > 14 && B.y < 54;
    const pred = predecirBalon(0.35);
    let target = { x: 5, y: 34 };

    // Ir al balón si está dentro del área o muy cerca
    if (area || (B.x < 18 && dist(j, B) < 8)) {
      target = { x: clamp(pred.x, 2, 16), y: clamp(pred.y, 18, 50) };
    } else {
      // Posicionarse en la línea del balón
      target = { x: 4 + Math.min(B.x * 0.08, 6), y: clamp(B.y, 20, 48) };
    }

    // Si el balón está muy cerca → intentar atajar o despejar
    if (dist(j, B) < 2.8 && B.z < 2.9) {
      // Despeje fuerte hacia los costados o largo
      const lado = B.y < 34 ? 8 : 60;
      const fuerza = velocidadBalon > 16 ? 0.95 : 0.75;
      return orden(target, {
        x: 55 + Math.random()*20,
        y: lado,
        fuerza: fuerza,
        altura: 0.35
      });
    }
    return orden(target);
  }

  // ===== DEFENSAS =====
  function decidirDefensa(j, idx) {
    const base = posBase[idx];
    let target = { ...base };

    // Marcar al rival más peligroso en su zona
    const rivalesZona = ellos.filter(r => r.x < 55 && Math.abs(r.y - base.y) < 18);
    if (rivalesZona.length > 0) {
      const peligro = rivalesZona.reduce((a, b) => a.x < b.x ? a : b);
      target.x = clamp(peligro.x - 3, 8, 45);
      target.y = peligro.y;
    }

    // Si el balón está cerca, ir a interceptar
    if (B.x < 50 && dist(j, B) < 12) {
      const pred = predecirBalon(0.4);
      target = { x: pred.x - 1.5, y: pred.y };
    }

    // Despeje si tiene el balón
    if (dist(j, B) < 1.5 && !balonEnAire) {
      // Buscar compañero libre o despeje largo
      const compañeros = yo.filter(p => p.n > 4 && p.n !== j.n && p.x > j.x + 8);
      if (compañeros.length > 0) {
        const mejor = compañeros.reduce((a, b) => a.x > b.x ? a : b);
        return orden(target, {
          x: mejor.x + 5,
          y: mejor.y,
          fuerza: 0.55,
          altura: 0.25
        });
      }
      // Despeje de emergencia
      return orden(target, {
        x: 70,
        y: j.y < 34 ? 12 : 56,
        fuerza: 0.85,
        altura: 0.4
      });
    }
    return orden(target);
  }

  // ===== MEDIOS =====
  function decidirMedio(j, idx) {
    const base = posBase[idx];
    let target = { ...base };

    // Presión alta si no tenemos balón
    if (!tengoBalon && B.x > 35) {
      const pred = predecirBalon(0.3);
      if (dist(j, pred) < 14) {
        target = { x: pred.x - 1, y: pred.y };
      }
    }

    // Si tengo el balón → progresar o pasar
    if (dist(j, B) < 1.6) {
      // Buscar delanteros o medios adelantados
      const opciones = yo.filter(p => p.n >= 6 && p.n !== j.n && p.x > j.x + 5);
      let mejorPase = null;
      let mejorScore = -1;

      for (const c of opciones) {
        const d = dist(j, c);
        if (d > 8 && d < 32) {
          // Verificar si hay rival cerca del receptor
          const rivalCerca = ellos.some(r => dist(r, c) < 4);
          const score = (c.x - j.x) * 2 - (rivalCerca ? 15 : 0) - d * 0.3;
          if (score > mejorScore) {
            mejorScore = score;
            mejorPase = c;
          }
        }
      }

      if (mejorPase && mejorScore > 5) {
        const altura = dist(j, mejorPase) > 22 ? 0.45 : 0.15;
        return orden({ x: j.x + 2, y: j.y }, {
          x: mejorPase.x + 3,
          y: mejorPase.y,
          fuerza: clamp(dist(j, mejorPase) / 38, 0.35, 0.7),
          altura
        });
      }

      // Si no hay buen pase, avanzar con el balón
      target = { x: j.x + 12, y: clamp(j.y + (34 - j.y) * 0.2, 10, 58) };
      // O disparar si está cerca del área
      if (j.x > 70 && Math.abs(j.y - 34) < 22) {
        return orden(target, {
          x: 105,
          y: 34 + (Math.random() - 0.5) * 5,
          fuerza: 0.82,
          altura: 0.12
        });
      }
    }

    // Posicionamiento ofensivo
    if (tengoBalon) {
      target.x = Math.max(base.x, B.x - 8);
      target.y = base.y + (B.y - 34) * 0.25;
    }
    return orden(target);
  }

  // ===== DELANTEROS =====
  function decidirDelantero(j, idx) {
    const base = posBase[idx];
    let target = { ...base };

    // Movimiento de desmarque
    const lado = j.n === 9 ? -1 : 1;
    target.x = clamp(B.x + 8 + empujar * 0.5, 55, 98);
    target.y = clamp(34 + lado * 16 + (B.y - 34) * 0.3, 8, 60);

    // Si el balón viene aéreo cerca → anticipar
    if (balonEnAire && B.x > 50 && dist(j, B) < 10) {
      const pred = predecirBalon(0.55);
      target = { x: pred.x, y: pred.y };
    }

    // Si tengo el balón cerca del área → disparar o regatear
    if (dist(j, B) < 1.55) {
      const alArco = dist(j, { x: 105, y: 34 });
      const rivalEnMedio = ellos.some(r => r.x > j.x && dist(r, j) < 5.5);

      // Definición
      if (j.x > 78 || (j.x > 68 && Math.abs(j.y - 34) < 18)) {
        // Elegir esquina del arco
        const porteroRival = ellos[0];
        const ladoArco = (porteroRival.y < 34) ? 37.5 : 30.5;
        const altura = (Math.random() > 0.6 && j.x > 85) ? 0.22 : 0.08;
        return orden({ x: j.x + 1, y: j.y }, {
          x: 105.5,
          y: ladoArco + (Math.random() - 0.5) * 1.8,
          fuerza: clamp(0.65 + (105 - j.x) * 0.008, 0.6, 0.95),
          altura
        });
      }

      // Pase al otro delantero o medio
      const otro = yo.find(p => (p.n === 9 || p.n === 10) && p.n !== j.n);
      if (otro && dist(j, otro) < 18 && !ellos.some(r => dist(r, otro) < 3.5)) {
        return orden(target, {
          x: otro.x + 4,
          y: otro.y,
          fuerza: 0.4,
          altura: 0.1
        });
      }

      // Avanzar
      target = { x: j.x + 10, y: clamp(j.y + lado * 4, 10, 58) };
    }

    // Presión al arquero rival si está en posesión profunda
    if (B.x > 85 && rivalCercano.dist < 3) {
      target = { x: B.x - 2, y: B.y };
    }

    return orden(target);
  }

  // ===== DECISIÓN PRINCIPAL =====
  const ordenes = [];

  for (let i = 0; i < 11; i++) {
    const j = yo[i];
    let o;

    if (i === 0) {
      o = decidirArquero(j);
    } else if (i <= 4) {
      o = decidirDefensa(j, i);
    } else if (i <= 8) {
      o = decidirMedio(j, i);
    } else {
      o = decidirDelantero(j, i);
    }

    // Saques: si es saque propio y estamos cerca, patear
    if (saque === "propio" && dist(j, B) < 2.5) {
      // Saque hacia adelante
      o.patear = {
        x: 55 + Math.random() * 25,
        y: 20 + Math.random() * 28,
        fuerza: 0.6,
        altura: 0.35
      };
    }

    ordenes.push(o);
  }

  // Guardar estado
  ultimoBalon = { x: B.x, y: B.y, z: B.z };

  return ordenes;
}
