import {
  carregar,
  salvar,
  chaveVisita,
  chaveRetencao,
  chaveDataAlvo,
} from "./dados/progresso.js";
import { catalogo, demonstracao, leis } from "./dados/unidade.js";
import { ajustarAgenda, definirRetencaoAlvo } from "./dominio/revisao.js";
import {
  avaliarArtigo,
  escolhaVigenteDoArtigo,
  estadoDoArtigo,
} from "./dominio/revisao-artigos.js";
import {
  casoLiberadoNoCapitulo,
  casoPelaChave,
  registrarCasoDoCapitulo,
} from "./dominio/casos-do-capitulo.js";
import { motivoValido } from "./dominio/progresso.js";
import { avaliarCaso, casosIntegrados } from "./dominio/revisao-casos.js";
import {
  avaliarContraste,
  contrastesDoAcervo,
  estadoDoContrasteSalvo,
} from "./dominio/revisao-contrastes.js";
import {
  agirNoContraste,
  estadoDoContraste,
} from "./dominio/mapa-instituto.js";
import { avaliacaoArtigo } from "./interface/avaliacao-artigo.js";
import { dadosDosAjustes } from "./interface/ajustes-dados.js";
import {
  agir,
  desfazerUltimaAvaliacao,
  migrarPercursos,
  prepararDesfazerRevisao,
  secaoNaTrilha,
  unidadeDaSessao,
} from "./dominio/sessao.js";
import { dataAlvoValida, pontosCriticos } from "./dominio/painel.js";
import { tela, lei } from "./interface/telas.js";
import { areas, endereco, lerEndereco } from "./interface/navegacao.js";
import {
  LIMITE_NOTA_MARGINAL,
  alterarGrifos,
  quadroDeMarcacoes,
  salvarNotaMarginal,
} from "./dominio/grifos.js";
import { criarControleGrifos } from "./interface/grifos.js";
import { filtrosIniciaisDeGrifos } from "./interface/meus-grifos.js";
import { instalarContexto, usarAtalhoDeNota } from "./interface/estudo.js";
import { instalarRemissoes } from "./interface/lei.js";
import {
  desenharArestasCerebro,
  instalarCerebroConceitual,
} from "./interface/mapa-instituto.js";
import { LIMITE_RESULTADOS_LEI, temaDoArtigo } from "./interface/tela-lei.js";
import {
  caderno,
  cadernoDePontosCriticos,
  cadernoDoMapa,
  cadernoDoQuadro,
} from "./interface/caderno.js";
import { comandos, criarPaleta } from "./interface/paleta.js";
import { filaDeRevisao } from "./dominio/sessao.js";
import { criarAgenda } from "./app/agenda.js";
import { criarCopia } from "./app/copia.js";
import { criarFalhas } from "./app/falhas.js";
import { passoNoInstituto } from "./app/instituto.js";
import { criarLaboratorio } from "./app/laboratorio.js";
import { criarLeis, dependeDaLeiIntegral } from "./app/leis.js";
import {
  capituloDoArtigo,
  estruturaDoInstituto,
  institutoDoArtigo,
} from "./dominio/instituto.js";
import {
  mapasDoInstituto,
  unidadesDoInstituto,
} from "./dominio/microecossistema.js";
import { registrarOffline } from "./app/offline.js";
import { atualizarPorPartes } from "./app/regioes.js";

// Perfil de prova: preferência do aparelho, fora do progresso (D17).
function lerPerfil() {
  try {
    const salvo = globalThis.localStorage.getItem("lume.perfil");
    return catalogo.perfis.includes(salvo) ? salvo : undefined;
  } catch {
    return undefined;
  }
}

// Progressão das seções na unidade: preferência do aparelho, fora do progresso (D19).
function lerTrilha() {
  try {
    return globalThis.localStorage.getItem("lume.trilha") === "livre"
      ? "livre"
      : "guiada";
  } catch {
    return "guiada";
  }
}
function salvarTrilha(modo) {
  try {
    globalThis.localStorage.setItem("lume.trilha", modo);
  } catch {
    // Sem armazenamento local, a escolha vale só nesta aba.
  }
}

// Data-alvo opcional da prova (E07): preferência do aparelho, fora do progresso.
function lerDataAlvo() {
  try {
    const salvo = globalThis.localStorage.getItem(chaveDataAlvo) ?? "";
    return dataAlvoValida(salvo) ? salvo : "";
  } catch {
    return "";
  }
}
function salvarDataAlvo(valor) {
  try {
    if (valor) globalThis.localStorage.setItem(chaveDataAlvo, valor);
    else globalThis.localStorage.removeItem(chaveDataAlvo);
  } catch {
    // Sem armazenamento local, a escolha vale só nesta aba.
  }
}

const main = document.querySelector("main");
const formBusca = document.querySelector("[data-busca-lei]");
const campoBusca = formBusca.elements["busca-lei"];
const revisarAgora = document.querySelector(".revisar-agora");
const contagem = document.querySelector("[data-contagem]");
const { perguntas } = catalogo;
let dispositivos = [...catalogo.dispositivos.values()];
// A rodada de revisão acontece na área Revisar (F14).
const emRodada = () => view === "Revisar" && Boolean(db?.sessao?.revisao);

let db,
  revisao,
  view = "Hoje",
  acervo = { consulta: "", selecao: undefined, artigo: undefined },
  // A Lei abre pelo instituto (D39); "unidade" só vem de endereço antigo.
  modoLei = "instituto",
  // Lei por instituto: instituto aberto, etapa (instituto ou capítulo) e aviso.
  institutoLei = { id: undefined, etapa: "instituto", aviso: undefined },
  lenteLei = "texto",
  oclusaoLei = {
    ativa: false,
    reveladas: new Set(),
  },
  notaStatus = null,
  retornoLei,
  limiteResultados = LIMITE_RESULTADOS_LEI,
  etapaDoMapa,
  visaoDoMapa = "conceitos",
  conceitoDoMapa,
  artigoDoConceito,
  artigoEspelhado,
  contrastes = {},
  perfil = lerPerfil(),
  trilha = lerTrilha(),
  dataAlvo = lerDataAlvo(),
  desfazerRevisao = null,
  timerDesfazer,
  avisoTrilha,
  filtrosDeGrifos = filtrosIniciaisDeGrifos,
  primeiroAcesso = false,
  degustacao = { etapa: "pergunta" },
  entrouEmHoje = false,
  retornoPendente = false;
let pendente,
  timer,
  gravacao,
  interagindo = false;

const JANELA_DESFAZER_MS = 5000;
function limparDesfazer() {
  globalThis.clearTimeout(timerDesfazer);
  timerDesfazer = undefined;
  desfazerRevisao = null;
}
function agendarDesfazer(token) {
  limparDesfazer();
  if (!token) return;
  desfazerRevisao = token;
  timerDesfazer = globalThis.setTimeout(() => {
    desfazerRevisao = null;
    timerDesfazer = undefined;
    if (view === "Revisar" && !interagindo && !falhas.ativa())
      main.querySelector("[data-desfazer-revisao]")?.remove();
  }, JANELA_DESFAZER_MS);
}

const falhas = criarFalhas({
  main,
  temBanco: () => Boolean(db),
  temPendente: () => Boolean(pendente),
});
// A lei integral dos códigos chega em módulos próprios, depois da primeira tela.
let incorporacaoPendente = false;
let desligarPreCarga = () => {};
function aoIncorporar() {
  dispositivos = [...catalogo.dispositivos.values()];
  if (integral.estado() === "pronta") desligarPreCarga();
  // Com a aba oculta nada é redesenhado, como na agenda: a tela se atualiza
  // quando ela volta, com a hora daquele momento.
  if (document.hidden) {
    incorporacaoPendente = true;
    return;
  }
  if (!db || interagindo || falhas.ativa()) return;
  const agora = new Date();
  agenda.atualizarVencimento(agora);
  // Revisar só muda se houver cartões de leitura de artigos, que agora podem
  // achar o texto; sem eles, a fila fica como está e as abas não se perdem.
  const muda =
    view === "Revisar"
      ? Object.keys(db.revisoesArtigos ?? {}).length > 0
      : ["Hoje", "Lei", "Progresso"].includes(view);
  if (!muda) return;
  controleGrifos.preservarSelecaoDoTeclado(() => {
    if (view === "Lei" && acervo.consulta) {
      atualizarBusca();
      return;
    }
    atualizarPorPartes(main, conteudo(agora), 4);
    if (view === "Lei" && lenteLei === "instituto")
      desenharArestasCerebro(main);
  });
}
const integral = criarLeis({ catalogo, leis, aoIncorporar });
// O texto integral não carrega na abertura: só quando a Lei é aberta, quando
// a busca ou a Lei se anunciam (intenção) ou quando o progresso salvo cita
// artigos que só ele traz. Chamar de novo reaproveita a carga em andamento.
function pedirTextoIntegral(artigoId) {
  const carga = artigoId
    ? integral.carregarDoArtigo(artigoId)
    : integral.carregarTodas();
  carga.catch(() => {
    if (view === "Lei" && db && !interagindo && !falhas.ativa()) render();
  });
}
function espelharArtigo(id) {
  if (!catalogo.dispositivos.has(id) || view !== "Lei") return;
  const y = globalThis.scrollY;
  artigoEspelhado = id;
  render();
  globalThis.scrollTo(0, y);
  main.querySelector("#espelhada-titulo")?.focus({ preventScroll: true });
}
const sincronizarContexto = instalarContexto(
  main,
  () =>
    view === "sessão" &&
    db?.sessao?.etapa === "leitura" &&
    !interagindo &&
    !falhas.ativa(),
);
const controleGrifos = criarControleGrifos(main);
const remissoes = instalarRemissoes(document, catalogo, {
  podeEspelhar: () => view === "Lei",
  aoEspelhar: espelharArtigo,
});
instalarCerebroConceitual(main);
const agenda = criarAgenda({
  main,
  revisarAgora,
  contagem,
  catalogo,
  perguntas,
  estado: () => ({ db, view }),
  conteudo,
});
const laboratorio = criarLaboratorio({
  main,
  catalogo,
  render: () => render(),
});
// Cópia de segurança e retenção-alvo ficam no diálogo Ajustes (R09).
const dadosDosAjustesEl = document.querySelector("#ajustes-dados");
const copia = criarCopia({
  raiz: document,
  catalogo,
  render: () => render(),
  confirmar,
  pedirTextoIntegral,
});

