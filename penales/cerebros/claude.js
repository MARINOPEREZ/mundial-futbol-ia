const NOMBRE = "Claude: el Panenka de Nash";

const XS = [-3.4, -3.15, -2.85, -2.45, -2, -1.4, -0.7, 0, 0.7, 1.4, 2, 2.45, 2.85, 3.15, 3.4];
const YS = [0.11, 0.5, 0.95, 1.45, 1.85, 2.08];
const FS = [0.2, 0.4, 0.55, 0.7, 0.8, 0.9, 1];
const KX = [-3.1, -2.6, -2.1, -1.7, -1.25, -0.8, -0.4, 0, 0.4, 0.8, 1.25, 1.7, 2.1, 2.6, 3.1];
const KY = [0.35, 0.8, 1.15, 1.55, 2];
const N = 64;
let SOL = null;

function limitar(v, a, b) { return Math.max(a, Math.min(b, v)); }
function dentro(x, y) { return Math.abs(x) <= 3.55 && y <= 2.33; }

// Zona que tapa el arquero: [centroX, centroY, radio al cuadrado]
function zona(a, f) {
  const v = 15 + 15 * f;
  let cx = 0, cy = 1, r = 0.7;
  if (a.modo === "esperar") {
    r = 0.7 + 8 * (11 / v - 0.3);
  } else if (a.modo === "saltar") {
    cx = limitar(a.x, -3.66, 3.66);
    cy = limitar(a.y, 0, 2.44);
    const d = Math.hypot(cx, cy - 1);
    r = Math.max(0.5, 1.8 - 0.15 * d - 0.02 * (v - 15));
  }
  return [cx, cy, r * r + 1e-9];
}

function resolver() {
  const tiros = [], saltos = [{ modo: "esperar" }];
  for (const f of FS) for (const x of XS) for (const y of YS) tiros.push({ x: x, y: y, fuerza: f });
  for (const x of KX) for (const y of KY) saltos.push({ modo: "saltar", x: x, y: y });
  const nS = tiros.length, nK = saltos.length;
  const PX = new Float64Array(nS * N), PY = new Float64Array(nS * N);
  const EN = new Uint8Array(nS * N), pin = new Float64Array(nS);
  for (let s = 0; s < nS; s++) {
    const t = tiros[s], R = 0.15 + 0.85 * t.fuerza * t.fuerza;
    for (let i = 0; i < N; i++) {
      const r = R * Math.sqrt((i + 0.5) / N), ang = i * 2.399963;
      const j = s * N + i;
      PX[j] = t.x + r * Math.cos(ang);
      PY[j] = Math.max(0.11, t.y + r * Math.sin(ang));
      if (dentro(PX[j], PY[j])) { EN[j] = 1; pin[s] += 1 / N; }
    }
  }
  SOL = { tiros: tiros, saltos: saltos, nS: nS, nK: nK, PX: PX, PY: PY, EN: EN, pin: pin };

  const M = new Float64Array(nS * nK);
  for (let k = 0; k < nK; k++) {
    const col = columnaGol(saltos[k]);
    for (let s = 0; s < nS; s++) M[s * nK + k] = col[s];
  }

  // Equilibrio por "regret matching+"
  const rS = new Float64Array(nS), rK = new Float64Array(nK);
  const p = new Float64Array(nS).fill(1 / nS), q = new Float64Array(nK).fill(1 / nK);
  const mp = new Float64Array(nS), mq = new Float64Array(nK);
  const u = new Float64Array(nS), c = new Float64Array(nK);
  function normalizar(r, d) {
    let t = 0;
    for (let i = 0; i < r.length; i++) t += r[i];
    for (let i = 0; i < r.length; i++) d[i] = t > 0 ? r[i] / t : 1 / r.length;
  }
  for (let it = 1; it <= 900; it++) {
    let v = 0;
    for (let s = 0; s < nS; s++) {
      let a = 0;
      const b = s * nK;
      for (let k = 0; k < nK; k++) a += M[b + k] * q[k];
      u[s] = a;
      v += p[s] * a;
    }
    for (let s = 0; s < nS; s++) rS[s] = Math.max(0, rS[s] + u[s] - v);
    normalizar(rS, p);
    c.fill(0);
    for (let s = 0; s < nS; s++) {
      if (p[s] === 0) continue;
      const b = s * nK;
      for (let k = 0; k < nK; k++) c[k] += p[s] * M[b + k];
    }
    let w = 0;
    for (let k = 0; k < nK; k++) w += q[k] * c[k];
    for (let k = 0; k < nK; k++) rK[k] = Math.max(0, rK[k] + w - c[k]);
    normalizar(rK, q);
    for (let s = 0; s < nS; s++) mp[s] += it * p[s];
    for (let k = 0; k < nK; k++) mq[k] += it * q[k];
  }
  normalizar(mp, mp);
  normalizar(mq, mq);

  const valorTiro = new Float64Array(nS), valorSalto = new Float64Array(nK);
  for (let s = 0; s < nS; s++) {
    for (let k = 0; k < nK; k++) {
      valorTiro[s] += M[s * nK + k] * mq[k];
      valorSalto[k] += mp[s] * (pin[s] - M[s * nK + k]);
    }
  }
  SOL.p = mp;
  SOL.q = mq;
  SOL.valorTiro = valorTiro;
  SOL.valorSalto = valorSalto;
}

