import {
  carregar,
  salvar,
  ConflitoDeGravacao,
  persistencia,
  pedirPersistencia,
  ultimaCopia,
  registrarCopia,
} from "./dados/progresso.js";
import {
  CopiaInvalida,
  exportarCopia,
  lerCopia,
  nomeDaCopia,
  resumirProgresso,
} from "./dados/copia.js";
import { catalogo, demonstracao } from "./dados/unidade.js";
import { ajustarAgenda, proximoVencimento } from "./dominio/revisao.js";
import {
  artigosAgendados,
  avaliarArtigo,
  estadoDoArtigo,
} from "./dominio/revisao-artigos.js";
import { avaliacaoArtigo } from "./interface/avaliacao-artigo.js";
import {
  agir,
  filaDeRevisao,
  migrarPercursos,
  unidadeDaSessao,
} from "./dominio/sessao.js";
import { tela, lei } from "./interface/telas.js";
import { areas, endereco, lerEndereco } from "./interface/navegacao.js";
import { data } from "./interface/elementos.js";
import { alterarGrifos } from "./dominio/grifos.js";
import { criarControleGrifos } from "./interface/grifos.js";
import { instalarContexto, usarAtalhoDeNota } from "./interface/estudo.js";
import { instalarRemissoes } from "./interface/lei.js";
import { instalarTesteRapido, temaDoArtigo } from "./interface/tela-lei.js";

const main = document.querySelector("main");
const formBusca = document.querySelector("[data-busca-lei]");
const campoBusca = formBusca.elements["busca-lei"];
const revisarAgora = document.querySelector(".revisar-agora");
const contagem = document.querySelector("[data-contagem]");
const sincronizarContexto = instalarContexto(
  main,
  () =>
    view === "sessão" &&
    db?.sessao?.etapa === "leitura" &&
    !interagindo &&
    !falha,
);
const controleGrifos = criarControleGrifos(main);
instalarRemissoes(document, catalogo);
instalarTesteRapido(main);
const aviso = document.createElement("aside");
aviso.setAttribute("role", "alert");
aviso.hidden = true;
main.before(aviso);
const { perguntas } = catalogo;
const dispositivos = [...catalogo.dispositivos.values()];
// A rodada de revisão acontece na área Revisar (F14).
const emRodada = () => view === "Revisar" && Boolean(db?.sessao?.revisao);

let db,
  revisao,
  view = "Hoje",
  acervo = { consulta: "", selecao: undefined, artigo: undefined },
  primeiroAcesso = false,
  entrouEmHoje = false,
  retornoPendente = false,
  ultimoRender,
  proximaAtualizacao,
  fusoExibido;
let pendente,
  timer,
  timerAgenda,
  gravacao,
  interagindo = false,
  falha,
  acaoParaRepetir;
let copia = { pendente: null, mensagem: null, persistencia: "indisponivel" };

function conteudo(now) {
  return tela(db, view, {
    catalogo,
    demonstracao,
    ...acervo,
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
    copia: { ...copia, ultima: ultimaCopia() },
  });
}

function render(recolherIndice = false) {
  const now = new Date();
  const indiceAnterior = main.querySelector("[data-indice]");
  const etapaAtual = view === "sessão" ? db.sessao.etapa : "";
  const manterIndice =
    indiceAnterior && main.dataset.etapaSessao === etapaAtual;
  main.innerHTML = conteudo(now);
  main.dataset.etapaSessao = etapaAtual;
  if (etapaAtual === "leitura") main.dataset.secao = db.sessao.secaoId ?? "";
  else delete main.dataset.secao;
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
  atualizarVencimento(now);
}

function atualizarCabecalho(now) {
  const total = filaDeRevisao(db, perguntas, dispositivos, now).length;
  contagem.hidden = !total;
  contagem.innerHTML = total
    ? `${total}<span class="oculto"> ${total === 1 ? "vencido" : "vencidos"}</span>`
    : "";
  // A rodada reúne perguntas e artigos vencidos e começa direto.
  revisarAgora.dataset.a = !db.sessao?.revisao ? "revisar" : "Revisar";
  revisarAgora.hidden =
    !total || view === "Revisar" || Boolean(db.sessao?.revisao);
}

