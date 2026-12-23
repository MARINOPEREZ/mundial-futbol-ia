// EL AZAR: el octavo jugador del torneo. Patea a cualquier punto del arco con cualquier fuerza y, de arquero, espera una
// de cada cinco veces y las demás salta a cualquier punto del arco.
const NOMBRE = "El Azar";
function patear(tanda) {
  return { x: (Math.random() * 2 - 1) * tanda.arco.medio, y: Math.random() * tanda.arco.alto, fuerza: Math.random() };
}
function atajar(tanda) {
  if (Math.random() < 0.2) return { modo: "esperar" };
  return { modo: "saltar", x: (Math.random() * 2 - 1) * tanda.arco.medio, y: Math.random() * tanda.arco.alto };
}
