// EQUILIBRIO (jugador de prueba): la mezcla que sale del análisis de la física (_analisis/matriz.js). Nadie puede
// aprovecharse de él, pero tampoco se aprovecha de nadie.
const NOMBRE = "Equilibrio";
function elegir(lista) {
  let r = Math.random() * lista.reduce((s, e) => s + e[0], 0);
  for (const e of lista) { r -= e[0]; if (r <= 0) return e[1]; }
  return lista[lista.length - 1][1];
}
function patear() {
  return elegir([[15.7, { x: -2.6, y: 0.3, fuerza: 1 }], [15.6, { x: 0.9, y: 0.3, fuerza: 1 }], [14.9, { x: 2.6, y: 0.3, fuerza: 1 }],
    [14.0, { x: -0.9, y: 0.3, fuerza: 1 }], [13.6, { x: 3.2, y: 2, fuerza: 0.5 }], [12.7, { x: -3.2, y: 2, fuerza: 0.5 }],
    [3.8, { x: -3.2, y: 0.3, fuerza: 0.5 }], [3.5, { x: 3.2, y: 0.3, fuerza: 0.5 }], [2.5, { x: 0.9, y: 2, fuerza: 0.25 }]]);
}
function atajar() {
  return elegir([[22.1, { modo: "saltar", x: 2.2, y: 1.2 }], [21.1, { modo: "saltar", x: -2.2, y: 1.2 }], [18.8, { modo: "saltar", x: 0, y: 1.2 }],
    [10.9, { modo: "saltar", x: 3, y: 1.2 }], [10.8, { modo: "saltar", x: -3, y: 1.2 }], [4.2, { modo: "saltar", x: -2.2, y: 0.4 }],
    [4.0, { modo: "saltar", x: 0, y: 0.4 }], [3.6, { modo: "saltar", x: 2.2, y: 0.4 }], [3.3, { modo: "esperar" }]]);
}
