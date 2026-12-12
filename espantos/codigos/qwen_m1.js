function decidir(estado) {
  'use strict';
  
  if (!estado.memoria.init) {
    estado.memoria.init = true;
    estado.memoria.llaves = [];
    estado.memoria.visitados = new Set();
    estado.memoria.camino = null;
    estado.memoria.destino = null;
    estado.memoria.contador = 0;
  }
  
  estado.memoria.contador++;
  const yo = estado.yo;
  const tiempo = estado.tiempo;
  const turno = Math.floor((150 - tiempo) * 10);
  const esMadrugada = estado.fase === 'madrugada';
  const periodoSeguro = turno < 120;
  
  actualizarMemoria(estado);
  
  if (yo.escondido) {
    const amenaza = evaluarAmenaza(estado);
    if (amenaza.nivel !== 'critico') {
      return {accion: 'dejar_escondite'};
    }
    return {};
  }
  
  if (yo.llave) {
    const distPorton = dist(yo, estado.casa.porton);
    if (distPorton < 0.9) {
      return {accion: 'escapar'};
    }
    
    const amenaza = evaluarAmenaza(estado);
    const camino = bfs(estado, yo, estado.casa.porton);
    if (camino) {
      const modo = (amenaza.nivel === 'critico' && yo.aguante > 0.4) ? 'correr' : 
                   (amenaza.nivel === 'alto' ? 'sigilo' : 'caminar');
      return {ir: camino, modo};
    }
  }
  
  const amenaza = evaluarAmenaza(estado);
  
  if (amenaza.nivel === 'critico') {
    const escondite = mejorEscondite(estado);
    if (escondite) {
      const d = dist(yo, escondite);
      if (d < 0.9) {
        return {accion: 'esconderse', modo: 'sigilo'};
      }
      const camino = bfs(estado, yo, escondite);
      if (camino) {
        return {ir: camino, modo: yo.aguante > 0.4 ? 'correr' : 'caminar'};
      }
    }
    
    const huida = calcularHuida(estado, amenaza);
    if (huida) {
      return {ir: huida, modo: yo.aguante > 0.4 ? 'correr' : 'caminar'};
    }
  }
  
  if (amenaza.nivel === 'alto') {
    const llave = llaveMasCercana(estado, 4);
    if (llave) {
      const d = dist(yo, llave);
      if (d < 0.9) {
        return {accion: 'tomar', modo: 'sigilo'};
      }
      const camino = bfs(estado, yo, llave);
      if (camino) {
        return {ir: camino, modo: 'sigilo'};
      }
    }
    
    const escondite = mejorEscondite(estado);
    if (escondite) {
      const d = dist(yo, escondite);
      if (d < 0.9) {
        return {accion: 'esconderse', modo: 'sigilo'};
      }
      const camino = bfs(estado, yo, escondite);
      if (camino) {
        return {ir: camino, modo: 'sigilo'};
      }
    }
  }
  
  const llave = llaveMasCercana(estado, Infinity);
  if (llave) {
    const d = dist(yo, llave);
    if (d < 0.9) {
      return {accion: 'tomar', modo: 'sigilo'};
    }
    const camino = bfs(estado, yo, llave);
    if (camino) {
      const modo = periodoSeguro ? 'caminar' : 'sigilo';
      return {ir: camino, modo};
    }
  }
  
  const destino = explorar(estado);
  if (destino) {
    const camino = bfs(estado, yo, destino);
    if (camino) {
      const modo = periodoSeguro ? 'caminar' : 'sigilo';
      return {ir: camino, modo};
    }
  }
  
  return {modo: 'sigilo'};
}

