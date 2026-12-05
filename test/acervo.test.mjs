import test from "node:test";
import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { validarAcervo } from "../src/dados/contrato.js";
import { criarCatalogo, recortarAcervo } from "../src/dados/catalogo.js";
import {
  arquivoDispositivo,
  arquivoUnidade,
  dispositivo,
  unidade,
} from "./fixtures/catalogo.mjs";

test("integridade de todos os arquivos do acervo recebido", () => {
  const dispositivos = [];
  const unidades = [];
  for (const arquivo of globSync("acervo/**/*.json")) {
    const caminho = arquivo.replaceAll("\\", "/");
    const grupo = caminho.startsWith("acervo/dispositivos/")
      ? dispositivos
      : unidades;
    grupo.push({ caminho, dado: JSON.parse(readFileSync(arquivo, "utf8")) });
  }
  validarAcervo(unidades, dispositivos);
});

test("contrato localiza ID duplicado e violações editoriais pelo caminho e campo", async (t) => {
  const casos = [
    [
      "ID global duplicado",
      (u, outro) => {
        u.perguntas[0].id = outro.perguntas[0].id;
      },
      "perguntas[0].id",
    ],
    [
      "remissão inexistente",
      (u) => {
        u.casos[0].quesitos[0].fontes[0] = "inexistente";
      },
      "fontes[0]",
    ],
    [
      "unidade sem seções",
      (u) => {
        u.secoes = [];
      },
      "secoes",
    ],
    [
      "data inexistente",
      (u) => {
        u.conferencia.data = "2025-02-29";
      },
      "conferencia.data",
    ],
    [
      "vigência invertida",
      (u) => {
        u.vigenteDesde = "2025-02-01";
        u.vigenteAte = "2025-01-01";
      },
      "vigenteAte",
    ],
    [
      "recorte sem contexto",
      (u, outro, fonte) => {
        fonte.tipo = "recorte";
      },
      "contexto",
      true,
    ],
    [
      "fonte insegura",
      (u, outro, fonte) => {
        fonte.url = "http://www.planalto.gov.br/";
      },
      "url",
      true,
    ],
  ];
  for (const [nome, alterar, campo, erroNaFonte] of casos) {
    await t.test(nome, () => {
      const fonte = dispositivo();
      const outro = unidade("tema.um", "Primeiro tema", fonte);
      const u = unidade("tema.dois", "Segundo tema", fonte);
      alterar(u, outro, fonte);
      const registro = erroNaFonte
        ? arquivoDispositivo(fonte)
        : arquivoUnidade(u);
      assert.throws(
        () =>
          validarAcervo(
            [arquivoUnidade(outro), arquivoUnidade(u)],
            [arquivoDispositivo(fonte)],
          ),
        (erro) => {
          assert.ok(erro.message.includes(registro.caminho), erro.message);
          assert.ok(erro.message.includes(campo), erro.message);
          return true;
        },
      );
    });
  }
});

test("remissão a pergunta exige definição existente, seção com suas fontes e uso único no tema", () => {
  const cc = dispositivo();
  const cpc = dispositivo("CPC");
  const origem = unidade("tema.origem", "Origem", cc);
  const destino = unidade("tema.destino", "Destino", cpc);
  const ref = { perguntaId: "nao-existe", secaoId: destino.secoes[0].id };
  destino.perguntas = [ref];
  const validar = () =>
    validarAcervo(
      [arquivoUnidade(destino), arquivoUnidade(origem)],
      [arquivoDispositivo(cc), arquivoDispositivo(cpc)],
    );
  assert.throws(validar, /perguntaId.*pergunta ausente/);
  ref.perguntaId = origem.perguntas[0].id;
  assert.throws(validar, /perguntaId.*fontes.*Referência ausente/);
  destino.secoes[0].referencias.push({
    id: cc.id,
    papel: "Fonte compartilhada",
  });
  validar();
  destino.perguntas.push({ ...ref });
  assert.throws(validar, /pergunta repetida/);
});

test("pesquisa por título, diploma, sigla, artigo e subdivisão distingue temas e diplomas", () => {
  const cc = dispositivo();
  const cpc = dispositivo("CPC");
  const a = unidade("tema.a", "Renúncia", cc);
  const b = unidade("tema.b", "Proteção", cc);
  b.ordem = 1;
  const c = unidade("tema.c", "Inventário", cpc);
  const outroArtigo = {
    ...cc,
    id: "cc.616.v1",
    artigo: "616",
    ref: "CC, art. 616",
  };
  c.secoes[0].referencias.push({
    id: outroArtigo.id,
    papel: "Segunda remissão do tema.",
  });
  const catalogo = criarCatalogo(
    recortarAcervo([a, c, b], [cc, cpc, outroArtigo]),
  );
  const buscarIds = (q) => catalogo.buscar(q).map((u) => u.id);
  const todas = [b.id, c.id, a.id];
  for (const q of ["", "instituto sintetico", "1813", "1.813"]) {
    assert.deepEqual(buscarIds(q), todas, q);
  }
  for (const q of ["art. 1.813 CC", "CC, art. 1.813, § 1º"]) {
    assert.deepEqual(buscarIds(q), [b.id, a.id], q);
  }
  assert.deepEqual(buscarIds("art 1813 CPC"), [c.id]);
  assert.deepEqual(buscarIds("codigo de processo civil"), [c.id]);
  assert.deepEqual(buscarIds("renuncia"), [a.id]);
  assert.deepEqual(buscarIds("renun"), [a.id]);
  assert.deepEqual(buscarIds("CPC 616"), []);
  assert.deepEqual(buscarIds("181"), []);
  assert.deepEqual(buscarIds("tema inexistente"), []);
  assert.equal(catalogo.dispositivos.size, 3);
});

