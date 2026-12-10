import {
  retencaoAlvo,
  retencaoMaxima,
  retencaoMinima,
  retencaoPadrao,
} from "../dominio/revisao.js";
import { btn, data, html } from "./elementos.js";

// Ajustes, parte dos dados (R09): cópia de segurança e retenção-alvo saem do
// Progresso e ficam no diálogo Ajustes, como complemento. O app redesenha esta
// parte a cada render; os eventos são os mesmos de antes.

function secao(id, titulo, conteudo) {
  return `<section id="${id}" class="ajustes-bloco" aria-labelledby="${id}-titulo"><h3 id="${id}-titulo">${titulo}</h3>${conteudo}</section>`;
}

const seteDias = 7 * 24 * 60 * 60 * 1000;

function contagem(r) {
  const n = (q, um, varios) => q + " " + (q === 1 ? um : varios);
  return [
    n(r.avaliacoes, "avaliação", "avaliações"),
    n(r.cartoes, "cartão", "cartões"),
    n(r.sessoes, "sessão salva", "sessões salvas"),
    n(r.grifos, "grifo", "grifos"),
  ].join(", ");
}

function confirmarImportacao(pendente) {
  return `<div class="copia-confirmacao" role="group" aria-labelledby="copia-confirmar-titulo">
    <h4 id="copia-confirmar-titulo">Substituir o progresso atual?</h4>
    <p>Cópia de <time datetime="${pendente.exportadaEm.toISOString()}">${data(pendente.exportadaEm)}</time>: ${contagem(pendente.resumo)}.</p>
    <p>Progresso atual neste navegador: ${contagem(pendente.atual)}.</p>
    <p>O progresso atual será trocado pelo da cópia. Exporte-o antes se quiser guardá-lo.</p>
    <div class="acoes-copia">${btn("confirmar-importacao", "Substituir pelo da cópia")}${btn("cancelar-importacao", "Cancelar", false)}</div>
  </div>`;
}

function blocoCopia(copia, now, temHistorico) {
  const ultima = copia.ultima
    ? `<p>Última cópia exportada neste navegador: <time datetime="${copia.ultima.toISOString()}">${data(copia.ultima)}</time>.</p>`
    : "<p>Nenhuma cópia exportada neste navegador.</p>";
  const atrasada =
    temHistorico && (!copia.ultima || now - copia.ultima > seteDias);
  const aviso = atrasada
    ? '<p class="copia-alerta">Exporte uma cópia. O histórico existe só neste navegador e pode ser apagado com os dados do site.</p>'
    : "";
  const persistencia =
    copia.persistencia === "concedida"
      ? "<p>O navegador mantém os dados deste site guardados.</p>"
      : copia.persistencia === "pendente"
        ? "<p>O navegador ainda pode apagar os dados deste site se faltar espaço ou após um período sem uso.</p>" +
          btn("pedir-persistencia", "Pedir para manter os dados", false)
        : "<p>Este navegador não informa se mantém os dados deste site.</p>";
  const mensagem = copia.mensagem
    ? `<p class="${copia.mensagem.erro ? "copia-alerta" : "copia-sucesso"}">${html(copia.mensagem.texto)}</p>`
    : "";
  return secao(
    "copia",
    "Cópia de segurança",
    `<p>Guarde o progresso em um arquivo e restaure-o em outro navegador ou aparelho.</p>
    ${ultima}${aviso}
    <div class="acoes-copia">${btn("exportar-copia", "Exportar cópia")}
    <label class="importar-copia">Importar cópia<input type="file" name="importar-copia" accept="application/json,.json"></label></div>
    <div role="status" data-status-copia>${mensagem}</div>
    ${copia.pendente ? confirmarImportacao(copia.pendente) : ""}
    ${persistencia}`,
  );
}

// Retenção-alvo do FSRS (F16): preferência deste aparelho, fora da cópia.
function blocoRetencao() {
  const alvo = Math.round(retencaoAlvo() * 100);
  const padrao = Math.round(retencaoPadrao * 100);
  return secao(
    "retencao-alvo",
    "Retenção-alvo",
    `<p>Quanto você quer lembrar quando a revisão chegar. Valores maiores trazem as revisões mais cedo e aumentam a carga diária.</p>
    <p class="retencao-controle"><label for="campo-retencao">Retenção-alvo</label>
    <input type="range" id="campo-retencao" name="retencao-alvo" min="${Math.round(retencaoMinima * 100)}" max="${Math.round(retencaoMaxima * 100)}" step="1" value="${alvo}" aria-valuetext="${alvo}%">
    <output for="campo-retencao"><strong>${alvo}%</strong></output></p>
    <p class="lei-nota">Vale para as próximas avaliações. Os cartões já agendados e o histórico não mudam, e cada avaliação guarda os parâmetros com que foi calculada.${alvo === padrao ? " Este é o valor padrão do FSRS." : ""}</p>
    ${alvo === padrao ? "" : btn("retencao-padrao", "Voltar para " + padrao + "%", false)}`,
  );
}

export function dadosDosAjustes(copia, now, temHistorico) {
  return blocoCopia(copia, now, temHistorico) + blocoRetencao();
}
