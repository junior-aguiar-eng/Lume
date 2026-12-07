import { proximoVencimento } from "../dominio/revisao.js";
import {
  artigosAgendados,
  estadoDoArtigo,
} from "../dominio/revisao-artigos.js";
import { filaDeRevisao } from "../dominio/sessao.js";
import {
  casosAgendados,
  casosIntegrados,
  estadoDoCaso,
} from "../dominio/revisao-casos.js";
import {
  contrastesAgendados,
  contrastesDoAcervo,
  estadoDoContrasteSalvo,
} from "../dominio/revisao-contrastes.js";

export function criarAgenda({
  main,
  revisarAgora,
  contagem,
  catalogo,
  perguntas,
  estado,
  conteudo,
}) {
  let ultimoRender, proximaAtualizacao, fusoExibido, timerAgenda;

  function atualizarCabecalho(now) {
    const { db, view } = estado();
    const total = filaDeRevisao(
      db,
      perguntas,
      catalogo.dispositivos.values(),
      now,
      casosIntegrados(catalogo),
      contrastesDoAcervo(catalogo),
    ).length;
    contagem.hidden = !total;
    contagem.innerHTML = total
      ? `${total}<span class="oculto"> ${total === 1 ? "vencido" : "vencidos"}</span>`
      : "";
    // A rodada reúne perguntas, artigos, casos e contrastes vencidos e começa direto.
    revisarAgora.dataset.a = !db.sessao?.revisao ? "revisar" : "Revisar";
    revisarAgora.hidden =
      !total || view === "Revisar" || Boolean(db.sessao?.revisao);
  }

  function exibeAgenda() {
    const { db, view } = estado();
    return (
      view === "Hoje" ||
      view === "Lei" ||
      view === "Revisar" ||
      view === "Progresso" ||
      (view === "sessão" && db.sessao?.etapa === "conclusão")
    );
  }

  function atualizarVencimento(now) {
    const { db } = estado();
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
    const caso = casosAgendados(db, catalogo).find(
      ({ caso: c }) => estadoDoCaso(db, c).card.dueAt > now,
    );
    const dataCaso = caso && estadoDoCaso(db, caso.caso).card.dueAt;
    if (dataCaso && !(dataCaso >= proximaAtualizacao))
      proximaAtualizacao = dataCaso;
    const contraste = contrastesAgendados(db, catalogo).find(
      ({ contraste: c }) => estadoDoContrasteSalvo(db, c).card.dueAt > now,
    );
    const dataContraste =
      contraste && estadoDoContrasteSalvo(db, contraste.contraste).card.dueAt;
    if (dataContraste && !(dataContraste >= proximaAtualizacao))
      proximaAtualizacao = dataContraste;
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

  // Na Lei, atualiza margens, situação e controles de avaliação no painel
  // preservando <details class="teste-resposta" open> no teste rápido.
  function atualizarSituacaoNaLei(id, agora = new Date()) {
    const modelo = document.createElement("template");
    modelo.innerHTML = conteudo(agora);
    const seletores = id
      ? [
          `[data-lei-estado="${globalThis.CSS.escape(id)}"]`,
          "[data-mapa-estado]",
          '#lei-painel section[aria-labelledby="painel-historico"]',
        ]
      : [
          "[data-lei-estado]",
          "[data-mapa-estado]",
          "#lei-painel [data-avaliacao-artigo]",
          '#lei-painel section[aria-labelledby="painel-historico"]',
        ];
    const ativo = document.activeElement;
    for (const seletor of seletores) {
      const novos = modelo.content.querySelectorAll(seletor);
      main.querySelectorAll(seletor).forEach((anterior, i) => {
        if (!novos[i] || anterior.isEqualNode(novos[i])) return;
        const tinhaFoco = anterior.contains(ativo);
        const acaoAtiva = tinhaFoco ? ativo?.dataset?.a : undefined;
        const substituido = novos[i].cloneNode(true);
        anterior.replaceWith(substituido);
        if (tinhaFoco) {
          const destino =
            (acaoAtiva &&
              substituido.querySelector(
                `[data-a="${globalThis.CSS.escape(acaoAtiva)}"]`,
              )) ||
            substituido.querySelector("button, a, summary");
          destino?.focus({ preventScroll: true });
        }
      });
    }
  }

  function atualizarRegioesDaAgenda(agora) {
    const { view } = estado();
    if (view === "Lei") {
      atualizarSituacaoNaLei(undefined, agora);
      atualizarVencimento(agora);
      return;
    }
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

  function atualizarAgenda() {
    const { db } = estado();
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

  return {
    atualizarVencimento,
    atualizarAgenda,
    atualizarRegioesDaAgenda,
    atualizarSituacaoNaLei,
  };
}