test("recorte editorial observa a situação e as vigências inclusive nos limites", () => {
  const cc = dispositivo();
  const cpc = dispositivo("CPC");
  cpc.vigenteDesde = "2025-03-03";
  const atual = unidade("tema.atual", "Disponível", cc);
  atual.vigenteDesde = "2025-03-01";
  atual.vigenteAte = "2025-03-02";
  const futura = unidade("tema.futuro", "Referência futura", cpc);
  const confiraDepois = unidade("tema.posterior", "Conferência posterior", cc);
  confiraDepois.conferencia.data = "2025-03-04";
  const categorias = ["retirado", "pendente", "amostra"].map((situacao) => ({
    ...unidade("tema." + situacao, situacao, cc),
    situacao,
    conferencia: null,
  }));
  const recorte = (data, demonstracao = false) =>
    recortarAcervo([atual, futura, confiraDepois, ...categorias], [cc, cpc], {
      data,
      demonstracao,
    });
  for (const data of ["2025-03-01", "2025-03-02"]) {
    const { unidades, dispositivos } = recorte(data);
    assert.deepEqual(
      unidades.map((u) => u.id),
      [atual.id],
    );
    assert.deepEqual(
      dispositivos.map((d) => d.id),
      [cc.id],
    );
    assert.deepEqual(
      recorte(data, true)
        .unidades.map((u) => u.situacao)
        .sort(),
      ["amostra", "conferido"],
    );
  }
  assert.deepEqual(recorte("2025-02-28").unidades, []);
  assert.deepEqual(
    recorte("2025-03-03").unidades.map((u) => u.id),
    [futura.id],
  );
  assert.deepEqual(
    recorte("2025-03-04").unidades.map((u) => u.id),
    [confiraDepois.id, futura.id],
  );
  assert.deepEqual(recortarAcervo([], [cc]), {
    unidades: [],
    dispositivos: [],
  });
});

test("substituição material exige ID de pergunta distinto e só a definição declara o vínculo", () => {
  const cc = dispositivo();
  const u = unidade("tema.lei", "Tema", cc);
  const p = u.perguntas[0];
  const validar = () =>
    validarAcervo([arquivoUnidade(u)], [arquivoDispositivo(cc)]);
  p.substituiPerguntaId = "versao-retirada.pergunta";
  validar();
  for (const id of ["", null, 1, "ID com espaço", "constructor", p.id, cc.id]) {
    p.substituiPerguntaId = id;
    assert.throws(validar, /substituiPerguntaId/);
  }
  u.perguntas = [
    { secaoId: p.secaoId, perguntaId: p.id, substituiPerguntaId: "antiga" },
  ];
  assert.throws(validar, /aceita apenas perguntaId e secaoId/);
});

test("recorte bloqueia versões simultâneas e respeita vigência, situação e remissões", () => {
  const cc = dispositivo();
  const anterior = unidade("tema.antigo", "Versão anterior", cc);
  const nova = unidade("tema.novo", "Versão nova", cc);
  nova.perguntas[0].substituiPerguntaId = anterior.perguntas[0].id;
  const dependente = unidade("tema.comum", "Uso compartilhado", cc);
  dependente.perguntas = [
    { perguntaId: anterior.perguntas[0].id, secaoId: dependente.secoes[0].id },
  ];
  const itens = [anterior, nova, dependente];
  const recorte = (data) =>
    criarCatalogo(recortarAcervo(itens, [cc], { data }));
  assert.throws(
    () => recorte("2026-01-01"),
    /substituiPerguntaId.*tema\.antigo\.pergunta/,
  );
  nova.situacao = "pendente";
  assert.deepEqual(
    recorte("2026-01-01").perguntas.map((p) => p.id),
    [anterior.perguntas[0].id],
  );
  nova.situacao = "conferido";
  anterior.vigenteAte = "2026-01-01";
  nova.vigenteDesde = "2026-01-02";
  assert.equal(recorte("2026-01-01").unidades.length, 2);
  const vigente = recorte("2026-01-02");
  assert.deepEqual(
    vigente.unidades.map((u) => u.id),
    [nova.id],
  );
  assert.deepEqual(
    vigente.perguntas.map((p) => p.substituiPerguntaId),
    [anterior.perguntas[0].id],
  );
});

test("versão intermediária retirada não permite reativar uma antecessora no mesmo recorte", () => {
  const cc = dispositivo();
  const [anterior, intermediaria, nova] = ["um", "dois", "tres"].map((id) =>
    unidade("tema." + id, id, cc),
  );
  intermediaria.situacao = "retirado";
  intermediaria.perguntas[0].substituiPerguntaId = anterior.perguntas[0].id;
  nova.perguntas[0].substituiPerguntaId = intermediaria.perguntas[0].id;
  const recortar = () => recortarAcervo([anterior, intermediaria, nova], [cc]);
  assert.throws(recortar, /substituiPerguntaId.*tema\.um\.pergunta/);
  anterior.situacao = "retirado";
  assert.deepEqual(
    recortar().unidades.map((u) => u.id),
    [nova.id],
  );
});
