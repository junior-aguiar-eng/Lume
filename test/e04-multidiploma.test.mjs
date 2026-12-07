import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { globSync, readFileSync } from "node:fs";
import test from "node:test";
import {
  diplomaPorId,
  diplomaPorSigla,
  diplomasCanonicos as registroDeDiplomas,
} from "../src/dados/diplomas.js";
import { criarCatalogo } from "../src/dados/catalogo.js";
import { validarAcervo, validarLeiIntegral } from "../src/dados/contrato.js";
import { resumirProgresso } from "../src/dados/copia.js";
import { validarEstado } from "../src/dados/migracao.js";
import { conexoesDoArtigo } from "../src/dominio/conexoes.js";
import { indicadores } from "../src/dominio/indicadores.js";
import {
  camadasDoMapa,
  estadoDoContraste,
  etapasDoMapa,
  pontesDoArtigo,
  praticasDoMapa,
  tensoesDoArtigo,
} from "../src/dominio/mapa-instituto.js";
import { cargaUnificada } from "../src/dominio/painel.js";
import { citacoesDoTexto } from "../src/dominio/remissoes.js";
import { ajustarAgenda } from "../src/dominio/revisao.js";
import {
  avaliarContraste,
  chaveDoContraste,
  contrastesAgendados,
  contrastesDoAcervo,
  estadoDoContrasteSalvo,
} from "../src/dominio/revisao-contrastes.js";
import { agir, filaDeRevisao } from "../src/dominio/sessao.js";
import {
  marcaDePonte,
  mapaDoInstitutoHtml,
  pontesDoPainel,
} from "../src/interface/mapa-instituto.js";
import {
  contrastesDaRodada,
  descreverItem,
  revisarSessao,
  revisarVisao,
} from "../src/interface/tela-revisar.js";

const ler = (caminho) =>
  JSON.parse(readFileSync(new URL(caminho, import.meta.url), "utf8"));
const lerGlob = (padrao) =>
  globSync(padrao).map((f) => ({
    caminho: f.replaceAll("\\", "/"),
    dado: JSON.parse(readFileSync(f, "utf8")),
  }));
const dado = ({ dado: d }) => d;

const hash = (valor) =>
  createHash("sha256").update(JSON.stringify(valor)).digest("hex");

function carregarMapaComVersoes() {
  const mapa = ler("../acervo/mapas/civil.sucessoes.mapa.json");
  for (const caso of mapa.casos) caso.versao = hash(caso);
  for (const contraste of mapa.contrastes ?? [])
    contraste.versao = hash(contraste);
  return mapa;
}

const unidadesArquivos = lerGlob("acervo/*/*/*.json");
const dispositivosArquivos = lerGlob("acervo/dispositivos/*.json");
const unidadesBase = unidadesArquivos.map(dado);
const dispositivosBase = dispositivosArquivos.map(dado);
const mapaSucessoes = carregarMapaComVersoes();
const catalogoBase = criarCatalogo({
  unidades: unidadesBase,
  dispositivos: dispositivosBase,
  mapas: [mapaSucessoes],
});

const vazio = () => ({
  versao: 2,
  cards: {},
  historico: [],
  casos: [],
  revisoesArtigos: {},
  revisoesCasos: {},
  revisoesContrastes: {},
  cobertura: {},
  grifos: [],
  sessao: null,
  pausa: null,
  sessoesGuardadas: [],
  preferencias: { retencaoAlvo: 0.9 },
});

test("cadastro central de diplomas cobre CF, ADCT, códigos e leis especiais com URN Lex", () => {
  assert.ok(registroDeDiplomas.length >= 15);
  const adct = diplomaPorId("adct");
  assert.equal(adct.sigla, "ADCT");
  assert.equal(adct.semCapitulos, true);
  assert.match(adct.urnLex, /^urn:lex:br:federal:/);
  assert.equal(diplomaPorSigla("LINDB")?.semCapitulos, true);
  assert.equal(diplomaPorSigla("Lei 6.858/80")?.id, "lei-6858-1980");
  assert.equal(diplomaPorSigla("CC")?.id, "cc");
  assert.equal(diplomaPorSigla("CPC")?.id, "cpc");
});

