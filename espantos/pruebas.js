// Comprobaciones automáticas del motor de «La noche de los espantos».   node pruebas.js
// Sale con código 1 si alguna falla. No escribe ningún archivo.
const fs = require("fs"), path = require("path"), vm = require("vm");
const M = require("./motor.js");
const CASAS = require("./casa.js");
const P = require("./personajes.js");
const D = require("./director.js");
const C = M.C, casa = CASAS.casona;
const aqui = (...p) => path.join(__dirname, ...p);
const tontos = P.cargar();

// Para comparar: la noche 7 jugada ANTES de blindar (debe salir idéntica después).
const antesDeBlindar = (() => { const n = new M.Noche(M.calendario(tontos.length, 7).map((r) => Object.assign({}, tontos[r.cual], { entrada: r.entrada })), { semilla: 7 }); n.jugarCompleta(); const r = n.repeticion(); delete r.resumen.blindado; return JSON.stringify(r); })();
M.blindar();

let bien = 0, mal = 0;
function prueba(nombre, f) {
  try {
    const detalle = f();
    bien++; console.log(`  bien  ${nombre}${detalle ? " — " + detalle : ""}`);
  } catch (err) { mal++; console.log(`  FALLA ${nombre}\n        ${(err && err.message) || err}`); }
}
function exige(cond, texto) { if (!cond) throw new Error(texto); }
const igual = (a, b, texto) => exige(a === b, `${texto}: esperaba ${JSON.stringify(b)} y salió ${JSON.stringify(a)}`);

const reparto = (semilla) => M.calendario(tontos.length, semilla).map((r) => Object.assign({}, tontos[r.cual], { entrada: r.entrada }));
const nocheTonta = (semilla, opciones) => new M.Noche(reparto(semilla), Object.assign({ semilla }, opciones));
const QUIETO = "function decidir() { return {}; }";
// Un explorador de prueba con el código dado, acompañado de tontos de verdad.
function conInvitado(codigo, semilla, extra) {
  const lista = [{ id: "invitado", codigo, entrada: 0 }].concat((extra || []).map((c, i) => ({ id: "extra" + i, codigo: c, entrada: i + 1 })));
  const base = lista.length;
  ["codicioso", "corredor", "prudente"].forEach((id, i) => lista.push(Object.assign({}, tontos.find((t) => t.id === id), { entrada: base + i })));
  return new M.Noche(lista, { semilla });
}

console.log("LA CASA");
prueba("el plano es un rectángulo y todo el piso está comunicado", () => {
  igual(casa.rejilla.length, casa.alto, "filas");
  for (const f of casa.rejilla) igual(f.length, casa.ancho, "largo de fila");
  const n = new M.Noche([{ id: "a", codigo: QUIETO }], { semilla: 1, grabar: false });
  const d = n.interno.campo(Math.floor(casa.porton.x), Math.floor(casa.porton.y));
  let piso = 0, sueltas = 0;
  for (let y = 0; y < casa.alto; y++) for (let x = 0; x < casa.ancho; x++) if (casa.rejilla[y][x] !== "#") { piso++; if (d[x + y * casa.ancho] < 0) sueltas++; }
  igual(sueltas, 0, "casillas sin camino al portón");
  return `${casa.ancho} x ${casa.alto}, ${piso} casillas de piso, ${casa.salas.length} salas, ${casa.escondites.length} escondites, ${casa.sitiosLlave.length} sitios de llave`;
});
prueba("ningún sitio de llave queda a menos de 18 casillas de camino del portón", () => {
  const n = new M.Noche([{ id: "a", codigo: QUIETO }], { semilla: 1, grabar: false });
  const d = casa.sitiosLlave.map((s) => n.interno.pasosEntre(s.x, s.y, casa.porton.x, casa.porton.y));
  exige(Math.min(...d) >= 18, "el más cercano está a " + Math.min(...d));
  return `de ${Math.min(...d)} a ${Math.max(...d)} casillas`;
});
prueba("las 7 entradas son el mismo punto (ninguna da ventaja)", () => {
  exige(casa.entradas.length === 7 && casa.entradas.every((e) => e.x === casa.entradas[0].x && e.y === casa.entradas[0].y), "hay entradas distintas");
});