function conteudo(now) {
  return tela(db, view, {
    catalogo,
    demonstracao,
    ...acervo,
    modo: modoLei,
    buscaDoInstituto: globalThis.history.state?.buscaDoInstituto,
    instituto: institutoLei,
    laboratorio: laboratorio.estado,
    lente: lenteLei,
    retornoLei,
    limiteResultados,
    filtrosDeGrifos,
    etapaDoMapa,
    visaoDoMapa,
    conceitoDoMapa,
    artigoDoConceito,
    artigoEspelhado,
    contrastes,
    integral: integral.estado(),
    perfil,
    trilha,
    avisoTrilha,
    degustacao,
    primeiroAcesso:
      primeiroAcesso &&
      !db.sessao &&
      !db.pausa &&
      !db.sessoesGuardadas.length &&
      !db.historico.length &&
      !db.casos.length &&
      !Object.keys(db.cards).length,
    perguntas,
    now,
    unidade: unidadeDaSessao(db.sessao, catalogo.unidades),
    copia: copia.dados(),
    dataAlvo,
    desfazerRevisao,
    oclusaoLei,
    notaStatus,
  });
}

// Há o que perder se os dados do site forem apagados: o aviso de cópia atrasada.
const temHistorico = (db) =>
  Boolean(
    db.historico.length ||
    db.casos.length ||
    Object.keys(db.cards).length ||
    Object.keys(db.revisoesArtigos ?? {}).length ||
    (db.grifos?.length ?? 0) ||
    (db.conclusoes?.length ?? 0) ||
    db.sessao ||
    db.pausa ||
    (db.sessoesGuardadas?.length ?? 0),
  );

function render(recolherIndice = false) {
  remissoes.fechar();
  const now = new Date();
  const indiceAnterior = main.querySelector("[data-indice]");
  const etapaAtual = view === "sessão" ? db.sessao.etapa : "";
  const manterIndice =
    indiceAnterior && main.dataset.etapaSessao === etapaAtual;
  main.innerHTML = conteudo(now);
  dadosDosAjustesEl.innerHTML = dadosDosAjustes(
    copia.dados(),
    now,
    temHistorico(db),
  );
  main.dataset.etapaSessao = etapaAtual;
  if (etapaAtual === "leitura") main.dataset.secao = db.sessao.secaoId ?? "";
  else {
    delete main.dataset.secao;
    controleGrifos.limpar();
  }
  const indice = main.querySelector("[data-indice]");
  if (indice) {
    const desktop = globalThis.matchMedia("(min-width: 64rem)").matches;
    indice.open =
      (desktop || !recolherIndice) &&
      (manterIndice ? indiceAnterior.open : desktop);
  }
  // A busca do cabeçalho é a busca da Lei. Fora dela, o texto digitado
  // permanece até a pessoa trocar de área.
  if (view === "Lei") {
    if (campoBusca.value !== acervo.consulta)
      campoBusca.value = acervo.consulta;
  } else if (main.dataset.view && main.dataset.view !== view)
    campoBusca.value = "";
  main.dataset.view = view;
  const etapa = document.querySelector("[data-etapa]");
  etapa.hidden = view !== "sessão";
  etapa.textContent = etapa.hidden
    ? ""
    : db.sessao.revisao
      ? "Revisão"
      : db.sessao.etapa;
  main.setAttribute("aria-busy", "false");
  document.body.dataset.sessao = String(view === "sessão");
  document.title =
    (view === "sessão"
      ? db.sessao.etapa
      : view === "indisponível"
        ? "Página indisponível"
        : view) + " · Lume";
  for (const item of document.querySelectorAll("header nav [data-a]")) {
    if (item.dataset.a === view) item.setAttribute("aria-current", "page");
    else item.removeAttribute("aria-current");
  }
  agenda.atualizarVencimento(now);
  if (view === "Lei" && lenteLei === "instituto") {
    desenharArestasCerebro(main);
    globalThis.requestAnimationFrame?.(() => desenharArestasCerebro(main));
  }
}

function atualizarBusca() {
  const alvo = main.querySelector("#resultados");
  if (!alvo) {
    render();
    return;
  }
  atualizarPorPartes(
    alvo,
    lei(db, {
      ...acervo,
      modo: modoLei,
      buscaDoInstituto: globalThis.history.state?.buscaDoInstituto,
      instituto: institutoLei,
      laboratorio: laboratorio.estado,
      lente: lenteLei,
      retornoLei,
      limiteResultados,
      filtrosDeGrifos,
      etapaDoMapa,
      visaoDoMapa,
      conceitoDoMapa,
      artigoDoConceito,
      artigoEspelhado,
      contrastes,
      integral: integral.estado(),
      perfil,
      demonstracao,
      catalogo,
      filaDoDia: filaDeRevisao(
        db,
        perguntas,
        dispositivos,
        new Date(),
        casosIntegrados(catalogo),
        contrastesDoAcervo(catalogo),
      ),
      now: new Date(),
      oclusaoLei,
      notaStatus,
    }),
  );
  if (view === "Lei" && lenteLei === "instituto") desenharArestasCerebro(main);
}

function entrarEmHoje() {
  if (entrouEmHoje) {
    primeiroAcesso = false;
    return;
  }
  entrouEmHoje = true;
  try {
    primeiroAcesso = !globalThis.localStorage.getItem(chaveVisita);
    globalThis.localStorage.setItem(chaveVisita, "1");
  } catch {
    primeiroAcesso = true;
  }
}

function mostrarPagina(destino, focar = true, artigoDaRota) {
  if (destino === "Hoje") entrarEmHoje();
  if (destino !== "Progresso") copia.limparMensagem();
  if (destino !== "Revisar") limparDesfazer();
  if (destino !== "Lei") {
    retornoLei = undefined;
    notaStatus = null;
  } else pedirTextoIntegral(acervo.consulta ? undefined : artigoDaRota);
  avisoTrilha = undefined;
  view = destino;
  render();
  if (focar) focarDestino();
}

function focarDestino(acao) {
  const solucao = acao === "abrir" && main.querySelector("[data-resposta]");
  const destino =
    solucao ||
    (view === "sessão" && main.querySelector("h1")) ||
    (emRodada() && main.querySelector("[data-foco], h1")) ||
    main;
  destino.tabIndex = -1;
  destino.focus({ preventScroll: true });
  if (solucao) solucao.scrollIntoView({ block: "nearest" });
  else globalThis.scrollTo(0, 0);
}

function navegar(destino, filtros = acervo, focar = true) {
  // Durante uma gravação, Voltar/Avançar do navegador tem prioridade ao terminar.
  if (retornoPendente) return;
  const url = endereco(destino, filtros.selecao, filtros.artigo);
  const lei = destino === "Lei" ? estadoDaLei() : undefined;
  if (
    destino !== view ||
    (lei &&
      JSON.stringify(lei) !== JSON.stringify(globalThis.history.state?.lei)) ||
    (destino === "sessão" &&
      globalThis.history.state?.sessaoId !== db.sessao.id) ||
    Object.keys(filtros).some((chave) => filtros[chave] !== acervo[chave]) ||
    globalThis.location.pathname + globalThis.location.hash !== url
  )
    globalThis.history.pushState(
      destino === "sessão"
        ? {
            acervo: filtros,
            sessaoId: db.sessao.id,
            unidadeId: db.sessao.unidadeId,
          }
        : destino === "Lei"
          ? { acervo: filtros, lei }
          : { acervo: filtros },
      "",
      url,
    );
  acervo = filtros;
  mostrarPagina(destino, focar);
}

const estadoDaLei = () => ({
  modo: modoLei,
  instituto: {
    id: institutoLei.id,
    etapa: institutoLei.etapa,
    caso: institutoLei.caso,
    // O quesito em que o caso está e as notas dos anteriores (R06): sem elas,
    // o resultado do caso, gravado no último quesito, sairia errado.
    quesito: institutoLei.quesito,
    acertos: institutoLei.acertos,
    motivos: institutoLei.motivos,
    porque: institutoLei.porque,
    destaque: institutoLei.destaque,
  },
  lente: lenteLei,
  mapa: { etapaDoMapa, visaoDoMapa, conceitoDoMapa, artigoDoConceito },
  laboratorioId: laboratorio.estado.id,
  retorno: retornoLei,
});

function aplicarEstadoDaLei(salvo) {
  modoLei = salvo.modo;
  institutoLei = { ...salvo.instituto };
  lenteLei = salvo.lente;
  ({
    etapaDoMapa,
    visaoDoMapa = "conceitos",
    conceitoDoMapa,
    artigoDoConceito,
  } = salvo.mapa ?? {});
  laboratorio.estado.id = salvo.laboratorioId;
  retornoLei = salvo.retorno;
}

// Só a navegação entra no histórico. Palpites, campos e soluções ficam na tela.
function registrarContextoDaLei(substituir = false, buscaDoInstituto = false) {
  if (retornoPendente) return;
  const estado = { acervo, lei: estadoDaLei(), buscaDoInstituto };
  const url = endereco("Lei", acervo.selecao, acervo.artigo);
  const historico = globalThis.history;
  if (substituir) historico.replaceState(estado, "", url);
  else historico.pushState(estado, "", url);
}

