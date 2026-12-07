import { dispositivosDaLei } from "../dados/lei-integral.js";

// O histórico guarda cartões de artigo (`ID@versão`) e grifos de dispositivos
// que só existem na lei integral. Enquanto ela não chega, a fila de revisão
// não os encontra: por isso um progresso assim pede o texto já na abertura.
export function dependeDaLeiIntegral(db, dispositivos) {
  const ausente = (id) => !dispositivos.has(id);
  for (const chave of Object.keys(db?.revisoesArtigos ?? {}))
    if (ausente(chave.split("@")[0])) return true;
  for (const id of Object.keys(db?.notasMarginais ?? {}))
    if (ausente(id)) return true;
  return (db?.grifos ?? []).some((g) => ausente(g.referenciaId));
}

// Carrega a lei integral de cada código sob demanda (D12). O texto vem em um
// módulo próprio por diploma, que o Service Worker guarda para uso offline.
// Os dispositivos entram no catálogo já aberto; `aoIncorporar` avisa a tela.
// Quem chama decide o momento: o texto pesa cerca de 1,7 MB e só entra quando
// a leitura, a busca ou o histórico do estudante o exigem.
export function criarLeis({ catalogo, leis, aoIncorporar }) {
  const incorporadas = new Set();
  const emCarga = new Map();
  const falhas = new Set();
  function carregar(lei) {
    const { sigla } = lei;
    if (incorporadas.has(sigla)) return Promise.resolve();
    if (emCarga.has(sigla)) return emCarga.get(sigla);
    falhas.delete(sigla);
    const promessa = lei
      .carregar()
      .then(({ default: arquivo }) =>
        catalogo.incorporar(dispositivosDaLei(arquivo, catalogo.dispositivos)),
      )
      .then(
        () => {
          emCarga.delete(sigla);
          incorporadas.add(sigla);
          aoIncorporar(sigla);
        },
        (erro) => {
          emCarga.delete(sigla);
          falhas.add(sigla);
          throw erro;
        },
      );
    emCarga.set(sigla, promessa);
    return promessa;
  }
  return {
    resumo: leis.map(({ sigla, diploma, artigos }) => ({
      sigla,
      diploma,
      artigos,
    })),
    estado() {
      if (incorporadas.size === leis.length) return "pronta";
      if (emCarga.size) return "carregando";
      return falhas.size ? "falhou" : "pendente";
    },
    carregarDoArtigo(artigoId) {
      const sigla = artigoId.split(".")[0].toUpperCase();
      const lei = leis.find((diploma) => diploma.sigla === sigla);
      return lei ? carregar(lei) : Promise.resolve();
    },
    carregarTodas() {
      return Promise.all(leis.map(carregar));
    },
  };
}