function atualizarVencimento(now) {
  ultimoRender = now;
  fusoExibido = now.getTimezoneOffset();
  atualizarCabecalho(now);
  // A contagem do cabeçalho muda no vencimento seguinte em qualquer área.
  const vencimento = proximoVencimento(db.cards, perguntas, now);
  proximaAtualizacao = vencimento;
  if (exibeAgenda()) {
    // A janela de recordação e os grupos da agenda mudam no dia civil local.
    const meiaNoite = new Date(now);
    meiaNoite.setHours(24, 0, 0, 0);
    if (!vencimento || vencimento > meiaNoite) proximaAtualizacao = meiaNoite;
  }
  const artigo = artigosAgendados(db, catalogo).find(
    (d) => estadoDoArtigo(db, d).card.dueAt > now,
  );
  const dataArtigo = artigo && estadoDoArtigo(db, artigo).card.dueAt;
  if (dataArtigo && !(dataArtigo >= proximaAtualizacao))
    proximaAtualizacao = dataArtigo;
  programarAgenda();
}

function programarAgenda() {
  globalThis.clearTimeout(timerAgenda);
  // O navegador limita o atraso a um inteiro de 32 bits.
  if (proximaAtualizacao)
    timerAgenda = globalThis.setTimeout(
      atualizarAgenda,
      Math.min(2 ** 31 - 1, Math.max(0, proximaAtualizacao - Date.now())),
    );
}

function exibeAgenda() {
  return (
    view === "Hoje" ||
    view === "Revisar" ||
    view === "Progresso" ||
    (view === "sessão" && db.sessao?.etapa === "conclusão")
  );
}

function atualizarAgenda() {
  if (!db || document.hidden) return;
  const agora = new Date();
  if (
    agora.getTimezoneOffset() === fusoExibido &&
    agora >= ultimoRender &&
    (!proximaAtualizacao || agora < proximaAtualizacao)
  ) {
    programarAgenda();
    return;
  }
  if (exibeAgenda()) atualizarRegioesDaAgenda(agora);
  else atualizarVencimento(agora);
}

function atualizarRegioesDaAgenda(agora) {
  const ativo = document.activeElement;
  // Uma mudança de data não deve fechar a fundamentação que está em leitura
  // nem interferir na busca de Hoje. Atualize só as regiões com dados de tempo.
  const modelo = document.createElement("template");
  modelo.innerHTML = conteudo(agora);
  for (const anterior of main.querySelectorAll("[data-agenda]")) {
    const nova = modelo.content.getElementById(anterior.id);
    if (!nova) continue;
    const detalhes = anterior.querySelector(".agenda-perguntas");
    const novosDetalhes = nova.querySelector(".agenda-perguntas");
    if (detalhes && novosDetalhes) novosDetalhes.open = detalhes.open;
    for (const aberto of anterior.querySelectorAll(
      "details[data-lei-artigo][open]",
    )) {
      const seletor = `details[data-lei-artigo="${globalThis.CSS.escape(aberto.dataset.leiArtigo)}"]`;
      const consulta = nova.querySelector(seletor);
      if (consulta) consulta.open = true;
    }
    if (anterior.isEqualNode(nova)) continue;
    anterior.replaceWith(nova);
    if (!anterior.contains(ativo)) continue;
    const correspondente = [
      ...nova.querySelectorAll("button, a, summary"),
    ].find(
      (el) =>
        el.tagName === ativo.tagName &&
        el.dataset.a === ativo.dataset.a &&
        el.dataset.item === ativo.dataset.item &&
        el.closest("[data-lei-artigo]")?.dataset.leiArtigo ===
          ativo.closest("[data-lei-artigo]")?.dataset.leiArtigo &&
        el.getAttribute("href") === ativo.getAttribute("href") &&
        el.closest("[data-unidade]")?.dataset.unidade ===
          ativo.closest("[data-unidade]")?.dataset.unidade,
    );
    (correspondente ?? nova.querySelector("h2[tabindex]") ?? main).focus({
      preventScroll: true,
    });
  }
  atualizarVencimento(agora);
}