function dist(a, b) {
  'use strict';
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

function actualizarMemoria(estado) {
  'use strict';
  const x = Math.floor(estado.yo.x);
  const y = Math.floor(estado.yo.y);
  estado.memoria.visitados.add(x + ',' + y);
  
  for (const llave of estado.visibles.llaves) {
    const existe = estado.memoria.llaves.some(k => 
      Math.abs(k.x - llave.x) < 0.1 && Math.abs(k.y - llave.y) < 0.1
    );
    if (!existe) {
      estado.memoria.llaves.push({x: llave.x, y: llave.y});
    }
  }
}

function evaluarAmenaza(estado) {
  'use strict';
  const yo = estado.yo;
  let nivel = 'seguro';
  let enemigo = null;
  let distMin = Infinity;
  
  for (const e of estado.visibles.espantos) {
    const d = dist(yo, e);
    if (d < distMin) {
      distMin = d;
      enemigo = e;
    }
    
    if (d < 2) {
      nivel = 'critico';
    } else if (d < 5 && e.teSigue) {
      nivel = 'alto';
    } else if (d < 8 && nivel === 'seguro') {
      nivel = 'medio';
    }
  }
  
  if (estado.llanto.suena && nivel === 'seguro') {
    const dLlorona = estado.llanto.volumen * 30;
    if (dLlorona < 5) nivel = 'medio';
  }
  
  return {nivel, enemigo, distMin};
}

function bfs(estado, inicio, fin) {
  'use strict';
  const rejilla = estado.casa.rejilla;
  const ancho = estado.casa.ancho;
  const alto = estado.casa.alto;
  
  const ix = Math.floor(inicio.x);
  const iy = Math.floor(inicio.y);
  const fx = Math.floor(fin.x);
  const fy = Math.floor(fin.y);
  
  if (ix === fx && iy === fy) {
    return {x: fin.x, y: fin.y};
  }
  
  const cola = [{x: ix, y: iy, primero: null}];
  const visited = new Set();
  visited.add(ix + ',' + iy);
  
  const dirs = [[0,-1],[0,1],[-1,0],[1,0]];
  
  while (cola.length > 0) {
    const actual = cola.shift();
    
    for (const [dx, dy] of dirs) {
      const nx = actual.x + dx;
      const ny = actual.y + dy;
      const key = nx + ',' + ny;
      
      if (nx >= 0 && nx < ancho && ny >= 0 && ny < alto && 
          rejilla[ny][nx] === '.' && !visited.has(key)) {
        
        const primero = actual.primero || {x: nx, y: ny};
        
        if (nx === fx && ny === fy) {
          return {x: primero.x + 0.5, y: primero.y + 0.5};
        }
        
        visited.add(key);
        cola.push({x: nx, y: ny, primero});
      }
    }
  }
  
  return null;
}

function mejorEscondite(estado) {
  'use strict';
  const yo = estado.yo;
  let mejor = null;
  let dMin = Infinity;
  
  for (const e of estado.visibles.escondites) {
    if (e.libre) {
      const d = dist(yo, e);
      if (d < dMin && d < 8) {
        dMin = d;
        mejor = e;
      }
    }
  }
  
  return mejor;
}

function calcularHuida(estado, amenaza) {
  'use strict';
  const yo = estado.yo;
  const e = amenaza.enemigo;
  
  if (!e) return {x: yo.x, y: yo.y};
  
  const dx = yo.x - e.x;
  const dy = yo.y - e.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  
  if (d < 0.1) return {x: yo.x + 1, y: yo.y};
  
  const factor = 4 / d;
  let nx = yo.x + dx * factor;
  let ny = yo.y + dy * factor;
  
  nx = Math.max(0.5, Math.min(estado.casa.ancho - 0.5, nx));
  ny = Math.max(0.5, Math.min(estado.casa.alto - 0.5, ny));
  
  return {x: nx, y: ny};
}

function llaveMasCercana(estado, maxDist) {
  'use strict';
  const yo = estado.yo;
  let mejor = null;
  let dMin = maxDist;
  
  const todas = estado.visibles.llaves.concat(estado.memoria.llaves);
  
  for (const k of todas) {
    const d = dist(yo, k);
    if (d < dMin) {
      dMin = d;
      mejor = k;
    }
  }
  
  return mejor;
}

function explorar(estado) {
  'use strict';
  const ancho = estado.casa.ancho;
  const alto = estado.casa.alto;
  
  for (let i = 0; i < 100; i++) {
    const x = Math.floor(Math.random() * ancho);
    const y = Math.floor(Math.random() * alto);
    
    if (estado.casa.rejilla[y][x] === '.') {
      const key = x + ',' + y;
      if (!estado.memoria.visitados.has(key)) {
        return {x: x + 0.5, y: y + 0.5};
      }
    }
  }
  
  for (let i = 0; i < 50; i++) {
    const x = Math.floor(Math.random() * ancho);
    const y = Math.floor(Math.random() * alto);
    
    if (estado.casa.rejilla[y][x] === '.') {
      return {x: x + 0.5, y: y + 0.5};
    }
  }
  
  return null;
}