async function restaurarPagina(focar = true) {
  const rota = lerEndereco(globalThis.location, catalogo.unidades);
  // Um artigo da lei integral só existe depois que o código é carregado.
  const pedido = rota.artigo ?? globalThis.history.state?.acervo?.artigo;
  if (pedido && !catalogo.dispositivos.has(pedido))
    await integral.carregarDoArtigo(pedido).catch(() => {});
  if (rota.artigo && !catalogo.dispositivos.has(rota.artigo)) {
    mostrarPagina("indisponível", focar);
    return;
  }
  const salvo = globalThis.history.state?.acervo;
  const selecaoSalva = catalogo.unidades.find(
    (u) => u.id === salvo?.selecao,
  )?.id;
  const artigoDaRota = rota.artigo;
  const artigoValido =
    artigoDaRota ??
    (catalogo.dispositivos.has(salvo?.artigo) ? salvo.artigo : undefined);
  acervo = {
    consulta: salvo?.consulta ?? "",
    selecao:
      rota.id ??
      (artigoDaRota
        ? temaDoArtigo(
            catalogo,
            catalogo.dispositivos.get(artigoDaRota),
            selecaoSalva,
          )
        : selecaoSalva),
    artigo: artigoValido,
  };
  const daLei = globalThis.history.state?.lei;
  if (rota.view === "Lei" && daLei) {
    aplicarEstadoDaLei(daLei);
  } else if (rota.view === "Lei" && rota.id) {
    // Endereço antigo da unidade: abre a leitura da unidade, como antes.
    modoLei = "unidade";
  } else if (
    rota.view === "Lei" &&
    artigoValido &&
    modoLei === "instituto" &&
    !["capitulo", "artigo", "caso"].includes(institutoLei.etapa)
  ) {
    // Artigo pelo endereço, fora do percurso do instituto: leitura isolada.
    modoLei = "diploma";
  } else if (rota.view === "Lei" && !artigoValido && modoLei === "unidade") {
    // A Lei sem unidade nem artigo volta ao instituto.
    modoLei = "instituto";
  }
  // Voltar para um endereço sem artigo reabre o instituto, não um capítulo.
  if (
    !artigoValido &&
    ["capitulo", "artigo", "caso"].includes(institutoLei.etapa)
  )
    institutoLei = { ...institutoLei, etapa: "instituto" };
  const historica = globalThis.history.state;
  // Endereço do Acervo: troca pelo da Lei sem criar outra entrada.
  if (rota.antiga)
    globalThis.history.replaceState(
      { ...historica, acervo },
      "",
      endereco("Lei", acervo.selecao, acervo.artigo),
    );
  if (rota.view === "Lei" && !daLei) registrarContextoDaLei(true);
  // Endereço da sessão com uma rodada de revisão aberta: ela está em Revisar.
  if (rota.view === "sessão" && db.sessao?.revisao) {
    rota.view = "Revisar";
    globalThis.history.replaceState({ acervo }, "", endereco("Revisar"));
  }
  if (
    rota.view === "sessão" &&
    historica?.sessaoId &&
    historica.sessaoId !== db.sessao?.id
  ) {
    const guardada = db.sessoesGuardadas.find(
      (s) => s.id === historica.sessaoId,
    );
    const unidade = catalogo.unidades.find((u) => u.id === historica.unidadeId);
    if (guardada && unidade && !db.sessao?.revisao) {
      const proximo = globalThis.structuredClone(db);
      await agir(proximo, "ler", unidade, perguntas);
      await confirmar(proximo);
    } else {
      // A rodada pode ter terminado ou a leitura estar pausada por uma revisão.
      rota.view = unidade ? "Lei" : "Hoje";
      if (unidade)
        acervo = { consulta: "", selecao: unidade.id, artigo: undefined };
      globalThis.history.replaceState(
        { acervo },
        "",
        endereco(rota.view, acervo.selecao, acervo.artigo),
      );
    }
  }
  if (rota.view === "sessão" && db.sessao && !historica?.sessaoId)
    globalThis.history.replaceState(
      { acervo, sessaoId: db.sessao.id, unidadeId: db.sessao.unidadeId },
      "",
    );
  mostrarPagina(
    rota.view === "sessão" && !db.sessao ? "indisponível" : rota.view,
    focar,
    artigoDaRota,
  );
  if (view === "sessão" && historica?.artigo)
    sincronizarContexto(historica.artigo, true);
}

// O estado em exibição muda somente após o commit do IndexedDB.
async function confirmar(proximo) {
  const novaRevisao = await salvar(proximo, revisao);
  db = proximo;
  revisao = novaRevisao;
}

async function gravarTextosPendentes() {
  while (pendente) {
    const texto = pendente;
    const proximo = globalThis.structuredClone(db);
    const sessao = proximo.sessao;
    if (sessao?.id !== texto.sessaoId)
      throw new Error("A sessão do rascunho mudou.");
    const rascunhos = (sessao.rascunhos ??= {});
    rascunhos[texto.itemId] = texto.valor;
    sessao.atualizadaEm = new Date();
    await confirmar(proximo);
    if (pendente === texto) pendente = undefined;
  }
  falhas.statusRascunho("Rascunho salvo.");
}

function confirmarRascunho() {
  globalThis.clearTimeout(timer);
  if (!gravacao && pendente)
    gravacao = gravarTextosPendentes().finally(() => {
      gravacao = undefined;
    });
  return gravacao;
}

async function abrir(preservarTexto = false) {
  let { estado, revisao: atual } = await carregar();
  // Sessões abertas antes da F13 passam ao percurso por seção (sessao.js), e
  // cartões agendados antes dos limites de intervalo passam a respeitá-los.
  const migrado = globalThis.structuredClone(estado);
  const percursos = migrarPercursos(migrado, catalogo.unidades);
  if (ajustarAgenda(migrado) || percursos) {
    atual = await salvar(migrado, atual);
    estado = migrado;
  }
  // Quando uma aba avançou o mesmo item, o texto desta aba pode divergir
  // mesmo que já tenha sido confirmado em uma revisão anterior do banco.
  if (preservarTexto) {
    const local =
      pendente?.valor ?? main.querySelector('[name="rascunho"]')?.value;
    if (local) falhas.preservarCopia(local);
  }
  db = estado;
  revisao = atual;
  pendente = undefined;
  retornoPendente = false;
  await copia.atualizarPersistencia();
  falhas.limpar();
  await restaurarPagina(preservarTexto);
  if (dependeDaLeiIntegral(db, catalogo.dispositivos)) pedirTextoIntegral();
}

async function registrarLeituraDoArtigo(acao) {
  const d = catalogo.dispositivos.get(acao.itemId);
  if (!d || d.versaoTexto !== acao.versaoTexto) return;
  const agora = new Date();
  const seletor = `[data-avaliacao-artigo="${globalThis.CSS.escape(d.id)}"]`;
  if (view === "Lei") {
    // Na Lei, só o artigo aberto no painel, na barra do artigo em foco ou no
    // cartão do capítulo é avaliado.
    if (
      !main.querySelector(
        `#lei-painel ${seletor}, [data-lei-passo] ${seletor}, [data-cartao-artigo="${globalThis.CSS.escape(d.id)}"]`,
      )
    )
      return;
  } else {
    const s = db.sessao;
    if (view !== "sessão" || s?.etapa !== "leitura") return;
    const unidade = unidadeDaSessao(s, catalogo.unidades);
    const secao = unidade?.secoes.find((item) => item.id === s.secaoId);
    if (!secao?.referencias.some((ref) => ref.id === d.id)) return;
  }

  const escolha = acao.nome === "artigo-entendi" ? "entendi" : "revisar";
  const avancar = acao.avancar && view === "Lei" && modoLei === "instituto";
  if (
    !avancar ||
    !escolhaVigenteDoArtigo(estadoDoArtigo(db, d), escolha, agora)
  ) {
    const proximo = globalThis.structuredClone(db);
    if (!(await avaliarArtigo(proximo, d, escolha, agora))) return;
    await confirmar(proximo);
  }
  if (retornoPendente) return;
  if (avancar) return seguirNoInstituto(d, 1);
  if (acao.cartao && view === "Lei") {
    // No capítulo (R04), depois de Entendi o foco vai a Próximo (ou "Ir para
    // o caso", no último artigo).
    render();
    main
      .querySelector('[data-a="capitulo-proximo"], [data-a="capitulo-fixar"]')
      ?.focus({ preventScroll: true });
    return;
  }
  if (view === "Lei") agenda.atualizarSituacaoNaLei(d.id, agora);
  // Troque apenas os controles deste artigo. A posição de leitura, o índice
  // e a seleção nativa do texto pertencem ao documento que já está na tela.
  const grupo = main.querySelector(seletor);
  if (grupo) {
    const recuperarFoco =
      grupo.contains(document.activeElement) || !falhas.oculto();
    grupo.outerHTML = avaliacaoArtigo(db, d, agora);
    if (recuperarFoco)
      main
        .querySelector(`${seletor} [data-a="${acao.nome}"]`)
        ?.focus({ preventScroll: true });
  }
  agenda.atualizarVencimento(agora);
}

// Lei por instituto: abre o capítulo do artigo (lista) ou o próprio artigo em
// foco, ou encerra a travessia quando ele não existe.
function abrirArtigoDoInstituto(d, aviso, etapa = "capitulo") {
  const instituto = institutoDoArtigo(catalogo, d);
  institutoLei = {
    id: instituto?.id ?? institutoLei.id,
    etapa,
    aviso,
  };
  notaStatus = null;
  lenteLei = "texto";
  navegar(
    "Lei",
    {
      consulta: "",
      selecao: temaDoArtigo(catalogo, d, acervo.selecao),
      artigo: d.id,
    },
    false,
  );
  const titulo = main.querySelector(
    etapa === "artigo" ? "#titulo-artigo" : "#titulo-capitulo",
  );
  if (titulo) titulo.focus({ preventScroll: true });
  globalThis.scrollTo(0, 0);
}

// Saídas de Hoje (R02): o artigo em que a leitura parou, o índice da Lei e a
// ferramenta em destaque. Todas abrem a Lei por instituto.
function abrirDeHoje(nome) {
  modoLei = "instituto";
  if (nome.startsWith("hoje-artigo/")) {
    const d = catalogo.dispositivos.get(nome.slice("hoje-artigo/".length));
    if (d) abrirArtigoDoInstituto(d, undefined, "artigo");
    return;
  }
  const lab =
    nome.startsWith("hoje-laboratorio/") &&
    catalogo.laboratorios.find(
      (l) => l.id === nome.slice("hoje-laboratorio/".length),
    );
  if (lab) laboratorio.estado.id = lab.id;
  lenteLei = lab ? "laboratorio" : "texto";
  institutoLei = { id: lab?.institutoId, etapa: "instituto" };
  pedirTextoIntegral();
  navegar(
    "Lei",
    { consulta: "", selecao: undefined, artigo: undefined },
    false,
  );
  main
    .querySelector(lab ? "#titulo-laboratorio" : "#titulo-escolha")
    ?.focus({ preventScroll: true });
  globalThis.scrollTo(0, 0);
}

function seguirNoInstituto(d, sentido) {
  const passo = passoNoInstituto(catalogo, institutoLei.id, d, sentido);
  if (passo.fixar) return mostrarFixar(passo.aviso);
  if (passo.destino)
    return abrirArtigoDoInstituto(
      passo.destino,
      undefined,
      institutoLei.etapa === "artigo" ? "artigo" : "capitulo",
    );
}

// Fixar o capítulo (E17): volta ao capítulo do artigo aberto e leva o foco ao
// bloco dos casos, que fica depois dos artigos.
function mostrarFixar(aviso) {
  institutoLei = {
    id: institutoLei.id,
    etapa: "capitulo",
    aviso,
  };
  registrarContextoDaLei();
  render();
  const bloco = main.querySelector("#titulo-fixar");
  bloco?.focus({ preventScroll: true });
  bloco?.scrollIntoView({ block: "start" });
}

