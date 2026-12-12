// ENSAYO de un código ANTES del torneo (video 21). Cada código se prueba SOLO, en un proceso aparte y con tiempo
// límite: así un ciclo sin fin no cuelga nada (el torneo oficial corre en un solo proceso y sin reloj, para que el
// resultado no dependa de la máquina; por eso el corte se hace aquí y no durante el torneo).
//   node ensayo.js archivo.js [otro.js …] [--noches 3] [--limite 60]
//   node ensayo.js                      → ensaya los personajes tontos (deben pasar todos)
// De cada código dice: si compila, los turnos fallidos y sus 3 primeros errores, cuánto tarda por turno (medio y peor;
// solo informativo), lo que avisa la lectura previa (motor.revisar) y un veredicto:
//   ENTRA            compila, no se cuelga y falla menos del 5 % de los turnos
//   ENTRA CON FALLOS compila y no se cuelga, pero falla el 5 % de los turnos o más (decidir si se le da el 2.º mensaje)
//   NO COMPILA       el explorador se quedaría quieto todo el torneo
//   SE CUELGA        no terminó las noches de ensayo en el tiempo límite: NO entra tal cual (regla: explorador quieto)
// No escribe ningún archivo. Sale con código 1 si alguno no ENTRA.
const fs = require("fs"), path = require("path"), { spawnSync } = require("child_process");
const arg = (n, d) => { const i = process.argv.indexOf("--" + n); return i >= 0 ? Number(process.argv[i + 1]) : d; };
const NOCHES = arg("noches", 3), LIMITE = arg("limite", 60), SEMILLA = 9001;      // semillas de ensayo: lejos de las del torneo

if (process.argv[2] === "--hijo") {
  // Proceso hijo: juega las noches de ensayo con el código en una entrada y seis tontos en las demás.
  const M = require("./motor.js"), P = require("./personajes.js");
  const codigo = fs.readFileSync(process.argv[3], "utf8").replace(/\r\n/g, "\n");
  const acompanan = P.cargar().filter((t) => ["codicioso", "prudente", "cobarde", "corredor", "sigiloso", "paciente"].includes(t.id));
  M.blindar();
  const r = { compila: true, turnos: 0, fallos: 0, errores: [], ms: 0, msPeor: 0, noches: [] };
  for (let k = 0; k < NOCHES; k++) {
    const lista = [{ id: "ensayado", codigo, entrada: k % 7 }].concat(acompanan.map((t, i) => Object.assign({}, t, { entrada: (k + 1 + i) % 7 })));
    const n = new M.Noche(lista, { semilla: SEMILLA + k, grabar: false, reloj: () => performance.now() });
    n.jugarCompleta();
    const e = n.exploradores.find((x) => x.id === "ensayado"), res = n.resumen().exploradores.find((x) => x.id === "ensayado");
    if (e.fallos < 0) r.compila = false; else r.fallos += e.fallos;
    r.turnos += e.turnos; r.ms += e.ms; r.msPeor = Math.max(r.msPeor, e.msPeor);
    for (const x of e.errores) if (r.errores.length < 3 && !r.errores.includes(x)) r.errores.push(x);
    r.noches.push(`${res.resultado}${res.por ? " (" + res.por + ")" : ""}, ${res.distancia} casillas`);
  }
  process.stdout.write(JSON.stringify(r));
  process.exit(0);
}

const M = require("./motor.js");
let archivos = process.argv.slice(2).filter((a, i, l) => !a.startsWith("--") && !(i > 0 && l[i - 1].startsWith("--")));
if (!archivos.length) archivos = fs.readdirSync(path.join(__dirname, "tontos")).filter((f) => f.endsWith(".js") && f !== "paquete.js").sort().map((f) => path.join(__dirname, "tontos", f));
let noEntran = 0;
console.log(`ENSAYO · motor ${M.VERSION} · ${NOCHES} noches por código (semillas ${SEMILLA} a ${SEMILLA + NOCHES - 1}), con 6 tontos · límite ${LIMITE} s`);
for (const a of archivos) {
  const ruta = path.resolve(a), nombre = path.basename(a);
  const texto = fs.readFileSync(ruta, "utf8"), avisos = M.revisar(texto);
  const t0 = Date.now();
  const h = spawnSync(process.execPath, [__filename, "--hijo", ruta, "--noches", String(NOCHES)], { timeout: LIMITE * 1000, encoding: "utf8", maxBuffer: 1 << 24 });
  const seg = ((Date.now() - t0) / 1000).toFixed(1);
  let veredicto, detalle = "";
  if (h.error && h.error.code === "ETIMEDOUT") veredicto = "SE CUELGA";
  else if (h.status !== 0 || !h.stdout) { veredicto = "SE CUELGA"; detalle = "el proceso de ensayo murió: " + String(h.stderr || h.error || "").trim().split("\n").pop().slice(0, 160); }
  else {
    const r = JSON.parse(h.stdout);
    const pf = r.turnos ? 100 * r.fallos / r.turnos : 0;
    veredicto = !r.compila ? "NO COMPILA" : pf >= 5 ? "ENTRA CON FALLOS" : "ENTRA";
    detalle = `${r.turnos} turnos, ${r.compila ? r.fallos + " fallidos (" + pf.toFixed(1) + " %)" : "ninguno jugado"} · ${(r.ms / Math.max(1, r.turnos)).toFixed(3)} ms por turno (peor ${r.msPeor.toFixed(1)} ms) · noches: ${r.noches.join(" | ")}` +
      (r.errores.length ? "\n      errores: " + r.errores.map((x) => "«" + x + "»").join(" · ") : "");
  }
  if (veredicto !== "ENTRA") noEntran++;
  console.log(`  ${nombre.padEnd(24)} ${veredicto.padEnd(17)} ${seg.padStart(5)} s · ${detalle}` + (avisos.length ? "\n      lectura previa: " + avisos.join(" · ") : ""));
}
console.log(noEntran ? `\n${noEntran} de ${archivos.length} no entran limpios` : `\nLos ${archivos.length} entran`);
process.exit(noEntran ? 1 : 0);
