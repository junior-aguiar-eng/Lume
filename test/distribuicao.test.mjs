import test from "node:test";
import assert from "node:assert/strict";
import {
  cpSync,
  globSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "vite";
import {
  arquivoDispositivo,
  arquivoUnidade,
  dispositivo,
  unidade,
} from "./fixtures/catalogo.mjs";

test("o build descobre novos arquivos, compartilha a fonte e separa a demonstração", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "lume-acervo-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  cpSync("src/dados", join(root, "src/dados"), { recursive: true });

  function gravar({ caminho, dado }) {
    const destino = join(root, caminho);
    mkdirSync(dirname(destino), { recursive: true });
    writeFileSync(destino, JSON.stringify(dado));
  }
  function compilar(outDir, mode = "production") {
    return build({
      root,
      configFile: resolve("vite.config.js"),
      mode,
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
  }
  const lerBuild = (outDir) =>
    import(pathToFileURL(join(root, outDir, "catalogo.mjs")).href);

  const cc = dispositivo();
  const cpc = dispositivo("CPC");
  cpc.texto = "Marcador exclusivo da fonte demonstrativa";
  const primeiro = unidade("tema.um", "Primeiro tema", cc);
  const segundo = unidade("tema.dois", "Segundo tema", cc);
  const amostra = {
    ...unidade("tema.demo", "Marcador exclusivo do modo demonstrativo", cpc),
    situacao: "amostra",
    conferencia: null,
  };
  const foraDoAcervo = unidade(
    "tema.fixture",
    "Marcador exclusivo dos testes",
    cc,
  );
  gravar({ caminho: "test/fixtures/unidade.json", dado: foraDoAcervo });
  for (const d of [cc, cpc]) gravar(arquivoDispositivo(d));
  for (const u of [primeiro, amostra]) gravar(arquivoUnidade(u));

  await compilar("inicial");
  assert.deepEqual(
    (await lerBuild("inicial")).catalogo.unidades.map((u) => u.id),
    [primeiro.id],
  );

  gravar(arquivoUnidade(segundo));
  await compilar("estudo");
  const estudo = await lerBuild("estudo");
  assert.equal(estudo.demonstracao, false);
  assert.deepEqual(
    estudo.catalogo.buscar("1813 CC").map((u) => u.id),
    [primeiro.id, segundo.id],
  );
  assert.deepEqual([...estudo.catalogo.dispositivos.keys()], [cc.id]);
  const saida = join(root, "estudo");
  for (const arquivo of globSync("**/*", { cwd: saida })) {
    const caminho = join(saida, arquivo);
    if (!statSync(caminho).isFile()) continue;
    const bytes = readFileSync(caminho);
    for (const exclusivo of [amostra.titulo, cpc.texto, foraDoAcervo.titulo]) {
      assert.ok(!bytes.includes(exclusivo), arquivo + ": " + exclusivo);
    }
  }

  await compilar("demo", "demonstracao");
  const demo = await lerBuild("demo");
  assert.equal(demo.demonstracao, true);
  assert.deepEqual(
    demo.catalogo.buscar("CPC").map((u) => u.id),
    [amostra.id],
  );
  assert.ok(!demo.catalogo.unidades.some((u) => u.id === foraDoAcervo.id));

  // A unidade inválida é excluída do modo estudo, mas seu erro ainda deve impedir o build.
  amostra.secoes[0].referencias[0].id = "ausente";
  gravar(arquivoUnidade(amostra));
  await assert.rejects(compilar("invalido"), (erro) => {
    assert.match(erro.message, /tema\.demo\.json/);
    assert.match(erro.message, /referencias/);
    return true;
  });
});
