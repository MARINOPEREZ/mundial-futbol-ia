// PREDECIBLE (jugador de prueba): siempre patea al mismo lugar y siempre salta al mismo lado.
const NOMBRE = "Predecible";
function patear() { return { x: 2.8, y: 0.5, fuerza: 0.7 }; }
function atajar() { return { modo: "saltar", x: 2.4, y: 1.0 }; }
