import { validarEstado } from "./migracao.js";
import { reancorarTextos } from "./reancoragem.js";

// Formato do arquivo de cópia de segurança. O esquema acompanha a versão do
// registro em lume.progresso.2 e só aceita o que esta versão sabe ler.
export const formatoCopia = "lume.copia";
export const esquemaCopia = 2;
export const limiteCopiaMiB = 32;
export const limiteCopiaBytes = limiteCopiaMiB * 1024 * 1024;

export class CopiaInvalida extends Error {
  constructor(mensagem, opcoes) {
    super(mensagem, opcoes);
    this.name = "CopiaInvalida";
  }
}

// JSON não tem datas. Cada instante vira um objeto marcado, para que a
// importação restaure exatamente os campos que eram Date, e nenhum outro.
function marcarInstantes(chave, valor) {
  const original = this[chave];
  if (original instanceof Date) {
    if (!Number.isFinite(original.getTime()))
      throw new Error("Instante inválido no progresso.");
    return { $instante: original.toISOString() };
  }
  return valor;
}

function restaurarInstantes(_chave, valor) {
  if (
    valor !== null &&
    typeof valor === "object" &&
    !Array.isArray(valor) &&
    Object.keys(valor).length === 1 &&
    typeof valor.$instante === "string"
  ) {
    const instante = new Date(valor.$instante);
    if (
      !Number.isFinite(instante.getTime()) ||
      instante.toISOString() !== valor.$instante
    )
      throw new CopiaInvalida("A cópia contém uma data inválida.");
    return instante;
  }
  return valor;
}

// Dados de apresentação não fazem parte do contrato dos grifos da cópia.
function estadoDaCopia(estado) {
  if (estado.grifos === undefined) return estado;
  return {
    ...estado,
    grifos: estado.grifos.map(
      ({
        referenciaId,
        versaoNormativa,
        versaoTexto,
        inicio,
        fim,
        trecho,
        funcao,
        escopo,
      }) => ({
        referenciaId,
        versaoNormativa,
        versaoTexto,
        inicio,
        fim,
        trecho,
        ...(funcao === undefined ? {} : { funcao }),
        ...(escopo === undefined ? {} : { escopo }),
      }),
    ),
  };
}

export function exportarCopia(estado, { agora = new Date(), visitou } = {}) {
  validarEstado(estado);
  return JSON.stringify(
    {
      formato: formatoCopia,
      esquema: esquemaCopia,
      exportadaEm: agora,
      visitou: Boolean(visitou),
      estado: estadoDaCopia(estado),
    },
    marcarInstantes,
    2,
  );
}

export function lerCopia(texto) {
  let copia;
  try {
    copia = JSON.parse(texto, restaurarInstantes);
  } catch (erro) {
    if (erro instanceof CopiaInvalida) throw erro;
    throw new CopiaInvalida("O arquivo não é uma cópia do Lume.", {
      cause: erro,
    });
  }
  if (
    copia === null ||
    typeof copia !== "object" ||
    copia.formato !== formatoCopia
  )
    throw new CopiaInvalida("O arquivo não é uma cópia do Lume.");
  if (!Number.isSafeInteger(copia.esquema))
    throw new CopiaInvalida("A cópia não informa a versão do formato.");
  if (copia.esquema > esquemaCopia)
    throw new CopiaInvalida(
      "A cópia foi feita por uma versão mais nova do Lume. Atualize o site antes de importá-la.",
    );
  if (copia.esquema !== esquemaCopia)
    throw new CopiaInvalida("Esta versão do formato da cópia não é aceita.");
  if (
    !(copia.exportadaEm instanceof Date) ||
    typeof copia.visitou !== "boolean"
  )
    throw new CopiaInvalida("A cópia está incompleta.");
  try {
    validarEstado(copia.estado, { conferirFsrs: true });
    // Cópias feitas antes da E15 trazem âncoras do texto antigo de sete artigos.
    if (reancorarTextos(copia.estado))
      validarEstado(copia.estado, { conferirFsrs: true });
  } catch (erro) {
    throw new CopiaInvalida("O progresso dentro da cópia está corrompido.", {
      cause: erro,
    });
  }
  return {
    exportadaEm: copia.exportadaEm,
    visitou: copia.visitou,
    estado: estadoDaCopia(copia.estado),
  };
}

export function resumirProgresso(estado) {
  const sessoes =
    (estado.sessao ? 1 : 0) +
    (estado.pausa ? 1 : 0) +
    estado.sessoesGuardadas.length;
  // Artigos, casos integrados e contrastes têm cartão próprio, com histórico.
  const extras = [
    ...Object.values(estado.revisoesArtigos ?? {}),
    ...Object.values(estado.revisoesCasos ?? {}),
    ...Object.values(estado.revisoesContrastes ?? {}),
  ];
  return {
    avaliacoes:
      estado.historico.length +
      estado.casos.length +
      extras.reduce((total, a) => total + a.historico.length, 0),
    cartoes: Object.keys(estado.cards).length + extras.length,
    sessoes,
    grifos: estado.grifos?.length ?? 0,
  };
}

export function nomeDaCopia(agora = new Date()) {
  const dois = (n) => String(n).padStart(2, "0");
  return `lume-progresso-${agora.getFullYear()}-${dois(agora.getMonth() + 1)}-${dois(agora.getDate())}.json`;
}
