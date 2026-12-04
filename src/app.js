import { carregar, salvar, ConflitoDeGravacao } from "./dados/progresso.js";
import { catalogo, demonstracao } from "./dados/unidade.js";
import { proximoVencimento } from "./dominio/revisao.js";
import { agir, unidadeDaSessao } from "./dominio/sessao.js";
import { tela, resultadosAcervo } from "./interface/telas.js";

const main = document.querySelector("main");
const aviso = document.createElement("aside");
aviso.setAttribute("role", "alert");
aviso.hidden = true;
main.before(aviso);
const { perguntas } = catalogo;

let db,
  revisao,
  view = "Hoje",
  consulta = "",
  selecao;
let pendente,
  timer,
  timerAgenda,
  gravacao,
  interagindo = false,
  falha,
  acaoParaRepetir;

function render() {
  const now = new Date();
  main.innerHTML = tela(db, view, {
    catalogo,
    demonstracao,
    selecao,
    consulta,
    perguntas,
    now,
    unidade: unidadeDaSessao(db.sessao, catalogo.unidades),
  });
  globalThis.clearTimeout(timerAgenda);
  if (exibeAgenda()) {
    const proxima = proximoVencimento(db.cards, perguntas, now);
    if (proxima)
      timerAgenda = globalThis.setTimeout(
        atualizarAgenda,
        Math.min(2 ** 31 - 1, Math.max(0, proxima - Date.now())),
      );
  }
}

function exibeAgenda() {
  return (
    view === "Hoje" ||
    view === "Progresso" ||
    (view === "sessão" && db.sessao?.etapa === "conclusão")
  );
}

function atualizarAgenda() {
  if (db && !document.hidden && exibeAgenda()) render();
}

function atualizarBusca() {
  main.querySelector("#resultados").innerHTML = resultadosAcervo(
    db,
    catalogo,
    consulta,
    selecao,
  );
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
  const { estado, revisao: atual } = await carregar();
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
  selecao = db.sessao?.unidadeId;
  if (view === "sessão" && !db.sessao) view = "Hoje";
  limparFalha();
  render();
}

async function executar(acao) {
  const { nome, unidadeId } = acao;
  if (["Hoje", "Acervo", "Progresso"].includes(nome)) {
    view = nome;
  } else if (nome === "voltar") {
    view = "sessão";
  } else {
    const proximo = globalThis.structuredClone(db);
    const unidade =
      nome === "ler"
        ? catalogo.unidades.find((u) => u.id === unidadeId)
        : unidadeDaSessao(proximo.sessao, catalogo.unidades);
    const destino = await agir(
      proximo,
      nome,
      unidade,
      perguntas,
      new Date(),
      acao.itemId,
    );
    if (destino === false) return render();
    await confirmar(proximo);
    if (nome === "ler") selecao = unidadeId;
    view = destino ?? "sessão";
  }
  render();
}

main.addEventListener("submit", (e) => e.preventDefault());
main.addEventListener("input", (e) => {
  if (e.target.name === "busca") {
    consulta = e.target.value;
    atualizarBusca();
    return;
  }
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
  if (!nome || interagindo || e.detail > 1) return;
  if (falha && nome !== "tentar" && nome !== "carregar-versao") return;
  if (nome === "limpar-busca") {
    consulta = "";
    const campo = main.querySelector('[name="busca"]');
    campo.value = "";
    atualizarBusca();
    campo.focus();
    return;
  }
  if (nome.startsWith("selecionar/")) {
    selecao = nome.slice("selecionar/".length);
    atualizarBusca();
    return;
  }

  const acao =
    nome === "tentar"
      ? acaoParaRepetir
      : {
          nome,
          unidadeId: alvo.closest("[data-unidade]")?.dataset.unidade,
          itemId: alvo.dataset.item,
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
  }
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
  mostrarFalha(erro);
} finally {
  interagindo = false;
}
document.addEventListener("visibilitychange", atualizarAgenda);
globalThis.addEventListener("focus", atualizarAgenda);