test("V06 (E04): lei especial com localizacao vazia e urnLex é válida e rejeita ausência do campo", () => {
  const leiEspecial = {
    formato: 1,
    situacao: "importado",
    diploma: "Lei nº 6.858, de 24 de novembro de 1980",
    sigla: "Lei 6.858/80",
    versaoNormativa: "1980-11-24",
    urnLex: "urn:lex:br:federal:lei:1980-11-24;6858",
    fonte: {
      orgao: "Planalto — Lei nº 6.858/1980",
      url: "https://www.planalto.gov.br/ccivil_03/leis/l6858.htm",
      importadoEm: "2026-12-07",
    },
    capitulos: [
      {
        localizacao: [],
        artigos: [
          {
            artigo: "1º",
            texto:
              "Art. 1º - Os valores devidos pelos empregadores aos empregados serão pagos aos dependentes habilitados.",
            versaoTexto: "a".repeat(64),
          },
        ],
      },
    ],
  };
  assert.doesNotThrow(() => validarLeiIntegral(leiEspecial, "lei6858"));

  const baseDisp = dispositivosBase[0];
  const leiEspecialDisp = {
    ...baseDisp,
    id: "lei6858.1.v1",
    diploma: "Lei nº 6.858/1980",
    sigla: "Lei 6.858/80",
    artigo: "1º",
    ref: "Lei 6.858/80, art. 1º",
    urnLex: "urn:lex:br:federal:lei:1980-11-24;6858",
    localizacao: [],
    texto: "Art. 1º - Valores residuais independem de inventário.",
    versaoNormativa: "1980-11-24",
  };
  assert.doesNotThrow(() =>
    validarAcervo(unidadesArquivos, [
      ...dispositivosArquivos,
      { caminho: "lei6858.1", dado: leiEspecialDisp },
    ]),
  );

  // Ainda exige que localizacao exista como array (não aceita omissão).
  const semLocalizacao = structuredClone(leiEspecial);
  delete semLocalizacao.capitulos[0].localizacao;
  assert.throws(
    () => validarLeiIntegral(semLocalizacao, "lei6858"),
    /localizacao/,
  );

  // Rejeita urnLex malformada.
  const urnInvalida = structuredClone(leiEspecial);
  urnInvalida.urnLex = "http://nao-e-urn";
  assert.throws(() => validarLeiIntegral(urnInvalida, "lei6858"), /urnLex/);
});

