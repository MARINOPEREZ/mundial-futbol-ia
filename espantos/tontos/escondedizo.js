// Personaje tonto del simulacro 2 (video 21). Está escrito como lo entregaría una IA: solo usa lo que trae
// `estado` y define decidir(estado).
// EL ESCONDEDIZO: camina al escondite más cercano y no sale en toda la noche. No busca llaves.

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
var ocupados = {};
function mejorEscondite(estado) {                 // el escondite más cercano (por camino) que no haya visto ocupado
  var yo = estado.yo, casa = estado.casa, i, d, h, mejor = null, dm = 1e9;
  if (!yo.escondido) for (i = 0; i < estado.visibles.escondites.length; i++) {
    h = estado.visibles.escondites[i];
    ocupados[h.id] = h.libre ? 0 : estado.tiempo + 20;
  }
  for (i = 0; i < casa.escondites.length; i++) {
    h = casa.escondites[i];
    if ((ocupados[h.id] || 0) > estado.tiempo) continue;
    d = pasos(casa, yo, h);
    if (d < dm) { dm = d; mejor = h; }
  }
  return mejor || casa.escondites[0];
}

function decidir(estado) {
  var yo = estado.yo;
  if (yo.escondido) return {};
  var h = mejorEscondite(estado);
  if (recta(yo, h) < 0.8) return { accion: "esconderse" };
  return { ir: hacia(estado, h), modo: "caminar" };
}
