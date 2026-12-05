const situacoes = ["amostra", "pendente", "conferido", "retirado"];
const tipos = ["literal", "recorte", "sintese"];
// Hierarquia dos códigos, do nível mais amplo ao mais estreito.
const niveis = ["Parte", "Livro", "Título", "Capítulo", "Seção", "Subseção"];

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

function validarLocalizacao(valor, local) {
  let anterior = -1;
  for (const [i, nivel] of lista(valor, local).entries()) {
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
  // Localização e notas de redação vêm da fonte oficial (N11).
  validarLocalizacao(item.localizacao, local + ".localizacao");
  validarNotas(item.notasRedacao, local + ".notasRedacao");
  if (item.tipo !== "sintese" || item.consultadoEm !== undefined)
    data(item.consultadoEm, local + ".consultadoEm");
  vigencia(item, local);
}

function validarMetadados(unidade, local) {
  textos(unidade, ["ramo", "instituto", "titulo", "objetivo"], local);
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
  for (const [i, caso] of lista(unidade.casos, local + ".casos").entries()) {
    const campo = local + ".casos[" + i + "]";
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
  }
}

export function validarAcervo(unidades, dispositivos) {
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
  for (const arquivo of unidades) {
    const local = localDoArquivo(arquivo);
    registrar(arquivo.dado, local, ids);
    validarUnidade(arquivo.dado, local, ids, normas, definicoes, remissoes);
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
  for (const { id, campo, fontes } of remissoes) {
    const pergunta = definicoes.get(id);
    if (!pergunta) falhar(campo + ".perguntaId", "pergunta ausente: " + id);
    validarFontes(
      pergunta.fontes,
      campo + ".perguntaId(" + id + ").fontes",
      fontes,
    );
  }
}
