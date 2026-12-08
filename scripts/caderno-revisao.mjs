import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { criarCatalogo } from "../src/dados/catalogo.js";
import { validarAcervo } from "../src/dados/contrato.js";
import { caderno, cadernoDoMapa } from "../src/interface/caderno.js";

function catalogoEditorial() {
  const raiz = join(import.meta.dirname, "..");
  const unidades = [];
  const dispositivos = [];
  const mapas = [];
  const institutos = [];
  const laboratorios = [];
  for (const arquivo of globSync("acervo/**/*.json", { cwd: raiz }).sort()) {
    const caminho = arquivo.replaceAll("\\", "/");
    // A lei integral importada (F17) não é conteúdo editorial.
    if (caminho.startsWith("acervo/lei-integral/")) continue;
    const dado = JSON.parse(readFileSync(join(raiz, arquivo), "utf8"));
    const lista = caminho.startsWith("acervo/dispositivos/")
      ? dispositivos
      : caminho.startsWith("acervo/mapas/")
        ? mapas
        : caminho.startsWith("acervo/institutos/")
          ? institutos
          : caminho.startsWith("acervo/laboratorios/")
            ? laboratorios
            : unidades;
    lista.push({ caminho, dado });
  }
  validarAcervo(unidades, dispositivos, mapas, institutos, laboratorios);
  // A revisão inclui unidades e mapas pendentes. O recorte de estudo é independente.
  return criarCatalogo({
    unidades: unidades.map(({ dado }) => dado),
    dispositivos: dispositivos.map(({ dado }) => dado),
    mapas: mapas.map(({ dado }) => dado),
  });
}

try {
  const args = process.argv.slice(2);
  const flagMapa = args[0] === "--mapa";
  const id = flagMapa ? args[1] : args[0];
  if (!id || args.length > (flagMapa ? 2 : 1))
    throw new Error(
      "Uso: node scripts/caderno-revisao.mjs [--mapa] <id-da-unidade-ou-mapa>",
    );
  const { unidades, dispositivos, mapas } = catalogoEditorial();
  const mapa = mapas.find((m) => m.id === id);
  const unidade = !flagMapa && unidades.find((u) => u.id === id);
  if (unidade) process.stdout.write(caderno(unidade, dispositivos));
  else if (mapa) process.stdout.write(cadernoDoMapa(mapa, dispositivos));
  else
    throw new Error(
      (flagMapa ? "Mapa" : "Unidade ou mapa") + " ausente do acervo: " + id,
    );
} catch (erro) {
  process.stderr.write(erro.message + "\n");
  process.exitCode = 1;
}
