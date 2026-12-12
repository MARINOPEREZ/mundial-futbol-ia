// EL TORNEO OFICIAL de «La noche de los espantos» (video 21). Solo Node; no cambia nada del motor.
//   node torneo.js participantes.json [--noches 840] [--sal "texto secreto" | --sal-archivo sal.txt] [--hilos 5]
//                  [--salida carpeta] [--una-vez] [--limite-turno 30] [--limite-noche 300] [--cualquier-node]
//   participantes.json: [{ "id": "chatgpt", "nombre": "…", "color": "#…", "archivo": "codigos/chatgpt.js" }, … 7 en total]
//   (o, para ensayar:  node torneo.js --codigos a.js,b.js,c.js,d.js,e.js,f.js,g.js)
// QUÉ HACE, tal como dicen REGLAS.md y REGLAS_DETALLE.md:
//   · Juega las noches 1 a N EN ESE ORDEN DE CALENDARIO (motor.calendario(7, noche): entradas y desempates rotan parejo
//     solo así; N múltiplo de 42). Las noches son independientes: se reparten en hilos y el resultado es el mismo.
//   · VIGILA: si UNA llamada a decidir tarda más de LIMITE_TURNO segundos, o una noche más de LIMITE_NOCHE, ese código
//     «se cuelga»: el torneo empieza de nuevo ENTERO con su explorador quieto (así no importa en qué noche se colgó).
//     Dentro del juego no hay reloj; este vigilante mira desde fuera y solo decide eso.
//   · REPITE: juega el torneo dos veces y compara, noche por noche, la huella de todos los sucesos. Si una noche no sale
//     idéntica busca qué código la cambia (lo quita y vuelve a jugarla dos veces); ese código se trata como colgado.
//   · SUMA: gana quien sume más puntos; si empatan, quien salió más veces. Anuncia el EMPATE TÉCNICO con el margen medido
//     (reglas.js) y escribe torneo.json (cada noche, con su huella) y torneo.txt en la carpeta de salida.
// Sin --sal se usa la sal pública de los ensayos y el resultado queda marcado como ENSAYO.
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const { Worker, isMainThread, parentPort, workerData } = require("worker_threads");
const QUIETO = "function decidir() { return {}; }";

