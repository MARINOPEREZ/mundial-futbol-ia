// Pruebas del motor de penales (video 23). `node pruebas.js` → cada línea OK o FALLA; sale con 1 si algo falla.
"use strict";
const fs = require("fs"), path = require("path"), { spawnSync } = require("child_process");
const P = require("./penales.js"), T = require("./torneo.js"), A = require("./aislar.js");
A.blindar();
let fallas = 0, total = 0;
function ok(cond, texto) { total++; if (!cond) fallas++; console.log((cond ? "  OK    " : "  FALLA ") + texto); }
const exacto = () => 0.5;                         // con este «azar», el balón llega justo al punto apuntado
const C = P.C;

console.log("Física de un penal");
{
  const nadie = { modo: "saltar", x: -3.66, y: 2.44 };
  const r = (x, y, f, arq) => P.resolver({ x, y, fuerza: f }, arq || nadie, exacto);
  ok(r(2, 0.5, 0.5).resultado === "gol", "tiro a (2; 0,5) sin arquero cerca: gol");
  ok(r(3.55, 1, 0).resultado === "gol" && r(3.56, 1, 0).resultado === "palo", "el balón entero hasta |x| = 3,55; desde ahí, palo");
  ok(r(3.89, 1, 0).resultado === "palo" && r(3.9, 1, 0).resultado === "afuera", "palo hasta |x| = 3,89; más allá, afuera");
  ok(r(0, 2.33, 0).resultado === "gol" && r(0, 2.34, 0).resultado === "travesaño", "travesaño desde y = 2,34");
  ok(r(0, 2.67, 0).resultado === "travesaño" && r(0, 2.68, 0).resultado === "por encima", "por encima desde y = 2,68");
  ok(r(1, -5, 0).llego.y === C.BALON, "apuntar bajo el piso: va rastrero (y = 0,11)");
  ok(r(2, 1, 0, { modo: "saltar", x: 2, y: 1 }).resultado === "atajada", "el arquero que salta al punto exacto ataja");
  // Radio al saltar: 1,8 − 0,15·d − 0,02·(v − 15). A (3; 1) es d = 3; con fuerza 1 (30 m/s): 1,8 − 0,45 − 0,3 = 1,05.
  ok(Math.abs(P.cobertura({ modo: "saltar", x: 3, y: 1 }, 30).r - 1.05) < 1e-9, "radio al saltar 3 m con un tiro de 30 m/s: 1,05 m");
  ok(P.cobertura({ modo: "saltar", x: 3.66, y: 2.44 }, 30).r === C.SALTO_MINIMO || P.cobertura({ modo: "saltar", x: 3.66, y: 2.44 }, 30).r > C.SALTO_MINIMO, "radio al saltar nunca baja de 0,5 m");
  // Esperando: 0,7 + 8·(11/v − 0,3). Con 15 m/s: 0,7 + 8·(0,7333 − 0,3) = 4,1667.
  ok(Math.abs(P.cobertura({ modo: "esperar" }, 15).r - (0.7 + 8 * (11 / 15 - 0.3))) < 1e-9, "radio esperando con un tiro de 15 m/s: 4,17 m");
  ok(P.cobertura({ modo: "quieto" }, 30).r === C.QUIETO, "arquero quieto (respuesta inválida): 0,7 m");
  ok(P.resolver(null, nadie, exacto).resultado === "nulo", "pateador sin respuesta válida: nulo");
  // Error de puntería: con fuerza 1, a lo sumo 1 m del punto apuntado; con fuerza 0, a lo sumo 0,15 m.
  const rnd = P.azar(7); let max1 = 0, max0 = 0;
  for (let k = 0; k < 20000; k++) {
    const a = P.resolver({ x: 0, y: 1.2, fuerza: 1 }, nadie, rnd).llego, b = P.resolver({ x: 0, y: 1.2, fuerza: 0 }, nadie, rnd).llego;
    max1 = Math.max(max1, Math.hypot(a.x, a.y - 1.2)); max0 = Math.max(max0, Math.hypot(b.x, b.y - 1.2));
  }
  ok(max1 <= 1.0005 && max1 > 0.95 && max0 <= 0.1505 && max0 > 0.14, `error de puntería: hasta ${max1.toFixed(3)} m con fuerza 1 y ${max0.toFixed(3)} m con fuerza 0`);
  ok(P.leerTiro({ x: 1, y: 1, fuerza: 7 }).valor.fuerza === 1 && !P.leerTiro({ x: "1", y: 1, fuerza: 1 }).ok && !P.leerTiro(null).ok, "fuerza recortada a 1; texto o nada = inválido");
  ok(P.leerArquero({ modo: "saltar", x: 9, y: -3 }).valor.x === C.MEDIO && P.leerArquero({ modo: "saltar", x: 9, y: -3 }).valor.y === 0 && !P.leerArquero({ modo: "volar" }).ok, "salto recortado al arco; modo desconocido = inválido");
}

