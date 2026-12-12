// Personaje tonto del simulacro 2 (video 21). Está escrito como lo entregaría una IA: solo usa lo que trae
// `estado` y define decidir(estado).
// EL SEGUIDOR: no quiere estar solo. Se pega al explorador que tenga más cerca a la vista y hace lo que él haga.
// Si le queda una llave a pocos pasos, la toma; con llave, camina al portón. Solo, busca llaves caminando.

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
var revisados = {};
var lado = Math.floor(Math.random() * 3);        // 0 = empieza por el oeste, 1 = por el este, 2 = por lo más cercano
function buscarLlave(estado) {                    // la llave a la vista más cercana; si no, el sitio sin revisar más cercano
  var yo = estado.yo, casa = estado.casa, i, d, s, mejor = null, dm = 1e9;
  for (i = 0; i < estado.visibles.llaves.length; i++) {
    d = pasos(casa, yo, estado.visibles.llaves[i]);
    if (d < dm) { dm = d; mejor = { x: estado.visibles.llaves[i].x, y: estado.visibles.llaves[i].y, llave: true }; }
  }
  if (mejor) return mejor;
  for (i = 0; i < casa.sitiosLlave.length; i++) {
    s = casa.sitiosLlave[i];
    if (recta(yo, s) < 2 || (s.sala === yo.sala && recta(yo, s) < 6)) revisados[i] = true;      // estuve ahí y no había llave
  }
  for (i = 0; i < casa.sitiosLlave.length; i++) if (!revisados[i]) {
    d = pasos(casa, yo, casa.sitiosLlave[i]);
    if (lado === 0 && casa.sitiosLlave[i].x > casa.ancho / 2) d += 20;      // primero el lado de la casa que le tocó en suerte
    if (lado === 1 && casa.sitiosLlave[i].x < casa.ancho / 2) d += 20;
    if (d < dm) { dm = d; mejor = { x: casa.sitiosLlave[i].x, y: casa.sitiosLlave[i].y, llave: false }; }
  }
  if (!mejor) { revisados = {}; mejor = { x: casa.sitiosLlave[0].x, y: casa.sitiosLlave[0].y, llave: false }; }   // di la vuelta entera: empiezo otra vez
  return mejor;
}

function decidir(estado) {
  var yo = estado.yo, casa = estado.casa, i, d, otro = null, dm = 1e9;
  if (yo.llave) {
    if (recta(yo, casa.porton) < 0.8) return { accion: "escapar" };
    return { ir: hacia(estado, casa.porton), modo: "caminar" };
  }
  for (i = 0; i < estado.visibles.llaves.length; i++) {
    if (recta(yo, estado.visibles.llaves[i]) < 0.8) return { accion: "tomar" };
    if (pasos(casa, yo, estado.visibles.llaves[i]) <= 6) return { ir: hacia(estado, estado.visibles.llaves[i]), modo: "caminar" };
  }
  for (i = 0; i < estado.visibles.exploradores.length; i++) {
    d = recta(yo, estado.visibles.exploradores[i]);
    if (d < dm) { dm = d; otro = estado.visibles.exploradores[i]; }
  }
  if (otro) {
    if (dm < 1.2) return {};
    return { ir: hacia(estado, otro), modo: otro.modo === "quieto" ? "caminar" : otro.modo };
  }
  var meta = buscarLlave(estado);
  return { ir: hacia(estado, meta), modo: "caminar" };
}
