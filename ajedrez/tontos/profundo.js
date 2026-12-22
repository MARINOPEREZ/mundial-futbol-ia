// Tonto de prueba «serio»: búsqueda alfa-beta con profundidad creciente, capturas primero (MVV-LVA), búsqueda de
// capturas al final (quiescencia), tablas de posición sencillas y reloj: usa 1/30 de lo que le queda por jugada.
const NOMBRE = "Profundo";
const V = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
const CENTRO = [0, 1, 2, 3, 3, 2, 1, 0];
function evaluar(p) {           // desde el punto de vista del que mueve
  const t = p.tablero();
  let s = 0;
  for (let i = 0; i < 64; i++) {
    const x = t[i]; if (!x) continue;
    const blanca = x === x.toUpperCase(), k = x.toLowerCase(), f = i >> 3, c = i & 7;
    let v = V[k];
    if (k === "n" || k === "b") v += 4 * (CENTRO[f] + CENTRO[c]);
    if (k === "p") v += 6 * (blanca ? f - 1 : 6 - f) + (c >= 2 && c <= 5 ? 4 : 0);
    s += blanca ? v : -v;
  }
  return p.turno() === "blancas" ? s : -s;
}
let fin = 0, nodosMax = 0, cuentaNodos = 0;
const ALTO = { alto: true };
function revisar(partida) { if (++cuentaNodos >= nodosMax) throw ALTO; }
function ordenar(p, l) {
  return l.map((j) => { const c = p.captura(j); return [j, c ? 10 * V[c.toLowerCase()] + 1 : (j.length === 5 ? 800 : 0)]; })
    .sort((a, b) => b[1] - a[1]).map((x) => x[0]);
}
function quiesc(p, alfa, beta, partida) {
  revisar(partida);
  const quieto = evaluar(p);
  if (quieto >= beta) return beta;
  if (quieto > alfa) alfa = quieto;
  for (const j of ordenar(p, p.jugadas())) {
    if (!p.captura(j)) continue;
    p.mover(j); const v = -quiesc(p, -beta, -alfa, partida); p.deshacer();
    if (v >= beta) return beta;
    if (v > alfa) alfa = v;
  }
  return alfa;
}
function buscar(p, prof, alfa, beta, partida) {
  revisar(partida);
  const e = p.estado();
  if (e === "mate") return -100000 - prof;
  if (e !== "jugando") return 0;
  if (prof === 0) return quiesc(p, alfa, beta, partida);
  for (const j of ordenar(p, p.jugadas())) {
    p.mover(j); const v = -buscar(p, prof - 1, -beta, -alfa, partida); p.deshacer();
    if (v >= beta) return beta;
    if (v > alfa) alfa = v;
  }
  return alfa;
}
function jugar(partida) {
  const p = partida.posicion;
  nodosMax = Math.max(50, Math.floor(partida.tiempo() / 30 * 1000 / 3)); cuentaNodos = 0;
  let lista = ordenar(p, p.jugadas()), mejor = lista[0];
  for (let prof = 1; prof <= 6; prof++) {
    let mejorAqui = null, alfa = -1e9;
    try {
      for (const j of lista) {
        p.mover(j); const v = -buscar(p, prof - 1, -1e9, -alfa, partida); p.deshacer();
        if (v > alfa) { alfa = v; mejorAqui = j; }
      }
    } catch (x) { if (x !== ALTO) throw x; while (p.deshacer()); break; }
    mejor = mejorAqui || mejor;
    lista = [mejor].concat(lista.filter((j) => j !== mejor));
  }
  return mejor;
}
