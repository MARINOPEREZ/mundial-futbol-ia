// Personaje tonto del simulacro 2 (video 21). Está escrito como lo entregaría una IA: solo usa lo que trae
// `estado` y define decidir(estado).
// EL QUE VA AL AZAR: escoge un punto cualquiera de la casa y un modo cualquiera, y cambia cada tanto. Si pasa junto
// a una llave la toma; con llave, la mitad de las veces se acuerda del portón. A veces se mete a un escondite un rato.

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

var meta = null, hasta = 0, modo = "caminar", escondidoHasta = 0;
function decidir(estado) {
  var yo = estado.yo, casa = estado.casa, i, x, y, n, r;
  if (yo.escondido) return estado.tiempo < escondidoHasta ? {} : { accion: "dejar_escondite" };
  if (yo.llave && recta(yo, casa.porton) < 0.8) return { accion: "escapar" };
  if (!yo.llave) for (i = 0; i < estado.visibles.llaves.length; i++) if (recta(yo, estado.visibles.llaves[i]) < 0.8) return { accion: "tomar" };
  for (i = 0; i < estado.visibles.escondites.length; i++) {
    if (estado.visibles.escondites[i].libre && recta(yo, estado.visibles.escondites[i]) < 0.8 && Math.random() < 0.1) {
      escondidoHasta = estado.tiempo + 10 + Math.random() * 50;
      return { accion: "esconderse" };
    }
  }
  if (!meta || estado.tiempo >= hasta || recta(yo, meta) < 0.6) {
    if (yo.llave && Math.random() < 0.5) meta = { x: casa.porton.x, y: casa.porton.y };
    else if (Math.random() < 0.25) { i = Math.floor(Math.random() * casa.escondites.length); meta = { x: casa.escondites[i].x, y: casa.escondites[i].y }; }
    else {
      n = 0;
      do { x = Math.floor(Math.random() * casa.ancho); y = Math.floor(Math.random() * casa.alto); n++; } while (!hayPiso(casa, x, y) && n < 500);
      meta = { x: x + 0.5, y: y + 0.5 };
    }
    hasta = estado.tiempo + 8 + Math.random() * 14;
    r = Math.random();
    modo = r < 0.2 ? "sigilo" : r < 0.8 ? "caminar" : "correr";
  }
  return { ir: hacia(estado, meta), modo: modo };
}
