import unidade from "../dados/unidade.js";
import { notas } from "../dominio/revisao.js";
import { fila } from "../dominio/sessao.js";
const { titulo, normas, perguntas, caso } = unidade;
const btn = (a, t, primary = true) =>
  `<button data-a="${a}" class="${primary ? "main" : ""}">${t}</button>`;
const fonte = (id) =>
  `<a href="${normas[id].url}" target="_blank" rel="noopener">${normas[id].ref}</a>`;
const data = (d) =>
  d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
export function tela(db, view) {
  const s = db.sessao,
    q = fila(db, perguntas),
    datas = Object.values(db.cards)
      .map((c) => c.dueAt)
      .sort((a, b) => a - b);
  const agenda = datas.length
    ? "Próxima data calculada pelo FSRS · " + data(datas[0])
    : "Avalie uma resposta para iniciar as revisões.";
  const retomar = s ? btn("voltar", "Retomar " + s.etapa, !q.length) : "";
  if (view === "Hoje")
    return (
      "<h1>Hoje</h1>" +
      (q.length
        ? "<section>Responda de memória e confira a lei.<br>" +
          btn("revisar", "Revisar agora (" + q.length + ")") +
          "</section>"
        : "<p>" + agenda + "</p>") +
      retomar +
      "<h2>" +
      titulo +
      "</h2>" +
      btn("Acervo", "Conhecer a unidade", !s && !q.length)
    );
  if (view === "Acervo")
    return (
      "<small>Direito Civil / Sucessões</small><h1>" +
      titulo +
      "</h1><p>Compare o CC e o CPC. Depois, responda às perguntas e resolva um caso.</p>" +
      (retomar || btn("ler", "Iniciar leitura"))
    );
  if (view === "Progresso")
    return (
      "<h1>Progresso</h1><p>Perguntas já avaliadas nesta unidade · " +
      datas.length +
      " de " +
      perguntas.length +
      "</p><p>" +
      agenda +
      "</p>" +
      perguntas
        .map(
          (p) =>
            "<p>" +
            p.texto +
            "<br><small>" +
            (db.cards[p.id]
              ? data(db.cards[p.id].dueAt)
              : "Ainda sem avaliação") +
            "</small></p>",
        )
        .join("")
    );
  const topo =
    "<small>Sucessões / " +
    titulo +
    " · " +
    (s.revisao ? "Revisão" : s.etapa) +
    "</small>";
  if (s.etapa === "leitura")
    return (
      topo +
      "<h1>O que o credor pode pedir?</h1><p>Compare os poderes do credor. Os trechos são sínteses. Abra os links para ler a lei.</p>" +
      Object.keys(normas)
        .map(
          (id) =>
            "<section>" +
            fonte(id) +
            "<article>" +
            normas[id].texto +
            "</article></section>",
        )
        .join("") +
      btn("perguntas", "Iniciar recuperação ativa")
    );
  if (s.etapa === "conclusão")
    return (
      topo +
      "<h1>Rodada concluída</h1><p>" +
      agenda +
      "</p>" +
      (s.resultado || "") +
      btn("fim", "Voltar para Hoje")
    );
  const pratica = s.etapa === "aplicação",
    item = pratica ? caso : perguntas.find((p) => p.id === s.ids[s.i]);
  const pergunta =
    topo +
    "<h1>" +
    (pratica
      ? "Aplicação prática"
      : "Pergunta " + (s.i + 1) + " de " + s.ids.length) +
    "</h1><article>" +
    item.texto +
    "</article>";
  if (!s.aberta)
    return (
      pergunta +
      "<p>Responda mentalmente antes de conferir.</p>" +
      btn("abrir", pratica ? "Conferir solução" : "Revelar resposta")
    );
  const resposta =
    "<section>" +
    item.resposta +
    "<p>" +
    item.fontes.map(fonte).join("") +
    "</p></section>";
  return (
    pergunta +
    resposta +
    (pratica
      ? "<p>Como resolveu o caso?</p>" +
        btn("acerto", "Acertei · concluir") +
        btn("erro", "Preciso rever · concluir", false)
      : "<p>Compare sua resposta. A escolha agenda a revisão e avança.</p>" +
        [...notas].map(([n, t]) => btn(n, t, false)).join(""))
  );
}
