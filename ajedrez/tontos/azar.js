// EL AZAR: el octavo participante del torneo. Mueve cualquier jugada legal, al azar (el azar de cada partida es fijo).
const NOMBRE = "El Azar";
function jugar(partida) {
  const l = partida.posicion.jugadas();
  return l[Math.floor(Math.random() * l.length)];
}
