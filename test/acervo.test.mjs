import test from "node:test";
import { createHash } from "node:crypto";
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
  const mapas = [];
  const institutos = [];
  const laboratorios = [];
  for (const arquivo of globSync("acervo/**/*.json")) {
    const caminho = arquivo.replaceAll("\\", "/");
    if (caminho.startsWith("acervo/lei-integral/")) continue;
    const grupo = caminho.startsWith("acervo/dispositivos/")
      ? dispositivos
      : caminho.startsWith("acervo/mapas/")
        ? mapas
        : caminho.startsWith("acervo/institutos/")
          ? institutos
          : caminho.startsWith("acervo/laboratorios/")
            ? laboratorios
            : unidades;
    grupo.push({ caminho, dado: JSON.parse(readFileSync(arquivo, "utf8")) });
  }
  validarAcervo(unidades, dispositivos, mapas, institutos, laboratorios);
});

test("a leitura de indignidade apresenta integralmente os seis dispositivos do capítulo Dos Excluídos da Sucessão", () => {
  const tema = JSON.parse(
    readFileSync("acervo/civil/sucessoes/indignidade.json", "utf8"),
  );
  // SHA-256 do texto atualizado da Lei 10.406/2002 na Câmara (artigos 1.814–1.818),
  // com espaços normalizados. Uma nova redação exige cotejo com a publicação.
  const capitulo = {
    "cc.1814.v1":
      "fccbff0cb2ee453c07c7ea7d048651bcb371c8b7ecc7e19a54654f55369aba2b",
    "cc.1815.v1":
      "33a78f76a2d73fc63d51731b78283d00eb45c3460283222744773beed9ccfa4f",
    "cc.1815-a.v1":
      "33b48429de167020f40386464809c1e7da368dbf1a23a3fd2ecb25541378892f",
    "cc.1816.v1":
      "3124b5c6b3f89d0a26b388d90291d59a07f61504eeec058e2a48e6ac1e8b494b",
    "cc.1817.v1":
      "2ef15cdbd5e3eec83a8d6bb790503e1ecc894bfa7c4fdda71f82e246e9b0a6aa",
    "cc.1818.v1":
      "89775731faccf1cc78ce46bcd4d6486f2d60bc4a39cdb53c08ebc5c331ed976a",
  };
  const leituras = new Set(
    tema.secoes.flatMap((s) => s.referencias.map((r) => r.id)),
  );
  for (const [id, esperado] of Object.entries(capitulo)) {
    assert.ok(leituras.has(id), "Ausente da leitura: " + id);
    const fonte = JSON.parse(
      readFileSync("acervo/dispositivos/" + id + ".json", "utf8"),
    );
    assert.equal(fonte.tipo, "literal", id);
    assert.match(new URL(fonte.url).hostname, /\.(?:leg|gov)\.br$/, id);
    const texto = fonte.texto.replace(/\s+/gu, " ").trim();
    assert.equal(
      createHash("sha256").update(texto).digest("hex"),
      esperado,
      id,
    );
  }
  assert.ok(
    tema.perguntas.some((p) => p.fontes?.includes("cc.1817.v1")),
    "Art. 1.817 na recuperação",
  );
  assert.ok(
    tema.casos.some((c) =>
      c.quesitos.some((q) => q.fontes.includes("cc.1817.v1")),
    ),
    "Art. 1.817 na aplicação",
  );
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
      "dispositivo sem localização",
      (u, outro, fonte) => {
        delete fonte.localizacao;
      },
      "localizacao",
      true,
    ],
    [
      "localização fora da ordem do código",
      (u, outro, fonte) => {
        fonte.localizacao.reverse();
      },
      "localizacao[1].nivel",
      true,
    ],
    [
      "nível da localização sem título",
      (u, outro, fonte) => {
        fonte.localizacao[1].titulo = " ";
      },
      "localizacao[1].titulo",
      true,
    ],
    [
      "dispositivo sem lista de notas de redação",
      (u, outro, fonte) => {
        delete fonte.notasRedacao;
      },
      "notasRedacao",
      true,
    ],
    [
      "transcrição sem data de conferência",
      (u, outro, fonte) => {
        delete fonte.consultadoEm;
      },
      "consultadoEm",
      true,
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

test("uma referência a caso preserva a definição e depende das fontes e da unidade de origem", () => {
  const cc = dispositivo();
  const cpc = dispositivo("CPC");
  const origem = unidade("tema.origem", "Origem", cc);
  const piloto = unidade("tema.piloto", "Piloto", cpc);
  const caso = origem.casos[0];
  piloto.situacao = "amostra";
  piloto.conferencia = null;
  piloto.pilotoTematico = true;
  piloto.casos = [{ casoId: "caso.inexistente" }];
  const validar = () =>
    validarAcervo(
      [arquivoUnidade(piloto), arquivoUnidade(origem)],
      [arquivoDispositivo(cc), arquivoDispositivo(cpc)],
    );
  assert.throws(validar, /casoId.*caso ausente/);
  piloto.casos = [{ casoId: caso.id }];
  assert.throws(validar, /casoId.*Referência ausente/);
  piloto.secoes[0].referencias.push({ id: cc.id, papel: "Fonte do caso" });
  validar();

  const fontes = [cc, cpc];
  const unidades = [piloto, origem];
  const demonstracao = { demonstracao: true };
  const catalogo = criarCatalogo(
    recortarAcervo(unidades, fontes, demonstracao),
  );
  assert.deepEqual(catalogo.unidades.find((u) => u.id === piloto.id).casos, [
    caso,
  ]);
  assert.deepEqual(
    recortarAcervo(unidades, fontes).unidades.map((u) => u.id),
    [origem.id],
  );
  assert.deepEqual(recortarAcervo([piloto], fontes, demonstracao).unidades, []);
  piloto.casos.push({ casoId: caso.id });
  assert.throws(validar, /caso repetido/);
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
    mapas: [],
    institutos: [],
    laboratorios: [],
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

test("a lei disponível é buscável pelo texto e ordenada por capítulo", () => {
  const ler = (padrao) =>
    globSync(padrao).map((f) => JSON.parse(readFileSync(f, "utf8")));
  const catalogo = criarCatalogo(
    recortarAcervo(
      ler("acervo/*/*/*.json"),
      ler("acervo/dispositivos/*.json"),
      { demonstracao: true, data: "2026-12-05" },
    ),
  );
  // Palavra que só aparece no corpo do art. 1.816 do CC.
  assert.deepEqual(
    catalogo.buscarArtigos("usufruto").map((d) => d.id),
    ["cc.1816.v1"],
  );
  assert.ok(
    catalogo
      .buscar("usufruto")
      .some((u) => u.id === "civil.sucessoes.indignidade"),
  );
  // Número citado no corpo ("art. 1.814") não identifica outro artigo.
  assert.deepEqual(
    catalogo.buscarArtigos("1814").map((d) => d.id),
    ["cc.1814.v1"],
  );
  // A transcrição integral prevalece sobre a síntese da amostra.
  assert.equal(catalogo.artigo("CC", "1.813").id, "cc.1813.v1");
  const ordem = catalogo.artigos
    .filter((d) => d.sigla === "CC")
    .map((d) => d.artigo);
  assert.deepEqual(ordem.slice(-6), [
    "1.814",
    "1.815",
    "1.815-A",
    "1.816",
    "1.817",
    "1.818",
  ]);
  const { anterior, seguinte } = catalogo.vizinhos(
    catalogo.artigo("CC", "1.815"),
  );
  assert.equal(anterior.artigo, "1.814");
  assert.equal(seguinte.artigo, "1.815-A");
  // O capítulo IV termina no 1.813; o 1.814 abre o capítulo V.
  assert.equal(
    catalogo.vizinhos(catalogo.artigo("CC", "1.814")).anterior,
    undefined,
  );
  assert.equal(
    catalogo.vizinhos(catalogo.artigo("CC", "1.813")).seguinte,
    undefined,
  );
  // Sufixos alfabéticos como 1.815-A têm índice distinto de 1.815 e prioridade no ranking.
  for (const consulta of ["1.815-A", "1815-A", "1815a", "Art. 1.815-A"]) {
    assert.deepEqual(
      catalogo.buscarArtigos(consulta).map((d) => d.artigo),
      ["1.815-A"],
      consulta,
    );
  }
  const artigo1 = dispositivo("CC");
  artigo1.id = "cc.10.v1";
  artigo1.artigo = "10";
  artigo1.ref = "CC, art. 10";
  artigo1.texto = "Art. 10. Menção secundária à dignidade no corpo.";
  const artigo2 = dispositivo("CC");
  artigo2.id = "cc.200.v1";
  artigo2.artigo = "200";
  artigo2.ref = "CC, art. 200 (dignidade)";
  artigo2.texto = "Art. 200. Regra específica sobre dignidade e tutela.";
  const ordenado = criarCatalogo({
    unidades: [],
    dispositivos: [artigo1, artigo2],
  });
  assert.deepEqual(
    ordenado.buscarArtigos("dignidade").map((d) => d.id),
    ["cc.200.v1", "cc.10.v1"],
  );
});

// Itens D11 sobre o texto sintético "Texto sintético para testar o catálogo de CC".
function itensD11(fonte, secaoId, id) {
  const base = {
    secaoId,
    situacao: "pendente",
    resposta: "Resposta sintética.",
    essenciais: ["Elemento sintético."],
    fontes: [fonte.id],
    trecho: { fonte: fonte.id, texto: "testar o catálogo" },
  };
  return [
    {
      ...base,
      id: id + ".lacuna",
      tipo: "lacuna",
      texto: "Texto sintético para ___ de CC",
    },
    {
      ...base,
      id: id + ".certo",
      tipo: "certo-errado",
      gabarito: "certo",
      texto: "O texto serve para testar o catálogo.",
    },
    {
      ...base,
      id: id + ".errado",
      tipo: "certo-errado",
      gabarito: "errado",
      troca: { de: "testar o catálogo", para: "apagar o catálogo" },
      texto: "O texto serve para apagar o catálogo.",
    },
  ];
}

test("lacuna e certo ou errado partem da letra da lei e falham pelo campo", async (t) => {
  const fonte = dispositivo();
  const montar = () => {
    const u = unidade("tema.d11", "Tipos de item", fonte);
    u.perguntas.push(...itensD11(fonte, u.secoes[0].id, u.id));
    return u;
  };
  validarAcervo([arquivoUnidade(montar())], [arquivoDispositivo(fonte)]);
  const casos = [
    ["tipo desconhecido", (p) => (p[1].tipo = "multipla"), "perguntas[1].tipo"],
    ["lacuna sem marca", (p) => (p[1].texto = "Sem marca."), ".texto"],
    [
      "lacuna com duas marcas",
      (p) => (p[1].texto = "___ sintético para ___"),
      ".texto",
    ],
    [
      "lacuna que não reproduz a redação",
      (p) => (p[1].texto = "Texto alterado para ___ de CC"),
      ".texto",
    ],
    [
      "trecho ausente na redação",
      (p) => (p[2].trecho = { fonte: fonte.id, texto: "inexistente" }),
      "perguntas[2].trecho.texto",
    ],
    [
      "trecho de fonte alheia à pergunta",
      (p) => (p[2].trecho = { fonte: "cc.outra.v1", texto: "testar" }),
      "trecho.fonte",
    ],
    ["certo sem gabarito", (p) => delete p[2].gabarito, ".gabarito"],
    ["errado sem troca", (p) => delete p[3].troca, "perguntas[3].troca"],
    [
      "errado que mantém o trecho",
      (p) => (p[3].texto = "Serve para testar o catálogo e apagar o catálogo."),
      "perguntas[3].texto",
    ],
    [
      "situação diferente de pendente",
      (p) => (p[1].situacao = "conferido"),
      "perguntas[1].situacao",
    ],
    [
      "troca em pergunta aberta",
      (p) => (p[0].troca = { de: "a", para: "b" }),
      "perguntas[0].troca",
    ],
  ];
  for (const [nome, alterar, campo] of casos)
    await t.test(nome, () => {
      const u = montar();
      alterar(u.perguntas);
      assert.throws(
        () => validarAcervo([arquivoUnidade(u)], [arquivoDispositivo(fonte)]),
        (erro) => erro.message.includes(campo),
      );
    });
});

test("item pendente de conferência fica fora do estudo e entra na demonstração", () => {
  const fonte = dispositivo();
  const u = unidade("tema.d11", "Tipos de item", fonte);
  u.perguntas.push(...itensD11(fonte, u.secoes[0].id, u.id));
  const original = structuredClone(u);
  const estudo = recortarAcervo([u], [fonte], { data: "2026-12-05" });
  assert.deepEqual(
    estudo.unidades[0].perguntas.map((p) => p.id),
    ["tema.d11.pergunta"],
  );
  const demo = recortarAcervo([u], [fonte], {
    data: "2026-12-05",
    demonstracao: true,
  });
  assert.equal(demo.unidades[0].perguntas.length, 4);
  assert.deepEqual(u, original);
});

test("os itens D11 do acervo aguardam conferência humana", () => {
  for (const arquivo of globSync("acervo/civil/**/*.json")) {
    const tema = JSON.parse(readFileSync(arquivo, "utf8"));
    for (const p of tema.perguntas)
      if (p.tipo && p.tipo !== "aberta")
        assert.equal(p.situacao, "pendente", p.id);
  }
});
