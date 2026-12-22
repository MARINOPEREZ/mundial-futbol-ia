// TORNEO relámpago 3+0 (video 22 de MenteXYZ): liga de 8 a doble vuelta (56 partidas) y final a 4 partidas
// (+ Armagedón si hay empate), tal como lo dice REGLAS.md. Cada partida corre en un hilo aparte: si un código se
// cuelga, el vigilante corta a los CUELGUE_MS y ese jugador pierde. El torneo se juega DOS veces y las dos pasadas
// deben dar la misma huella (si no, algo depende de la máquina y el torneo no vale).
//   node torneo.js [participantes.json] [--salida carpeta] [--una]
// participantes.json: [{ "id": "chatgpt", "ia": "ChatGPT", "archivo": "cerebros/chatgpt.js" }, …] (8, en el orden del sorteo)
"use strict";
const { Worker, isMainThread, parentPort, workerData } = require("worker_threads");

if (!isMainThread) {
  const P = require("./partida.js"), S = require("./aislar.js");
  S.blindar();
  const o = workerData.opciones;
  o.alAvanzar = (e) => parentPort.postMessage({ evento: e });
  let r;
  try { r = P.jugar(workerData.codigos, o); } catch (e) { r = { errorMotor: String(e && e.stack || e) }; }
  parentPort.postMessage({ fin: r });
  return;
}

const fs = require("fs"), path = require("path"), crypto = require("crypto");
const P = require("./partida.js");
const CUELGUE_MS = 30000;
const SICILIANA = ["e2e4", "c7c5"], GAMBITO = ["d2d4", "d7d5", "c2c4"];
const arg = (n, d) => { const i = process.argv.indexOf("--" + n); return i >= 0 ? process.argv[i + 1] : d; };
const listaArchivo = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : path.join(__dirname, "participantes.json");
const SALIDA = path.resolve(arg("salida", path.join(__dirname, "resultado")));
const sha = (t) => crypto.createHash("sha256").update(t, "utf8").digest("hex");

const participantes = JSON.parse(fs.readFileSync(listaArchivo, "utf8"));
if (participantes.length !== 8) throw new Error("Se necesitan 8 participantes (hay " + participantes.length + ")");
const base = path.dirname(path.resolve(listaArchivo));
for (const p of participantes) { p.codigo = fs.readFileSync(path.resolve(base, p.archivo), "utf8").replace(/\r\n/g, "\n"); p.sha = sha(p.codigo); }

// Calendario: método del círculo; rondas 1–7 y luego las mismas parejas con los colores cambiados (rondas 8–14).
function calendario(n) {
  const rondas = [], idx = [...Array(n).keys()];
  for (let r = 0; r < n - 1; r++) {
    const ronda = [];
    for (let i = 0; i < n / 2; i++) {
      const a = idx[i], b = idx[n - 1 - i];
      ronda.push(r % 2 === 0 ? (i === 0 ? [a, b] : [b, a]) : (i === 0 ? [b, a] : [a, b]));
    }
    rondas.push(ronda);
    idx.splice(1, 0, idx.pop());
  }
  return rondas.concat(rondas.map((ro) => ro.map(([a, b]) => [b, a])));
}

function jugarEnHilo(codigos, opciones) {
  return new Promise((listo) => {
    const w = new Worker(__filename, { workerData: { codigos, opciones } });
    const jugadas = [];
    let pensando = -1, reloj = null, terminado = false;
    const cerrar = (r) => { if (terminado) return; terminado = true; clearTimeout(reloj); w.terminate(); listo(r); };
    w.on("message", (m) => {
      if (m.evento) {
        if (m.evento.tipo === "piensa") {
          pensando = m.evento.color; clearTimeout(reloj);
          reloj = setTimeout(() => cerrar({ resultado: pensando ? "1-0" : "0-1", motivo: "el código de las " + (pensando ? "negras" : "blancas") + " se colgó (no respondió en " + CUELGUE_MS / 1000 + " s)", perdedor: pensando, jugadas: jugadas.concat([{ colgado: true, color: pensando }]), colgado: true }), CUELGUE_MS);
        } else if (m.evento.tipo === "pensó") clearTimeout(reloj);
        else if (m.evento.tipo === "jugada") jugadas.push(m.evento.registro);
      }
      if (m.fin) cerrar(m.fin);
    });
    w.on("error", (e) => cerrar({ errorMotor: String(e && e.stack || e) }));
    w.on("exit", () => cerrar({ errorMotor: "el hilo terminó sin resultado" }));
  });
}