function atualizarBusca() {
  main.querySelector("#resultados").innerHTML = lei(db, {
    ...acervo,
    catalogo,
    now: new Date(),
  });
}

function entrarEmHoje() {
  if (entrouEmHoje) {
    primeiroAcesso = false;
    return;
  }
  entrouEmHoje = true;
  try {
    primeiroAcesso = !globalThis.localStorage.getItem("lume.visitou");
    globalThis.localStorage.setItem("lume.visitou", "1");
  } catch {
    primeiroAcesso = true;
  }
}

function mostrarPagina(destino, focar = true) {
  if (destino === "Hoje") entrarEmHoje();
  if (destino !== "Progresso")
    copia = { ...copia, pendente: null, mensagem: null };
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
  const url = endereco(destino, filtros.selecao);
  if (
    destino !== view ||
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
        : { acervo: filtros },
      "",
      url,
    );
  acervo = filtros;
  mostrarPagina(destino, focar);
}

async function restaurarPagina(focar = true) {
  const rota = lerEndereco(globalThis.location, catalogo.unidades);
  const salvo = globalThis.history.state?.acervo;
  const selecaoSalva = catalogo.unidades.find(
    (u) => u.id === salvo?.selecao,
  )?.id;
  acervo = {
    consulta: salvo?.consulta ?? "",
    selecao: rota.id ?? selecaoSalva,
    artigo: catalogo.dispositivos.has(salvo?.artigo) ? salvo.artigo : undefined,
  };
  const historica = globalThis.history.state;
  // Endereço do Acervo: troca pelo da Lei sem criar outra entrada.
  if (rota.antiga)
    globalThis.history.replaceState(
      { ...historica, acervo },
      "",
      endereco("Lei", acervo.selecao),
    );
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
        endereco(rota.view, acervo.selecao),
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
  );
  if (view === "sessão" && historica?.artigo)
    sincronizarContexto(historica.artigo, true);
}

function statusRascunho(texto) {
  const status = main.querySelector("[data-status-rascunho]");
  if (status) status.textContent = texto;
}

function botao(acao, texto) {
  const elemento = document.createElement("button");
  elemento.dataset.a = acao;
  elemento.textContent = texto;
  return elemento;
}

function mostrarFalha(erro, acao) {
  falha = erro ?? new Error("Transação interrompida.");
  acaoParaRepetir = acao;
  const conflito = erro instanceof ConflitoDeGravacao;
  const mensagem = document.createElement("p");
  mensagem.textContent = conflito
    ? "Outra aba alterou o progresso. Carregue a versão salva para continuar. O rascunho digitado nesta aba ficará disponível para copiar."
    : acao?.nome === "carregar-versao"
      ? "Não foi possível carregar a versão salva. Seu texto continua nesta aba. Tente novamente."
      : db
        ? "Não foi possível salvar. A última posição confirmada permanece salva. Tente novamente para concluir a gravação."
        : "Não foi possível abrir o armazenamento do navegador. O estudo precisa de acesso aos dados locais. Tente novamente.";
  aviso.replaceChildren(
    mensagem,
    conflito
      ? botao("carregar-versao", "Carregar versão salva")
      : botao("tentar", "Tentar novamente"),
  );
  aviso.hidden = false;
  if (pendente) statusRascunho("Rascunho pendente de gravação.");
}

function limparFalha() {
  falha = null;
  acaoParaRepetir = undefined;
  aviso.hidden = true;
  aviso.replaceChildren();
}