test("V06 (E04): mapa v2 multi-diploma com 3+ diplomas, relações tipadas, conceitos e caso integrado", () => {
  const baseDisp = dispositivosBase[0];
  const cf5xxx = {
    ...baseDisp,
    id: "cf.5.xxx.v1",
    diploma: "Constituição Federal",
    sigla: "CF",
    artigo: "5º, XXX",
    ref: "CF, art. 5º, XXX",
    localizacao: [
      {
        nivel: "Título",
        rotulo: "Título II",
        titulo: "Dos Direitos e Garantias Fundamentais",
      },
    ],
    texto: "XXX - é garantido o direito de herança;",
    versaoNormativa: "1988-10-05",
  };
  const lei6858 = {
    ...baseDisp,
    id: "lei6858.1.v1",
    diploma: "Lei nº 6.858/1980",
    sigla: "Lei 6.858/80",
    artigo: "1º",
    ref: "Lei 6.858/80, art. 1º",
    localizacao: [],
    texto: "Art. 1º - Pagamento por alvará independente de inventário.",
    versaoNormativa: "1980-11-24",
  };
  const adct = {
    ...baseDisp,
    id: "adct.10.v1",
    diploma: "Ato das Disposições Constitucionais Transitórias",
    sigla: "ADCT",
    artigo: "10",
    ref: "ADCT, art. 10",
    localizacao: [],
    texto: "Art. 10. Até que seja promulgada a lei complementar...",
    versaoNormativa: "1988-10-05",
  };

  const mapaV2 = {
    versaoFormato: 2,
    situacao: "amostra",
    id: "civil.sucessoes.mapa-v2",
    ramo: "Direito Civil",
    revisaoEditorial: 1,
    conferencia: mapaSucessoes.conferencia,
    titulo: "Sucessões em 4 camadas",
    instituto: "Direito das Sucessões",
    objetivo: "Integrar CF, CC, CPC e Lei 6.858/80 no estudo do instituto.",
    camadas: [
      { id: "cf", rotulo: "Constituição", sigla: "CF" },
      { id: "cc", rotulo: "Direito material", sigla: "CC" },
      { id: "cpc", rotulo: "Procedimento", sigla: "CPC" },
      { id: "esp", rotulo: "Leis especiais", sigla: "Lei 6.858/80" },
    ],
    etapas: [
      {
        id: "civil.sucessoes.mapa-v2.abertura",
        titulo: "Abertura e dispensa de inventário",
        funcao: "procedimento",
        orientacao: "Integra garantia constitucional, CC, CPC e Lei 6.858/80.",
        ponte:
          "CF garante a herança; CC abre; CPC rege o rito; 6.858 dispensa.",
        camadas: {
          cf: [
            {
              id: "cf.5.xxx.v1",
              papel: "Garantia fundamental",
              relacao: "fundamenta",
              alvo: "cc.1796.v1",
            },
          ],
          cc: [
            {
              id: "cc.1796.v1",
              papel: "Prazo de abertura no CC",
              relacao: "superado-por",
              alvo: "cpc.611.v1",
              tensao: "Superado na prática · CPC 611",
            },
          ],
          cpc: [{ id: "cpc.611.v1", papel: "Prazo vigente de 2 meses" }],
          esp: [
            {
              id: "lei6858.1.v1",
              papel: "Alvará para valores residuais",
              relacao: "excecao",
              alvo: "cpc.610.v1",
            },
          ],
        },
        notas: [
          {
            natureza: "regulamento",
            texto: "Alvará dispensa inventário para verbas trabalhistas.",
            fonte: "Lei 6.858/80, art. 1º",
          },
        ],
      },
    ],
    conceitos: [
      {
        id: "abertura-da-sucessao",
        titulo: "Abertura da sucessão",
        resumo: "Transmissão imediata da herança e prazo do inventário.",
        dispositivos: ["cf.5.xxx.v1", "cc.1796.v1", "cpc.611.v1"],
        etapaId: "civil.sucessoes.mapa-v2.abertura",
        conexoes: [
          {
            para: "dispensa-alvara",
            rotulo: "Dispensa de inventário",
            tipo: "excecao",
          },
        ],
      },
      {
        id: "dispensa-alvara",
        titulo: "Alvará da Lei 6.858/80",
        resumo: "Levantamento direto de valores residuais.",
        dispositivos: ["lei6858.1.v1"],
      },
    ],
    casos: [
      {
        id: "civil.sucessoes.mapa-v2.caso-1",
        etapas: ["civil.sucessoes.mapa-v2.abertura"],
        fatos: "Trabalhador falece deixando apenas saldo de FGTS e PIS.",
        quesitos: [
          {
            texto:
              "Qual a garantia constitucional e qual lei dispensa o inventário?",
            resposta: "CF, art. 5º, XXX, e Lei 6.858/80, art. 1º.",
            essenciais: ["garantia constitucional", "alvará"],
            fontes: ["cf.5.xxx.v1", "lei6858.1.v1"],
          },
        ],
      },
    ],
  };

  const extrasArquivos = [
    { caminho: "cf.5.xxx", dado: cf5xxx },
    { caminho: "lei6858.1", dado: lei6858 },
    { caminho: "adct.10", dado: adct },
  ];
  const dispositivosV2Arquivos = [...dispositivosArquivos, ...extrasArquivos];
  assert.doesNotThrow(() =>
    validarAcervo(unidadesArquivos, dispositivosV2Arquivos, [
      { caminho: "mapa-v2", dado: mapaV2 },
    ]),
  );

  // Caso integrado com apenas um diploma/camada em mapa multi-camada é rejeitado.
  const casoSimples = structuredClone(mapaV2);
  casoSimples.casos[0].quesitos[0].fontes = ["cc.1796.v1"];
  assert.throws(
    () =>
      validarAcervo(unidadesArquivos, dispositivosV2Arquivos, [
        { caminho: "mapa-v2", dado: casoSimples },
      ]),
    /ao menos dois diplomas ou camadas distintas/,
  );

  // Etapas e renderização multi-camada funcionam sem regressão.
  const catComV2 = criarCatalogo({
    unidades: unidadesBase,
    dispositivos: [...dispositivosBase, cf5xxx, lei6858, adct],
    mapas: [mapaV2],
  });
  assert.equal(camadasDoMapa(mapaV2).length, 4);
  const etapas = etapasDoMapa(vazio(), catComV2, mapaV2, new Date());
  assert.equal(etapas[0].camadas.length, 4);
  const htmlMapa = mapaDoInstitutoHtml(
    vazio(),
    catComV2,
    mapaV2,
    mapaV2.etapas[0].id,
    new Date(),
  );
  assert.match(htmlMapa, /Lei 6\.858\/80/);
  assert.match(htmlMapa, /Superado na prática · CPC 611/);
  assert.match(htmlMapa, /Caso integrado · CF \+ Lei 6\.858\/80/);
  assert.match(pontesDoPainel(catComV2, cf5xxx), /Pontes no mapa/);
});

