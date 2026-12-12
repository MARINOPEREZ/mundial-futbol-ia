// SIMULACRO 2 del video 21: N noches con personajes tontos, para probar el motor ANTES de hablar con ninguna IA.
// (El equilibrio fino —correr a ciegas, no jugar, el llanto— se mide con banco.js; un código nuevo se ensaya con ensayo.js.)
//   node noches.js [--noches 100] [--semilla 1] [--ensayo]
// La noche k (de 1 a N) usa la semilla «semilla + k − 1». Esa semilla decide TODO: dónde aparecen las llaves, dónde
// empiezan los espantos y, con motor.calendario, qué 7 personajes entran y por cuál entrada (rotan). Escribe
// simulacro2.json y simulacro2.txt; repetirlo da los mismos archivos byte a byte (no llevan fecha ni tiempos de
// máquina). Con --ensayo no escribe nada.
const fs = require("fs"), path = require("path");
const M = require("./motor.js");
const P = require("./personajes.js");
const aqui = (...p) => path.join(__dirname, ...p);
const arg = (nombre, defecto) => { const i = process.argv.indexOf("--" + nombre); return i >= 0 ? Number(process.argv[i + 1]) : defecto; };
const NOCHES = arg("noches", 100), BASE = arg("semilla", 1), ENSAYO = process.argv.includes("--ensayo");
const C = M.C;

const tontos = P.cargar();
P.empaquetar();
M.blindar();
const lineas = [];
const di = (s) => { lineas.push(s); };
const pct = (a, b) => (b ? Math.round(1000 * a / b) / 10 : 0);
const col = (s, n) => { s = String(s); return s.length >= n ? s : s + " ".repeat(n - s.length); };
const der = (s, n) => { s = String(s); return s.length >= n ? s : " ".repeat(n - s.length) + s; };

const tiempos = {};                                       // lo que tarda cada código (solo se muestra en pantalla: no va a los archivos)
function jugar(semilla) {
  const reparto = M.calendario(tontos.length, semilla);
  const noche = new M.Noche(reparto.map((r) => Object.assign({}, tontos[r.cual], { entrada: r.entrada })), { semilla, grabar: false, reloj: () => performance.now() });
  const res = noche.jugarCompleta();
  for (const e of noche.exploradores) { const m = tiempos[e.id] || (tiempos[e.id] = { ms: 0, turnos: 0, peor: 0 }); m.ms += e.ms; m.turnos += e.turnos; m.peor = Math.max(m.peor, e.msPeor); }
  const sucesos = noche.eventos.filter((e) => e.tipo === "atrapado" || e.tipo === "escapa");
  res.primerSuceso = sucesos.length ? sucesos[0].t : null;
  res.ultimoSuceso = sucesos.length ? sucesos[sucesos.length - 1].t : null;
  res.sucesos = sucesos.map((e) => ({ t: e.t, tipo: e.tipo, quien: e.quien, espanto: e.espanto || null }));
  return res;
}

const lista = [];
for (let k = 0; k < NOCHES; k++) lista.push(jugar(BASE + k));