// Capítulo (R04): um artigo por vez. Os chips trocam o artigo, Anterior e
// Próximo andam no capítulo e "Ir para o caso" leva ao bloco de fixação. O
// foco fica no controle usado. Devolve verdadeiro quando a ação era dele.
function andarNoCapitulo(nome) {
  const chip = /^capitulo-artigo\/(.+)$/.exec(nome);
  if (
    !chip &&
    !["capitulo-anterior", "capitulo-proximo", "capitulo-fixar"].includes(nome)
  )
    return false;
  const instituto = catalogo.institutos.find((i) => i.id === institutoLei.id);
  const atual = acervo.artigo && catalogo.dispositivos.get(acervo.artigo);
  const capitulo =
    modoLei === "instituto" &&
    institutoLei.etapa === "capitulo" &&
    instituto &&
    atual &&
    capituloDoArtigo(estruturaDoInstituto(catalogo, instituto), atual);
  if (!capitulo) return true;
  if (nome === "capitulo-fixar") {
    mostrarFixar();
    return true;
  }
  const lista = capitulo.artigos;
  const i = lista.findIndex((a) => a.id === atual.id);
  const destino = chip
    ? lista.find((a) => a.id === chip[1])
    : lista[i + (nome === "capitulo-anterior" ? -1 : 1)];
  if (!destino || destino.id === atual.id) return true;
  institutoLei = { id: instituto.id, etapa: "capitulo" };
  notaStatus = null;
  navegar(
    "Lei",
    {
      consulta: "",
      selecao: temaDoArtigo(catalogo, destino, acervo.selecao),
      artigo: destino.id,
    },
    false,
  );
  const seletor = chip
    ? `[data-a="capitulo-artigo/${globalThis.CSS.escape(destino.id)}"]`
    : nome === "capitulo-proximo"
      ? '[data-a="capitulo-proximo"], [data-a="capitulo-fixar"]'
      : '[data-a="capitulo-anterior"]:not(:disabled), [data-a="capitulo-proximo"]';
  main.querySelector(seletor)?.focus({ preventScroll: true });
  // No celular, a fileira de chips rola: o chip do artigo atual fica à vista.
  main
    .querySelector('.capitulo-chip[aria-current="true"]')
    ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  return true;
}

// Microecossistema (E20): o mapa, os casos e o laboratório dentro do
// instituto. Devolve verdadeiro quando a ação era dele.
function acaoDoMicroecossistema(nome) {
  if (modoLei !== "instituto" || !institutoLei.id) return false;
  if (
    ["instituto-mapa", "instituto-casos", "instituto-laboratorio"].includes(
      nome,
    )
  ) {
    lenteLei = nome === "instituto-laboratorio" ? "laboratorio" : "instituto";
    // "Casos que cruzam capítulos" abre o mapa na visão do caso integrado.
    visaoDoMapa = nome === "instituto-casos" ? "caso" : "conceitos";
    institutoLei = { id: institutoLei.id, etapa: "instituto" };
    registrarContextoDaLei();
    render();
    main
      .querySelector(
        lenteLei === "instituto" ? "#titulo-instituto" : "#titulo-laboratorio",
      )
      ?.focus({ preventScroll: true });
    globalThis.scrollTo(0, 0);
    return true;
  }
  return false;
}

// Os casos do capítulo: abrir, conferir a solução e registrar o resultado. A
// sessão guiada não é tocada; o registro vai direto a `db.casos`.
async function casoDoCapitulo(nome, aberto) {
  if (aberto) {
    const item = casoPelaChave(catalogo, aberto[1], aberto[2]);
    const instituto = catalogo.institutos.find((i) => i.id === institutoLei.id);
    const d = acervo.artigo && catalogo.dispositivos.get(acervo.artigo);
    const capitulo =
      instituto &&
      d &&
      capituloDoArtigo(estruturaDoInstituto(catalogo, instituto), d);
    // O caso que cruza só abre depois de ler as normas de fora (R04).
    if (
      !item ||
      !capitulo ||
      !casoLiberadoNoCapitulo(db, catalogo, capitulo, item)
    )
      return;
    institutoLei = {
      id: institutoLei.id,
      etapa: "caso",
      caso: [aberto[1], aberto[2]],
      quesito: 0,
      acertos: [],
      motivos: [],
      porque: false,
      aberta: false,
    };
    registrarContextoDaLei();
    render();
    main.querySelector("#titulo-caso")?.focus({ preventScroll: true });
    globalThis.scrollTo(0, 0);
    return;
  }
  if (nome === "instituto-voltar-fixar") return mostrarFixar();
  const item =
    institutoLei.etapa === "caso" &&
    casoPelaChave(catalogo, ...institutoLei.caso);
  if (!item) return;
  if (nome === "instituto-caso-conferir") {
    institutoLei = { ...institutoLei, aberta: true };
    render();
    main.querySelector("[data-resposta]")?.focus({ preventScroll: true });
    return;
  }
  // A autoavaliação só vem depois de conferir a resposta (D21).
  if (!institutoLei.aberta) return;
  const total = item.caso.quesitos.length;
  const atual = institutoLei.quesito ?? 0;
  // Caso que ainda não venceu em Revisar: só se percorre, sem nota.
  if (nome === "instituto-caso-proximo") {
    if (atual >= total - 1) return;
    institutoLei = { ...institutoLei, quesito: atual + 1, aberta: false };
    registrarContextoDaLei(true);
    render();
    main.querySelector("#quesito-atual")?.focus({ preventScroll: true });
    return;
  }
  const acertos = [...(institutoLei.acertos ?? [])];
  const motivos = [...(institutoLei.motivos ?? [])];
  // Errei pergunta o motivo antes de seguir (R09): o quesito fica na tela com
  // "Por quê?", e a escolha leva adiante como a nota levava.
  if (nome === "instituto-caso-erro") {
    acertos[atual] = false;
    institutoLei = { ...institutoLei, acertos, porque: true };
    registrarContextoDaLei(true);
    render();
    main.querySelector("[data-motivo] button")?.focus({ preventScroll: true });
    return;
  }
  const motivo = /^instituto-caso-motivo\/([a-z]+)$/.exec(nome)?.[1];
  if (motivo !== undefined) {
    if (!institutoLei.porque || !motivoValido(motivo)) return;
    motivos[atual] = motivo;
  } else acertos[atual] = true;
  // Antes do último quesito, a nota fica na tela e o caso segue (R06).
  if (atual < total - 1) {
    institutoLei = {
      ...institutoLei,
      quesito: atual + 1,
      acertos,
      motivos,
      porque: false,
      aberta: false,
    };
    registrarContextoDaLei(true);
    render();
    main.querySelector("#quesito-atual")?.focus({ preventScroll: true });
    return;
  }
  const certos = acertos.filter(Boolean).length;
  const acerto = certos === total;
  const proximo = globalThis.structuredClone(db);
  if (
    !(await registrarCasoDoCapitulo(
      proximo,
      item,
      acerto,
      new Date(),
      motivos.filter(Boolean),
    ))
  )
    return;
  await confirmar(proximo);
  if (retornoPendente) return;
  const conta = total > 1 ? ` (${certos} de ${total} quesitos certos)` : "";
  mostrarFixar(
    (acerto
      ? "Resultado registrado: acertei"
      : "Resultado registrado: preciso rever") +
      conta +
      ".",
  );
}

async function executar(acao) {
  avisoTrilha = undefined;
  const { unidadeId } = acao;
  let { nome, itemId } = acao;
  if (nome === "trilha/liberar") {
    trilha = "livre";
    salvarTrilha("livre");
    nome = "ir-secao/" + itemId;
    itemId = db.sessao?.secaoId;
  }
  if (nome === "artigo-entendi" || nome === "artigo-revisar")
    return registrarLeituraDoArtigo(acao);
  const casoDoMapa = /^caso-mapa\/(acertei|errei)$/.exec(nome);
  if (casoDoMapa) {
    const item = casosIntegrados(catalogo).find(
      ({ caso }) => caso.id === acao.casoId,
    );
    if (!item || view !== "Lei") return;
    const proximo = globalThis.structuredClone(db);
    if (!(await avaliarCaso(proximo, item, casoDoMapa[1], new Date()))) return;
    await confirmar(proximo);
    if (retornoPendente) return;
    render();
    agenda.atualizarVencimento(new Date());
    const detalhes = main.querySelector(
      `[data-solucao-caso="${globalThis.CSS.escape(item.caso.id)}"]`,
    );
    if (detalhes) {
      detalhes.open = true;
      const status = detalhes.querySelector(
        ".mapa-caso-status, .mapa-caso-ultimo",
      );
      if (status) {
        status.tabIndex = -1;
        status.focus({ preventScroll: true });
      }
    }
    return;
  }
  const conferirContraste = /^contraste\/conferir\/([^/]+)\/([^/]+)$/.exec(
    nome,
  );
  if (conferirContraste) {
    const [, contrasteId, hipoteseId] = conferirContraste;
    const item = contrastesDoAcervo(catalogo).find(
      ({ contraste }) => contraste.id === contrasteId,
    );
    if (!item || view !== "Lei") return;
    contrastes = agirNoContraste(contrastes, item.contraste, {
      tipo: "conferir",
      hipoteseId,
    });
    const est = estadoDoContraste(
      contrastes,
      item.contraste,
      estadoDoContrasteSalvo(db, item.contraste),
    );
    if (est.todasConferidas) {
      const todasCorretas = item.contraste.hipoteses.every(
        (h) => est.hipoteses[h.id].escolha === h.gabarito,
      );
      const escolha = todasCorretas ? "acertei" : "errei";
      const agora = new Date();
      const proximo = globalThis.structuredClone(db);
      if (await avaliarContraste(proximo, item, escolha, agora)) {
        await confirmar(proximo);
        if (retornoPendente) return;
        agenda.atualizarVencimento(agora);
      }
    }
    render();
    const bloco = main.querySelector(
      `[data-contraste="${globalThis.CSS.escape(contrasteId)}"]`,
    );
    const destino = bloco?.querySelector(
      ".contraste-veredito, .contraste-erro",
    );
    if (destino) {
      if (!destino.matches("button, a, input")) destino.tabIndex = -1;
      destino.focus({ preventScroll: true });
    }
    return;
  }
  if (nome === "grifar" || nome === "remover-grifo") {
    const proximo = globalThis.structuredClone(db);
    if (
      (view === "sessão" || view === "Lei") &&
      alterarGrifos(proximo, acao, catalogo)
    ) {
      await confirmar(proximo);
      if (!retornoPendente) {
        const y = globalThis.scrollY;
        render();
        controleGrifos.confirmar(acao);
        globalThis.scrollTo(0, y);
      }
    }
    return;
  }
  if (nome === "salvar-nota-marginal" || nome === "remover-nota-marginal") {
    const d = catalogo.dispositivos.get(itemId);
    if (!d || d.versaoTexto !== acao.versaoTexto) return;
    const texto =
      nome === "remover-nota-marginal"
        ? ""
        : (acao.texto ??
          main.querySelector("#campo-nota-marginal")?.value ??
          "");
    const proximo = globalThis.structuredClone(db);
    if (!salvarNotaMarginal(proximo, d, texto, new Date())) return;
    await confirmar(proximo);
    notaStatus = {
      id: d.id,
      texto:
        nome === "remover-nota-marginal" || !texto.trim()
          ? "Nota marginal removida."
          : "Nota marginal salva.",
    };
    if (!retornoPendente) {
      const y = globalThis.scrollY;
      render();
      globalThis.scrollTo(0, y);
      main.querySelector("#campo-nota-marginal")?.focus({
        preventScroll: true,
      });
    }
    return;
  }
  if (
    [
      "exportar-copia",
      "pedir-persistencia",
      "confirmar-importacao",
      "cancelar-importacao",
    ].includes(nome)
  ) {
    await copia.executar(nome, db);
  } else if (/^hoje-(escolher|artigo\/.+|laboratorio\/.+)$/.test(nome)) {
    abrirDeHoje(nome);
  } else if (areas.includes(nome)) {
    if (nome === "Lei" && view !== "Lei" && campoBusca.value.trim()) {
      limiteResultados = LIMITE_RESULTADOS_LEI;
      navegar("Lei", {
        consulta: campoBusca.value.trim(),
        selecao: undefined,
        artigo: undefined,
      });
    } else if (nome === "Lei" && view === "sessão" && db.sessao?.unidadeId) {
      // Da sessão, a Lei mostra a leitura da unidade em curso.
      modoLei = "unidade";
      retornoLei = {
        tipo: "sessao",
        unidadeId: db.sessao.unidadeId,
        rotulo: "← Voltar à Sessão",
      };
      lenteLei = "texto";
      limiteResultados = LIMITE_RESULTADOS_LEI;
      navegar("Lei", {
        consulta: "",
        selecao: db.sessao.unidadeId,
        artigo: undefined,
      });
    } else navegar(nome);
  } else if (nome === "voltar") {
    navegar(db.sessao?.revisao ? "Revisar" : "sessão");
  } else if (nome === "desfazer-revisao") {
    const token = desfazerRevisao;
    if (!token || view !== "Revisar") {
      limparDesfazer();
      return render();
    }
    const proximo = globalThis.structuredClone(db);
    if (!desfazerUltimaAvaliacao(proximo, token, new Date())) {
      limparDesfazer();
      return render();
    }
    await confirmar(proximo);
    limparDesfazer();
    if (!retornoPendente) {
      render();
      focarDestino();
    }
  } else {
    const proximo = globalThis.structuredClone(db);
    const unidade =
      nome === "ler"
        ? catalogo.unidades.find((u) => u.id === unidadeId)
        : unidadeDaSessao(proximo.sessao, catalogo.unidades);
    const retomar = nome === "fim-retomar";
    if (retomar && (!proximo.sessao?.revisao || !proximo.pausa)) return;
    const destino = await agir(
      proximo,
      ["fim-lei", "fim-revisar"].includes(nome) || retomar ? "fim" : nome,
      unidade,
      perguntas,
      new Date(),
      itemId,
      dispositivos,
      catalogo.mapas,
    );
    if (destino === false) return render();
    const tokenDesfazer =
      view === "Revisar"
        ? prepararDesfazerRevisao(db, proximo, nome, itemId)
        : null;
    await confirmar(proximo);
    if (tokenDesfazer) agendarDesfazer(tokenDesfazer);
    else if (nome !== "abrir") limparDesfazer();
    const novaView =
      nome === "fim-lei"
        ? "Lei"
        : nome === "fim-revisar"
          ? "Revisar"
          : (destino ?? (proximo.sessao?.revisao ? "Revisar" : "sessão"));
    if (retomar) {
      navegar("sessão", { ...acervo, selecao: proximo.sessao.unidadeId });
    } else if (novaView !== view) {
      navegar(
        novaView,
        nome === "ler" ? { ...acervo, selecao: unidadeId } : acervo,
      );
    } else if (!retornoPendente) {
      render(nome.startsWith("ir-secao/") || nome.startsWith("ir-caso/"));
      focarDestino(nome);
    }
  }
}

