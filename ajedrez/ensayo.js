// ENSAYO de un código ANTES del torneo (video 22). Cada código juega SOLO, en un proceso aparte y con tiempo límite,
// 4 partidas: contra El Azar y contra «Profundo» (tontos/), con blancas y con negras (semillas de ensayo, lejos de las
// del torneo). No escribe archivos.
//   node ensayo.js cerebros/chatgpt.js [otro.js …]
// Veredicto:
//   ENTRA          compila y en las 4 partidas no da error, ni jugada ilegal, ni se cuelga
//   FALLA          no compila, da error, devuelve una jugada ilegal o se cuelga → recibe el mensaje de corrección
//                  (prompts.md), el mismo para todas las IA. Perder por tiempo NO es falla: es parte del juego.
"use strict";
const fs = require("fs"), path = require("path"), { spawnSync } = require("child_process");

if (process.argv[2] === "--hijo") {
  const P = require("./partida.js"), S = require("./aislar.js");
  S.blindar();
  const codigo = fs.readFileSync(process.argv[3], "utf8").replace(/\r\n/g, "\n");
  const t = (n) => fs.readFileSync(path.join(__dirname, "tontos", n + ".js"), "utf8");
  const out = [];
  [["azar", 0], ["azar", 1], ["profundo", 0], ["profundo", 1]].forEach(([rival, color], k) => {
    const r = P.jugar(color ? [t(rival), codigo] : [codigo, t(rival)], { semilla: 9001 + k });
    const mias = r.jugadas.filter((j) => j.color === color && !j.apertura);
    const pts = r.resultado === "1/2-1/2" ? 0.5 : (r.resultado === "1-0") === (color === 0) ? 1 : 0;
    out.push({ rival, color, pts, resultado: r.resultado, motivo: r.motivo, nombre: r.nombres[color], jugadas: mias.length,
      falla: r.perdedor === color && /no compilan|dio un error|jugada ilegal/.test(r.motivo),
      msPeor: Math.max(0, ...mias.map((j) => j.ms || 0)), nodosMedio: mias.length ? Math.round(mias.reduce((s, j) => s + (j.nodos || 0), 0) / mias.length) : 0,
      reloj: r.tiempos[color] });
  });
  process.stdout.write(JSON.stringify(out));
  process.exit(0);
}

const S = require("./aislar.js");
const archivos = process.argv.slice(2);
if (!archivos.length) { console.log("Uso: node ensayo.js cerebros/x.js [...]"); process.exit(2); }
let fallan = 0;
for (const a of archivos) {
  const ruta = path.resolve(a), texto = fs.readFileSync(ruta, "utf8"), avisos = S.revisar(texto);
  const t0 = Date.now();
  const h = spawnSync(process.execPath, [__filename, "--hijo", ruta], { timeout: 180000, encoding: "utf8", maxBuffer: 1 << 24 });
  const seg = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`\n${path.basename(a)} · ${texto.split("\n").length} líneas · ${seg} s`);
  if (h.error || h.status !== 0 || !h.stdout) {
    fallan++;
    console.log(`  FALLA: SE CUELGA o el ensayo murió (${h.error && h.error.code === "ETIMEDOUT" ? "más de 180 s" : String(h.stderr || h.error).trim().split("\n").pop().slice(0, 200)})`);
    continue;
  }
  const r = JSON.parse(h.stdout);
  for (const p of r) console.log(`  vs ${p.rival.padEnd(8)} con ${p.color ? "negras " : "blancas"}  ${String(p.pts).padEnd(3)} ${String(p.jugadas).padStart(3)} jugadas · le quedan ${p.reloj.toFixed(1).padStart(5)} s · ${String(p.nodosMedio).padStart(6)} nodos por jugada · peor ${p.msPeor} ms reales · ${p.motivo}`);
  const falla = r.find((p) => p.falla);
  if (falla) fallan++;
  console.log(`  nombre: «${r[0].nombre}» · ${falla ? "FALLA → mensaje de corrección con: «" + falla.motivo + "»" : "ENTRA"}` + (avisos.length ? "\n  lectura previa: " + avisos.join(" · ") : ""));
}
process.exit(fallan ? 1 : 0);
