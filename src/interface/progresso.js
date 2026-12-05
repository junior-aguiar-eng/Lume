import { indicadores } from "../dominio/indicadores.js";
import { notas } from "../dominio/revisao.js";
import { html, btn, data, fonte } from "./elementos.js";

const diaLocal = new Intl.DateTimeFormat("pt-BR", {
  day: "numeric",
  month: "short",
  year: "numeric",
});
const porcentagem = new Intl.NumberFormat("pt-BR", {
  style: "percent",
  maximumFractionDigits: 0,
});

function secao(id, titulo, conteudo, agenda = false) {
  return `<section id="${id}" class="progresso-bloco" aria-labelledby="${id}-titulo"${agenda ? " data-agenda" : ""}><h2 id="${id}-titulo">${titulo}</h2>${conteudo}</section>`;
}

function medida(acertos, total) {
  return `<p class="medida"><strong>${acertos} de ${total}</strong><span>${porcentagem.format(acertos / total)}</span></p>`;
}

function fontesDoItem(ids, dispositivos) {
  const lista = (Array.isArray(ids) ? ids : [])
    .filter((id) => typeof id === "string")
    .map((id) => {
      const d = dispositivos.get(id);
      return d ? fonte(d) : `<span>${html(id)} (fonte fora do acervo)</span>`;
    });
  return lista.length
    ? `<p class="fundamentos-item">Fundamento · ${lista.join(" · ")}</p>`
    : "";
}

function abrirTema(unidade) {
  return unidade
    ? btn(
        "selecionar/" + unidade.id,
        "Consultar tema · " + unidade.titulo,
        false,
      )
    : "";
}

function dificuldadesRecentes(itens, catalogo) {
  if (!itens.length)
    return "<p>Nenhuma falha registrada nas perguntas disponíveis nos últimos 30 dias.</p>";
  return (
    '<p>Perguntas com falhas registradas nos últimos 30 dias.</p><ul class="lista-dificuldades">' +
    itens
      .map((item) => {
        const unidade = catalogo.unidades.find((u) => u.id === item.unidadeId);
        return `<li><h3>${html(item.texto)}</h3><p>${item.falhas} ${item.falhas === 1 ? "falha" : "falhas"}</p>
        ${fontesDoItem(item.fontes, catalogo.dispositivos)}${abrirTema(unidade)}</li>`;
      })
      .join("") +
    "</ul>"
  );
}

export function agendaDeRevisoes(quantidade, proxima) {
  if (!quantidade && !proxima) return "<p>Ainda não há revisões agendadas.</p>";
  const disponiveis =
    quantidade === 1
      ? "1 pergunta para revisar agora."
      : quantidade + " perguntas para revisar agora.";
  return (
    (quantidade ? "<p>" + disponiveis + "</p>" : "<p>Revisões em dia.</p>") +
    (proxima
      ? `<p>Próxima revisão: <time datetime="${proxima.toISOString()}">${data(proxima)}</time>.</p>`
      : "")
  );
}

function cargaDeRevisoes(carga) {
  const agenda = agendaDeRevisoes(carga.agora, carga.proximo);
  const atalho = carga.agora
    ? btn("Hoje", "Abrir revisões em Hoje", false)
    : "";
  if (!carga.dias.length) return agenda + atalho;
  return (
    agenda +
    atalho +
    '<h3>Por dia de vencimento</h3><p>Próximos vencimentos no seu horário local. A previsão muda a cada avaliação.</p><ul class="carga-diaria">' +
    carga.dias
      .map(
        ({ dia, vencimento, quantidade }) =>
          `<li><time datetime="${html(dia)}">${diaLocal.format(vencimento)}</time><span>${quantidade} ${quantidade === 1 ? "pergunta" : "perguntas"}</span></li>`,
      )
      .join("") +
    "</ul>"
  );
}

function agendamentos(db, perguntas, now) {
  const cartoes = perguntas.filter((p) => Object.hasOwn(db.cards, p.id));
  if (!cartoes.length) return "";
  return (
    '<details class="agenda-perguntas"><summary>Agendamento por pergunta</summary><ul>' +
    cartoes
      .map((p) => {
        const due = db.cards[p.id].dueAt;
        return `<li>${html(p.texto)}<small>${due <= now ? "Disponível agora" : `<time datetime="${due.toISOString()}">${data(due)}</time>`}</small></li>`;
      })
      .join("") +
    "</ul></details>"
  );
}

