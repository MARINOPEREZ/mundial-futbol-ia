// CIBERNÉTICOS FC — 4-4-2 dinámico
var CL = function(v, a, b) { return v < a ? a : (v > b ? b : v); };
var D = function(ax, ay, bx, by) {
  var dx = ax - bx, dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
};

function decidir(estado) {
  try {
    var C = estado.cancha;
    var B = estado.balon;
    var M = estado.mios;
    var R = estado.rivales || [];
    var sinArquero = (estado.mitad === 4);

    // Predicción simple del balón
    var px = CL(B.x + B.vx * 0.30, 0, 105);
    var py = CL(B.y + B.vy * 0.30, 0, 68);

    // Formación base: arquero, 4 defensas, 4 medios, 2 delanteros
    var base = [
      [5, 34],
      [18, 12], [18, 27], [18, 41], [18, 56],
      [42, 10], [42, 27], [42, 41], [42, 58],
      [68, 24], [68, 44]
    ];

    var i, j, k;
    var poseedor = -1;

    for (i = 0; i < 11; i++) {
      if (D(M[i].x, M[i].y, B.x, B.y) < 1.35) {
        poseedor = i;
        break;
      }
    }

    // Elegir los dos jugadores más cercanos para recuperar
    var candidatos = [];
    for (i = 1; i < 11; i++) {
      candidatos.push({ i: i, d: D(M[i].x, M[i].y, px, py) });
    }
    if (sinArquero) {
      candidatos.push({ i: 0, d: D(M[0].x, M[0].y, px, py) });
    }
    candidatos.sort(function(a, b) { return a.d - b.d; });

    var perseguidor1 = candidatos.length > 0 ? candidatos[0].i : -1;
    var perseguidor2 = candidatos.length > 1 ? candidatos[1].i : -1;

    var ordenes = [];

    for (i = 0; i < 11; i++) {
      var p = M[i];
      var orden = { ir: { x: p.x, y: p.y } };
      var esArquero = (i === 0 && !sinArquero);
      var distanciaBalon = D(p.x, p.y, B.x, B.y);
      var tieneBalon = distanciaBalon < 1.35;

      // Durante el saque rival, respetar la zona de 7 metros
      if (estado.saque === 'rival' && !tieneBalon && distanciaBalon < 8) {
        var ax = p.x - B.x;
        var ay = p.y - B.y;
        var largo = Math.sqrt(ax * ax + ay * ay) || 1;
        orden.ir = {
          x: CL(p.x + (ax / largo) * 5, 1, 104),
          y: CL(p.y + (ay / largo) * 5, 1, 67)
        };
        ordenes.push(orden);
        continue;
      }

      // Acciones con el balón
      if (tieneBalon) {
        if (esArquero) {
          // El arquero despeja largo hacia un lado
          var destinoArquero = (p.y < 34) ? { x: 72, y: 12 } : { x: 72, y: 56 };
          orden.patear = {
            x: destinoArquero.x,
            y: destinoArquero.y,
            fuerza: 0.90,
            altura: 0.55
          };
          ordenes.push(orden);
          continue;
        }

        var distanciaArco = D(p.x, p.y, 105, 34);

        // Tirar desde buena posición
        if (p.x > 72 && Math.abs(p.y - 34) < 24) {
          var tiroY = (p.y < 34) ? 31.6 : 36.4;
          var fuerzaTiro = CL(0.40 + distanciaArco / 55, 0.40, 1.00);

          orden.patear = {
            x: 105,
            y: tiroY,
            fuerza: fuerzaTiro,
            altura: distanciaArco > 28 ? 0.25 : 0
          };
          ordenes.push(orden);
          continue;
        }

        // Buscar el mejor pase: avanza, está abierto y no está demasiado lejos
        var mejorCompanero = -1;
        var mejorPuntaje = -1000000;

        for (j = 0; j < 11; j++) {
          if (j === i) continue;
          if (j === 0 && !sinArquero) continue;

          var q = M[j];
          var avance = q.x - p.x;

          if (avance < -5) continue;

          var distanciaPase = D(p.x, p.y, q.x, q.y);
          if (distanciaPase < 6 || distanciaPase > 45) continue;

          var apertura = 99;

          for (k = 0; k < R.length; k++) {
            var r = R[k];
            var vx = q.x - p.x;
            var vy = q.y - p.y;
            var largo2 = vx * vx + vy * vy || 1;
            var t = CL(((r.x - p.x) * vx + (r.y - p.y) * vy) / largo2, 0, 1);
            var distanciaRival = D(
              r.x, r.y,
              p.x + vx * t,
              p.y + vy * t
            );
            if (distanciaRival < apertura) apertura = distanciaRival;
          }

          var puntaje = avance * 1.2 + Math.min(apertura, 12) * 2 - distanciaPase * 0.15;

          if (puntaje > mejorPuntaje) {
            mejorPuntaje = puntaje;
            mejorCompanero = j;
          }
        }

        if (mejorCompanero >= 0) {
          var receptor = M[mejorCompanero];
          var distanciaReceptor = D(p.x, p.y, receptor.x, receptor.y);
          var fuerzaPase = CL(0.25 + distanciaReceptor / 42, 0.25, 0.95);

          orden.patear = {
            x: CL(receptor.x + receptor.vx * 0.40, 1, 104),
            y: CL(receptor.y + receptor.vy * 0.40, 1, 67),
            fuerza: fuerzaPase,
            altura: distanciaReceptor > 26 ? 0.45 : 0
          };
        } else {
          // Si no hay pase claro, despejar hacia adelante
          orden.patear = {
            x: CL(p.x + 22, 5, 103),
            y: CL(p.y + (34 - p.y) * 0.20, 4, 64),
            fuerza: 0.70,
            altura: 0.35
          };
        }

        ordenes.push(orden);
        continue;
      }

      // Presionar el balón cuando no lo tiene ningún compañero
      if (poseedor < 0 && (i === perseguidor1 || (i === perseguidor2 && px < 40))) {
        orden.ir = { x: px, y: py };
        ordenes.push(orden);
        continue;
      }

      // Arquero: colocarse entre el balón y el centro del arco
      if (esArquero) {
        var dxArco = px - 0;
        var dyArco = py - 34;
        var distanciaAlArco = Math.sqrt(dxArco * dxArco + dyArco * dyArco) || 1;
        var salida = Math.min(9, distanciaAlArco * 0.18);

        orden.ir = {
          x: CL(dxArco / distanciaAlArco * salida, 1.2, 15),
          y: CL(34 + dyArco / distanciaAlArco * salida, 20, 48)
        };
        ordenes.push(orden);
        continue;
      }

      // Apoyo al compañero con balón: avanzar y abrir espacios
      var bx = base[i][0];
      var by = base[i][1];
      var destinoX;
      var destinoY;

      if (poseedor >= 0 && poseedor !== i) {
        destinoX = CL(bx + 15 + (px - 52.5) * 0.30, 2, 100);
        destinoY = CL(by + (py - 34) * 0.35, 3, 65);
      } else {
        destinoX = CL(bx + (px - 52.5) * 0.45, 2, 102);
        destinoY = CL(by + (py - 34) * 0.40, 3, 65);
      }

      orden.ir = { x: destinoX, y: destinoY };
      ordenes.push(orden);
    }

    return ordenes;
  } catch (e) {
    var reserva = [];
    for (var z = 0; z < 11; z++) {
      reserva.push({ ir: { x: 52.5, y: 34 } });
    }
    return reserva;
  }
}