console.log("Tanda");
{
  const jug = (patear, atajar, nombre) => ({ nombre: nombre || "x", patear, atajar });
  const siempreGol = jug(() => ({ x: 3, y: 0.5, fuerza: 0 }), () => ({ modo: "saltar", x: -3, y: 2.2 }));   // salta lejos de x = 3
  const siempreFalla = jug(() => ({ x: 9, y: 0.5, fuerza: 0 }), () => ({ modo: "saltar", x: -3, y: 2.2 }));
  const d1 = P.Duelo([siempreGol, siempreFalla], { semilla: 1 });
  ok(d1.goles[0] === 3 && d1.goles[1] === 0 && d1.penales.length === 6 && d1.ganador === 0, "3–0 tras 3 rondas: se acaba (al otro ya no le alcanza)");
  const d2 = P.Duelo([siempreFalla, siempreGol], { semilla: 1 });
  ok(d2.goles[0] === 0 && d2.goles[1] === 3 && d2.penales.length === 6 && d2.ganador === 1, "0–3 tras 3 rondas si patea segundo el que acierta");
  const d3 = P.Duelo([siempreGol, siempreGol], { semilla: 1 });
  ok(d3.rondas === C.RONDAS_MAX && d3.ganador === -1 && d3.goles[0] === C.RONDAS_MAX, "los dos aciertan siempre: empate tras la ronda 20");
  let cuenta = 0;
  const alternante = jug(() => ({ x: cuenta++ < 6 ? 3 : 9, y: 0.5, fuerza: 0 }), () => ({ modo: "saltar", x: -3, y: 2.2 }));
  const d4 = P.Duelo([alternante, siempreGol], { semilla: 1 });
  ok(d4.rondas === 7 && d4.ganador === 1 && d4.goles[0] === 6 && d4.goles[1] === 7, "muerte súbita: 6–7 en la ronda 7");
  const rompe = jug(() => { throw new Error("roto"); }, () => { throw new Error("roto"); });
  const d5 = P.Duelo([rompe, siempreGol], { semilla: 1 });
  ok(d5.penales[0].resultado === "nulo" && d5.penales[1].arquero.modo === "quieto" && d5.fallos[0] > 0 && /roto/.test(d5.errores[0]), "un código que lanza error: penal nulo y arquero quieto");
  const lento = jug(() => ({ x: 3, y: 0.5, fuerza: 0 }), () => ({ modo: "esperar" }));
  let t = 0; const relojFalso = () => (t += 600);          // cada llamada «tarda» 600 ms
  const d6 = P.Duelo([lento, siempreGol], { semilla: 1, reloj: relojFalso });
  ok(d6.lentos[0] === 0, "una respuesta de 600 ms todavía vale");
  let t2 = 0; const muyLento = () => (t2 += 1200);
  const d7 = P.Duelo([lento, siempreGol], { semilla: 1, reloj: muyLento });
  ok(d7.penales[0].resultado === "nulo" && d7.lentos[0] > 0, "una respuesta de más de 1 s: nulo");
  // Lo que ve cada uno: el arquero no ve el tiro que viene; el historial y el marcador, desde su lado.
  const vistas = [];
  const espia = jug((tanda) => { vistas.push(JSON.parse(JSON.stringify(tanda))); return { x: 3, y: 0.5, fuerza: 0 }; },
    (tanda) => { vistas.push(JSON.parse(JSON.stringify(tanda))); return { modo: "esperar" }; });
  P.Duelo([espia, siempreFalla], { semilla: 1, antes: [[], [{ ronda: 1, pateador: "propio", tiro: { x: 1, y: 1, fuerza: 0.5 }, arquero: { modo: "esperar" }, resultado: "gol" }]] });
  const v0 = vistas[0], v1 = vistas[1];
  ok(v0.rol === "patear" && v0.historial.length === 0 && v0.pateaPrimero === "propio" && v1.rol === "atajar" && v1.historial.length === 1 && v1.historial[0].pateador === "propio",
    "el pateador ve un historial vacío; el arquero, ya con su propio penal (visto como «propio»)");
  ok(v0.rivalAntes.length === 1 && v0.rivalAntes[0].rol === "patear" && v0.rivalAntes[0].tiro.x === 1, "rivalAntes: lo que hizo el rival antes, con rol «patear»");
  ok(v1.marcador.propio === 1 && v1.marcador.rival === 0, "el marcador, desde su lado");
  // contraTi y propioAntes: la historia guarda contra quién fue cada penal.
  const h = P.Duelo([siempreGol, siempreFalla], { semilla: 3, ids: [5, 6], numeros: [2, 4] }).historia;
  const vv = [];
  const mira = jug((tanda) => { vv.push(tanda); return { x: 3, y: 0.5, fuerza: 0 }; }, () => ({ modo: "esperar" }));
  P.Duelo([mira, siempreFalla], { semilla: 3, ids: [6, 5], antes: [h[1], h[0]] });
  ok(vv[0].rivalAntes.length === h[0].length && vv[0].rivalAntes.every((e) => e.contraTi === true && e.tanda === 2) &&
     vv[0].propioAntes.every((e) => e.contraEsteRival === true && e.tanda === 4), "rivalAntes y propioAntes con su número de tanda y contra quién fue");
  const vv2 = [];
  const mira2 = jug((tanda) => { vv2.push(tanda); return { x: 3, y: 0.5, fuerza: 0 }; }, () => ({ modo: "esperar" }));
  P.Duelo([mira2, siempreFalla], { semilla: 3, ids: [7, 8], antes: [[], h[0]] });
  ok(vv2[0].rivalAntes.every((e) => e.contraTi === false), "contraTi = false si el rival jugó contra otro");
}

