// EL DIRECTOR: juega una noche y convierte la repetición en una LISTA DE TOMAS para la imagen (pasillo 3D con cámaras
// fijas y figuras ilustradas). Elige solo los mejores momentos.
//   node director.js --semilla N [--maximo 18] [--ensayo]     → tomas_N.json
// Los tipos de toma. Los 5 primeros son los de la prueba de imagen aprobada; el 6 se añadió tras la revisión del
// simulacro 2 (sin él, la meta del juego —salir por el portón— no tenía toma):
//   1 anticipacion  exploradores de espaldas y el espanto apenas asomado al fondo (todavía no los detecta)
//   2 susto         el espanto aparece cerca
//   3 persecucion   de perfil
//   4 captura
//   5 escondido     el explorador en su escondite y el espanto pasando
//   6 salida        un explorador sale por el portón con su llave
// Cada toma trae: tipo, sala, quiénes, de t a t, la cámara sugerida y de dónde a dónde se mueve cada figura.
// LA CÁMARA se escoge entre TODAS las posibles de las salas por donde pasan el explorador y el espanto durante la
// toma (esquinas, centros de cada lado y puertas de un cuarto o del patio; extremos y tramos de un pasillo), midiendo cuadro
// a cuadro, con la misma línea de vista del motor, qué ve: camara.veExplorador y camara.veEspanto (en % de la toma;
// «origen» es el explorador con el que se calculó). Anticipación, persecución y escondido se recortan al tramo seguido
// en que la cámara ve a los dos (2 s o más) o se descartan; el susto exige ver al espanto desde que aparece; captura y
// salida van siempre, desde donde la cámara empieza a verlos. La cámara se pone a 2 casillas o más del explorador (en un cuarto
// pequeño, si no hay otra, a 1,2 o más: nunca encima).
// LAS TOMAS SON UN MONTAJE PARALELO: pasan cosas a la vez en salas distintas. «n» es el orden de montaje sugerido
// (por instante de inicio) y «simultaneaCon» dice con cuáles se pisa en el tiempo. Dos tomas de la misma sala o con
// la misma gente no se pisan más de 1 s. «pantalla» es el tiempo cubierto sin contar dos veces.
// También sirve como módulo: require("./director.js").dirigir(repeticion, casa, opciones).
const fs = require("fs"), path = require("path");
const M = require("./motor.js");
const CASAS = require("./casa.js");

const TIPOS = ["anticipacion", "susto", "persecucion", "captura", "escondido", "salida"];
const TIPOS_DE_CAMARA = ["extremo", "pasillo", "esquina", "lado", "puerta"];
const VE_ESPANTO = 0.6, VE_EXPLORADOR = 0.7, CAMARA_CERCA = 2, CAMARA_MINIMA = 1.2;
const r2 = (v) => Math.round(v * 100) / 100;
const dist = (ax, ay, bx, by) => Math.sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay));

// ¿Hay línea de vista? (la misma cuenta del motor, sobre el plano)
function hacerLinea(casa) {
  const pared = (cx, cy) => cx < 0 || cy < 0 || cx >= casa.ancho || cy >= casa.alto || casa.rejilla[cy][cx] === "#";
  return function (x0, y0, x1, y1) {
    let cx = Math.floor(x0), cy = Math.floor(y0);
    const fx = Math.floor(x1), fy = Math.floor(y1), dx = x1 - x0, dy = y1 - y0;
    const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
    const tdx = dx !== 0 ? Math.abs(1 / dx) : Infinity, tdy = dy !== 0 ? Math.abs(1 / dy) : Infinity;
    let tmx = dx !== 0 ? (dx > 0 ? cx + 1 - x0 : x0 - cx) * tdx : Infinity;
    let tmy = dy !== 0 ? (dy > 0 ? cy + 1 - y0 : y0 - cy) * tdy : Infinity;
    for (let n = 0; (cx !== fx || cy !== fy) && n < 200; n++) {
      if (tmx < tmy) { tmx += tdx; cx += sx; } else { tmy += tdy; cy += sy; }
      if (pared(cx, cy)) return false;
    }
    return true;
  };
}

