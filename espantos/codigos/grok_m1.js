function decidir(estado) {
  "use strict";
  var mem = estado.memoria;
  if (!mem.init) {
    mem.init = true;
    mem.grid = estado.casa.rejilla;
    mem.H = estado.casa.alto;
    mem.W = estado.casa.ancho;
    mem.porton = {x: estado.casa.porton.x, y: estado.casa.porton.y};
    mem.sitiosLlave = estado.casa.sitiosLlave.slice();
    mem.escondites = estado.casa.escondites.slice();
    mem.walk = [];
    var f, c, i;
    for (f = 0; f < mem.H; f++) {
      mem.walk[f] = [];
      for (c = 0; c < mem.W; c++) {
        mem.walk[f][c] = (mem.grid[f][c] === ".");
      }
    }
    mem.path = null;
    mem.pathIdx = 0;
    mem.target = null;
    mem.targetType = null;
    mem.lastPos = {x: estado.yo.x, y: estado.yo.y};
    mem.stuck = 0;
    mem.modePrefer = "caminar";
    mem.safeKeySites = null;
    mem.explored = {};
    mem.lastKeyCount = -1;
    mem.hideUntil = 0;
    mem.chaseAvoid = 0;
  }

  var yo = estado.yo;
  var vis = estado.visibles;
  var t = estado.tiempo;
  var quedan = estado.quedan;
  var fase = estado.fase;
  var reg = estado.reglas;
  var px = yo.x, py = yo.y;
  var cell = function(x, y) {
    return {c: Math.floor(x), f: Math.floor(y)};
  };
  var dist = function(a, b) {
    var dx = a.x - b.x, dy = a.y - b.y;
    return Math.sqrt(dx * dx + dy * dy);
  };
  var dist2 = function(ax, ay, bx, by) {
    var dx = ax - bx, dy = ay - by;
    return Math.sqrt(dx * dx + dy * dy);
  };
  var center = function(f, c) {
    return {x: c + 0.5, y: f + 0.5};
  };
  var inBounds = function(f, c) {
    return f >= 0 && f < mem.H && c >= 0 && c < mem.W;
  };
  var walkable = function(f, c) {
    return inBounds(f, c) && mem.walk[f][c];
  };

  // LOS: Bresenham-ish sampling
  var hasLOS = function(x1, y1, x2, y2) {
    var dx = x2 - x1, dy = y2 - y1;
    var len = Math.sqrt(dx * dx + dy * dy);
    if (len < 0.01) return true;
    var steps = Math.ceil(len * 4);
    var sx = dx / steps, sy = dy / steps;
    var i, xx = x1, yy = y1, cf, cc;
    for (i = 0; i <= steps; i++) {
      cc = Math.floor(xx);
      cf = Math.floor(yy);
      if (!walkable(cf, cc)) return false;
      xx += sx;
      yy += sy;
    }
    return true;
  };

  // BFS path centers
  var bfs = function(sx, sy, tx, ty) {
    var sc = cell(sx, sy), tc = cell(tx, ty);
    if (!walkable(sc.f, sc.c) || !walkable(tc.f, tc.c)) return null;
    var key = function(f, c) { return f + "," + c; };
    var q = [], seen = {}, prev = {};
    var startK = key(sc.f, sc.c);
    q.push({f: sc.f, c: sc.c});
    seen[startK] = true;
    prev[startK] = null;
    var dirs = [[0,1],[0,-1],[1,0],[-1,0]];
    var found = false, i, nf, nc, nk, cur, d;
    while (q.length) {
      cur = q.shift();
      if (cur.f === tc.f && cur.c === tc.c) { found = true; break; }
      for (i = 0; i < 4; i++) {
        d = dirs[i];
        nf = cur.f + d[0];
        nc = cur.c + d[1];
        if (!walkable(nf, nc)) continue;
        nk = key(nf, nc);
        if (seen[nk]) continue;
        seen[nk] = true;
        prev[nk] = key(cur.f, cur.c);
        q.push({f: nf, c: nc});
      }
    }
    if (!found) return null;
    var path = [];
    var k = key(tc.f, tc.c);
    while (k) {
      var parts = k.split(",");
      path.push(center(+parts[0], +parts[1]));
      k = prev[k];
    }
    path.reverse();
    // trim first if already near
    if (path.length > 1 && dist2(sx, sy, path[0].x, path[0].y) < 0.35) {
      path.shift();
    }
    return path;
  };

  var setPathTo = function(tx, ty, typ) {
    var p = bfs(px, py, tx, ty);
    if (p && p.length) {
      mem.path = p;
      mem.pathIdx = 0;
      mem.target = {x: tx, y: ty};
      mem.targetType = typ || "point";
      return true;
    }
    mem.path = null;
    mem.pathIdx = 0;
    mem.target = null;
    mem.targetType = null;
    return false;
  };

  var nextPoint = function() {
    if (!mem.path || mem.pathIdx >= mem.path.length) return null;
    var np = mem.path[mem.pathIdx];
    if (dist2(px, py, np.x, np.y) < 0.45) {
      mem.pathIdx++;
      if (mem.pathIdx >= mem.path.length) {
        mem.path = null;
        return null;
      }
      np = mem.path[mem.pathIdx];
    }
    return np;
  };

  // Detect stuck
  var moved = dist2(px, py, mem.lastPos.x, mem.lastPos.y);
  if (moved < 0.02) mem.stuck++;
  else mem.stuck = 0;
  mem.lastPos = {x: px, y: py};
  if (mem.stuck > 25) {
    mem.path = null;
    mem.stuck = 0;
  }

  // Visible threats
  var llorona = null, juan = null, i, e, d;
  for (i = 0; i < vis.espantos.length; i++) {
    e = vis.espantos[i];
    if (e.tipo === "llorona") llorona = e;
    else if (e.tipo === "juan") juan = e;
  }
  var threatNear = false;
  var threatDist = 99;
  var beingChased = false;
  if (llorona) {
    d = llorona.distancia != null ? llorona.distancia : dist(yo, llorona);
    if (d < threatDist) threatDist = d;
    if (d < 6) threatNear = true;
    if (llorona.teSigue || (d < 4 && llorona.estado && (llorona.estado.indexOf("persig") >= 0 || llorona.estado.indexOf("siente") >= 0))) beingChased = true;
  }
  if (juan) {
    d = juan.distancia != null ? juan.distancia : dist(yo, juan);
    if (d < threatDist) threatDist = d;
    if (d < 7) threatNear = true;
    if (juan.teSigue || (d < 5 && juan.estado && juan.estado.indexOf("persig") >= 0)) beingChased = true;
  }
  if (beingChased) mem.chaseAvoid = t + 8;
  if (t < mem.chaseAvoid) threatNear = true;

  // Llanto heuristic (inverse)
  var llantoVol = estado.llanto && estado.llanto.suena ? estado.llanto.volumen : 0;
  // high vol = far, low = close

  // Prefer mode
  var modo = "caminar";
  if (yo.agotado || yo.aguante < 0.35) {
    modo = "sigilo";
  } else if (threatNear || beingChased || (llorona && llantoVol < 0.25)) {
    modo = "sigilo";
  } else if (quedan < 50 && !yo.llave && !threatNear) {
    modo = "correr";
  } else if (mem.modePrefer) {
    modo = mem.modePrefer;
  }
  if (yo.escondido) modo = "quieto";

  // Actions priority
  var accion = null;
  var ir = null;

  // 1. Escape if possible
  if (yo.llave && dist2(px, py, mem.porton.x, mem.porton.y) <= 0.9) {
    accion = "escapar";
    return {accion: accion, modo: "caminar"};
  }

  // 2. Take key if close
  if (!yo.llave) {
    for (i = 0; i < vis.llaves.length; i++) {
      if (dist(yo, vis.llaves[i]) <= 0.9) {
        accion = "tomar";
        break;
      }
    }
  }

  // 3. Hide if threatened and near free hide
  if ((beingChased || (threatNear && threatDist < 3.5)) && !yo.escondido) {
    var bestHide = null, bestD = 99, h;
    for (i = 0; i < vis.escondites.length; i++) {
      h = vis.escondites[i];
      if (!h.libre) continue;
      d = dist(yo, h);
      if (d < bestD && d < 4.5) {
        bestD = d;
        bestHide = h;
      }
    }
    if (bestHide && bestD <= 0.9) {
      accion = "esconderse";
      mem.hideUntil = t + 6 + Math.random() * 4;
      return {accion: accion, modo: "sigilo"};
    }
    if (bestHide && setPathTo(bestHide.x, bestHide.y, "hide")) {
      // go hide
    }
  }

  // Leave hide if safe and time passed
  if (yo.escondido) {
    if (t > mem.hideUntil && !beingChased && threatDist > 5) {
      accion = "dejar_escondite";
      mem.path = null;
      return {accion: accion, modo: "sigilo"};
    }
    // stay hidden
    return {};
  }

  // Decide target
  var needNewTarget = !mem.path || !mem.target;
  if (mem.targetType === "key" && yo.llave) needNewTarget = true;
  if (mem.targetType === "hide" && !threatNear) needNewTarget = true;
  if (mem.targetType === "gate" && !yo.llave) needNewTarget = true;

  // Update key sites knowledge roughly
  if (estado.marcador.llavesEnCasa !== mem.lastKeyCount) {
    mem.lastKeyCount = estado.marcador.llavesEnCasa;
    mem.path = null; // replan
    needNewTarget = true;
  }

  if (needNewTarget || mem.stuck > 10) {
    mem.path = null;
    if (yo.llave) {
      // go gate
      setPathTo(mem.porton.x, mem.porton.y, "gate");
      mem.modePrefer = (threatNear || quedan < 45) ? "sigilo" : "caminar";
    } else {
      // find nearest visible key or known site
      var best = null, bestD = 1e9, cand;
      for (i = 0; i < vis.llaves.length; i++) {
        cand = vis.llaves[i];
        d = dist(yo, cand);
        // prefer not too close to known threats
        var penal = 0;
        if (llorona && dist(cand, llorona) < 5) penal += 8;
        if (juan && dist(cand, juan) < 6) penal += 10;
        if (d + penal < bestD) {
          bestD = d + penal;
          best = cand;
        }
      }
      if (best) {
        setPathTo(best.x, best.y, "key");
        mem.modePrefer = threatNear ? "sigilo" : "caminar";
      } else {
        // go to a random key site not yet visited much
        var sites = mem.sitiosLlave;
        best = null; bestD = 1e9;
        for (i = 0; i < sites.length; i++) {
          cand = sites[i];
          var k = Math.floor(cand.x) + "," + Math.floor(cand.y);
          var visits = mem.explored[k] || 0;
          d = dist(yo, cand) + visits * 3;
          if (llorona && dist(cand, llorona) < 4) d += 12;
          if (juan && dist(cand, juan) < 5) d += 15;
          if (d < bestD) {
            bestD = d;
            best = cand;
          }
        }
        if (best) {
          var ck = Math.floor(best.x) + "," + Math.floor(best.y);
          mem.explored[ck] = (mem.explored[ck] || 0) + 1;
          setPathTo(best.x, best.y, "site");
          mem.modePrefer = "caminar";
        } else {
          // fallback: wander south or to gate area carefully
          setPathTo(mem.porton.x, mem.porton.y - 3, "wander");
        }
      }
    }
  }

  // Follow path
  var np = nextPoint();
  if (np) {
    ir = {x: np.x, y: np.y};
  } else if (mem.target) {
    // final approach
    if (dist(yo, mem.target) > 0.4) {
      ir = {x: mem.target.x, y: mem.target.y};
    }
  }

  // If very close to gate with key, force
  if (yo.llave && dist2(px, py, mem.porton.x, mem.porton.y) < 1.5) {
    ir = {x: mem.porton.x, y: mem.porton.y};
    modo = "caminar";
    if (dist2(px, py, mem.porton.x, mem.porton.y) <= 0.9) accion = "escapar";
  }

  // Avoid running into walls: if stuck recently, try small offset or stop
  if (mem.stuck > 8 && ir) {
    // slight jitter
    ir = {x: ir.x + (Math.random() - 0.5) * 0.3, y: ir.y + (Math.random() - 0.5) * 0.3};
  }

  // Early game: first 12s ghosts frozen, rush a bit
  if (t < 12 && !yo.llave) {
    modo = "correr";
  }

  // Madrugada: more careful or aggressive escape
  if (fase === "madrugada") {
    if (yo.llave) {
      modo = threatNear ? "sigilo" : "correr";
    } else {
      modo = "sigilo";
    }
  }

  // Build result
  var res = {};
  if (ir) res.ir = ir;
  if (modo) res.modo = modo;
  if (accion) res.accion = accion;
  return res;
}