// Tonto de prueba: mira 2 jugadas (la suya y la respuesta) y cuenta material. No administra el reloj.
const NOMBRE = "Minimax 2";
const V = { p: 100, n: 300, b: 310, r: 500, q: 900, k: 0 };
function material(p, yo) {
  let s = 0;
  for (const x of p.tablero()) if (x) s += (x === x.toUpperCase() ? 1 : -1) * V[x.toLowerCase()];
  return yo === "blancas" ? s : -s;
}
function jugar(partida) {
  const p = partida.posicion, yo = partida.color;
  let mejor = null, mejorV = -1e9;
  for (const j of p.jugadas()) {
    p.mover(j);
    let peor = 1e9;
    const e = p.estado();
    if (e === "mate") peor = 1e6; else if (e !== "jugando") peor = 0;
    else for (const r of p.jugadas()) { p.mover(r); const v = p.estado() === "mate" ? -1e6 : material(p, yo); p.deshacer(); if (v < peor) peor = v; }
    p.deshacer();
    if (peor > mejorV || (peor === mejorV && Math.random() < 0.3)) { mejorV = peor; mejor = j; }
  }
  return mejor;
}
