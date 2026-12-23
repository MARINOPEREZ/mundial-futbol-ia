// ¿Cuánto pesa la suerte? (no es parte del torneo)
//  1) EMPATE TÉCNICO: 8 copias del MISMO jugador, N torneos con semillas distintas: cuántos puntos separan al 1.º del 2.º
//     y del último solo por suerte.
//  2) SEÑAL: el campo de prueba (jugadores distintos), N semillas: quién gana la liga y la final, y con qué frecuencia.
//   node _analisis/suerte.js [N]
"use strict";
const fs = require("fs"), path = require("path");
const T = require("../torneo.js");
const A = require("../aislar.js");
A.blindar();
const N = +(process.argv[2] || 300);
const cuantil = (xs, q) => { const s = xs.slice().sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };

function copias(archivo, nombre) {
  const codigo = fs.readFileSync(path.join(__dirname, "..", "tontos", archivo), "utf8");
  return Array.from({ length: 8 }, (_, k) => ({ nombre: nombre + " " + (k + 1), codigo }));
}

for (const [archivo, nombre] of [["equilibrio.js", "Equilibrio"], ["azar.js", "Azar"]]) {
  const gap12 = [], gap18 = [], ganaLiga = new Array(8).fill(0), ganaFinal = new Array(8).fill(0), pts = [];
  for (let s = 1; s <= N; s++) {
    const r = T.jugarTorneo(copias(archivo, nombre), { semilla: 1000 + s });
    gap12.push(r.tabla[0].pts - r.tabla[1].pts);
    gap18.push(r.tabla[0].pts - r.tabla[7].pts);
    ganaLiga[r.tabla[0].i]++; ganaFinal[r.campeon]++;
    for (const t of r.tabla) pts.push(t.pts);
  }
  console.log(`\n== 8 copias de «${nombre}» (${N} torneos) ==`);
  console.log(`Puntos de liga (de 28): mediana ${cuantil(pts, 0.5)}, del 5 % al 95 %: ${cuantil(pts, 0.05)} a ${cuantil(pts, 0.95)}`);
  console.log(`1.º − 2.º: mediana ${cuantil(gap12, 0.5)}, el 90 % de las veces ≤ ${cuantil(gap12, 0.9)}, el 95 % ≤ ${cuantil(gap12, 0.95)}`);
  console.log(`1.º − último: mediana ${cuantil(gap18, 0.5)}, el 95 % ≤ ${cuantil(gap18, 0.95)}`);
  console.log(`Gana la liga, por puesto en la lista: ${ganaLiga.map((v) => (100 * v / N).toFixed(0) + "%").join(" ")}`);
  console.log(`Gana el torneo, por puesto en la lista: ${ganaFinal.map((v) => (100 * v / N).toFixed(0) + "%").join(" ")}`);
}

// Señal: el campo de prueba
const campo = T.leerParticipantes(path.join(__dirname, "campo_prueba.json"));
const liga = {}, camp = {}, media = {}, final = {};
for (const p of campo) { liga[p.nombre] = 0; camp[p.nombre] = 0; media[p.nombre] = 0; final[p.nombre] = 0; }
for (let s = 1; s <= N; s++) {
  const r = T.jugarTorneo(campo, { semilla: 5000 + s });
  liga[r.tabla[0].nombre]++; camp[campo[r.campeon].nombre]++;
  final[r.tabla[0].nombre]++; final[r.tabla[1].nombre]++;
  for (const t of r.tabla) media[t.nombre] += t.pts / N;
}
console.log(`\n== Campo de prueba (${N} torneos) ==`);
console.log("Jugador          Pts medios  Gana la liga  Llega a la final  Campeón");
Object.keys(media).sort((a, b) => media[b] - media[a]).forEach((k) =>
  console.log(`${k.padEnd(16)} ${media[k].toFixed(2).padStart(10)} ${(100 * liga[k] / N).toFixed(0).padStart(12)}% ${(100 * final[k] / N).toFixed(0).padStart(16)}% ${(100 * camp[k] / N).toFixed(0).padStart(7)}%`));