export function painelProgresso(db, catalogo, demonstracao, now) {
  const m = indicadores(db, catalogo, now);
  const { perguntas } = catalogo;
  const avaliadas = perguntas.filter((p) =>
    Object.hasOwn(db.cards, p.id),
  ).length;
  const inativas = Object.keys(db.cards).length - avaliadas;
  const cobertura = m.cobertura.total
    ? medida(m.cobertura.concluidas, m.cobertura.total) +
      "<p>Unidades disponíveis concluídas ao menos uma vez em versão compatível.</p>"
    : "<p>Nenhuma unidade disponível para calcular a cobertura.</p>";
  const alcance =
    `<p class="alcance-perguntas">Perguntas já avaliadas no acervo disponível · ${avaliadas} de ${perguntas.length}</p>` +
    (inativas
      ? `<p class="alcance-perguntas">Perguntas com histórico preservado fora do acervo disponível · ${inativas}</p>`
      : "");
  const observar = (p, vazio) =>
    p.total ? medida(p.acertos, p.total) : "<p>" + vazio + "</p>";
  const primeira =
    observar(m.primeira, "Ainda sem primeiras avaliações para calcular.") +
    "<p>Respostas completas entre as primeiras avaliações de cada pergunta.</p>";
  const revisao =
    observar(m.revisao, "Ainda sem revisões suficientes para calcular.") +
    `<p>Acertos autodeclarados na primeira revisão de cada pergunta por dia, nos últimos ${m.revisao.dias} dias. O dia da primeira exposição fica fora do cálculo.</p>`;
  const aplicacao =
    observar(m.aplicacao, "Ainda sem casos avaliados para calcular.") +
    "<p>Casos que você avaliou como corretos entre os casos respondidos.</p>";
  const cabecalho = `<header class="pagina-cabecalho"><h1>Progresso</h1>${demonstracao ? "<small>Demonstração</small>" : ""}</header>`;
  return (
    cabecalho +
    `<div class="progresso-grade"><div class="progresso-principal">
    ${secao("cobertura", "Cobertura do acervo", cobertura + alcance + (m.cobertura.total ? btn("Acervo", "Explorar o acervo", false) : ""))}
    <div class="progresso-memoria">${secao("primeira", "Primeira recordação", primeira)}${secao("revisao", "Recordação em revisão", revisao, true)}</div>
    ${secao("aplicacao", "Aplicação em casos", aplicacao)}
    ${secao("dificuldades", "Dificuldades recentes", dificuldadesRecentes(m.dificuldades, catalogo), true)}</div>
    <div class="progresso-lateral">${secao("carga", "Carga de revisões", cargaDeRevisoes(m.carga) + agendamentos(db, perguntas, now), true)}</div></div>`
  );
}

function unidadeDoEvento(evento, catalogo) {
  return catalogo.unidades.find((u) => u.id === evento.unidadeId);
}

function perguntasParaRetomar(eventos, catalogo) {
  if (!eventos.length) return "";
  const itens = eventos
    .map((evento) => {
      const unidade = unidadeDoEvento(evento, catalogo);
      const pergunta =
        unidade?.revisaoEditorial === evento.revisaoEditorial
          ? unidade?.perguntas.find(
              (p) => p.id === (evento.perguntaId ?? evento.id),
            )
          : undefined;
      const nota = notas.get(evento.registro.rating);
      return `<li><h3>${html(pergunta?.texto ?? "Pergunta indisponível na edição estudada.")}</h3>
      <p>${html(nota)}</p>${fontesDoItem(pergunta?.fontes, catalogo.dispositivos)}${abrirTema(unidade)}</li>`;
    })
    .join("");
  return secao(
    "perguntas-retomar",
    "Perguntas para retomar",
    '<ul class="lista-dificuldades">' + itens + "</ul>",
  );
}

function casosParaRever(eventos, catalogo) {
  if (!eventos.length) return "";
  const itens = eventos
    .map((evento) => {
      const unidade = unidadeDoEvento(evento, catalogo);
      const posicao =
        unidade && unidade.revisaoEditorial === evento.revisaoEditorial
          ? unidade.casos.findIndex((c) => c.id === evento.casoId)
          : -1;
      const caso = posicao >= 0 ? unidade.casos[posicao] : undefined;
      const quesitos = Array.isArray(evento.fundamentacaoEsperada)
        ? evento.fundamentacaoEsperada.filter(
            (q) => typeof q?.texto === "string",
          )
        : (caso?.quesitos ?? []);
      const fundamento = quesitos
        .map(
          (q) =>
            `<li><strong>${html(q.texto)}</strong>${q.resposta ? "<p>" + html(q.resposta) + "</p>" : ""}${fontesDoItem(q.fontes, catalogo.dispositivos)}</li>`,
        )
        .join("");
      return `<li><h3>${posicao >= 0 ? "Caso " + (posicao + 1) : "Caso registrado"}${unidade ? " · " + html(unidade.titulo) : ""}</h3>
      ${caso ? "<p>" + html(caso.fatos) + "</p>" : ""}
      ${fundamento ? "<details><summary>Conferir fundamentação</summary><ol>" + fundamento + "</ol></details>" : "<p>Sem fundamento identificado no registro.</p>"}
      ${abrirTema(unidade)}</li>`;
    })
    .join("");
  return secao(
    "casos-rever",
    "Casos a rever",
    '<ul class="lista-dificuldades">' + itens + "</ul>",
  );
}

export function resumoDaSessao(db, s, catalogo) {
  const tentativas = db.historico.filter((evento) => evento.sessaoId === s.id);
  const casos = db.casos.filter((evento) => evento.sessaoId === s.id);
  const resultados = [];
  for (const [nota, rotulo] of notas) {
    const total = tentativas.filter(
      (evento) => evento.registro.rating === nota,
    ).length;
    if (total)
      resultados.push(
        `<li><span>${html(rotulo)}</span><strong>${total}</strong></li>`,
      );
  }
  const completos = tentativas.filter((h) => h.registro.rating > 1).length;
  const perguntas = tentativas.length
    ? `<p>Perguntas avaliadas nesta sessão · ${tentativas.length}</p><p>Respostas completas · ${completos} de ${tentativas.length}</p><ul class="notas-sessao">${resultados.join("")}</ul>`
    : "<p>Nenhuma avaliação de pergunta vinculada a esta sessão.</p>";
  const aplicacao = casos.length
    ? `<p>Casos resolvidos corretamente · ${casos.filter((c) => c.acerto).length} de ${casos.length}</p>`
    : s.resultado
      ? "<p>" + html(s.resultado) + "</p>"
      : "";
  return (
    secao("resultado-sessao", "Resultado desta sessão", perguntas + aplicacao) +
    perguntasParaRetomar(
      tentativas.filter((h) => h.registro.rating <= 2),
      catalogo,
    ) +
    casosParaRever(
      casos.filter((c) => !c.acerto),
      catalogo,
    )
  );
}
