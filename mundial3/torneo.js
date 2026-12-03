// Tercer mundial de las IA (video 20), repetible: node torneo.js   (lee cerebros/equipos.json; escribe torneo.json y torneo.txt)
// Reglas fijadas el 2-dic-2026 ANTES de abrir el primer chat (notas.md):
//  Eliminación directa a ida y vuelta. Siembra por la tabla del segundo mundial (equipos.json → "siembra"): 1 Gemini,
//  2 Claude, 3 Qwen, 4 Copilot, 5 Grok, 6 ChatGPT, 7 y 8 las IA nuevas por orden de entrada.
//  Cuartos (en este orden): 1–8, 4–5, 3–6, 2–7. Con 7 equipos el 1 pasa directo; con 6, el 1 y el 2.
//  Semifinales: ganador de 1–8 contra ganador de 4–5; ganador de 3–6 contra ganador de 2–7. Final. Sin tercer puesto.
//  Cada cruce: IDA (local el peor sembrado) y VUELTA (local el mejor sembrado; el marcador EMPIEZA con los goles de la
//  ida: es el global). Semillas: cruce k (0 a 6, en el orden de arriba) → ida 1901 + 2k, vuelta 1902 + 2k.
//  Global empatado al final de la vuelta: 3 minutos de tiempo extra con gol de oro; si nadie anota, 3 minutos más sin
//  arqueros, también con gol de oro; si sigue, sorteo con la semilla de la vuelta (se dice en el video).
//  Una IA sin código tras sus dos mensajes no se presenta: su rival pasa.
//  El reloj va fijo (nadie pierde turnos por lo cargado que esté el equipo): «lentos» debe salir 0.
const fs = require("fs"), path = require("path");
const M = require("./motor.js");
const aqui = (...p) => path.join(__dirname, ...p);
const todos = JSON.parse(fs.readFileSync(aqui("cerebros", "equipos.json"), "utf8"));
const sembrados = Object.keys(todos).filter((id) => todos[id].siembra).sort((a, b) => todos[a].siembra - todos[b].siembra);
const juega = (id) => !!(id && todos[id] && todos[id].archivo);
const eq = (id) => ({ nombre: todos[id].nombre, color: todos[id].color, codigo: fs.readFileSync(aqui("cerebros", todos[id].archivo), "utf8") });
const nom = (id) => `${todos[id].nombre} (${todos[id].ia})`;
const lineas = [];
const di = (s) => { console.log(s); lineas.push(s); };

function partido(local, visita, semilla, opciones) {
  const r = new M.Partido(eq(local), eq(visita), Object.assign({ semilla, reloj: () => 0 }, opciones)).jugarCompleto();
  const [a, b] = r.equipos;
  const ini = r.inicial[0] + r.inicial[1] ? ` (empezó ${r.inicial[0]}-${r.inicial[1]}: es el global)` : "";
  di(`  semilla ${semilla}: ${a.nombre} ${a.goles} - ${b.goles} ${b.nombre}${ini} | tiros ${a.tiros}/${b.tiros} · pases ${a.pases}/${b.pases} · posesión ${a.posesion}/${b.posesion} % · fallos ${a.fallos}/${b.fallos} · lentos ${a.lentos}/${b.lentos}${a.error ? " · error local: " + a.error : ""}${b.error ? " · error visitante: " + b.error : ""}${r.mitad === 3 ? " · con tiempo extra" : r.mitad === 4 ? " · con tiempo extra y sin arqueros" : ""}`);
  return { local, visita, semilla, resumen: r };
}

// mejor y peor: por siembra. Devuelve el cruce con sus dos partidos y quién pasa.
function cruce(k, nombre, x, y) {
  di("\n" + nombre);
  if (!x || !y) { const pasa = x || y; di(`  ${nom(pasa)} pasa directo (cuadro de ${sembrados.length})`); return { k, nombre, directo: true, pasa }; }
  const [mejor, peor] = todos[x].siembra < todos[y].siembra ? [x, y] : [y, x];
  if (!juega(mejor) || !juega(peor)) {
    const pasa = juega(mejor) ? mejor : juega(peor) ? peor : null;
    di(`  ${[mejor, peor].filter((id) => !juega(id)).map((id) => todos[id].ia).join(" y ")} no presentó equipo${pasa ? ": pasa " + nom(pasa) : ""}`);
    return { k, nombre, mejor, peor, sinEquipo: [mejor, peor].filter((id) => !juega(id)), pasa };
  }
  const ida = partido(peor, mejor, 1901 + 2 * k);
  const gi = ida.resumen.equipos.map((e) => e.goles);                       // [peor, mejor]
  const vuelta = partido(mejor, peor, 1902 + 2 * k, { inicial: [gi[1], gi[0]], prorroga: 180, sinArqueros: 180 });
  const [gm, gp] = vuelta.resumen.equipos.map((e) => e.goles);              // global: [mejor, peor]
  let pasa, como = "";
  if (gm !== gp) { pasa = gm > gp ? mejor : peor; como = vuelta.resumen.mitad === 3 ? " · gol de oro en el tiempo extra" : vuelta.resumen.mitad === 4 ? " · gol de oro sin arqueros" : ""; }
  else { pasa = M.azar(1902 + 2 * k)() < 0.5 ? mejor : peor; como = " · empate tras el tiempo extra y el tiempo sin arqueros: SORTEO"; }
  di(`  Global: ${todos[mejor].ia} ${gm} - ${gp} ${todos[peor].ia} → pasa ${nom(pasa)}${como}`);
  return { k, nombre, mejor, peor, ida, vuelta, global: [gm, gp], pasa, sorteo: gm === gp, eliminado: pasa === mejor ? peor : mejor };
}

const S = (n) => sembrados[n - 1] || null;
di(`TERCER MUNDIAL DE LAS IA · ${sembrados.length} equipos · eliminación directa a ida y vuelta`);
di("Siembra: " + sembrados.map((id, i) => `${i + 1} ${todos[id].ia}${juega(id) ? "" : " (sin equipo)"}`).join(" · "));
const cuartos = [cruce(0, "CUARTOS 1 · 1.º contra 8.º", S(1), S(8)), cruce(1, "CUARTOS 2 · 4.º contra 5.º", S(4), S(5)),
                 cruce(2, "CUARTOS 3 · 3.º contra 6.º", S(3), S(6)), cruce(3, "CUARTOS 4 · 2.º contra 7.º", S(2), S(7))];
const semis = [cruce(4, "SEMIFINAL 1", cuartos[0].pasa, cuartos[1].pasa), cruce(5, "SEMIFINAL 2", cuartos[2].pasa, cuartos[3].pasa)];
const final = cruce(6, "FINAL", semis[0].pasa, semis[1].pasa);
const campeon = final.pasa;
if (campeon) di(`\nCAMPEÓN: ${nom(campeon)}`);
const lentos = [...cuartos, ...semis, final].flatMap((c) => [c.ida, c.vuelta]).filter(Boolean).reduce((s, p) => s + p.resumen.equipos[0].lentos + p.resumen.equipos[1].lentos, 0);
di(`Turnos perdidos por lentitud en todo el torneo: ${lentos}`);
if (!process.argv.includes("--ensayo")) {
  fs.writeFileSync(aqui("torneo.json"), JSON.stringify({ sembrados, cuartos, semis, final, campeon }, null, 1));
  fs.writeFileSync(aqui("torneo.txt"), lineas.join("\n") + "\n");
}