console.log("Aislamiento");
{
  const no = (codigo) => { try { A.compilar(codigo, 1); return false; } catch (e) { return true; } };
  ok(no("const NOMBRE='a'; function patear(){ return eval('1'); } function atajar(){}"), "eval: no compila");
  ok(no("import x from 'y'; function patear(){} function atajar(){}"), "import: no compila");
  ok(no("async function patear(){} function atajar(){}"), "async: no compila");
  ok(no("function patear(){ return {x:0,y:1,fuerza:1}; }"), "sin atajar: no compila");
  const j = A.compilar("const NOMBRE='prueba'; function patear(){ return { x: typeof require, y: typeof process, fuerza: Date.now() }; } function atajar(){ return { modo: typeof fetch }; }", 1);
  const r = j.patear({});
  ok(j.nombre === "prueba" && r.x === "undefined" && r.y === "undefined" && r.fuerza === 0 && j.atajar({}).modo === "undefined", "require, process y fetch no existen; Date.now() = 0");
  const a1 = A.compilar("function patear(){ return Math.random(); } function atajar(){}", 99), a2 = A.compilar("function patear(){ return Math.random(); } function atajar(){}", 99);
  ok(a1.patear() === a2.patear(), "Math.random repetible con la misma semilla");
  ok(no("function patear(){ return (function(){}).constructor('return 1')(); } function atajar(){}") || (() => { try { A.compilar("function patear(){ return (function(){}).constructor('return 1')(); } function atajar(){}", 1).patear(); return false; } catch (e) { return true; } })(),
    "fabricar código con el constructor de una función: lanza error");
}

console.log("Torneo");
{
  const campo = T.leerParticipantes(path.join(__dirname, "_analisis", "campo_prueba.json"));
  const r1 = T.jugarTorneo(campo, { semilla: 20261222 }), r2 = T.jugarTorneo(T.leerParticipantes(path.join(__dirname, "_analisis", "campo_prueba.json")), { semilla: 20261222 });
  ok(T.huella(r1) === T.huella(r2), "dos pasadas en el mismo proceso: la misma huella (" + T.huella(r1) + ")");
  ok(r1.duelos.filter((d) => d.etapa.startsWith("liga")).length === 112, "liga de 112 tandas");
  const veces = {};
  for (const d of r1.duelos.filter((d) => d.etapa.startsWith("liga"))) { const k = [d.a, d.b].sort().join("-"); veces[k] = (veces[k] || 0) + 1; }
  ok(Object.keys(veces).length === 28 && Object.values(veces).every((v) => v === 4), "cada pareja se enfrenta 4 veces");
  const primero = {};
  for (const d of r1.duelos.filter((d) => d.etapa.startsWith("liga"))) primero[d.a] = (primero[d.a] || 0) + 1;
  ok(Object.values(primero).every((v) => v === 14), "cada jugador patea primero en 14 de sus 28 tandas");
  const pts = r1.tabla.reduce((s, t) => s + t.pts, 0);
  ok(pts === 112, "se reparten 112 puntos en la liga");
  // Mismo torneo en otro proceso de Node (otra máquina virtual): misma huella.
  const h = spawnSync(process.execPath, ["-e", `const T=require('./torneo.js');require('./aislar.js').blindar();const c=T.leerParticipantes(require('path').join('_analisis','campo_prueba.json'));process.stdout.write(T.huella(T.jugarTorneo(c,{semilla:20261222})))`], { cwd: __dirname, encoding: "utf8" });
  ok(h.stdout === T.huella(r1), "en otro proceso: la misma huella");
  // Los jugadores de prueba compilan y nunca fallan.
  ok(r1.tabla.every((t) => t.fallos === 0), "ningún jugador de prueba da respuestas inválidas");
}

console.log(`\n${total - fallas} de ${total} pruebas OK`);
process.exit(fallas ? 1 : 0);
