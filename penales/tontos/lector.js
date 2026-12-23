// LECTOR (jugador de prueba): estudia al rival. De arquero salta hacia donde el rival suele patear (si patea suave,
// espera). De pateador, busca la esquina más lejos de donde el rival suele saltar; si el rival espera, patea fuerte.
const NOMBRE = "Lector";
function datos(tanda) {
  const tiros = [], saltos = []; let esperas = 0, atajadas = 0;
  for (const e of tanda.rivalAntes) {
    if (e.rol === "patear" && e.tiro) tiros.push(e.tiro);
    if (e.rol === "atajar") { if (e.arquero.modo === "saltar") saltos.push(e.arquero); else esperas++; atajadas++; }
  }
  for (const e of tanda.historial) {
    if (e.pateador === "rival" && e.tiro) tiros.push(e.tiro);
    if (e.pateador === "propio") { if (e.arquero.modo === "saltar") saltos.push(e.arquero); else esperas++; atajadas++; }
  }
  return { tiros, saltos, esperas, atajadas };
}
function patear(tanda) {
  const d = datos(tanda);
  const esquinas = [{ x: -2.7, y: 0.4 }, { x: 2.7, y: 0.4 }, { x: -3.1, y: 2.0 }, { x: 3.1, y: 2.0 }];
  if (d.atajadas < 3) { const e = esquinas[Math.floor(Math.random() * 4)]; return { x: e.x, y: e.y, fuerza: 0.8 }; }
  let mejor = esquinas[0], md = -1;
  for (const e of esquinas) {
    let suma = 0;
    for (const s of d.saltos) suma += Math.sqrt((s.x - e.x) ** 2 + (s.y - e.y) ** 2);
    const media = d.saltos.length ? suma / d.saltos.length : 3;
    const v = media + Math.random() * 0.8;               // un poco de azar para no volverse predecible
    if (v > md) { md = v; mejor = e; }
  }
  const fuerza = d.esperas / d.atajadas > 0.4 ? 1 : (mejor.y > 1 ? 0.5 : 0.85);
  return { x: mejor.x, y: mejor.y, fuerza };
}
function atajar(tanda) {
  const d = datos(tanda);
  if (d.tiros.length < 3) return { modo: "saltar", x: Math.random() < 0.5 ? -2.2 : 2.2, y: 1.0 };
  const recientes = d.tiros.slice(-12);
  const suaves = recientes.filter((t) => t.fuerza < 0.3).length;
  if (suaves / recientes.length > 0.5) return { modo: "esperar" };
  // Elige al azar uno de los tiros recientes y salta un poco hacia el centro de ese punto.
  const t = recientes[Math.floor(Math.random() * recientes.length)];
  return { modo: "saltar", x: t.x * 0.9, y: Math.min(2.0, Math.max(0.4, t.y)) };
}