test("tensões normativas aparecem na margem da Lei e nas pontes do painel de CC, art. 1.796", () => {
  const cc1796 = catalogoBase.artigo("CC", "1.796");
  const tensoes = tensoesDoArtigo(catalogoBase, cc1796);
  assert.equal(tensoes.length, 1);
  assert.equal(tensoes[0].relacao, "superado-por");
  assert.equal(tensoes[0].rotulo, "Superado na prática · CPC 611");

  const marca = marcaDePonte(catalogoBase, cc1796);
  assert.match(marca, /class="lei-ponte"/);
  assert.match(marca, /class="lei-tensao">Superado na prática · CPC 611</);

  const painel = pontesDoPainel(catalogoBase, cc1796);
  assert.match(painel, /Ponte CC × CPC/);
  assert.match(painel, /Superado na prática · CPC 611/);
});

test("remissões interdiploma e pontes do Mapa entram em conexoesDoArtigo", () => {
  const texto =
    "Ver art. 1.814, o art. 611 do CPC, o art. 5º da CF e o art. 99 da Lei nº 9.999/1999.";
  const cc1796 = catalogoBase.artigo("CC", "1.796");
  const refs = citacoesDoTexto(texto, cc1796);
  assert.deepEqual(
    refs.map((r) => [r.bruto, r.sigla]),
    [
      ["1.814", "CC"],
      ["611", "CPC"],
      ["5º", "CF"],
    ],
  );

  // Artigo do CC com ponte no Mapa para CPC aparece nas conexões fundidas.
  const conexoes = conexoesDoArtigo(catalogoBase, cc1796);
  const ponte611 = conexoes.ligacoes.find(
    (l) => l.artigo.sigla === "CPC" && l.artigo.artigo === "611",
  );
  assert.ok(ponte611, "CPC 611 deve entrar nas conexões de CC 1796 via Mapa");
  assert.ok(ponte611.pontes.length >= 1);
  assert.equal(ponte611.pontes[0].relacao, "superado-por");
  assert.equal(ponte611.pontes[0].tensao, "Superado na prática · CPC 611");
  assert.ok(pontesDoArtigo(catalogoBase, cc1796).length >= 1);
});