const puntos = (res, color) => (res === "1-0" ? (color ? 0 : 1) : res === "0-1" ? (color ? 1 : 0) : res === "1/2-1/2" ? 0.5 : 0);
// Lo que se compara entre pasadas: todo lo que sale del juego, sin los tiempos reales (ms).
const limpio = (r) => ({ resultado: r.resultado, motivo: r.motivo, jugadas: (r.jugadas || []).map((j) => Object.assign({}, j, { ms: undefined })) });

async function pasada(numero) {
  const partidas = [];
  const rondas = calendario(8);
  let n = 0;
  for (let r = 0; r < rondas.length; r++) {
    for (const [b, ne] of rondas[r]) {
      n++;
      const semilla = (22000 + n * 7919) >>> 0;
      const t0 = Date.now();
      const res = await jugarEnHilo([participantes[b].codigo, participantes[ne].codigo], { semilla });
      if (res.errorMotor) throw new Error("Falla del motor en la partida " + n + ": " + res.errorMotor);
      partidas.push(Object.assign({ n, fase: "liga", ronda: r + 1, blancas: participantes[b].id, negras: participantes[ne].id, semilla, msReal: Date.now() - t0 }, res));
      process.stdout.write(`\r  pasada ${numero}: liga ${n}/56   `);
    }
  }
  const tabla = clasificar(partidas);
  // Final: 1.º y 2.º de la liga.
  const [L1, L2] = [tabla[0].id, tabla[1].id], idx = (id) => participantes.findIndex((p) => p.id === id);
  const final = [];
  const orden = [[SICILIANA, L1, L2], [SICILIANA, L2, L1], [GAMBITO, L1, L2], [GAMBITO, L2, L1]];
  for (let k = 0; k < orden.length; k++) {
    const [inicio, b, ne] = orden[k], semilla = (23000 + (k + 1) * 7919) >>> 0;
    const res = await jugarEnHilo([participantes[idx(b)].codigo, participantes[idx(ne)].codigo], { semilla, inicio });
    if (res.errorMotor) throw new Error("Falla del motor en la final: " + res.errorMotor);
    final.push(Object.assign({ n: 57 + k, fase: "final", apertura: inicio === SICILIANA ? "Defensa Siciliana" : "Gambito de Dama", blancas: b, negras: ne, semilla }, res));
    process.stdout.write(`\r  pasada ${numero}: final ${k + 1}/4   `);
  }
  const marcador = { [L1]: 0, [L2]: 0 };
  for (const p of final) { marcador[p.blancas] += puntos(p.resultado, 0); marcador[p.negras] += puntos(p.resultado, 1); }
  let campeon = marcador[L1] > marcador[L2] ? L1 : marcador[L2] > marcador[L1] ? L2 : null;
  if (!campeon) {
    const semilla = (24000 + 7919) >>> 0;
    const res = await jugarEnHilo([participantes[idx(L2)].codigo, participantes[idx(L1)].codigo], { semilla, tiempos: [180, 120], empateGanaNegras: true });
    if (res.errorMotor) throw new Error("Falla del motor en el Armagedón: " + res.errorMotor);
    final.push(Object.assign({ n: 61, fase: "armagedon", apertura: "posición inicial", blancas: L2, negras: L1, semilla, tiempos: [180, 120] }, res));
    campeon = res.resultado === "1-0" ? L2 : L1;
  }
  process.stdout.write("\n");
  return { partidas, tabla, final, marcador, campeon };
}

function clasificar(partidas) {
  const fila = {};
  for (const p of participantes) fila[p.id] = { id: p.id, ia: p.ia, puntos: 0, ganadas: 0, tablas: 0, perdidas: 0, sb: 0, contra: {} };
  for (const p of partidas) {
    const pb = puntos(p.resultado, 0), pn = puntos(p.resultado, 1), B = fila[p.blancas], N = fila[p.negras];
    B.puntos += pb; N.puntos += pn;
    for (const [F, pt, otro] of [[B, pb, p.negras], [N, pn, p.blancas]]) {
      if (pt === 1) F.ganadas++; else if (pt === 0.5) F.tablas++; else F.perdidas++;
      F.contra[otro] = (F.contra[otro] || 0) + pt;
    }
  }
  for (const F of Object.values(fila)) F.sb = Object.entries(F.contra).reduce((s, [otro, pt]) => s + pt * fila[otro].puntos, 0);
  const lista = Object.values(fila);
  const entre = (F, grupo) => grupo.reduce((s, G) => s + (G.id !== F.id ? F.contra[G.id] || 0 : 0), 0);
  lista.sort((a, b) => b.puntos - a.puntos || b.sb - a.sb || b.ganadas - a.ganadas ||
    entre(b, lista.filter((x) => x.puntos === b.puntos && x.sb === b.sb && x.ganadas === b.ganadas)) - entre(a, lista.filter((x) => x.puntos === a.puntos && x.sb === a.sb && x.ganadas === a.ganadas)) ||
    participantes.findIndex((p) => p.id === a.id) - participantes.findIndex((p) => p.id === b.id));
  return lista;
}

