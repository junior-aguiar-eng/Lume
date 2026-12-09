import { diplomaPorSigla } from "./diplomas.js";
import { ordemDoArtigo } from "../dominio/artigos.js";

const situacoes = ["amostra", "pendente", "conferido", "retirado"];
const tipos = ["literal", "recorte", "sintese"];
// Hierarquia dos códigos, do nível mais amplo ao mais estreito.
const niveis = [
  "Parte",
  "Livro",
  "Título",
  "Subtítulo",
  "Capítulo",
  "Seção",
  "Subseção",
];

// Rótulo de cabeçalho, com ou sem acento, como a fonte o escreve sozinho em um bloco.
const reCabecalhoColado =
  /^(?:PARTE (?:GERAL|ESPECIAL)|(?:LIVRO|T[IÍ]TULO|SUBT[IÍ]TULO|CAP[IÍ]TULO|SE[CÇ][AÃ]O|SUBSE[CÇ][AÃ]O) (?:[IVXLCDM]+(?:-[A-Z])?|[UÚ]NIC[OA]))$/i;

function falhar(campo, motivo) {
  throw new Error(campo + ": " + motivo);
}

function objeto(valor, campo) {
  if (!valor || typeof valor !== "object" || Array.isArray(valor))
    falhar(campo, "objeto obrigatório");
}

function texto(valor, campo) {
  if (typeof valor !== "string" || !valor.trim() || valor.includes("<"))
    falhar(campo, "texto vazio ou marcação indevida");
}

function textos(item, campos, local) {
  for (const campo of campos) texto(item[campo], local + "." + campo);
}

function lista(valor, campo) {
  if (!Array.isArray(valor) || !valor.length)
    falhar(campo, "lista não vazia obrigatória");
  return valor;
}

function localDoArquivo({ caminho, dado }) {
  const local = caminho + " [" + (dado?.id ?? "sem ID") + "]";
  objeto(dado, local);
  return local;
}

function identificador(id, campo) {
  if (typeof id !== "string" || !/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/.test(id))
    falhar(campo, "identificador inválido");
  if (Object.hasOwn(Object.prototype, id))
    falhar(campo, "identificador reservado: " + id);
}

function registrar(item, local, ids) {
  objeto(item, local);
  const { id } = item;
  identificador(id, local + ".id");
  if (ids.has(id))
    falhar(
      local + ".id",
      "ID repetido: " + id + " (primeira ocorrência em " + ids.get(id) + ")",
    );
  ids.set(id, local);
}

function data(valor, campo) {
  if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor))
    falhar(campo, "esperado AAAA-MM-DD");
  const dia = new Date(valor);
  if (Number.isNaN(dia.getTime()) || dia.toISOString().slice(0, 10) !== valor)
    falhar(campo, "data inexistente");
}

function vigencia(item, local) {
  for (const campo of ["vigenteDesde", "vigenteAte"]) {
    if (item[campo] !== undefined) data(item[campo], local + "." + campo);
  }
  if (
    item.vigenteDesde &&
    item.vigenteAte &&
    item.vigenteDesde > item.vigenteAte
  )
    falhar(local + ".vigenteAte", "fim anterior ao início da vigência");
}

function validarLocalizacao(valor, local, { permitirVazia = false } = {}) {
  if (!Array.isArray(valor) || (!permitirVazia && !valor.length))
    falhar(
      local,
      permitirVazia
        ? "lista obrigatória, ainda que vazia"
        : "lista não vazia obrigatória",
    );
  let anterior = -1;
  for (const [i, nivel] of valor.entries()) {
    const campo = local + "[" + i + "]";
    objeto(nivel, campo);
    const ordem = niveis.indexOf(nivel.nivel);
    if (ordem <= anterior)
      falhar(campo + ".nivel", "esperado nível em ordem: " + niveis.join(", "));
    anterior = ordem;
    texto(nivel.titulo, campo + ".titulo");
    if (nivel.numero !== undefined) texto(nivel.numero, campo + ".numero");
  }
}

