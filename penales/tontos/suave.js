// SUAVE (jugador de prueba): colocada y suave a una de las cuatro esquinas; de arquero, salta a un lado al azar.
const NOMBRE = "Suave";
function patear() { return { x: Math.random() < 0.5 ? -3.2 : 3.2, y: Math.random() < 0.5 ? 0.3 : 2.0, fuerza: 0.3 }; }
function atajar() { return { modo: "saltar", x: Math.random() < 0.5 ? -2.4 : 2.4, y: 1.0 }; }
