const NOMBRE = "Equilibrio";

function _esNumero(v) {
  return typeof v === "number" && isFinite(v);
}

function _analizarArquero(tanda) {
  const a = { L: 0, R: 0, W: 0, sy: 0, ny: 0 };

  function verArquero(ar) {
    if (!ar) return;

    if (ar.modo === "saltar" && _esNumero(ar.x)) {
      if (ar.x < -0.5) a.L++;
      else if (ar.x > 0.5) a.R++;
      else a.W++;

      if (_esNumero(ar.y)) {
        a.sy += ar.y;
        a.ny++;
      }
    } else {
      a.W++;
    }
  }

  if (tanda && tanda.historial) {
    for (let i = 0; i < tanda.historial.length; i++) {
      const h = tanda.historial[i];
      if (h && h.pateador === "propio") verArquero(h.arquero);
    }
  }

  if (tanda && tanda.rivalAntes) {
    for (let i = 0; i < tanda.rivalAntes.length; i++) {
      const h = tanda.rivalAntes[i];
      if (h && h.rol === "atajar") verArquero(h.arquero);
    }
  }

  a.n = a.L + a.R + a.W;
  return a;
}

function _analizarPateador(tanda) {
  const s = { L: 0, R: 0, C: 0, sy: 0, n: 0 };

  function verTiro(tiro) {
    if (!tiro || !_esNumero(tiro.x) || !_esNumero(tiro.y)) return;

    if (tiro.x < -1.1) s.L++;
    else if (tiro.x > 1.1) s.R++;
    else s.C++;

    s.sy += tiro.y;
    s.n++;
  }

  if (tanda && tanda.historial) {
    for (let i = 0; i < tanda.historial.length; i++) {
      const h = tanda.historial[i];
      if (h && h.pateador === "rival") verTiro(h.tiro);
    }
  }

  if (tanda && tanda.rivalAntes) {
    for (let i = 0; i < tanda.rivalAntes.length; i++) {
      const h = tanda.rivalAntes[i];
      if (h && h.rol === "patear") verTiro(h.tiro);
    }
  }

  return s;
}

function patear(tanda) {
  const a = _analizarArquero(tanda);

  let prediccion = "";
  let confianza = 0;

  if (a.n >= 3) {
    const maximo = Math.max(a.L, a.R, a.W);
    confianza = maximo / a.n;

    if (confianza >= 0.5) {
      if (maximo === a.L) prediccion = "L";
      else if (maximo === a.R) prediccion = "R";
      else prediccion = "W";
    }
  }

  let altura = 1.2;
  let fuerza = 0.8;

  if (a.ny >= 4) {
    const promedioY = a.sy / a.ny;

    if (promedioY < 0.95) {
      altura = 1.78;
      fuerza = 0.64;
    } else if (promedioY > 1.55) {
      altura = 0.55;
      fuerza = 0.78;
    }
  }

  const r = Math.random();
  let lado;

  if (prediccion === "L") {
    if (r < 0.62) lado = "R";
    else if (r < 0.87) lado = "C";
    else lado = "L";
  } else if (prediccion === "R") {
    if (r < 0.62) lado = "L";
    else if (r < 0.87) lado = "C";
    else lado = "R";
  } else if (prediccion === "W") {
    lado = r < 0.5 ? "L" : "R";
  } else {
    if (r < 0.34) lado = "L";
    else if (r < 0.68) lado = "R";
    else lado = "C";
  }

  if (lado === "C") {
    return { x: 0, y: 1.2, fuerza: 1 };
  }

  if (lado === "L") {
    return { x: -2.8, y: altura, fuerza: fuerza };
  }

  return { x: 2.8, y: altura, fuerza: fuerza };
}

function atajar(tanda) {
  const s = _analizarPateador(tanda);

  let prediccion = "";
  let confianza = 0;

  if (s.n >= 3) {
    const maximo = Math.max(s.L, s.R, s.C);
    confianza = maximo / s.n;

    if (confianza >= 0.5) {
      if (maximo === s.L) prediccion = "L";
      else if (maximo === s.R) prediccion = "R";
      else prediccion = "C";
    }
  }

  let probEsperar = 0.035;

  if (s.n >= 4 && s.C / s.n >= 0.28) {
    probEsperar = 0.55;
  }

  if (Math.random() < probEsperar) {
    return { modo: "esperar" };
  }

  let x;

  if (prediccion === "L") {
    x = Math.random() < 0.85 ? -3 : 3;
  } else if (prediccion === "R") {
    x = Math.random() < 0.85 ? 3 : -3;
  } else {
    x = Math.random() < 0.5 ? -3 : 3;
  }

  let y = 1.2;

  if (s.n >= 4) {
    const promedioY = s.sy / s.n;

    if (promedioY > 1.45) y = 1.35;
    else if (promedioY < 0.9) y = 1.05;
  }

  return { modo: "saltar", x: x, y: y };
}
