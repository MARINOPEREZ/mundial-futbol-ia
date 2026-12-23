// FUERTE (jugador de prueba): siempre a una esquina de abajo, con toda la fuerza; de arquero, siempre espera.
const NOMBRE = "Fuerte";
function patear() { return { x: Math.random() < 0.5 ? -2.9 : 2.9, y: 0.4, fuerza: 1 }; }
function atajar() { return { modo: "esperar" }; }
