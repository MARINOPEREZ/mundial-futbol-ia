// Personaje tonto del simulacro 2 (video 21). Está escrito como lo entregaría una IA: solo usa lo que trae
// `estado` y define decidir(estado).
// EL COBARDE (se sabe la leyenda): si el llanto se oye APENAS, La Llorona está cerca: se va en puntas de pie al
// escondite más cercano y no sale hasta que pase el susto. De Juan Machete huye corriendo y se esconde cuando ya no
// lo ve. Solo busca llaves cuando todo parece tranquilo.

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
function lejosDe(estado, p) {                     // a dónde huir de p: la casilla (a 10 pasos o menos) a la que llego antes que él y que más lejos le queda
  var casa = estado.casa, yo = estado.yo, mios = campo(casa, Math.floor(yo.x), Math.floor(yo.y)), suyos = campo(casa, Math.floor(p.x), Math.floor(p.y));
  var mejor = -1, vm = -1e9, i, v;
  for (i = 0; i < mios.length; i++) if (mios[i] >= 0 && mios[i] <= 10 && suyos[i] > mios[i]) {
    v = suyos[i] - 0.5 * mios[i];
    if (v > vm) { vm = v; mejor = i; }
  }
  if (mejor < 0) return { x: yo.x, y: yo.y };
  return hacia(estado, { x: mejor % casa.ancho + 0.5, y: Math.floor(mejor / casa.ancho) + 0.5 });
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
function espanto(estado, tipo) {                  // el espanto de ese tipo, si lo tengo a la vista
  for (var i = 0; i < estado.visibles.espantos.length; i++) if (estado.visibles.espantos[i].tipo === tipo) return estado.visibles.espantos[i];
  return null;
}

var juanCuando = -100, susto = -100;
function decidir(estado) {
  var yo = estado.yo, casa = estado.casa, t = estado.tiempo, juan = espanto(estado, "juan"), llorona = espanto(estado, "llorona"), h;
  var lloronaCerca = (estado.llanto.suena && estado.llanto.volumen < 0.25) || (llorona && llorona.distancia < 7);
  if (juan) juanCuando = t;
  if (lloronaCerca) susto = t;
  var huyeDeJuan = t - juanCuando < 8, asustado = huyeDeJuan || t - susto < 5;
  if (yo.escondido) {
    if (estado.fase === "madrugada" && !juan) return { accion: "dejar_escondite" };   // de madrugada ella abre los escondites
    if (asustado || !estado.llanto.suena) return {};
    return { accion: "dejar_escondite" };
  }
  if (yo.llave && recta(yo, casa.porton) < 0.8) return { accion: "escapar" };
  if (juan) return { ir: lejosDe(estado, juan), modo: "correr" };                      // que no me vea meterme a ningún lado
  if (asustado && estado.fase !== "madrugada") {
    h = mejorEscondite(estado);
    if (recta(yo, h) < 0.8) return { accion: "esconderse" };
    return { ir: hacia(estado, h), modo: huyeDeJuan && !lloronaCerca ? "correr" : "sigilo" };
  }
  var modo = estado.llanto.suena && !lloronaCerca ? "caminar" : "sigilo";               // si se calló, es que anda tras alguien
  if (yo.llave) return { ir: hacia(estado, casa.porton), modo: modo };
  var meta = buscarLlave(estado);
  if (meta.llave && recta(yo, meta) < 0.8) return { accion: "tomar" };
  return { ir: hacia(estado, meta), modo: modo };
}