if (!isMainThread) {
  // ---------------------------------------------------------------------------------------------------------------
  // HILO: juega las noches que le tocan y va contando por una memoria compartida a quién le toca pensar.
  const M = require("./motor.js");
  M.blindar();
  const W = workerData, I = new Int32Array(W.sab, 0, 4), F = new Float64Array(W.sab, 16, 7);   // I: noche, quién piensa, latido
  const huella = (n) => crypto.createHash("sha256").update(JSON.stringify([n.resumen(), n.eventos])).digest("hex");
  function jugar(noche, codigos, soloArmar) {
    const cal = M.calendario(7, noche), cualDe = [];
    const lista = cal.map((r) => ({ id: W.ids[r.cual], nombre: W.ids[r.cual], codigo: codigos[r.cual], entrada: r.entrada }));
    let n = null, antes = true, quien = -1, t0 = 0;
    const previos = [0, 0, 0, 0, 0, 0, 0];
    const reloj = () => {
      const ahora = performance.now();
      if (antes) {
        for (const e of n.exploradores) if (e.decidir && e.turnos !== previos[e.i]) { previos[e.i] = e.turnos; quien = cualDe[e.i]; break; }
        Atomics.store(I, 1, quien); t0 = ahora;
      } else { F[quien] += ahora - t0; Atomics.store(I, 1, -1); }
      Atomics.add(I, 2, 1); antes = !antes;
      return ahora;
    };
    for (let k = 0; k < 7; k++) F[k] = 0;
    Atomics.store(I, 0, noche); Atomics.store(I, 1, -2); Atomics.add(I, 2, 1);       // −2: armando la noche (compila los códigos)
    n = new M.Noche(lista, { semilla: noche, sal: W.sal, grabar: false, reloj });
    for (const e of n.exploradores) cualDe[e.i] = W.ids.indexOf(e.id);
    Atomics.store(I, 1, -1); Atomics.add(I, 2, 1);
    if (soloArmar) return null;
    n.jugarCompleta();
    const r = n.resumen(), f = { noche, huella: huella(n), puntos: [], res: [], por: [], fallos: [], turnos: [], entrada: [], capL: r.capturas.llorona, capJ: r.capturas.juan };
    for (const e of r.exploradores) {
      const j = W.ids.indexOf(e.id);
      f.puntos[j] = e.puntos; f.res[j] = e.resultado === "escapo" ? "e" : e.resultado === "amanecer" ? "m" : "t"; f.por[j] = e.por ? e.por[0] : ""; f.fallos[j] = e.fallos; f.turnos[j] = e.turnos; f.entrada[j] = e.entrada;
    }
    return f;
  }
  parentPort.on("message", (m) => {
    if (m.tipo === "noches") { for (const noche of m.noches) parentPort.postMessage({ tipo: "noche", fila: jugar(noche, m.codigos, false) }); parentPort.postMessage({ tipo: "fin" }); }
    else if (m.tipo === "armar") { jugar(m.noche, m.codigos, true); parentPort.postMessage({ tipo: "fin" }); }
    else if (m.tipo === "dos") { const a = jugar(m.noche, m.codigos, false), b = jugar(m.noche, m.codigos, false); parentPort.postMessage({ tipo: "dos", iguales: a.huella === b.huella }); parentPort.postMessage({ tipo: "fin" }); }
  });
} else {
  // ---------------------------------------------------------------------------------------------------------------
  const M = require("./motor.js"), R = require("./reglas.js");
  const args = process.argv.slice(2);
  const arg = (n, d) => { const i = args.indexOf("--" + n); return i >= 0 ? args[i + 1] : d; };
  const tiene = (n) => args.indexOf("--" + n) >= 0;
  const NOCHES = Number(arg("noches", R.NOCHES_TORNEO)), HILOS = Math.max(1, Number(arg("hilos", 5)));
  const LIMITE_TURNO = Number(arg("limite-turno", R.LIMITE_TURNO)), LIMITE_NOCHE = Number(arg("limite-noche", R.LIMITE_NOCHE));
  const SALIDA = path.resolve(arg("salida", "torneo_resultado"));
  const salArchivo = arg("sal-archivo", null);
  const SAL = salArchivo ? fs.readFileSync(salArchivo, "utf8").replace(/\r?\n$/, "") : arg("sal", M.SAL_ENSAYO);
  const ENSAYO = SAL === M.SAL_ENSAYO;
  const fallar = (texto) => { console.error("torneo.js: " + texto); process.exit(2); };
  if (!(NOCHES > 0) || NOCHES % 42) fallar("el número de noches debe ser múltiplo de 42 (entradas × desempates)");
  if (Number(process.versions.node.split(".")[0]) !== R.VERSION_NODE && !tiene("cualquier-node")) fallar(`el torneo se juega con Node ${R.VERSION_NODE} (este es ${process.versions.node}); para ensayar con otro: --cualquier-node`);

  // Los 7 participantes, en el orden de la lista (ese orden es el número de cada uno en el calendario).
  let P;
  if (tiene("codigos")) P = String(arg("codigos")).split(",").map((f, k) => ({ id: path.basename(f, ".js") + "_" + (k + 1), archivo: path.resolve(f) }));
  else {
    const lista = args[0] && !args[0].startsWith("--") ? path.resolve(args[0]) : null;
    if (!lista) fallar("falta participantes.json (o --codigos a.js,b.js,…)");
    P = JSON.parse(fs.readFileSync(lista, "utf8")).map((p) => Object.assign({}, p, { archivo: path.resolve(path.dirname(lista), p.archivo) }));
  }
  if (P.length !== 7) fallar("deben ser exactamente 7 participantes (hay " + P.length + ")");
  if (new Set(P.map((p) => p.id)).size !== 7) fallar("hay ids repetidos");
  for (const p of P) {
    p.codigo = fs.readFileSync(p.archivo, "utf8").replace(/\r\n/g, "\n");
    p.sha = crypto.createHash("sha256").update(p.codigo).digest("hex");
    p.avisos = M.revisar(p.codigo);
    p.compila = true;                                      // se sabe al jugar (aquí no se ejecuta nada de un código ajeno)
  }
  const ids = P.map((p) => p.id);
  const colgados = {};                                     // id → por qué
  const codigos = () => P.map((p) => (colgados[p.id] ? QUIETO : p.codigo));
  const diario = [];
  const anota = (t) => { diario.push(t); console.log(t); };

  // Un hilo con su memoria compartida y su vigilante. tarea: mensaje para el hilo. Resuelve { filas } o { colgado: {…} }.
  function hilo(tarea, alRecibir, grupo) {
    return new Promise((listo) => {
      const sab = new SharedArrayBuffer(16 + 8 * 7), I = new Int32Array(sab, 0, 4), F = new Float64Array(sab, 16, 7);
      const w = new Worker(__filename, { workerData: { sab, ids, sal: SAL } });
      let latido = -1, desde = Date.now(), noche = 0, desdeNoche = Date.now(), cerrado = false;
      const cerrar = (r) => {
        if (cerrado) return; cerrado = true; clearInterval(reloj);
        if (grupo && r.colgado) for (const otro of grupo) otro({ cortado: true });      // uno se colgó: los demás hilos de la pasada ya no hacen falta
        w.terminate().then(() => listo(r));
      };
      if (grupo) grupo.push(cerrar);
      const reloj = setInterval(() => {
        const l = Atomics.load(I, 2), ahora = Date.now(), nn = Atomics.load(I, 0), quien = Atomics.load(I, 1);
        if (l !== latido) { latido = l; desde = ahora; }
        if (nn !== noche) { noche = nn; desdeNoche = ahora; }
        if (quien !== -1 && ahora - desde > LIMITE_TURNO * 1000) cerrar({ colgado: { noche: nn, quien, por: quien === -2 ? "al armar la noche" : `una llamada a decidir de más de ${LIMITE_TURNO} s` } });
        else if (noche && ahora - desdeNoche > LIMITE_NOCHE * 1000) {
          let peor = 0; for (let k = 1; k < 7; k++) if (F[k] > F[peor]) peor = k;
          cerrar({ colgado: { noche: nn, quien: peor, por: `una noche de más de ${LIMITE_NOCHE} s (el código que más tiempo gastó: ${Math.round(F[peor] / 1000)} s)` } });
        }
      }, Math.min(500, LIMITE_TURNO * 250));
      w.on("message", (m) => { if (m.tipo === "fin") cerrar({ fin: true }); else alRecibir(m); });
      w.on("error", (err) => cerrar({ error: String(err && err.stack || err) }));
      w.postMessage(tarea);
    });
  }
  // ¿Quién se cuelga al ARMAR la noche (su código corre algo sin fin al cargarse)? Se prueba cada uno solo.
  async function quienAlArmar(noche) {
    for (let j = 0; j < 7; j++) {
      if (colgados[ids[j]]) continue;
      const solo = P.map((p, k) => (k === j ? p.codigo : QUIETO));
      const r = await hilo({ tipo: "armar", noche, codigos: solo }, () => {});
      if (r.colgado) return j;
    }
    return -1;
  }
  // Una pasada completa. Devuelve { filas } (por noche) o { colgado }.
  async function pasada(nombre) {
    const t0 = Date.now(), filas = new Array(NOCHES + 1).fill(null), cods = codigos();
    const partes = Array.from({ length: Math.min(HILOS, NOCHES) }, () => []);
    for (let n = 1; n <= NOCHES; n++) partes[(n - 1) % partes.length].push(n);
    let hechas = 0, aviso = Date.now();
    const grupo = [];
    const rs = await Promise.all(partes.map((noches) => hilo({ tipo: "noches", noches, codigos: cods }, (m) => {
      filas[m.fila.noche] = m.fila; hechas++;
      if (Date.now() - aviso > 60000) { aviso = Date.now(); console.log(`    … ${nombre}: ${hechas} de ${NOCHES} noches (${Math.round((Date.now() - t0) / 1000)} s)`); }
    }, grupo)));
    const error = rs.find((r) => r.error); if (error) fallar("un hilo falló: " + error.error);
    const c = rs.filter((r) => r.colgado).map((r) => r.colgado).sort((a, b) => a.noche - b.noche)[0];
    if (c) { if (c.quien === -2) c.quien = await quienAlArmar(c.noche); return { colgado: c }; }
    anota(`  ${nombre}: ${NOCHES} noches en ${Math.round((Date.now() - t0) / 1000)} s con ${partes.length} hilos`);
    return { filas };
  }
  // Una noche que no salió igual en las dos pasadas: ¿qué código, al quitarlo, la vuelve repetible?
  async function quienNoRepite(noche) {
    const sospechosos = [];
    for (let j = 0; j < 7; j++) {
      if (colgados[ids[j]]) continue;
      const sin = codigos(); sin[j] = QUIETO;
      let iguales = null;
      await hilo({ tipo: "dos", noche, codigos: sin }, (m) => { if (m.tipo === "dos") iguales = m.iguales; });
      if (iguales === true) sospechosos.push(j);
    }
    return sospechosos;
  }

  (async () => {
    const t0 = Date.now();
    anota(`LA NOCHE DE LOS ESPANTOS · torneo${ENSAYO ? " de ENSAYO (sal pública)" : " OFICIAL"} · motor ${M.VERSION} · Node ${process.versions.node} · ${NOCHES} noches (1 a ${NOCHES}) · huella de la sal ${M.sha256(SAL)}`);
    for (const p of P) anota(`  ${p.id.padEnd(14)} ${path.basename(p.archivo)} · sha256 ${p.sha.slice(0, 16)}… · ${p.avisos.length ? " · avisos de la lectura previa: " + p.avisos.length : ""}`);
    let filas = null;
    for (let vuelta = 1; !filas; vuelta++) {
      if (vuelta > 8) fallar("demasiadas vueltas: revisar a mano");
      const a = await pasada("primera pasada" + (vuelta > 1 ? " (vuelta " + vuelta + ")" : ""));
      if (a.colgado) {
        const c = a.colgado;
        if (c.quien < 0) fallar(`la noche ${c.noche} se cuelga ${c.por} y no se halló al culpable: revisar a mano`);
        colgados[ids[c.quien]] = `se cuelga en la noche ${c.noche}: ${c.por}`;
        anota(`  SE CUELGA ${ids[c.quien]} (noche ${c.noche}: ${c.por}) → quieto todo el torneo; se empieza de nuevo`);
        continue;
      }
      if (tiene("una-vez")) { filas = a.filas; anota("  (una sola pasada: no se comprobó que las noches se repitan)"); break; }
      const b = await pasada("segunda pasada");
      if (b.colgado) {
        const c = b.colgado;
        if (c.quien < 0) fallar(`la noche ${c.noche} se cuelga ${c.por} y no se halló al culpable: revisar a mano`);
        colgados[ids[c.quien]] = `se cuelga en la noche ${c.noche} (segunda pasada): ${c.por}`;
        anota(`  SE CUELGA ${ids[c.quien]} en la segunda pasada (noche ${c.noche}: ${c.por}) → quieto todo el torneo; se empieza de nuevo`);
        continue;
      }
      const distintas = []; for (let n = 1; n <= NOCHES; n++) if (a.filas[n].huella !== b.filas[n].huella) distintas.push(n);
      if (!distintas.length) { filas = a.filas; anota(`  REPETIBLE: las ${NOCHES} noches salieron idénticas en las dos pasadas`); break; }
      anota(`  NO SE REPITEN ${distintas.length} noches (${distintas.slice(0, 10).join(", ")}${distintas.length > 10 ? "…" : ""}): se busca qué código las cambia`);
      const votos = {};
      for (const n of distintas.slice(0, 3)) for (const j of await quienNoRepite(n)) votos[j] = (votos[j] || 0) + 1;
      const culpables = Object.keys(votos).map(Number).sort((x, y) => votos[y] - votos[x]);
      if (culpables.length !== 1) fallar(`no hay un culpable claro (${culpables.map((j) => ids[j]).join(", ") || "ninguno"}): revisar a mano las noches ${distintas.slice(0, 10).join(", ")}`);
      colgados[ids[culpables[0]]] = `sus noches no se repiten (la ${distintas[0]} y ${distintas.length - 1} más)`;
      anota(`  NO REPETIBLE ${ids[culpables[0]]} → se trata como colgado: quieto todo el torneo; se empieza de nuevo`);
    }

    // --- La tabla ---------------------------------------------------------------------------------------------------
    const T = P.map((p, j) => ({ j, id: p.id, nombre: p.nombre || p.id, puntos: 0, salidas: 0, amanece: 0, llorona: 0, juan: 0, fallos: 0, turnos: 0, colgado: colgados[p.id] || "", compila: p.compila }));
    let capL = 0, capJ = 0, total = crypto.createHash("sha256");
    for (let n = 1; n <= NOCHES; n++) {
      const f = filas[n]; total.update(n + ":" + f.huella + "\n"); capL += f.capL; capJ += f.capJ;
      const cal = M.calendario(7, n);
      for (const r of cal) if (f.entrada[r.cual] !== r.entrada) fallar("la noche " + n + " no siguió el calendario");
      for (const t of T) {
        t.puntos += f.puntos[t.j]; t.fallos += Math.max(0, f.fallos[t.j]); t.turnos += f.turnos[t.j]; if (f.fallos[t.j] < 0) t.compila = false;
        if (f.res[t.j] === "e") t.salidas++; else if (f.res[t.j] === "m") t.amanece++; else if (f.por[t.j] === "l") t.llorona++; else if (f.por[t.j] === "j") t.juan++;
      }
    }
    const orden = T.slice().sort((a, b) => b.puntos - a.puntos || b.salidas - a.salidas);
    const margen = R.MARGEN_EMPATE[NOCHES], margenTabla = R.MARGEN_TABLA[NOCHES];
    const miles = (v) => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    const L = [];
    L.push("", "Puesto  Participante       Puntos  por noche  Salió   Amaneció libre  Atrapado (Llorona / Juan)  Turnos fallidos");
    orden.forEach((t, k) => {
      const empata = k > 0 && orden[k - 1].puntos === t.puntos && orden[k - 1].salidas === t.salidas;
      L.push(`${(empata ? "=" : String(k + 1)).padStart(4)}    ${t.id.padEnd(16)} ${miles(t.puntos).padStart(8)}  ${(t.puntos / NOCHES).toFixed(1).padStart(8)}  ${String(t.salidas).padStart(5)}  ${String(t.amanece).padStart(8)}  ${String(t.llorona + t.juan).padStart(14)} (${t.llorona} / ${t.juan})   ${t.fallos} de ${t.turnos}` +
        (t.colgado ? `   ← QUIETO TODO EL TORNEO: ${t.colgado}` : "") + (!t.compila ? "   ← su código no compila" : ""));
    });
    L.push("", `Capturas de La Llorona ${capL} (${(100 * capL / Math.max(1, capL + capJ)).toFixed(1)} %) · de Juan Machete ${capJ} (${(100 * capJ / Math.max(1, capL + capJ)).toFixed(1)} %)`);
    const d12 = orden[0].puntos - orden[1].puntos;
    if (margen > 0) L.push(d12 < margen ? `EMPATE TÉCNICO entre ${orden[0].id} y ${orden[1].id}: los separan ${miles(d12)} puntos y el margen medido con programas iguales es ${miles(margen)}.`
      : `CAMPEÓN: ${orden[0].id}, con ${miles(d12)} puntos sobre ${orden[1].id} (más que el margen de empate técnico, ${miles(margen)}).`);
    else L.push(`Primero: ${orden[0].id}, con ${miles(d12)} puntos sobre ${orden[1].id}. (No hay margen de empate técnico medido para ${NOCHES} noches.)`);
    if (margenTabla > 0) {
      const parejas = [];
      for (let a = 0; a < 7; a++) for (let b = a + 1; b < 7; b++) if (orden[a].puntos - orden[b].puntos >= margenTabla) parejas.push(`${orden[a].id} > ${orden[b].id}`);
      L.push(`Diferencias mayores que la vara de la tabla (${miles(margenTabla)} puntos; solo estas permiten decir que una jugó mejor que otra): ${parejas.join(" · ") || "ninguna"}.`);
    }
    const huellaTorneo = total.digest("hex");
    L.push(`Huella del torneo (sha256 de las huellas de las ${NOCHES} noches): ${huellaTorneo}`, `Tiempo total: ${Math.round((Date.now() - t0) / 1000)} s`);
    for (const l of L) anota(l);
    fs.mkdirSync(SALIDA, { recursive: true });
    fs.writeFileSync(path.join(SALIDA, "torneo.txt"), diario.join("\n") + "\n");
    fs.writeFileSync(path.join(SALIDA, "torneo.json"), JSON.stringify({
      motor: M.VERSION, node: process.versions.node, ensayo: ENSAYO, sal_sha256: M.sha256(SAL), noches: NOCHES, dosPasadas: !tiene("una-vez"), huella: huellaTorneo,
      participantes: P.map((p) => ({ id: p.id, nombre: p.nombre || p.id, color: p.color || null, archivo: path.basename(p.archivo), sha256: p.sha, compila: T[P.indexOf(p)].compila, avisos: p.avisos, colgado: colgados[p.id] || null })),
      tabla: orden.map((t) => ({ id: t.id, puntos: t.puntos, salidas: t.salidas, amanece: t.amanece, llorona: t.llorona, juan: t.juan, fallos: t.fallos, turnos: t.turnos })),
      margenEmpate: margen || null, margenTabla: margenTabla || null, empateTecnico: margen > 0 ? d12 < margen : null,
      porNoche: filas.slice(1).map((f) => ({ noche: f.noche, puntos: f.puntos, res: f.res.join(""), por: f.por.map((x) => x || "-").join(""), huella: f.huella })),
    }) + "\n");
    console.log(`Escritos ${path.join(SALIDA, "torneo.txt")} y torneo.json`);
    process.exit(0);
  })().catch((err) => fallar(String(err && err.stack || err)));
}
