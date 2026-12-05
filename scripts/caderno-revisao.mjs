import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { criarCatalogo } from "../src/dados/catalogo.js";
import { validarAcervo } from "../src/dados/contrato.js";
import { caderno } from "../src/interface/caderno.js";

function catalogoEditorial() {
  const raiz = join(import.meta.dirname, "..");
  const unidades = [];
  const dispositivos = [];
  const mapas = [];
  for (const arquivo of globSync("acervo/**/*.json", { cwd: raiz }).sort()) {
    const caminho = arquivo.replaceAll("\\", "/");
    // A lei integral importada (F17) não é conteúdo editorial.
    if (caminho.startsWith("acervo/lei-integral/")) continue;
    const dado = JSON.parse(readFileSync(join(raiz, arquivo), "utf8"));
    const lista = caminho.startsWith("acervo/dispositivos/")
      ? dispositivos
      : caminho.startsWith("acervo/mapas/")
        ? mapas
        : unidades;
    lista.push({ caminho, dado });
  }
  validarAcervo(unidades, dispositivos, mapas);
  // A revisão inclui unidades pendentes. O recorte da distribuição de estudo é independente.
  return criarCatalogo({
    unidades: unidades.map(({ dado }) => dado),
    dispositivos: dispositivos.map(({ dado }) => dado),
  });
}

try {
  const [id, ...extras] = process.argv.slice(2);
  if (!id || extras.length)
    throw new Error("Uso: node scripts/caderno-revisao.mjs <id-da-unidade>");
  const { unidades, dispositivos } = catalogoEditorial();
  const unidade = unidades.find((u) => u.id === id);
  if (!unidade) throw new Error("Unidade ausente do acervo: " + id);
  process.stdout.write(caderno(unidade, dispositivos));
} catch (erro) {
  process.stderr.write(erro.message + "\n");
  process.exitCode = 1;
}
