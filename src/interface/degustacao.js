import { html, btn, intervalo } from "./elementos.js";
import { notas, previsoes } from "../dominio/revisao.js";

// Degustação de 1 minuto no primeiro acesso (F16, E06): uma pergunta real com
// previsão FSRS e, quando disponível no acervo, uma ponte interdiploma real /
// mini-contraste demonstrando o estudo sistêmico entre diplomas. Tudo vive só
// na tela: nada é gravado no banco.
// `estado` é { etapa: "pergunta" | "resposta" | "fim", nota?, modo?: "pergunta" | "ponte", ponteAberta?: boolean }.

function blocoPonte(amostra, aberta) {
  const siglas = amostra.artigos
    .map(
      (a) =>
        `<span class="diploma diploma-${html(a.d.sigla.toLowerCase().replace(/[^a-z0-9-]+/g, "-"))}">${html(a.d.sigla)}</span>`,
    )
    .join(" ");
  const tensao = amostra.tensao
    ? ` <small class="lei-tensao">${html(amostra.tensao)}</small>`
    : "";
  const cabeca = `<p class="degustacao-ponte-topo">${siglas}${tensao}</p>
    <p class="degustacao-pergunta">${html(amostra.chamada)}</p>`;
  if (!aberta) {
    return `${cabeca}<p>${html(amostra.orientacao)}</p>
      <div class="acoes-unidade">${btn("degustar/ponte-revelar", "Revelar conexão na amostra", false)}</div>`;
  }
  const lados = amostra.artigos
    .map(
      (a) => `<article class="degustacao-lado">
        <h3>${html(a.d.ref)}</h3>
        ${a.papel ? `<p class="lei-nota">${html(a.papel)}</p>` : ""}
        <blockquote class="degustacao-lei">${html(a.d.texto)}</blockquote>
      </article>`,
    )
    .join("");
  const contraste = amostra.contraste
    ? `<div class="degustacao-contraste"><strong>Mini-contraste · ${html(amostra.contraste.titulo)}</strong>
        <ul>${amostra.contraste.hipoteses.map((h) => `<li><strong>${html(h.rotulo)}:</strong> ${html(h.comparacao ?? h.resultado)}</li>`).join("")}</ul></div>`
    : "";
  return `${cabeca}<div class="degustacao-lados">${lados}</div>${contraste}
    <p role="status"><strong>Conexão revelada na amostra.</strong> Nada foi salvo — no estudo real, cada artigo e contraste entra na sua agenda FSRS.</p>
    <div class="acoes-unidade">${btn("Lei", "Escolher minha primeira unidade")}${btn("degustar/modo/pergunta", "Voltar à pergunta FSRS", false)}</div>`;
}

export function degustacaoHtml(
  pergunta,
  dispositivos,
  estado,
  now,
  amostraInterdiploma,
) {
  if (!pergunta) return "";
  const modo =
    amostraInterdiploma && estado?.modo === "ponte" ? "ponte" : "pergunta";
  const abas = amostraInterdiploma
    ? `<div class="degustacao-abas" role="group" aria-label="Modos da amostra">
        <button type="button" data-a="degustar/modo/pergunta" aria-pressed="${modo === "pergunta"}">Memória ativa (FSRS)</button>
        <button type="button" data-a="degustar/modo/ponte" aria-pressed="${modo === "ponte"}">Ponte entre diplomas</button>
      </div>`
    : "";
  const cabeca = `<h2 id="titulo-degustacao">Experimente em 1 minuto</h2>
    <p class="lei-nota">É uma amostra: nada do que você marcar aqui é salvo.</p>${abas}`;

  if (modo === "ponte") {
    return `<section class="degustacao" aria-labelledby="titulo-degustacao" data-degustacao>${cabeca}${blocoPonte(amostraInterdiploma, Boolean(estado?.ponteAberta))}</section>`;
  }

  const refs = (pergunta.fontes ?? [])
    .map((id) => dispositivos.get(id)?.ref)
    .filter(Boolean);
  const enunciado = `<p class="degustacao-pergunta">${html(pergunta.texto)}</p>`;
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
      const convitePonte = amostraInterdiploma
        ? btn("degustar/modo/ponte", "Ver ponte entre diplomas", false)
        : "";
      corpo = `${resposta}<p role="status"><strong>Esta pergunta voltaria em ${html(quando)}</strong>, calculado pelo FSRS a partir da sua nota. Nada foi salvo.</p>
        <div class="acoes-unidade">${btn("Lei", "Escolher minha primeira unidade")}${convitePonte}${btn("degustar/reiniciar", "Ver de novo", false)}</div>`;
    }
  }
  return `<section class="degustacao" aria-labelledby="titulo-degustacao" data-degustacao>${cabeca}${enunciado}${corpo}</section>`;
}