function dirigir(rep, casa, opciones) {
  const o = opciones || {}, MAXIMO = o.maximo || 18;
  casa = casa || CASAS.casona;
  const linea = hacerLinea(casa);
  const Q = rep.cuadros, EV = rep.eventos, EX = rep.exploradores, paso = rep.turno;
  const nE = EX.length;
  const idx = (id) => EX.findIndex((e) => e.id === id);
  const LIBRE = 0, ESCONDIDO = 1;
  const ESP = [{ tipo: "llorona", k: 2, estados: rep.claves.llorona, nombre: "La Llorona" }, { tipo: "juan", k: 3, estados: rep.claves.juan, nombre: "Juan Machete" }];
  const cuadroEn = (t) => Math.max(0, Math.min(Q.length - 1, Math.round(t / paso)));
  const sala = (k) => casa.salas[k] || { nombre: "", tipo: "sala", x0: 0, y0: 0, x1: 1, y1: 1 };
  const piso = (cx, cy) => cx >= 0 && cy >= 0 && cx < casa.ancho && cy < casa.alto && casa.rejilla[cy][cx] !== "#";
  const fin = Q[Q.length - 1][0];
  const candidatas = [];

  // Tramos seguidos de cuadros que cumplen una condición (se toleran huecos cortos).
  function tramos(cumple, hueco, desde, hasta) {
    const lista = [];
    let ini = -1, ult = -1;
    for (let i = desde || 0; i <= (hasta === undefined ? Q.length - 1 : hasta); i++) {
      if (cumple(Q[i], i)) { if (ini < 0) ini = i; ult = i; }
      else if (ini >= 0 && i - ult > hueco) { lista.push([ini, ult]); ini = -1; }
    }
    if (ini >= 0) lista.push([ini, ult]);
    return lista;
  }
  // De un tramo, el trozo más largo en que el explorador sigue en la misma sala.
  function mismaSala(a, b, e) {
    let mejor = [a, a], ini = a;
    for (let i = a + 1; i <= b + 1; i++) {
      if (i > b || Q[i][1][e][4] !== Q[ini][1][e][4]) { if (i - 1 - ini > mejor[1] - mejor[0]) mejor = [ini, i - 1]; ini = i; }
    }
    return mejor;
  }
  const recorte = (a, b, maximo) => (b - a > maximo ? [a, a + maximo] : [a, b]);      // en cuadros
  const hayEvento = (tipo, quien, espanto, de, a) => EV.some((v) => v.tipo === tipo && (quien === null || v.quien === quien) && (espanto === null || v.espanto === espanto) && v.t >= de && v.t <= a);

  for (const S of ESP) {
    const sp = (q) => q[S.k];
    const nombreEstado = (q) => S.estados[sp(q)[3]];
    const cazando = (q) => { const n = nombreEstado(q); return n === "persigue" || n === "caza"; };

    for (let e = 0; e < nE; e++) {
      const id = EX[e].id, ex = (q) => q[1][e];
      const tras = (q) => cazando(q) && sp(q)[5] === e;

      // 3 PERSECUCIÓN: el espanto va tras este explorador, que está libre y moviéndose, a 7 casillas o menos.
      for (const [a, b] of tramos((q) => tras(q) && ex(q)[3] === LIBRE && ex(q)[2] > 0 && dist(ex(q)[0], ex(q)[1], sp(q)[0], sp(q)[1]) <= 7, 10)) {
        if ((b - a) * paso < 2) continue;
        let [c, d] = mismaSala(a, b, e);
        if ((d - c) * paso < 2) continue;
        [c, d] = recorte(c, d, Math.round(8 / paso));
        let cerca = 99, corre = 0;
        for (let i = c; i <= d; i++) { cerca = Math.min(cerca, dist(ex(Q[i])[0], ex(Q[i])[1], sp(Q[i])[0], sp(Q[i])[1])); if (ex(Q[i])[2] === 3) corre++; }
        const t1 = Q[b][0], atrapado = hayEvento("atrapado", id, S.tipo, t1 - 0.5, t1 + 6), sale = hayEvento("escapa", id, null, t1 - 0.5, t1 + 4), seEsconde = hayEvento("se_esconde", id, null, t1 - 1, t1 + 3);
        candidatas.push({ tipo: 3, de: Q[c][0], a: Q[d][0], e: [e], S, sala: ex(Q[c])[4],
          interes: 6 + Math.min(3, (b - a) * paso / 3) + (cerca < 2 ? 2 : 0) + (corre > (d - c) / 2 ? 1 : 0) + (atrapado || sale ? 1 : 0),
          nota: `${S.nombre} persigue a ${id} (${r2((b - a) * paso)} s en total; lo tuvo a ${r2(cerca)} casillas)` + (atrapado ? ": lo atrapa" : sale ? ": sale por el portón" : seEsconde ? ": se esconde" : ": se le escapa") });
      }

      // 5 ESCONDIDO: el explorador metido en su escondite y el espanto a 3,5 casillas o menos.
      for (const [a, b] of tramos((q) => ex(q)[3] === ESCONDIDO && dist(ex(q)[0], ex(q)[1], sp(q)[0], sp(q)[1]) <= 3.5, 5)) {
        if ((b - a) * paso < 2) continue;
        let cerca = 99, ic = a;
        for (let i = a; i <= b; i++) { const dd = dist(ex(Q[i])[0], ex(Q[i])[1], sp(Q[i])[0], sp(Q[i])[1]); if (dd < cerca) { cerca = dd; ic = i; } }
        let c = Math.max(0, a - Math.round(1 / paso)), d;
        while (c < a && ex(Q[c])[3] !== ESCONDIDO) c++;                                 // la toma empieza con él ya adentro
        [c, d] = recorte(c, b, Math.round(8 / paso));
        const t1 = Q[b][0], atrapado = hayEvento("atrapado", id, null, Q[a][0], t1 + 2), sale = hayEvento("sale_escondite", id, null, Q[a][0], t1 + 1.5);
        const h = casa.escondites.find((x) => Math.abs(x.x - ex(Q[a])[0]) < 0.01 && Math.abs(x.y - ex(Q[a])[1]) < 0.01);
        const donde = !h ? "en su escondite" : /^(el|la) /.test(h.nombre) ? "en " + h.nombre : h.nombre;       // «en el baúl», «tras los costales»
        candidatas.push({ tipo: 5, de: Q[c][0], a: Q[d][0], e: [e], S, sala: ex(Q[a])[4], centro: Math.min(ic, d), escondite: h ? h.nombre : null,
          interes: 6 + (cerca < 1.5 ? 2 : 0) + (atrapado ? 1 : 0) + (sale && !atrapado ? 1 : 0) + (linea(ex(Q[ic])[0], ex(Q[ic])[1], sp(Q[ic])[0], sp(Q[ic])[1]) ? 1 : 0),
          nota: `${id} escondido ${donde} y ${S.nombre} pasa a ${r2(cerca)} ${r2(cerca) === 1 ? "casilla" : "casillas"}` + (atrapado ? ": lo encuentra" : sale ? ": sale del escondite" : ": no lo encuentra") });
      }

      // 2 SUSTO: el espanto APARECE a 4,5 casillas o menos y un segundo antes no estaba a la vista (o estaba lejos).
      // No vale si el espanto está en pausa (acaba de atrapar a otro: no «aparece», está parado).
      let ultimoSusto = -100;
      const atras = Math.round(1 / paso);
      for (let i = atras; i < Q.length; i++) {
        const q = Q[i], p = Q[i - atras];
        if (ex(q)[3] !== LIBRE || q[0] - ultimoSusto < 8 || nombreEstado(q) === "pausa") continue;
        const d1 = dist(ex(q)[0], ex(q)[1], sp(q)[0], sp(q)[1]);
        if (d1 > 4.5 || !linea(ex(q)[0], ex(q)[1], sp(q)[0], sp(q)[1])) continue;
        const d0 = dist(ex(p)[0], ex(p)[1], sp(p)[0], sp(p)[1]);
        if (d0 <= 6 && linea(ex(p)[0], ex(p)[1], sp(p)[0], sp(p)[1]) && ex(p)[3] === LIBRE) continue;      // ya lo venía viendo
        ultimoSusto = q[0];
        const de = Math.max(0, r2(q[0] - 1.5)), a = Math.min(fin, r2(q[0] + 2));
        // «Va por él» se decide con el ESTADO del espanto en los cuadros de la toma (no con un suceso suelto).
        let sigue = hayEvento("atrapado", id, S.tipo, q[0], q[0] + 5);
        for (let j = cuadroEn(de); j <= cuadroEn(a) && !sigue; j++) if (tras(Q[j])) sigue = true;
        candidatas.push({ tipo: 2, de, a, e: [e], S, sala: ex(q)[4], centro: i,
          interes: 7 + (d1 < 3 ? 1 : 0) + (sigue ? 1 : 0) + (d0 > 6 || !linea(ex(p)[0], ex(p)[1], sp(p)[0], sp(p)[1]) ? 0.5 : 0),
          nota: `${S.nombre} le aparece a ${id} a ${r2(d1)} casillas` + (sigue ? " y va por él" : " (no lo ha detectado)") });
      }

      // 1 ANTICIPACIÓN: el explorador camina y el espanto está a la vista, lejos (4,5 a 12 casillas), sin ir tras él.
      for (const [a, b] of tramos((q) => {
        if (ex(q)[3] !== LIBRE || ex(q)[2] === 0 || tras(q)) return false;
        const dd = dist(ex(q)[0], ex(q)[1], sp(q)[0], sp(q)[1]);
        return dd >= 4.5 && dd <= 12 && linea(ex(q)[0], ex(q)[1], sp(q)[0], sp(q)[1]);
      }, 3)) {
        if ((b - a) * paso < 2) continue;
        let [c, d] = mismaSala(a, b, e);
        if ((d - c) * paso < 2) continue;
        [c, d] = recorte(c, d, Math.round(6 / paso));
        // Los demás exploradores que van con él (a 3 casillas o menos durante la toma). El primero es quien origina la toma.
        const grupo = [e];
        const medio = Q[(c + d) >> 1];
        for (let k = 0; k < nE; k++) if (k !== e && medio[1][k][3] === LIBRE && dist(medio[1][k][0], medio[1][k][1], ex(medio)[0], ex(medio)[1]) <= 3) grupo.push(k);
        const t1 = Q[d][0];
        let luego = hayEvento("atrapado", id, S.tipo, t1, t1 + 8);
        for (let j = d; j <= Math.min(Q.length - 1, d + Math.round(6 / paso)) && !luego; j++) if (tras(Q[j])) luego = true;
        const nombres = grupo.slice().sort((x, y) => x - y).map((k) => EX[k].id).join(", ");
        candidatas.push({ tipo: 1, de: Q[c][0], a: Q[d][0], e: grupo, S, sala: ex(Q[c])[4],
          interes: 4 + (grupo.length > 1 ? 1 : 0) + (luego ? 2 : 0) + (sala(ex(Q[c])[4]).tipo === "pasillo" ? 1 : 0),
          nota: `${nombres} ${grupo.length > 1 ? "avanzan" : "avanza"} y ${S.nombre} está al fondo` + (luego ? (grupo.length > 1 ? ": enseguida los detecta" : ": enseguida lo detecta") : (grupo.length > 1 ? ": no los detecta" : ": no lo detecta")) });
      }
    }
  }

  // 4 CAPTURA: una por cada atrapado. Empieza donde el espanto entra en la vista del explorador (hasta 4 s antes: lo de
  // más atrás es de la toma de persecución) y después se ajusta a lo que ve la cámara; no pisa la captura anterior
  // del mismo espanto.
  const finCaptura = {};
  for (const v of EV) {
    if (v.tipo !== "atrapado") continue;
    const e = idx(v.quien), S = ESP.find((s) => s.tipo === v.espanto), fc = cuadroEn(v.t), q = Q[fc];
    const aLaVista = (qq) => { const x = qq[1][e], s = qq[S.k]; return x[3] <= ESCONDIDO && dist(x[0], x[1], s[0], s[1]) <= 9 && linea(x[0], x[1], s[0], s[1]); };
    const previa = finCaptura[S.tipo] === undefined ? 0 : finCaptura[S.tipo];
    const minimo = Math.max(0, v.t - 4, Math.min(previa, v.t - 2));
    let i = Math.max(0, fc - 1);
    while (i > cuadroEn(minimo) && aLaVista(Q[i - 1])) i--;
    const de = Math.max(0, minimo, Math.min(Q[i][0], r2(v.t - 2)));
    const a = Math.min(fin, r2(v.t + 1.5));
    finCaptura[S.tipo] = a;
    let venia = false;
    for (let j = cuadroEn(v.t - 6); j < fc && !venia; j++) { const st = S.estados[Q[j][S.k][3]]; if ((st === "persigue" || st === "caza") && Q[j][S.k][5] === e) venia = true; }
    candidatas.push({ tipo: 4, de, a, e: [e], S, sala: q[1][e][4], punto: { x: v.x, y: v.y }, centro: Math.max(0, fc - 1), fija: true,
      interes: 10 + (v.conLlave ? 2 : 0) + (v.escondido ? 1 : 0) + (venia ? 0.5 : 0),
      nota: `${S.nombre} atrapa a ${v.quien} en ${v.sala}` + (v.escondido ? " (estaba escondido)" : venia ? " (venía tras él)" : " (se lo encontró de frente)") + (v.conLlave ? ": la llave cae al piso" : "") });
  }

  // 6 SALIDA: una por cada explorador que sale por el portón. Si hay un espanto cerca y a la vista, entra en la toma.
  for (const v of EV) {
    if (v.tipo !== "escapa") continue;
    const e = idx(v.quien), fc = cuadroEn(v.t), q = Q[Math.max(0, fc - 1)], x = q[1][e];
    let S = null, cerca = 8;
    for (const s of ESP) { const p = q[s.k], d = dist(x[0], x[1], p[0], p[1]); if (d <= cerca && linea(x[0], x[1], p[0], p[1])) { cerca = d; S = s; } }
    const alFinal = v.t >= rep.duracionNoche - 30;
    candidatas.push({ tipo: 6, de: Math.max(0, r2(v.t - 4)), a: Math.min(fin, r2(v.t + 1.5)), e: [e], S, sala: casa.salas.findIndex((s) => s.nombre === casa.porton.sala), punto: { x: casa.porton.x, y: casa.porton.y },
      centro: Math.max(0, fc - 1), fija: true, interes: 9 + (S ? 2 : 0) + (alFinal ? 1 : 0),
      nota: `${v.quien} sale por el portón con su llave (${v.puntos} puntos)` + (S ? `, con ${S.nombre} a ${r2(cerca)} casillas` : "") + (alFinal ? ", sobre la hora" : "") });
  }

  // --- Cámara sugerida ---------------------------------------------------------------------------------------------
  const camarasDeSala = {};
  function camarasDe(k) {                                  // todas las posiciones de cámara de una sala
    if (camarasDeSala[k]) return camarasDeSala[k];
    const s = sala(k), lista = [];
    const pon = (tipo, lado, cx, cy) => { if (piso(cx, cy) && !lista.some((c) => c.cx === cx && c.cy === cy)) lista.push({ tipo, lado, cx, cy, x: cx + 0.5, y: cy + 0.5, sala: k }); };
    if (s.tipo === "pasillo") {
      if (s.x1 - s.x0 >= s.y1 - s.y0) for (let cx = s.x0; cx < s.x1; cx++) pon(cx === s.x0 || cx === s.x1 - 1 ? "extremo" : "pasillo", cx === s.x0 ? "oeste" : cx === s.x1 - 1 ? "este" : "", cx, s.y0);
      else for (let cy = s.y0; cy < s.y1; cy++) pon(cy === s.y0 || cy === s.y1 - 1 ? "extremo" : "pasillo", cy === s.y0 ? "norte" : cy === s.y1 - 1 ? "sur" : "", s.x0, cy);
    } else {
      const X = [s.x0, (s.x0 + s.x1 - 1) >> 1, s.x1 - 1], Y = [s.y0, (s.y0 + s.y1 - 1) >> 1, s.y1 - 1];
      if (s.x1 - s.x0 > 8) X.push((3 * s.x0 + s.x1 - 1) >> 2, (s.x0 + 3 * (s.x1 - 1)) >> 2);          // lados largos (el patio): también a un cuarto y a tres cuartos
      pon("esquina", "noroeste", s.x0, s.y0); pon("esquina", "noreste", s.x1 - 1, s.y0); pon("esquina", "suroeste", s.x0, s.y1 - 1); pon("esquina", "sureste", s.x1 - 1, s.y1 - 1);
      for (const x of X) { pon("lado", "norte", x, s.y0); pon("lado", "sur", x, s.y1 - 1); }
      pon("lado", "oeste", s.x0, Y[1]); pon("lado", "este", s.x1 - 1, Y[1]);
    }
    for (const p of casa.puertas) if (p.une.indexOf(s.nombre) >= 0) pon("puerta", `(${p.une.join(" / ")})`, Math.floor(p.x), Math.floor(p.y));
    return (camarasDeSala[k] = lista);
  }
  // El tramo seguido más largo (tolerando huecos) de una lista de sí/no; si se da «clave», el tramo debe contenerla.
  function tramoMasLargo(ok, hueco, clave) {
    let mejor = null, ini = -1, ult = -1;
    const cierra = () => { if (ini >= 0 && (clave === undefined || (ini <= clave && clave <= ult)) && (!mejor || ult - ini > mejor[1] - mejor[0])) mejor = [ini, ult]; ini = -1; };
    for (let i = 0; i < ok.length; i++) { if (ok[i]) { if (ini < 0) ini = i; ult = i; } else if (ini >= 0 && i - ult > hueco) cierra(); }
    cierra();
    return mejor;
  }
  // La mejor cámara para una candidata entre los cuadros ia e ib, y el tramo de la toma que esa cámara ve bien.
  //  · anticipación, persecución y escondido: el tramo seguido más largo en que ve al explorador Y al espanto (2 s o más);
  //  · susto: la toma entera, viendo al explorador el 70 % o más y al espanto desde que aparece;
  //  · captura y salida (no se descartan): desde donde empieza a verlos de seguido hasta el final.
  // Devuelve { de, a, cam } o null si ninguna cámara sirve.
  function preparar(c, de, a) {
    const ia = cuadroEn(de), ib = cuadroEn(a), n = ib - ia + 1, e0 = c.e[0], dosSeg = Math.round(2 / paso);
    if (n - 1 < dosSeg && !c.fija) return null;
    const clave = c.centro !== undefined ? Math.max(0, Math.min(n - 1, c.centro - ia)) : undefined;
    const veces = {};                                       // salas por donde pasan (al menos el 15 % de los cuadros)
    for (let i = ia; i <= ib; i++) { const k1 = Q[i][1][e0][4]; veces[k1] = (veces[k1] || 0) + 1; if (c.S) { const k2 = Q[i][c.S.k][4]; veces[k2] = (veces[k2] || 0) + 1; } }
    const salas = Object.keys(veces).map(Number).filter((k) => k >= 0 && (veces[k] >= 0.15 * n || k === c.sala)).sort((x, y) => x - y);
    if (c.sala >= 0 && salas.indexOf(c.sala) < 0) salas.push(c.sala);
    let mejor = null, vm = -1e9;
    const ve = new Uint8Array(n), vs = new Uint8Array(n), ambos = new Uint8Array(n);
    for (const k of salas) for (const cam of camarasDe(k)) {
      for (let i = 0; i < n; i++) {
        const x = Q[ia + i][1][e0], s = c.S ? Q[ia + i][c.S.k] : null;
        ve[i] = linea(cam.x, cam.y, x[0], x[1]) ? 1 : 0; vs[i] = !s || linea(cam.x, cam.y, s[0], s[1]) ? 1 : 0; ambos[i] = ve[i] & vs[i];
        if (c.tipo === 1 && ambos[i] && !linea(x[0], x[1], s[0], s[1])) ambos[i] = 0;      // anticipación: además, el explorador tiene al espanto a la vista
      }
      let ja, jb, pobre = false;
      if (c.fija) {                                          // hacia atrás desde el instante clave, mientras vea a los dos
        jb = n - 1; ja = clave;
        while (ja > 0 && (ambos[ja - 1] || (ja > 1 && ambos[ja - 2]))) ja--;
        if (!ambos[clave] || clave - ja < Math.round(0.5 / paso)) { pobre = true; ja = Math.max(0, clave - dosSeg); }
      } else if (c.tipo === 2) {
        ja = 0; jb = n - 1;
        let s1 = 0, s2 = 0; for (let i = 0; i < n; i++) { s1 += ve[i]; if (i >= clave) s2 += vs[i]; }
        if (s1 < VE_EXPLORADOR * n || s2 < 0.9 * (n - clave)) continue;
      } else {
        const t = tramoMasLargo(ambos, c.tipo === 5 ? 10 : 3, c.tipo === 5 ? clave : undefined);      // escondido: el espanto puede taparse un segundo al pasar
        if (!t || t[1] - t[0] < dosSeg) continue;
        [ja, jb] = t;
      }
      let dmin = 99, dsum = 0, s1 = 0, s2 = 0;
      for (let i = ja; i <= jb; i++) { const x = Q[ia + i][1][e0], d = dist(cam.x, cam.y, x[0], x[1]); if (d < dmin) dmin = d; dsum += d; s1 += ve[i]; s2 += vs[i]; }
      if (dmin < CAMARA_MINIMA) continue;                                               // encima del explorador: no sirve
      const m = jb - ja + 1;
      if (!c.fija && c.tipo !== 2 && (s1 < VE_EXPLORADOR * m || s2 < VE_ESPANTO * m)) continue;      // un tramo lleno de huecos no vale
      const qm = Q[ia + (clave !== undefined && clave >= ja && clave <= jb ? clave : (ja + jb) >> 1)];
      const ex = qm[1][e0], sp = c.S ? qm[c.S.k] : null;
      const mira = sp ? { x: r2((ex[0] + sp[0]) / 2), y: r2((ex[1] + sp[1]) / 2) } : c.punto ? { x: r2((ex[0] + c.punto.x) / 2), y: r2((ex[1] + c.punto.y) / 2) } : { x: ex[0], y: ex[1] };
      const dE = dist(cam.x, cam.y, ex[0], ex[1]), dS = sp ? dist(cam.x, cam.y, sp[0], sp[1]) : dE;
      let gusto;
      if (c.tipo === 1 || c.tipo === 2 || c.tipo === 5) gusto = 0.4 * Math.max(-1, Math.min(1, (dS - dE) / 6));     // el explorador (o el escondite) en primer plano; el espanto al fondo
      else if (c.tipo === 3) {                                                                                      // lo más de perfil que se pueda
        const mx = Q[ia + jb][1][e0][0] - Q[ia + ja][1][e0][0], my = Q[ia + jb][1][e0][1] - Q[ia + ja][1][e0][1], vx = mira.x - cam.x, vy = mira.y - cam.y;
        gusto = 0.4 * (1 - Math.abs((mx * vx + my * vy) / (Math.sqrt((mx * mx + my * my) * (vx * vx + vy * vy)) || 1)));
      } else gusto = -0.1 * Math.abs(dist(cam.x, cam.y, c.punto.x, c.punto.y) - (c.tipo === 4 ? 4 : 3));               // a unas 4 casillas de la captura; a 3 del portón
      const media = dsum / m;
      const v = 2 * Math.min(1, (m - 1) / Math.max(1, Math.min(n - 1, Math.round(8 / paso)))) + (s1 + s2) / (2 * m) + gusto - (media > 9 ? 0.15 * (media - 9) : 0) - (dmin < CAMARA_CERCA ? 1 : 0) - (pobre ? 3 : 0);
      if (v > vm + 1e-12) { vm = v; mejor = { cam, ja, jb, ve: s1 / m, vs: s2 / m, dE, mira }; }
    }
    if (!mejor) {
      if (!c.fija) return null;
      // (no debería pasar) todas las cámaras quedan encima del explorador: la más lejana de la sala
      const x = Q[ia + clave][1][e0];
      const k = camarasDe(c.sala >= 0 ? c.sala : 0).slice().sort((p, r) => dist(r.x, r.y, x[0], x[1]) - dist(p.x, p.y, x[0], x[1]))[0];
      mejor = { cam: k, ja: Math.max(0, clave - dosSeg), jb: n - 1, ve: 0, vs: 0, dE: dist(k.x, k.y, x[0], x[1]), mira: { x: x[0], y: x[1] } };
    }
    const k = mejor.cam, s = sala(k.sala);
    let lado = k.lado;
    if (!lado) lado = s.x1 - s.x0 >= s.y1 - s.y0 ? (k.x < mejor.mira.x ? "al oeste de la acción" : "al este de la acción") : (k.y < mejor.mira.y ? "al norte de la acción" : "al sur de la acción");
    const porque = c.tipo === 1 || c.tipo === 2 ? "detrás de los exploradores, con el espanto al fondo" : c.tipo === 5 ? "con el escondite en primer plano y el espanto pasando por detrás"
      : c.tipo === 4 ? "cerca del punto de la captura, viendo a los dos" : c.tipo === 6 ? "viendo el portón" : "la que ve la carrera más de costado";
    return { de: Q[ia + mejor.ja][0], a: Q[ia + mejor.jb][0],
      cam: { tipo: k.tipo, lado, sala: s.nombre, x: r2(k.x), y: r2(k.y), origen: EX[e0].id, mira: mejor.mira, distancia: r2(mejor.dE), veExplorador: Math.round(100 * mejor.ve), veEspanto: c.S ? Math.round(100 * mejor.vs) : null, porque, _k: k } };
  }

  // --- Elección: primero las de más interés; dos tomas de la misma sala o con la misma gente no se pisan más de 1 s --
  const TOPE = { 1: 4, 2: 4, 3: 6, 5: 4 };                 // para que la lista no se llene de un solo tipo
  candidatas.sort((x, y) => y.interes - x.interes || x.de - y.de || x.tipo - y.tipo || x.e[0] - y.e[0]);
  const elegidas = [];
  const llevo = (tipo) => elegidas.filter((g) => g.tipo === tipo).length;
  const comparten = (c, g) => g.sala === c.sala || g.e.some((k) => c.e.indexOf(k) >= 0);
  // Ajusta el tramo de una candidata para que no pise a las ya elegidas; null si no queda sitio.
  function ajustar(c) {
    let de = c.de, a = c.a;
    for (let vuelta = 0; vuelta < 4; vuelta++) {
      let cambio = false;
      for (const g of elegidas) {
        if (!comparten(c, g) || Math.min(a, g.a) - Math.max(de, g.de) <= 1) continue;
        if (c.fija) continue;                                                           // capturas y salidas: van como son
        if (g.de - de >= 2 && (c.centro === undefined || Q[c.centro][0] <= g.de)) a = g.de;                    // termina donde empieza la otra
        else if (a - g.a >= 2 && (c.centro === undefined || Q[c.centro][0] >= g.a)) de = g.a;                  // o empieza donde la otra termina
        else return null;
        cambio = true;
      }
      if (!cambio) break;
    }
    if (elegidas.some((g) => g.tipo === c.tipo && g.S === c.S && Math.min(a, g.a) - Math.max(de, g.de) > 0.5 * (a - de) && g.e.some((k) => c.e.indexOf(k) >= 0))) return null;
    return a - de >= 2 || c.fija ? { de, a } : null;
  }
  function intenta(c) {
    if (elegidas.includes(c)) return false;
    const t = ajustar(c);
    if (!t) return false;
    const p = preparar(c, t.de, t.a);
    if (!p) return false;
    c.de = p.de; c.a = p.a; c.camara = p.cam;
    if (!c.fija) {                                          // la sala de la toma: donde más está el explorador en el tramo final
      const v = {}; for (let i = cuadroEn(c.de); i <= cuadroEn(c.a); i++) { const k = Q[i][1][c.e[0]][4]; v[k] = (v[k] || 0) + 1; }
      c.sala = Number(Object.keys(v).sort((x, y) => v[y] - v[x] || x - y)[0]);
    }
    elegidas.push(c);
    return true;
  }
  for (const c of candidatas) if (c.fija) intenta(c);                                   // capturas y salidas van siempre
  for (const tipo of [3, 2, 5, 1]) for (const c of candidatas) if (c.tipo === tipo && intenta(c)) break;    // al menos una de cada tipo si la hay
  for (const c of candidatas) {
    if (elegidas.length >= MAXIMO) break;
    if (!c.fija && llevo(c.tipo) < TOPE[c.tipo]) intenta(c);
  }
  elegidas.sort((x, y) => x.de - y.de || x.tipo - y.tipo || x.e[0] - y.e[0]);

  function figura(k, c, rol) {                             // de dónde a dónde se mueve una figura durante la toma
    const q0 = Q[cuadroEn(c.de)], q1 = Q[cuadroEn(c.a)];
    if (rol === "espanto") {
      const a = q0[c.S.k], b = q1[c.S.k];
      return { quien: c.S.tipo, de: [a[0], a[1]], a: [b[0], b[1]], estado: [c.S.estados[a[3]], c.S.estados[b[3]]], angulo: [a[2], b[2]] };
    }
    const a = q0[1][k], b = q1[1][k];
    const modos = {};
    for (let i = cuadroEn(c.de); i <= cuadroEn(c.a); i++) { const m = rep.claves.modos[Q[i][1][k][2]]; modos[m] = (modos[m] || 0) + 1; }
    const modo = Object.keys(modos).sort((x, y) => modos[y] - modos[x] || (x < y ? -1 : 1))[0];
    return { quien: EX[k].id, de: [a[0], a[1]], a: [b[0], b[1]], modo, estado: [rep.claves.estados[a[3]], rep.claves.estados[b[3]]], conLlave: !!(a[5] || b[5]) };
  }

  const tomas = elegidas.map((c, n) => {
    const s = sala(c.sala), cam = Object.assign({}, c.camara), k = cam._k;
    delete cam._k;
    if (c.tipo === 3 && sala(k.sala).tipo === "pasillo") {                               // por un pasillo, el perfil solo se ve desde el costado
      const p = sala(k.sala), horizontal = p.x1 - p.x0 >= p.y1 - p.y0;
      cam.lateral = horizontal ? { tipo: "lateral", lado: "sur", x: cam.mira.x, y: r2(p.y1 + 2.5), mira: cam.mira } : { tipo: "lateral", lado: "este", x: r2(p.x1 + 2.5), y: cam.mira.y, mira: cam.mira };
      cam.lateral.nota = "de perfil: cámara fuera del pasillo, quitando la pared de ese lado";
    }
    // La sala del espanto durante la toma (la más frecuente), por si no es la del explorador.
    let salaEspanto;
    if (c.S) { const v = {}; for (let i = cuadroEn(c.de); i <= cuadroEn(c.a); i++) { const kk = Q[i][c.S.k][4]; v[kk] = (v[kk] || 0) + 1; } salaEspanto = sala(Number(Object.keys(v).sort((x, y) => v[y] - v[x] || x - y)[0])).nombre; }
    return { n: n + 1, tipo: c.tipo, nombre: TIPOS[c.tipo - 1], sala: s.nombre, tipoDeSala: s.tipo, de: r2(c.de), a: r2(c.a), duracion: r2(c.a - c.de),
      quienes: c.e.slice().sort((x, y) => x - y).map((k2) => EX[k2].id), espanto: c.S ? c.S.tipo : null, salaEspanto, escondite: c.escondite || undefined, interes: r2(c.interes), nota: c.nota,
      camara: cam, figuras: c.e.slice().sort((x, y) => x - y).map((k2) => figura(k2, c, "explorador")).concat(c.S ? [figura(0, c, "espanto")] : []) };
  });
  for (const t of tomas) t.simultaneaCon = tomas.filter((u) => u !== t && Math.min(t.a, u.a) - Math.max(t.de, u.de) > 0.5).map((u) => u.n);
  // Tiempo de pantalla sin contar dos veces lo simultáneo.
  const marca = new Uint8Array(Q.length);
  for (const t of tomas) for (let i = cuadroEn(t.de); i < cuadroEn(t.a); i++) marca[i] = 1;
  let pantalla = 0; for (let i = 0; i < marca.length; i++) pantalla += marca[i];

  // Momentos de la historia que no son una toma (para la narración y los rótulos). Las llaves llevan un inserto
  // sugerido de 2 s (plano corto de la llave) con su cámara.
  const momentos = EV.filter((v) => ["toma_llave", "llave_cae", "escapa", "se_esconde", "madrugada", "amanece", "fin"].indexOf(v.tipo) >= 0)
    .map((v) => {
      const m = { t: v.t, tipo: v.tipo };
      for (const k of ["quien", "sala", "escondite", "puntos", "libres"]) if (v[k] !== undefined) m[k] = v[k];
      if (v.tipo === "toma_llave" || v.tipo === "llave_cae") {
        const e = idx(v.quien), fc = cuadroEn(v.t), ia = Math.max(0, fc - Math.round(1 / paso)), ib = Math.min(Q.length - 1, fc + Math.round(1 / paso));
        const p = preparar({ tipo: 6, fija: true, e: [e], S: null, sala: Q[fc][1][e][4], punto: { x: v.x, y: v.y }, centro: fc }, Q[ia][0], Q[ib][0]);
        if (p) { delete p.cam._k; p.cam.porque = "plano corto de la llave"; m.inserto = { de: p.de, a: p.a, camara: p.cam }; }
      }
      return m;
    });
  const cuenta = {};
  for (const t of tomas) cuenta[t.nombre] = (cuenta[t.nombre] || 0) + 1;
  const posibles = {};
  for (const c of candidatas) posibles[TIPOS[c.tipo - 1]] = (posibles[TIPOS[c.tipo - 1]] || 0) + 1;
  return { version: rep.version, semilla: rep.semilla, casa: rep.casa, duracion: fin, exploradores: rep.resumen.exploradores.map((e) => ({ id: e.id, resultado: e.resultado, t: e.t, por: e.por, puntos: e.puntos })),
    llaves: rep.llaves, tiposDeToma: TIPOS.map((t, i) => `${i + 1} ${t}`), candidatas: posibles, elegidas: cuenta, pantalla: r2(pantalla * paso),
    montaje: "n es el orden de montaje sugerido (por inicio). Las tomas con simultaneaCon pasan a la vez en otra sala: montaje paralelo.", tomas, momentos };
}

