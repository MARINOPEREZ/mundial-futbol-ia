// Tonto de prueba: si puede capturar, captura la pieza más valiosa; si no, juega al azar. No mira la respuesta.
const NOMBRE = "Codicioso";
const V = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
function jugar(partida) {
  const p = partida.posicion, l = p.jugadas();
  let mejor = null, valor = 0;
  for (const j of l) { const c = p.captura(j); if (c && V[c.toLowerCase()] > valor) { valor = V[c.toLowerCase()]; mejor = j; } }
  return mejor || l[Math.floor(Math.random() * l.length)];
}