main.addEventListener("submit", (e) => e.preventDefault());
formBusca.addEventListener("submit", (e) => {
  e.preventDefault();
  if (view === "Lei" || interagindo || falhas.ativa() || !db) return;
  limiteResultados = LIMITE_RESULTADOS_LEI;
  navegar("Lei", {
    consulta: campoBusca.value.trim(),
    selecao: undefined,
    artigo: undefined,
  });
  campoBusca.focus();
});
// Na Lei, a busca filtra enquanto se digita. Nas outras áreas, Enter abre
// a Lei com a consulta.
// Com o texto integral, cada tecla não refaz a busca: ela espera uma pausa
// curta e atualiza só as regiões que mudaram (src/app/regioes.js).
let esperaDaBusca;
function atualizarConsultaDaLei(consulta) {
  const buscaAtiva = globalThis.history.state?.buscaDoInstituto;
  const noInstituto =
    modoLei === "instituto" &&
    institutoLei.id &&
    (buscaAtiva || !acervo.consulta.trim());
  if (noInstituto) {
    if (!consulta.trim() && buscaAtiva) {
      globalThis.history.back();
      return;
    }
    acervo = { ...acervo, consulta };
    registrarContextoDaLei(
      Boolean(buscaAtiva) || !consulta.trim(),
      Boolean(consulta.trim()),
    );
  } else {
    acervo = { consulta, selecao: undefined, artigo: undefined };
    registrarContextoDaLei(true);
  }
}

campoBusca.addEventListener("input", () => {
  if (view !== "Lei" || interagindo || falhas.ativa() || !db) return;
  if (campoBusca.value.trim()) pedirTextoIntegral();
  limiteResultados = LIMITE_RESULTADOS_LEI;
  atualizarConsultaDaLei(campoBusca.value);
  globalThis.clearTimeout(esperaDaBusca);
  esperaDaBusca = globalThis.setTimeout(() => {
    if (
      view === "Lei" &&
      db &&
      !interagindo &&
      !falhas.ativa() &&
      acervo.consulta === campoBusca.value
    )
      atualizarBusca();
  }, 150);
});
// Retenção-alvo: preferência do aparelho, aplicada às próximas avaliações.
async function mudarRetencao(percentual) {
  if (!(await definirRetencaoAlvo(percentual / 100))) return;
  try {
    globalThis.localStorage.setItem(chaveRetencao, String(percentual));
  } catch {
    // Sem armazenamento local, o valor vale só nesta aba.
  }
  render();
  dadosDosAjustesEl
    .querySelector("#campo-retencao")
    ?.focus({ preventScroll: true });
}
dadosDosAjustesEl.addEventListener("change", async (e) => {
  if (e.target.name === "retencao-alvo") {
    await mudarRetencao(Number(e.target.value));
    return;
  }
  if (e.target.name !== "importar-copia") return;
  const arquivo = e.target.files?.[0];
  e.target.value = "";
  if (!arquivo || interagindo || falhas.ativa() || !db) return;
  interagindo = true;
  try {
    await copia.selecionarArquivo(arquivo, db);
  } finally {
    interagindo = false;
    if (retornoPendente && !falhas.ativa()) await aplicarRetorno();
  }
});
main.addEventListener("change", async (e) => {
  if (e.target.name === "data-alvo") {
    const valor = e.target.value;
    dataAlvo = dataAlvoValida(valor) ? valor : "";
    salvarDataAlvo(dataAlvo);
    render();
    main.querySelector("#campo-data-alvo")?.focus({ preventScroll: true });
    return;
  }
  if (e.target.name === "lei-perfil") {
    perfil = e.target.value || undefined;
    try {
      if (perfil) globalThis.localStorage.setItem("lume.perfil", perfil);
      else globalThis.localStorage.removeItem("lume.perfil");
    } catch {
      // Sem armazenamento local, a escolha vale só nesta aba.
    }
    render();
    main.querySelector("#lei-perfil")?.focus({ preventScroll: true });
    return;
  }
  if (e.target.name === "lei-diploma") {
    const d = catalogo.dispositivos.get(e.target.value);
    if (!d || interagindo || falhas.ativa()) return;
    navegar(
      "Lei",
      {
        consulta: acervo.consulta,
        selecao: temaDoArtigo(catalogo, d, acervo.selecao),
        artigo: d.id,
      },
      false,
    );
    main.querySelector("#lei-diploma")?.focus({ preventScroll: true });
  }
});
main.addEventListener("input", (e) => {
  if (laboratorio.aoDigitar(e.target)) return;
  if (e.target.hasAttribute?.("data-contraste-frase")) {
    const cid = e.target.dataset.contrasteId;
    const c = catalogo.mapas
      .flatMap((m) => m.contrastes ?? [])
      .find((item) => item.id === cid);
    if (c)
      contrastes = agirNoContraste(contrastes, c, {
        tipo: "frase",
        hipoteseId: e.target.dataset.hipoteseId,
        texto: e.target.value,
      });
    return;
  }
  if (e.target.name === "nota-marginal") {
    const contador = main.querySelector("[data-nota-contador]");
    if (contador)
      contador.textContent = `${e.target.value.length}/${LIMITE_NOTA_MARGINAL}`;
    return;
  }
  if (e.target.name !== "rascunho" || interagindo || !db?.sessao) return;
  pendente = {
    sessaoId: db.sessao.id,
    itemId: e.target.dataset.item,
    valor: e.target.value,
  };
  globalThis.clearTimeout(timer);
  if (falhas.ativa()) {
    falhas.statusRascunho("Rascunho pendente de gravação.");
    return;
  }
  falhas.statusRascunho("Salvando rascunho…");
  timer = globalThis.setTimeout(
    () => confirmarRascunho()?.catch((erro) => falhas.mostrar(erro)),
    300,
  );
});