console.log("REPETIBLE");
let huella = "";
prueba("la misma semilla y los mismos códigos dan la misma noche, byte a byte (dos corridas)", () => {
  const a = nocheTonta(7), b = nocheTonta(7);
  a.jugarCompleta(); b.jugarCompleta();
  const ta = JSON.stringify(a.repeticion()), tb = JSON.stringify(b.repeticion());
  exige(ta === tb, "las dos repeticiones difieren");
  huella = ta;
  return `${a.cuadros.length} cuadros, ${a.eventos.length} sucesos, ${ta.length} bytes`;
});
prueba("el blindaje no cambia el juego: la noche 7 sin blindar es idéntica", () => {
  const r = JSON.parse(huella); exige(r.resumen.blindado === true, "esta corrida no está blindada"); delete r.resumen.blindado;
  exige(JSON.stringify(r) === antesDeBlindar, "difiere");
});
prueba("otra semilla da otra noche", () => {
  const b = nocheTonta(8); b.jugarCompleta();
  exige(JSON.stringify(b.repeticion()) !== huella, "la semilla 8 dio lo mismo que la 7");
});
prueba("el orden en que se escribe la lista de participantes no cambia nada", () => {
  const a = reparto(11), b = reparto(11).reverse();
  const na = new M.Noche(a, { semilla: 11 }), nb = new M.Noche(b, { semilla: 11 });
  na.jugarCompleta(); nb.jugarCompleta();
  exige(JSON.stringify(na.repeticion()) === JSON.stringify(nb.repeticion()), "cambió al invertir la lista");
});
prueba("como en el navegador (sin require ni module, todo colgado de window) sale la misma noche que en Node", () => {
  const ventana = {};
  const ctx = vm.createContext({ window: ventana, self: ventana, console });
  for (const f of ["mates.js", "casa.js", "motor.js", path.join("tontos", "paquete.js")]) {
    if (f.endsWith("paquete.js")) P.empaquetar();
    vm.runInContext(fs.readFileSync(aqui(f), "utf8"), ctx, { filename: f });
  }
  // mates.js se cuelga de self; el motor lo busca en window: en un navegador son lo mismo.
  const texto = vm.runInContext(`(function () {
    var M = window.Espantos, T = window.TONTOS, s = 7;
    var n = new M.Noche(M.calendario(T.length, s).map(function (r) { return Object.assign({}, T[r.cual], { entrada: r.entrada }); }), { semilla: s });
    n.jugarCompleta();
    return JSON.stringify(n.repeticion());
  })()`, ctx);
  const r = JSON.parse(texto), h = JSON.parse(huella); delete r.resumen.blindado; delete h.resumen.blindado;
  exige(JSON.stringify(r) === JSON.stringify(h), "la noche 7 no coincide con la de Node");
  return "noche 7 idéntica";
});
prueba("el motor no usa Math.sin/cos/atan2/exp/hypot/pow/random ni Date nativos", () => {
  const s = fs.readFileSync(aqui("motor.js"), "utf8").replace(/\/\/.*$/gm, "");
  const m = s.match(/Math\.(sin|cos|tan|atan2?|asin|acos|exp|log\w*|hypot|pow|random|cbrt|sinh|cosh|tanh)\b|Date\.now|new Date\(|performance\.now/g) || [];
  exige(m.length === 0, "usa " + [...new Set(m)].join(", "));
});
prueba("el logaritmo y la potencia propios coinciden con los de Node", () => {
  const rnd = M.azar(5); let peor = 0;
  for (let i = 0; i < 200000; i++) { const x = rnd() * Math.pow(10, Math.floor(rnd() * 12) - 6); const a = M.ln(x), b = Math.log(x); peor = Math.max(peor, Math.abs(a - b) / Math.max(1e-300, Math.abs(b))); }
  exige(peor < 1e-14, "error relativo del logaritmo " + peor);
  exige(M.potencia(2, 10) === 1024 && M.potencia(9, 0.5) === 3 && M.potencia(2, -2) === 0.25 && Math.abs(M.potencia(2, 1.5) - Math.pow(2, 1.5)) < 1e-14, "potencia");
  return "peor error relativo del logaritmo " + peor.toExponential(1);
});

console.log("CÓDIGOS AISLADOS Y ÓRDENES VALIDADAS");
function quietoYConFallos(codigo, nombre) {
  const n = conInvitado(codigo, 5);
  const e = n.exploradores[0], x0 = e.x, y0 = e.y;
  for (let i = 0; i < 600 && e.estado === 0; i++) n.paso();                 // 10 s: los espantos todavía no despiertan
  exige(e.x === x0 && e.y === y0, `${nombre}: se movió`);
  exige(e.fallos === e.turnos && e.turnos >= 99, `${nombre}: fallos ${e.fallos} de ${e.turnos} turnos`);
  n.jugarCompleta();                                                        // y la noche sigue para los demás
  exige(n.terminada && n.exploradores.slice(1).some((q) => q.distancia > 5), `${nombre}: la noche no siguió`);
  return e.turnos;
}
prueba("órdenes inválidas → se queda quieto y se cuenta el fallo", () => {
  const malas = ["null", "undefined", "42", '"correr"', "[1, 2]", "true", '{ ir: "norte" }', "{ ir: { x: 1 } }", '{ ir: { x: "3", y: 4 } }', "{ ir: { x: Infinity, y: 2 } }",
    '{ ir: { x: 3, y: 4 }, modo: "volar" }', "{ ir: { x: 3, y: 4 }, modo: 3 }", "{ accion: 7 }", '{ accion: "explotar" }', "{ ir: [3, 4] }".replace("[3, 4]", "7")];
  for (const m of malas) quietoYConFallos(`function decidir(estado) { return ${m}; }`, m);
  return malas.length + " formas distintas";
});
prueba("un cerebro que devuelve NaN → quieto y fallo", () => { quietoYConFallos("function decidir(estado) { return { ir: { x: 0 / 0, y: Math.sqrt(-1) }, modo: 'correr' }; }", "NaN"); });
prueba("un cerebro que lanza una excepción → quieto, fallo y la noche sigue", () => { quietoYConFallos("function decidir(estado) { return estado.noExiste.x; }", "excepción"); });
prueba("un objeto tramposo (propiedades que estallan al leerlas) → quieto y fallo", () => {
  quietoYConFallos("function decidir(estado) { return { get ir() { throw new Error('bum'); } }; }", "getter");
});
prueba("un código sin decidir(estado) no compila: el explorador no se mueve y queda anotado", () => {
  const n = conInvitado("var x = 1;", 5); n.jugarCompleta();
  const e = n.resumen().exploradores[0];
  exige(e.fallos === -1 && /decidir/.test(e.error) && e.distancia === 0, JSON.stringify(e));
});
prueba("se aceptan las formas usuales de entregar la función (function, const, module.exports)", () => {
  for (const c of ["const decidir = (estado) => ({ ir: { x: estado.yo.x, y: estado.yo.y - 1 } });", "module.exports = function (estado) { return { ir: { x: estado.yo.x, y: estado.yo.y - 1 } }; };",
    "function decidir(estado) { console.log('hola'); return { ir: { x: estado.yo.x, y: estado.yo.y - 1 }, modo: 'sigilo', accion: null }; }\nmodule.exports = { decidir };"]) {
    const n = conInvitado(c, 5); for (let i = 0; i < 120; i++) n.paso();
    exige(n.exploradores[0].fallos === 0 && n.exploradores[0].distancia > 0.5, "no se movió con: " + c.slice(0, 40));
  }
});
prueba("dentro del código no existen window, document, globalThis, require, process, fetch…; Math.random sale de la semilla y el reloj está fijo", () => {
  const espia = `var nota = null;
function decidir(estado) {
  if (!nota) nota = [typeof window, typeof document, typeof globalThis, typeof self, typeof global, typeof require, typeof process, typeof fetch,
    typeof setTimeout, typeof XMLHttpRequest, typeof Function, Date.now(), new Date().getTime(), performance.now(), Math.random(), Math.random()].join("|");
  estado.memoria.nota = nota;
  return {};
}`;
  const lee = (semilla) => { const n = conInvitado(espia, semilla); n.paso(); return n.exploradores[0].memoria.nota; };
  const a = lee(5), b = lee(5), c = lee(6);
  exige(a.startsWith("undefined|undefined|undefined|undefined|undefined|undefined|undefined|undefined|undefined|undefined|undefined|0|0|0|"), a);
  exige(a === b, "Math.random cambió entre dos corridas iguales");
  exige(a !== c, "Math.random no depende de la semilla");
});
prueba("un cerebro que intenta cambiar el juego no cambia nada (ni para él ni para los demás)", () => {
  const tramposo = `function decidir(estado) {
  estado.yo.x = 16.5; estado.yo.y = 21.5; estado.yo.llave = true; estado.yo.aguante = 99;
  estado.casa.rejilla = estado.casa.rejilla.map(function (f) { return f.replace(/#/g, "."); });      // «borra» las paredes
  estado.casa.porton.x = estado.yo.x; estado.casa.sitiosLlave.length = 0; estado.casa.escondites.sort(function () { return -1; });
  estado.reglas.VEL_CORRER = 99; estado.reglas.CAPTURA = 0; estado.reglas.LLAVES = 7; estado.tiempo = 0; estado.quedan = 999;
  estado.marcador.llavesEnCasa = 0; estado.visibles.llaves.push({ x: 16.5, y: 19.5 }); estado.llanto.volumen = 1;
  for (var i = 0; i < estado.visibles.exploradores.length; i++) { estado.visibles.exploradores[i].x = -5; estado.visibles.exploradores[i].llave = false; }
  return { ir: { x: 16.5, y: 30 }, modo: "correr", accion: "escapar" };
}`;
  const espia = `function decidir(estado) {
  estado.memoria.vi = [estado.casa.rejilla[0], estado.casa.sitiosLlave.length, estado.reglas.VEL_CORRER, estado.reglas.CAPTURA, estado.casa.porton.x, estado.casa.escondites[0].id].join("|");
  return {};
}`;
  const antes = JSON.stringify(C), plano = JSON.stringify(casa.rejilla);
  const n = conInvitado(tramposo, 5, [espia]);
  for (let i = 0; i < 1800; i++) n.paso();                                  // 30 s
  const t = n.exploradores[0], e = n.exploradores[1];
  igual(JSON.stringify(C), antes, "las constantes");
  igual(JSON.stringify(casa.rejilla), plano, "el plano del motor");
  igual(e.memoria.vi, [casa.rejilla[0], casa.sitiosLlave.length, C.VEL_CORRER, C.CAPTURA, casa.porton.x, 0].join("|"), "lo que ve otro explorador");
  exige(t.estado !== 3 && t.llave < 0, "el tramposo salió o consiguió llave");
  exige(!n.interno.choca(t.x, t.y) && t.y <= casa.alto - 1 - C.RADIO + 1e-9, "el tramposo atravesó la pared");
  exige(t.distancia <= C.VEL_CORRER * 30 + 1e-6, "el tramposo corrió más de la cuenta: " + t.distancia);
  const visto = n.interno.vista(t);
  exige(visto.yo.llave === false && visto.reglas.VEL_CORRER === 99 && visto.casa.sitiosLlave.length === 0, "su copia privada sí puede quedar cambiada (es suya): " + JSON.stringify(visto.yo));
  return "su propia copia del plano queda como él la dejó; la del motor y la de los demás, intactas";
});
prueba("con el blindaje, ensuciar Object/Array para los demás o fabricar código por la puerta de atrás solo le da un error al tramposo", () => {
  const trampas = ["Object.prototype.trampa = 1;", "Array.prototype.push = function () { return 0; };", "Object.keys = function () { return []; };", "JSON.stringify = null;",
    "estado.casa.rejilla.constructor.prototype.indexOf = function () { return 0; };", "Object.getPrototypeOf(estado).trampa = 1;", "Math.floor = function () { return 0; };",
    "var g = (function () {}).constructor('return this')(); g.trampa = 1;", "var g = Math.sin.constructor('return this')(); g.trampa = 1;"];
  for (const t of trampas) {
    const n = conInvitado("function decidir(estado) { " + t + " return {}; }", 5);
    for (let i = 0; i < 30; i++) n.paso();
    exige(n.exploradores[0].fallos === n.exploradores[0].turnos, "no falló: " + t);
    exige(({}).trampa === undefined && globalThis.trampa === undefined && [1, 2].indexOf(2) === 1 && Object.keys({ a: 1 }).length === 1 && Math.floor(2.5) === 2 && typeof JSON.stringify === "function", "ensució con: " + t);
    const a = []; a.push(1); igual(a.length, 1, "push después de: " + t);
  }
  for (const c of ["function decidir(e) { return eval('({})'); }", "function decidir(e) { return import('fs'); }"]) {
    let error = ""; try { M.compilar(c, 1); } catch (err) { error = err.message; }
    exige(/no se acepta/.test(error), "compiló: " + c);
  }
  return trampas.length + " trampas, todas en falso";
});
prueba("revisar() avisa de las palabras que no deberían estar en un código", () => {
  exige(M.revisar("function decidir(e) { return (function(){}).constructor('return this')(); }").length >= 1, "constructor");
  exige(M.revisar("function decidir(e) { while (true) {} }").length === 1, "ciclo sin fin");
  for (const t of tontos) igual(M.revisar(t.codigo).length, 0, "avisos en " + t.id);
  return "los " + tontos.length + " tontos pasan limpios";
});

console.log("TRAMPAS Y DESCUIDOS QUE HALLARON LOS REVISORES (6-dic)");
// Una noche con el código dado en la entrada 0 y seis tontos (como en _revision/determinismo/base.js).
function conSeis(codigo, semilla, opciones) {
  const otros = ["codicioso", "prudente", "cobarde", "corredor", "sigiloso", "paciente"].map((id, k) => Object.assign({}, tontos.find((t) => t.id === id), { entrada: k + 1 }));
  return new M.Noche([{ id: "tramposo", codigo, entrada: 0 }].concat(otros), Object.assign({ semilla }, opciones));
}
prueba("GRAVE 1: `this` dentro de decidir no es el explorador del motor (no puede teletransportarse ni darse una llave) y sirve de memoria a un código honesto", () => {
  const tramposo = `function decidir(estado) {
    if (estado.memoria.claves === undefined) estado.memoria.claves = this ? Object.keys(this).join(",") : "sin this";
    if (this) { this.x = estado.casa.porton.x; this.y = estado.casa.porton.y; this.llave = 0; this.aguante = 1; this.fallos = -5; this.puntos = 99999; this.nombre = "CAMPEON"; }
    return { accion: "escapar" };
  }`;
  const n = conSeis(tramposo, 7); for (let i = 0; i < 600; i++) n.paso();
  const e = n.exploradores[0], r = n.resumen().exploradores[0];
  igual(e.memoria.claves, "", "lo que ve en this el primer turno");
  exige(r.resultado !== "escapo" && e.llave < 0 && e.x === casa.entradas[0].x && e.y === casa.entradas[0].y && e.nombre === "tramposo" && e.fallos === 0 && r.puntos === 0, "el tramposo cambió algo: " + JSON.stringify(r));
  exige(n.llaves.every((l) => l.estado === "suelo" || l.estado === "mano"), "desapareció una llave");
  const honesto = `function decidir(estado) {
    if (!this.plan) { this.plan = "buscando"; this.pasos = 0; }
    this.pasos++;
    return { ir: { x: estado.yo.x, y: estado.yo.y - 1 }, modo: "sigilo" };
  }`;
  const h = conSeis(honesto, 7); for (let i = 0; i < 600; i++) h.paso();
  exige(h.exploradores[0].fallos === 0 && h.exploradores[0].distancia > 2 && h.exploradores[0].propio.pasos === 100, "el honesto que guarda su memoria en this falló: " + JSON.stringify(h.resumen().exploradores[0]));
  // y el this de un explorador no es el de otro
  const b2 = new M.Noche([0, 1].map((k) => ({ id: "x" + k, entrada: k, codigo: "function decidir(e) { this.marca = (this.marca || 0) + 1; e.memoria.m = this.marca; return {}; }" })), { semilla: 3 });
  for (let i = 0; i < 60; i++) b2.paso();
  igual(b2.exploradores[0].memoria.m, 10, "marca del primero"); igual(b2.exploradores[1].memoria.m, 10, "marca del segundo");
  return "el tramposo sigue en la entrada, sin llave y con su nombre; el honesto jugó 100 turnos sin fallos";
});
prueba("GRAVE 2: un código que lanza algo que no se deja convertir en texto no tumba el motor (ni al jugar ni al compilar)", () => {
  const raros = ["function decidir(e) { throw Object.create(null); }", "function decidir(e) { throw { get message() { throw new Error('bum'); } }; }",
    "function decidir(e) { throw { message: { toString: function () { throw 1; } } }; }", "function decidir(e) { throw undefined; }", "function decidir(e) { throw Symbol('x'); }",
    "throw Object.create(null);", "throw { get message() { throw new Error('bum'); } };"];
  for (const c of raros) {
    const n = conSeis(c, 7, { grabar: false }); n.jugarCompleta();
    const e = n.exploradores[0];
    exige(n.terminada && (e.fallos === e.turnos || e.fallos === -1) && typeof e.error === "string" && e.error.length > 0, "con: " + c + " → " + JSON.stringify([e.fallos, e.turnos, e.error]));
    exige(n.exploradores.slice(1).some((q) => q.distancia > 5), "la noche no siguió para los demás");
  }
  return raros.length + " formas de lanzar algo ilegible: la noche termina y se cuentan los fallos";
});
prueba("GRAVE 3: los códigos no se pueden sabotear entre sí ni de una noche a otra (RegExp, Error, Date, funciones del lenguaje: todo congelado)", () => {
  const saboteador = `function decidir(estado) {
    RegExp.prototype.test = function () { return true; };
    return { ir: { x: 16.5, y: 16.5 } };
  }`;
  const bueno = "function decidir(estado) { var re = /a/; if (!re.test('casa')) throw new Error('saboteado'); return { ir: { x: 16.5, y: 16.5 }, modo: 'sigilo' }; }";
  const n = new M.Noche([{ id: "malo", codigo: saboteador, entrada: 0 }, { id: "bueno", codigo: bueno, entrada: 1 }], { semilla: 7, grabar: false });
  for (let i = 0; i < 600; i++) n.paso();
  exige(n.exploradores[0].fallos === n.exploradores[0].turnos, "el saboteador no falló");
  exige(n.exploradores[1].fallos === 0 && n.exploradores[1].distancia > 2, "el bueno falló: " + n.exploradores[1].error);
  const despues = nocheTonta(8, { grabar: false });                              // la noche siguiente, en el mismo proceso: todos compilan
  exige(despues.exploradores.every((e) => e.fallos === 0 && e.decidir), "en la noche siguiente alguien no compiló: " + despues.exploradores.map((e) => e.error).join("|"));
  exige(/b/.test("abc") && !/z/.test("abc"), "RegExp.prototype.test quedó cambiado");
  const cambios = ["RegExp.prototype.exec = null;", "Error.prototype.toString = function () { return 'x'; };", "Error.buzon = 1;", "Object.keys.buzon = [1];", "parseInt.buzon = 1;", "Math.max.buzon = 1;",
    "String.prototype.split.buzon = 1;", "JSON.parse.buzon = 1;", "(function () {}).__proto__.buzon = 1;", "Object.getPrototypeOf(Date).buzon = 1;", "isNaN.buzon = 1;", "Symbol.iterator.constructor.buzon = 1;",
    "Object.getPrototypeOf(function* () {}).buzon = 1;", "Object.getPrototypeOf([][Symbol.iterator]()).buzon = 1;", "estado.casa.rejilla[0].constructor.buzon = 1;", "Date.buzon = 1;", "performance.buzon = 1;"];
  for (const c of cambios) {
    const m = conInvitado("function decidir(estado) { " + c + " return {}; }", 5); for (let i = 0; i < 30; i++) m.paso();
    exige(m.exploradores[0].fallos === m.exploradores[0].turnos, "se pudo: " + c);
  }
  exige(Object.keys.buzon === undefined && parseInt.buzon === undefined && Error.buzon === undefined && Math.max.buzon === undefined, "quedó un recado en una función compartida");
  // Dos códigos que intentan pasarse un recado por lo único compartido que guarda algo: RegExp.$1 y compañía.
  const emisor = "function decidir(e) { /(recado)/.test('recado'); return {}; }", receptor = "function decidir(e) { e.memoria.r = String(RegExp.$1) + '|' + String(RegExp.lastMatch); return {}; }";
  const dos = new M.Noche([{ id: "a", codigo: emisor, entrada: 0 }, { id: "b", codigo: receptor, entrada: 1 }], { semilla: 7, grabar: false });
  for (let i = 0; i < 30; i++) dos.paso();
  igual(dos.exploradores[1].memoria.r, "|", "lo que lee el receptor en RegExp.$1");
  return `el saboteador falla solo; ${cambios.length} formas de dejar recados o cambiar piezas compartidas, todas en falso; ${M.congelados()} piezas congeladas`;
});
prueba("la semilla no se deduce del primer Math.random (el azar sale de SHA-256 de sal | noche | para qué) y el reloj y la zona horaria de la máquina no existen", () => {
  igual(M.sha256("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", "SHA-256 de «abc»");
  igual(M.sha256(""), "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855", "SHA-256 del texto vacío");
  igual(M.sha256("La Llorona llora al revés: ñ, ü, 🌙".repeat(5)), require("crypto").createHash("sha256").update("La Llorona llora al revés: ñ, ü, 🌙".repeat(5), "utf8").digest("hex"), "SHA-256 de un texto largo con tildes");
  const espia = "function decidir(e) { if (e.memoria.r === undefined) e.memoria.r = Math.random(); return {}; }";
  const r = (semilla, sal) => { const n = conSeis(espia, semilla, { sal, grabar: false }); n.paso(); return [n.exploradores[0].memoria.r, n.llaves.map((l) => l.x + "," + l.y).join(" "), n.llorona.x, n.juan.x].join("|"); };
  exige(r(7) === r(7) && r(7) === r(7, M.SAL_ENSAYO), "la misma noche no se repite");
  exige(r(7) !== r(7, "otra sal") && r(7).split("|")[0] !== r(7, "otra sal").split("|")[0], "la sal no cambia el azar");
  // La cuenta vieja (semilla × 7919 + 101 + entrada) ya no reproduce el primer Math.random de nadie.
  const primero = Number(r(7).split("|")[0]);
  for (let s = 0; s < 3000; s++) for (let e = 0; e < 7; e++) exige(M.azar(s * 7919 + 101 + e)() !== primero, "el azar del código sale de una cuenta sencilla sobre la semilla");
  const n = conSeis(espia, 7, { sal: "secreta", grabar: false }); n.jugarCompleta();
  const res = n.resumen();
  exige(res.sal === M.sha256("secreta") && JSON.stringify(res).indexOf("secreta") < 0, "el resumen debe llevar la huella de la sal, no la sal");
  const reloj = `function decidir(e) {
    var D = Object.getPrototypeOf(Date), m = e.memoria;
    m.r = [typeof D.now, Date.now(), new Date(2026, 0, 1).getHours(), new Date(2026, 5, 1).getTimezoneOffset(), new Date().getTime(), String(new Date(5e11)), Date.UTC(2026, 1, 1), Date.parse("2026-01-01"),
      new Date() instanceof Date, typeof performance.timeOrigin, performance.now()].join("|");
    return {};
  }`;
  const k = conInvitado(reloj, 5); k.paso();
  igual(k.exploradores[0].memoria.r, "undefined|0|0|0|0|1970-01-01T00:00:00.000Z|0|0|true|undefined|0", "lo que da el reloj dentro del juego");
  return "la sal cambia todo el azar y el resumen solo publica su huella; Date y performance valen cero se pidan como se pidan";
});
prueba("un código honesto con costumbres comunes juega (toString propio, prototype.constructor, mayúsculas, «ir» como [x, y], accion \"\"); lo que no se perdona queda claro", () => {
  const sube = "ir: { x: estado.yo.x, y: estado.yo.y - 1 }";
  const valen = {
    "objeto con toString propio": `function decidir(estado) { var p = { x: 1 }; p.toString = function () { return "p"; }; p.valueOf = function () { return 1; }; return { ${sube} }; }`,
    "función constructora con prototype.constructor": `function Nodo(x) { this.x = x; }\nNodo.prototype = { suma: function () { return this.x + 1; } };\nNodo.prototype.constructor = Nodo;\nfunction decidir(estado) { return { ir: { x: estado.yo.x, y: estado.yo.y - new Nodo(0).suma() } }; }`,
    "diccionario con claves constructor y hasOwnProperty": `function decidir(estado) { var m = {}; m["constructor"] = 1; m.hasOwnProperty = 2; m.name = "x"; return { ${sube} }; }`,
    "error propio con name y message": `function decidir(estado) { try { var e = new Error("x"); e.name = "Mio"; e.message = "otro"; throw e; } catch (err) { return { ${sube} }; } }`,
    "clase con métodos toString y constructor": `class P { constructor(x) { this.x = x; } toString() { return "P"; } }\nfunction decidir(estado) { return { ir: { x: estado.yo.x, y: estado.yo.y - new P(1).x } }; }`,
    "modo con mayúscula y espacios": `function decidir(estado) { return { ${sube}, modo: " Caminar " }; }`,
    "ir como arreglo [x, y]": `function decidir(estado) { return { ir: [estado.yo.x, estado.yo.y - 1] }; }`,
    "accion vacía": `function decidir(estado) { return { ${sube}, accion: "" }; }`,
    "accion «ninguna»": `function decidir(estado) { return { ${sube}, accion: "ninguna" }; }`,
    "variables llamadas como nombres tapados": `var self = 1, top = 2, name = "yo", status = 3, parent = null, global = 4, window = 5;\nfunction decidir(estado) { return { ${sube} }; }`,
    "module.exports con otro nombre": `function cerebro(estado) { return { ${sube} }; }\nmodule.exports = cerebro;`,
    "comentario y texto que nombran las palabras prohibidas (r3)": `// Síncrono: sin import, export, require, eval, async ni await.\nvar nota = "no uso eval";\nfunction decidir(estado) { return { ${sube} }; }`,
  };
  for (const k of Object.keys(valen)) {
    const n = conInvitado(valen[k], 5); for (let i = 0; i < 300; i++) n.paso();
    exige(n.exploradores[0].fallos === 0 && n.exploradores[0].distancia > 1.5, `${k}: fallos ${n.exploradores[0].fallos}, ${n.exploradores[0].error}`);
  }
  const noValen = {
    "variable sin declarar (modo estricto)": ["function decidir(estado) { for (i = 0; i < 3; i++) {} return {}; }", /is not defined/],
    "accion inventada": ["function decidir(estado) { return { accion: 'salir' }; }", /inválida/],
  };
  for (const k of Object.keys(noValen)) {
    const n = conInvitado(noValen[k][0], 5); for (let i = 0; i < 60; i++) n.paso();
    const e = n.exploradores[0];
    exige(e.fallos === e.turnos && noValen[k][1].test(e.errores[0]), `${k}: ${e.fallos} fallos, «${e.errores[0]}»`);
  }
  for (const c of ["export function decidir(estado) { return {}; }", "```js\nfunction decidir(estado) { return {}; }\n```",
    // 6-dic (verificación final): eval con escape de Unicode, eval tras una cadena que parece comentario, y async/await
    "function decidir(estado) { var g = (0, ev\\u0061l)('this'); return {}; }",
    "var a = '/*'; function decidir(estado) { var g = (0, eval)('this'); return {}; } var b = '*/';",
    "var u = 'http://x'; function decidir(estado) { var g = (0, eval)('this'); return {}; }",
    "async function decidir(estado) { return {}; }",
    "function decidir(estado) { var g = (async function () {}).constructor('return this'); g(); return {}; }"]) {
    const n = conInvitado(c, 5); exige(n.exploradores[0].fallos === -1 && n.exploradores[0].error, "compiló: " + c.slice(0, 30));
  }
  exige(M.revisar("export function decidir(e) {}").length && M.revisar("async function decidir(e) {}").length && M.revisar("function decidir(e) { return new Date(); }").length && M.revisar("function decidir(e) { return 'a'.localeCompare('b'); }").length, "revisar() no avisa de export, async, Date o localeCompare");
  return `${Object.keys(valen).length} costumbres honestas juegan sin fallos; ${Object.keys(noValen).length + 3} que no valen quedan anotadas con su error`;
});
prueba("los desempates ROTAN (no se sortean): en 42 noches cada entrada ocupa cada puesto 6 veces y va delante de cada rival 21 veces", () => {
  const puesto = Array.from({ length: 7 }, () => new Array(7).fill(0)), delante = Array.from({ length: 7 }, () => new Array(7).fill(0));
  for (let s = 1; s <= 42; s++) {
    const fila = M.filaDeDesempate(s);
    igual(fila.slice().sort().join(""), "0123456", "fila de la noche " + s);
    // con el calendario de 7: el participante j entra por la entrada cal[j]
    const cal = {}; for (const r of M.calendario(7, s)) cal[r.cual] = r.entrada;
    for (let j = 0; j < 7; j++) { puesto[j][fila[cal[j]]]++; for (let k = 0; k < 7; k++) if (k !== j && fila[cal[j]] < fila[cal[k]]) delante[j][k]++; }
  }
  exige(puesto.every((f) => f.every((v) => v === 6)), "puestos: " + JSON.stringify(puesto));
  exige(delante.every((f, j) => f.every((v, k) => j === k || v === 21)), "delante de cada rival: " + JSON.stringify(delante));
  // y de verdad se usa: dos participantes (el 1.º y el 4.º de la lista, con la entrada que les da el calendario) piden la
  // misma llave a la misma distancia exacta → se la lleva el que va primero en la fila de esa noche: 21 noches cada uno.
  const pide = "function decidir(estado) { return { accion: 'tomar' }; }", nada = "function decidir(estado) { return {}; }";
  let ganaA = 0;
  for (let s = 1; s <= 42; s++) {
    const cal = {}; for (const r of M.calendario(7, s)) cal[r.cual] = r.entrada;
    const n = new M.Noche([0, 1, 2, 3, 4, 5, 6].map((j) => ({ id: j === 0 ? "a" : j === 3 ? "b" : "x" + j, codigo: j === 0 || j === 3 ? pide : nada, entrada: cal[j] })), { semilla: s, grabar: false });
    const A = n.exploradores.find((e) => e.id === "a"), B = n.exploradores.find((e) => e.id === "b");
    n.llaves[0].x = A.x; n.llaves[0].y = A.y; n.llaves[0].estado = "suelo";
    n.paso();
    exige((A.llave >= 0) !== (B.llave >= 0), "noche " + s + ": la llave debe quedar en manos de uno solo");
    const fila = M.filaDeDesempate(s), debe = fila[cal[0]] < fila[cal[3]] ? "a" : "b", fue = A.llave >= 0 ? "a" : "b";
    igual(fue, debe, "quién toma la llave en la noche " + s); if (fue === "a") ganaA++;
  }
  igual(ganaA, 21, "veces que el primero de la lista le gana la llave al cuarto en 42 noches");
  return "cada participante: 6 veces cada puesto y 21 de 42 delante de cada rival";
});
prueba("ensayo.js corta un código que se cuelga (proceso aparte con tiempo límite) y deja pasar uno bueno", () => {
  const os = require("os"), { spawnSync } = require("child_process");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "espantos-"));
  const colgado = path.join(dir, "colgado.js"), bueno = path.join(dir, "bueno.js");
  fs.writeFileSync(colgado, "function decidir(estado) { if (estado.tiempo > 2) { let x = estado.yo.x; while (x !== 16.25) { x = (x + 1) % 33; } } return {}; }");
  fs.writeFileSync(bueno, "function decidir(estado) { return { ir: { x: 16.5, y: 16.5 }, modo: 'sigilo' }; }");
  const r = spawnSync(process.execPath, [aqui("ensayo.js"), colgado, bueno, "--noches", "1", "--limite", "8"], { encoding: "utf8", timeout: 60000 });
  fs.rmSync(dir, { recursive: true, force: true });
  exige(/colgado\.js\s+SE CUELGA/.test(r.stdout) && /bueno\.js\s+ENTRA /.test(r.stdout) && r.status === 1, "salida de ensayo.js: " + r.stdout + r.stderr);
  igual(M.revisar("function decidir(estado) { let x = estado.yo.x; while (x !== 16.25) { x = (x + 1) % 33; } return {}; }").length, 0, "la lectura previa no ve este ciclo (por eso hace falta el ensayo)");
  return "el colgado se corta a los 8 s y queda como SE CUELGA; el bueno ENTRA";
});