// ---- Tabla por noche ---------------------------------------------------------------------------------------------
const LETRA = { escapo: "S", atrapado: "x", amanecer: "a" };
di(`SIMULACRO 2 · La noche de los espantos · motor ${M.VERSION} · ${NOCHES} noches (semillas ${BASE} a ${BASE + NOCHES - 1}) · ${tontos.length} personajes tontos, 7 por noche`);
di(`Casa: ${lista[0].casa} · ${C.LLAVES} llaves · ${C.DURACION} s por noche (madrugada: últimos ${C.MADRUGADA} s)`);
di("");
di("Cada explorador: S = salió por el portón · x = atrapado (L por La Llorona, J por Juan Machete) · a = libre al amanecer");
di("");
di(col("noche", 6) + col("exploradores por entrada (1 a 7) con su resultado y el segundo", 132) + der("sal", 4) + der("atr", 4) + der("ama", 4) + der(" L", 3) + der(" J", 3) + der("pers", 5) + der("oye", 4) + der("esc", 4) + der("1.º", 6) + der("últ.", 6));
for (const r of lista) {
  const quien = r.exploradores.map((e) => col(`${e.id}:${LETRA[e.resultado]}${e.por ? (e.por === "juan" ? "J" : "L") : ""}${e.resultado !== "amanecer" ? Math.round(e.t) : ""}`, 19)).join("");
  const n = (res) => r.exploradores.filter((e) => e.resultado === res).length;
  di(col(r.semilla, 6) + col(quien, 132) + der(n("escapo"), 4) + der(n("atrapado"), 4) + der(n("amanecer"), 4) + der(r.capturas.llorona, 3) + der(r.capturas.juan, 3) +
    der(r.eventos.persigue || 0, 5) + der(r.eventos.oye || 0, 4) + der(r.eventos.se_esconde || 0, 4) + der(r.primerSuceso === null ? "-" : Math.round(r.primerSuceso), 6) + der(r.ultimoSuceso === null ? "-" : Math.round(r.ultimoSuceso), 6));
}

// ---- Totales -----------------------------------------------------------------------------------------------------
const todos = lista.flatMap((r) => r.exploradores);
const total = todos.length;
const cuantos = (res) => todos.filter((e) => e.resultado === res).length;
const escapes = cuantos("escapo"), atrapados = cuantos("atrapado"), amanecer = cuantos("amanecer");
const porL = todos.filter((e) => e.por === "llorona").length, porJ = todos.filter((e) => e.por === "juan").length;
const con = (f) => lista.filter(f).length;
const nPers = con((r) => (r.eventos.persigue || 0) > 0), nOye = con((r) => (r.eventos.oye || 0) > 0), nEsc = con((r) => (r.eventos.se_esconde || 0) > 0),
  nCap = con((r) => r.capturas.llorona + r.capturas.juan > 0), nSal = con((r) => r.exploradores.some((e) => e.resultado === "escapo")),
  nAmbos = con((r) => r.capturas.llorona > 0 && r.capturas.juan > 0);
const decididas20 = con((r) => r.ultimoSuceso !== null && r.ultimoSuceso <= 20 && !r.exploradores.some((e) => e.resultado === "amanecer"));
const quietas = con((r) => r.ultimoSuceso === null);
const todosSucesos = lista.flatMap((r) => r.sucesos);
const tramo = (a, b) => todosSucesos.filter((s) => s.t > a && s.t <= b).length;
const T_MADRUGADA = C.DURACION - C.MADRUGADA, TERCIO = Math.round(2 * C.DURACION / 3);
const sinFinal = con((r) => !r.sucesos.some((s) => s.t > TERCIO));          // solo informa: no es una meta
const fallos = todos.reduce((s, e) => s + Math.max(0, e.fallos), 0), sinCompilar = todos.filter((e) => e.fallos < 0).length;
const sumaEv = (tipo) => lista.reduce((s, r) => s + (r.eventos[tipo] || 0), 0);

