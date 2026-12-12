function decidir(estado) {
  'use strict';
  try {
    var yo = estado.yo, casa = estado.casa, rej = casa.rejilla;
    var H = rej.length, W = rej[0].length, N = W * H;
    var mem = estado.memoria;
    if (!mem.listo) {
      mem.listo = true; mem.vacios = []; mem.recup = false; mem.juan = null; mem.llo = null;
    }
    var t = estado.tiempo, quedan = estado.quedan, vis = estado.visibles;
    var i, k, v, c, f;

    var piso = function (cc, ff) { return cc >= 0 && ff >= 0 && cc < W && ff < H && rej[ff][cc] === '.'; };
    var dist = function (ax, ay, bx, by) { return Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by)); };
    var libre = function (x0, y0, x1, y1) {
      var d = dist(x0, y0, x1, y1), n = Math.ceil(d / 0.2), j, tt;
      for (j = 0; j <= n; j++) {
        tt = n ? j / n : 0;
        if (!piso(Math.floor(x0 + (x1 - x0) * tt), Math.floor(y0 + (y1 - y0) * tt))) return false;
      }
      return true;
    };

    // ---- espantos visibles y memoria ----
    var chased = false, llVis = null, juVis = null, e;
    for (i = 0; i < vis.espantos.length; i++) {
      e = vis.espantos[i];
      if (e.tipo === 'juan') { mem.juan = { x: e.x, y: e.y, t: t }; juVis = e; }
      else { mem.llo = { x: e.x, y: e.y, t: t }; llVis = e; }
      if (e.teSigue) chased = true;
    }

    // ---- penalizaciones por cercanía a espantos ----
    var pen = [];
    for (i = 0; i < N; i++) pen.push(0);
    var pone = function (sp, R, K, extraLos) {
      if (!sp || t - sp.t > 3) return;
      var c0 = Math.floor(sp.x), f0 = Math.floor(sp.y), r = Math.ceil(R), cc, ff, d, p;
      for (ff = f0 - r; ff <= f0 + r; ff++) {
        for (cc = c0 - r; cc <= c0 + r; cc++) {
          if (!piso(cc, ff)) continue;
          d = dist(cc + 0.5, ff + 0.5, sp.x, sp.y);
          if (d >= R) continue;
          p = (R - d) * K;
          if (extraLos && libre(sp.x, sp.y, cc + 0.5, ff + 0.5)) p += extraLos;
          if (d < 2) p += 30;
          pen[ff * W + cc] += p;
        }
      }
    };
    pone(mem.juan, 7, 2, 8);
    pone(mem.llo, 3.5, 4, 0);

    // ---- caminos (SPFA sobre celdas) ----
    var D = [], P = [], inq = [];
    for (i = 0; i < N; i++) { D.push(Infinity); P.push(-1); inq.push(false); }
    var sc = Math.min(W - 1, Math.max(0, Math.floor(yo.x)));
    var sf = Math.min(H - 1, Math.max(0, Math.floor(yo.y)));
    var s = sf * W + sc;
    D[s] = 0;
    var q = [s], qh = 0; inq[s] = true;
    var dc = [1, -1, 0, 0], df = [0, 0, 1, -1], u, uc, uf, nc, nf, nd;
    while (qh < q.length) {
      u = q[qh++]; inq[u] = false;
      uc = u % W; uf = (u - uc) / W;
      for (k = 0; k < 4; k++) {
        nc = uc + dc[k]; nf = uf + df[k];
        if (!piso(nc, nf)) continue;
        v = nf * W + nc;
        nd = D[u] + 1 + pen[v];
        if (nd < D[v]) { D[v] = nd; P[v] = u; if (!inq[v]) { inq[v] = true; q.push(v); } }
      }
    }
    var pathTo = function (g) {
      if (g < 0 || D[g] === Infinity) return null;
      var arr = [g], cur = g, guard = 0;
      while (cur !== s && guard < 2000) { cur = P[cur]; if (cur < 0) return null; arr.push(cur); guard++; }
      arr.reverse();
      return arr;
    };

    // ---- objetivo ----
    var goal = -1, goalPt = null, accion = null;
    var tengo = !!yo.llave;
    var por = casa.porton;
    var porIdx = Math.floor(por.y) * W + Math.floor(por.x);
    var llaves = vis.llaves || [];
    var best, l, d0;

    if (tengo) {
      goal = porIdx; goalPt = { x: por.x, y: por.y };
      if (dist(yo.x, yo.y, por.x, por.y) <= 0.9) accion = 'escapar';
    } else {
      // marcar sitios vacíos
      for (i = 0; i < casa.sitiosLlave.length; i++) {
        if (mem.vacios[i]) continue;
        var st = casa.sitiosLlave[i];
        if (dist(yo.x, yo.y, st.x, st.y) <= 9 && libre(yo.x, yo.y, st.x, st.y)) {
          var hay = false;
          for (k = 0; k < llaves.length; k++) if (dist(llaves[k].x, llaves[k].y, st.x, st.y) < 1.2) hay = true;
          if (!hay) mem.vacios[i] = true;
        }
      }
      best = Infinity;
      for (i = 0; i < llaves.length; i++) {
        l = llaves[i];
        v = Math.floor(l.y) * W + Math.floor(l.x);
        if (v >= 0 && v < N && D[v] < best) { best = D[v]; goal = v; goalPt = { x: l.x, y: l.y }; }
      }
      if (goal >= 0) {
        for (i = 0; i < llaves.length; i++) {
          if (dist(yo.x, yo.y, llaves[i].x, llaves[i].y) <= 0.9) { accion = 'tomar'; goalPt = { x: llaves[i].x, y: llaves[i].y }; break; }
        }
      } else {
        for (i = 0; i < casa.sitiosLlave.length; i++) {
          if (mem.vacios[i]) continue;
          var st2 = casa.sitiosLlave[i];
          v = Math.floor(st2.y) * W + Math.floor(st2.x);
          if (v >= 0 && v < N && D[v] < best) { best = D[v]; goal = v; goalPt = { x: st2.x, y: st2.y }; }
        }
      }
      if (goal >= 0 && accion !== 'tomar') {
        var pp = pathTo(goal);
        if (!pp) goal = -1;
        else {
          var gc = goal % W, gf = (goal - gc) / W;
          var est = pp.length + (Math.abs(gc - Math.floor(por.x)) + Math.abs(gf - Math.floor(por.y))) * 1.2;
          if (est > quedan * 1.2) goal = -1;
        }
      }
    }

    // ---- amenazas y huida ----
    var surv = (goal < 0 && !tengo);
    var th = null, thd = Infinity;
    for (i = 0; i < vis.espantos.length; i++) {
      e = vis.espantos[i];
      d0 = dist(yo.x, yo.y, e.x, e.y);
      if (d0 < thd) { thd = d0; th = e; }
    }
    var huir = false;
    if (th) {
      if (chased && !tengo) {
        var pl = goal >= 0 ? pathTo(goal) : null;
        huir = !(goal >= 0 && pl && pl.length <= 3 && thd > 2.5);
      } else if (surv && ((th.tipo === 'llorona' && thd < 5) || (th.tipo === 'juan' && thd < 9))) {
        huir = true;
      }
    }
    if (huir) {
      var bs = -Infinity, bv = -1, d1, scr;
      for (v = 0; v < N; v++) {
        if (D[v] === Infinity || D[v] > 45) continue;
        c = v % W; f = (v - c) / W;
        d1 = dist(c + 0.5, f + 0.5, th.x, th.y);
        scr = d1 - 0.3 * D[v];
        if (scr > bs) { bs = scr; bv = v; }
      }
      if (bv >= 0) { goal = bv; goalPt = null; accion = null; surv = false; } else huir = false;
    } else if (surv) {
      if (estado.fase === 'madrugada' && yo.y > H * 0.5) {
        var bd = Infinity, bn = -1;
        for (v = 0; v < N; v++) {
          if (D[v] === Infinity) continue;
          c = v % W; f = (v - c) / W;
          if (f < H / 2 - 2 && D[v] < bd) { bd = D[v]; bn = v; }
        }
        if (bn >= 0) { goal = bn; goalPt = null; surv = false; }
      }
      if (surv) return {};
    }

    // ---- modo de movimiento ----
    var jD = juVis ? dist(yo.x, yo.y, juVis.x, juVis.y) : Infinity;
    var lD = llVis ? dist(yo.x, yo.y, llVis.x, llVis.y) : Infinity;
    var llanto = estado.llanto;
    var dLl = llanto.suena ? Math.min(30, llanto.volumen * 30) : (t < 12 ? 99 : -1);
    var modo;
    if (huir || chased) modo = 'correr';
    else if (t < 12) modo = 'correr';
    else if (lD < 9 || (llanto.suena && dLl < 8)) modo = 'sigilo';
    else if (!llanto.suena) modo = 'sigilo';
    else if (jD < 9) modo = 'caminar';
    else if (dLl >= 18) modo = 'correr';
    else modo = 'caminar';

    if (yo.agotado || yo.aguante < 0.1) mem.recup = true;
    else if (yo.aguante > 0.4) mem.recup = false;
    if (modo === 'correr') {
      if (yo.agotado) modo = 'caminar';
      else if (huir || chased) { if (yo.aguante < 0.03) modo = 'caminar'; }
      else if (mem.recup) modo = 'caminar';
    }

    // ---- siguiente punto ----
    var path = goal >= 0 ? pathTo(goal) : null;
    var tx, ty;
    if (path && path.length > 1) {
      var a = path[0], b = path[1];
      var ac = a % W, af = (a - ac) / W, bc = b % W, bf = (b - bc) / W;
      if (bf === af) { tx = bc + 0.5; ty = af + 0.5; }
      else { tx = ac + 0.5; ty = bf + 0.5; }
    } else if (goalPt) {
      tx = goalPt.x; ty = goalPt.y;
    } else if (path) {
      tx = (goal % W) + 0.5; ty = Math.floor(goal / W) + 0.5;
    }

    var out = {};
    if (tx !== undefined) out.ir = { x: tx, y: ty };
    out.modo = modo;
    if (accion) out.accion = accion;
    return out;
  } catch (err) {
    return {};
  }
}