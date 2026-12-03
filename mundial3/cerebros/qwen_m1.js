const FORMACION = [
  {x: 2, y: 34},    // 0: arquero
  {x: 22, y: 14},   // 1: lateral derecho
  {x: 22, y: 27},   // 2: central
  {x: 22, y: 41},   // 3: central
  {x: 22, y: 54},   // 4: lateral izquierdo
  {x: 48, y: 17},   // 5: volante derecho
  {x: 48, y: 29},   // 6: central
  {x: 48, y: 39},   // 7: central
  {x: 48, y: 51},   // 8: volante izquierdo
  {x: 78, y: 27},   // 9: delantero
  {x: 78, y: 41}    // 10: delantero
];

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function decidir(estado) {
  const balon = estado.balon;
  const mios = estado.mios;
  const rivales = estado.rivales;
  
  let miCercanoIdx = 0, miCercanoDist = Infinity;
  for (let i = 0; i < 11; i++) {
    const d = dist(mios[i], balon);
    if (d < miCercanoDist) {
      miCercanoDist = d;
      miCercanoIdx = i;
    }
  }
  
  let rivalCercanoIdx = 0, rivalCercanoDist = Infinity;
  for (let i = 0; i < 11; i++) {
    const d = dist(rivales[i], balon);
    if (d < rivalCercanoDist) {
      rivalCercanoDist = d;
      rivalCercanoIdx = i;
    }
  }
  
  const tengoBalon = miCercanoDist < rivalCercanoDist && miCercanoDist < 1.5;
  const portadorRival = rivalCercanoDist < 1.5 ? rivalCercanoIdx : -1;
  
  const ordenes = [];
  
  for (let i = 0; i < 11; i++) {
    if (i === 0 && estado.mitad !== 4) {
      ordenes[i] = decidirArquero(estado, i, miCercanoIdx, tengoBalon);
    } else {
      ordenes[i] = decidirJugador(estado, i, miCercanoIdx, tengoBalon, portadorRival);
    }
  }
  
  return ordenes;
}

function decidirArquero(estado, i, miCercanoIdx, tengoBalon) {
  const balon = estado.balon;
  const mi = estado.mios[i];
  const orden = { ir: { x: 2, y: 34 } };
  
  const distBalon = dist(mi, balon);
  const yObj = 34 + (balon.y - 34) * 0.5;
  const yFinal = Math.max(30.34, Math.min(37.66, yObj));
  
  if (balon.x < 20 && balon.vx < -2 && distBalon < 10) {
    orden.ir = { x: Math.max(1, balon.x - 2), y: balon.y };
  } else {
    orden.ir = { x: Math.min(3, Math.max(0.5, balon.x * 0.05)), y: yFinal };
  }
  
  if (miCercanoIdx === i && distBalon < 1.3) {
    const target = encontrarObjetivoPase(estado, i);
    orden.patear = { 
      x: target.x, 
      y: target.y, 
      fuerza: 0.95, 
      altura: 0.7 
    };
  }
  
  return orden;
}

function encontrarObjetivoPase(estado, desdeIdx) {
  const mios = estado.mios;
  const rivales = estado.rivales;
  let mejor = null, mejorScore = -Infinity;
  
  for (let i = 1; i < 11; i++) {
    if (i === desdeIdx) continue;
    const comp = mios[i];
    
    let score = comp.x * 1.2 - Math.abs(comp.y - 34) * 0.5;
    
    for (let j = 0; j < 11; j++) {
      const d = dist(comp, rivales[j]);
      if (d < 5) score -= (5 - d) * 2;
    }
    
    if (score > mejorScore) {
      mejorScore = score;
      mejor = comp;
    }
  }
  
  return mejor || { x: 80, y: 34 };
}

function decidirJugador(estado, i, miCercanoIdx, tengoBalon, portadorRival) {
  const balon = estado.balon;
  const mi = estado.mios[i];
  const formacion = FORMACION[i];
  const orden = { ir: { x: formacion.x, y: formacion.y } };
  
  const distBalon = dist(mi, balon);
  const esCercano = (miCercanoIdx === i);
  
  if (balon.z > 1.3 && distBalon < 2.4) {
    orden.ir = { x: balon.x, y: balon.y };
    if (distBalon < 1.3) {
      const distAlArco = Math.hypot(105 - mi.x, 34 - mi.y);
      if (distAlArco < 30) {
        orden.patear = { x: 105, y: 34, fuerza: 0.6, altura: 0 };
      } else {
        orden.patear = { x: mi.x + 5, y: mi.y, fuerza: 0.3, altura: 0 };
      }
    }
    return orden;
  }
  
  if (esCercano) {
    orden.ir = { x: balon.x, y: balon.y };
    
    if (distBalon < 1.3) {
      const distAlArco = Math.hypot(105 - mi.x, 34 - mi.y);
      
      if (mi.x > 85 && distAlArco < 25) {
        orden.patear = { x: 105, y: 34, fuerza: 1, altura: 0 };
      } else if (mi.x > 70 && distAlArco < 35) {
        orden.patear = { x: 105, y: 34, fuerza: 0.9, altura: 0.1 };
      } else {
        const target = encontrarObjetivoPase(estado, i);
        const distTarget = dist(mi, target);
        const fuerza = Math.min(1, distTarget / 40);
        orden.patear = { 
          x: target.x + 2, 
          y: target.y, 
          fuerza: Math.max(0.4, fuerza), 
          altura: distTarget > 25 ? 0.4 : 0.1 
        };
      }
    }
  } else if (tengoBalon) {
    const xObj = Math.min(95, formacion.x + 15);
    const yObj = formacion.y + (balon.y - formacion.y) * 0.3;
    orden.ir = { x: xObj, y: yObj };
  } else {
    if (portadorRival >= 0) {
      const distAPortador = dist(mi, estado.rivales[portadorRival]);
      if (distAPortador < 15) {
        orden.ir = { x: estado.rivales[portadorRival].x, y: estado.rivales[portadorRival].y };
      } else {
        const xObj = formacion.x + (balon.x - formacion.x) * 0.3;
        const yObj = formacion.y + (balon.y - formacion.y) * 0.2;
        orden.ir = { x: Math.max(5, xObj), y: Math.max(5, Math.min(63, yObj)) };
      }
    } else {
      orden.ir = { x: balon.x, y: balon.y };
    }
  }
  
  return orden;
}