di("");
di("PERSONAJES (en las noches que jugó cada uno)");
di(col("personaje", 14) + der("noches", 7) + der("salió %", 9) + der("atrap. %", 9) + der("(L / J)", 10) + der("amanec. %", 10) + der("puntos", 8) + der("mejor de la noche %", 21) + der("t. salida", 10) + der("escondido s", 12) + der("corriendo s", 12) + der("casillas", 9));
const porTonto = tontos.map((t) => {
  const mios = [];
  let mejor = 0;
  for (const r of lista) {
    const yo = r.exploradores.find((e) => e.id === t.id);
    if (!yo) continue;
    mios.push(yo);
    const tope = Math.max(...r.exploradores.map((e) => e.puntos));
    if (yo.puntos === tope && tope > 0) mejor++;
  }
  const n = mios.length, c = (res) => mios.filter((e) => e.resultado === res).length;
  const media = (f) => (n ? Math.round(10 * mios.reduce((s, e) => s + f(e), 0) / n) / 10 : 0);
  const sal = mios.filter((e) => e.resultado === "escapo");
  const fila = { id: t.id, noches: n, escapo: c("escapo"), atrapado: c("atrapado"), amanecer: c("amanecer"),
    porLlorona: mios.filter((e) => e.por === "llorona").length, porJuan: mios.filter((e) => e.por === "juan").length,
    puntosMedios: media((e) => e.puntos), mejorDeLaNoche: mejor, salidaMedia: sal.length ? Math.round(sal.reduce((s, e) => s + e.t, 0) / sal.length) : null,
    escondidoMedio: media((e) => e.escondido), corriendoMedio: media((e) => e.corriendo), distanciaMedia: media((e) => e.distancia),
    entradas: [0, 1, 2, 3, 4, 5, 6].map((k) => mios.filter((e) => e.entrada === k).length), fallos: mios.reduce((s, e) => s + Math.max(0, e.fallos), 0) };
  di(col(t.id, 14) + der(n, 7) + der(pct(fila.escapo, n), 9) + der(pct(fila.atrapado, n), 9) + der(`${fila.porLlorona} / ${fila.porJuan}`, 10) + der(pct(fila.amanecer, n), 10) + der(fila.puntosMedios, 8) +
    der(pct(mejor, n), 21) + der(fila.salidaMedia === null ? "-" : fila.salidaMedia, 10) + der(fila.escondidoMedio, 12) + der(fila.corriendoMedio, 12) + der(fila.distanciaMedia, 9));
  return fila;
});
di("");
di("Veces que cada personaje entró por cada entrada (1 a 7): " + porTonto.map((f) => `${f.id} ${f.entradas.join("-")}`).join(" · "));
const porEntrada = [0, 1, 2, 3, 4, 5, 6].map((k) => { const m = todos.filter((e) => e.entrada === k); return { entrada: k + 1, noches: m.length, escapo: m.filter((e) => e.resultado === "escapo").length, atrapado: m.filter((e) => e.resultado === "atrapado").length, puntos: Math.round(10 * m.reduce((s, e) => s + e.puntos, 0) / (m.length || 1)) / 10 }; });
di("Por entrada (¿alguna da ventaja?): " + porEntrada.map((p) => `${p.entrada}: salió ${pct(p.escapo, p.noches)} %, atrapado ${pct(p.atrapado, p.noches)} %, ${p.puntos} pts`).join(" · "));

// ---- Metas -------------------------------------------------------------------------------------------------------
const metas = [];
const meta = (nombre, cumple, cifra) => { metas.push({ nombre, cumple, cifra }); di(`  [${cumple ? "CUMPLE" : "NO CUMPLE"}] ${nombre}: ${cifra}`); };
di("");
di("METAS DEL SIMULACRO");
meta("Escapa entre el 15 % y el 45 % de los exploradores", pct(escapes, total) >= 15 && pct(escapes, total) <= 45,
  `${escapes} de ${total} = ${pct(escapes, total)} % (atrapados ${pct(atrapados, total)} %, libres al amanecer ${pct(amanecer, total)} %)`);
meta("Los dos espantos atrapan (ninguno menos del 25 % de las capturas)", atrapados > 0 && Math.min(porL, porJ) / atrapados >= 0.25,
  `La Llorona ${porL} (${pct(porL, atrapados)} %) · Juan Machete ${porJ} (${pct(porJ, atrapados)} %) · noches en que atrapan los dos: ${pct(nAmbos, NOCHES)} %`);
meta("Hay persecuciones, escondidas y capturas en la gran mayoría de las noches (80 % o más cada una)", Math.min(nPers, nEsc, nCap) / NOCHES >= 0.8,
  `persecución ${pct(nPers, NOCHES)} % · La Llorona oye a alguien ${pct(nOye, NOCHES)} % · alguien se esconde ${pct(nEsc, NOCHES)} % · captura ${pct(nCap, NOCHES)} % · alguien sale ${pct(nSal, NOCHES)} %`);
