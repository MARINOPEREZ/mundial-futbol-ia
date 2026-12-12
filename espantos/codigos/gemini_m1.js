function decidir(estado) {
  "use strict";

  if (!estado || !estado.yo || !estado.casa || !estado.casa.rejilla) {
    return {};
  }

  var yo = estado.yo;
  var casa = estado.casa;
  var rejilla = casa.rejilla;
  var alto = casa.alto || rejilla.length;
  var ancho = casa.ancho || (rejilla[0] ? rejilla[0].length : 0);
  var visibles = estado.visibles || {};
  var espantos = visibles.espantos || [];
  var llavesVisibles = visibles.llaves || [];
  var esconditesVisibles = visibles.escondites || [];
  var porton = casa.porton || { x: 16.5, y: 21.5 };
  var sitiosLlave = casa.sitiosLlave || [];

  var mem = estado.memoria && typeof estado.memoria === "object" ? estado.memoria : {};
  if (!Array.isArray(mem.visitadosLlave)) {
    mem.visitadosLlave = [];
  }

  function dist(ax, ay, bx, by) {
    var dx = ax - bx;
    var dy = ay - by;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function esPiso(c, f) {
    if (f < 0 || f >= alto || c < 0 || c >= ancho) return false;
    var fila = rejilla[f];
    if (!fila) return false;
    return fila[c] === ".";
  }

  // Comprueba si el segmento entre dos puntos está libre de paredes (con margen de radio ~0.28)
  function lineaLibre(x1, y1, x2, y2) {
    var d = dist(x1, y1, x2, y2);
    var pasos = Math.max(1, Math.ceil(d / 0.25));
    var offsets = [
      [0, 0],
      [-0.24, -0.24],
      [0.24, -0.24],
      [-0.24, 0.24],
      [0.24, 0.24]
    ];
    for (var i = 0; i <= pasos; i++) {
      var t = i / pasos;
      var px = x1 + (x2 - x1) * t;
      var py = y1 + (y2 - y1) * t;
      for (var o = 0; o < offsets.length; o++) {
        var c = Math.floor(px + offsets[o][0]);
        var f = Math.floor(py + offsets[o][1]);
        if (!esPiso(c, f)) return false;
      }
    }
    return true;
  }

  // BFS en rejilla de centros de casillas
  function siguientePasoBFS(ox, oy, tx, ty) {
    var sc = Math.max(0, Math.min(ancho - 1, Math.floor(ox)));
    var sf = Math.max(0, Math.min(alto - 1, Math.floor(oy)));
    var tc = Math.max(0, Math.min(ancho - 1, Math.floor(tx)));
    var tf = Math.max(0, Math.min(alto - 1, Math.floor(ty)));

    if (!esPiso(sc, sf)) {
      sc = Math.max(0, Math.min(ancho - 1, Math.round(ox - 0.5)));
      sf = Math.max(0, Math.min(alto - 1, Math.round(oy - 0.5)));
    }
    if (!esPiso(tc, tf)) {
      return { x: tx, y: ty };
    }
    if (sc === tc && sf === tf) {
      return { x: tx, y: ty };
    }

    var total = ancho * alto;
    var padre = new Int32Array(total);
    for (var i = 0; i < total; i++) padre[i] = -1;

    var startIdx = sf * ancho + sc;
    var goalIdx = tf * ancho + tc;
    padre[startIdx] = startIdx;

    var cola = new Int32Array(total);
    var head = 0;
    var tail = 0;
    cola[tail++] = startIdx;

    var dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ];

    var encontrado = false;
    while (head < tail) {
      var curr = cola[head++];
      if (curr === goalIdx) {
        encontrado = true;
        break;
      }
      var cc = curr % ancho;
      var cf = (curr - cc) / ancho;

      for (var d = 0; d < 4; d++) {
        var nc = cc + dirs[d][0];
        var nf = cf + dirs[d][1];
        if (!esPiso(nc, nf)) continue;
        var nIdx = nf * ancho + nc;
        if (padre[nIdx] !== -1) continue;
        padre[nIdx] = curr;
        cola[tail++] = nIdx;
      }
    }

    if (!encontrado) {
      return { x: tx, y: ty };
    }

    var camino = [];
    var cur = goalIdx;
    while (cur !== startIdx && cur !== -1) {
      camino.push(cur);
      cur = padre[cur];
    }
    camino.reverse();

    // Avanza hasta el último nodo del camino con línea recta libre
    var elegidaIdx = camino[0];
    for (var k = 0; k < camino.length; k++) {
      var idx = camino[k];
      var gc = idx % ancho;
      var gf = (idx - gc) / ancho;
      var gx = gc + 0.5;
      var gy = gf + 0.5;
      if (lineaLibre(ox, oy, gx, gy)) {
        elegidaIdx = idx;
      } else {
        break;
      }
    }

    var ec = elegidaIdx % ancho;
    var ef = (elegidaIdx - ec) / ancho;
    if (elegidaIdx === goalIdx) {
      return { x: tx, y: ty };
    }
    return { x: ec + 0.5, y: ef + 0.5 };
  }

  // Evaluar amenaza inmediata de espantos
  var espantoCercano = null;
  var menorDistEspanto = Infinity;
  var algunoPersigue = false;

  for (var i = 0; i < espantos.length; i++) {
    var esp = espantos[i];
    var dEsp = dist(yo.x, yo.y, esp.x, esp.y);
    if (dEsp < menorDistEspanto) {
      menorDistEspanto = dEsp;
      espantoCercano = esp;
    }
    if (esp.teSigue) {
      algunoPersigue = true;
    }
  }

  var peligroCritico = espantoCercano && (espantoCercano.teSigue || menorDistEspanto <= 4.5);

  // Si estamos escondidos
  if (yo.escondido) {
    if (peligroCritico || menorDistEspanto <= 5.5) {
      return {};
    }
    // Salir si no hay peligro inmediato para avanzar hacia objetivo
    return { accion: "dejar_escondite" };
  }

  // Si hay peligro muy cerca y no podemos huir con ventaja, intentar escondite libre cercano
  if (peligroCritico && menorDistEspanto <= 3.2) {
    for (var e = 0; e < esconditesVisibles.length; e++) {
      var esc = esconditesVisibles[e];
      if (esc.libre && dist(yo.x, yo.y, esc.x, esc.y) <= 0.9) {
        return { accion: "esconderse" };
      }
    }
  }

  // Determinar destino principal
  var objetivo = null;
  var accionDeseada = null;

  if (yo.llave) {
    objetivo = { x: porton.x, y: porton.y };
    if (dist(yo.x, yo.y, porton.x, porton.y) <= 0.9) {
      accionDeseada = "escapar";
    }
  } else {
    // Buscar llave visible más cercana
    var mejorLlave = null;
    var mejorDistLlave = Infinity;
    for (var l = 0; l < llavesVisibles.length; l++) {
      var ll = llavesVisibles[l];
      var dLl = dist(yo.x, yo.y, ll.x, ll.y);
      if (dLl < mejorDistLlave) {
        mejorDistLlave = dLl;
        mejorLlave = ll;
      }
    }

    if (mejorLlave) {
      objetivo = { x: mejorLlave.x, y: mejorLlave.y };
      if (mejorDistLlave <= 0.9) {
        accionDeseada = "tomar";
      }
    } else {
      // Marcar sitios de llave visitados si estamos cerca y no hay llave ahí
      for (var s = 0; s < sitiosLlave.length; s++) {
        var st = sitiosLlave[s];
        if (dist(yo.x, yo.y, st.x, st.y) <= 1.1) {
          var keyId = st.x + "," + st.y;
          if (mem.visitadosLlave.indexOf(keyId) === -1) {
            mem.visitadosLlave.push(keyId);
          }
        }
      }

      // Elegir sitio de llave no visitado más cercano, o cualquiera si todos visitados
      var mejorSitio = null;
      var mejorDistSitio = Infinity;
      for (var s2 = 0; s2 < sitiosLlave.length; s2++) {
        var st2 = sitiosLlave[s2];
        var kId2 = st2.x + "," + st2.y;
        if (mem.visitadosLlave.indexOf(kId2) !== -1) continue;
        var dSt = dist(yo.x, yo.y, st2.x, st2.y);
        if (dSt < mejorDistSitio) {
          mejorDistSitio = dSt;
          mejorSitio = st2;
        }
      }

      if (!mejorSitio && sitiosLlave.length > 0) {
        mem.visitadosLlave = [];
        for (var s3 = 0; s3 < sitiosLlave.length; s3++) {
          var st3 = sitiosLlave[s3];
          var dSt3 = dist(yo.x, yo.y, st3.x, st3.y);
          if (dSt3 < mejorDistSitio) {
            mejorDistSitio = dSt3;
            mejorSitio = st3;
          }
        }
      }

      objetivo = mejorSitio ? { x: mejorSitio.x, y: mejorSitio.y } : { x: porton.x, y: porton.y };
    }
  }

  // Si estamos huyendo de un espanto cercano, alejarnos hacia una casilla abierta opuesta
  if (espantoCercano && espantoCercano.teSigue && menorDistEspanto < 5.0) {
    var awayX = yo.x + (yo.x - espantoCercano.x) * 3;
    var awayY = yo.y + (yo.y - espantoCercano.y) * 3;
    objetivo = { x: awayX, y: awayY };
    accionDeseada = null;
  }

  var modo = "caminar";
  var aguante = typeof yo.aguante === "number" ? yo.aguante : 1;

  if (!yo.agotado && aguante > 0.25) {
    if (espantoCercano && espantoCercano.teSigue && menorDistEspanto < 6.5) {
      modo = "correr";
    } else if (
      (yo.llave && dist(yo.x, yo.y, porton.x, porton.y) < 5.0) ||
      (estado.quedan !== undefined && estado.quedan < 22)
    ) {
      modo = "correr";
    } else if (espantoCercano && menorDistEspanto < 8.5 && !algunoPersigue) {
      modo = "sigilo";
    }
  } else if (espantoCercano && menorDistEspanto < 7.5 && aguante > 0.05) {
    modo = "sigilo";
  }

  var siguiente = siguientePasoBFS(yo.x, yo.y, objetivo.x, objetivo.y);
  var orden = {
    ir: { x: Number(siguiente.x.toFixed(3)), y: Number(siguiente.y.toFixed(3)) },
    modo: modo
  };

  if (accionDeseada) {
    orden.accion = accionDeseada;
  }

  return orden;
}