// Probabilidad de gol de cada tiro mío contra una decisión del arquero
function columnaGol(a) {
  const col = new Float64Array(SOL.nS);
  const zonas = FS.map(function (f) { return zona(a, f); });
  const porFuerza = SOL.nS / FS.length;
  for (let s = 0; s < SOL.nS; s++) {
    const z = zonas[Math.floor(s / porFuerza)];
    let goles = 0;
    for (let j = s * N; j < s * N + N; j++) {
      if (!SOL.EN[j]) continue;
      const dx = SOL.PX[j] - z[0], dy = SOL.PY[j] - z[1];
      if (dx * dx + dy * dy > z[2]) goles++;
    }
    col[s] = goles / N;
  }
  return col;
}

// Probabilidad de atajar, con cada decisión mía, un tiro parecido al observado
function columnaAtajada(t) {
  const col = new Float64Array(SOL.nK);
  const f = limitar(t.fuerza, 0, 1);
  const R = 0.1 + 0.5 * f * f, M = 20;
  const puntos = [];
  for (let i = 0; i < M; i++) {
    const r = R * Math.sqrt((i + 0.5) / M), ang = i * 2.399963;
    const x = t.x + r * Math.cos(ang), y = Math.max(0.11, t.y + r * Math.sin(ang));
    if (dentro(x, y)) puntos.push([x, y]);
  }
  for (let k = 0; k < SOL.nK; k++) {
    const z = zona(SOL.saltos[k], f);
    for (const pt of puntos) {
      const dx = pt[0] - z[0], dy = pt[1] - z[1];
      if (dx * dx + dy * dy <= z[2]) col[k] += 1 / M;
    }
  }
  return col;
}

function suave(valores) {
  let max = -Infinity, total = 0;
  for (let i = 0; i < valores.length; i++) if (valores[i] > max) max = valores[i];
  const d = new Float64Array(valores.length);
  for (let i = 0; i < valores.length; i++) {
    d[i] = Math.exp((valores[i] - max) / 0.015);
    total += d[i];
  }
  for (let i = 0; i < d.length; i++) d[i] /= total;
  return d;
}