const siempreGana = porTonto.filter((f) => f.noches && (f.escapo === f.noches || f.mejorDeLaNoche === f.noches)).map((f) => f.id);
const siemprePierde = porTonto.filter((f) => f.noches && (f.atrapado === f.noches || f.escapo + f.amanecer === 0)).map((f) => f.id);
meta("Ninguna estrategia tonta gana siempre ni pierde siempre", !siempreGana.length && !siemprePierde.length,
  `gana siempre: ${siempreGana.join(", ") || "ninguna"} · pierde siempre: ${siemprePierde.join(", ") || "ninguna"} · la que más sale: ${[...porTonto].sort((a, b) => b.escapo / b.noches - a.escapo / a.noches).slice(0, 1).map((f) => `${f.id} ${pct(f.escapo, f.noches)} %`)} · la más atrapada: ${[...porTonto].sort((a, b) => b.atrapado / b.noches - a.atrapado / a.noches).slice(0, 1).map((f) => `${f.id} ${pct(f.atrapado, f.noches)} %`)}`);
meta("Las noches no se deciden todas en los primeros 20 s ni se quedan sin nada que pase", decididas20 / NOCHES <= 0.1 && quietas / NOCHES <= 0.1,
  `decididas antes del segundo 20: ${decididas20} noches · sin ninguna captura ni salida: ${quietas} noches · capturas y salidas por tramo: 0–20 s ${tramo(0, 20)}, 20–60 s ${tramo(20, 60)}, 60–${T_MADRUGADA} s ${tramo(60, T_MADRUGADA)}, madrugada (${T_MADRUGADA}–${C.DURACION} s) ${tramo(T_MADRUGADA, C.DURACION + 1)} · noches sin captura ni salida en el último tercio (desde el segundo ${TERCIO}): ${sinFinal}`);
di("");
di(`Sucesos en total: persigue ${sumaEv("persigue")} · ve ${sumaEv("ve")} · oye ${sumaEv("oye")} · pierde_rastro ${sumaEv("pierde_rastro")} · revisa ${sumaEv("revisa")} · se_esconde ${sumaEv("se_esconde")} · toma_llave ${sumaEv("toma_llave")} · llave_cae ${sumaEv("llave_cae")} · atrapado ${sumaEv("atrapado")} · escapa ${sumaEv("escapa")}`);
di(`Turnos fallidos de los cerebros: ${fallos} · códigos que no compilaron: ${sinCompilar}`);
di(`Todas las metas: ${metas.every((m) => m.cumple) ? "CUMPLIDAS" : "FALTA ALGUNA"}`);

const salida = {
  version: M.VERSION, noches: NOCHES, semillaBase: BASE, personajes: tontos.map((t) => t.id), constantes: C,
  totales: { exploradores: total, escapes, atrapados, amanecer, porLlorona: porL, porJuan: porJ,
    nochesCon: { persecucion: nPers, oye: nOye, escondida: nEsc, captura: nCap, salida: nSal, losDosEspantos: nAmbos }, decididasAntesDe20: decididas20, sinSucesos: quietas, sinSucesosEnElUltimoTercio: sinFinal, fallos, sinCompilar },
  metas, porPersonaje: porTonto, porEntrada, lista,
};
console.log(lineas.slice(lineas.indexOf("PERSONAJES (en las noches que jugó cada uno)") - 1).join("\n"));
console.log("\nTiempo de cada código por turno (solo informativo, depende de la máquina): " +
  Object.keys(tiempos).map((id) => `${id} ${(1000 * tiempos[id].ms / tiempos[id].turnos).toFixed(0)} µs (peor ${tiempos[id].peor.toFixed(1)} ms)`).join(" · "));
if (!ENSAYO) {
  fs.writeFileSync(aqui("simulacro2.json"), JSON.stringify(salida, null, 1) + "\n");
  fs.writeFileSync(aqui("simulacro2.txt"), lineas.join("\n") + "\n");
  console.log("\nEscritos simulacro2.json y simulacro2.txt");
}
