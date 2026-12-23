// TORNEO DE PENALES entre IA (video 23 de MenteXYZ).
// Liga: 8 jugadores, todos contra todos, 4 vueltas (112 tandas; en las vueltas pares patea primero el otro). Tanda ganada = 1
// punto, empate tras 20 rondas = ½. Desempate: diferencia de goles en todas las tandas, más goles, resultado entre los dos.
// Final entre los dos primeros: al mejor de 3 tandas (patea primero el 1.º de la liga en la 1.ª y la 3.ª).
// Cada jugador ve, además de su tanda, todo lo que su rival hizo en las fechas ANTERIORES (rivalAntes).
//   node torneo.js [participantes.json] [--semilla N] [--salida carpeta]   → torneo.json y torneo.txt; juega DOS veces y
//                                                                              comprueba que las dos pasadas dan la misma huella
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const P = require("./penales.js");
const A = require("./aislar.js");

// Calendario de todos contra todos (método del círculo): rondas de duelos [a, b] con índices de jugadores.
function calendario(n) {
  const ids = [...Array(n).keys()], rondas = [];
  for (let r = 0; r < n - 1; r++) {
    const ronda = [];
    for (let k = 0; k < n / 2; k++) {
      let a = ids[k], b = ids[n - 1 - k];
      if (k === 0 && r % 2 === 1) [a, b] = [b, a];     // el fijo alterna quién patea primero
      ronda.push([a, b]);
    }
    rondas.push(ronda);
    ids.splice(1, 0, ids.pop());
  }
  return rondas;
}

// Semilla de cada duelo: sale de la semilla del torneo y del número del duelo (fijada ANTES de conocer los códigos).
const semillaDe = (base, n, extra) => (Math.imul(base ^ 0x9E3779B9, 2654435761) + Math.imul(n + 1, 40503) + (extra || 0) * 7919) >>> 0;

function jugarTorneo(participantes, opciones) {
  const o = opciones || {};
  const base = o.semilla >>> 0;
  const reloj = o.reloj;
  const n = participantes.length;
  const historia = participantes.map(() => []);           // lo que hizo cada jugador, visto desde él, fecha a fecha
  const tabla = participantes.map((p, i) => ({ i, nombre: p.nombre, pts: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0, fallos: 0, lentos: 0, errores: [] }));
  const duelos = [];
  let nDuelo = 0;
  const jugadas = participantes.map(() => 0);              // cuántas tandas lleva cada uno

  function duelo(ia, ib, etapa) {
    const sem = semillaDe(base, nDuelo++);
    const compilado = [ia, ib].map((k, lado) => {
      try { return A.compilar(participantes[k].codigo, (sem + lado * 1013904223) >>> 0); }
      catch (err) { return { error: "no compila: " + String(err && err.message || err).slice(0, 120) }; }
    });
    jugadas[ia]++; jugadas[ib]++;
    const d = P.Duelo(compilado, { semilla: sem, antes: [historia[ia], historia[ib]], reloj, ids: [ia, ib], numeros: [jugadas[ia], jugadas[ib]] });
    const reg = { etapa, a: ia, b: ib, semilla: sem, goles: d.goles, ganador: d.ganador === -1 ? -1 : (d.ganador === 0 ? ia : ib),
                  rondas: d.rondas, penales: d.penales, fallos: d.fallos, lentos: d.lentos, errores: d.errores };
    duelos.push(reg);
    return { d, reg };
  }

  // ---- Liga ----
  const cal = calendario(n);
  const vueltas = o.vueltas || 4;                          // cada vuelta par invierte quién patea primero
  let fechas = [];
  for (let v = 0; v < vueltas; v++) fechas = fechas.concat(v % 2 === 0 ? cal : cal.map((r) => r.map(([a, b]) => [b, a])));
  fechas.forEach((ronda, f) => {
    const nuevas = participantes.map(() => null);
    for (const [a, b] of ronda) {
      const { d } = duelo(a, b, "liga " + (f + 1));
      [a, b].forEach((k, lado) => {
        const t = tabla[k], gf = d.goles[lado], gc = d.goles[1 - lado];
        t.gf += gf; t.gc += gc; t.fallos += d.fallos[lado]; t.lentos += d.lentos[lado];
        if (d.errores[lado] && t.errores.length < 3 && t.errores.indexOf(d.errores[lado]) < 0) t.errores.push(d.errores[lado]);
        if (d.ganador === lado) { t.pts += 1; t.g++; } else if (d.ganador === -1) { t.pts += 0.5; t.e++; } else t.p++;
        nuevas[k] = d.historia[lado];
      });
    }
    // La historia se actualiza al CERRAR la fecha: en una misma fecha nadie ve lo que pasa en las otras canchas.
    nuevas.forEach((h, k) => { if (h) historia[k] = h; });
  });

  const entre = (x, y) => duelos.filter((r) => r.etapa.startsWith("liga") && ((r.a === x && r.b === y) || (r.a === y && r.b === x)))
    .reduce((s, r) => s + (r.ganador === x ? 1 : r.ganador === -1 ? 0.5 : 0), 0);
  const orden = tabla.slice().sort((p, q) => (q.pts - p.pts) || ((q.gf - q.gc) - (p.gf - p.gc)) || (q.gf - p.gf) ||
    (entre(q.i, p.i) - entre(p.i, q.i)) || (p.i - q.i));

  // ---- Final: al mejor de 3 ----
  const [uno, dos] = [orden[0].i, orden[1].i];
  const final = { a: uno, b: dos, tandas: [], gana: [0, 0] };
  for (let k = 0; k < 3 && final.gana[0] < 2 && final.gana[1] < 2; k++) {
    const [x, y] = k % 2 === 0 ? [uno, dos] : [dos, uno];
    const { d, reg } = duelo(x, y, "final " + (k + 1));
    let g = reg.ganador;
    if (g === -1) g = uno;                                   // empate tras 20 rondas: la gana el 1.º de la liga
    final.gana[g === uno ? 0 : 1]++;
    final.tandas.push({ a: x, b: y, goles: d.goles, ganador: g, empate: reg.ganador === -1 });
    [x, y].forEach((kk, lado) => { historia[kk] = d.historia[lado]; });
  }
  const campeon = final.gana[0] > final.gana[1] ? uno : dos;
  return { tabla: orden, final, campeon, duelos };
}