// Elige el modelo del rival que mejor habría funcionado y decide cuánto fiarse de él
function decidir(obs, siguientes, base, valorBase) {
  const n = base.length, E = 5, previo = 3;
  const sumas = [new Float64Array(n), new Float64Array(n), new Float64Array(n)];
  const pesos = [0, 0, 0];
  const g = [0, 0, 0, 0, 0], g2 = [0, 0, 0, 0, 0];

  function prediccion(e, preds) {
    const col = e < 3 ? sumas[e] : preds[e - 3];
    const peso = e < 3 ? pesos[e] : (col ? 4 : 0);
    const escala = e < 3 || !col ? 1 : 4;
    const v = new Float64Array(n);
    for (let a = 0; a < n; a++) {
      v[a] = ((col ? escala * col[a] : 0) + previo * valorBase[a]) / (peso + previo);
    }
    return suave(v);
  }

  for (const o of obs) {
    let ref = 0;
    for (let a = 0; a < n; a++) ref += base[a] * o.col[a];
    for (let e = 0; e < E; e++) {
      const d = prediccion(e, o.preds);
      let real = 0;
      for (let a = 0; a < n; a++) real += d[a] * o.col[a];
      const gan = (real - ref) * (o.mio ? 2 : 1);
      g[e] += gan;
      g2[e] += gan * gan;
    }
    const w = o.mio ? 2.5 : 1;
    for (let a = 0; a < n; a++) {
      sumas[0][a] += w * o.col[a];
      sumas[1][a] = 0.65 * sumas[1][a] + w * o.col[a];
      if (o.mio) sumas[2][a] += o.col[a];
    }
    pesos[0] += w;
    pesos[1] = 0.65 * pesos[1] + w;
    if (o.mio) pesos[2] += 1;
  }

  let mejor = 0;
  for (let e = 1; e < E; e++) if (g[e] > g[mejor]) mejor = e;
  const z = g[mejor] / Math.sqrt(g2[mejor] + 0.6);
  const lambda = limitar(0.15 + 0.35 * z, 0, 0.92) * Math.min(1, obs.length / 4);
  const d = prediccion(mejor, siguientes);

  let resto = Math.random();
  for (let a = 0; a < n; a++) {
    resto -= (1 - lambda) * base[a] + lambda * d[a];
    if (resto <= 0) return a;
  }
  return n - 1;
}

function penalesDelRival(tanda) {
  const antes = (tanda.rivalAntes || []).map(function (e) {
    return { t: e.tanda, rol: e.rol, tiro: e.tiro, arquero: e.arquero, mio: !!e.contraTi };
  });
  const ahora = (tanda.historial || []).map(function (h) {
    const rol = h.pateador === "rival" ? "patear" : "atajar";
    return { t: "ahora", rol: rol, tiro: h.tiro, arquero: h.arquero, mio: true };
  });
  return antes.concat(ahora);
}

function patear(tanda) {
  try {
    if (!SOL) resolver();
    const obs = [], ultimo = {};
    // Modelos de reacción: el arquero va al último tiro que recibió, o al lado contrario
    function reacciones(t) {
      if (!t) return [null, null];
      return [
        columnaGol({ modo: "saltar", x: t.x, y: t.y }),
        columnaGol({ modo: "saltar", x: -t.x, y: t.y })
      ];
    }
    for (const e of penalesDelRival(tanda)) {
      if (e.rol !== "atajar" || !e.arquero) continue;
      obs.push({ col: columnaGol(e.arquero), mio: e.mio, preds: reacciones(ultimo[e.t]) });
      if (e.tiro) ultimo[e.t] = e.tiro;
    }
    const s = decidir(obs, reacciones(ultimo.ahora), SOL.p, SOL.valorTiro);
    const t = SOL.tiros[s];
    return {
      x: t.x + (Math.random() - 0.5) * 0.08,
      y: t.y + (Math.random() - 0.5) * 0.06,
      fuerza: t.fuerza
    };
  } catch (err) {
    const lado = Math.random() < 0.5 ? -1 : 1;
    return { x: lado * 2.8, y: 0.5, fuerza: 0.7 };
  }
}

function atajar(tanda) {
  try {
    if (!SOL) resolver();
    const obs = [], ultimo = {};
    // Modelos de reacción: el pateador repite su último tiro, o cambia de lado
    function reacciones(t) {
      if (!t) return [null, null];
      return [
        columnaAtajada(t),
        columnaAtajada({ x: -t.x, y: t.y, fuerza: t.fuerza })
      ];
    }
    for (const e of penalesDelRival(tanda)) {
      if (e.rol !== "patear" || !e.tiro) continue;
      obs.push({ col: columnaAtajada(e.tiro), mio: e.mio, preds: reacciones(ultimo[e.t]) });
      ultimo[e.t] = e.tiro;
    }
    const k = decidir(obs, reacciones(ultimo.ahora), SOL.q, SOL.valorSalto);
    const a = SOL.saltos[k];
    if (a.modo === "esperar") return { modo: "esperar" };
    return {
      modo: "saltar",
      x: a.x + (Math.random() - 0.5) * 0.15,
      y: a.y + (Math.random() - 0.5) * 0.1
    };
  } catch (err) {
    return { modo: "esperar" };
  }
}