test("V07 (E04): Contraste persiste em revisoesContrastes, entra na fila de Revisar via FSRS e preserva backups antigos", async () => {
  const contraste = mapaSucessoes.contrastes[0];
  const chave = chaveDoContraste(contraste);
  assert.match(
    chave,
    /^contraste:civil\.sucessoes\.mapa\.contraste-renuncia-indignidade:[a-f0-9]{64}$/,
  );

  // Backup antigo (sem revisoesContrastes) continua válido na migração.
  const backupAntigo = vazio();
  delete backupAntigo.revisoesContrastes;
  assert.doesNotThrow(() => validarEstado(backupAntigo));

  // Primeira conclusão no Mapa grava em db.revisoesContrastes via FSRS.
  const db = vazio();
  const t0 = new Date("2026-12-07T10:00:00Z");
  const salvou = await avaliarContraste(
    db,
    { mapa: mapaSucessoes, contraste },
    "errei",
    t0,
  );
  assert.equal(salvou, true);
  const registro = estadoDoContrasteSalvo(db, contraste);
  assert.ok(registro);
  assert.equal(registro.escolha, "errei");
  assert.equal(registro.historico.length, 1);

  // Após reload (estado transitório {}), conclusão e contador persistem.
  assert.equal(estadoDoContraste({}, contraste, registro).jaConcluido, true);
  assert.equal(praticasDoMapa(db, mapaSucessoes, {}).contrastesConcluidos, 1);
  assert.equal(resumirProgresso(db).cartoes, 1);
  assert.equal(resumirProgresso(db).avaliacoes, 1);

  // Migração aceita revisoesContrastes válido e rejeita chave inválida.
  assert.doesNotThrow(() =>
    validarEstado(structuredClone(db), { conferirFsrs: true }),
  );
  const corrompido = structuredClone(db);
  corrompido.revisoesContrastes["invalido"] = registro;
  assert.throws(() => validarEstado(corrompido));

  // Antes do vencimento, não entra na fila de Revisar; depois, entra.
  const todosContrastes = contrastesDoAcervo(catalogoBase);
  assert.equal(filaDeRevisao(db, [], [], t0, [], todosContrastes).length, 0);
  const t1 = new Date(registro.card.dueAt.getTime() + 60000);
  const filaVencida = filaDeRevisao(db, [], [], t1, [], todosContrastes);
  assert.deepEqual(filaVencida, [chave]);
  assert.equal(indicadores(db, catalogoBase, t1).carga.agora, 1);
  const carga = cargaUnificada(db, catalogoBase, t1, 7);
  assert.equal(carga.atrasados.contrastes, 1);
  assert.equal(carga.total, 1);
  assert.equal(contrastesAgendados(db, catalogoBase).length, 1);

  // Revisão completa em Revisar via agir() (abrir → contraste-acerto → conclusão).
  await agir(db, "revisar", undefined, [], t1, undefined, [], [mapaSucessoes]);
  assert.equal(db.sessao.revisao, true);
  assert.deepEqual(db.sessao.ids, [chave]);
  // Sessão de revisão com chave contraste: passa na migração.
  assert.doesNotThrow(() => validarEstado(structuredClone(db)));

  // Sessão de estudo (não revisão) com chave contraste: é rejeitada pela migração.
  const sessaoIndevida = structuredClone(db);
  sessaoIndevida.sessao.revisao = false;
  assert.throws(() => validarEstado(sessaoIndevida));

  const visaoAntes = revisarVisao(db, catalogoBase, filaVencida, undefined, t1);
  assert.match(visaoAntes, /1 contraste para revisar agora/);
  const item = descreverItem(chave, db, catalogoBase);
  assert.equal(item.rotulo, "Contraste");

  const sessaoFechada = revisarSessao(db, db.sessao, catalogoBase, t1);
  assert.match(sessaoFechada, /Revelar comparação/);

  await agir(db, "abrir", undefined, [], t1, chave, [], [mapaSucessoes]);
  const sessaoAberta = revisarSessao(db, db.sessao, catalogoBase, t1);
  assert.match(sessaoAberta, /Comparação das hipóteses/);
  assert.match(sessaoAberta, /Acertei a distinção/);

  await agir(
    db,
    "contraste-acerto",
    undefined,
    [],
    t1,
    chave,
    [],
    [mapaSucessoes],
  );
  assert.equal(db.sessao.etapa, "conclusão");
  assert.equal(estadoDoContrasteSalvo(db, contraste).historico.length, 2);
  assert.equal(estadoDoContrasteSalvo(db, contraste).escolha, "acertei");
  assert.match(
    contrastesDaRodada(db, db.sessao, catalogoBase),
    /Contrastes revisados nesta rodada · 1 \(Acertei 1, Preciso revisar 0\)/,
  );

  // ajustarAgenda também alcança revisoesContrastes e aplica o teto de vencimento.
  estadoDoContrasteSalvo(db, contraste).card.dueAt = new Date(
    t1.getTime() + 400 * 86400000,
  );
  assert.equal(ajustarAgenda(db), 1);
});
