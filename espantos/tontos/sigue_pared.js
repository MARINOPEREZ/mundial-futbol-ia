// Personaje tonto del simulacro 2 (video 21). Está escrito como lo entregaría una IA: solo usa lo que trae
// `estado` y define decidir(estado).
// EL SIGUE-PARED: la regla de la mano derecha, como en un laberinto. Camina pegado a la pared y solo se despega si ve
// una llave a pocos pasos. Con llave, vuelve al portón. No mira a los espantos.

// ---- Utilidades (cada personaje trae su propia copia: no comparte nada con los demás) ----
var campos = {};                                  // distancias por casillas hasta un destino (se calculan una sola vez)
function hayPiso(casa, cx, cy) { return cx >= 0 && cy >= 0 && cx < casa.ancho && cy < casa.alto && casa.rejilla[cy][cx] !== "#"; }
function campo(casa, cx, cy) {
  var clave = cx + "," + cy;
  if (campos[clave]) return campos[clave];
  var d = [], cola = [cx + cy * casa.ancho], k = 0, i;
  for (i = 0; i < casa.ancho * casa.alto; i++) d.push(-1);
  d[cola[0]] = 0;
  while (k < cola.length) {
    var a = cola[k++], x = a % casa.ancho, y = (a - x) / casa.ancho;
    var v = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];
    for (i = 0; i < 4; i++) if (hayPiso(casa, v[i][0], v[i][1])) {
      var b = v[i][0] + v[i][1] * casa.ancho;
      if (d[b] < 0) { d[b] = d[a] + 1; cola.push(b); }
    }
  }
  campos[clave] = d;
  return d;
}
function pasos(casa, a, b) {                      // casillas de camino entre dos puntos
  return campo(casa, Math.floor(b.x), Math.floor(b.y))[Math.floor(a.x) + Math.floor(a.y) * casa.ancho];
}
function recta(a, b) { var dx = b.x - a.x, dy = b.y - a.y; return Math.sqrt(dx * dx + dy * dy); }
function hacia(estado, p) {                       // el siguiente punto del camino más corto hasta p
  var casa = estado.casa, cx = Math.floor(estado.yo.x), cy = Math.floor(estado.yo.y), ox = Math.floor(p.x), oy = Math.floor(p.y);
  if (cx === ox && cy === oy) return { x: p.x, y: p.y };
  var d = campo(casa, ox, oy), v = [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]], mejor = null, dm = 1e9;
  for (var i = 0; i < 4; i++) if (hayPiso(casa, v[i][0], v[i][1])) {
    var q = d[v[i][0] + v[i][1] * casa.ancho];
    if (q >= 0 && q < dm) { dm = q; mejor = v[i]; }
  }
  return mejor ? { x: mejor[0] + 0.5, y: mejor[1] + 0.5 } : { x: p.x, y: p.y };
}

var rumbo = Math.floor(Math.random() * 4), meta = null, pegado = false;       // rumbo: 0 norte, 1 este, 2 sur, 3 oeste (arranca hacia cualquier lado)
var DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
function decidir(estado) {
  var yo = estado.yo, casa = estado.casa, i, l, cx, cy, orden;
  if (yo.llave) {
    if (recta(yo, casa.porton) < 0.8) return { accion: "escapar" };
    return { ir: hacia(estado, casa.porton), modo: "caminar" };
  }
  for (i = 0; i < estado.visibles.llaves.length; i++) {
    l = estado.visibles.llaves[i];
    if (recta(yo, l) < 0.8) return { accion: "tomar" };
    if (pasos(casa, yo, l) <= 5) { meta = null; pegado = false; return { ir: hacia(estado, l), modo: "caminar" }; }
  }
  cx = Math.floor(yo.x); cy = Math.floor(yo.y);
  if (!meta || recta(yo, meta) < 0.12) {
    if (!pegado) {                                // todavía no toca pared: sigue de frente hasta topar
      if (!hayPiso(casa, cx + DX[rumbo], cy + DY[rumbo])) { rumbo = (rumbo + 3) % 4; pegado = true; }
    }
    if (pegado) {                                 // mano derecha: primero a la derecha, luego de frente, a la izquierda, atrás
      orden = [(rumbo + 1) % 4, rumbo, (rumbo + 3) % 4, (rumbo + 2) % 4];
      for (i = 0; i < 4; i++) if (hayPiso(casa, cx + DX[orden[i]], cy + DY[orden[i]])) { rumbo = orden[i]; break; }
    }
    meta = { x: cx + DX[rumbo] + 0.5, y: cy + DY[rumbo] + 0.5 };
  }
  return { ir: meta, modo: "caminar" };
}
