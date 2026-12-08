// E15: o importador anterior colava cabeçalhos ("SUBTÍTULO I", "TITULO III") ao texto
// do artigo que os precedia. Ao corrigi-lo, sete artigos perderam essa cauda e
// mudaram de versaoTexto. Esta migração leva o que o estudante ancorou na versão
// antiga (revisões, grifos, notas e rodadas abertas) para a nova, sem apagar nada.
// É idempotente e só toca o que ainda aponta para a versão antiga. "cauda" é o
// trecho removido, no fim do texto antigo; "tamanho" é o do texto novo.

export const textosReancorados = [
  {
    id: "cc.985.v1",
    de: "6ade8f8e4612053a168b88cdf7b3b1dd9da60739f62d3390ce9f60addfade8cc",
    para: "828ebd61cf6ed3a4c2982d4d26ec02d910b22952b2c104cb7744d86d2d17bc46",
    tamanho: 156,
    cauda: "\n\nSUBTÍTULO I\n\nDA SOCIEDADE NÃO PERSONIFICADA",
  },
  {
    id: "cc.996.v1",
    de: "35e5eeeea61dd955306154185c8e385d52ba37d8b6cfd4f5dc55f123df425eca",
    para: "7072399cdd98002a99e6b09cc494df6e01be6e6fbc8b50e6d241c8569363666c",
    tamanho: 367,
    cauda: "\n\nSUBTÍTULO II\n\nDA SOCIEDADE PERSONIFICADA",
  },
  {
    id: "cc.1590.v1",
    de: "c697d0deb87bfdf09327e5c7c9f80fb6bd48132c1909940713054614e9c4fbfa",
    para: "43915dfed752805aee12ebf03b39fec01b3070311a675db49774882b01b4c825",
    tamanho: 124,
    cauda: "\n\nSUBTÍTULO II\n\nDAS RELAÇÕES DE PARENTESCO",
  },
  {
    id: "cc.1688.v1",
    de: "efe5579e0dc84ba15ff72b5893c305b43cd948b5e2898a726fc0b81e9622655d",
    para: "1500e575a663c8135197b9baed34612a5d39fb4ef8b346dc12fc6d76fd846c68",
    tamanho: 196,
    cauda:
      "\n\nSUBTÍTULO II\n\nDO USUFRUTO E DA ADMINISTRAÇÃO DOS BENS DE FILHOS MENORES",
  },
  {
    id: "cc.1693.v1",
    de: "5d67ac9b7678eb706345d54229ad8265d1af07224aad7af2e6ef82f8070d1e2a",
    para: "484286af6bdd4c87679ce18c05611bf67f628f307025f71a9061830f714785e0",
    tamanho: 499,
    cauda: "\n\nSUBTÍTULO III\n\nDOS ALIMENTOS",
  },
  {
    id: "cc.1710.v1",
    de: "995d9a9965ae9fac0968d6b3df49b728b687713d8290afdae59432d0208c2dcd",
    para: "582d9c87ae4295d0f7d70db44984691d95946b5d4809e6534cc665f349e015ec",
    tamanho: 129,
    cauda: "\n\nSUBTÍTULO IV\n\nDO BEM DE FAMÍLIA",
  },
  {
    id: "cc.1856.v1",
    de: "bfe4b215ba59145a01e10e61bd1c7d1173e05cd207a9cd3c0fb06cfe69583c24",
    para: "6ecbc09446e7117904dd917efbd4cf10f8d6be3f694c30e8429c22054d4d362e",
    tamanho: 92,
    cauda:
      "\n\nTITULO III\n\nDA SUCESSÃO TESTAMENTÁRIA\n\nCAPITULO I\n\nDO TESTAMENTO EM GERAL",
  },
];

const porChave = new Map(textosReancorados.map((t) => [t.id + "@" + t.de, t]));
const porId = new Map(textosReancorados.map((t) => [t.id, t]));
const novaChave = (chave) => {
  const t = porChave.get(chave);
  return t ? t.id + "@" + t.para : chave;
};

function reancorarSessao(s) {
  let mudou = false;
  if (!s || typeof s !== "object") return mudou;
  if (Array.isArray(s.ids))
    s.ids = s.ids.map((v) => {
      const novo = novaChave(v);
      if (novo !== v) mudou = true;
      return novo;
    });
  if (
    typeof s.perguntaId === "string" &&
    novaChave(s.perguntaId) !== s.perguntaId
  ) {
    s.perguntaId = novaChave(s.perguntaId);
    mudou = true;
  }
  if (s.rascunhos && typeof s.rascunhos === "object")
    for (const chave of Object.keys(s.rascunhos)) {
      const novo = novaChave(chave);
      if (novo === chave || Object.hasOwn(s.rascunhos, novo)) continue;
      s.rascunhos[novo] = s.rascunhos[chave];
      delete s.rascunhos[chave];
      mudou = true;
    }
  return mudou;
}

// Altera o estado no lugar e devolve se algo mudou. Um grifo que invade a cauda
// removida é recortado até o fim do texto novo; se nada sobra, é descartado.
export function reancorarTextos(estado) {
  let mudou = false;
  const artigos = estado.revisoesArtigos;
  if (artigos && typeof artigos === "object")
    for (const chave of Object.keys(artigos)) {
      const novo = novaChave(chave);
      // Se a versão nova já tem registro, o da antiga fica como está.
      if (novo === chave || Object.hasOwn(artigos, novo)) continue;
      artigos[novo] = artigos[chave];
      delete artigos[chave];
      mudou = true;
    }
  const notas = estado.notasMarginais;
  if (notas && typeof notas === "object")
    for (const [id, nota] of Object.entries(notas)) {
      const t = porId.get(id);
      if (t && nota?.versaoTexto === t.de) {
        nota.versaoTexto = t.para;
        mudou = true;
      }
    }
  if (Array.isArray(estado.grifos)) {
    const grifos = [];
    for (const g of estado.grifos) {
      const t = porId.get(g?.referenciaId);
      if (!t || g.escopo || g.versaoTexto !== t.de) {
        grifos.push(g);
        continue;
      }
      mudou = true;
      if (g.inicio >= t.tamanho) continue;
      const trecho = g.trecho.slice(0, t.tamanho - g.inicio);
      if (!trecho.trim()) continue;
      grifos.push({
        ...g,
        versaoTexto: t.para,
        fim: g.inicio + trecho.length,
        trecho,
      });
    }
    estado.grifos = grifos;
  }
  for (const s of [
    estado.sessao,
    estado.pausa,
    ...(estado.sessoesGuardadas ?? []),
  ])
    if (reancorarSessao(s)) mudou = true;
  return mudou;
}