function validarUrnLex(valor, local) {
  texto(valor, local);
  if (!/^urn:lex:br:[^\s"'<>\\]+$/i.test(valor))
    falhar(local, "esperado identificador URN LexML válido (urn:lex:br:...)");
}

function validarNotas(valor, local) {
  if (!Array.isArray(valor))
    falhar(local, "lista obrigatória, ainda que vazia");
  for (const [i, nota] of valor.entries()) texto(nota, local + "[" + i + "]");
}

function validarDispositivo(item, local) {
  textos(
    item,
    ["diploma", "sigla", "artigo", "ref", "texto", "versaoNormativa", "url"],
    local,
  );
  if (item.urnLex !== undefined) validarUrnLex(item.urnLex, local + ".urnLex");
  if (!tipos.includes(item.tipo))
    falhar(local + ".tipo", "tipo de conteúdo inválido");
  if (item.tipo === "recorte" || item.contexto !== undefined)
    texto(item.contexto, local + ".contexto");
  // A validação estrutural da URL não substitui a conferência da fonte oficial.
  const url = globalThis.URL.parse(item.url);
  if (
    !url ||
    !/^https:\/\/[^/]/i.test(item.url) ||
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    /[\s"'<>\\]/.test(item.url)
  )
    falhar(local + ".url", "esperado endereço HTTPS absoluto sem credenciais");
  // Localização e notas de redação vêm da fonte oficial (N11). Leis especiais
  // sem capítulos (ex.: LINDB, ADCT, Lei 6.858/80) admitem localizacao: [].
  validarLocalizacao(item.localizacao, local + ".localizacao", {
    permitirVazia: true,
  });
  validarNotas(item.notasRedacao, local + ".notasRedacao");
  if (item.tipo !== "sintese" || item.consultadoEm !== undefined)
    data(item.consultadoEm, local + ".consultadoEm");
  vigencia(item, local);
}

// Tags opcionais de perfil de prova (D17). Sem tag, o conteúdo serve a todos;
// a lei seca nunca é filtrada por perfil (D07).
export function validarPerfis(item, local) {
  if (item.perfis === undefined) return;
  const campo = local + ".perfis";
  if (!Array.isArray(item.perfis) || !item.perfis.length)
    falhar(campo, "lista não vazia ou campo ausente");
  for (const [i, perfil] of item.perfis.entries())
    if (
      typeof perfil !== "string" ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(perfil)
    )
      falhar(campo + "[" + i + "]", "esperado identificador em minúsculas");
  if (new Set(item.perfis).size !== item.perfis.length)
    falhar(campo, "perfil repetido");
}

function validarMetadados(unidade, local) {
  validarPerfis(unidade, local);
  textos(unidade, ["ramo", "instituto", "titulo", "objetivo"], local);
  if (unidade.pilotoTematico !== undefined && unidade.pilotoTematico !== true)
    falhar(local + ".pilotoTematico", "esperado true para percurso piloto");
  if (unidade.versaoFormato !== 2)
    falhar(local + ".versaoFormato", "versão de formato incompatível");
  if (
    !Number.isSafeInteger(unidade.revisaoEditorial) ||
    unidade.revisaoEditorial < 1
  )
    falhar(local + ".revisaoEditorial", "esperado inteiro positivo");
  if (unidade.ordem !== undefined && !Number.isSafeInteger(unidade.ordem))
    falhar(local + ".ordem", "esperado inteiro");
  if (!situacoes.includes(unidade.situacao))
    falhar(local + ".situacao", "situação editorial inválida");
  if (unidade.situacao === "conferido" || unidade.conferencia !== null) {
    const campo = local + ".conferencia";
    objeto(unidade.conferencia, campo);
    texto(unidade.conferencia.responsavel, campo + ".responsavel");
    data(unidade.conferencia.data, campo + ".data");
    if (unidade.conferencia.observacao !== undefined)
      texto(unidade.conferencia.observacao, campo + ".observacao");
  }
  vigencia(unidade, local);
}

function validarFontes(fontes, local, permitidas) {
  for (const [i, id] of lista(fontes, local).entries()) {
    if (!permitidas.has(id))
      falhar(local + "[" + i + "]", "Referência ausente no contexto: " + id);
  }
}

function validarResposta(item, local, permitidas) {
  textos(item, ["texto", "resposta"], local);
  for (const [i, valor] of lista(
    item.essenciais,
    local + ".essenciais",
  ).entries())
    texto(valor, local + ".essenciais[" + i + "]");
  validarFontes(item.fontes, local + ".fontes", permitidas);
}

// Tipos de item (D11). A lacuna e o certo ou errado partem da letra da lei:
// o trecho decisivo precisa existir no texto do dispositivo citado.
const tiposDePergunta = ["aberta", "lacuna", "certo-errado"];
const marcaDaLacuna = /_{3,}/g;

function textoDaFonte(pergunta, campo, dispositivos) {
  const { trecho } = pergunta;
  objeto(trecho, campo + ".trecho");
  texto(trecho.texto, campo + ".trecho.texto");
  if (!pergunta.fontes.includes(trecho.fonte))
    falhar(campo + ".trecho.fonte", "fonte fora da pergunta: " + trecho.fonte);
  const d = dispositivos.get(trecho.fonte);
  if (d.tipo === "sintese")
    falhar(campo + ".trecho.fonte", "trecho literal tirado de síntese");
  const literal = d.texto.replace(/\r\n?/g, "\n");
  if (!literal.includes(trecho.texto))
    falhar(campo + ".trecho.texto", "trecho ausente na redação de " + d.id);
  return literal;
}

function validarTipo(pergunta, campo, dispositivos) {
  const tipo = pergunta.tipo ?? "aberta";
  if (!tiposDePergunta.includes(tipo))
    falhar(campo + ".tipo", "esperado " + tiposDePergunta.join(", "));
  if (pergunta.pegadinha !== undefined)
    texto(pergunta.pegadinha, campo + ".pegadinha");
  // Item redigido e ainda não conferido fica fora do estudo (catalogo.js).
  if (pergunta.situacao !== undefined && pergunta.situacao !== "pendente")
    falhar(campo + ".situacao", "esperado pendente ou campo ausente");
  if (tipo === "aberta") {
    if (pergunta.trecho !== undefined)
      textoDaFonte(pergunta, campo, dispositivos);
    for (const extra of ["gabarito", "troca"])
      if (pergunta[extra] !== undefined)
        falhar(campo + "." + extra, "campo exclusivo do certo ou errado");
    return;
  }
  const literal = textoDaFonte(pergunta, campo, dispositivos);
  const { trecho } = pergunta;
  if (tipo === "lacuna") {
    const marcas = pergunta.texto.match(marcaDaLacuna) ?? [];
    if (marcas.length !== 1)
      falhar(campo + ".texto", "a lacuna exige uma única marca ___");
    const completo = pergunta.texto.replace(marcaDaLacuna, trecho.texto);
    if (!literal.includes(completo))
      falhar(campo + ".texto", "o texto completo não reproduz a redação");
    for (const extra of ["gabarito", "troca"])
      if (pergunta[extra] !== undefined)
        falhar(campo + "." + extra, "campo exclusivo do certo ou errado");
    return;
  }
  if (!["certo", "errado"].includes(pergunta.gabarito))
    falhar(campo + ".gabarito", "esperado certo ou errado");
  if (pergunta.gabarito === "certo") {
    if (pergunta.troca !== undefined)
      falhar(campo + ".troca", "item certo não tem troca");
    if (!pergunta.texto.includes(trecho.texto))
      falhar(campo + ".texto", "a afirmação certa deve conter o trecho");
    return;
  }
  objeto(pergunta.troca, campo + ".troca");
  textos(pergunta.troca, ["de", "para"], campo + ".troca");
  if (pergunta.troca.de !== trecho.texto)
    falhar(campo + ".troca.de", "deve repetir o trecho literal");
  if (
    !pergunta.texto.includes(pergunta.troca.para) ||
    pergunta.texto.includes(pergunta.troca.de)
  )
    falhar(campo + ".texto", "a afirmação deve trazer a troca, não o trecho");
}

function validarUnidade(
  unidade,
  local,
  ids,
  dispositivos,
  definicoes,
  remissoes,
  casosDefinidos,
  casosReferidos,
) {
  validarMetadados(unidade, local);
  const fontesPorSecao = new Map();
  const fontesDaUnidade = new Set();
  for (const [i, secao] of lista(unidade.secoes, local + ".secoes").entries()) {
    const campo = local + ".secoes[" + i + "]";
    registrar(secao, campo, ids);
    textos(secao, ["titulo", "orientacao", "conexao"], campo);
    const fontes = new Set();
    for (const [j, ref] of lista(
      secao.referencias,
      campo + ".referencias",
    ).entries()) {
      const origem = campo + ".referencias[" + j + "]";
      objeto(ref, origem);
      texto(ref.papel, origem + ".papel");
      const dispositivo = dispositivos.get(ref.id);
      if (!dispositivo) falhar(origem + ".id", "Referência ausente: " + ref.id);
      if (unidade.situacao === "conferido" && dispositivo.tipo === "sintese")
        falhar(
          origem + ".id",
          "síntese usada como texto normativo de unidade conferida: " + ref.id,
        );
      if (fontes.has(ref.id))
        falhar(origem + ".id", "referência duplicada na seção: " + ref.id);
      fontes.add(ref.id);
      fontesDaUnidade.add(ref.id);
    }
    fontesPorSecao.set(secao.id, fontes);
  }
  const perguntasLocais = new Set();
  for (const [i, pergunta] of lista(
    unidade.perguntas,
    local + ".perguntas",
  ).entries()) {
    const campo = local + ".perguntas[" + i + "]";
    objeto(pergunta, campo);
    const fontes = fontesPorSecao.get(pergunta.secaoId);
    if (!fontes)
      falhar(campo + ".secaoId", "seção ausente: " + pergunta.secaoId);
    if (Object.hasOwn(pergunta, "perguntaId")) {
      if (
        Object.keys(pergunta).some((k) => k !== "perguntaId" && k !== "secaoId")
      )
        falhar(
          campo,
          "a referência compartilhada aceita apenas perguntaId e secaoId",
        );
      remissoes.push({ id: pergunta.perguntaId, campo, fontes });
    } else {
      registrar(pergunta, campo, ids);
      validarResposta(pergunta, campo, fontes);
      validarTipo(pergunta, campo, dispositivos);
      definicoes.set(pergunta.id, pergunta);
    }
    const id = pergunta.perguntaId ?? pergunta.id;
    if (perguntasLocais.has(id))
      falhar(campo, "pergunta repetida na mesma unidade: " + id);
    perguntasLocais.add(id);
  }
  const casosLocais = new Set();
  for (const [i, caso] of lista(unidade.casos, local + ".casos").entries()) {
    const campo = local + ".casos[" + i + "]";
    objeto(caso, campo);
    const id = caso.casoId ?? caso.id;
    if (casosLocais.has(id))
      falhar(campo, "caso repetido na mesma unidade: " + id);
    casosLocais.add(id);
    if (Object.hasOwn(caso, "casoId")) {
      identificador(caso.casoId, campo + ".casoId");
      if (Object.keys(caso).length !== 1)
        falhar(campo, "a referência compartilhada aceita apenas casoId");
      casosReferidos.push({ id, campo, fontes: fontesDaUnidade });
      continue;
    }
    registrar(caso, campo, ids);
    texto(caso.fatos, campo + ".fatos");
    for (const [j, quesito] of lista(
      caso.quesitos,
      campo + ".quesitos",
    ).entries()) {
      const origem = campo + ".quesitos[" + j + "]";
      objeto(quesito, origem);
      validarResposta(quesito, origem, fontesDaUnidade);
    }
    casosDefinidos.set(id, caso);
  }
}

// Mapa do instituto (F15): etapas na ordem em que o problema acontece, com as
// referências de cada diploma e uma função de ponte. Entra em acervo/mapas/ e
// segue o ciclo de conferência das unidades.
const funcoesDeMapa = [
  "foro",
  "prazo",
  "quem-age",
  "legitimidade",
  "momento",
  "procedimento",
  "via",
  "excecao",
  "consequencia",
];
const naturezasDeNota = ["interpretacao", "jurisprudencia", "regulamento"];
const relacoesDeMapa = [
  "fundamenta",
  "procedimento",
  "excecao",
  "superado-por",
  "complementa",
];
const camadasPadraoV1 = [
  { id: "cc", rotulo: "CC", sigla: "CC" },
  { id: "cpc", rotulo: "CPC", sigla: "CPC" },
];

function validarReferenciasDoLado(lado, campo, dispositivos, siglaEsperada) {
  const usadas = new Set();
  for (const [i, ref] of lista(lado, campo).entries()) {
    const origem = campo + "[" + i + "]";
    objeto(ref, origem);
    if (ref.relacao !== undefined && !relacoesDeMapa.includes(ref.relacao))
      falhar(origem + ".relacao", "esperado " + relacoesDeMapa.join(", "));
    if (ref.alvo !== undefined) texto(ref.alvo, origem + ".alvo");
    if (ref.tensao !== undefined) texto(ref.tensao, origem + ".tensao");
    if (ref.pendente === true) {
      // Dispositivo ainda não cadastrado: só o rótulo, sem texto nem ID.
      if (Object.hasOwn(ref, "id"))
        falhar(origem, "referência pendente não leva ID");
      texto(ref.ref, origem + ".ref");
      continue;
    }
    if (ref.pendente !== undefined)
      falhar(origem + ".pendente", "esperado true ou campo ausente");
    texto(ref.papel, origem + ".papel");
    const d = dispositivos.get(ref.id);
    if (!d) falhar(origem + ".id", "Referência ausente: " + ref.id);
    if (siglaEsperada && d.sigla !== siglaEsperada)
      falhar(origem + ".id", "diploma fora do lado " + siglaEsperada);
    if (d.tipo === "sintese")
      falhar(origem + ".id", "síntese usada como texto normativo: " + ref.id);
    if (usadas.has(ref.id))
      falhar(origem + ".id", "referência duplicada na etapa: " + ref.id);
    usadas.add(ref.id);
  }
  return usadas;
}

function validarCamadasDoMapa(mapa, local) {
  if (mapa.camadas === undefined) return camadasPadraoV1;
  const campo = local + ".camadas";
  const definidas = lista(mapa.camadas, campo);
  if (definidas.length < 2) falhar(campo, "o mapa exige ao menos duas camadas");
  const vistas = new Set();
  const resultado = [];
  for (const [i, camada] of definidas.entries()) {
    const origem = campo + "[" + i + "]";
    objeto(camada, origem);
    identificador(camada.id, origem + ".id");
    if (vistas.has(camada.id))
      falhar(origem + ".id", "camada repetida: " + camada.id);
    vistas.add(camada.id);
    texto(camada.rotulo, origem + ".rotulo");
    if (camada.sigla !== undefined) texto(camada.sigla, origem + ".sigla");
    resultado.push(camada);
  }
  return resultado;
}

function validarConceitosDoMapa(
  mapa,
  local,
  ids,
  porEtapa,
  dispositivos,
  unidadesPorId,
) {
  const referencias = new Set();
  if (mapa.conceitos === undefined) return referencias;
  const campo = local + ".conceitos";
  const conceitos = lista(mapa.conceitos, campo);
  const idsConceitos = new Set();
  for (const [i, conceito] of conceitos.entries()) {
    const origem = campo + "[" + i + "]";
    registrar(conceito, origem, ids);
    idsConceitos.add(conceito.id);
    textos(conceito, ["titulo", "resumo"], origem);
    if (conceito.etapaId !== undefined && !porEtapa.has(conceito.etapaId))
      falhar(origem + ".etapaId", "etapa ausente: " + conceito.etapaId);
    if (conceito.unidadeLigadaId !== undefined) {
      identificador(conceito.unidadeLigadaId, origem + ".unidadeLigadaId");
      if (!unidadesPorId.has(conceito.unidadeLigadaId))
        falhar(
          origem + ".unidadeLigadaId",
          "unidade ausente: " + conceito.unidadeLigadaId,
        );
    }
    const usadosNoConceito = new Set();
    for (const [j, id] of lista(
      conceito.dispositivos,
      origem + ".dispositivos",
    ).entries()) {
      const d = dispositivos.get(id);
      if (!d)
        falhar(
          origem + ".dispositivos[" + j + "]",
          "Referência ausente: " + id,
        );
      if (d.tipo === "sintese")
        falhar(
          origem + ".dispositivos[" + j + "]",
          "síntese usada como texto normativo: " + id,
        );
      if (usadosNoConceito.has(id))
        falhar(
          origem + ".dispositivos[" + j + "]",
          "dispositivo repetido no conceito: " + id,
        );
      usadosNoConceito.add(id);
      referencias.add(id);
    }
  }
  for (const [i, conceito] of conceitos.entries()) {
    if (conceito.conexoes === undefined) continue;
    const origem = campo + "[" + i + "].conexoes";
    if (!Array.isArray(conceito.conexoes)) falhar(origem, "lista obrigatória");
    for (const [j, conexao] of conceito.conexoes.entries()) {
      const c = origem + "[" + j + "]";
      objeto(conexao, c);
      if (!idsConceitos.has(conexao.para) || conexao.para === conceito.id)
        falhar(c + ".para", "conceito de destino inválido: " + conexao.para);
      texto(conexao.rotulo, c + ".rotulo");
      if (conexao.tipo !== undefined && !relacoesDeMapa.includes(conexao.tipo))
        falhar(c + ".tipo", "esperado " + relacoesDeMapa.join(", "));
    }
  }
  return referencias;
}

function validarContraste(contraste, campo, ids, porEtapa, dispositivos) {
  registrar(contraste, campo, ids);
  textos(contraste, ["titulo", "cenario", "pergunta"], campo);
  for (const [j, etapaId] of lista(
    contraste.etapas,
    campo + ".etapas",
  ).entries()) {
    if (!porEtapa.has(etapaId))
      falhar(campo + ".etapas[" + j + "]", "etapa ausente: " + etapaId);
  }
  const opcoes = lista(contraste.opcoes, campo + ".opcoes");
  if (opcoes.length < 2)
    falhar(campo + ".opcoes", "o contraste exige ao menos duas opções");
  const idsOpcoes = new Set();
  for (const [j, opcao] of opcoes.entries()) {
    const origem = campo + ".opcoes[" + j + "]";
    objeto(opcao, origem);
    identificador(opcao.id, origem + ".id");
    if (idsOpcoes.has(opcao.id))
      falhar(origem + ".id", "opção repetida no contraste: " + opcao.id);
    idsOpcoes.add(opcao.id);
    texto(opcao.rotulo, origem + ".rotulo");
  }
  const hipoteses = lista(contraste.hipoteses, campo + ".hipoteses");
  if (hipoteses.length < 2)
    falhar(campo + ".hipoteses", "o contraste exige ao menos duas hipóteses");
  const idsHipoteses = new Set();
  for (const [j, h] of hipoteses.entries()) {
    const origem = campo + ".hipoteses[" + j + "]";
    objeto(h, origem);
    identificador(h.id, origem + ".id");
    if (idsHipoteses.has(h.id))
      falhar(origem + ".id", "hipótese repetida no contraste: " + h.id);
    idsHipoteses.add(h.id);
    textos(h, ["rotulo", "fatoVariavel", "resultado", "explicacao"], origem);
    if (!idsOpcoes.has(h.gabarito))
      falhar(origem + ".gabarito", "opção de gabarito ausente: " + h.gabarito);
    if (h.ressalva !== undefined) texto(h.ressalva, origem + ".ressalva");
    if (h.comparacao !== undefined) texto(h.comparacao, origem + ".comparacao");
    for (const [k, fonteId] of lista(h.fontes, origem + ".fontes").entries()) {
      const d = dispositivos.get(fonteId);
      if (!d)
        falhar(origem + ".fontes[" + k + "]", "Referência ausente: " + fonteId);
      if (d.tipo === "sintese")
        falhar(
          origem + ".fontes[" + k + "]",
          "síntese usada como texto normativo: " + fonteId,
        );
    }
  }
}

function validarMapa(mapa, local, ids, dispositivos, unidadesPorId) {
  validarPerfis(mapa, local);
  textos(mapa, ["ramo", "instituto", "titulo", "objetivo"], local);
  if (![1, 2].includes(mapa.versaoFormato))
    falhar(local + ".versaoFormato", "versão de formato incompatível");
  if (!Number.isSafeInteger(mapa.revisaoEditorial) || mapa.revisaoEditorial < 1)
    falhar(local + ".revisaoEditorial", "esperado inteiro positivo");
  if (!situacoes.includes(mapa.situacao))
    falhar(local + ".situacao", "situação editorial inválida");
  if (mapa.situacao === "conferido" || mapa.conferencia !== null) {
    const campo = local + ".conferencia";
    objeto(mapa.conferencia, campo);
    texto(mapa.conferencia.responsavel, campo + ".responsavel");
    data(mapa.conferencia.data, campo + ".data");
  }
  vigencia(mapa, local);
  const multiCamada = mapa.camadas !== undefined;
  const camadas = validarCamadasDoMapa(mapa, local);
  const camadaPorId = new Map(camadas.map((c) => [c.id, c]));
  const referencias = new Set();
  const porEtapa = new Map();
  const camadasPorDispositivo = new Map();
  for (const [i, etapa] of lista(mapa.etapas, local + ".etapas").entries()) {
    const campo = local + ".etapas[" + i + "]";
    registrar(etapa, campo, ids);
    textos(etapa, ["titulo", "orientacao", "ponte"], campo);
    if (!funcoesDeMapa.includes(etapa.funcao))
      falhar(campo + ".funcao", "esperado " + funcoesDeMapa.join(", "));
    if (etapa.unidadeLigadaId !== undefined) {
      identificador(etapa.unidadeLigadaId, campo + ".unidadeLigadaId");
      if (!unidadesPorId.has(etapa.unidadeLigadaId))
        falhar(
          campo + ".unidadeLigadaId",
          "unidade ausente: " + etapa.unidadeLigadaId,
        );
    }
    const daEtapa = new Set();
    if (etapa.camadas !== undefined) {
      objeto(etapa.camadas, campo + ".camadas");
      const chaves = Object.keys(etapa.camadas);
      if (!chaves.length)
        falhar(campo + ".camadas", "ao menos uma camada obrigatória na etapa");
      for (const chave of chaves) {
        const camada = camadaPorId.get(chave);
        if (!camada)
          falhar(
            campo + ".camadas." + chave,
            "camada não declarada no mapa: " + chave,
          );
        for (const id of validarReferenciasDoLado(
          etapa.camadas[chave],
          campo + ".camadas." + chave,
          dispositivos,
          camada.sigla,
        )) {
          daEtapa.add(id);
          referencias.add(id);
          const conjunto = camadasPorDispositivo.get(id) ?? new Set();
          conjunto.add(chave);
          camadasPorDispositivo.set(id, conjunto);
        }
      }
    } else {
      for (const camada of camadas) {
        for (const id of validarReferenciasDoLado(
          etapa[camada.id],
          campo + "." + camada.id,
          dispositivos,
          camada.sigla,
        )) {
          daEtapa.add(id);
          referencias.add(id);
          const conjunto = camadasPorDispositivo.get(id) ?? new Set();
          conjunto.add(camada.id);
          camadasPorDispositivo.set(id, conjunto);
        }
      }
    }
    porEtapa.set(etapa.id, daEtapa);
    // Divergência entre os diplomas: nota separada da lei, com fonte.
    if (etapa.notas !== undefined) {
      for (const [j, nota] of lista(etapa.notas, campo + ".notas").entries()) {
        const origem = campo + ".notas[" + j + "]";
        objeto(nota, origem);
        if (!naturezasDeNota.includes(nota.natureza))
          falhar(
            origem + ".natureza",
            "esperado " + naturezasDeNota.join(", "),
          );
        textos(nota, ["texto", "fonte"], origem);
      }
    }
  }
  for (const id of validarConceitosDoMapa(
    mapa,
    local,
    ids,
    porEtapa,
    dispositivos,
    unidadesPorId,
  ))
    referencias.add(id);
  for (const [i, caso] of lista(mapa.casos, local + ".casos").entries()) {
    const campo = local + ".casos[" + i + "]";
    registrar(caso, campo, ids);
    texto(caso.fatos, campo + ".fatos");
    const etapas = lista(caso.etapas, campo + ".etapas");
    const permitidas = new Set();
    for (const [j, etapaId] of etapas.entries()) {
      if (!porEtapa.has(etapaId))
        falhar(campo + ".etapas[" + j + "]", "etapa ausente: " + etapaId);
      for (const id of porEtapa.get(etapaId)) permitidas.add(id);
    }
    const diplomas = new Set();
    const camadasUsadas = new Set();
    for (const [j, quesito] of lista(
      caso.quesitos,
      campo + ".quesitos",
    ).entries()) {
      const origem = campo + ".quesitos[" + j + "]";
      objeto(quesito, origem);
      validarResposta(quesito, origem, permitidas);
      for (const id of quesito.fontes) {
        diplomas.add(dispositivos.get(id).sigla);
        for (const c of camadasPorDispositivo.get(id) ?? [])
          camadasUsadas.add(c);
      }
    }
    // O caso integrado exige ao menos 2 diplomas ou 2 camadas distintas do mapa.
    if (!multiCamada && (!diplomas.has("CC") || !diplomas.has("CPC")))
      falhar(
        campo + ".quesitos",
        "o caso integrado exige fontes do CC e do CPC",
      );
    if (multiCamada && diplomas.size < 2 && camadasUsadas.size < 2)
      falhar(
        campo + ".quesitos",
        "o caso integrado exige fontes de ao menos dois diplomas ou camadas distintas",
      );
  }
  // Exercícios de Contraste (D22): modelados integralmente nos dados do mapa.
  if (mapa.contrastes !== undefined) {
    for (const [i, contraste] of lista(
      mapa.contrastes,
      local + ".contrastes",
    ).entries()) {
      validarContraste(
        contraste,
        local + ".contrastes[" + i + "]",
        ids,
        porEtapa,
        dispositivos,
      );
      for (const h of contraste.hipoteses)
        for (const id of h.fontes) referencias.add(id);
    }
  }
  return referencias;
}

// Camada de lei integral (D12): cada código guarda a estrutura e os artigos
// importados, ainda sem conferência humana. O hash de cada texto é conferido
// no build (vite.config.js), onde há acesso ao módulo de criptografia.
export function validarLeiIntegral(lei, local) {
  objeto(lei, local);
  if (lei.formato !== 1) falhar(local + ".formato", "formato incompatível");
  textos(lei, ["sigla", "diploma", "versaoNormativa"], local);
  if (lei.urnLex !== undefined) validarUrnLex(lei.urnLex, local + ".urnLex");
  if (lei.situacao !== "importado")
    falhar(local + ".situacao", "a camada integral só guarda texto importado");
  objeto(lei.fonte, local + ".fonte");
  textos(lei.fonte, ["orgao", "url"], local + ".fonte");
  if (!/^https:\/\/[^/\s"'<>\\]/i.test(lei.fonte.url))
    falhar(local + ".fonte.url", "esperado endereço HTTPS absoluto");
  data(lei.fonte.importadoEm, local + ".fonte.importadoEm");
  lista(lei.capitulos, local + ".capitulos");
  const vistos = new Set();
  for (const [i, trecho] of lei.capitulos.entries()) {
    const campo = local + ".capitulos[" + i + "]";
    objeto(trecho, campo);
    validarLocalizacao(trecho.localizacao, campo + ".localizacao", {
      permitirVazia: true,
    });
    // Um trecho pode guardar só faixas revogadas, que a fonte funde.
    if (!Array.isArray(trecho.artigos))
      falhar(campo + ".artigos", "lista obrigatória");
    if (!trecho.artigos.length) lista(trecho.revogados, campo + ".revogados");
    for (const [j, a] of trecho.artigos.entries()) {
      const c = campo + ".artigos[" + j + "]";
      objeto(a, c);
      textos(a, ["artigo", "texto"], c);
      if (!/^[a-f0-9]{64}$/.test(a.versaoTexto))
        falhar(c + ".versaoTexto", "esperado SHA-256 em hexadecimal");
      // Um rótulo de estrutura no meio do texto indica cabeçalho que o importador não reconheceu.
      if (a.texto.split("\n\n").some((p) => reCabecalhoColado.test(p.trim())))
        falhar(
          c + ".texto",
          "cabeçalho da estrutura colado ao texto do artigo",
        );
      if (vistos.has(a.artigo)) falhar(c + ".artigo", "artigo repetido");
      vistos.add(a.artigo);
      if (a.notasRedacao !== undefined)
        validarNotas(a.notasRedacao, c + ".notasRedacao");
    }
  }
}

// Instituto (E16): entrada da Lei por área e instituto. Só nomeia o tronco do
// código; títulos e capítulos são derivados do próprio código, não cadastrados.
const reNumeroDeArtigo = /^\d{1,4}(?:\.\d{3})?(?:-[A-Z]{1,2})?$/;

function validarInstituto(instituto, local, unidades) {
  objeto(instituto, local);
  if (instituto.versaoFormato !== 1)
    falhar(local + ".versaoFormato", "versão de formato incompatível");
  textos(instituto, ["ramo", "titulo"], local);
  const campo = local + ".tronco";
  objeto(instituto.tronco, campo);
  const { sigla, de, ate } = instituto.tronco;
  if (!diplomaPorSigla(sigla))
    falhar(campo + ".sigla", "diploma não cadastrado: " + sigla);
  for (const [nome, valor] of [
    ["de", de],
    ["ate", ate],
  ])
    if (typeof valor !== "string" || !reNumeroDeArtigo.test(valor))
      falhar(campo + "." + nome, "esperado número de artigo, como 1.784");
  if (ordemDoArtigo(de) > ordemDoArtigo(ate))
    falhar(campo, "o intervalo vai de um artigo maior a um menor");
  // O instituto aponta para o mesmo assunto que as unidades já estudam.
  if (
    !unidades.some(
      (u) => u.ramo === instituto.ramo && u.instituto === instituto.titulo,
    )
  )
    falhar(local, "nenhuma unidade tem ramo e instituto iguais aos deste");
}

// O intervalo precisa existir no código importado: os dois extremos são artigos.
export function validarInstitutoContraLei(instituto, lei, local) {
  const { sigla, de, ate } = instituto.tronco;
  if (lei.sigla !== sigla)
    falhar(local + ".tronco.sigla", "a lei integral é de outro diploma");
  const existentes = new Set(
    lei.capitulos.flatMap((c) => c.artigos.map((a) => a.artigo)),
  );
  for (const [nome, valor] of [
    ["de", de],
    ["ate", ate],
  ])
    if (!existentes.has(valor))
      falhar(
        local + ".tronco." + nome,
        "art. " + valor + " ausente da lei integral do " + sigla,
      );
}

const tiposDeEntrada = ["opcao", "moeda", "inteiro", "data"];
const reDataLab = /^\d{4}-\d{2}-\d{2}$/;
const reMoeda = /^(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d{1,2})?$/;

function validarEntradasDoLaboratorio(entradas, local) {
  const porId = new Map();
  for (const [i, entrada] of lista(entradas, local).entries()) {
    const campo = local + "[" + i + "]";
    objeto(entrada, campo);
    // O ID da entrada é a chave que o motor lê, por isso admite camelCase.
    if (
      typeof entrada.id !== "string" ||
      !/^[a-z][A-Za-z0-9]*$/.test(entrada.id) ||
      Object.hasOwn(Object.prototype, entrada.id)
    )
      falhar(campo + ".id", "identificador inválido");
    if (porId.has(entrada.id)) falhar(campo + ".id", "ID repetido");
    porId.set(entrada.id, entrada);
    if (!tiposDeEntrada.includes(entrada.tipo))
      falhar(campo + ".tipo", "esperado " + tiposDeEntrada.join(", "));
    texto(entrada.rotulo, campo + ".rotulo");
    // Só a data opcional admite padrão vazio.
    if (!(entrada.tipo === "data" && entrada.opcional === true))
      texto(entrada.padrao, campo + ".padrao");
    if (entrada.ajuda !== undefined) texto(entrada.ajuda, campo + ".ajuda");
    if (entrada.tipo === "opcao") {
      const valores = new Set();
      for (const [j, opcao] of lista(
        entrada.opcoes,
        campo + ".opcoes",
      ).entries()) {
        const origem = campo + ".opcoes[" + j + "]";
        objeto(opcao, origem);
        identificador(opcao.valor, origem + ".valor");
        texto(opcao.rotulo, origem + ".rotulo");
        if (valores.has(opcao.valor))
          falhar(origem + ".valor", "valor repetido");
        valores.add(opcao.valor);
      }
      if (!valores.has(entrada.padrao))
        falhar(campo + ".padrao", "o padrão não está entre as opções");
    } else if (entrada.tipo === "data") {
      if (
        entrada.opcional !== undefined &&
        typeof entrada.opcional !== "boolean"
      )
        falhar(campo + ".opcional", "esperado verdadeiro ou falso");
      const vazio = entrada.padrao === "" && entrada.opcional === true;
      if (!vazio && !reDataLab.test(entrada.padrao))
        falhar(campo + ".padrao", "esperada data AAAA-MM-DD");
    } else if (entrada.tipo === "moeda") {
      if (!reMoeda.test(entrada.padrao))
        falhar(campo + ".padrao", "esperado valor em reais, como 1.000,00");
    } else {
      const { min, max } = entrada;
      if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min > max)
        falhar(campo, "esperado intervalo min e max de inteiros");
      const padrao = Number(entrada.padrao);
      if (!/^\d+$/.test(entrada.padrao) || padrao < min || padrao > max)
        falhar(campo + ".padrao", "o padrão está fora do intervalo");
    }
  }
  // A visibilidade depende de uma entrada de opção declarada antes.
  for (const [i, entrada] of entradas.entries()) {
    if (entrada.visivelQuando === undefined) continue;
    const campo = local + "[" + i + "].visivelQuando";
    objeto(entrada.visivelQuando, campo);
    const alvo = porId.get(entrada.visivelQuando.campo);
    if (!alvo || alvo.tipo !== "opcao" || alvo === entrada)
      falhar(campo + ".campo", "esperada outra entrada do tipo opcao");
    const validos = new Set(alvo.opcoes.map((o) => o.valor));
    for (const valor of lista(
      entrada.visivelQuando.valores,
      campo + ".valores",
    ))
      if (!validos.has(valor))
        falhar(campo + ".valores", "opção inexistente: " + valor);
  }
}

function validarFontesDoLaboratorio(fontes, local, dispositivos) {
  if (!Array.isArray(fontes))
    falhar(local, "lista obrigatória, ainda que vazia");
  for (const id of fontes) {
    const d = dispositivos.get(id);
    if (!d) falhar(local, "Referência ausente: " + id);
    if (d.tipo === "sintese")
      falhar(local, "síntese usada como texto normativo: " + id);
  }
}

// O laboratório é uma calculadora de hipóteses (D35). O contrato valida o
// dado; qual motor calcula é escolhido pelo `modelo`, nunca pelo instituto.
function validarLaboratorio(lab, local, dispositivos, institutos) {
  validarPerfis(lab, local);
  textos(lab, ["titulo", "objetivo"], local);
  identificador(lab.modelo, local + ".modelo");
  if (lab.versaoFormato !== 1)
    falhar(local + ".versaoFormato", "versão de formato incompatível");
  if (!Number.isSafeInteger(lab.revisaoEditorial) || lab.revisaoEditorial < 1)
    falhar(local + ".revisaoEditorial", "esperado inteiro positivo");
  if (!situacoes.includes(lab.situacao))
    falhar(local + ".situacao", "situação editorial inválida");
  if (lab.situacao === "conferido" || lab.conferencia !== null) {
    const campo = local + ".conferencia";
    objeto(lab.conferencia, campo);
    texto(lab.conferencia.responsavel, campo + ".responsavel");
    data(lab.conferencia.data, campo + ".data");
  }
  vigencia(lab, local);
  // A ordem decide qual laboratório abre primeiro quando o instituto tem vários.
  if (!Number.isSafeInteger(lab.ordem) || lab.ordem < 1)
    falhar(local + ".ordem", "esperado inteiro positivo");
  if (!institutos.some((i) => i.id === lab.institutoId))
    falhar(local + ".institutoId", "instituto inexistente: " + lab.institutoId);
  validarEntradasDoLaboratorio(lab.entradas, local + ".entradas");
  for (const [i, premissa] of lista(
    lab.premissas,
    local + ".premissas",
  ).entries()) {
    const campo = local + ".premissas[" + i + "]";
    objeto(premissa, campo);
    texto(premissa.texto, campo + ".texto");
    lista(premissa.fontes, campo + ".fontes");
    validarFontesDoLaboratorio(
      premissa.fontes,
      campo + ".fontes",
      dispositivos,
    );
  }
  const regras = new Set();
  for (const [i, regra] of lista(lab.regras, local + ".regras").entries()) {
    const campo = local + ".regras[" + i + "]";
    objeto(regra, campo);
    identificador(regra.id, campo + ".id");
    if (regras.has(regra.id)) falhar(campo + ".id", "ID repetido: " + regra.id);
    regras.add(regra.id);
    texto(regra.texto, campo + ".texto");
    validarFontesDoLaboratorio(regra.fontes, campo + ".fontes", dispositivos);
    // Sem dispositivo cadastrado, a regra declara o fundamento que falta.
    if (!regra.fontes.length)
      texto(regra.fundamentoPendente, campo + ".fundamentoPendente");
    else if (regra.fundamentoPendente !== undefined)
      falhar(campo + ".fundamentoPendente", "só vale para regra sem fontes");
    for (const [j, nota] of (regra.notas ?? []).entries()) {
      const origem = campo + ".notas[" + j + "]";
      objeto(nota, origem);
      if (!naturezasDeNota.includes(nota.natureza))
        falhar(origem + ".natureza", "esperado " + naturezasDeNota.join(", "));
      textos(nota, ["texto", "fonte"], origem);
    }
  }
  const avisos = new Set();
  for (const [i, aviso] of lista(lab.avisos, local + ".avisos").entries()) {
    const campo = local + ".avisos[" + i + "]";
    objeto(aviso, campo);
    identificador(aviso.id, campo + ".id");
    if (avisos.has(aviso.id)) falhar(campo + ".id", "ID repetido: " + aviso.id);
    avisos.add(aviso.id);
    texto(aviso.texto, campo + ".texto");
  }
  objeto(lab.saidas, local + ".saidas");
  const grupos = new Set();
  for (const [i, grupo] of lista(
    lab.saidas.grupos,
    local + ".saidas.grupos",
  ).entries()) {
    const campo = local + ".saidas.grupos[" + i + "]";
    objeto(grupo, campo);
    identificador(grupo.id, campo + ".id");
    if (grupos.has(grupo.id)) falhar(campo + ".id", "ID repetido: " + grupo.id);
    grupos.add(grupo.id);
    texto(grupo.titulo, campo + ".titulo");
  }
  const linhas = new Set();
  for (const [i, linha] of lista(
    lab.saidas.linhas,
    local + ".saidas.linhas",
  ).entries()) {
    const campo = local + ".saidas.linhas[" + i + "]";
    objeto(linha, campo);
    identificador(linha.id, campo + ".id");
    if (linhas.has(linha.id)) falhar(campo + ".id", "ID repetido: " + linha.id);
    linhas.add(linha.id);
    texto(linha.rotulo, campo + ".rotulo");
    if (!grupos.has(linha.grupo))
      falhar(campo + ".grupo", "grupo inexistente: " + linha.grupo);
  }
  if (lab.palpite !== undefined) {
    const campo = local + ".palpite";
    objeto(lab.palpite, campo);
    if (!linhas.has(lab.palpite.linha))
      falhar(
        campo + ".linha",
        "linha de saída inexistente: " + lab.palpite.linha,
      );
    texto(lab.palpite.pergunta, campo + ".pergunta");
  }
  for (const [i, item] of lista(lab.naoCobre, local + ".naoCobre").entries())
    texto(item, local + ".naoCobre[" + i + "]");
  validarTabelasDoLaboratorio(lab, local, { regras, avisos, linhas });
}

// Os modelos genéricos leem tabelas do próprio dado: decisões (enquadramento)
// e marcos (linha do tempo). Toda referência precisa existir no laboratório.
function validarTabelasDoLaboratorio(lab, local, { regras, avisos, linhas }) {
  const entradas = new Map(lab.entradas.map((e) => [e.id, e]));
  const existentes = (ids, conjunto, campo, nome) => {
    if (ids === undefined) return;
    if (!Array.isArray(ids))
      falhar(campo, "lista obrigatória, ainda que vazia");
    for (const id of ids)
      if (!conjunto.has(id)) falhar(campo, nome + " inexistente: " + id);
  };
  if (lab.modelo === "enquadramento") {
    const usadas = new Set();
    for (const [i, decisao] of lista(
      lab.decisoes,
      local + ".decisoes",
    ).entries()) {
      const campo = local + ".decisoes[" + i + "]";
      objeto(decisao, campo);
      if (!linhas.has(decisao.linha))
        falhar(
          campo + ".linha",
          "linha de saída inexistente: " + decisao.linha,
        );
      if (usadas.has(decisao.linha))
        falhar(campo + ".linha", "linha repetida: " + decisao.linha);
      usadas.add(decisao.linha);
      for (const [j, caso] of lista(
        decisao.casos,
        campo + ".casos",
      ).entries()) {
        const origem = campo + ".casos[" + j + "]";
        objeto(caso, origem);
        texto(caso.resultado, origem + ".resultado");
        objeto(caso.quando, origem + ".quando");
        for (const [id, valores] of Object.entries(caso.quando)) {
          const entrada = entradas.get(id);
          if (entrada?.tipo !== "opcao")
            falhar(origem + ".quando", "esperada entrada de opção: " + id);
          const validos = new Set(entrada.opcoes.map((o) => o.valor));
          for (const v of lista(valores, origem + ".quando." + id))
            if (!validos.has(v))
              falhar(origem + ".quando." + id, "opção inexistente: " + v);
        }
        existentes(caso.regras, regras, origem + ".regras", "regra");
        existentes(caso.avisos, avisos, origem + ".avisos", "aviso");
      }
    }
  } else if (lab.decisoes !== undefined)
    falhar(local + ".decisoes", "só vale para o modelo enquadramento");
  if (lab.modelo === "linha-do-tempo") {
    const datas = new Set(
      lab.entradas.filter((e) => e.tipo === "data").map((e) => e.id),
    );
    for (const [i, marco] of lista(lab.marcos, local + ".marcos").entries()) {
      const campo = local + ".marcos[" + i + "]";
      objeto(marco, campo);
      if (!linhas.has(marco.id))
        falhar(campo + ".id", "linha de saída inexistente: " + marco.id);
      if (datas.has(marco.id))
        falhar(campo + ".id", "ID repetido: " + marco.id);
      for (const id of [marco.de].flat())
        if (!datas.has(id))
          falhar(campo + ".de", "data ou marco anterior inexistente: " + id);
      for (const chave of ["meses", "dias"])
        if (
          marco[chave] !== undefined &&
          (!Number.isSafeInteger(marco[chave]) || marco[chave] < 0)
        )
          falhar(campo + "." + chave, "esperado inteiro não negativo");
      existentes(marco.regras, regras, campo + ".regras", "regra");
      for (const [origem, ids] of Object.entries(marco.regrasPorOrigem ?? {})) {
        if (![marco.de].flat().includes(origem))
          falhar(campo + ".regrasPorOrigem", "origem fora de de: " + origem);
        existentes(ids, regras, campo + ".regrasPorOrigem", "regra");
      }
      datas.add(marco.id);
    }
    for (const [i, v] of lista(
      lab.verificacoes ?? [],
      local + ".verificacoes",
    ).entries()) {
      const campo = local + ".verificacoes[" + i + "]";
      objeto(v, campo);
      for (const chave of ["data", "ate"])
        if (!datas.has(v[chave]))
          falhar(campo + "." + chave, "data ou marco inexistente: " + v[chave]);
      existentes(
        [v.dentro, v.fora].filter((x) => x !== undefined),
        avisos,
        campo,
        "aviso",
      );
      if (v.bloqueia !== undefined && typeof v.bloqueia !== "boolean")
        falhar(campo + ".bloqueia", "esperado verdadeiro ou falso");
      if (v.bloqueia && v.fora === undefined)
        falhar(campo + ".fora", "a verificação que bloqueia precisa de aviso");
    }
  } else if (lab.marcos !== undefined || lab.verificacoes !== undefined)
    falhar(local + ".marcos", "só vale para o modelo linha-do-tempo");
}

export function validarAcervo(
  unidades,
  dispositivos,
  mapas = [],
  institutos = [],
  laboratorios = [],
) {
  const ids = new Map();
  const normas = new Map();
  for (const arquivo of dispositivos) {
    const local = localDoArquivo(arquivo);
    registrar(arquivo.dado, local, ids);
    validarDispositivo(arquivo.dado, local);
    normas.set(arquivo.dado.id, arquivo.dado);
  }
  const definicoes = new Map();
  const remissoes = [];
  const casosDefinidos = new Map();
  const casosReferidos = [];
  const unidadesPorId = new Set();
  for (const arquivo of unidades) {
    const local = localDoArquivo(arquivo);
    registrar(arquivo.dado, local, ids);
    validarUnidade(
      arquivo.dado,
      local,
      ids,
      normas,
      definicoes,
      remissoes,
      casosDefinidos,
      casosReferidos,
    );
    unidadesPorId.add(arquivo.dado.id);
  }
  for (const p of definicoes.values()) {
    if (!Object.hasOwn(p, "substituiPerguntaId")) continue;
    const local = ids.get(p.id) + ".substituiPerguntaId";
    const anterior = p.substituiPerguntaId;
    identificador(anterior, local);
    if (anterior === p.id) falhar(local, "a substituição requer um novo ID");
    if (ids.has(anterior) && !definicoes.has(anterior))
      falhar(local, "o ID anterior pertence a outro tipo de item: " + anterior);
  }
  for (const arquivo of mapas) {
    const local = localDoArquivo(arquivo);
    registrar(arquivo.dado, local, ids);
    validarMapa(arquivo.dado, local, ids, normas, unidadesPorId);
  }
  const dadosDasUnidades = unidades.map((u) => u.dado);
  for (const arquivo of institutos) {
    const local = localDoArquivo(arquivo);
    registrar(arquivo.dado, local, ids);
    validarInstituto(arquivo.dado, local, dadosDasUnidades);
  }
  const dadosDosInstitutos = institutos.map((i) => i.dado);
  for (const arquivo of laboratorios) {
    const local = localDoArquivo(arquivo);
    registrar(arquivo.dado, local, ids);
    validarLaboratorio(arquivo.dado, local, normas, dadosDosInstitutos);
  }
  for (const { id, campo, fontes } of remissoes) {
    const pergunta = definicoes.get(id);
    if (!pergunta) falhar(campo + ".perguntaId", "pergunta ausente: " + id);
    validarFontes(
      pergunta.fontes,
      campo + ".perguntaId(" + id + ").fontes",
      fontes,
    );
  }
  for (const { id, campo, fontes } of casosReferidos) {
    const referencia = campo + ".casoId(" + id + ")";
    const caso = casosDefinidos.get(id);
    if (!caso) falhar(referencia, "caso ausente: " + id);
    for (const quesito of caso.quesitos)
      validarFontes(quesito.fontes, referencia + ".fontes", fontes);
  }
}