function texto(t) {
  const nom = (id) => participantes.find((p) => p.id === id).ia;
  let s = `TORNEO RELÁMPAGO 3+0 · huella ${t.huella.slice(0, 16)} · reglas ${t.reglas.slice(0, 16)}\n\nLIGA (56 partidas)\n`;
  s += "  #  Jugador        Pts    G  T  P    S-B\n";
  t.tabla.forEach((f, i) => { s += `  ${i + 1}  ${f.ia.padEnd(14)} ${String(f.puntos).padStart(4)}  ${String(f.ganadas).padStart(2)} ${String(f.tablas).padStart(2)} ${String(f.perdidas).padStart(2)}  ${f.sb.toFixed(2).padStart(6)}\n`; });
  s += "\nFINAL\n";
  for (const p of t.final) s += `  ${p.fase === "armagedon" ? "Armagedón" : p.apertura.padEnd(17)}  ${nom(p.blancas).padEnd(12)} ${p.resultado.padEnd(8)} ${nom(p.negras).padEnd(12)} ${p.motivo}\n`;
  s += `\nCAMPEÓN: ${nom(t.campeon)}\n\nMOTIVOS DE FIN (liga)\n`;
  const motivos = {};
  for (const p of t.partidas) { const k = p.motivo.replace(/las (blancas|negras)/, "X").replace(/:.*$/, ""); motivos[k] = (motivos[k] || 0) + 1; }
  for (const [k, v] of Object.entries(motivos).sort((a, b) => b[1] - a[1])) s += `  ${String(v).padStart(3)}  ${k}\n`;
  return s;
}

(async () => {
  const reglas = sha(fs.readFileSync(path.join(__dirname, "REGLAS.md"), "utf8"));
  console.log(`Torneo con ${participantes.map((p) => p.ia).join(", ")}`);
  const t0 = Date.now(), a = await pasada(1);
  const huellaDe = (x) => sha(JSON.stringify({ liga: x.partidas.map(limpio), final: x.final.map(limpio), campeon: x.campeon }));
  const h1 = huellaDe(a);
  let h2 = null;
  if (!process.argv.includes("--una")) { const b = await pasada(2); h2 = huellaDe(b); }
  const t = Object.assign({ version: "ajedrez-1", reglas, huella: h1, segundaPasada: h2, iguales: h2 === null ? null : h1 === h2, nodeVersion: process.version,
    participantes: participantes.map(({ id, ia, archivo, sha }) => ({ id, ia, archivo, sha, nombre: (a.partidas.find((p) => p.blancas === id) || {}).nombres ? a.partidas.find((p) => p.blancas === id).nombres[0] : "" })) }, a);
  fs.mkdirSync(path.join(SALIDA, "pgn"), { recursive: true });
  fs.writeFileSync(path.join(SALIDA, "torneo.json"), JSON.stringify(t, null, 1));
  const nom = (id) => { const p = t.participantes.find((x) => x.id === id); return p.ia + (p.nombre ? " (" + p.nombre + ")" : ""); };
  let todas = "";
  for (const p of a.partidas.concat(a.final)) {
    const g = P.pgn(p, { Round: p.fase === "liga" ? String(p.ronda) : p.fase === "final" ? "Final " + (p.n - 56) : "Armagedón", White: nom(p.blancas), Black: nom(p.negras), Opening: p.apertura || "Posición inicial" });
    fs.writeFileSync(path.join(SALIDA, "pgn", String(p.n).padStart(2, "0") + "_" + p.blancas + "_" + p.negras + ".pgn"), g);
    todas += g + "\n";
  }
  fs.writeFileSync(path.join(SALIDA, "todas.pgn"), todas);
  const resumen = texto(t);
  fs.writeFileSync(path.join(SALIDA, "torneo.txt"), resumen);
  console.log("\n" + resumen + `\nDos pasadas: ${h2 === null ? "(solo una)" : t.iguales ? "IGUALES ✓" : "DISTINTAS ✗ (el torneo no vale)"} · ${((Date.now() - t0) / 1000).toFixed(0)} s · ${SALIDA}`);
  process.exit(t.iguales === false ? 1 : 0);
})();