function huella(res) {
  const h = crypto.createHash("sha256");
  for (const d of res.duelos) h.update(JSON.stringify([d.etapa, d.a, d.b, d.goles, d.penales.map((p) => [p.resultado, p.llego, p.fuerza, p.arquero])]));
  return h.digest("hex").slice(0, 16);
}

function texto(res, participantes) {
  const nom = (i) => participantes[i].nombre;
  const L = [];
  L.push("LIGA");
  L.push("  #  Jugador              Pts   G  E  P   GF  GC   Dif  Fallos");
  res.tabla.forEach((t, k) => L.push(`${String(k + 1).padStart(3)}  ${t.nombre.padEnd(18)} ${String(t.pts).padStart(5)} ${String(t.g).padStart(3)}${String(t.e).padStart(3)}${String(t.p).padStart(3)} ${String(t.gf).padStart(4)}${String(t.gc).padStart(4)} ${String(t.gf - t.gc).padStart(5)}  ${t.fallos}${t.errores.length ? "  (" + t.errores[0] + ")" : ""}`));
  L.push("");
  L.push(`FINAL (al mejor de 3): ${nom(res.final.a)} contra ${nom(res.final.b)}`);
  res.final.tandas.forEach((t, k) => L.push(`  Tanda ${k + 1}: ${nom(t.a)} ${t.goles[0]}–${t.goles[1]} ${nom(t.b)}${t.empate ? " (empate tras 20 rondas)" : ""} → ${nom(t.ganador)}`));
  L.push(`CAMPEÓN: ${nom(res.campeon)}`);
  return L.join("\n");
}

function leerParticipantes(archivo) {
  const lista = JSON.parse(fs.readFileSync(archivo, "utf8"));
  const dir = path.dirname(archivo);
  return lista.map((p) => ({ nombre: p.nombre, archivo: p.archivo, codigo: fs.readFileSync(path.join(dir, p.archivo), "utf8") }));
}

module.exports = { calendario, semillaDe, jugarTorneo, huella, texto, leerParticipantes };

if (require.main === module) {
  const args = process.argv.slice(2);
  const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
  const archivo = args[0] && !args[0].startsWith("--") ? args[0] : path.join(__dirname, "participantes.json");
  const semilla = +opt("--semilla", 20261222);
  const salida = opt("--salida", path.join(__dirname, "resultado"));
  A.blindar();
  const participantes = leerParticipantes(archivo);
  const t0 = Date.now();
  const r1 = jugarTorneo(participantes, { semilla });
  const r2 = jugarTorneo(leerParticipantes(archivo), { semilla });
  const h1 = huella(r1), h2 = huella(r2);
  fs.mkdirSync(salida, { recursive: true });
  const nombres = participantes.map((p) => p.nombre);
  fs.writeFileSync(path.join(salida, "torneo.json"), JSON.stringify({ semilla, huella: h1, participantes: nombres, ...r1 }, null, 1));
  const tx = texto(r1, participantes) + `\n\nSemilla ${semilla} · huella ${h1} · segunda pasada ${h1 === h2 ? "IGUAL" : "DISTINTA (" + h2 + ")"} · ${((Date.now() - t0) / 1000).toFixed(1)} s\n`;
  fs.writeFileSync(path.join(salida, "torneo.txt"), tx);
  console.log(tx);
  if (h1 !== h2) process.exitCode = 1;
}
