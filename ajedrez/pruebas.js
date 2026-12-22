// Pruebas del torneo de ajedrez (video 22). `node pruebas.js` → cada línea OK o FALLA; sale con 1 si algo falla.
"use strict";
const A = require("./ajedrez.js");
let fallas = 0, total = 0;
function ok(cond, texto) { total++; if (!cond) fallas++; console.log((cond ? "  OK    " : "  FALLA ") + texto); }

// 1) PERFT: el número de posiciones a N jugadas, contra los valores publicados (chessprogramming.org/Perft_Results).
const PERFT = [
  [A.INICIAL, [20, 400, 8902, 197281]],
  ["r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1", [48, 2039, 97862]],
  ["8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1", [14, 191, 2812, 43238]],
  ["r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1", [6, 264, 9467]],
  ["rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8", [44, 1486, 62379]],
  ["r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10", [46, 2079, 89890]],
];
console.log("Perft");
for (const [fen, esperados] of PERFT) {
  const p = new A.Posicion(fen);
  const t0 = Date.now(), obtenidos = esperados.map((_, i) => p.perft(i + 1));
  ok(obtenidos.every((n, i) => n === esperados[i]) && p.fen() === fen, `${fen.split(" ")[0].slice(0, 30).padEnd(30)} ${obtenidos.join(" ")} (${Date.now() - t0} ms)`);
}

// 2) Clave de repetición: la incremental coincide con la calculada desde cero en 2.000 jugadas al azar; deshacer todo
// devuelve la posición y la clave originales.
console.log("Claves");
{
  let a = 7; const rnd = () => ((a = (a * 1103515245 + 12345) >>> 0) / 4294967296);
  let malas = 0, hechas = 0;
  for (let partida = 0; partida < 20; partida++) {
    const p = new A.Posicion(), fen0 = p.fen(), h0 = [p.h1, p.h2];
    for (let j = 0; j < 100; j++) {
      const l = p.legales();
      if (!l.length) break;
      p.hacer(l[Math.floor(rnd() * l.length)]); hechas++;
      const h = [p.h1, p.h2]; p.calcularClave();
      if (h[0] !== p.h1 || h[1] !== p.h2) malas++;
      const q = new A.Posicion(p.fen());
      if (q.h1 !== p.h1 || q.h2 !== p.h2) malas++;
    }
    while (p.deshacer());
    if (p.fen() !== fen0 || p.h1 !== h0[0] || p.h2 !== h0[1]) malas++;
  }
  ok(malas === 0, `${hechas} jugadas al azar: clave incremental = clave desde cero = clave desde FEN; deshacer devuelve el inicio (${malas} diferencias)`);
}

// 3) Finales y notación.
console.log("Finales y notación");
{
  const p = new A.Posicion();
  for (const j of ["f2f3", "e7e5", "g2g4", "d8h4"]) p.hacer(p.leer(j));
  ok(p.fin() && p.fin().motivo === "jaque mate" && p.fin().resultado === "0-1", "mate del loco: 0-1 por jaque mate");
  const q = new A.Posicion("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1");
  ok(q.fin() && q.fin().motivo === "rey ahogado", "rey ahogado");
  ok(new A.Posicion("8/8/4k3/8/8/3BK3/8/8 w - - 0 1").fin().motivo === "material insuficiente", "rey y alfil contra rey: material insuficiente");
  ok(new A.Posicion("8/8/4k3/8/8/3BK3/8/8 w - - 0 1").puedeDarMate(0) === false, "rey y alfil no pueden dar mate (bandera = tablas)");
  ok(new A.Posicion("8/8/4k3/8/8/3NK3/8/2N5 w - - 0 1").fin() === null, "dos caballos: la partida sigue");
  const r = new A.Posicion();
  for (const j of ["g1f3", "g8f6", "f3g1", "f6g8", "g1f3", "g8f6", "f3g1", "f6g8"]) r.hacer(r.leer(j));
  ok(r.fin() && r.fin().motivo === "triple repetición", "triple repetición (caballos que van y vuelven)");
  const s = new A.Posicion("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1"), ls = s.legales();
  ok(ls.map((m) => s.san(m, ls)).includes("O-O") && ls.map((m) => s.san(m, ls)).includes("O-O-O"), "enroques en notación: O-O y O-O-O");
  const t = new A.Posicion("1n4k1/P7/8/8/8/8/8/R3K3 w Q - 0 1"), lt = t.legales();
  const sanes = lt.map((m) => t.san(m, lt));
  ok(sanes.includes("a8=Q") && sanes.includes("axb8=N") && sanes.includes("axb8=Q+"), "coronación con y sin captura (a8=Q, axb8=N, axb8=Q+)");
  ok(t.leer("a7a8", lt) === t.leer("a7a8q", lt) && t.leer("a7a8q", lt) >= 0, "una coronación sin letra corona dama");
  ok(t.leer("O-O-O", lt) >= 0 && t.leer("e1c1", lt) === t.leer("O-O-O", lt), "se acepta O-O-O y e1c1");
  const u = new A.Posicion("4k3/8/8/8/8/8/4K3/R6R w - - 0 1"), lu = u.legales();
  ok(lu.map((m) => u.san(m, lu)).includes("Rad1") && lu.map((m) => u.san(m, lu)).includes("Rhd1"), "desambiguación de torres (Rad1, Rhd1)");
  ok(u.leer("Rad1", lu) >= 0 && u.leer("Rd1", lu) < 0, "Rd1 es ambigua: no se acepta");
  ok(new A.Posicion().leer("e2e5") < 0 && new A.Posicion().leer("hola") < 0 && new A.Posicion().leer(42) < 0, "jugadas imposibles o raras: -1");
}

console.log(fallas ? `\n${fallas} de ${total} FALLAN` : `\n${total} de ${total} OK`);
process.exit(fallas ? 1 : 0);
