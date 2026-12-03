// Seno, coseno, arcotangente y exponencial escritos solo con sumas, restas, multiplicaciones y divisiones (algoritmos
// de fdlibm, de dominio público: Sun Microsystems, 1993). Dan el MISMO número, bit a bit, en cualquier navegador y en
// Node. Hacen falta porque Math.sin, Math.cos, Math.atan2 y Math.exp cambian en el último dígito de una versión a otra
// del navegador, y en un partido de 21.600 jugadas ese dígito termina cambiando el marcador (2-dic-2026: el partido
// ChatGPT–Qwen daba 4–1 en Node 24 y 9–1 en Chrome 156). Los resultados oficiales son los de Node; con estas funciones
// el torneo se repite idéntico en los dos (comprobado contra Math de Node 24
// en 20 millones de valores: ni uno distinto).
(function (raiz) {
  "use strict";
  const F = new Float64Array(1), U = new Uint32Array(F.buffer);          // U[1] = palabra alta, U[0] = baja
  const alta = (x) => { F[0] = x; return U[1] | 0; };
  const baja = (x) => { F[0] = x; return U[0] | 0; };
  const conAlta = (h) => { U[1] = h; U[0] = 0; return F[0]; };

  const S1 = -1.66666666666666324348e-01, S2 = 8.33333333332248946124e-03, S3 = -1.98412698298579493134e-04,
    S4 = 2.75573137070700676789e-06, S5 = -2.50507602534068634195e-08, S6 = 1.58969099521155010221e-10;
  function kSin(x, y, iy) {
    const ix = alta(x) & 0x7fffffff;
    if (ix < 0x3e400000) { if ((x | 0) === 0) return x; }
    const z = x * x, v = z * x, r = S2 + z * (S3 + z * (S4 + z * (S5 + z * S6)));
    if (iy === 0) return x + v * (S1 + z * r);
    return x - ((z * (0.5 * y - v * r) - y) - v * S1);
  }
  const C1 = 4.16666666666666019037e-02, C2 = -1.38888888888741095749e-03, C3 = 2.48015872894767294178e-05,
    C4 = -2.75573143513906633035e-07, C5 = 2.08757232129817482790e-09, C6 = -1.13596475577881948265e-11;
  function kCos(x, y) {
    const ix = alta(x) & 0x7fffffff;
    if (ix < 0x3e400000) { if ((x | 0) === 0) return 1; }
    const z = x * x, r = z * (C1 + z * (C2 + z * (C3 + z * (C4 + z * (C5 + z * C6)))));
    if (ix < 0x3FD33333) return 1 - (0.5 * z - (z * r - x * y));
    const qx = ix > 0x3fe90000 ? 0.28125 : conAlta(ix - 0x00200000);
    const hz = 0.5 * z - qx, a = 1 - qx;
    return a - (hz - (z * r - x * y));
  }
  const INVPIO2 = 6.36619772367581382433e-01, PIO2_1 = 1.57079632673412561417e+00, PIO2_1T = 6.07710050650619224932e-11,
    PIO2_2 = 6.07710050630396597660e-11, PIO2_2T = 2.02226624879595063154e-21, PIO2_3 = 2.02226624871116645580e-21,
    PIO2_3T = 8.47842766036889956997e-32;
  const NPIO2 = [0x3FF921FB, 0x400921FB, 0x4012D97C, 0x401921FB, 0x401F6A7A, 0x4022D97C, 0x4025FDBB, 0x402921FB,
    0x402C463A, 0x402F6A7A, 0x4031475C, 0x4032D97C, 0x40346B9C, 0x4035FDBB, 0x40378FDB, 0x403921FB,
    0x403AB41B, 0x403C463A, 0x403DD85A, 0x403F6A7A, 0x40407E4C, 0x4041475C, 0x4042106C, 0x4042D97C,
    0x4043A28C, 0x40446B9C, 0x404534AC, 0x4045FDBB, 0x4046C6CB, 0x40478FDB, 0x404858EB, 0x404921FB];
  let Y0 = 0, Y1 = 0;
  // Devuelve n y deja en Y0 + Y1 el resto de x entre pi/2. null = argumento demasiado grande (no ocurre en el juego).
  function remPio2(x) {
    const hx = alta(x), ix = hx & 0x7fffffff;
    let z, n;
    if (ix <= 0x3fe921fb) { Y0 = x; Y1 = 0; return 0; }
    if (ix < 0x4002d97c) {
      if (hx > 0) {
        z = x - PIO2_1;
        if (ix !== 0x3ff921fb) { Y0 = z - PIO2_1T; Y1 = (z - Y0) - PIO2_1T; }
        else { z -= PIO2_2; Y0 = z - PIO2_2T; Y1 = (z - Y0) - PIO2_2T; }
        return 1;
      }
      z = x + PIO2_1;
      if (ix !== 0x3ff921fb) { Y0 = z + PIO2_1T; Y1 = (z - Y0) + PIO2_1T; }
      else { z += PIO2_2; Y0 = z + PIO2_2T; Y1 = (z - Y0) + PIO2_2T; }
      return -1;
    }
    if (ix <= 0x413921fb) {
      let t = Math.abs(x);
      n = (t * INVPIO2 + 0.5) | 0;
      const fn = n;
      let r = t - fn * PIO2_1, w = fn * PIO2_1T;
      if (n < 32 && ix !== NPIO2[n - 1]) Y0 = r - w;
      else {
        const j = ix >> 20;
        Y0 = r - w;
        let i = j - ((alta(Y0) >> 20) & 0x7ff);
        if (i > 16) {
          t = r; w = fn * PIO2_2; r = t - w; w = fn * PIO2_2T - ((t - r) - w); Y0 = r - w;
          i = j - ((alta(Y0) >> 20) & 0x7ff);
          if (i > 49) { t = r; w = fn * PIO2_3; r = t - w; w = fn * PIO2_3T - ((t - r) - w); Y0 = r - w; }
        }
      }
      Y1 = (r - Y0) - w;
      if (hx < 0) { Y0 = -Y0; Y1 = -Y1; return -n; }
      return n;
    }
    return null;
  }
  function sin(x) {
    x = +x;
    const ix = alta(x) & 0x7fffffff;
    if (ix <= 0x3fe921fb) return kSin(x, 0, 0);
    if (ix >= 0x7ff00000) return NaN;
    const n = remPio2(x);
    if (n === null) return Math.sin(x);
    switch (n & 3) { case 0: return kSin(Y0, Y1, 1); case 1: return kCos(Y0, Y1); case 2: return -kSin(Y0, Y1, 1); default: return -kCos(Y0, Y1); }
  }
  function cos(x) {
    x = +x;
    const ix = alta(x) & 0x7fffffff;
    if (ix <= 0x3fe921fb) return kCos(x, 0);
    if (ix >= 0x7ff00000) return NaN;
    const n = remPio2(x);
    if (n === null) return Math.cos(x);
    switch (n & 3) { case 0: return kCos(Y0, Y1); case 1: return -kSin(Y0, Y1, 1); case 2: return -kCos(Y0, Y1); default: return kSin(Y0, Y1, 1); }
  }

  const ATHI = [4.63647609000806093515e-01, 7.85398163397448278999e-01, 9.82793723247329054082e-01, 1.57079632679489655800e+00];
  const ATLO = [2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17, 6.12323399573676603587e-17];
  const AT = [3.33333333333329318027e-01, -1.99999999998764832476e-01, 1.42857142725034663711e-01, -1.11111104054623557880e-01,
    9.09088713343650656196e-02, -7.69187620504482999495e-02, 6.66107313738753120669e-02, -5.83357013379057348645e-02,
    4.97687799461593236017e-02, -3.65315727442169155270e-02, 1.62858201153657823623e-02];
  function atan(x) {
    x = +x;
    const hx = alta(x), ix = hx & 0x7fffffff;
    let id;
    if (ix >= 0x44100000) {
      if (x !== x) return NaN;
      return hx > 0 ? ATHI[3] + ATLO[3] : -ATHI[3] - ATLO[3];
    }
    if (ix < 0x3fdc0000) {
      if (ix < 0x3e200000) return x;
      id = -1;
    } else {
      x = Math.abs(x);
      if (ix < 0x3ff30000) {
        if (ix < 0x3fe60000) { id = 0; x = (2.0 * x - 1) / (2.0 + x); }
        else { id = 1; x = (x - 1) / (x + 1); }
      } else if (ix < 0x40038000) { id = 2; x = (x - 1.5) / (1 + 1.5 * x); }
      else { id = 3; x = -1.0 / x; }
    }
    const z = x * x, w = z * z;
    const s1 = z * (AT[0] + w * (AT[2] + w * (AT[4] + w * (AT[6] + w * (AT[8] + w * AT[10])))));
    const s2 = w * (AT[1] + w * (AT[3] + w * (AT[5] + w * (AT[7] + w * AT[9]))));
    if (id < 0) return x - x * (s1 + s2);
    const r = ATHI[id] - ((x * (s1 + s2) - ATLO[id]) - x);
    return hx < 0 ? -r : r;
  }
  const TINY = 1.0e-300, PI_O_4 = 7.8539816339744827900E-01, PI_O_2 = 1.5707963267948965580E+00, PI = 3.1415926535897931160E+00,
    PI_LO = 1.2246467991473531772E-16;
  function atan2(y, x) {
    y = +y; x = +x;
    if (x !== x || y !== y) return NaN;
    const hx = alta(x), lx = baja(x), hy = alta(y), ly = baja(y), ix = hx & 0x7fffffff, iy = hy & 0x7fffffff;
    if (((hx - 0x3ff00000) | lx) === 0) return atan(y);
    let m = ((hy >> 31) & 1) | ((hx >> 30) & 2);
    if ((iy | ly) === 0) { switch (m) { case 0: case 1: return y; case 2: return PI + TINY; default: return -PI - TINY; } }
    if ((ix | lx) === 0) return hy < 0 ? -PI_O_2 - TINY : PI_O_2 + TINY;
    if (ix === 0x7ff00000) {
      if (iy === 0x7ff00000) { switch (m) { case 0: return PI_O_4 + TINY; case 1: return -PI_O_4 - TINY; case 2: return 3.0 * PI_O_4 + TINY; default: return -3.0 * PI_O_4 - TINY; } }
      switch (m) { case 0: return 0; case 1: return -0; case 2: return PI + TINY; default: return -PI - TINY; }
    }
    if (iy === 0x7ff00000) return hy < 0 ? -PI_O_2 - TINY : PI_O_2 + TINY;
    const k = (iy - ix) >> 20;
    let z;
    if (k > 60) { z = PI_O_2 + 0.5 * PI_LO; m &= 1; }
    else if (hx < 0 && k < -60) z = 0.0;
    else z = atan(Math.abs(y / x));
    switch (m) { case 0: return z; case 1: return -z; case 2: return PI - (z - PI_LO); default: return (z - PI_LO) - PI; }
  }

  const LN2HI = 6.93147180369123816490e-01, LN2LO = 1.90821492927058770002e-10, INVLN2 = 1.44269504088896338700e+00,
    P1 = 1.66666666666666019037e-01, P2 = -2.77777777770155933842e-03, P3 = 6.61375632143793436117e-05,
    P4 = -1.65339022054652515390e-06, P5 = 4.13813679705723846039e-08;
  function exp(x) {
    x = +x;
    if (x !== x) return NaN;
    if (x === 1) return 2.718281828459045;                               // V8 devuelve la constante e
    let hx = alta(x);
    const xsb = (hx >> 31) & 1;
    hx &= 0x7fffffff;
    if (hx >= 0x40862E42) {
      if (hx >= 0x7ff00000) return xsb === 0 ? x : 0.0;
      if (x > 7.09782712893383973096e+02) return Infinity;
      if (x < -7.45133219101941108420e+02) return 0;
    }
    let hi = 0, lo = 0, k = 0;
    if (hx > 0x3fd62e42) {
      if (hx < 0x3FF0A2B2) { hi = xsb ? x + LN2HI : x - LN2HI; lo = xsb ? -LN2LO : LN2LO; k = 1 - xsb - xsb; }
      else { k = (INVLN2 * x + (xsb ? -0.5 : 0.5)) | 0; const t = k; hi = x - t * LN2HI; lo = t * LN2LO; }
      x = hi - lo;
    } else if (hx < 0x3e300000) return 1 + x;
    const t = x * x, c = x - t * (P1 + t * (P2 + t * (P3 + t * (P4 + t * P5))));
    if (k === 0) return 1 - ((x * c) / (c - 2.0) - x);
    const y = 1 - ((lo - (x * c) / (2.0 - c)) - hi);
    if (k >= -1021) { if (k === 1024) return y * 2.0 * 8.98846567431158e307; return y * conAlta(0x3ff00000 + (k << 20)); }
    return y * conAlta(0x3ff00000 + ((k + 1000) << 20)) * 9.33263618503218878990e-302;
  }

  const API = { sin, cos, atan, atan2, exp };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else raiz.Mates = API;
})(typeof self !== "undefined" ? self : this);
