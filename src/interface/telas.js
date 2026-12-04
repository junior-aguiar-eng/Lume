import { notas, proximoVencimento } from "../dominio/revisao.js";
import {
  fila,
  posicaoSalva,
  perguntaAtual,
  secaoAnteriorPendente,
} from "../dominio/sessao.js";

const caracteres = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
const html = (valor) => String(valor).replace(/[&<>"']/g, (c) => caracteres[c]);
function btn(acao, rotulo, principal = true, item, descricao) {
  const alvo = item === undefined ? "" : ` data-item="${html(item)}"`;
  const ajuda = descricao ? ` aria-describedby="${html(descricao)}"` : "";
  return `<button data-a="${html(acao)}"${alvo}${ajuda} class="${principal ? "main" : ""}">${html(rotulo)}</button>`;
}
const data = (d) =>
  d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
const fonte = (dispositivo) =>
  `<a href="${html(dispositivo.url)}" target="_blank" rel="noopener">${html(dispositivo.ref)}</a>`;

function diplomasDaUnidade(unidade, dispositivos) {
  return [
    ...new Set(
      unidade.secoes.flatMap((secao) =>
        secao.referencias.map((ref) => dispositivos.get(ref.id).sigla),
      ),
    ),
  ].join(", ");
}

function previa(db, unidade, dispositivos) {
  const sessao = [db.sessao, db.pausa, ...(db.sessoesGuardadas ?? [])].find(
    (s) => s?.unidadeId === unidade.id && !s.revisao,
  );
  const estudada = unidade.perguntas.every((p) =>
    Object.hasOwn(db.cards, p.id),
  );
  const iniciar = estudada ? "Reler unidade" : "Iniciar leitura";
  const acao = db.sessao?.revisao
    ? btn("voltar", "Retomar revisão")
    : btn("ler", sessao ? "Retomar " + sessao.etapa : iniciar);
  return `<small>${html(unidade.ramo)} / ${html(unidade.instituto)}</small>
    <h2>${html(unidade.titulo)}</h2><p>${html(unidade.objetivo)}</p><p>Diplomas: ${html(diplomasDaUnidade(unidade, dispositivos))}</p>
    ${estudada && !sessao && !db.sessao?.revisao ? "<p>Na releitura, você pode consultar as perguntas e manter as datas de revisão.</p>" : ""}${acao}`;
}

export function resultadosAcervo(db, catalogo, consulta, selecao) {
  const resultados = catalogo.buscar(consulta);
  if (!resultados.length)
    return consulta
      ? "<p>Nenhum tema encontrado.</p>" +
          btn("limpar-busca", "Limpar busca", false)
      : "";
  const selecionada = resultados.find((u) => u.id === selecao) ?? resultados[0];
  const lista =
    resultados.length > 1
      ? '<ul aria-label="Temas encontrados">' +
        resultados
          .map(
            (u) =>
              `<li>${btn("selecionar/" + u.id, u.titulo, false)} <small>${html(diplomasDaUnidade(u, catalogo.dispositivos))}</small></li>`,
          )
          .join("") +
        "</ul>"
      : "";
  return (
    lista +
    `<section data-unidade="${html(selecionada.id)}">${previa(db, selecionada, catalogo.dispositivos)}</section>`
  );
}

function leitura(s, indice, unidade, dispositivos) {
  const secao = unidade.secoes[indice];
  const tipos = {
    literal: "Texto legal",
    recorte: "Recorte do texto legal",
    sintese: "Síntese editorial",
  };
  const conferida = unidade.conferencia
    ? " · Unidade conferida em " +
      html(unidade.conferencia.data.split("-").reverse().join("/"))
    : "";
  const referencias = secao.referencias.map(({ id, papel }) => {
    const d = dispositivos.get(id);
    return `<section>${fonte(d)}<p><small>${tipos[d.tipo]}${conferida}</small></p>
      <article>${html(d.texto)}</article>
      ${d.contexto ? "<details><summary>Ver contexto integral</summary><p>" + html(d.contexto) + "</p></details>" : ""}
      <p>${html(papel)}</p></section>`;
  });
  const conteudo = `<h1>${html(secao.titulo)}</h1><p>Seção ${indice + 1} de ${unidade.secoes.length}</p><p>${html(secao.orientacao)}</p>
    ${referencias.join("")}<p>${html(secao.conexao)}</p>`;
  const pendente = secaoAnteriorPendente(s, unidade);
  if (pendente) {
    return (
      conteudo +
      `<p>Para iniciar a recuperação, volte até a seção “${html(pendente.titulo)}” e conclua a leitura.</p>` +
      btn("secao-anterior", "Seção anterior", true, secao.id)
    );
  }
  return (
    conteudo +
    (indice > 0
      ? btn("secao-anterior", "Seção anterior", false, secao.id)
      : "") +
    (indice + 1 < unidade.secoes.length
      ? btn("proxima-secao", "Próxima seção", true, secao.id)
      : btn("perguntas", "Iniciar recuperação ativa", true, secao.id))
  );
}

function solucao(item, dispositivos, titulo = "Resposta essencial") {
  return `<section><h2>${html(titulo)}</h2><p>${html(item.resposta)}</p><h3>Elementos para conferir</h3><ul>${item.essenciais.map((criterio) => "<li>" + html(criterio) + "</li>").join("")}</ul>
    <details><summary>Ver fundamento</summary><p>${item.fontes.map((id) => fonte(dispositivos.get(id))).join("")}</p></details></section>`;
}

function editor(s, id) {
  const texto = s.rascunhos?.[id] ?? "";
  return `<details${texto ? " open" : ""}><summary>Escrever resposta</summary>
    <label>Seu rascunho<textarea name="rascunho" data-item="${html(id)}" rows="4">
${html(texto)}</textarea></label>
    <small role="status" data-status-rascunho></small></details>`;
}

function pratica(s, posicao, unidade, dispositivos) {
  const caso = unidade.casos[posicao];
  const enunciado = `<h1>Aplicação prática</h1><p>Caso ${posicao + 1} de ${unidade.casos.length}</p>
    <article>${html(caso.fatos)}</article><ol>${caso.quesitos.map((item) => "<li>" + html(item.texto) + "</li>").join("")}</ol>`;
  if (!s.aberta)
    return (
      enunciado +
      editor(s, caso.id) +
      btn("abrir", "Conferir solução", true, caso.id)
    );
  const destino =
    posicao + 1 === unidade.casos.length ? "concluir" : "próximo caso";
  return (
    enunciado +
    editor(s, caso.id) +
    caso.quesitos
      .map((item, i) =>
        solucao(item, dispositivos, "Resposta ao quesito " + (i + 1)),
      )
      .join("") +
    "<p>Como resolveu o caso? A escolha registra o resultado deste caso.</p>" +
    btn("acerto", "Acertei · " + destino, true, caso.id) +
    btn("erro", "Preciso rever · " + destino, false, caso.id)
  );
}

function agendaDeRevisoes(vencidas, proxima) {
  if (!vencidas.length && !proxima)
    return "<p>Ainda não há revisões agendadas.</p>";
  const agora =
    vencidas.length === 1
      ? "1 pergunta para revisar agora."
      : vencidas.length + " perguntas para revisar agora.";
  const futuras = proxima
    ? `<p>Próxima revisão: <time datetime="${proxima.toISOString()}">${data(proxima)}</time>.</p>`
    : "";
  return (
    (vencidas.length ? "<p>" + agora + "</p>" : "<p>Revisões em dia.</p>") +
    futuras
  );
}

function resumoDaSessao(db, s, perguntas) {
  const tentativas = db.historico.filter((h) => h.sessaoId === s.id);
  const casos = db.casos.filter((c) => c.sessaoId === s.id);
  const resultados = [];
  for (const [nota, rotulo] of notas) {
    const total = tentativas.filter((h) => h.registro.rating === nota).length;
    if (total) resultados.push("<li>" + html(rotulo) + " · " + total + "</li>");
  }
  const questoes = resultados.length
    ? `<p>Perguntas avaliadas nesta sessão · ${tentativas.length}</p><ul>${resultados.join("")}</ul>`
    : "<p>Nenhuma avaliação de pergunta vinculada a esta sessão.</p>";
  const dificeis = tentativas.filter((h) => h.registro.rating <= 2);
  const dificuldades = dificeis.length
    ? "<h2>Perguntas para retomar</h2><ul>" +
      dificeis
        .map(
          (h) =>
            "<li>" +
            html(
              perguntas.find((p) => p.id === h.id)?.texto ??
                "Pergunta indisponível no acervo atual.",
            ) +
            "</li>",
        )
        .join("") +
      "</ul>"
    : "";
  const casosCertos = casos.filter((c) => c.acerto).length;
  const aplicacao = casos.length
    ? `<p>Casos resolvidos corretamente · ${casosCertos} de ${casos.length}</p>`
    : s.resultado
      ? "<p>" + html(s.resultado) + "</p>"
      : "";
  return questoes + aplicacao + dificuldades;
}

const criterios = {
  1: "Esqueci ou omiti algo que muda a solução.",
  2: "Lembrei todos os elementos essenciais com grande esforço.",
  3: "Lembrei a resposta essencial com esforço normal.",
  4: "Respondi de imediato e com segurança.",
};
function avaliacoes(id) {
  return (
    '<div class="avaliacoes">' +
    [...notas]
      .map(
        ([n, rotulo]) =>
          `<div>${btn(n, rotulo, false, id, "criterio-" + n)}<small id="criterio-${n}">${criterios[n]}</small></div>`,
      )
      .join("") +
    "</div>"
  );
}

export function tela(
  db,
  view,
  {
    catalogo,
    demonstracao,
    selecao,
    consulta,
    unidade,
    perguntas,
    now = new Date(),
  },
) {
  const s = db.sessao;
  const aviso = demonstracao ? "<p><small>Demonstração</small></p>" : "";
  const vencidas = fila(db, perguntas, now);
  const retomar = s
    ? btn(
        "voltar",
        "Retomar " + (s.revisao ? "revisão" : s.etapa),
        s.revisao || !vencidas.length,
      )
    : "";
  const agenda = agendaDeRevisoes(
    vencidas,
    proximoVencimento(db.cards, perguntas, now),
  );
  if (view === "Progresso") {
    const avaliadas = perguntas.filter((p) =>
      Object.hasOwn(db.cards, p.id),
    ).length;
    const inativas = Object.keys(db.cards).length - avaliadas;
    return (
      aviso +
      "<h1>Progresso</h1><p>Perguntas já avaliadas no acervo disponível · " +
      avaliadas +
      " de " +
      perguntas.length +
      "</p>" +
      (inativas
        ? "<p>Perguntas com histórico preservado fora do acervo disponível · " +
          inativas +
          "</p>"
        : "") +
      (perguntas.length ? agenda : "") +
      perguntas
        .map(
          (p) =>
            "<p>" +
            html(p.texto) +
            "<br><small>" +
            (Object.hasOwn(db.cards, p.id)
              ? data(db.cards[p.id].dueAt)
              : "Ainda sem avaliação") +
            "</small></p>",
        )
        .join("")
    );
  }
  if (view === "Hoje" || view === "Acervo") {
    const titulo = aviso + "<h1>" + view + "</h1>";
    if (!catalogo.unidades.length)
      return (
        titulo +
        "<p>Ainda não há unidades conferidas para estudo.</p>" +
        (s
          ? "<p>A sessão salva será preservada enquanto a unidade estiver indisponível.</p>"
          : "")
      );
    if (view === "Acervo")
      return (
        titulo +
        `<form role="search"><label>Buscar por tema ou artigo <input type="search" name="busca" value="${html(consulta)}"></label></form>
        <div id="resultados">${resultadosAcervo(db, catalogo, consulta, selecao)}</div>`
      );
    const chamada =
      !s?.revisao && vencidas.length
        ? "<section>" +
          agenda +
          btn("revisar", "Revisar agora (" + vencidas.length + ")") +
          "</section>"
        : agenda;
    return (
      titulo +
      chamada +
      retomar +
      (catalogo.unidades.length === 1
        ? "<h2>" +
          html(catalogo.unidades[0].titulo) +
          "</h2>" +
          btn("Acervo", "Conhecer a unidade", !s && !vencidas.length)
        : btn("Acervo", "Escolher uma unidade", !s && !vencidas.length))
    );
  }
  if (s.etapa === "conclusão")
    return (
      aviso +
      (s.revisao ? "<h1>Revisão concluída</h1>" : "<h1>Rodada concluída</h1>") +
      resumoDaSessao(db, s, perguntas) +
      agenda +
      (vencidas.length
        ? "<p>Volte para Hoje para iniciar a próxima rodada.</p>"
        : "") +
      btn("fim", "Voltar para Hoje")
    );

  const indiceSecao = unidade ? posicaoSalva(unidade.secoes, s.secaoId) : -1;
  const indiceCaso = unidade ? posicaoSalva(unidade.casos, s.casoId) : -1;
  const pergunta = unidade?.perguntas.find((p) => p.id === perguntaAtual(s));
  if (
    !unidade ||
    (s.etapa === "recuperação" && !pergunta) ||
    (s.etapa === "leitura" && indiceSecao < 0) ||
    (s.etapa === "aplicação" && indiceCaso < 0)
  )
    return (
      "<h1>Conteúdo indisponível</h1><p>O item salvo está fora do acervo disponível. Seu histórico foi preservado.</p>" +
      (s.revisao || unidade
        ? btn(
            "pular-indisponivel",
            "Continuar com o item disponível",
            true,
            (s.etapa === "leitura"
              ? s.secaoId
              : s.etapa === "aplicação"
                ? s.casoId
                : perguntaAtual(s)) ?? s.id,
          )
        : btn("Acervo", "Voltar ao acervo"))
    );
  if (s.etapa === "leitura")
    return (
      aviso +
      "<small>" +
      html(unidade.instituto) +
      " / " +
      html(unidade.titulo) +
      "</small>" +
      leitura(s, indiceSecao, unidade, catalogo.dispositivos)
    );
  if (s.etapa === "aplicação") {
    const confirmacao =
      indiceCaso > 0 &&
      db.casos.some(
        (c) =>
          c.sessaoId === s.id && c.casoId === unidade.casos[indiceCaso - 1].id,
      )
        ? "<p><small>Resultado do caso anterior registrado.</small></p>"
        : indiceCaso === 0 &&
            db.historico.some(
              (h) => h.sessaoId === s.id && h.id === s.ids?.at(-1),
            )
          ? "<p><small>Avaliação anterior registrada.</small></p>"
          : "";
    return (
      aviso +
      confirmacao +
      pratica(s, indiceCaso, unidade, catalogo.dispositivos)
    );
  }

  const consultando = !s.revisao && Object.hasOwn(db.cards, pergunta.id);
  const confirmada =
    s.i > 0 &&
    db.historico.some((h) => h.sessaoId === s.id && h.id === s.ids[s.i - 1]);
  const enunciado =
    aviso +
    (s.revisao ? "<small>Revisão</small>" : "") +
    `<h1>Pergunta ${s.i + 1} de ${s.ids.length}</h1>` +
    (confirmada ? "<p><small>Avaliação anterior registrada.</small></p>" : "") +
    (consultando ? "<p>Consulta · a agenda será preservada.</p>" : "") +
    "<article>" +
    html(pergunta.texto) +
    "</article>";
  if (!s.aberta)
    return (
      enunciado +
      "<p>Responda de memória antes de conferir.</p>" +
      editor(s, pergunta.id) +
      btn("abrir", "Revelar resposta", true, pergunta.id)
    );
  const proxima =
    s.i + 1 < s.ids.length
      ? "a próxima pergunta"
      : s.revisao
        ? "o resumo da revisão"
        : "a aplicação prática";
  const revelada =
    enunciado +
    editor(s, pergunta.id) +
    solucao(pergunta, catalogo.dispositivos);
  return consultando
    ? revelada +
        `<p>Continue para ${proxima}.</p>` +
        btn("continuar-consulta", "Continuar consulta", true, pergunta.id)
    : revelada +
        `<p>Escolha a avaliação para agendar a revisão e seguir para ${proxima}.</p>` +
        avaliacoes(pergunta.id);
}
