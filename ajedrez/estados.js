// Exporta una partida del torneo jugada por jugada, para la transmisión (herramientas/tablero22.py).
//   node estados.js resultado/torneo.json 21 > partida21.json
// Cada paso: tablero (64 letras, a1 = 0 … h8 = 63) DESPUÉS de la jugada, de/a, SAN, quién movió, relojes de los dos,
// jaque y material. Nada se recalcula distinto: las jugadas salen de torneo.json y se rehacen con ajedrez.js.
"use strict";
const fs = require("fs");
const A = require("./ajedrez.js");
const [archivo, cual] = process.argv.slice(2);
const T = JSON.parse(fs.readFileSync(archivo, "utf8"));
const todas = T.partidas.concat(T.final);
const p = todas.find((x) => String(x.n) === String(cual));
if (!p) throw new Error("No hay partida " + cual);
const pp = (id) => T.participantes.find((x) => x.id === id);
const V = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const pos = new A.Posicion();
const tablero = () => { const t = []; for (let i = 0; i < 64; i++) { const x = pos.b[(i >> 3) * 16 + (i & 7)]; t.push(x ? A.LETRA[x] : ""); } return t; };
const material = (t) => t.reduce((s, x) => s + (x ? (x === x.toUpperCase() ? 1 : -1) * V[x.toLowerCase()] : 0), 0);
const idx = (sq) => (sq >> 4) * 8 + (sq & 7);
const relojes = (p.tiempos && p.fase === "armagedon" ? [180, 120] : [180, 180]).slice();
const inicio = { tablero: tablero(), relojes: relojes.slice() };
const pasos = [];
for (const j of p.jugadas) {
  if (!j.uci) { pasos.push({ fin: true, bandera: !!j.bandera, lento: !!j.lento, ilegal: !!j.ilegal, error: !!j.error, colgado: !!j.colgado, devolvio: j.devolvio || "", color: j.color, nodos: j.nodos || 0 }); continue; }
  const m = pos.leer(j.uci);
  if (m < 0) throw new Error("jugada imposible al rehacer: " + j.uci);
  const de = idx(m & 127), a = idx((m >> 7) & 127), cap = j.san.indexOf("x") >= 0;
  pos.hacer(m);
  relojes[j.color] = j.reloj;
  const t = tablero();
  pasos.push({ uci: j.uci, san: j.san, color: j.color, de, a, captura: cap, enroque: j.san.startsWith("O-O"), apertura: !!j.apertura,
    tablero: t, relojes: relojes.slice(), jaque: pos.enJaque(), rey: idx(pos.rey[pos.turno]), mate: j.san.endsWith("#"), material: material(t), nodos: j.nodos || 0 });
}
const salida = { n: p.n, fase: p.fase, ronda: p.ronda || null, apertura: p.apertura || null, resultado: p.resultado, motivo: p.motivo,
  blancas: { id: p.blancas, ia: pp(p.blancas).ia, nombre: (p.nombres || [])[0] || pp(p.blancas).nombre || "" },
  negras: { id: p.negras, ia: pp(p.negras).ia, nombre: (p.nombres || [])[1] || pp(p.negras).nombre || "" },
  inicio, pasos };
process.stdout.write(JSON.stringify(salida));