document.addEventListener("click", async (e) => {
  const alvo = e.target.closest("button");
  if (alvo?.hasAttribute("data-oclusao-tarja")) {
    if (interagindo || falhas.ativa()) return;
    const chave = alvo.dataset.oclusaoTarja;
    if (!chave) return;
    let revelada;
    if (oclusaoLei.reveladas.has(chave)) {
      oclusaoLei.reveladas.delete(chave);
      revelada = false;
    } else {
      oclusaoLei.reveladas.add(chave);
      revelada = true;
    }
    for (const botao of main.querySelectorAll(
      `[data-oclusao-tarja="${globalThis.CSS.escape(chave)}"]`,
    )) {
      botao.classList.toggle("oclusao-revelada", revelada);
      botao.setAttribute("aria-pressed", String(revelada));
    }
    return;
  }
  const nome = alvo?.dataset.a;
  if (!nome || interagindo) return;
  // Um segundo clique seguido só vale onde repetir é inofensivo. "Entendi,
  // próximo" fica de fora: o segundo toque cairia no mesmo lugar, já no artigo
  // seguinte, e o avaliaria sem leitura. Abrir instituto e capítulo é seguro.
  const repeticaoSegura =
    (nome.startsWith("artigo-") && !alvo.hasAttribute("data-avancar")) ||
    nome.startsWith("instituto/") ||
    nome.startsWith("instituto-artigo/") ||
    nome.startsWith("capitulo-artigo/") ||
    (nome.startsWith("artigo/") && alvo.closest(".lei-instituto"));
  if (e.detail > 1 && !repeticaoSegura) return;
  if (falhas.ativa() && nome !== "tentar" && nome !== "carregar-versao") return;
  if (nome === "lei-integral-tentar") {
    integral.carregarTodas().catch(() => {
      if (view === "Lei") render();
    });
    render();
    return;
  }
  if (nome === "limpar-busca") {
    limiteResultados = LIMITE_RESULTADOS_LEI;
    atualizarConsultaDaLei("");
    campoBusca.value = "";
    atualizarBusca();
    campoBusca.focus();
    return;
  }
  if (nome === "lei-mais-resultados") {
    const antes = main.querySelectorAll(".lei-resultados ol li").length;
    limiteResultados += LIMITE_RESULTADOS_LEI;
    atualizarBusca();
    const proximo =
      main.querySelectorAll(".lei-resultados ol li button")[antes] ??
      main.querySelector(".lei-mais-resultados");
    proximo?.focus({ preventScroll: true });
    return;
  }
  // A degustação só mexe no estado da tela: nada vai ao banco.
  if (nome.startsWith("degustar/")) {
    const passo = nome.slice("degustar/".length);
    if (passo === "revelar")
      degustacao = { ...degustacao, modo: "pergunta", etapa: "resposta" };
    else if (passo === "nota")
      degustacao = {
        ...degustacao,
        modo: "pergunta",
        etapa: "fim",
        nota: Number(alvo.dataset.item),
      };
    else if (passo === "reiniciar")
      degustacao = { ...degustacao, modo: "pergunta", etapa: "pergunta" };
    else if (passo === "modo/pergunta")
      degustacao = { ...degustacao, modo: "pergunta" };
    else if (passo === "modo/ponte")
      degustacao = { ...degustacao, modo: "ponte" };
    else if (passo === "ponte-revelar")
      degustacao = { ...degustacao, modo: "ponte", ponteAberta: true };
    else return;
    render();
    main.querySelector("[data-degustacao] h2")?.setAttribute("tabindex", "-1");
    main.querySelector("[data-degustacao] h2")?.focus({ preventScroll: true });
    return;
  }
  if (nome === "retencao-padrao") {
    await mudarRetencao(90);
    return;
  }
  if (nome === "data-alvo-limpar") {
    dataAlvo = "";
    salvarDataAlvo("");
    render();
    main.querySelector("#campo-data-alvo")?.focus({ preventScroll: true });
    return;
  }
  const acaoDeCaderno = /^caderno\/(imprimir|baixar)$/.exec(nome);
  if (acaoDeCaderno) {
    const unidade = catalogo.unidades.find((u) => u.id === alvo.dataset.item);
    if (unidade) entregarCaderno(unidade, acaoDeCaderno[1]);
    return;
  }
  const acaoDeCadernoMapa = /^caderno-mapa\/(imprimir|baixar)$/.exec(nome);
  if (acaoDeCadernoMapa) {
    const mapa = catalogo.mapas.find((m) => m.id === alvo.dataset.item);
    if (mapa) entregarCadernoMapa(mapa, acaoDeCadernoMapa[1]);
    return;
  }
  const acaoDeCadernoCriticos = /^caderno-criticos\/(imprimir|baixar)$/.exec(
    nome,
  );
  if (acaoDeCadernoCriticos) {
    if (db) entregarCadernoCriticos(acaoDeCadernoCriticos[1]);
    return;
  }
  const acaoDeCadernoQuadro = /^caderno-quadro\/(imprimir|baixar)$/.exec(nome);
  if (acaoDeCadernoQuadro) {
    if (db) entregarCadernoQuadro(acaoDeCadernoQuadro[1]);
    return;
  }
  if (nome.startsWith("lei-modo/")) {
    const modo = nome.slice("lei-modo/".length);
    if (!["diploma", "instituto"].includes(modo)) return;
    // "Lei seca completa" abre no começo do instituto aberto; "Índice da lei
    // seca" volta à escolha da área e do instituto (R03).
    const doInstituto =
      modo === "diploma" &&
      modoLei === "instituto" &&
      !acervo.artigo &&
      catalogo.institutos.find((i) => i.id === institutoLei.id);
    modoLei = modo;
    lenteLei = "texto";
    pedirTextoIntegral();
    if (modo === "instituto") {
      institutoLei = { id: undefined, etapa: "instituto" };
      navegar("Lei", { consulta: "", selecao: undefined, artigo: undefined });
      main.querySelector("#titulo-escolha")?.focus({ preventScroll: true });
    } else {
      const inicio =
        doInstituto && estruturaDoInstituto(catalogo, doInstituto).artigos[0];
      if (inicio) acervo = { ...acervo, artigo: inicio.id };
      registrarContextoDaLei();
      render();
      main
        .querySelector('[data-a="lei-modo/instituto"]')
        ?.focus({ preventScroll: true });
    }
    globalThis.scrollTo(0, 0);
    return;
  }
  // Meus grifos (complementar, R03): tela inteira com volta ao índice.
  if (nome === "lei-grifos") {
    modoLei = "instituto";
    lenteLei = "grifos";
    institutoLei = { id: institutoLei.id, etapa: "instituto" };
    navegar("Lei", { consulta: "", selecao: undefined, artigo: undefined });
    main.querySelector("#titulo-meus-grifos")?.focus({ preventScroll: true });
    globalThis.scrollTo(0, 0);
    return;
  }
  if (view === "Lei" && acaoDoMicroecossistema(nome)) return;
  if (view === "Lei" && andarNoCapitulo(nome)) return;
  if (view === "Lei" && laboratorio.agir(nome)) {
    if (nome.startsWith("lab-escolher/")) registrarContextoDaLei(true);
    return;
  }
  const casoAberto = /^instituto-caso\/([^/]+)\/([^/]+)$/.exec(nome);
  if (
    view === "Lei" &&
    (casoAberto ||
      [
        "instituto-voltar-fixar",
        "instituto-caso-conferir",
        "instituto-caso-acerto",
        "instituto-caso-erro",
        "instituto-caso-proximo",
      ].includes(nome) ||
      /^instituto-caso-motivo\/[a-z]+$/.test(nome))
  ) {
    await casoDoCapitulo(nome, casoAberto);
    return;
  }
  const naEscolhaDoInstituto =
    /^(instituto)\/(.+)$/.exec(nome) ??
    /^(instituto-artigo)\/(.+)$/.exec(nome) ??
    (nome === "instituto-voltar" ||
    nome === "instituto-voltar-capitulos" ||
    nome === "instituto-voltar-artigos" ||
    nome === "instituto-anterior"
      ? [nome, nome]
      : undefined);
  if (naEscolhaDoInstituto && view === "Lei") {
    const [, comando, id] = naEscolhaDoInstituto;
    const atual = acervo.artigo && catalogo.dispositivos.get(acervo.artigo);
    if (comando === "instituto-anterior") {
      if (atual) seguirNoInstituto(atual, -1);
      return;
    }
    if (comando === "instituto-artigo") {
      const alvoArtigo = catalogo.dispositivos.get(id);
      if (alvoArtigo) abrirArtigoDoInstituto(alvoArtigo, undefined, "artigo");
      return;
    }
    if (comando === "instituto-voltar-artigos") {
      institutoLei = { id: institutoLei.id, etapa: "capitulo" };
      registrarContextoDaLei();
      render();
      main.querySelector("#titulo-capitulo")?.focus({ preventScroll: true });
      globalThis.scrollTo(0, 0);
      return;
    }
    if (
      comando === "instituto-voltar" ||
      comando === "instituto-voltar-capitulos"
    ) {
      const escolha = comando === "instituto-voltar";
      lenteLei = "texto";
      institutoLei = escolha
        ? { id: undefined, etapa: "instituto" }
        : { id: institutoLei.id, etapa: "instituto" };
      acervo = { consulta: "", selecao: undefined, artigo: undefined };
      registrarContextoDaLei();
      render();
      main
        .querySelector(escolha ? "#titulo-escolha" : "#titulo-instituto")
        ?.focus({ preventScroll: true });
      globalThis.scrollTo(0, 0);
      return;
    }
    const instituto = catalogo.institutos.find((i) => i.id === id);
    if (!instituto) return;
    if (comando === "instituto") {
      modoLei = "instituto";
      lenteLei = "texto";
      institutoLei = { id: instituto.id, etapa: "instituto" };
      registrarContextoDaLei();
      pedirTextoIntegral();
      render();
      main.querySelector("#titulo-instituto")?.focus({ preventScroll: true });
      globalThis.scrollTo(0, 0);
    }
    return;
  }
  if (nome.startsWith("lei-lente/")) {
    // Sem seletor de lentes (R03): só "Voltar ao texto" sai do mapa.
    if (nome !== "lei-lente/texto") return;
    lenteLei = "texto";
    render();
    main
      .querySelector('[data-a="lei-oclusao"], .lei-texto')
      ?.focus({ preventScroll: true });
    return;
  }
  if (nome === "lei-oclusao") {
    oclusaoLei = {
      ativa: !oclusaoLei.ativa,
      reveladas: new Set(),
    };
    controleGrifos.limpar();
    render();
    main.querySelector('[data-a="lei-oclusao"]')?.focus({
      preventScroll: true,
    });
    return;
  }
  if (nome === "retorno-lei" && retornoLei) {
    const origem = retornoLei;
    retornoLei = undefined;
    if (origem.tipo === "mapa") {
      if (origem.contexto) {
        aplicarEstadoDaLei(origem.contexto.lei);
        acervo = origem.contexto.acervo;
        registrarContextoDaLei(true);
        render();
        main
          .querySelector("#titulo-etapa, #titulo-instituto")
          ?.focus({ preventScroll: true });
        return;
      }
      lenteLei = "instituto";
      etapaDoMapa = origem.etapaId;
      if (origem.selecao) acervo = { ...acervo, selecao: origem.selecao };
      render();
      main.querySelector("#titulo-etapa")?.focus({ preventScroll: true });
      return;
    }
    if (origem.tipo === "revisar") {
      navegar("Revisar");
      return;
    }
    if (origem.tipo === "sessao") {
      if (db.sessao && !db.sessao.revisao) navegar("sessão");
      else navegar("Hoje");
      return;
    }
  }
  if (nome.startsWith("etapa-mapa/")) {
    const id = nome.slice("etapa-mapa/".length);
    const mapa = catalogo.mapas.find((m) => m.etapas.some((e) => e.id === id));
    if (!mapa) return;
    etapaDoMapa = id;
    const conceitoLigado = (mapa.conceitos ?? []).find((c) => c.etapaId === id);
    if (conceitoLigado) {
      conceitoDoMapa = conceitoLigado.id;
      artigoDoConceito = undefined;
    }
    // Do painel do artigo ou do Progresso, o botão abre a lente Instituto na etapa.
    const doPainel = alvo.dataset.lente === "instituto";
    if (doPainel) {
      lenteLei = "instituto";
      if (!["conceitos", "etapas"].includes(visaoDoMapa))
        visaoDoMapa = "conceitos";
      // No índice, o mapa abre dentro do instituto a que pertence.
      const dono =
        modoLei === "instituto" &&
        catalogo.institutos?.find((i) =>
          mapasDoInstituto(catalogo, i).includes(mapa),
        );
      if (dono) institutoLei = { id: dono.id, etapa: "instituto" };
    }
    if (doPainel && view !== "Lei") {
      const unidade = catalogo.unidades.find(
        (u) => catalogo.mapaDaUnidade(u) === mapa,
      );
      navegar("Lei", {
        consulta: "",
        selecao: unidade?.id,
        artigo: undefined,
      });
    } else {
      if (view === "Lei" && modoLei === "instituto")
        registrarContextoDaLei(!doPainel);
      render();
    }
    const destino = doPainel
      ? main.querySelector("#titulo-etapa")
      : main.querySelector(`[data-a="${globalThis.CSS.escape(nome)}"]`);
    destino?.focus({ preventScroll: !doPainel });
    return;
  }
  if (nome.startsWith("mapa-visao/")) {
    const visao = nome.slice("mapa-visao/".length);
    if (!["conceitos", "etapas", "contraste", "caso"].includes(visao)) return;
    visaoDoMapa = visao;
    if (view === "Lei" && modoLei === "instituto") registrarContextoDaLei(true);
    render();
    main.querySelector(`[data-a="${globalThis.CSS.escape(nome)}"]`)?.focus({
      preventScroll: true,
    });
    return;
  }
  if (nome.startsWith("conceito-mapa/")) {
    const cid = nome.slice("conceito-mapa/".length);
    const achado = catalogo.mapas
      .flatMap((m) => m.conceitos ?? [])
      .find((c) => c.id === cid);
    conceitoDoMapa = cid;
    artigoDoConceito = undefined;
    if (achado?.etapaId) etapaDoMapa = achado.etapaId;
    if (view === "Lei" && modoLei === "instituto") registrarContextoDaLei(true);
    render();
    const leitura = main.querySelector("#titulo-cerebro-leitura");
    if (leitura) {
      leitura.focus({ preventScroll: true });
      leitura.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
    return;
  }
  const acaoChip = /^conceito-artigo\/([^/]+)\/([^/]+)$/.exec(nome);
  if (acaoChip) {
    const [, cid, aid] = acaoChip;
    const achado = catalogo.mapas
      .flatMap((m) => m.conceitos ?? [])
      .find((c) => c.id === cid);
    conceitoDoMapa = cid;
    artigoDoConceito = aid;
    if (achado?.etapaId) etapaDoMapa = achado.etapaId;
    if (view === "Lei" && modoLei === "instituto") registrarContextoDaLei(true);
    render();
    const cartao = main.querySelector(
      `[data-conceito-artigo-card="${globalThis.CSS.escape(aid)}"]`,
    );
    if (cartao) {
      cartao.tabIndex = -1;
      cartao.focus({ preventScroll: true });
      cartao.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
    return;
  }
  if (nome.startsWith("conceito-painel/")) {
    const cid = nome.slice("conceito-painel/".length);
    const achado = catalogo.mapas
      .flatMap((m) => m.conceitos ?? [])
      .find((c) => c.id === cid);
    if (!achado) return;
    lenteLei = "instituto";
    visaoDoMapa = "conceitos";
    conceitoDoMapa = cid;
    artigoDoConceito = undefined;
    if (achado.etapaId) etapaDoMapa = achado.etapaId;
    render();
    main.querySelector("#titulo-cerebro-leitura")?.focus();
    return;
  }
  if (nome.startsWith("espelhar/")) {
    espelharArtigo(nome.slice("espelhar/".length));
    return;
  }
  if (nome === "espelhada-fechar") {
    const y = globalThis.scrollY;
    artigoEspelhado = undefined;
    render();
    globalThis.scrollTo(0, y);
    main.querySelector("#painel-titulo")?.focus({ preventScroll: true });
    return;
  }
  const acaoContraste =
    /^contraste\/(hipotese|escolher|refazer)\/([^/]+)\/([^/]+)(?:\/([^/]+))?$/.exec(
      nome,
    );
  if (acaoContraste) {
    const [, tipo, contrasteId, hipoteseId, opcaoId] = acaoContraste;
    const c = catalogo.mapas
      .flatMap((m) => m.contrastes ?? [])
      .find((item) => item.id === contrasteId);
    if (!c) return;
    contrastes = agirNoContraste(contrastes, c, { tipo, hipoteseId, opcaoId });
    render();
    const bloco = main.querySelector(
      `[data-contraste="${globalThis.CSS.escape(contrasteId)}"]`,
    );
    const destino =
      main.querySelector(`[data-a="${globalThis.CSS.escape(nome)}"]`) ??
      bloco?.querySelector("h3");
    if (destino) {
      if (!destino.matches("button, a, input")) destino.tabIndex = -1;
      destino.focus({ preventScroll: true });
    }
    return;
  }
  const filtro =
    /^grifos-(visao|funcao|agrupar|diploma|quadro-agrupar|quadro-categoria)\/(.+)$/.exec(
      nome,
    );
  if (filtro) {
    const chave = {
      visao: "visao",
      funcao: "funcao",
      agrupar: "agrupar",
      diploma: "sigla",
      "quadro-agrupar": "quadroAgrupar",
      "quadro-categoria": "quadroCategoria",
    }[filtro[1]];
    filtrosDeGrifos = { ...filtrosDeGrifos, [chave]: filtro[2] };
    render();
    main.querySelector(`[data-a="${globalThis.CSS.escape(nome)}"]`)?.focus({
      preventScroll: true,
    });
    return;
  }
  if (nome === "trilha/guiada" || nome === "trilha/livre") {
    trilha = nome.slice("trilha/".length);
    salvarTrilha(trilha);
    avisoTrilha = undefined;
    render();
    main.querySelector(`[data-a="${nome}"]`)?.focus({ preventScroll: true });
    return;
  }
  if (nome === "trilha/fechar-aviso") {
    avisoTrilha = undefined;
    render();
    (
      main.querySelector(".estudo-indice summary") ?? main.querySelector("h1")
    )?.focus({ preventScroll: true });
    return;
  }
  if (
    nome.startsWith("ir-secao/") &&
    view === "sessão" &&
    trilha === "guiada" &&
    db?.sessao?.etapa === "leitura" &&
    !db.sessao.revisao
  ) {
    const unidade = unidadeDaSessao(db.sessao, catalogo.unidades);
    const destinoId = nome.slice("ir-secao/".length);
    const secaoAlvo = unidade?.secoes.find((item) => item.id === destinoId);
    if (secaoAlvo && !secaoNaTrilha(db.sessao, unidade, destinoId)) {
      avisoTrilha = { secaoId: destinoId, titulo: secaoAlvo.titulo };
      render(true);
      const caixa = main.querySelector("[data-aviso-trilha]");
      caixa?.focus({ preventScroll: true });
      caixa?.scrollIntoView({ block: "nearest" });
      return;
    }
  }
  if (nome.startsWith("selecionar/")) {
    if (pendente) {
      interagindo = true;
      try {
        await confirmarRascunho();
        if (retornoPendente) return;
      } catch (erro) {
        falhas.mostrar(erro);
        return;
      } finally {
        interagindo = false;
        if (retornoPendente && !falhas.ativa()) await aplicarRetorno();
      }
    }
    const consulta = view === "Lei" ? acervo.consulta : "";
    // Dos painéis de Hoje e Progresso, o botão abre o mapa do instituto.
    if (alvo.dataset.lente === "instituto") lenteLei = "instituto";
    // A unidade é sessão guiada do instituto (D39): "Ver unidade" abre o
    // instituto com ela em destaque. Sem instituto, fica a leitura da unidade.
    const unidadeEscolhida = catalogo.unidades.find(
      (u) => u.id === nome.slice("selecionar/".length),
    );
    const institutoDaUnidade =
      unidadeEscolhida &&
      catalogo.institutos.find((i) =>
        unidadesDoInstituto(catalogo, i).includes(unidadeEscolhida),
      );
    // Na busca e na leitura antiga da unidade, a unidade abre ali mesmo.
    const daBuscaDoInstituto =
      view === "Lei" && globalThis.history.state?.buscaDoInstituto;
    const naConsulta =
      view === "Lei" &&
      (modoLei === "unidade" ||
        (Boolean(acervo.consulta) && !daBuscaDoInstituto));
    if (daBuscaDoInstituto) lenteLei = "texto";
    if (institutoDaUnidade && !naConsulta) {
      modoLei = "instituto";
      institutoLei = {
        id: institutoDaUnidade.id,
        etapa: "instituto",
        destaque: unidadeEscolhida.id,
      };
      pedirTextoIntegral();
      navegar("Lei", {
        consulta: "",
        selecao: unidadeEscolhida.id,
        artigo: undefined,
      });
      const alvoFoco =
        lenteLei === "instituto"
          ? main.querySelector("#titulo-etapa, #titulo-instituto")
          : main.querySelector("[data-sessao-destaque] h2");
      alvoFoco?.focus({ preventScroll: true });
      alvoFoco?.scrollIntoView?.({ block: "start" });
      return;
    }
    if (modoLei === "instituto" && (!acervo.consulta || daBuscaDoInstituto))
      modoLei = "unidade";
    navegar("Lei", {
      consulta,
      selecao: nome.slice("selecionar/".length),
      artigo: undefined,
    });
    const previa = main.querySelector("[data-unidade] h2");
    if (previa) {
      previa.tabIndex = -1;
      previa.focus();
    }
    return;
  }
  if (nome.startsWith("artigo/")) {
    const d = catalogo.dispositivos.get(nome.slice("artigo/".length));
    if (!d) return;
    notaStatus = null;
    if (pendente) {
      interagindo = true;
      try {
        await confirmarRascunho();
        if (retornoPendente) return;
      } catch (erro) {
        falhas.mostrar(erro);
        return;
      } finally {
        interagindo = false;
        if (retornoPendente && !falhas.ativa()) await aplicarRetorno();
      }
    }
    const naLei = view === "Lei";
    const daBuscaDoInstituto =
      naLei && globalThis.history.state?.buscaDoInstituto;
    const consulta = naLei && !daBuscaDoInstituto ? acervo.consulta : "";
    if (
      naLei &&
      !daBuscaDoInstituto &&
      lenteLei === "instituto" &&
      alvo.dataset.lente === "texto"
    ) {
      const botaoAtivo = main.querySelector('.mapa-meio[aria-pressed="true"]');
      const etapaIdAtiva =
        botaoAtivo?.dataset.a?.slice("etapa-mapa/".length) ?? etapaDoMapa;
      let nEtapa = 1;
      for (const m of catalogo.mapas) {
        const idx = m.etapas.findIndex((e) => e.id === etapaIdAtiva);
        if (idx >= 0) {
          nEtapa = idx + 1;
          break;
        }
      }
      retornoLei = {
        tipo: "mapa",
        ...(modoLei === "instituto"
          ? {
              contexto: {
                acervo,
                lei: { ...estadoDaLei(), retorno: undefined },
              },
            }
          : {}),
        etapaId: etapaIdAtiva,
        selecao: acervo.selecao,
        rotulo: "← Voltar ao Mapa · Etapa " + nEtapa,
      };
    } else if (emRodada()) {
      retornoLei = { tipo: "revisar", rotulo: "← Voltar à Revisão" };
    }
    // Os mapas e os grifos devolvem ao texto, no ponto do artigo ou do grifo.
    if (alvo.dataset.lente === "texto" || daBuscaDoInstituto)
      lenteLei = "texto";
    // De fora da Lei, ou para um artigo sem instituto, o artigo abre na
    // leitura isolada (D39); dentro do instituto, no capítulo dele.
    if (
      modoLei === "instituto" &&
      (!naLei || !institutoDoArtigo(catalogo, d))
    ) {
      modoLei = "diploma";
      if (lenteLei === "laboratorio") lenteLei = "texto";
    }
    const doInstituto = naLei && modoLei === "instituto";
    if (doInstituto) {
      const instituto = institutoDoArtigo(catalogo, d);
      institutoLei = {
        id: instituto?.id ?? institutoLei.id,
        etapa: "capitulo",
      };
      if (alvo.closest(".indice, .lei-instituto")) lenteLei = "texto";
    }
    const estrutura =
      alvo.closest(".lei-estrutura") ??
      (doInstituto && alvo.closest(".lei-instituto"));
    navegar(
      "Lei",
      {
        consulta,
        selecao: temaDoArtigo(catalogo, d, naLei ? acervo.selecao : undefined),
        artigo: d.id,
      },
      !naLei,
    );
    if (!naLei) return;
    const grifo = alvo.dataset.grifo
      ? main.querySelector(
          `mark[data-grifo="${globalThis.CSS.escape(alvo.dataset.grifo)}"]`,
        )
      : undefined;
    if (grifo) {
      grifo.tabIndex = -1;
      grifo.focus({ preventScroll: true });
      grifo.scrollIntoView({ block: "center" });
      return;
    }
    // Na estrutura, o foco vai ao capítulo; no texto e na busca, ao painel.
    const destino = main.querySelector(
      estrutura ? "#titulo-capitulo" : "#painel-titulo",
    );
    if (destino) {
      destino.tabIndex = -1;
      destino.focus({ preventScroll: true });
      destino.scrollIntoView({ block: "nearest" });
    }
    return;
  }

  const acao =
    nome === "tentar"
      ? falhas.acao()
      : nome === "grifar" || nome === "remover-grifo"
        ? controleGrifos.acao(alvo, db.sessao, view)
        : {
            nome,
            unidadeId: alvo.closest("[data-unidade]")?.dataset.unidade,
            itemId: alvo.dataset.item,
            casoId: alvo.dataset.caso,
            versaoTexto: alvo.dataset.versao,
            avancar: alvo.dataset.avancar !== undefined,
            cartao: alvo.dataset.cartao !== undefined,
            ...(nome === "salvar-nota-marginal"
              ? {
                  texto:
                    main.querySelector("#campo-nota-marginal")?.value ?? "",
                }
              : {}),
          };
  interagindo = true;
  const campo = main.querySelector('[name="rascunho"]');
  if (campo) campo.readOnly = true;
  try {
    if (acao?.nome === "carregar-versao" || !db) {
      await abrir(Boolean(db));
      return;
    }
    await confirmarRascunho();
    if (acao) await executar(acao);
    falhas.limpar();
  } catch (erro) {
    falhas.mostrar(erro, acao);
  } finally {
    interagindo = false;
    if (campo) campo.readOnly = false;
    if (retornoPendente && !falhas.ativa()) await aplicarRetorno();
  }
});

async function aplicarRetorno() {
  if (interagindo || falhas.ativa() || !db) return;
  interagindo = true;
  const campo = main.querySelector('[name="rascunho"]');
  if (campo) campo.readOnly = true;
  try {
    await confirmarRascunho();
    retornoPendente = false;
    await restaurarPagina();
  } catch (erro) {
    retornoPendente = true;
    falhas.mostrar(erro);
  } finally {
    if (campo) campo.readOnly = false;
    interagindo = false;
    if (retornoPendente && !falhas.ativa()) await aplicarRetorno();
  }
}

// O caderno sai do acervo disponível, sem rede: a impressão usa um quadro
// invisível e o arquivo é gerado no navegador.
function entregarDocumentoHtml(documento, nomeArquivo, como) {
  if (como === "baixar") {
    const link = document.createElement("a");
    const url = globalThis.URL.createObjectURL(
      new globalThis.Blob([documento], { type: "text/html" }),
    );
    link.href = url;
    link.download = nomeArquivo;
    link.hidden = true;
    document.body.append(link);
    link.click();
    link.remove();
    globalThis.setTimeout(() => globalThis.URL.revokeObjectURL(url), 1000);
    return;
  }
  const quadro = document.createElement("iframe");
  quadro.setAttribute("aria-hidden", "true");
  quadro.tabIndex = -1;
  quadro.inert = true;
  quadro.style.cssText = "position:fixed;width:0;height:0;border:0;";
  quadro.srcdoc = documento;
  const remover = () => {
    globalThis.clearTimeout(limite);
    quadro.remove();
  };
  const limite = globalThis.setTimeout(remover, 60000);
  quadro.addEventListener(
    "load",
    () => {
      const janela = quadro.contentWindow;
      janela.addEventListener("afterprint", remover, { once: true });
      janela.focus();
      janela.print();
    },
    { once: true },
  );
  document.body.append(quadro);
}

function entregarCaderno(unidade, como) {
  entregarDocumentoHtml(
    caderno(unidade, catalogo.dispositivos, db?.notasMarginais),
    "caderno-" + unidade.id + ".html",
    como,
  );
}

function entregarCadernoMapa(mapa, como) {
  entregarDocumentoHtml(
    cadernoDoMapa(mapa, catalogo.dispositivos),
    "caderno-mapa-" + mapa.id + ".html",
    como,
  );
}

function entregarCadernoCriticos(como) {
  const agora = new Date();
  entregarDocumentoHtml(
    cadernoDePontosCriticos(
      pontosCriticos(db, catalogo, agora),
      catalogo,
      agora,
    ),
    "caderno-pontos-criticos.html",
    como,
  );
}

function entregarCadernoQuadro(como) {
  const agora = new Date();
  const quadro = quadroDeMarcacoes(db, catalogo, {
    agrupar: filtrosDeGrifos.quadroAgrupar,
    categoria: filtrosDeGrifos.quadroCategoria,
    sigla: filtrosDeGrifos.sigla,
  });
  entregarDocumentoHtml(
    cadernoDoQuadro(quadro, agora),
    "quadro-prazos-excecoes.html",
    como,
  );
}

const paleta = criarPaleta(() =>
  comandos(
    catalogo,
    db
      ? filaDeRevisao(
          db,
          perguntas,
          dispositivos,
          new Date(),
          casosIntegrados(catalogo),
          contrastesDoAcervo(catalogo),
        ).length
      : 0,
  ),
);

// popstate também cobre navegação entre fragmentos na mesma página.
globalThis.addEventListener("popstate", () => {
  remissoes.fechar();
  const historico = globalThis.history.state;
  const mesmaSessao =
    view === "sessão" &&
    historico?.sessaoId === db?.sessao?.id &&
    lerEndereco(globalThis.location, catalogo.unidades).view === "sessão";
  if (sincronizarContexto(historico?.artigo, mesmaSessao)) return;
  retornoPendente = true;
  void aplicarRetorno();
});

document.addEventListener("keydown", (e) => {
  // Ctrl/Cmd+K abre a paleta de comandos, também dentro de campos.
  if (
    (e.ctrlKey || e.metaKey) &&
    !e.altKey &&
    e.key.toLowerCase() === "k" &&
    db &&
    !falhas.ativa() &&
    !paleta.aberta()
  ) {
    e.preventDefault();
    paleta.abrir();
    return;
  }
  const buscaVisivel =
    campoBusca.checkVisibility?.() ?? campoBusca.getClientRects().length > 0;
  // "/" leva à busca, fora de campos de escrita e sem modificadores.
  if (
    e.key === "/" &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey &&
    !e.target.closest?.("input, textarea, select, [contenteditable]") &&
    !document.querySelector("dialog[open]") &&
    buscaVisivel
  ) {
    e.preventDefault();
    campoBusca.focus();
    campoBusca.select();
    return;
  }
  if (
    (view === "sessão" || emRodada()) &&
    db?.sessao?.etapa === "recuperação" &&
    db.sessao.aberta &&
    !interagindo &&
    !falhas.ativa()
  )
    usarAtalhoDeNota(e, main);
});

globalThis.addEventListener("beforeunload", (e) => {
  if (pendente || document.querySelector("[data-copia-pendente]"))
    e.preventDefault();
});

try {
  const salvo = Number(globalThis.localStorage.getItem(chaveRetencao));
  if (salvo) await definirRetencaoAlvo(salvo / 100);
} catch {
  // Sem preferência legível, vale o padrão do FSRS.
}

// Sinais de que a Lei ou a busca vêm a seguir: o texto começa a chegar antes
// do clique ou da primeira tecla (o Service Worker o guarda para o offline).
const eventosDePreCarga = ["pointerover", "focusin", "touchstart"];
const intencaoDaLei = (e) =>
  e.target instanceof globalThis.Element &&
  (e.target.closest('[data-a="Lei"]') || e.target.closest("#busca-lei"));
const ouvirPreCarga = (e) => {
  if (integral.estado() === "pronta") {
    desligarPreCarga();
    return;
  }
  if (integral.estado() !== "pendente") return;
  if (intencaoDaLei(e)) pedirTextoIntegral();
};
desligarPreCarga = () => {
  for (const tipo of eventosDePreCarga)
    document.removeEventListener(tipo, ouvirPreCarga);
};
if (integral.estado() === "pendente")
  for (const tipo of eventosDePreCarga)
    document.addEventListener(tipo, ouvirPreCarga, { passive: true });
interagindo = true;
try {
  await abrir();
} catch (erro) {
  main.replaceChildren();
  main.setAttribute("aria-busy", "false");
  if (db) retornoPendente = true;
  falhas.mostrar(erro);
} finally {
  interagindo = false;
  if (retornoPendente && !falhas.ativa()) await aplicarRetorno();
}
// A instalação guarda todos os diplomas. Começa depois de abrir a rota
// inicial para que esse precache não concorra com o texto pedido na abertura.
registrarOffline();
document.addEventListener("visibilitychange", agenda.atualizarAgenda);
globalThis.addEventListener("focus", agenda.atualizarAgenda);
function retomarIncorporacao() {
  if (!incorporacaoPendente || document.hidden) return;
  incorporacaoPendente = false;
  aoIncorporar();
}
document.addEventListener("visibilitychange", retomarIncorporacao);
globalThis.addEventListener("focus", retomarIncorporacao);
