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
  cpSync("src/dominio/artigos.js", join(root, "src/dominio/artigos.js"));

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
  const lerBuild = (outDir, versao = "") =>
    import(
      pathToFileURL(join(root, outDir, "catalogo.mjs")).href + "?" + versao
    );

  const cc = dispositivo();
  const cpc = dispositivo("CPC");
  cpc.texto = "Marcador exclusivo da fonte demonstrativa";
  const primeiro = unidade("tema.um", "Primeiro tema", cc);
  const segundo = unidade("tema.dois", "Segundo tema", cc);
  primeiro.vigenteAte = "2099-12-31";
  const original = primeiro.perguntas[0];
  segundo.perguntas = [
    { perguntaId: original.id, secaoId: segundo.secoes[0].id },
  ];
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
  assert.deepEqual(estudo.catalogo.perguntas, [original]);
  assert.deepEqual(estudo.catalogo.unidades[1].perguntas, [
    { ...original, secaoId: segundo.secoes[0].id },
  ]);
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

  // Reabre o mesmo bundle em data posterior à vigência da unidade de origem.
  t.mock.timers.enable({
    apis: ["Date"],
    now: new Date("2100-01-01T12:00:00Z"),
  });
  try {
    const reaberto = await lerBuild("estudo", "outra-data");
    assert.deepEqual(reaberto.catalogo.unidades, []);
    assert.deepEqual(reaberto.catalogo.perguntas, []);
  } finally {
    t.mock.timers.reset();
  }

  for (const situacao of ["pendente", "retirado"]) {
    gravar(arquivoUnidade({ ...primeiro, situacao, conferencia: null }));
    await compilar(situacao);
    assert.deepEqual((await lerBuild(situacao)).catalogo.unidades, []);
    const bytes = readFileSync(join(root, situacao, "catalogo.mjs"));
    for (const exclusivo of [original.id, original.resposta, segundo.titulo])
      assert.ok(!bytes.includes(exclusivo));
  }
  gravar(arquivoUnidade(primeiro));

  // A unidade inválida é excluída do modo estudo, mas seu erro ainda deve impedir o build.
  amostra.secoes[0].referencias[0].id = "ausente";
  gravar(arquivoUnidade(amostra));
  await assert.rejects(compilar("invalido"), (erro) => {
    assert.match(erro.message, /tema\.demo\.json/);
    assert.match(erro.message, /referencias/);
    return true;
  });
});
