// RETO: pon a patear a TU jugador contra los ocho del torneo (video 23 de MenteXYZ).
// Pídele a tu asistente un código con REGLAS.md tal cual, guárdalo en un archivo y corre:
//   node reto.js mi_codigo.js [--tandas 4] [--contra claude]
// Juega `tandas` contra cada rival (la mitad pateando primero tú, la otra mitad ellos), con el mismo motor y el mismo
// tope de 1 s por respuesta del torneo. Cada jugador ve lo que su rival hizo en las tandas anteriores ENTRE LOS DOS
// (en el torneo veía todas las fechas anteriores), así que los números no son los de la liga oficial.
"use strict";
const fs = require("fs"), path = require("path");
const P = require("./penales.js"), A = require("./aislar.js");
const T = require("./torneo.js");

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const archivo = args.find((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--")));
if (!archivo) { console.log("Uso: node reto.js mi_codigo.js [--tandas 4] [--contra claude]"); process.exit(2); }
const tandas = Math.max(1, +opt("--tandas", 4) | 0);
const contra = (opt("--contra", "") || "").toLowerCase();

A.blindar();
const mio = fs.readFileSync(archivo, "utf8").replace(/\r\n/g, "\n");
const lista = JSON.parse(fs.readFileSync(path.join(__dirname, "participantes.json"), "utf8"))
  .filter((p) => !contra || p.id === contra || p.ia.toLowerCase() === contra);
if (!lista.length) { console.log("No hay ningún rival llamado «" + contra + "»."); process.exit(2); }

const comp = (c, s) => { try { return A.compilar(c, s); } catch (e) { return { error: "no compila: " + String(e && e.message || e).slice(0, 160) }; } };
const prueba = comp(mio, 1);
if (prueba.error) { console.log("Tu código " + prueba.error); process.exit(1); }
console.log(`Tu jugador: ${prueba.nombre || "(sin NOMBRE)"} · ${tandas} tandas contra cada rival\n`);

const filas = [];
let nDuelo = 0;
for (const r of lista) {
  const suyo = fs.readFileSync(path.join(__dirname, r.archivo), "utf8").replace(/\r\n/g, "\n");
  const hist = [[], []];                                   // [tú, rival]: lo que hizo cada uno en las tandas anteriores
  const f = { rival: r.ia, g: 0, e: 0, p: 0, gf: 0, gc: 0, lentos: 0, fallos: 0, error: "" };
  for (let k = 0; k < tandas; k++) {
    const sem = T.semillaDe(424242, nDuelo++);
    const yo = comp(mio, sem), el = comp(suyo, (sem + 1013904223) >>> 0);
    const primero = k % 2 === 0;                           // en las tandas pares pateas primero tú
    const d = P.Duelo(primero ? [yo, el] : [el, yo], { semilla: sem, antes: primero ? hist : [hist[1], hist[0]] });
    const L = primero ? 0 : 1;
    f.gf += d.goles[L]; f.gc += d.goles[1 - L]; f.lentos += d.lentos[L]; f.fallos += d.fallos[L];
    if (d.errores[L] && !f.error) f.error = d.errores[L];
    if (d.ganador === L) f.g++; else if (d.ganador === -1) f.e++; else f.p++;
    hist[0] = d.historia[L]; hist[1] = d.historia[1 - L];
  }
  filas.push(f);
  console.log(`${r.ia.padEnd(11)} ganaste ${f.g}, empataste ${f.e}, perdiste ${f.p} · goles ${f.gf}–${f.gc}` +
    (f.lentos ? ` · ${f.lentos} respuestas lentas (> 1 s)` : "") + (f.fallos ? ` · ${f.fallos} respuestas inválidas` : "") +
    (f.error ? ` · error: ${f.error}` : ""));
}
const s = filas.reduce((a, f) => ({ g: a.g + f.g, e: a.e + f.e, p: a.p + f.p, gf: a.gf + f.gf, gc: a.gc + f.gc }), { g: 0, e: 0, p: 0, gf: 0, gc: 0 });
console.log(`\nTOTAL: ${s.g} ganadas, ${s.e} empatadas, ${s.p} perdidas · goles ${s.gf}–${s.gc} · puntos ${s.g + s.e / 2} de ${filas.length * tandas}`);