function preservarCopia(texto) {
  const copia = document.createElement("aside");
  copia.dataset.copiaPendente = "";
  const label = document.createElement("label");
  label.textContent = "Rascunho desta aba";
  const campo = document.createElement("textarea");
  campo.readOnly = true;
  campo.value = texto;
  label.append(campo);
  const fechar = document.createElement("button");
  fechar.textContent = "Fechar cópia";
  fechar.addEventListener("click", () => copia.remove());
  copia.append(label, fechar);
  aviso.before(copia);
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
  statusRascunho("Rascunho salvo.");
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
    if (local) preservarCopia(local);
  }
  db = estado;
  revisao = atual;
  pendente = undefined;
  retornoPendente = false;
  // Depois de recarregar, a comparação mostrada antes da importação ficou velha.
  copia = { ...copia, pendente: null, persistencia: await persistencia() };
  limparFalha();
  await restaurarPagina(preservarTexto);
}

function visitou() {
  try {
    return Boolean(globalThis.localStorage.getItem("lume.visitou"));
  } catch {
    return false;
  }
}

function baixar(nome, texto) {
  const url = globalThis.URL.createObjectURL(
    new globalThis.Blob([texto], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = nome;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  globalThis.setTimeout(() => globalThis.URL.revokeObjectURL(url), 1000);
}

function mostrarCopia(focar) {
  render();
  const alvo = main.querySelector(focar);
  if (!alvo) return;
  alvo.tabIndex = -1;
  alvo.focus();
}

async function acaoDeCopia(nome) {
  if (nome === "exportar-copia") {
    const agora = new Date();
    const nomeArquivo = nomeDaCopia(agora);
    baixar(nomeArquivo, exportarCopia(db, { agora, visitou: visitou() }));
    registrarCopia(agora);
    copia = {
      ...copia,
      pendente: null,
      mensagem: { texto: "Cópia exportada: " + nomeArquivo + "." },
    };
    return mostrarCopia("[data-status-copia]");
  }
  if (nome === "pedir-persistencia") {
    copia.persistencia = await pedirPersistencia();
    copia.mensagem =
      copia.persistencia === "concedida"
        ? { texto: "O navegador passou a manter os dados deste site." }
        : {
            texto:
              "O navegador não atendeu ao pedido. Continue exportando cópias.",
            erro: true,
          };
    return mostrarCopia("[data-status-copia]");
  }
  if (nome === "cancelar-importacao") {
    copia = { ...copia, pendente: null, mensagem: null };
    return mostrarCopia("[name=importar-copia]");
  }
  // confirmar-importacao
  const lida = copia.pendente;
  if (!lida) return;
  await confirmar(globalThis.structuredClone(lida.estado));
  if (lida.visitou)
    try {
      globalThis.localStorage.setItem("lume.visitou", "1");
    } catch {
      // A marca só evita repetir a apresentação do primeiro acesso.
    }
  copia = {
    ...copia,
    pendente: null,
    mensagem: {
      texto: "Progresso restaurado da cópia de " + data(lida.exportadaEm) + ".",
    },
  };
  mostrarCopia("[data-status-copia]");
}

// Depois de avaliar no painel, a margem, a situação e o histórico mudam;
// a pergunta revelada no teste rápido continua aberta.
function atualizarSituacaoNaLei(id) {
  const modelo = document.createElement("template");
  modelo.innerHTML = conteudo(new Date());
  const seletores = [
    `[data-lei-estado="${globalThis.CSS.escape(id)}"]`,
    '#lei-painel section[aria-labelledby="painel-historico"]',
  ];
  for (const seletor of seletores) {
    const novos = modelo.content.querySelectorAll(seletor);
    main.querySelectorAll(seletor).forEach((anterior, i) => {
      if (novos[i]) anterior.replaceWith(novos[i].cloneNode(true));
    });
  }
}

async function registrarLeituraDoArtigo(acao) {
  const d = catalogo.dispositivos.get(acao.itemId);
  if (!d || d.versaoTexto !== acao.versaoTexto) return;
  const agora = new Date();
  const seletor = `[data-avaliacao-artigo="${globalThis.CSS.escape(d.id)}"]`;
  if (view === "Lei") {
    // Na Lei, só o artigo aberto no painel é avaliado.
    if (!main.querySelector("#lei-painel " + seletor)) return;
  } else {
    const s = db.sessao;
    if (view !== "sessão" || s?.etapa !== "leitura") return;
    const unidade = unidadeDaSessao(s, catalogo.unidades);
    const secao = unidade?.secoes.find((item) => item.id === s.secaoId);
    if (!secao?.referencias.some((ref) => ref.id === d.id)) return;
  }

  const proximo = globalThis.structuredClone(db);
  const escolha = acao.nome === "artigo-entendi" ? "entendi" : "revisar";
  if (!(await avaliarArtigo(proximo, d, escolha, agora))) return;
  await confirmar(proximo);
  if (retornoPendente) return;
  if (view === "Lei") atualizarSituacaoNaLei(d.id);
  // Troque apenas os controles deste artigo. A posição de leitura, o índice
  // e a seleção nativa do texto pertencem ao documento que já está na tela.
  const grupo = main.querySelector(seletor);
  if (!grupo) return;
  const recuperarFoco = grupo.contains(document.activeElement) || !aviso.hidden;
  grupo.outerHTML = avaliacaoArtigo(db, d, agora);
  if (recuperarFoco)
    main
      .querySelector(`${seletor} [data-a="${acao.nome}"]`)
      ?.focus({ preventScroll: true });
}

async function executar(acao) {
  const { nome, unidadeId } = acao;
  if (nome === "artigo-entendi" || nome === "artigo-revisar")
    return registrarLeituraDoArtigo(acao);
  if (nome === "grifar" || nome === "remover-grifo") {
    const proximo = globalThis.structuredClone(db);
    if (view === "sessão" && alterarGrifos(proximo, acao, catalogo)) {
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
  if (
    [
      "exportar-copia",
      "pedir-persistencia",
      "confirmar-importacao",
      "cancelar-importacao",
    ].includes(nome)
  ) {
    await acaoDeCopia(nome);
  } else if (areas.includes(nome)) {
    navegar(nome);
  } else if (nome === "voltar") {
    navegar(db.sessao?.revisao ? "Revisar" : "sessão");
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
      acao.itemId,
      dispositivos,
    );
    if (destino === false) return render();
    await confirmar(proximo);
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
  if (view === "Lei" || interagindo || falha || !db) return;
  navegar("Lei", {
    consulta: campoBusca.value.trim(),
    selecao: undefined,
    artigo: undefined,
  });
  campoBusca.focus();
});
// Na Lei, a busca filtra enquanto se digita. Nas outras áreas, Enter abre
// a Lei com a consulta.
campoBusca.addEventListener("input", () => {
  if (view !== "Lei" || !db) return;
  acervo = {
    consulta: campoBusca.value,
    selecao: undefined,
    artigo: undefined,
  };
  globalThis.history.replaceState({ acervo }, "", endereco("Lei"));
  atualizarBusca();
});
main.addEventListener("change", async (e) => {
  if (e.target.name !== "importar-copia") return;
  const arquivo = e.target.files?.[0];
  e.target.value = "";
  if (!arquivo || interagindo || falha || !db) return;
  interagindo = true;
  try {
    const lida = lerCopia(await arquivo.text());
    copia = {
      ...copia,
      mensagem: null,
      pendente: {
        ...lida,
        resumo: resumirProgresso(lida.estado),
        atual: resumirProgresso(db),
      },
    };
    mostrarCopia("#copia-confirmar-titulo");
  } catch (erro) {
    copia = {
      ...copia,
      pendente: null,
      mensagem: {
        texto:
          erro instanceof CopiaInvalida
            ? erro.message + " Nada foi alterado."
            : "Não foi possível ler o arquivo. Nada foi alterado.",
        erro: true,
      },
    };
    mostrarCopia("[data-status-copia]");
  } finally {
    interagindo = false;
  }
});
main.addEventListener("input", (e) => {
  if (e.target.name !== "rascunho" || interagindo) return;
  pendente = {
    sessaoId: db.sessao.id,
    itemId: e.target.dataset.item,
    valor: e.target.value,
  };
  globalThis.clearTimeout(timer);
  if (falha) {
    statusRascunho("Rascunho pendente de gravação.");
    return;
  }
  statusRascunho("Salvando rascunho…");
  timer = globalThis.setTimeout(
    () => confirmarRascunho()?.catch((erro) => mostrarFalha(erro)),
    300,
  );
});

document.addEventListener("click", async (e) => {
  const alvo = e.target.closest("button");
  const nome = alvo?.dataset.a;
  if (!nome || interagindo) return;
  if (e.detail > 1 && !nome.startsWith("artigo-")) return;
  if (falha && nome !== "tentar" && nome !== "carregar-versao") return;
  if (nome === "limpar-busca") {
    acervo = { consulta: "", selecao: undefined, artigo: undefined };
    globalThis.history.replaceState({ acervo }, "", endereco("Lei"));
    campoBusca.value = "";
    atualizarBusca();
    campoBusca.focus();
    return;
  }
  if (nome.startsWith("selecionar/")) {
    const consulta = view === "Lei" ? acervo.consulta : "";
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
    const naLei = view === "Lei";
    const consulta = naLei ? acervo.consulta : "";
    const estrutura = alvo.closest(".lei-estrutura");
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
    // Na estrutura, o foco vai ao capítulo; no texto e na busca, ao painel.
    const destino = main.querySelector(
      estrutura ? "#titulo-capitulo" : "#painel-titulo",
    );
    destino.tabIndex = -1;
    destino.focus({ preventScroll: true });
    destino.scrollIntoView({ block: "nearest" });
    return;
  }

  const acao =
    nome === "tentar"
      ? acaoParaRepetir
      : nome === "grifar" || nome === "remover-grifo"
        ? controleGrifos.acao(alvo, db.sessao)
        : {
            nome,
            unidadeId: alvo.closest("[data-unidade]")?.dataset.unidade,
            itemId: alvo.dataset.item,
            versaoTexto: alvo.dataset.versao,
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
    limparFalha();
  } catch (erro) {
    mostrarFalha(erro, acao);
  } finally {
    interagindo = false;
    if (campo) campo.readOnly = false;
    if (retornoPendente && !falha) await aplicarRetorno();
  }
});

async function aplicarRetorno() {
  if (interagindo || falha || !db) return;
  interagindo = true;
  const campo = main.querySelector('[name="rascunho"]');
  if (campo) campo.readOnly = true;
  try {
    await confirmarRascunho();
    retornoPendente = false;
    await restaurarPagina();
  } catch (erro) {
    retornoPendente = true;
    mostrarFalha(erro);
  } finally {
    if (campo) campo.readOnly = false;
    interagindo = false;
    if (retornoPendente && !falha) await aplicarRetorno();
  }
}

// popstate também cobre navegação entre fragmentos na mesma página.
globalThis.addEventListener("popstate", () => {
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
  // "/" leva à busca, fora de campos de escrita e sem modificadores.
  if (
    e.key === "/" &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey &&
    !e.target.closest?.("input, textarea, select, [contenteditable]") &&
    !document.querySelector("dialog[open]") &&
    campoBusca.checkVisibility()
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
    !falha
  )
    usarAtalhoDeNota(e, main);
});

globalThis.addEventListener("beforeunload", (e) => {
  if (pendente || document.querySelector("[data-copia-pendente]"))
    e.preventDefault();
});

interagindo = true;
try {
  await abrir();
} catch (erro) {
  main.replaceChildren();
  main.setAttribute("aria-busy", "false");
  if (db) retornoPendente = true;
  mostrarFalha(erro);
} finally {
  interagindo = false;
  if (retornoPendente && !falha) await aplicarRetorno();
}
document.addEventListener("visibilitychange", atualizarAgenda);
globalThis.addEventListener("focus", atualizarAgenda);