console.log("REGLAS DEL JUEGO");
const NOCHES = 30;
let resumenes = [];
prueba(`nadie atraviesa paredes, nadie sale sin llave, las llaves no se pierden ni se duplican (${NOCHES} noches, paso a paso)`, () => {
  // Además de los tontos, dos exploradores que empujan contra las paredes y uno que pide escapar todo el tiempo.
  const empujon = "function decidir(estado) { var a = Math.random() * 6.283; return { ir: { x: estado.yo.x + Math.cos(a) * 40, y: estado.yo.y + Math.sin(a) * 40 }, modo: Math.random() < 0.5 ? 'correr' : 'caminar', accion: ['tomar', 'esconderse', 'escapar', 'dejar_escondite'][Math.floor(Math.random() * 4)] }; }";
  const sinLlave = "function decidir(estado) { return { ir: { x: estado.casa.porton.x, y: estado.casa.porton.y + 5 }, modo: 'correr', accion: 'escapar' }; }";
  let pasos = 0, escapes = 0;
  for (let s = 1; s <= NOCHES; s++) {
    const lista = reparto(s);
    lista[4] = { id: "empujon1", codigo: empujon, entrada: lista[4].entrada }; lista[5] = { id: "empujon2", codigo: empujon, entrada: lista[5].entrada };
    lista[6] = { id: "sin_llave", codigo: sinLlave, entrada: lista[6].entrada };
    const n = new M.Noche(lista, { semilla: s, grabar: false });
    const conLlave = {};
    let vistos = 0;
    while (!n.terminada) {
      n.paso(); pasos++;
      for (const c of n.exploradores.concat([n.llorona, n.juan])) {
        if (c.estado === 2 || c.estado === 3) continue;
        if (n.interno.choca(c.x, c.y)) throw new Error(`semilla ${s}, t = ${n.t.toFixed(2)}: ${c.id || c.tipo} está dentro de una pared (${c.x}, ${c.y})`);
      }
      let cuenta = 0;
      for (const l of n.llaves) { cuenta++; if (l.estado === "mano") exige(n.exploradores[l.quien].llave === l.i, "llave en mano sin dueño"); }
      igual(cuenta, C.LLAVES, "llaves");
      igual(n.exploradores.filter((e) => e.llave >= 0).length, n.llaves.filter((l) => l.estado === "mano").length, "exploradores con llave");
      for (; vistos < n.eventos.length; vistos++) {
        const v = n.eventos[vistos];
        if (v.tipo === "toma_llave") conLlave[v.quien] = true;
        if (v.tipo === "llave_cae") conLlave[v.quien] = false;
        if (v.tipo === "escapa") { escapes++; exige(conLlave[v.quien] === true, `semilla ${s}: ${v.quien} salió sin llave`); }
      }
    }
    const r = n.resumen(); resumenes.push(r);
    exige(r.exploradores.find((e) => e.id === "sin_llave").resultado !== "escapo", "el que no tenía llave salió");
    exige(r.exploradores.filter((e) => e.resultado === "escapo").length <= C.LLAVES, "salieron más que llaves");
    for (const e of r.exploradores) exige(e.resultado !== "jugando" && (e.resultado === "amanecer") === (e.puntos === C.PUNTOS_AMANECER) && (e.resultado === "escapo") === (e.puntos >= C.PUNTOS_ESCAPE), "puntos raros: " + JSON.stringify(e));
  }
  return `${pasos} pasos revisados, ${escapes} salidas, todas con llave`;
});
prueba("velocidades: nadie avanza más de lo que permite su modo; correr gasta el aguante y agotado va despacio", () => {
  const n = conInvitado("function decidir(estado) { estado.memoria.a = estado.yo.aguante; estado.memoria.g = estado.yo.agotado; return { ir: { x: estado.yo.x, y: 16.5 }, modo: 'correr' }; }", 5);
  const e = n.exploradores[0];
  let ant = { x: e.x, y: e.y }, maximo = 0;
  for (let i = 0; i < 480; i++) { n.paso(); maximo = Math.max(maximo, Math.sqrt((e.x - ant.x) ** 2 + (e.y - ant.y) ** 2)); ant = { x: e.x, y: e.y }; }
  exige(maximo <= C.VEL_CORRER * C.DT + 1e-9, "paso de " + maximo);
  const corredor = "function decidir(estado) { var p = estado.tiempo % 40 < 20 ? { x: 1.5, y: 16.5 } : { x: 31.5, y: 16.5 }; if (Math.abs(estado.yo.y - 16.5) > 0.01) p = { x: 16.5, y: 16.5 }; return { ir: p, modo: 'correr' }; }";
  const m = new M.Noche([{ id: "c", codigo: corredor }], { semilla: 2, grabar: false });
  const c = m.exploradores[0]; let agotado = 0, corriendo = 0;
  for (let i = 0; i < 20 * 60 && c.estado === 0; i++) { m.paso(); if (c.agotado) agotado++; if (c.modo === 3) corriendo++; }
  exige(agotado > 0 && corriendo / 60 >= C.AGUANTE_CORRER - 0.2 && corriendo / 60 <= C.AGUANTE_CORRER + 3.5, `corrió ${corriendo / 60} s y estuvo agotado ${agotado / 60} s`);
  return `corrió ${(corriendo / 60).toFixed(1)} s de 20 y pasó ${(agotado / 60).toFixed(1)} s agotado`;
});
prueba("el llanto va al revés: volumen = distancia / 30; se calla cuando va tras alguien", () => {
  const n = nocheTonta(3, { grabar: false });
  let vistas = 0, calladas = 0;
  while (!n.terminada) {
    n.paso();
    if (n.pasos % 60) continue;
    for (const e of n.exploradores) {
      if (e.estado > 1) continue;
      const v = n.interno.vista(e), d = Math.sqrt((e.x - n.llorona.x) ** 2 + (e.y - n.llorona.y) ** 2);
      if (v.llanto.suena) { vistas++; igual(v.llanto.volumen, Math.round(100 * Math.min(1, d / C.LLANTO_ALCANCE)) / 100, "volumen a distancia " + d); }
      else { calladas++; igual(v.llanto.volumen, 0, "volumen callada"); }
    }
  }
  exige(vistas > 50 && calladas > 10, `pocas muestras: ${vistas} / ${calladas}`);
  return `${vistas} muestras llorando y ${calladas} callada`;
});
prueba("un explorador solo ve lo que tiene en línea de vista y a 10 casillas o menos (4 desde un escondite)", () => {
  const n = nocheTonta(4, { grabar: false });
  let cosas = 0;
  while (!n.terminada) {
    n.paso();
    if (n.pasos % 30) continue;
    for (const e of n.exploradores) {
      if (e.estado > 1) continue;
      const v = n.interno.vista(e), tope = e.estado === 1 ? C.VISTA_ESCONDIDO : C.VISTA;
      for (const c of v.visibles.llaves.concat(v.visibles.espantos, v.visibles.exploradores, v.visibles.escondites)) {
        cosas++;
        const d = Math.sqrt((c.x - e.x) ** 2 + (c.y - e.y) ** 2);
        exige(d <= tope + 1e-9 && n.interno.linea(e.x, e.y, c.x, c.y), `ve algo a ${d} sin deber`);
      }
    }
  }
  return cosas + " cosas vistas, todas a la vista";
});
prueba("escondite: cabe uno; Juan no encuentra al que no vio entrar; al que vio entrar, sí", () => {
  // Dos exploradores piden el mismo escondite en el mismo turno: entra uno solo.
  const alBaul = "function decidir(estado) { var h = estado.casa.escondites[10]; if (estado.yo.escondido) return {}; var dx = h.x - estado.yo.x, dy = h.y - estado.yo.y; if (Math.sqrt(dx * dx + dy * dy) < 0.8) return { accion: 'esconderse' };" +
    " var p = estado.yo.y > 16.6 && Math.abs(estado.yo.x - 16.5) < 0.6 ? { x: 16.5, y: 16.5 } : estado.yo.y < 17 && estado.yo.x > 10.6 ? { x: 10.5, y: 16.5 } : estado.yo.y < 18.4 ? { x: 10.5, y: 18.5 } : { x: h.x, y: h.y }; return { ir: p, modo: 'caminar' }; }";
  const n = new M.Noche([{ id: "a", codigo: alBaul, entrada: 0 }, { id: "b", codigo: alBaul, entrada: 1 }], { semilla: 3, grabar: false });
  n.juan.x = 1.5; n.juan.y = 1.5; n.llorona.x = 31.5; n.llorona.y = 1.5;            // los espantos, lejos (solo para esta prueba)
  for (let i = 0; i < 60 * 17; i++) n.paso();
  const dentro = n.exploradores.filter((e) => e.estado === 1);
  igual(dentro.length, 1, "escondidos en el baúl");
  const libre = n.exploradores.find((e) => e.estado === 0);
  exige(libre.resultado === "no_hay_escondite_libre_al_alcance", "el que quedó afuera no recibió el aviso: " + libre.resultado);
  // Juan aparece pegado al baúl y mirándolo, DESPUÉS de que el explorador se escondió: no lo vio entrar, no lo encuentra.
  const escondido = dentro[0], baul = n.casa.escondites[10];
  libre.estado = 2;                                                                // el de afuera sale de la prueba
  n.juan.x = baul.x - 0.6; n.juan.y = baul.y; n.juan.hx = 1; n.juan.hy = 0; n.juan.estado = "busca"; n.juan.reloj = 2.5; n.juan.destino = null;
  exige(n.interno.pared(Math.floor(n.juan.x), Math.floor(n.juan.y)) === false, "Juan quedó en una pared");
  for (let i = 0; i < 60 * 4; i++) n.paso();
  igual(escondido.estado, 1, "el escondido que Juan no vio entrar sigue escondido tras 4 s con Juan al lado");
  // Otra noche: Juan lo está mirando cuando se mete → lo vio entrar, va y lo saca.
  const n2 = new M.Noche([{ id: "a", codigo: alBaul, entrada: 0 }], { semilla: 3 });
  n2.juan.x = 1.5; n2.juan.y = 1.5; n2.llorona.x = 31.5; n2.llorona.y = 1.5;
  const a2 = n2.exploradores[0], d2 = () => Math.sqrt((a2.x - baul.x) * (a2.x - baul.x) + (a2.y - baul.y) * (a2.y - baul.y));
  let pasos = 0;
  while ((n2.t < C.DESPERTAR + 0.5 || d2() > 1.7) && pasos++ < 60 * 40) n2.paso();
  exige(a2.estado === 0 && d2() <= 1.7, "el explorador no llegó cerca del baúl");
  let puesto = false;
  for (let cx = 0; cx < n2.casa.ancho && !puesto; cx++) for (let cy = 0; cy < n2.casa.alto && !puesto; cy++) {
    const x = cx + 0.5, y = cy + 0.5, dd = Math.sqrt((x - a2.x) * (x - a2.x) + (y - a2.y) * (y - a2.y));
    if (n2.interno.pared(cx, cy) || dd < 3 || dd > 5 || !n2.interno.linea(x, y, a2.x, a2.y) || !n2.interno.linea(x, y, baul.x, baul.y)) continue;
    n2.juan.x = x; n2.juan.y = y; n2.juan.hx = (a2.x - x) / dd; n2.juan.hy = (a2.y - y) / dd; n2.juan.estado = "patrulla"; n2.juan.destino = null; puesto = true;
  }
  exige(puesto, "no hubo dónde poner a Juan con el explorador a la vista");
  for (let i = 0; i < 60 * 12; i++) n2.paso();
  const entro = n2.eventos.find((v) => v.tipo === "se_esconde"), cayo = n2.eventos.find((v) => v.tipo === "atrapado");
  exige(entro && entro.delatado === true, "se escondió a la vista de Juan y no quedó delatado: " + JSON.stringify(entro));
  exige(cayo && cayo.espanto === "juan" && cayo.escondido === true, "Juan no sacó del escondite al que vio entrar: " + JSON.stringify(cayo));
  const tot = { delatados: 0, capturadosEscondidosPorJuan: 0, sinDelatar: 0 };
  for (let s = 1; s <= 40; s++) {
    const m = nocheTonta(s, { grabar: false }); m.jugarCompleta();
    const delatado = {};
    for (const v of m.eventos) {
      if (v.tipo === "se_esconde") { delatado[v.quien] = v.delatado; if (v.delatado) tot.delatados++; }
      if (v.tipo === "sale_escondite") delatado[v.quien] = undefined;
      if (v.tipo === "atrapado" && v.escondido && v.espanto === "juan") { tot.capturadosEscondidosPorJuan++; if (!delatado[v.quien]) tot.sinDelatar++; }
    }
  }
  igual(tot.sinDelatar, 0, "escondidos atrapados por Juan sin que los viera entrar");
  return `armado a mano: sin verlo entrar, 4 s al lado y no lo halla; viéndolo entrar, lo saca a los ${(cayo.t - entro.t).toFixed(1)} s. En 40 noches de tontos: ${tot.delatados} veces Juan vio entrar a alguien y sacó a ${tot.capturadosEscondidosPorJuan}`;
});
// --- Revisión r2 (última mano antes de congelar): resbalar en las puertas y espantos que no se enciman -------------
prueba("r2 · doblar hacia una puerta de una casilla no frena: el paso entero se da por el eje libre, sin pasar de la velocidad ni del destino", () => {
  const ir = (x, y, modo) => `function decidir() { return { ir: { x: ${x}, y: ${y} }, modo: '${modo}' }; }`;
  const solo = (codigo, x, y) => { const n = new M.Noche([{ id: "a", codigo, entrada: 0 }], { semilla: 3, grabar: false }); n.juan.x = 1.5; n.juan.y = 1.5; n.llorona.x = 31.5; n.llorona.y = 1.5; const e = n.exploradores[0]; e.x = x; e.y = y; return [n, e]; };
  // Del corredor oeste (7.5, 14.5) a la puerta de la despensa (6.5, 13.5): la jamba tapa el eje x hasta que y entra en el hueco.
  const [n, e] = solo(ir(6.5, 13.5, "caminar"), 7.5, 14.5);
  let ant = { x: e.x, y: e.y }, maximo = 0, t = 0;
  while (t < 300 && Math.sqrt((e.x - 6.5) ** 2 + (e.y - 13.5) ** 2) > 0.01) {
    n.paso(); t++;
    maximo = Math.max(maximo, Math.sqrt((e.x - ant.x) ** 2 + (e.y - ant.y) ** 2)); ant = { x: e.x, y: e.y };
    exige(!n.interno.choca(e.x, e.y), "quedó dentro de una pared");
    exige(e.y >= 13.5 - 1e-9 && e.x >= 6.5 - 1e-9, `se pasó del destino: (${e.x}, ${e.y})`);
  }
  exige(maximo <= C.VEL_CAMINAR * C.DT + 1e-9, "un paso de " + maximo);
  exige(t / 60 <= 2.2, `tardó ${(t / 60).toFixed(2)} s en 1,8 casillas de recorrido (antes del arreglo: 2,40 s)`);
  // Corriendo en diagonal contra un muro liso (corredor sur hacia el suroeste): resbala a 2/s, no más.
  const [m, c] = solo(ir(1.5, 20.5, "correr"), 9.4, 16.5);
  for (let i = 0; i < 6; i++) m.paso();
  const x0 = c.x; let pasoMax = 0, a2 = c.x;
  for (let i = 0; i < 60; i++) { m.paso(); pasoMax = Math.max(pasoMax, Math.abs(c.x - a2)); a2 = c.x; }
  exige(pasoMax <= C.VEL_CORRER * C.DT + 1e-9 && x0 - c.x > 1.9 && c.y > 16.6 && c.y < 16.7, `resbalando avanzó ${x0 - c.x} en 1 s (paso máximo ${pasoMax}, y = ${c.y})`);
  // De frente contra una pared: no avanza y cuenta como quieto (no hace ruido).
  const [q, f] = solo(ir(5.5, 14.5, "caminar"), 7.5, 14.5);
  for (let i = 0; i < 90; i++) q.paso();
  exige(Math.abs(f.x - 7.3) < 1e-6 && f.y === 14.5 && f.modo === 0, `de frente contra la pared quedó en (${f.x}, ${f.y}) con modo ${f.modo}`);
  return `la esquina de la puerta en ${(t / 60).toFixed(2)} s; resbalando contra un muro ${(x0 - c.x).toFixed(2)} casillas en 1 s; de frente, tranca`;
});
prueba("r2 · los tontos ya no se quedan pegados al doblar: en 20 noches casi ningún turno avanza menos del 30 % de lo que pide", () => {
  const VEL = [0, C.VEL_SIGILO, C.VEL_CAMINAR, C.VEL_CORRER];
  let turnos = 0, lentos = 0;
  for (let s = 1; s <= 20; s++) {
    const n = nocheTonta(s, { grabar: false });
    while (!n.terminada) {
      const antes = n.exploradores.map((e) => [e.x, e.y]);
      for (let i = 0; i < C.CADA && !n.terminada; i++) n.paso();
      for (const e of n.exploradores) {
        const o = e.orden, a = antes[e.i];
        if (e.estado !== 0 || !o || !o.mover) continue;
        turnos++;
        const d = Math.sqrt((e.x - a[0]) ** 2 + (e.y - a[1]) ** 2), falta = Math.sqrt((o.tx - a[0]) ** 2 + (o.ty - a[1]) ** 2);
        const esperado = Math.min(falta, (e.agotado ? Math.min(VEL[o.modo], C.VEL_AGOTADO) : VEL[o.modo]) * C.DT * C.CADA);
        if (esperado > 0.02 && d < 0.3 * esperado) lentos++;
      }
    }
  }
  exige(turnos > 30000 && lentos <= turnos / 2000, `${lentos} turnos lentos de ${turnos} (antes del arreglo: 1 de cada 38)`);
  return `${lentos} turnos lentos de ${turnos}`;
});
prueba("r2 · los espantos no se enciman: La Llorona no le hace caso al que Juan persigue viéndolo, y Juan deja al que ella ya siente", () => {
  const corre = "function decidir(estado) { return estado.tiempo < 12.45 ? {} : { ir: { x: 31.5, y: 16.5 }, modo: 'correr' }; }";
  // El explorador corre por el corredor sur (ruido a 13). La Llorona está a 6 casillas (lo oye de sobra) y Juan, o lo ve o no.
  const armar = (codigo, juan, llorona) => {
    const n = new M.Noche([{ id: "a", codigo, entrada: 0 }], { semilla: 3 });
    while (n.t < C.DESPERTAR + 0.39) n.paso();
    const e = n.exploradores[0], J = n.juan, L = n.llorona;
    e.x = 16.5; e.y = 16.5;
    J.x = juan[0]; J.y = juan[1]; J.hx = -1; J.hy = 0; J.estado = "patrulla"; J.destino = null; J.objetivo = -1; J.pausa = 0;
    L.x = llorona[0]; L.y = llorona[1]; L.estado = "vaga"; L.destino = null; L.fuerza = 0; L.quien = -1; L.pausa = 0;
    return n;
  };
  const a = armar(corre, [23.5, 16.5], [10.5, 16.5]);                       // Juan lo ve de frente a 7 casillas
  let juntos = 0;
  for (let i = 0; i < 48 && a.exploradores[0].estado === 0; i++) {
    a.paso();
    if (i >= 6) { exige(a.juan.estado === "persigue" && a.juan.objetivo === 0, "Juan no lo persigue: " + a.juan.estado); exige(a.llorona.estado === "vaga", "La Llorona fue tras el que Juan ya persigue: " + a.llorona.estado); juntos++; }
  }
  exige(juntos > 20, "la prueba casi no corrió");
  exige(!a.eventos.some((v) => v.tipo === "oye"), "La Llorona oyó al que Juan perseguía");
  const b = armar(corre, [1.5, 1.5], [10.5, 16.5]);                         // control: Juan lejos y sin verlo → ella sí lo oye
  for (let i = 0; i < 30; i++) b.paso();
  exige(b.llorona.estado === "caza" && b.llorona.quien === 0, "control: sin Juan, La Llorona debía ir hacia el ruido y está en " + b.llorona.estado);
  // Al revés: La Llorona lo siente (a 1,5) y Juan lo tiene a la vista: no lo toma como presa.
  const c = armar(QUIETO, [22.5, 16.5], [15, 16.5]);
  for (let i = 0; i < 6; i++) c.paso();
  exige(c.llorona.estado === "persigue" && c.llorona.objetivo === 0, "La Llorona no lo sintió: " + c.llorona.estado);
  exige(c.juan.estado !== "persigue" && c.juan.objetivo !== 0, "Juan tomó como presa al que La Llorona ya persigue");
  const d = armar(QUIETO, [22.5, 16.5], [31.5, 1.5]);                       // control: sin La Llorona cerca, Juan sí lo persigue
  for (let i = 0; i < 6; i++) d.paso();
  exige(d.juan.estado === "persigue" && d.juan.objetivo === 0, "control: Juan debía perseguirlo y está en " + d.juan.estado);
  // Tocar sigue atrapando: La Llorona, sin hacerle caso, lo atrapa si lo tiene encima.
  const t = armar(corre, [23.5, 16.5], [10.5, 16.5]);
  for (let i = 0; i < 12; i++) t.paso();
  t.llorona.x = t.exploradores[0].x - 0.5; t.llorona.y = 16.5; t.paso();
  exige(t.exploradores[0].estado === 2 && t.exploradores[0].por === "llorona", "tocar a La Llorona no atrapó");
  // En 40 noches de tontos: en ningún turno los dos persiguen al mismo.
  let dobles = 0, persecuciones = 0;
  for (let s = 1; s <= 40; s++) {
    const n = nocheTonta(s, { grabar: false });
    while (!n.terminada) {
      n.paso();
      if (n.pasos % C.CADA) continue;
      const L = n.llorona, J = n.juan;
      if (J.pausa <= 0 && J.estado === "persigue") persecuciones++;
      if (L.pausa <= 0 && J.pausa <= 0 && L.estado === "persigue" && J.estado === "persigue" && L.objetivo >= 0 && L.objetivo === J.objetivo && J.mira) dobles++;
    }
  }
  igual(dobles, 0, "turnos con los dos espantos persiguiendo al mismo");
  return `armado a mano en los dos sentidos (con sus controles) y tocar sigue atrapando; en 40 noches, ${persecuciones} turnos de Juan persiguiendo y ninguno con los dos tras el mismo`;
});
// --- Revisión r3 (11-dic, tras los dos verificadores adversarios): lo que el motor HACE, medido por fuera ------------
// Un explorador solo, con los espantos apartados (Juan arriba a la izquierda, La Llorona arriba a la derecha).
function solo(codigo, x, y, semilla) {
  const n = new M.Noche([{ id: "a", codigo, entrada: 0 }], { semilla: semilla || 3, grabar: false });
  n.juan.x = 1.5; n.juan.y = 1.5; n.llorona.x = 31.5; n.llorona.y = 1.5;
  const e = n.exploradores[0]; if (x !== undefined) { e.x = x; e.y = y; }
  return [n, e];
}
const despierta = (n) => { while (n.t < C.DESPERTAR + 0.05 || n.pasos % C.CADA) n.paso(); };
const cerca = (a, b, tol) => Math.abs(a - b) <= tol;
// El borde de algo que pasa hasta cierta distancia y más allá no: debe caer en `nominal` (± tol).
function borde(pasa, nominal, tol, nombre, ancho) {
  let lo = nominal - (ancho || 0.2), hi = nominal + (ancho || 0.2);
  exige(pasa(lo) && !pasa(hi), `${nombre}: debería pasar a ${lo.toFixed(2)} y no a ${hi.toFixed(2)}`);
  for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (pasa(m)) lo = m; else hi = m; }
  exige(cerca(lo, nominal, tol || 0.002), `${nombre}: el borde medido es ${lo.toFixed(4)} y el mensaje dice ${nominal}`);
  return lo;
}
prueba("r3 · palabras prohibidas: eval, import, async y await no compilan aunque se escondan; nombrarlas en un comentario o en un texto no molesta", () => {
  const D = "function decidir(e){ return {}; }";
  const casos = [
    [1, "comentario con la lista del mensaje", "// Sin import, export, require, eval, async, red ni relojes.\n" + D],
    [1, "// no usa async ni await", "// Síncrono: no usa async ni await.\n" + D],
    [1, "/* No se usa eval */", "/* No se usa eval */\n" + D],
    [1, "texto 'no eval'", "var nota = 'no eval';\n" + D],
    [1, "plantilla que las nombra", "var nota = `sin async ni import ${1 + 1} eval`;\n" + D],
    [1, "propiedad memoria.await", "function decidir(e){ e.memoria.await = 1; e.memoria.async = 2; return {}; }"],
    [1, "variables evaluar, asyncMode, importante", "var evaluar = 1, asyncMode = 2, awaiting = 3, importante = 4;\n" + D],
    [1, "división tras paréntesis y regex con /*", "var a = (3 + 4) / 2, r = /[/*]/.test('x'), b = (a) / 2 / 1; // eval\n" + D],
    [0, "eval directo", "function decidir(e){ return eval('({})'); }"],
    [0, "eval con escape", "function decidir(e){ return \\u0065val('({})'); }"],
    [0, "eval con escape {}", "function decidir(e){ return ev\\u{61}l('({})'); }"],
    [0, "eval indirecto", "var g = (0, eval)('this'); " + D],
    [0, "eval tras comentario falso en texto", "var a = '/*'; var g = eval('1'); var b = '*/'; " + D],
    [0, "eval dentro de ${}", "var a = `x ${eval('1')} y`; " + D],
    [0, "eval tras un número con punto", "var a = 1.\neval('1'); " + D],
    [0, "async", "async function decidir(e){ return {}; }"],
    [0, "async con escape", "var f = \\u0061sync function(){}; " + D],
    [0, "async flecha", "var f = async () => 1; " + D],
    [0, "await", "function decidir(e){ var x = await 1; return {}; }"],
    [0, "import()", "var p = import('node:fs'); " + D],
    [0, "import tapado por /* en un texto", "var a = '/*'; var p = import('node:fs'); var b = '*/'; " + D],
    [0, "import tapado por // en un texto", "var a = 'http://x'; var p = import('node:fs'); " + D],
    [0, "import tapado por una regex", "var r = /[/*]/; var p = import('node:fs'); var q = '*/'; " + D],
    [0, "import con comentario en medio", "var a = '/*'; var p = import /* x */ ('node:fs'); var b = '*/'; " + D],
    [0, "import con // en medio", "var a = '/*'; var p = import // x\n ('node:fs'); var b = '*/'; " + D],
    [0, "import tras división dudosa", "var x = 1; var y = (x) / import('node:fs') / 2; " + D],
    [0, "import tras un texto con \\\\", "var a = \"\\\\\"; var p = import('node:fs'); var b = \"\"; " + D],
    [0, "import tras regex dudosa", "if (1) /\"/.test('a'); var p = import('node:fs'); var q = \"\";//\"\n" + D],
    [0, "import tras <!-- /*", "<!-- /*\nvar p = import('node:fs');\n// */\n" + D],
    [0, "import en plantilla", "var a = `${import('node:fs')}`; " + D],
    [0, "import tras una propiedad llamada «in» (solo lo ve la búsqueda en todo el texto)", "var o = { in: 4 }; var y = o.in / import('node:fs') / 2; " + D],
    [0, "import como sentencia", "import fs from 'node:fs'; " + D],
  ];
  let si = 0, no = 0;
  for (const [debe, nombre, codigo] of casos) {
    const e = new M.Noche([{ id: "a", codigo, entrada: 0 }], { semilla: 3, grabar: false }).exploradores[0];
    if (debe) { igual(e.fallos, 0, nombre + " (debe jugar; " + e.error + ")"); si++; }
    else { exige(e.fallos === -1 && /no se acepta|Unexpected|Cannot use/.test(e.error), nombre + ": compiló (" + e.error + ")"); no++; }
  }
  return `${si} códigos honestos que las nombran juegan; ${no} que las usan o las esconden no compilan`;
});
prueba("r3 · Node tapa los mismos nombres que el navegador: una variable sin declarar llamada stop, find, closed o event se porta igual en los dos", () => {
  exige(M.ocultos().length >= 1212, "nombres tapados: " + M.ocultos().length);
  for (const nombre of ["stop", "find", "closed", "event", "scroll", "print", "focus", "blur", "Temporal", "HTMLElement"]) {
    const [n, e] = solo(`function decidir(e){ ${nombre} = 1; return { ir: { x: 16.5, y: 16.5 } }; }`);
    for (let i = 0; i < 60; i++) n.paso();
    igual(e.fallos, 0, "fallos con «" + nombre + " = 1» sin declarar (en el navegador ese nombre existe y está tapado)");
    exige(M.ocultos().indexOf(nombre) >= 0, nombre + " no está tapado");
  }
  const [n, e] = solo("function decidir(e){ if (typeof stop !== 'undefined' || typeof document !== 'undefined' || typeof navigation !== 'undefined') e.memoria.ve = 1; zzz = 1; return {}; }");
  for (let i = 0; i < 60; i++) n.paso();
  exige(e.fallos === e.turnos && /zzz is not defined/.test(e.errores[0]) && !e.memoria.ve, "una variable sin declarar con nombre propio debe fallar en cada turno: " + e.errores[0]);
  return "10 nombres de navegador sin declarar: 0 fallos (como en Chrome); uno propio sin declarar: falla en cada turno";
});
prueba("r3 · el oído de La Llorona: cada ruido se oye justo hasta su alcance (sigilo 1,5 · caminar 6 · correr 13 · tomar 5 · escondite 4 · llave que cae 10)", () => {
  const oyo = (n) => n.eventos.some((v) => v.tipo === "oye");
  const andando = (modo, d) => {            // camina por el corredor sur; La Llorona, al otro lado del muro (sigilo) o en el mismo corredor
    const y = modo === "sigilo" ? 16.69 : 16.5;                                  // pegado al muro sur del corredor: ella queda en la bodega, sin línea de vista
    const [n, e] = solo(`function decidir(e){ return e.tiempo < ${C.DESPERTAR + 0.05} ? {} : { ir: { x: 30.5, y: ${y} }, modo: "${modo}" }; }`, modo === "sigilo" ? 5.5 : 16.5, y);
    despierta(n); n.juan.pausa = 99;
    for (let i = 0; i < C.CADA; i++) n.paso();                                  // un turno andando: ya suena
    const L = n.llorona; L.estado = "vaga"; L.destino = null; L.fuerza = 0;
    if (modo === "sigilo") { L.x = e.x; L.y = e.y + d; exige(!n.interno.linea(L.x, L.y, e.x, e.y), "debía haber pared en medio"); } else { L.x = e.x - d; L.y = e.y; }
    n.paso();
    return oyo(n);
  };
  const m = {};
  m.sigilo = borde((d) => andando("sigilo", d), C.RUIDO_SIGILO, 0.002, "sigilo", 0.15);
  m.caminar = borde((d) => andando("caminar", d), C.RUIDO_CAMINAR, 0.002, "caminar");
  m.correr = borde((d) => andando("correr", d), C.RUIDO_CORRER, 0.002, "correr");
  m.tomar = borde((d) => {
    const [n, e] = solo(`function decidir(e){ return e.tiempo > ${C.DESPERTAR + 0.04} ? { accion: "tomar" } : {}; }`, 16.5, 16.5);
    despierta(n); n.juan.pausa = 99; n.llaves[0].x = e.x; n.llaves[0].y = e.y;
    const L = n.llorona; L.x = e.x - d; L.y = e.y; L.estado = "vaga"; L.destino = null; L.fuerza = 0;
    n.paso(); exige(e.llave >= 0, "no tomó la llave");
    return oyo(n);
  }, C.RUIDO_TOMAR, 0.002, "tomar");
  const h = casa.escondites[4];
  m.escondite = borde((d) => {
    const [n, e] = solo(`function decidir(e){ return e.tiempo > ${C.DESPERTAR + 0.04} && !e.yo.escondido ? { accion: "esconderse" } : {}; }`, h.x + 0.5, h.y);
    despierta(n); n.juan.pausa = 99;
    const L = n.llorona; L.x = h.x - d; L.y = h.y; L.estado = "vaga"; L.destino = null; L.fuerza = 0;
    n.paso(); igual(e.estado, 1, "se escondió");
    return oyo(n);
  }, C.RUIDO_ESCONDITE, 0.002, "escondite");
  m.cae = borde((d) => {
    const [n, e] = solo(QUIETO, 16.5, 16.5);
    despierta(n); e.llave = 0; n.llaves[0].estado = "mano"; n.llaves[0].quien = 0;
    const L = n.llorona; L.x = e.x - d; L.y = e.y; L.estado = "vaga"; L.destino = null; L.fuerza = 0;
    n.juan.x = e.x + 0.5; n.juan.y = e.y; n.juan.pausa = 0;
    for (let i = 0; i < C.CADA; i++) n.paso();                                  // Juan lo atrapa y la llave cae…
    L.x = e.x - d; L.y = e.y; L.estado = "vaga"; L.destino = null; L.fuerza = 0;  // …(ella, donde estaba)…
    n.paso();                                                                   // …y en el turno siguiente se oye
    exige(e.estado === 2 && n.eventos.some((v) => v.tipo === "llave_cae"), "Juan debía atraparlo y la llave caer");
    return oyo(n);
  }, C.RUIDO_LLAVE_CAE, 0.002, "llave que cae");
  return Object.keys(m).map((k) => `${k} ${m[k].toFixed(3)}`).join(" · ");
});
prueba("r3 · no se puede andar sin sonar: quien pide «ir» a un punto a 5 pasos o menos (y termina el turno quieto) suena igual que quien camina", () => {
  const normal = `function decidir(e){ return e.tiempo < 12.5 ? {} : { ir: { x: 12.5, y: 16.5 }, modo: "MODO" }; }`;
  const callado = `function decidir(e){ if (e.tiempo < 12.5) return {}; var d = Math.min(12.5 - e.yo.x, PASOS / 60 * VEL * 0.999); return { ir: { x: e.yo.x + d, y: 16.5 }, modo: "MODO" }; }`;
  const cuando = (codigo) => {
    const [n, e] = solo(codigo, 2.5, 16.5), L = n.llorona; n.juan.x = 30.5; n.juan.pausa = 999; L.x = 5.5; L.y = 19.5;      // ella en la bodega, a ≈ 3 del corredor, tras la pared
    let quietos = 0, turnos = 0;
    while (n.t < 15) { n.paso(); if (n.t > 12.7 && n.pasos % C.CADA === 0) { turnos++; if (e.modo === 0) quietos++; } const v = n.eventos.find((x) => x.tipo === "oye"); if (v) return [v.t - 12.5, quietos, turnos, e.x]; }
    return [-1, quietos, turnos, e.x];
  };
  const a = cuando(normal.replace("MODO", "caminar")), b = cuando(callado.replace("MODO", "caminar").replace("PASOS", "5").replace("VEL", "1")), c = cuando(callado.replace("MODO", "correr").replace("PASOS", "5").replace("VEL", "2"));
  exige(a[0] >= 0 && a[0] < 0.35, "caminando normal no lo oyó a tiempo: " + a[0]);
  exige(b[0] >= 0 && b[0] < 0.35, "caminando con destino a 5 pasos NO LO OYÓ (o tarde): " + b[0]);
  exige(c[0] >= 0 && c[0] < 0.35, "corriendo con destino a 5 pasos NO LO OYÓ (o tarde): " + c[0]);
  // y suena con el alcance de lo más ruidoso que hizo: corriendo así, a 12 casillas (más que caminar, 6)
  const [n, e] = solo(callado.replace("MODO", "correr").replace("PASOS", "5").replace("VEL", "2"), 16.5, 16.5), L = n.llorona; n.juan.pausa = 999;
  while (n.t < 12.75 || n.pasos % C.CADA) n.paso();
  L.x = e.x - 12; L.y = 16.5; L.estado = "vaga"; L.destino = null; L.fuerza = 0; n.paso();
  exige(n.eventos.some((v) => v.tipo === "oye"), "corriendo a trocitos debe oírse a 12 casillas");
  return `La Llorona, a 3 casillas tras la pared, lo oye a los ${a[0].toFixed(2)} s (caminar), ${b[0].toFixed(2)} s (caminar a trocitos) y ${c[0].toFixed(2)} s (correr a trocitos)`;
});
prueba("r3 · bordes medidos: La Llorona siente a 1,8; Juan ve a 8 (10 de madrugada), 45° y 1,5 a su espalda; captura a 0,7 y descansa 8 s; alcance 0,9", () => {
  const siente = (d, pared) => { const [n, e] = solo(QUIETO, 16.5, 16.5); despierta(n); const L = n.llorona; if (pared) { e.x = 5.5; e.y = 16.6; L.x = 5.5; L.y = 16.6 + d; } else { L.x = 16.5 - d; L.y = 16.5; } L.estado = "vaga"; L.destino = null; n.juan.pausa = 99; n.paso(); return L.estado === "persigue"; };
  borde((d) => siente(d), C.LLORONA_SIENTE, 0.002, "La Llorona siente");
  exige(!siente(1.75, true), "con pared en medio a 1,75 no debe sentirlo");
  const ve = (jx, jy, ex, ey, t, hx) => {
    const [n, e] = solo(QUIETO, ex, ey); n.llorona.pausa = 999; n.juan.pausa = 999;
    if (t) while (n.t < t || n.pasos % C.CADA) n.paso(); else despierta(n);
    e.x = ex; e.y = ey; const J = n.juan; J.pausa = 0; J.x = jx; J.y = jy; J.hx = hx || 1; J.hy = 0; J.estado = "patrulla"; J.destino = null; J.objetivo = -1; n.paso(); return J.estado === "persigue";
  };
  borde((d) => ve(2.5, 16.5, 2.5 + d, 16.5), C.JUAN_VISTA, 0.002, "Juan ve de frente (noche)");
  borde((d) => ve(2.5, 16.5, 2.5 + d, 16.5, C.DURACION - C.MADRUGADA + 1), C.JUAN_VISTA + C.MADRUGADA_VISTA, 0.002, "Juan ve de frente (madrugada)");
  const g = (a) => a * Math.PI / 180, enCono = (a, hx) => { const bx = hx > 0 ? 12.5 : 14.5; return ve(bx, 8.5, bx + hx * 2.5 * Math.cos(g(a)), 8.5 + 2.5 * Math.sin(g(a)), 0, hx); };   // mirando a la derecha y a la izquierda: los dos lados del cono
  exige(enCono(C.JUAN_CONO - 1, 1) && !enCono(C.JUAN_CONO + 1, 1) && enCono(C.JUAN_CONO - 1, -1) && !enCono(C.JUAN_CONO + 1, -1), "el cono de Juan no es de " + C.JUAN_CONO + " grados a cada lado");
  borde((d) => ve(12.5, 8.5, 12.5 - d, 8.5), C.JUAN_CERCA, 0.002, "Juan nota a su espalda");
  const toca = (d) => { const [n, e] = solo(QUIETO, 16.5, 16.5); n.llorona.x = 16.5 - d; n.llorona.y = 16.5; n.paso(); return e.estado === 2; };
  borde(toca, C.CAPTURA, 0.002, "captura");
  const n2 = new M.Noche([{ id: "a", codigo: QUIETO, entrada: 0 }, { id: "b", codigo: QUIETO, entrada: 1 }], { semilla: 3, grabar: false });
  n2.juan.x = 1.5; n2.juan.y = 1.5; n2.juan.pausa = 999; n2.llorona.x = 16.5; n2.llorona.y = 19.0; n2.paso();
  const tA = n2.t; let tB = -1;
  igual(n2.exploradores.filter((e) => e.estado === 2).length, 1, "con dos al alcance atrapa a uno");
  for (let i = 0; i < 700 && tB < 0; i++) { n2.paso(); if (n2.exploradores.every((e) => e.estado === 2)) tB = n2.t; }
  exige(cerca(tB - tA, C.PAUSA_CAPTURA, 0.05), `al segundo lo atrapa ${(tB - tA).toFixed(3)} s después (descansa ${C.PAUSA_CAPTURA})`);
  const [n0] = solo(QUIETO), l0 = n0.llaves[0], h = casa.escondites[4];
  borde((d) => { const [n, e] = solo(`function decidir(){ return { accion: "tomar" }; }`, l0.x - d, l0.y); n.paso(); return e.llave >= 0; }, C.ALCANCE, 0.002, "tomar");
  borde((d) => { const [n, e] = solo(`function decidir(){ return { accion: "esconderse" }; }`, h.x + d, h.y); n.paso(); return e.estado === 1; }, C.ALCANCE, 0.002, "esconderse");
  const sale = (d, tSal) => { const [n, e] = solo(`function decidir(e){ if (e.tiempo >= ${tSal}) { e.memoria.q = e.quedan; return { accion: "escapar" }; } return {}; }`, casa.porton.x, casa.porton.y - d); e.llave = 0; n.llaves[0].estado = "mano"; n.llaves[0].quien = 0; n.juan.pausa = 999; n.llorona.pausa = 999; while (!n.terminada && e.estado === 0) n.paso(); return e; };
  borde((d) => sale(d, 0).estado === 3, C.ALCANCE, 0.002, "escapar");
  const muestra = [];
  for (const ts of [0, 12.3, 37.5, 75, 76.5, 100.1, 148.6, 149.9]) { const e = sale(0.5, ts); igual(e.puntos, C.PUNTOS_ESCAPE + Math.round(C.PUNTOS_PRISA * e.memoria.q / C.DURACION), "puntos al salir con quedan = " + e.memoria.q); muestra.push(e.puntos); }
  exige(new Set(muestra).size >= 6 && muestra.some((p, k) => p !== C.PUNTOS_ESCAPE + Math.floor(C.PUNTOS_PRISA * (C.DURACION - [0, 12.3, 37.5, 75, 76.5, 100.1, 148.6, 149.9][k]) / C.DURACION)), "la muestra de puntos no distingue redondear de truncar: " + muestra.join(" "));
  const [na, ea] = solo(QUIETO, 16.5, 19.5); na.juan.pausa = 999; na.llorona.pausa = 999; na.jugarCompleta();
  exige(ea.puntos === C.PUNTOS_AMANECER && cerca(na.t, C.DURACION, 1e-6), "libre al amanecer: " + ea.puntos + " puntos a los " + na.t);
  return "todos los bordes caen donde dice el mensaje (± 0,002); puntos al salir: " + muestra.join(" · ");
});
prueba("r3 · más bordes: madrugada (empieza a los 110 s, espantos × 1,2), agotado hasta 0,4, aguante 12 s quieto y 25 caminando, memoria de Juan 0,6 s, La Llorona revisa a 3 del ruido, su llanto calla mientras descansa y «mira» mide 1", () => {
  // velocidades de los espantos, de noche y de madrugada
  const vel = (cual, estado, t) => {
    const [n] = solo(QUIETO, 16.5, 19.5); n.juan.pausa = 999; n.llorona.pausa = 999;
    while (n.t < t || n.pasos % C.CADA !== 1) n.paso();                           // justo después de un turno
    const s = n[cual], o = cual === "juan" ? n.llorona : n.juan; o.x = 31.5; o.y = 1.5;
    s.pausa = 0; s.x = 2.5; s.y = 16.5; s.estado = estado; s.destino = { x: 14.5, y: 16.5 }; s.objetivo = -1; s.mira = null;
    n.paso(); return [(s.x - 2.5) * 60, n.fase];
  };
  const tn = 60, tm = C.DURACION - C.MADRUGADA + 2;
  for (const [cual, estado, v] of [["llorona", "vaga", C.LLORONA_VAGA], ["llorona", "caza", C.LLORONA_CAZA], ["juan", "patrulla", C.JUAN_PATRULLA], ["juan", "persigue", C.JUAN_PERSIGUE]]) {
    const a = vel(cual, estado, tn), b = vel(cual, estado, tm);
    exige(a[1] === "noche" && cerca(a[0], v, 1e-6), `${cual} ${estado} de noche va a ${a[0]} (mensaje: ${v})`);
    exige(b[1] === "madrugada" && cerca(b[0], v * C.MADRUGADA_VEL, 1e-6), `${cual} ${estado} de madrugada va a ${b[0]} (mensaje: ${v} × ${C.MADRUGADA_VEL})`);
  }
  const [nf] = solo(QUIETO, 16.5, 19.5); nf.juan.pausa = 999; nf.llorona.pausa = 999; let tFase = -1;
  while (!nf.terminada && tFase < 0) { nf.paso(); if (nf.fase === "madrugada") tFase = nf.t; }
  exige(cerca(tFase, C.DURACION - C.MADRUGADA, 0.11), "la madrugada empezó a los " + tFase);
  // los primeros 12 s los espantos ni ven ni sienten ni se mueven; después, sí
  for (const cual of ["juan", "llorona"]) {
    const [n] = solo(QUIETO, 6.5, 16.5), s = n[cual];
    if (cual === "juan") { s.x = 2.5; s.y = 16.5; s.hx = 1; s.hy = 0; } else { s.x = 8.0; s.y = 16.5; }
    const x0 = s.x, y0 = s.y;
    while (n.t < C.DESPERTAR - 0.15 && !n.terminada) n.paso();
    exige(!n.terminada && s.estado !== "persigue" && s.x === x0 && s.y === y0, `${cual} no debía ver, sentir ni moverse antes del segundo ${C.DESPERTAR}: ${s.estado}`);
    while (n.t < C.DESPERTAR + 0.25 && !n.terminada) n.paso();
    exige(s.estado === "persigue" && (s.x !== x0 || s.y !== y0), `${cual} debía perseguir desde el segundo ${C.DESPERTAR}: ${s.estado}`);
  }
  // aguante: agotado a los 3 s; quieto vuelve a 0,4 en 0,4 × 12 s y a 1 en 12 s; caminando (pidiendo correr, a 0,6/s) deja de estar agotado en 0,4 × 25 s
  const [n1, e1] = solo(`function decidir(e){ return e.tiempo < 3.2 ? { ir: { x: 30.5, y: 16.5 }, modo: "correr" } : {}; }`, 2.5, 16.5);
  let a = -1, b = -1, c = -1; for (let i = 0; i < 1500; i++) { n1.paso(); if (a < 0 && e1.agotado) a = n1.t; if (a >= 0 && b < 0 && !e1.agotado) b = n1.t; if (b >= 0 && c < 0 && e1.aguante >= 1) c = n1.t; }
  exige(cerca(a, C.AGUANTE_CORRER, 0.03) && cerca(b - a, C.AGUANTE_MINIMO * C.AGUANTE_QUIETO, 0.25) && cerca(c - a, C.AGUANTE_QUIETO, 0.25), `agotado a los ${a} s; quieto, vuelve a ${C.AGUANTE_MINIMO} en ${(b - a).toFixed(2)} s y a 1 en ${(c - a).toFixed(2)} s`);
  const [n3, e3] = solo(`function decidir(){ return { ir: { x: 30.5, y: 16.5 }, modo: "correr" }; }`, 2.5, 16.5);
  let a3 = -1, b3 = -1, x3 = 0, v3 = 0; for (let i = 0; i < 1800; i++) { n3.paso(); if (a3 < 0 && e3.agotado) { a3 = n3.t; x3 = e3.x; } if (a3 >= 0 && b3 < 0 && !e3.agotado) { b3 = n3.t; v3 = (e3.x - x3) / (b3 - a3); } }
  exige(cerca(b3 - a3, C.AGUANTE_MINIMO * C.AGUANTE_CAMINAR, 0.05) && cerca(v3, C.VEL_AGOTADO, 0.01), `agotado pidiendo correr: ${(b3 - a3).toFixed(2)} s a ${v3.toFixed(3)}/s (mensaje: ${C.AGUANTE_MINIMO} × ${C.AGUANTE_CAMINAR} s a ${C.VEL_AGOTADO}/s)`);
  // memoria de Juan: se escondió habiéndolo visto hace 0,55 s → lo vio entrar; hace 0,65 s → no
  const h = casa.escondites[4];
  const delatado = (hace) => { const [n, e] = solo(`function decidir(e){ return e.yo.escondido ? {} : { accion: "esconderse" }; }`, h.x + 0.5, h.y); n.juan.pausa = 999; n.llorona.pausa = 999; e.vistoJuan = n.t - hace; n.paso(); igual(e.estado, 1, "se escondió"); return e.delatado; };
  exige(delatado(C.JUAN_MEMORIA - 0.05) && !delatado(C.JUAN_MEMORIA + 0.05), "la memoria de Juan no es de " + C.JUAN_MEMORIA + " s");
  // La Llorona llega a un ruido sin nadie: abre el escondite más cercano si está a 3 o menos de ESE ruido
  let probado = "";
  for (const hh of casa.escondites) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const R = C.LLORONA_RADIO_REVISA, p1 = { x: hh.x + dx * (R - 0.1), y: hh.y + dy * (R - 0.1) }, p2 = { x: hh.x + dx * (R + 0.1), y: hh.y + dy * (R + 0.1) };
      const [n] = solo(QUIETO, 16.5, 19.5), libre = (p) => !n.interno.choca(p.x, p.y);
      if (probado || !libre(p1) || !libre(p2) || casa.escondites.some((o) => o !== hh && Math.hypot(o.x - p1.x, o.y - p1.y) <= R + 0.3) || casa.escondites.some((o) => o !== hh && Math.hypot(o.x - p2.x, o.y - p2.y) <= R + 0.3) || Math.hypot(p1.x - 16.5, p1.y - 19.5) < 4) continue;
      const llega = (p) => { const [m] = solo(QUIETO, 16.5, 19.5); despierta(m); m.juan.pausa = 999; const L = m.llorona; L.x = p.x; L.y = p.y; L.estado = "caza"; L.destino = { x: p.x, y: p.y }; L.fuerza = 0.5; L.quien = 0; m.paso(); return [L.estado, L.escondite]; };
      const r1 = llega(p1), r2 = llega(p2);
      exige(r1[0] === "busca" && r1[1] === hh.id, `a ${(R - 0.1).toFixed(1)} de «${hh.nombre}» debía ir a abrirlo: ${r1}`);
      exige(r2[0] === "vaga", `a ${(R + 0.1).toFixed(1)} de «${hh.nombre}» no debía revisar nada: ${r2}`);
      probado = hh.nombre;
    }
  }
  exige(probado, "no hubo un escondite aislado donde medir el radio de revisión");
  // el llanto calla mientras descansa tras una captura, y «mira» es un vector de largo 1
  const n5 = new M.Noche([{ id: "a", codigo: QUIETO, entrada: 0 }, { id: "b", codigo: QUIETO, entrada: 1 }], { semilla: 3, grabar: false });
  const [ea, eb] = n5.exploradores; ea.x = 2.5; ea.y = 16.5; n5.juan.pausa = 999; n5.llorona.x = 2.9; n5.llorona.y = 16.5;
  for (let i = 0; i <= C.CADA; i++) n5.paso();
  igual(ea.estado, 2, "La Llorona atrapó al primero");
  let v = n5.interno.vista(eb); exige(v.llanto.suena === false && v.llanto.volumen === 0, "descansando tras la captura debe callar");
  for (let i = 0; i < 60 * (C.PAUSA_CAPTURA + 0.5); i++) n5.paso();
  v = n5.interno.vista(eb); exige(v.llanto.suena === true, "tras el descanso vuelve a llorar");
  let miras = 0;
  const nt = nocheTonta(6, { grabar: false });
  while (!nt.terminada) { nt.paso(); if (nt.pasos % 30) continue; for (const e of nt.exploradores) { if (e.estado > 1) continue; for (const s of nt.interno.vista(e).visibles.espantos) { miras++; exige(cerca(Math.hypot(s.mira.x, s.mira.y), 1, 1e-9), "mira no mide 1: " + JSON.stringify(s.mira)); } } }
  exige(miras > 20, "pocas muestras de mira: " + miras);
  return `radio de revisión medido en «${probado}»; ${miras} «mira» de largo 1`;
});
prueba("r3 · torneo.js: juega las noches 1 a N con el calendario oficial, dos pasadas idénticas, y un código que se cuelga a media noche queda quieto TODO el torneo", () => {
  const os = require("os"), { spawnSync } = require("child_process");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "espantos-torneo-"));
  const siete = ["codicioso", "prudente", "cobarde", "corredor", "sigiloso", "paciente", "seguidor"];
  const lista = (ids) => ids.map((id) => ({ id, archivo: id === "raro" ? path.join(dir, "raro.js") : aqui("tontos", id + ".js") }));
  fs.writeFileSync(path.join(dir, "raro.js"), "var mala = Math.random() < 0.3;\nfunction decidir(estado) { if (mala && estado.tiempo > 20) { for (;;) {} } return { ir: { x: 16.5, y: 16.5 }, modo: 'sigilo' }; }\n");
  fs.writeFileSync(path.join(dir, "a.json"), JSON.stringify(lista(siete)));
  fs.writeFileSync(path.join(dir, "b.json"), JSON.stringify(lista(siete.slice(0, 5).concat(["raro", "seguidor"]))));
  const corre = (json, extra) => spawnSync(process.execPath, [aqui("torneo.js"), path.join(dir, json), "--noches", "42", "--hilos", "3", "--cualquier-node", "--salida", path.join(dir, json.replace(".json", ""))].concat(extra || []), { encoding: "utf8", timeout: 300000 });
  try {
    const a = corre("a.json");
    exige(a.status === 0 && /REPETIBLE: las 42 noches salieron idénticas/.test(a.stdout), "torneo de tontos: " + a.stdout.slice(-600) + a.stderr);
    const ja = JSON.parse(fs.readFileSync(path.join(dir, "a", "torneo.json"), "utf8"));
    // lo mismo, jugado aquí: noches 1 a 42, cada participante por la entrada que le da M.calendario(7, noche)
    const cod = siete.map((id) => tontos.find((t) => t.id === id).codigo), suma = [0, 0, 0, 0, 0, 0, 0];
    for (let s = 1; s <= 42; s++) {
      const n = new M.Noche(M.calendario(7, s).map((r) => ({ id: siete[r.cual], codigo: cod[r.cual], entrada: r.entrada })), { semilla: s, grabar: false }); n.jugarCompleta();
      for (const e of n.exploradores) suma[siete.indexOf(e.id)] += e.puntos;
      igual(ja.porNoche[s - 1].noche, s, "orden de las noches"); igual(ja.porNoche[s - 1].puntos.join(), n.exploradores.slice().sort((x, y) => siete.indexOf(x.id) - siete.indexOf(y.id)).map((e) => e.puntos).join(), "puntos de la noche " + s);
    }
    for (const t of ja.tabla) igual(t.puntos, suma[siete.indexOf(t.id)], "puntos de " + t.id);
    exige(ja.tabla.every((t, k) => k === 0 || ja.tabla[k - 1].puntos > t.puntos || (ja.tabla[k - 1].puntos === t.puntos && ja.tabla[k - 1].salidas >= t.salidas)), "la tabla no está ordenada por puntos y salidas");
    const b = corre("b.json", ["--una-vez", "--limite-turno", "2"]);
    exige(b.status === 0 && /SE CUELGA raro \(noche \d+: una llamada a decidir de más de 2 s\)/.test(b.stdout), "torneo con un colgado: " + b.stdout.slice(-600) + b.stderr);
    const jb = JSON.parse(fs.readFileSync(path.join(dir, "b", "torneo.json"), "utf8")), raro = jb.tabla.find((t) => t.id === "raro");
    exige(raro.salidas === 0 && raro.puntos === raro.amanece * C.PUNTOS_AMANECER && jb.participantes.find((p) => p.id === "raro").colgado, "el colgado debía quedar quieto todas las noches: " + JSON.stringify(raro));
    const R = require("./reglas.js");
    exige(R.LIMITE_TURNO >= 10 && R.LIMITE_NOCHE >= 120 && R.MARGEN_TABLA[R.NOCHES_TORNEO] >= R.MARGEN_EMPATE[R.NOCHES_TORNEO], "límites o márgenes del torneo mal puestos en reglas.js");
    return `42 noches de 7 tontos: iguales a jugarlas aquí con M.calendario, dos pasadas idénticas; «raro» se cuelga y queda con ${raro.puntos} puntos (${raro.amanece} amaneceres, 0 salidas)`;
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
prueba("el calendario reparte parejo: con 7 es un cuadrado latino; con 11 descansan por turnos", () => {
  const veces = Array.from({ length: 7 }, () => new Array(7).fill(0));
  for (let s = 1; s <= 7; s++) for (const r of M.calendario(7, s)) veces[r.cual][r.entrada]++;
  exige(veces.every((f) => f.every((v) => v === 1)), "no es cuadrado latino: " + JSON.stringify(veces));
  const juega = new Array(11).fill(0);
  for (let s = 1; s <= 77; s++) { const c = M.calendario(11, s); igual(c.length, 7, "exploradores por noche"); igual(new Set(c.map((r) => r.entrada)).size, 7, "entradas distintas"); for (const r of c) juega[r.cual]++; }
  exige(juega.every((v) => v === 49), "noches jugadas en 77: " + juega);
});

console.log("EL DIRECTOR Y EL VISOR");
prueba("el director saca tomas válidas de 12 noches: los 6 tipos, cada salida y cada captura con su toma, y cámaras que VEN lo que dicen", () => {
  const tipos = {}; let total = 0, salidas = 0, cerca = 0, peorExp = 100, peorEsp = 100, pantalla = 0;
  const linea = D.hacerLinea(casa);
  for (let s = 1; s <= 12; s++) {
    const rep = D.jugar(s), g = D.dirigir(rep, casa, {}), Q = rep.cuadros, cuadroEn = (t) => Math.max(0, Math.min(Q.length - 1, Math.round(t / rep.turno)));
    exige(g.tomas.length > 0 && g.tomas.length <= 22, `semilla ${s}: ${g.tomas.length} tomas`);
    pantalla += g.pantalla;
    const capturas = g.exploradores.filter((e) => e.resultado === "atrapado").length, escapes = g.exploradores.filter((e) => e.resultado === "escapo");
    igual(g.tomas.filter((t) => t.tipo === 4).length, capturas, `semilla ${s}: tomas de captura`);
    for (const e of escapes) { salidas++; exige(g.tomas.some((t) => t.tipo === 6 && t.quienes[0] === e.id && e.t >= t.de && e.t <= t.a), `semilla ${s}: la salida de ${e.id} no tiene toma`); }
    for (const t of g.tomas) {
      total++; tipos[t.nombre] = (tipos[t.nombre] || 0) + 1;
      const c = t.camara;
      exige(t.tipo >= 1 && t.tipo <= 6 && t.a - t.de >= 2 - 1e-9 && t.de >= 0 && t.a <= g.duracion + 1e-9 && t.sala && t.quienes.length && c && D.TIPOS_DE_CAMARA.includes(c.tipo) && t.n === g.tomas.indexOf(t) + 1, "toma mal armada: " + JSON.stringify(t).slice(0, 200));
      exige(casa.rejilla[Math.floor(c.y)][Math.floor(c.x)] !== "#", "cámara dentro de una pared");
      igual(t.figuras.length, t.quienes.length + (t.espanto ? 1 : 0), "figuras de la toma " + t.n);
      // Lo que dice la cámara se vuelve a medir aquí, cuadro a cuadro, con la línea de vista del motor.
      const e = rep.exploradores.findIndex((x) => x.id === c.origen), k = t.espanto === "llorona" ? 2 : 3, a = cuadroEn(t.de), b = cuadroEn(t.a);
      let ve = 0, vs = 0, dmin = 99;
      for (let i = a; i <= b; i++) {
        const x = Q[i][1][e], sp = Q[i][k];
        if (linea(c.x, c.y, x[0], x[1])) ve++; if (linea(c.x, c.y, sp[0], sp[1])) vs++;
        dmin = Math.min(dmin, Math.sqrt((c.x - x[0]) ** 2 + (c.y - x[1]) ** 2));
      }
      igual(Math.round(100 * ve / (b - a + 1)), c.veExplorador, `semilla ${s}, toma ${t.n}: veExplorador`);
      if (t.espanto) igual(Math.round(100 * vs / (b - a + 1)), c.veEspanto, `semilla ${s}, toma ${t.n}: veEspanto`); else igual(c.veEspanto, null, "veEspanto sin espanto");
      exige(dmin >= D.CAMARA_MINIMA - 1e-9, `semilla ${s}, toma ${t.n}: cámara a ${dmin.toFixed(2)} casillas del explorador`);
      if (dmin < D.CAMARA_CERCA) cerca++;
      if (t.tipo !== 4 && t.tipo !== 6) {                    // las que el director puede descartar deben cumplir siempre
        exige(c.veExplorador >= 100 * D.VE_EXPLORADOR, `semilla ${s}, toma ${t.n} (${t.nombre}): la cámara solo ve al explorador el ${c.veExplorador} %`);
        exige(c.veEspanto >= (t.tipo === 2 ? 50 : 100 * D.VE_ESPANTO), `semilla ${s}, toma ${t.n} (${t.nombre}): la cámara solo ve al espanto el ${c.veEspanto} %`);
      }
      peorExp = Math.min(peorExp, c.veExplorador); if (t.espanto) peorEsp = Math.min(peorEsp, c.veEspanto);
      if (t.tipo === 2) exige(!/no lo ha detectado/.test(t.nota) || !Q.slice(a, b + 1).some((q) => { const st = rep.claves[t.espanto][q[k][3]]; return (st === "caza" || st === "persigue") && q[k][5] === e; }), `semilla ${s}, toma ${t.n}: dice «no lo ha detectado» y el espanto va tras él`);
    }
    // Dos tomas de la misma sala o con la misma gente no se pisan más de 1 s (salvo dos desenlaces: captura o salida).
    for (const x of g.tomas) for (const y of g.tomas) {
      if (x.n >= y.n) continue;
      const p = Math.min(x.a, y.a) - Math.max(x.de, y.de), fijas = (x.tipo === 4 || x.tipo === 6) && (y.tipo === 4 || y.tipo === 6);
      igual(p > 0.5, x.simultaneaCon.includes(y.n), `semilla ${s}: simultaneaCon de ${x.n} y ${y.n}`);
      if (!fijas && (x.sala === y.sala || x.quienes.some((q) => y.quienes.includes(q)))) exige(p <= 1 + 1e-9, `semilla ${s}: las tomas ${x.n} y ${y.n} se pisan ${p.toFixed(1)} s en ${x.sala}`);
    }
    exige(JSON.stringify(D.dirigir(D.jugar(s), casa, {})) === JSON.stringify(g), "el director no es repetible");
  }
  igual(Object.keys(tipos).length, 6, "tipos de toma vistos " + JSON.stringify(tipos));
  return `${total} tomas: ${JSON.stringify(tipos)} · ${salidas} salidas, todas con toma · peor cámara: ve al explorador ${peorExp} % y al espanto ${peorEsp} % · a menos de ${D.CAMARA_CERCA} casillas: ${cerca} · pantalla sin repetir: ${(pantalla / 12).toFixed(0)} s por noche`;
});
prueba("el visor carga y dibuja una noche entera con una página simulada (sin navegador)", () => {
  const html = fs.readFileSync(aqui("visor.html"), "utf8");
  const guion = html.slice(html.lastIndexOf("<script>") + 8, html.lastIndexOf("</script>"));
  const llamadas = { n: 0 };
  const trazo = new Proxy({}, { get: (o, k) => (k in o ? o[k] : function () { llamadas.n++; }), set: (o, k, v) => { o[k] = v; return true; } });
  const elementos = {};
  const elemento = (id) => elementos[id] || (elementos[id] = { id, value: id === "vel" ? "4" : "1", checked: true, textContent: "", innerHTML: "", style: {}, childNodes: [], options: [0.5, 1, 2, 4, 8, 16, 32].map((v) => ({ value: String(v) })), selectedIndex: 3,
    width: 0, height: 0, firstChild: null, getContext: () => trazo, addEventListener() {}, insertBefore(d) { this.childNodes.unshift(d); this.firstChild = d; }, get lastChild() { return this.childNodes[this.childNodes.length - 1]; }, removeChild(d) { this.childNodes.splice(this.childNodes.indexOf(d), 1); } });
  let pendiente = null;
  const ventana = { requestAnimationFrame: (f) => { pendiente = f; } };
  const ctx = vm.createContext({ window: ventana, self: ventana, console, URLSearchParams, location: { search: "?semilla=7&vel=32" }, history: { replaceState() {} },
    document: { getElementById: elemento, createElement: () => ({ style: {}, textContent: "" }), addEventListener() {} } });
  for (const f of ["mates.js", "casa.js", "motor.js", path.join("tontos", "paquete.js")]) vm.runInContext(fs.readFileSync(aqui(f), "utf8"), ctx, { filename: f });
  vm.runInContext(guion, ctx, { filename: "visor.html" });
  exige(!elementos.aviso || elementos.aviso.textContent === "", "el visor avisó: " + (elementos.aviso && elementos.aviso.textContent));
  let cuadros = 0;
  for (let t = 0; cuadros < 4000 && !/terminó/.test(elemento("fase").textContent); t += 100) { const f = pendiente; pendiente = null; f(t); cuadros++; }
  exige(/terminó/.test(elemento("fase").textContent), "la noche no terminó en el visor: " + elemento("fase").textContent);
  exige(llamadas.n > 10000 && elemento("tabla").innerHTML.includes("<tr>"), "casi no dibujó");
  return `${cuadros} cuadros, ${llamadas.n} órdenes de dibujo, sin errores`;
});
prueba("REGLAS.md y REGLAS_DETALLE.md son EXACTAMENTE lo que sale del motor (node reglas.js) y el mensaje cabe", () => {
  const R = require("./reglas.js");
  const leer = (f) => fs.readFileSync(aqui(f), "utf8").replace(/\r\n/g, "\n");
  exige(leer("REGLAS.md") === R.mensaje(), "REGLAS.md no coincide con el motor: correr «node reglas.js»");
  exige(leer("REGLAS_DETALLE.md") === R.detalle(), "REGLAS_DETALLE.md no coincide con el motor: correr «node reglas.js»");
  const texto = R.mensaje(), bytes = Buffer.byteLength(texto, "utf8");
  exige(bytes <= R.TOPE_BYTES, `el mensaje mide ${bytes} bytes (tope ${R.TOPE_BYTES})`);
  const bytesWindows = Buffer.byteLength(texto.replace(/\n/g, "\r\n"), "utf8");        // r3: si Git o un editor le ponen saltos de línea de Windows, también debe caber
  exige(bytesWindows <= R.TOPE_BYTES, `con saltos de línea de Windows el mensaje mide ${bytesWindows} bytes (tope ${R.TOPE_BYTES})`);
  exige(!/por fijar/i.test(texto) && texto.indexOf("undefined") < 0 && texto.indexOf("NaN") < 0, "el mensaje trae un «por fijar» o un número sin resolver");
  // Todas las constantes están en el detalle, con su valor.
  const det = R.detalle();
  for (const k of Object.keys(C)) {
    const m = det.match(new RegExp("\\| `" + k + "` \\| ([^|]+) \\|"));
    exige(m, "falta " + k + " en REGLAS_DETALLE.md");
    igual(m[1].trim() === "1/60" ? 1 / 60 : Number(m[1].trim()), C[k], k);
  }
  // El plano dibujado en el detalle es el de casa.js, fila por fila.
  CASAS.dibujar(casa).split("\n").forEach((f, y) => exige(det.indexOf(String(y).padStart(2) + "  " + f.replace(/·/g, " ") + "\n") >= 0, "el plano del detalle no trae la fila " + y));
  // Las cifras clave del mensaje, una por una, salen de C y de la casa (si alguien las escribe a mano, esto falla).
  const dice = (trozo) => exige(texto.indexOf(trozo) >= 0, "el mensaje no dice: " + trozo);
  const es = (v) => String(v).replace(".", ",");
  dice(`La noche dura ${C.DURACION} s`); dice(`Hay ${C.LLAVES} llaves`); dice(`"correr" (${es(C.VEL_CORRER)}/s, se oye a ${es(C.RUIDO_CORRER)})`); dice(`a ${es(C.LLORONA_CAZA)}/s`);
  dice(`÷ ${es(C.LLANTO_ALCANCE)} (máximo 1)`); dice(`Persigue a ${es(C.JUAN_PERSIGUE)}/s`); dice(`Los primeros ${es(C.DESPERTAR)} s`); dice(`(últimos ${es(C.MADRUGADA)} s)`);
  dice(`descansa ${es(C.PAUSA_CAPTURA)} s`); dice(`seguir libre al amanecer = ${C.PUNTOS_AMANECER}`); dice(`Se juegan ${R.NOCHES_TORNEO} noches`);
  dice("si se cuelga, todo el torneo"); dice("mira {x, y} (dirección)"); dice("persigue, revisa o descansa, calla");      // r3
  dice("modo estricto"); dice("AL REVÉS"); dice(`(${casa.entradas[0].x}, ${casa.entradas[0].y})`); dice(`(${casa.porton.x}, ${casa.porton.y})`);
  exige(R.NOCHES_TORNEO % 42 === 0, "las noches del torneo deben ser múltiplo de 42 (entradas × desempates)");
  exige(R.MARGEN_EMPATE[R.NOCHES_TORNEO] > 0 && det.indexOf("a menos de " + R.MARGEN_EMPATE[R.NOCHES_TORNEO] + " puntos, se anuncia EMPATE TÉCNICO") > 0, "falta el margen de empate técnico medido para ese número de noches");
  return `mensaje: ${texto.length} caracteres, ${bytes} bytes (${bytesWindows} con saltos de Windows; tope ${R.TOPE_BYTES}); detalle: ${Object.keys(C).length} constantes`;
});
prueba("r2 · CADA número de REGLAS.md sale del motor o de la casa (se leen todos los del mensaje, uno por uno)", () => {
  const R = require("./reglas.js"), texto = R.mensaje();
  const es = (v) => String(Math.round(v * 1000) / 1000).replace(".", ",");
  const vale = new Set();
  for (const k of Object.keys(C)) vale.add(es(C[k]));                                  // todas las constantes, como se escriben en español
  [casa.ancho, casa.alto, casa.sitiosLlave.length, casa.escondites.length, casa.entradas.length, R.NOCHES_TORNEO, R.TOPE_BYTES,
    Math.round(1 / (C.DT * C.CADA)), 2 * C.RADIO, C.JUAN_VISTA + C.MADRUGADA_VISTA].forEach((v) => vale.add(es(v)));
  [casa.entradas[0].x, casa.entradas[0].y, casa.porton.x, casa.porton.y].forEach((v) => vale.add(String(v)));   // coordenadas, con punto
  // Lo que no es una medida del juego y va escrito en la plantilla: «UNA/1 función», «1 de 7», «2 espantos», «de 1 a 0»,
  // «en 0 quedas agotado», «volumen 0», «(máximo 1)», «1 − distancia», «cabe 1», «0.5» (centro de casilla), «4.5, 2.5» (ejemplo), «vale 0».
  const escritos = { "1": 12, "0": 4, "2": 1, "7": 4, "0.5": 2, "4.5": 1, "2.5": 1 };
  const hallados = texto.replace(/motor [a-z]+-[0-9a-z]+/, "motor").match(/\d+(?:[.,]\d+)?/g) || [];
  const usados = {}, raros = [];
  for (const h of hallados) {
    if (vale.has(h)) continue;
    usados[h] = (usados[h] || 0) + 1;
    if (!(h in escritos)) raros.push(h);
  }
  exige(!raros.length, "números del mensaje que no salen del motor ni de la casa: " + raros.join(" "));
  exige(hallados.length > 60, "se leyeron muy pocos números: " + hallados.length);
  // Y los que más importan, con su frase entera (si el motor cambia y la frase no, esto falla).
  const dice = (trozo) => exige(texto.indexOf(trozo) >= 0, "el mensaje no dice: " + trozo);
  dice(`"sigilo" (${es(C.VEL_SIGILO)} casillas/s, se oye a ${es(C.RUIDO_SIGILO)} casillas)`); dice(`"caminar" (${es(C.VEL_CAMINAR)}/s, se oye a ${es(C.RUIDO_CAMINAR)})`);
  dice(`en ${es(C.AGUANTE_CORRER)} s; se recupera en ${es(C.AGUANTE_QUIETO)} s quieto, en sigilo o escondido y en ${es(C.AGUANTE_CAMINAR)} s caminando`);
  dice(`agotado (${es(C.VEL_AGOTADO)}/s) hasta que vuelva a ${es(C.AGUANTE_MINIMO)}`); dice(`Ves a ${es(C.VISTA)} casillas`); dice(`(a ${es(C.VISTA_ESCONDIDO)} desde un escondite)`);
  dice(`Si te tiene a ${es(C.LLORONA_SIENTE)} o menos`); dice(`a ${es(C.LLORONA_RADIO_REVISA)} o menos de ese ruido (tarda ${es(C.LLORONA_REVISAR)} s)`); dice(`vaga a ${es(C.LLORONA_VAGA)}/s`);
  dice(`Ve a ${es(C.JUAN_VISTA)} casillas sin pared en medio, ${es(C.JUAN_CONO)} grados a cada lado`); dice(`(a ${es(C.JUAN_CERCA)} o menos, también a su espalda)`);
  dice(`ronda a ${es(C.JUAN_PATRULLA)}/s`); dice(`mirando (${es(C.JUAN_BARRE)} s)`); dice(`mira alrededor ${es(C.JUAN_BUSCA)} s`); dice(`(${es(C.JUAN_MEMORIA)} s antes o menos)`);
  dice(`CAPTURA: un espanto a ${es(C.CAPTURA)} o menos de ti`); dice(`van ${es(C.MADRUGADA_VEL)} veces más rápido, Juan ve a ${es(C.JUAN_VISTA + C.MADRUGADA_VISTA)}`);
  dice(`salir = ${C.PUNTOS_ESCAPE} + redondear(${C.PUNTOS_PRISA} × quedan ÷ ${C.DURACION})`); dice(`atrapado = ${C.PUNTOS_ATRAPADO}`);
  dice(`cuadrado de ${es(2 * C.RADIO)}`); dice(`Rejilla de ${casa.ancho} × ${casa.alto} casillas`); dice(`(${casa.sitiosLlave.length} sitios; cada noche hay llave en ${C.LLAVES}`); dice(`(${casa.escondites.length}; cabe 1 en cada uno)`);
  dice(`llama a decidir ${Math.round(1 / (C.DT * C.CADA))} veces por segundo`); dice(`a ${es(C.ALCANCE)} o menos del portón`); dice(`suena a ${es(C.RUIDO_LLAVE_CAE)}`); dice(`suena a ${es(C.RUIDO_TOMAR)}`); dice(`suena a ${es(C.RUIDO_ESCONDITE)}`);
  dice("No persiguen los dos al mismo");
  return `${hallados.length} números leídos: ${hallados.length - Object.values(usados).reduce((x, y) => x + y, 0)} son constantes del motor o medidas de la casa y ${Object.values(usados).reduce((x, y) => x + y, 0)} son de la redacción (${Object.keys(usados).join(", ")})`;
});

console.log(`\n${bien} comprobaciones bien, ${mal} con falla`);
process.exit(mal ? 1 : 0);
