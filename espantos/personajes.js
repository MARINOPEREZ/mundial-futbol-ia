// Carga los personajes tontos de tontos/*.js (solo Node) y arma tontos/paquete.js para que el visor los lea con una
// etiqueta <script> (así funciona abriendo visor.html directamente, sin servidor).
const fs = require("fs"), path = require("path");
const carpeta = path.join(__dirname, "tontos");

const COLORES = ["#e6194b", "#3cb44b", "#ffe119", "#4363d8", "#f58231", "#42d4f4", "#f032e6", "#bfef45", "#fabed4", "#9a6324", "#dcbeff", "#469990"];

function cargar() {
  return fs.readdirSync(carpeta).filter((f) => f.endsWith(".js") && f !== "paquete.js").sort()
    .map((f, i) => {
      const id = f.replace(/\.js$/, "");
      // Saltos de línea de Unix siempre: que el paquete y las noches no dependan de cómo guardó el archivo cada máquina.
      return { id, nombre: id.replace(/_/g, " "), color: COLORES[i % COLORES.length], codigo: fs.readFileSync(path.join(carpeta, f), "utf8").replace(/\r\n/g, "\n") };
    });
}

function empaquetar() {
  const texto = "// Generado por personajes.js a partir de tontos/*.js (no editar a mano): node personajes.js\n" +
    "window.TONTOS = " + JSON.stringify(cargar(), null, 1) + ";\n";
  const destino = path.join(carpeta, "paquete.js");
  if (!fs.existsSync(destino) || fs.readFileSync(destino, "utf8") !== texto) fs.writeFileSync(destino, texto);
  return destino;
}

module.exports = { cargar, empaquetar, COLORES };
if (require.main === module) console.log("Paquete para el visor: " + empaquetar());