function jugar(semilla) {
  const P = require("./personajes.js");
  const tontos = P.cargar();
  M.blindar();
  const reparto = M.calendario(tontos.length, semilla);
  const noche = new M.Noche(reparto.map((r) => Object.assign({}, tontos[r.cual], { entrada: r.entrada })), { semilla });
  noche.jugarCompleta();
  return noche.repeticion();
}

module.exports = { dirigir, jugar, hacerLinea, TIPOS, TIPOS_DE_CAMARA, VE_ESPANTO, VE_EXPLORADOR, CAMARA_CERCA, CAMARA_MINIMA };

if (require.main === module) {
  const arg = (nombre, defecto) => { const i = process.argv.indexOf("--" + nombre); return i >= 0 ? Number(process.argv[i + 1]) : defecto; };
  const semilla = arg("semilla", 1);
  const guion = dirigir(jugar(semilla), CASAS.casona, { maximo: arg("maximo", 18) });
  console.log(`Noche ${semilla}: ` + guion.exploradores.map((e) => `${e.id} ${e.resultado}${e.por ? " (" + e.por + ")" : ""}${e.t !== null && e.resultado !== "amanecer" ? " a los " + Math.round(e.t) + " s" : ""}`).join(" · "));
  console.log(`Tomas posibles: ${JSON.stringify(guion.candidatas)} → elegidas ${guion.tomas.length}: ${JSON.stringify(guion.elegidas)} · ${guion.pantalla} s de pantalla sin repetir`);
  for (const t of guion.tomas)
    console.log(`${String(t.n).padStart(3)}  ${String(t.de.toFixed(1)).padStart(6)}–${String(t.a.toFixed(1)).padEnd(6)} ${(t.tipo + " " + t.nombre).padEnd(15)} ${t.sala.padEnd(24)} cámara ${(t.camara.tipo + " " + t.camara.lado).padEnd(30)} ve ${String(t.camara.veExplorador).padStart(3)} %/${String(t.camara.veEspanto === null ? "–" : t.camara.veEspanto).padStart(3)} %  ${t.nota}` + (t.simultaneaCon.length ? ` [a la vez que ${t.simultaneaCon.join(", ")}]` : ""));
  if (!process.argv.includes("--ensayo")) {
    const archivo = path.join(__dirname, `tomas_${semilla}.json`);
    fs.writeFileSync(archivo, JSON.stringify(guion, null, 1) + "\n");
    console.log("Escrito " + archivo);
  }
}
