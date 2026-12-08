import test from "node:test";
import assert from "node:assert/strict";
import {
  cpSync,
  globSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "vite";
import { hashDoTexto } from "../src/dados/importacao-lei.js";
import { dispositivosDaLei } from "../src/dados/lei-integral.js";
import {
  arquivoDispositivo,
  arquivoUnidade,
  dispositivo,
  unidade,
} from "./fixtures/catalogo.mjs";

const lei = () => {
  const texto = "Art. 1º O texto importado do código de teste.";
  return {
    formato: 1,
    sigla: "LT",
    diploma: "Lei de Teste",
    situacao: "importado",
    versaoNormativa: "Lei de teste",
    fonte: {
      orgao: "Fonte de teste",
      url: "https://exemplo.gov.br/lei.html",
      importadoEm: "2026-12-05",
    },
    capitulos: [
      {
        localizacao: [{ nivel: "Parte", titulo: "Parte Geral" }],
        artigos: [{ artigo: "1", texto, versaoTexto: hashDoTexto(texto) }],
      },
    ],
  };
};

test("o build publica a lei integral em módulo próprio e recusa texto adulterado", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "lume-lei-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  cpSync("src/dados", join(root, "src/dados"), { recursive: true });
  cpSync("src/dominio/artigos.js", join(root, "src/dominio/artigos.js"));
  const gravar = (caminho, dado) => {
    const destino = join(root, caminho);
    mkdirSync(dirname(destino), { recursive: true });
    writeFileSync(destino, JSON.stringify(dado));
  };
  const compilar = (outDir) =>
    build({
      root,
      configFile: resolve("vite.config.js"),
      logLevel: "silent",
      build: {
        outDir,
        lib: {
          entry: join(root, "src/dados/unidade.js"),
          formats: ["es"],
          fileName: () => "catalogo.mjs",
        },
      },
    });
  const curado = dispositivo();
  for (const arquivo of [
    arquivoDispositivo(curado),
    arquivoUnidade(unidade("tema.um", "Tema", curado)),
  ])
    gravar(arquivo.caminho, arquivo.dado);
  gravar("acervo/lei-integral/lt.json", lei());

  await compilar("saida");
  const publicado = await import(
    pathToFileURL(join(root, "saida/catalogo.mjs")).href
  );
  // A lei integral não entra no catálogo inicial: chega por módulo próprio.
  assert.deepEqual([...publicado.catalogo.dispositivos.keys()], [curado.id]);
  assert.deepEqual(
    publicado.leis.map(({ carregar, ...resumo }) => (carregar, resumo)),
    [
      {
        sigla: "LT",
        diploma: "Lei de Teste",
        artigos: 1,
        importadoEm: "2026-12-05",
        orgao: "Fonte de teste",
      },
    ],
  );
  assert.ok(
    globSync("*", { cwd: join(root, "saida") }).some(
      (f) => f !== "catalogo.mjs",
    ),
    "o módulo da lei fica em arquivo separado",
  );
  const { default: arquivo } = await publicado.leis[0].carregar();
  const [importado] = dispositivosDaLei(arquivo);
  assert.equal(importado.id, "lt.1.v1");
  assert.equal(importado.situacao, "importado");
  const bytes = readFileSync(join(root, "saida/catalogo.mjs"));
  assert.ok(!bytes.includes("O texto importado do código de teste"));

  // Texto alterado sem refazer o hash, ou arquivo com nome fora da sigla.
  const adulterada = lei();
  adulterada.capitulos[0].artigos[0].texto += " alterado";
  gravar("acervo/lei-integral/lt.json", adulterada);
  await assert.rejects(compilar("adulterada"), /versaoTexto não confere/);
  gravar("acervo/lei-integral/lt.json", lei());
  gravar("acervo/lei-integral/outro.json", lei());
  await assert.rejects(compilar("nome"), /nome do arquivo/);
});
