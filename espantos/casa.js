// La casona de «La noche de los espantos» (video 21 de MenteXYZ).
// Una rejilla de casillas de 1 x 1: «#» es pared (o un obstáculo: la fuente y los árboles del patio); cada letra es
// el piso de una sala y «+» es una puerta o un arco. El plano es el MISMO para todos y todos lo conocen (va completo
// en estado.casa). Las coordenadas son continuas: el centro de la casilla (columna 4, fila 2) es el punto (4.5, 2.5);
// x crece hacia la derecha (este) e y hacia ABAJO (sur). El portón, la única salida, está al sur, al fondo del zaguán.
(function (raiz) {
  "use strict";

  //            0         1         2         3
  //            012345678901234567890123456789012
  const PLANO = [
    /*  0 */ "#################################",
    /*  1 */ "#aaaaaaa#bbbbbbb#ccccccc#ddddddd#",
    /*  2 */ "#aaaaaaa#bbbbbbb#ccccccc#ddddddd#",
    /*  3 */ "#aaaaaaa+bbbbbbb#ccccccc+ddddddd#",
    /*  4 */ "#aaaaaaa#bbbbbbb#ccccccc#ddddddd#",
    /*  5 */ "####+#######+#######+#######+####",
    /*  6 */ "#nnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn#",
    /*  7 */ "##+####o####+###+###+####e####+##",
    /*  8 */ "#fffff#o#ppppppppppppppp#e#hhhhh#",
    /*  9 */ "#fffff+o+pp#ppppppppp#pp#e+hhhhh#",
    /* 10 */ "#fffff#o#pppppp###pppppp#e#hhhhh#",
    /* 11 */ "###+###o#pppppp###pppppp+e###+###",
    /* 12 */ "#ggggg#o#pppppp###pppppp#e#iiiii#",
    /* 13 */ "#ggggg+o+pp#ppppppppp#pp#e+iiiii#",
    /* 14 */ "#ggggg#o#ppppppppppppppp#e#iiiii#",
    /* 15 */ "##+####o####+###+###+####e####+##",
    /* 16 */ "#sssssssssssssssssssssssssssssss#",
    /* 17 */ "###+######+#####+#####+#####+####",
    /* 18 */ "#jjjjjj#kkkkkk#zzz#llllll#mmmmmm#",
    /* 19 */ "#jjjjjj#kkkkkk#zzz#llllll#mmmmmm#",
    /* 20 */ "#jjjjjj+kkkkkk#zzz#llllll+mmmmmm#",
    /* 21 */ "#jjjjjj#kkkkkk#zzz#llllll#mmmmmm#",
    /* 22 */ "#################################",
  ];

  // letra → [nombre, tipo]. Los «pasillo» son de una casilla de ancho; las «sala» son cuartos; el patio es abierto.
  const SALAS = {
    a: ["la capilla", "sala"], b: ["la sala", "sala"], c: ["la biblioteca", "sala"], d: ["la alcoba", "sala"],
    n: ["el corredor norte", "pasillo"], s: ["el corredor sur", "pasillo"],
    o: ["el corredor oeste", "pasillo"], e: ["el corredor este", "pasillo"],
    f: ["la cocina", "sala"], g: ["la despensa", "sala"], h: ["el comedor", "sala"], i: ["el cuarto de huéspedes", "sala"],
    p: ["el patio", "patio"],
    j: ["la bodega", "sala"], k: ["el cuarto de servicio", "sala"], z: ["el zaguán", "sala"],
    l: ["la caballeriza", "sala"], m: ["el cuarto del capataz", "sala"],
  };

  // Escondites: [columna, fila, nombre]. Cabe UN explorador en cada uno. No estorban el paso.
  const ESCONDITES = [
    [1, 1, "el confesionario"], [15, 1, "el armario de la sala"], [17, 4, "detrás del estante"], [31, 1, "bajo la cama"],
    [10, 6, "bajo la banca"],
    [1, 8, "la alacena"], [31, 8, "bajo la mesa"],
    [1, 14, "tras los costales"], [9, 14, "la pila de leña"], [31, 14, "el ropero"],
    [13, 18, "el baúl"], [1, 21, "el barril"], [19, 21, "el montón de heno"], [31, 21, "bajo el catre"],
  ];

  // Sitios donde PUEDE aparecer una llave (cada noche se sortean C.LLAVES de ellos con la semilla). Ninguno en el
  // patio ni junto al zaguán: el más cercano queda a unas 20 casillas de camino del portón y el más lejano a unas 31.
  const SITIOS_LLAVE = [
    [4, 2], [12, 2], [21, 2], [28, 2],          // capilla, sala, biblioteca, alcoba
    [4, 9], [4, 13],                            // cocina, despensa
    [29, 9], [28, 13],                          // comedor, cuarto de huéspedes
    [4, 20], [29, 20],                          // bodega, cuarto del capataz
  ];

  // Las 7 entradas y el portón. Entran juntos y el portón se cierra detrás. Las 7 entradas son EL MISMO punto del
  // zaguán (los exploradores no se estorban: caben todos): en la primera prueba, con 7 copias del mismo personaje
  // repartidas por casillas distintas del zaguán, el que quedaba junto a la puerta salía el 79 % de las noches y los
  // del fondo el 27 %. El número de entrada (1 a 7) sigue rotando: decide el azar privado de cada explorador.
  const ENTRADAS = [[16, 19], [16, 19], [16, 19], [16, 19], [16, 19], [16, 19], [16, 19]];
  const PORTON = [16, 21];

  // Puntos por los que Juan Machete hace su ronda y La Llorona vaga (los escogen con su propio azar).
  const RONDA = [
    [4, 3], [12, 3], [20, 3], [28, 3],                                  // salas del norte
    [7, 6], [16, 6], [25, 6], [1, 6], [31, 6],                          // corredor norte
    [3, 9], [3, 13], [29, 9], [29, 13],                                 // alas oeste y este
    [7, 11], [25, 11], [12, 11], [20, 11], [16, 8], [16, 14],           // corredores laterales y patio
    [7, 16], [16, 16], [25, 16], [1, 16], [31, 16],                     // corredor sur
    [3, 19], [10, 19], [16, 19], [22, 19], [28, 19],                    // ala sur (y el zaguán)
  ];
  // En la madrugada Juan ronda solo el SUR: los puntos de esta fila hacia abajo (el corredor sur y sus cuartos).
  const FILA_SUR = 16;
  // Dónde empieza cada espanto (se sortea con la semilla): siempre lejos del zaguán.
  const INICIO_LLORONA = [[4, 3], [12, 3], [20, 3], [28, 3]];
  const INICIO_JUAN = [[7, 6], [16, 6], [25, 6]];

  const centro = (c) => ({ x: c[0] + 0.5, y: c[1] + 0.5 });

  function armar(nombre, plano, salasDef, escondites, sitios, entradas, porton, ronda, inicioLlorona, inicioJuan) {
    const alto = plano.length, ancho = plano[0].length;
    for (const f of plano) if (f.length !== ancho) throw new Error("Plano: fila de largo distinto: " + f);
    const rejilla = plano.map((f) => f.replace(/[^#]/g, "."));
    const letras = Object.keys(salasDef);
    const salas = letras.map((l, i) => ({ i, letra: l, nombre: salasDef[l][0], tipo: salasDef[l][1], x0: 1e9, y0: 1e9, x1: -1, y1: -1, casillas: 0 }));
    const salaDe = new Array(ancho * alto).fill(-1);
    const puertas = [];
    for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) {
      const ch = plano[y][x];
      if (ch === "#" || ch === "+") continue;
      const k = letras.indexOf(ch);
      if (k < 0) throw new Error("Plano: letra sin sala: " + ch);
      salaDe[x + y * ancho] = k;
      const s = salas[k];
      s.x0 = Math.min(s.x0, x); s.y0 = Math.min(s.y0, y); s.x1 = Math.max(s.x1, x + 1); s.y1 = Math.max(s.y1, y + 1); s.casillas++;
    }
    // Una puerta pertenece al pasillo que toca; si une dos cuartos, al de arriba o al de la izquierda.
    const vecinos = [[0, -1], [-1, 0], [0, 1], [1, 0]];
    for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) {
      if (plano[y][x] !== "+") continue;
      let elegida = -1;
      const une = [];
      for (const [dx, dy] of vecinos) {
        const k = letras.indexOf((plano[y + dy] || "")[x + dx]);
        if (k < 0) continue;
        une.push(salas[k].nombre);
        if (elegida < 0 || (salas[k].tipo === "pasillo" && salas[elegida].tipo !== "pasillo")) elegida = k;
      }
      if (elegida < 0) throw new Error("Plano: puerta suelta en " + x + "," + y);
      salaDe[x + y * ancho] = elegida;
      puertas.push({ x: x + 0.5, y: y + 0.5, une });
    }
    const salaEn = (c) => {
      const k = salaDe[c[0] + c[1] * ancho];
      if (k < 0) throw new Error("Plano: el punto " + c + " cae en una pared");
      return k;
    };
    const casa = {
      nombre, ancho, alto, rejilla, salaDe,
      salas: salas.map((s) => ({ nombre: s.nombre, tipo: s.tipo, x0: s.x0, y0: s.y0, x1: s.x1, y1: s.y1 })),
      puertas,
      escondites: escondites.map((e, i) => ({ id: i, nombre: e[2], x: e[0] + 0.5, y: e[1] + 0.5, sala: salas[salaEn(e)].nombre })),
      sitiosLlave: sitios.map((c) => ({ x: c[0] + 0.5, y: c[1] + 0.5, sala: salas[salaEn(c)].nombre })),
      entradas: entradas.map((c) => { salaEn(c); return centro(c); }),
      porton: Object.assign(centro(porton), { sala: salas[salaEn(porton)].nombre }),
      ronda: ronda.map((c) => { salaEn(c); return Object.assign(centro(c), { sur: c[1] >= FILA_SUR }); }),
      inicioLlorona: inicioLlorona.map((c) => { salaEn(c); return centro(c); }),
      inicioJuan: inicioJuan.map((c) => { salaEn(c); return centro(c); }),
    };
    // Lo que se le entrega a cada explorador (sin las rondas ni los puntos de salida de los espantos).
    casa.publica = function () {
      return {
        nombre: casa.nombre, ancho, alto,
        rejilla: rejilla.slice(),
        salas: casa.salas.map((s) => Object.assign({}, s)),
        puertas: casa.puertas.map((p) => ({ x: p.x, y: p.y, une: p.une.slice() })),
        escondites: casa.escondites.map((e) => Object.assign({}, e)),
        sitiosLlave: casa.sitiosLlave.map((s) => Object.assign({}, s)),
        porton: Object.assign({}, casa.porton),
      };
    };
    return casa;
  }

  // Dibujo de control en texto: E escondite, k sitio de llave, e entrada, P portón, · ronda.
  function dibujar(casa) {
    const m = casa.rejilla.map((f) => f.split(""));
    const pon = (p, ch) => { m[Math.floor(p.y)][Math.floor(p.x)] = ch; };
    casa.ronda.forEach((p) => pon(p, "·"));
    casa.puertas.forEach((p) => pon(p, "+"));
    casa.sitiosLlave.forEach((p) => pon(p, "k"));
    casa.escondites.forEach((p) => pon(p, "E"));
    casa.entradas.forEach((p) => pon(p, "e"));
    pon(casa.porton, "P");
    return m.map((f) => f.join("").replace(/\./g, " ")).join("\n");
  }

  const API = { casona: armar("la casona", PLANO, SALAS, ESCONDITES, SITIOS_LLAVE, ENTRADAS, PORTON, RONDA, INICIO_LLORONA, INICIO_JUAN), armar, dibujar };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else raiz.Casa = API;
})(typeof window !== "undefined" ? window : globalThis);
