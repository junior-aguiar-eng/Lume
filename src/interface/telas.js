import { notas } from "../dominio/revisao.js";
import { fila, posicaoSalva, perguntaAtual } from "../dominio/sessao.js";

const caracteres = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
const html = (valor) => String(valor).replace(/[&<>"']/g, (c) => caracteres[c]);
const btn = (acao, rotulo, principal = true) =>
  `<button data-a="${html(acao)}" class="${principal ? "main" : ""}">${html(rotulo)}</button>`;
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
  const acao = db.sessao?.revisao
    ? btn("voltar", "Retomar revisão")
    : btn("ler", sessao ? "Retomar " + sessao.etapa : "Iniciar leitura");
  return `<small>${html(unidade.ramo)} / ${html(unidade.instituto)}</small>
    <h2>${html(unidade.titulo)}</h2><p>${html(unidade.objetivo)}</p><p>Diplomas: ${html(diplomasDaUnidade(unidade, dispositivos))}</p>${acao}`;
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

function leitura(indice, unidade, dispositivos) {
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
  return (
    `<h1>${html(secao.titulo)}</h1><p>${html(secao.orientacao)}</p>
    ${referencias.join("")}<p>${html(secao.conexao)}</p>` +
    (indice + 1 < unidade.secoes.length
      ? btn("proxima-secao", "Próxima seção")
      : btn("perguntas", "Iniciar recuperação ativa"))
  );
}

function solucao(item, dispositivos) {
  return `<section><p>${html(item.resposta)}</p><ul>${item.essenciais.map((criterio) => "<li>" + html(criterio) + "</li>").join("")}</ul>
    <p>${item.fontes.map((id) => fonte(dispositivos.get(id))).join("")}</p></section>`;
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
    return enunciado + editor(s, caso.id) + btn("abrir", "Conferir solução");
  const destino =
    posicao + 1 === unidade.casos.length ? "concluir" : "próximo caso";
  return (
    enunciado +
    editor(s, caso.id) +
    caso.quesitos.map((item) => solucao(item, dispositivos)).join("") +
    "<p>Como resolveu o caso?</p>" +
    btn("acerto", "Acertei · " + destino) +
    btn("erro", "Preciso rever · " + destino, false)
  );
}

export function tela(
  db,
  view,
  { catalogo, demonstracao, selecao, consulta, unidade, perguntas },
) {
  const s = db.sessao;
  const aviso = demonstracao ? "<p><small>Demonstração</small></p>" : "";
  const retomar = s
    ? btn("voltar", "Retomar " + (s.revisao ? "revisão" : s.etapa))
    : "";
  const datas = perguntas
    .filter((p) => Object.hasOwn(db.cards, p.id))
    .map((p) => db.cards[p.id].dueAt)
    .sort((a, b) => a - b);
  const agenda = datas.length
    ? "Próxima data calculada pelo FSRS · " + data(datas[0])
    : "Avalie uma resposta para iniciar as revisões.";
  if (view === "Progresso") {
    const inativas = Object.keys(db.cards).length - datas.length;
    return (
      aviso +
      "<h1>Progresso</h1><p>Perguntas já avaliadas no acervo disponível · " +
      datas.length +
      " de " +
      perguntas.length +
      "</p>" +
      (inativas
        ? "<p>Perguntas com histórico preservado fora do acervo disponível · " +
          inativas +
          "</p>"
        : "") +
      (perguntas.length ? "<p>" + agenda + "</p>" : "") +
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
    const vencidas = fila(db, perguntas);
    const chamada =
      !s?.revisao && vencidas.length
        ? "<section>Responda de memória e confira a lei.<br>" +
          btn("revisar", "Revisar agora (" + vencidas.length + ")") +
          "</section>"
        : "<p>" + agenda + "</p>";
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
      "<h1>Rodada concluída</h1><p>" +
      agenda +
      "</p>" +
      (s.resultado ? "<p>" + html(s.resultado) + "</p>" : "") +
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
        ? btn("pular-indisponivel", "Continuar com o item disponível")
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
      leitura(indiceSecao, unidade, catalogo.dispositivos)
    );
  if (s.etapa === "aplicação")
    return aviso + pratica(s, indiceCaso, unidade, catalogo.dispositivos);

  const enunciado =
    aviso +
    (s.revisao ? "<small>Revisão</small>" : "") +
    "<h1>Pergunta " +
    (s.i + 1) +
    " de " +
    s.ids.length +
    "</h1><article>" +
    html(pergunta.texto) +
    "</article>";
  return s.aberta
    ? enunciado +
        editor(s, pergunta.id) +
        solucao(pergunta, catalogo.dispositivos) +
        "<p>Compare sua resposta. A escolha agenda a revisão e avança.</p>" +
        [...notas].map(([n, t]) => btn(n, t, false)).join("")
    : enunciado +
        "<p>Responda mentalmente antes de conferir.</p>" +
        editor(s, pergunta.id) +
        btn("abrir", "Revelar resposta");
}
