function decidir(estado) {
  "use strict";
  try {
    var casa = estado.casa, G = casa.rejilla, H = G.length, W = G[0].length;
    var yo = estado.yo, m = estado.memoria, vis = estado.visibles;
    var t = estado.tiempo, llanto = estado.llanto;
    var i, j, k, g, c, f, d;
    if (!m.init) { m.init = 1; m.chk = {}; m.hideAt = -99; m.run = true; }

    var gh = vis.espantos || [];
    var px = casa.porton.x, py = casa.porton.y;
    var tengo = !!yo.llave;

    // ---- Escondido: quedarse o salir
    if (yo.escondido) {
      var cerca = false;
      for (i = 0; i < gh.length; i++) {
        if (Math.hypot(gh[i].x - yo.x, gh[i].y - yo.y) < 6) cerca = true;
      }
      var quedarse = cerca || (llanto.suena && llanto.volumen < 0.25) || (t - m.hideAt < 3);
      if (!tengo && estado.quedan < 22) quedarse = true;
      if (t - m.hideAt > 25 && estado.quedan > 22) quedarse = false;
      if (quedarse) return {};
      return { accion: "dejar_escondite" };
    }

    // ---- Marcar sitios de llave revisados
    var sitios = casa.sitiosLlave, llavesV = vis.llaves || [];
    for (i = 0; i < sitios.length; i++) {
      if (m.chk[i]) continue;
      if (Math.hypot(sitios[i].x - yo.x, sitios[i].y - yo.y) < 2.5) {
        var hay = false;
        for (j = 0; j < llavesV.length; j++) {
          if (Math.hypot(llavesV[j].x - sitios[i].x, llavesV[j].y - sitios[i].y) < 1.2) hay = true;
        }
        if (!hay) m.chk[i] = 1;
      }
    }

    // ---- BFS
    var sc = Math.floor(yo.x), sf = Math.floor(yo.y);
    function bfs(usarBloqueo) {
      var bl = new Uint8Array(W * H);
      for (f = 0; f < H; f++) for (c = 0; c < W; c++) {
        if (G[f][c] === "#") bl[f * W + c] = 1;
      }
      if (usarBloqueo) {
        for (var q = 0; q < gh.length; q++) {
          var r = gh[q].tipo === "juan" ? 3.5 : 3;
          var gx = gh[q].x, gy = gh[q].y;
          var c0 = Math.max(0, Math.floor(gx - r)), c1 = Math.min(W - 1, Math.floor(gx + r));
          var f0 = Math.max(0, Math.floor(gy - r)), f1 = Math.min(H - 1, Math.floor(gy + r));
          for (var ff = f0; ff <= f1; ff++) for (var cc = c0; cc <= c1; cc++) {
            if (Math.hypot(cc + 0.5 - gx, ff + 0.5 - gy) < r) bl[ff * W + cc] = 1;
          }
        }
      }
      var s0 = sf * W + sc;
      bl[s0] = 0;
      var dist = new Int16Array(W * H).fill(-1), par = new Int32Array(W * H).fill(-1);
      var qu = [s0], h = 0;
      dist[s0] = 0;
      var dx = [1, -1, 0, 0], dy = [0, 0, 1, -1];
      while (h < qu.length) {
        var cur = qu[h++], cx = cur % W, cy = (cur - cx) / W;
        for (var n = 0; n < 4; n++) {
          var nx = cx + dx[n], ny = cy + dy[n];
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          var ni = ny * W + nx;
          if (bl[ni] || dist[ni] >= 0) continue;
          dist[ni] = dist[cur] + 1; par[ni] = cur; qu.push(ni);
        }
      }
      return { d: dist, p: par };
    }

    function cel(x, y) {
      var cx = Math.max(0, Math.min(W - 1, Math.floor(x)));
      var cy = Math.max(0, Math.min(H - 1, Math.floor(y)));
      return cy * W + cx;
    }

    var res = bfs(true);

    // ---- Decidir si esconderse
    var esc = (vis.escondites && vis.escondites.length) ? vis.escondites : casa.escondites;
    var amenaza = false;
    for (i = 0; i < gh.length; i++) {
      d = Math.hypot(gh[i].x - yo.x, gh[i].y - yo.y);
      if (gh[i].tipo === "llorona" && d > 2 && d < 9) amenaza = true;
      if (gh[i].tipo === "juan" && d > 5 && !gh[i].teSigue) amenaza = true;
    }
    var modoSurv = !tengo && estado.quedan < 22;
    if ((!tengo && amenaza) || modoSurv) {
      var mejor = null, mejorD = 1e9;
      for (i = 0; i < esc.length; i++) {
        if (esc[i].libre === false) continue;
        var di = res.d[cel(esc[i].x, esc[i].y)];
        if (di < 0) continue;
        if (di < mejorD) { mejorD = di; mejor = esc[i]; }
      }
      if (mejor && (modoSurv || mejorD <= 8)) {
        if (Math.hypot(mejor.x - yo.x, mejor.y - yo.y) <= 0.9) {
          m.hideAt = t;
          return { accion: "esconderse" };
        }
        return seguir(mejor.x, mejor.y, true);
      }
    }

    // ---- Objetivos
    var objs = [];
    if (tengo) {
      objs.push({ x: px, y: py, k: "p" });
    } else if (llavesV.length) {
      for (i = 0; i < llavesV.length; i++) objs.push({ x: llavesV[i].x, y: llavesV[i].y, k: "l" });
    } else {
      for (i = 0; i < sitios.length; i++) if (!m.chk[i]) objs.push({ x: sitios[i].x, y: sitios[i].y, k: "s" });
    }

    function elegir(r) {
      var b = null, bd = 1e9;
      for (var a = 0; a < objs.length; a++) {
        var dd = r.d[cel(objs[a].x, objs[a].y)];
        if (dd >= 0 && dd < bd) { bd = dd; b = objs[a]; }
      }
      return b;
    }
    var obj = elegir(res);
    if (!obj) { res = bfs(false); obj = elegir(res); }

    if (!obj) {
      // nada que hacer: esconderse en el más cercano o quedarse quieto
      var mj = null, mjD = 1e9;
      for (i = 0; i < esc.length; i++) {
        var dq = res.d[cel(esc[i].x, esc[i].y)];
        if (dq >= 0 && dq < mjD) { mjD = dq; mj = esc[i]; }
      }
      if (mj) {
        if (Math.hypot(mj.x - yo.x, mj.y - yo.y) <= 0.9) { m.hideAt = t; return { accion: "esconderse" }; }
        return seguir(mj.x, mj.y, false);
      }
      return {};
    }

    var dObj = Math.hypot(obj.x - yo.x, obj.y - yo.y);
    var accion = null;
    if (obj.k === "p" && Math.hypot(px - yo.x, py - yo.y) <= 0.9) {
      return { ir: { x: px, y: py }, modo: "sigilo", accion: "escapar" };
    }
    if (obj.k === "l" && dObj <= 0.9) accion = "tomar";
    var out = seguir(obj.x, obj.y, false);
    if (accion) out.accion = accion;
    return out;

    function seguir(tx, ty, rapido) {
      var ti = cel(tx, ty), s0 = sf * W + sc;
      var wx = tx, wy = ty;
      if (ti !== s0 && res.d[ti] > 0) {
        var path = [ti], cur = ti, guard = 0;
        while (cur !== s0 && guard++ < 2000) { cur = res.p[cur]; path.push(cur); }
        path.reverse(); // path[0] = inicio
        if (path.length > 1) {
          var n1 = path[1], c1 = n1 % W, f1 = (n1 - c1) / W;
          var jj = 1;
          var vert = (c1 === sc);
          var alineado = vert ? Math.abs(yo.x - (sc + 0.5)) < 0.2 : Math.abs(yo.y - (sf + 0.5)) < 0.2;
          if (alineado) {
            while (jj + 1 < path.length && jj < 4) {
              var nn = path[jj + 1], cn = nn % W, fn = (nn - cn) / W;
              if (vert ? cn === sc : fn === sf) jj++; else break;
            }
          }
          var nj = path[jj], cj = nj % W, fj = (nj - cj) / W;
          wx = cj + 0.5; wy = fj + 0.5;
          if (jj === 1 && !alineado) {
            // centrarse primero en el eje transversal
            if (vert) wx = sc + 0.5; else wy = sf + 0.5;
            if (Math.hypot(wx - yo.x, wy - yo.y) < 0.08) { wx = cj + 0.5; wy = fj + 0.5; }
          }
        }
      }
      // modo
      if (yo.aguante < 0.08 || yo.agotado) m.run = false;
      else if (yo.aguante > 0.6) m.run = true;
      var modo = m.run ? "correr" : "caminar";
      if (t >= 12 && llanto.suena) {
        if (llanto.volumen < 0.15 && !rapido) modo = "sigilo";
        else if (llanto.volumen < 0.3 && modo === "correr" && !rapido) modo = "caminar";
      }
      if (yo.agotado) modo = "caminar";
      return { ir: { x: wx, y: wy }, modo: modo };
    }
  } catch (e) {
    return {};
  }
}