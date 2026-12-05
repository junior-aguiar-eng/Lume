import { html, btn, intervalo } from "./elementos.js";
import { notas, previsoes } from "../dominio/revisao.js";

// Degustação de 1 minuto no primeiro acesso (F16): uma pergunta real, a
// resposta e o que o FSRS agendaria para cada nota. Tudo vive só na tela:
// nada é gravado, e o histórico começa quando o estudante inicia uma unidade.
// `estado` é { etapa: "pergunta" | "resposta" | "fim", nota? }.
export function degustacaoHtml(pergunta, dispositivos, estado, now) {
  if (!pergunta) return "";
  const refs = (pergunta.fontes ?? [])
    .map((id) => dispositivos.get(id)?.ref)
    .filter(Boolean);
  const cabeca = `<h2 id="titulo-degustacao">Experimente em 1 minuto</h2>
    <p class="lei-nota">É uma amostra: nada do que você marcar aqui é salvo.</p>
    <p class="degustacao-pergunta">${html(pergunta.texto)}</p>`;
  let corpo;
  if (estado.etapa === "pergunta") {
    corpo = `<p>Tente responder de memória e depois confira.</p>${btn("degustar/revelar", "Revelar resposta na amostra", false)}`;
  } else {
    const resposta = `<p class="degustacao-resposta">${html(pergunta.resposta)}</p>${refs.length ? '<p class="lei-nota">Fundamento: ' + html(refs.join("; ")) + ".</p>" : ""}`;
    if (estado.etapa === "resposta") {
      const vencimentos = previsoes(null, now);
      const notasHtml = [...notas]
        .map(
          ([nota, rotulo]) =>
            `<div><button type="button" data-a="degustar/nota" data-item="${nota}">${html(rotulo)}</button><small class="intervalo">Volta em ${intervalo(now, vencimentos.get(nota))}.</small></div>`,
        )
        .join("");
      corpo = `${resposta}<h3>Como foi?</h3><div class="avaliacoes">${notasHtml}</div>`;
    } else {
      const quando = intervalo(now, previsoes(null, now).get(estado.nota));
      corpo = `${resposta}<p role="status"><strong>Esta pergunta voltaria em ${html(quando)}</strong>, calculado pelo FSRS a partir da sua nota. Nada foi salvo.</p>
        <div class="acoes-unidade">${btn("Lei", "Escolher minha primeira unidade")}${btn("degustar/reiniciar", "Ver de novo", false)}</div>`;
    }
  }
  return `<section class="degustacao" aria-labelledby="titulo-degustacao" data-degustacao>${cabeca}${corpo}</section>`;
}
