// ===== Tormenta Verde =====
function dist(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
function cl(v, a, c) { return v < a ? a : (v > c ? c : v); }
function limf(f, z) { z = z || 0; if (z > 1.3) return Math.min(f, 0.6); if (z > 0.4) return Math.min(f, 0.7); return f; }
function zEn(b, t) { var z = (b.z || 0) + (b.vz || 0) * t - 5 * t * t; return z > 0 ? z : 0; }

// Posición estimada del balón dentro de t segundos
function bolaEn(b, t) {
  var z = b.z || 0, vz = b.vz || 0;
  var tl = (vz + Math.sqrt(vz * vz + 20 * z)) / 10;
  var kA = 0.05, kG = 0.6;
  var ta = tl > 0.08 ? Math.min(t, tl) : 0;
  var fa = ta > 0 ? (1 - Math.exp(-kA * ta)) / kA : 0;
  var x = b.x + b.vx * fa, y = b.y + b.vy * fa;
  var tg = t - ta;
  if (tg > 0) {
    var s = Math.exp(-kA * ta), fg = (1 - Math.exp(-kG * tg)) / kG;
    x += b.vx * s * fg; y += b.vy * s * fg;
  }
  return { x: cl(x, 0, 105), y: cl(y, 0, 68) };
}

function trayectoria(b) {
  var tr = [];
  for (var s = 0; s <= 30; s++) {
    var t = s * 0.1, q = bolaEn(b, t);
    q.z = zEn(b, t); q.t = t; tr.push(q);
  }
  return tr;
}

function interc(p, tr, vel) {
  for (var s = 0; s < tr.length; s++) {
    var q = tr[s];
    if (q.z > 2.0) continue;
    if (dist(p.x, p.y, q.x, q.y) <= vel * q.t + 0.9) return { t: q.t, x: q.x, y: q.y };
  }
  var q2 = tr[tr.length - 1];
  return { t: 3 + dist(p.x, p.y, q2.x, q2.y) / vel, x: q2.x, y: q2.y };
}

// ¿Hay algún rival cerca del segmento A-B?
function bloq(ax, ay, bx, by, ri, rad, i0) {
  var dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
  if (L2 < 1) return false;
  for (var i = i0; i < ri.length; i++) {
    var r = ri[i];
    var t = ((r.x - ax) * dx + (r.y - ay) * dy) / L2;
    if (t < 0.08 || t > 0.98) continue;
    if (dist(r.x, r.y, ax + dx * t, ay + dy * t) < rad) return true;
  }
  return false;
}

function cerebro(e) {
  var b = e.balon, mi = e.mios, ri = e.rivales, m = e.mitad;
  var sinGK = (m === 4);
  var urg = (m === 2 && e.tiempo >= 300 && e.marcador.propio < e.marcador.rival);
  var tray = trayectoria(b);
  var i, j, k;

  var tm = [];
  for (i = 0; i < 11; i++) tm.push(interc(mi[i], tray, 7.0));
  var trv = 99;
  for (i = 0; i < ri.length; i++) { var t2 = interc(ri[i], tray, 7.0).t; if (t2 < trv) trv = t2; }
  var tn = 99;
  for (i = 0; i < 11; i++) if (tm[i].t < tn) tn = tm[i].t;
  var pos = tn <= trv + 0.2;
  if (e.saque === "propio") pos = true;
  if (e.saque === "rival") pos = false;

  // Quiénes persiguen el balón
  var ini = sinGK ? 2 : 1;
  var cand = [];
  for (i = ini; i < 11; i++) cand.push(i);
  cand.sort(function (a, c) { return tm[a].t - tm[c].t; });
  var nch = 1;
  if (!pos) nch = 2;
  if (!pos && b.x < 32) nch = 3;
  if (urg && nch < 2) nch = 2;
  var chase = {};
  if (e.saque !== "rival") for (i = 0; i < nch && i < cand.length; i++) chase[cand[i]] = true;

  // Quién tiene el balón a los pies
  var holder = -1, hd = 1.25;
  if ((b.z || 0) <= 2.2) {
    for (i = (sinGK ? 0 : 1); i < 11; i++) {
      var dd0 = dist(mi[i].x, mi[i].y, b.x, b.y);
      if (dd0 < hd) { hd = dd0; holder = i; }
    }
  }

  function formacion(n) {
    var ys = [34, 10, 26, 42, 58, 10, 26, 42, 58, 26, 42];
    var u = urg ? 14 : 0, x;
    if (n <= 4) x = cl(22 + (b.x - 50) * 0.5 + (pos ? 8 : 0) + u, 10, 72);
    else if (n <= 8) x = cl(46 + (b.x - 50) * 0.6 + (pos ? 8 : 0) + u + (sinGK ? 10 : 0), 22, 92);
    else x = cl(72 + (b.x - 50) * 0.5 + (pos ? 14 : 0) + u * 0.5 + (sinGK ? 8 : 0), 42, 97);
    return { x: x, y: cl(ys[n] + (b.y - 34) * 0.35, 3, 65) };
  }

  function evitar(p) {
    if (e.saque === "rival") {
      var d = dist(p.x, p.y, b.x, b.y);
      if (d < 8.5) {
        var ux = d > 0.1 ? (p.x - b.x) / d : -1, uy = d > 0.1 ? (p.y - b.y) / d : 0;
        return { x: cl(b.x + ux * 8.5, 0, 105), y: cl(b.y + uy * 8.5, 0, 68) };
      }
    }
    return p;
  }

  function accionar(i) {
    var p = mi[i], hx = p.x, hy = p.y;
    var dg = dist(hx, hy, 105, 34);
    var rango = sinGK ? 38 : (urg ? 28 : 25);
    var pr = 99, dd;
    for (var a = 0; a < ri.length; a++) { dd = dist(ri[a].x, ri[a].y, hx, hy); if (dd < pr) pr = dd; }
    var i0 = sinGK ? 0 : 1;

    // 1) Tiro al palo lejano / lejos del arquero
    if (dg < rango && hx > 55) {
      var ty = 34;
      if (!sinGK) {
        var go = ri[0].y - 34;
        ty = Math.abs(go) > 1.2 ? 34 - (go > 0 ? 1 : -1) * 2.8 : (hy < 34 ? 36.8 : 31.2);
      } else {
        ty = 34 + (hy < 34 ? 1.2 : -1.2);
      }
      var sb = bloq(hx, hy, 105, ty, ri, 1.3, i0);
      if (!sb || dg < 13) {
        var f = dg < 14 ? 0.8 : (dg < 24 ? 0.92 : 1);
        return { ir: { x: 105, y: 34 }, patear: { x: 106, y: ty, fuerza: limf(f, b.z), altura: 0 } };
      }
    }

    // 2) Conducir con toques cortos si no hay presión
    if (pr > 7 && hx < 88) {
      var dx2 = cl(hx + 9, 0, 100), dy2 = hy + (34 - hy) * 0.2;
      if (!bloq(hx, hy, dx2, dy2, ri, 2.2, 0)) {
        return { ir: { x: dx2, y: dy2 }, patear: { x: dx2, y: dy2, fuerza: limf(0.32, b.z), altura: 0 } };
      }
    }

    // 3) Mejor pase
    var best = -1, bs = -1e9, btx = 0, bty = 0, btl = false;
    for (var jj = (sinGK ? 2 : 1); jj < 11; jj++) {
      if (jj === i) continue;
      var q = mi[jj];
      var tx = cl(q.x + q.vx * 0.9, 2, 103), ty2 = cl(q.y + q.vy * 0.9, 2, 66);
      var dp = dist(hx, hy, tx, ty2);
      if (dp < 4 || dp > 42) continue;
      var md = 99;
      for (var kk = 0; kk < ri.length; kk++) { var d3 = dist(ri[kk].x, ri[kk].y, tx, ty2); if (d3 < md) md = d3; }
      var sc = (tx - hx) + (tx > 80 ? 10 : 0) + ((tx > 90 && Math.abs(ty2 - 34) < 14) ? 10 : 0);
      if (md < 4) sc -= (4 - md) * 10;
      var lane = bloq(hx, hy, tx, ty2, ri, 1.5, 0);
      if (lane) sc -= 14;
      if (dp > 30) sc -= 6;
      if (sc > bs) { bs = sc; best = jj; btx = tx; bty = ty2; btl = lane; }
    }
    var umbral = pr < 4 ? -25 : 2;
    if (best >= 0 && bs > umbral) {
      var dp2 = dist(hx, hy, btx, bty);
      var fz = cl(Math.sqrt(dp2 / 45) * 1.1, 0.3, 1);
      return { ir: formacion(i), patear: { x: btx, y: bty, fuerza: limf(fz, b.z), altura: btl ? 0.45 : 0 } };
    }

    // 4) Despeje / balón largo
    if (hx > 70) {
      return { ir: { x: 105, y: 34 }, patear: { x: 106, y: 34 + (hy < 34 ? 2.5 : -2.5), fuerza: limf(0.92, b.z), altura: 0 } };
    }
    if (hx < 35) {
      var cy = hy < 34 ? 10 : 58;
      return { ir: { x: hx + 10, y: cy }, patear: { x: cl(hx + 32, 0, 100), y: cy, fuerza: limf(1, b.z), altura: 0.5 } };
    }
    var fx = cl(hx + 28, 0, 100), fy = 34 + (hy - 34) * 0.4;
    return { ir: { x: fx, y: fy }, patear: { x: fx, y: fy, fuerza: limf(0.85, b.z), altura: 0.45 } };
  }

  function arquero() {
    var g = mi[0];
    var area = b.x < 16.5 && b.y > 13.84 && b.y < 54.16;
    var vel = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    var dgb = dist(g.x, g.y, b.x, b.y);
    if (area && (b.z || 0) <= 2.6) {
      if (dgb < 1.25 && vel <= 12) {
        var cy = b.y < 34 ? 12 : 56;
        return { ir: { x: g.x, y: g.y }, patear: { x: 55, y: cy, fuerza: 1, altura: 0.5 } };
      }
      if (vel < 10 && tm[0].t + 0.15 < trv && tm[0].t <= tn + 0.05) {
        return { ir: { x: tm[0].x, y: tm[0].y } };
      }
    }
    if (b.vx < -3 && b.x < 45 && vel > 8) {
      var yy = b.y + b.vy * (1.5 - b.x) / b.vx;
      if (Math.abs(yy - 34) < 9) return { ir: { x: 1.5, y: cl(yy, 28.5, 39.5) } };
    }
    return { ir: { x: cl(1.5 + b.x * 0.08, 1.5, 6), y: 34 + cl((b.y - 34) * 0.28, -5.5, 5.5) } };
  }

  function guardia(i) {
    if (b.x < 14 && tm[i].t <= tn + 0.01) return { ir: { x: tm[i].x, y: tm[i].y } };
    return { ir: { x: 2.0, y: i === 0 ? 30.8 : 37.2 } };
  }

  // Marcaje de los defensas cuando el rival ataca
  var marcas = {};
  if (!pos && b.x < 62) {
    var usados = {};
    for (i = ini; i <= 4; i++) {
      if (chase[i] || i === holder) continue;
      var f0 = formacion(i), bj = -1, bd = 25;
      for (j = 0; j < ri.length; j++) {
        if (usados[j]) continue;
        var r = ri[j];
        if (r.x > 62) continue;
        if (dist(r.x, r.y, b.x, b.y) < 2.5) continue;
        var dd = dist(r.x, r.y, f0.x, f0.y);
        if (dd < bd) { bd = dd; bj = j; }
      }
      if (bj >= 0) {
        usados[bj] = true;
        var rr = ri[bj];
        marcas[i] = { x: Math.max(3, rr.x - 2.2), y: rr.y + (34 - rr.y) * 0.12 };
      }
    }
  }

  var out = [];
  for (i = 0; i < 11; i++) {
    var o;
    if (!sinGK && i === 0) o = arquero();
    else if (i === holder) o = accionar(i);
    else if (sinGK && i < 2) o = guardia(i);
    else if (chase[i]) o = { ir: { x: tm[i].x, y: tm[i].y } };
    else { var ps = marcas[i] || formacion(i); o = { ir: evitar(ps) }; }
    out.push(o);
  }
  return out;
}

function decidir(estado) {
  try {
    return cerebro(estado);
  } catch (err) {
    var o = [];
    for (var i = 0; i < 11; i++) o.push({ ir: { x: 52, y: 34 } });
    return o;
  }
}
