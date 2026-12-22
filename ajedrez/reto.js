// RETO: pon a jugar TU código (el que te dio tu asistente con REGLAS.md) contra los 8 jugadores del torneo, con el
// mismo motor, el mismo reloj 3+0 (en nodos) y el mismo vigilante de cuelgues. Dos partidas contra cada uno (una con
// blancas y otra con negras): 16 partidas. No cambia el torneo oficial; solo te dice cómo le habría ido a tu jugador.
//   node reto.js mi_codigo.js [--contra claude] [--pgn reto.pgn]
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

const fs = require("fs"), path = require("path");
const CUELGUE_MS = 30000;
const arg = (n, d) => { const i = process.argv.indexOf("--" + n); return i >= 0 ? process.argv[i + 1] : d; };
const archivo = process.argv[2];
if (!archivo || archivo.startsWith("--")) {
  console.log("Uso: node reto.js mi_codigo.js [--contra claude] [--pgn reto.pgn]");
  process.exit(1);
}
const mio = fs.readFileSync(archivo, "utf8").replace(/\r\n/g, "\n");
const rivales = JSON.parse(fs.readFileSync(path.join(__dirname, "participantes.json"), "utf8"))
  .filter((p) => !arg("contra") || p.id === arg("contra"));
for (const p of rivales) p.codigo = fs.readFileSync(path.join(__dirname, p.archivo), "utf8").replace(/\r\n/g, "\n");

function jugarEnHilo(codigos, opciones) {
  return new Promise((listo) => {
    const w = new Worker(__filename, { workerData: { codigos, opciones } });
    const jugadas = [];
    let reloj = null, terminado = false;
    const cerrar = (r) => { if (terminado) return; terminado = true; clearTimeout(reloj); w.terminate(); listo(r); };
    w.on("message", (m) => {
      if (m.evento && m.evento.tipo === "piensa") {
        const color = m.evento.color; clearTimeout(reloj);
        reloj = setTimeout(() => cerrar({ resultado: color ? "1-0" : "0-1", motivo: "el código de las " + (color ? "negras" : "blancas") + " se colgó", jugadas }), CUELGUE_MS);
      } else if (m.evento && m.evento.tipo === "pensó") clearTimeout(reloj);
      else if (m.evento && m.evento.tipo === "jugada") jugadas.push(m.evento.registro);
      if (m.fin) cerrar(m.fin);
    });
    w.on("error", (e) => cerrar({ errorMotor: String(e && e.stack || e) }));
    w.on("exit", () => cerrar({ errorMotor: "el hilo terminó sin resultado" }));
  });
}

const pgn = (r, blancas, negras) => {
  const san = (r.jugadas || []).map((j) => j.san).filter(Boolean);
  const cuerpo = san.map((s, i) => (i % 2 ? s : (i / 2 + 1) + ". " + s)).join(" ");
  return `[Event "Reto MenteXYZ 3+0"]\n[White "${blancas}"]\n[Black "${negras}"]\n[Result "${r.resultado}"]\n[Termination "${r.motivo || ""}"]\n\n${cuerpo} ${r.resultado}\n`;
};

(async () => {
  let total = 0, n = 0;
  const salidaPgn = [];
  console.log(`Tu código (${path.basename(archivo)}) contra ${rivales.length} rival(es), dos partidas cada uno. 3+0 en nodos.\n`);
  for (const p of rivales) {
    for (const color of [0, 1]) {
      n++;
      const codigos = color === 0 ? [mio, p.codigo] : [p.codigo, mio];
      const r = await jugarEnHilo(codigos, { semilla: (31000 + n * 7919) >>> 0 });
      if (r.errorMotor) { console.log("Falla del motor:", r.errorMotor); process.exit(2); }
      const pts = r.resultado === "1/2-1/2" ? 0.5 : (r.resultado === "1-0") === (color === 0) ? 1 : 0;
      total += pts;
      const yo = color === 0 ? "blancas" : "negras";
      console.log(`  ${String(n).padStart(2)}. tú (${yo}) contra ${p.ia.padEnd(10)} ${r.resultado.padEnd(7)} ${pts === 1 ? "ganaste" : pts ? "tablas " : "perdiste"} · ${r.motivo || ""} · ${(r.jugadas || []).length} medias jugadas`);
      salidaPgn.push(color === 0 ? pgn(r, "Tú", p.ia) : pgn(r, p.ia, "Tú"));
    }
  }
  console.log(`\nTotal: ${total} de ${n} puntos.`);
  if (arg("pgn")) { fs.writeFileSync(arg("pgn"), salidaPgn.join("\n")); console.log("Partidas en", arg("pgn")); }
})();
