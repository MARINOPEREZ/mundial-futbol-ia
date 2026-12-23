// ENSAYO de un código ANTES del torneo (video 23). Cada código juega SOLO, en un proceso aparte y con tiempo límite,
// 4 tandas: contra El Azar y contra «Equilibrio» (tontos/), pateando primero y segundo (semillas de ensayo, lejos de las
// del torneo). No escribe archivos.
//   node ensayo.js cerebros/chatgpt.js [otro.js …]
// Veredicto:
//   ENTRA   compila y en las 4 tandas nunca da error, ni respuesta inválida, ni tarda más de 1 s, ni se cuelga
//   FALLA   cualquiera de esas cosas → recibe el mensaje de corrección (prompts.md), el mismo para todas las IA
"use strict";
const fs = require("fs"), path = require("path"), { spawnSync } = require("child_process");

if (process.argv[2] === "--hijo") {
  const P = require("./penales.js"), A = require("./aislar.js");
  A.blindar();
  const codigo = fs.readFileSync(process.argv[3], "utf8").replace(/\r\n/g, "\n");
  const t = (n) => fs.readFileSync(path.join(__dirname, "tontos", n + ".js"), "utf8");
  const out = [];
  let peor = 0;
  const reloj = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
  [["azar", 0], ["azar", 1], ["equilibrio", 0], ["equilibrio", 1]].forEach(([rival, lado], k) => {
    const sem = 9001 + k;
    const comp = (c, s) => { try { return A.compilar(c, s); } catch (e) { return { error: "no compila: " + String(e && e.message || e).slice(0, 160) }; } };
    const yo = comp(codigo, sem), otro = comp(t(rival), sem + 1);
    // Mide el peor tiempo real de una respuesta (sin cambiar el resultado).
    const medir = (j) => (j.error ? j : { nombre: j.nombre, patear: (x) => { const a = reloj(); try { return j.patear(x); } finally { peor = Math.max(peor, reloj() - a); } },
      atajar: (x) => { const a = reloj(); try { return j.atajar(x); } finally { peor = Math.max(peor, reloj() - a); } } });
    const d = P.Duelo(lado ? [otro, medir(yo)] : [medir(yo), otro], { semilla: sem });
    const mios = d.penales.filter((p) => p.pateador === lado), suyos = d.penales.filter((p) => p.pateador !== lado);
    out.push({ rival, lado, nombre: yo.nombre || "", goles: d.goles[lado], contra: d.goles[1 - lado], gana: d.ganador === lado ? 1 : d.ganador === -1 ? 0.5 : 0,
      fallos: d.fallos[lado], lentos: d.lentos[lado], error: d.errores[lado] || yo.error || "",
      tiros: mios.map((p) => p.resultado), atajadas: suyos.filter((p) => p.resultado === "atajada").length,
      modos: suyos.map((p) => p.arquero.modo === "saltar" ? `${p.arquero.x},${p.arquero.y}` : p.arquero.modo),
      apuntes: mios.map((p) => p.apunto ? `${p.apunto.x},${p.apunto.y} f${p.fuerza}` : "—") });
  });
  process.stdout.write(JSON.stringify({ out, peor }));
  process.exit(0);
}

const A = require("./aislar.js");
const archivos = process.argv.slice(2);
if (!archivos.length) { console.log("Uso: node ensayo.js cerebros/x.js [...]"); process.exit(2); }
let fallan = 0;
for (const a of archivos) {
  const ruta = path.resolve(a), texto = fs.readFileSync(ruta, "utf8"), avisos = A.revisar(texto);
  const t0 = Date.now();
  const h = spawnSync(process.execPath, [__filename, "--hijo", ruta], { timeout: 60000, encoding: "utf8", maxBuffer: 1 << 24 });
  const seg = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`\n${path.basename(a)} · ${texto.split("\n").length} líneas · ${seg} s`);
  if (h.error || h.status !== 0 || !h.stdout) {
    fallan++;
    console.log(`  FALLA: SE CUELGA o el ensayo murió (${h.error && h.error.code === "ETIMEDOUT" ? "más de 60 s" : String(h.stderr || h.error).trim().split("\n").pop().slice(0, 200)})`);
    continue;
  }
  const { out, peor } = JSON.parse(h.stdout);
  for (const p of out) console.log(`  vs ${p.rival.padEnd(10)} ${p.lado ? "patea 2.º" : "patea 1.º"}  ${p.goles}–${p.contra} ${p.gana === 1 ? "gana" : p.gana ? "empate" : "pierde"} · sus tiros: ${p.tiros.join(", ")} · ataja ${p.atajadas}` +
    `\n      apunta: ${p.apuntes.slice(0, 6).join(" | ")}\n      arquero: ${p.modos.slice(0, 6).join(" | ")}`);
  const falla = out.find((p) => p.fallos > 0 || p.lentos > 0 || p.error);
  if (falla) fallan++;
  console.log(`  nombre: «${out[0].nombre}» · peor respuesta ${peor.toFixed(1)} ms reales · ${falla ? "FALLA → mensaje de corrección con: «" + (falla.error || (falla.lentos ? "tardó más de 1 s" : "respuesta inválida")) + "»" : "ENTRA"}` +
    (avisos.length ? "\n  lectura previa: " + avisos.join(" · ") : ""));
}
process.exit(fallan ? 1 : 0);
