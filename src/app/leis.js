import { dispositivosDaLei } from "../dados/lei-integral.js";

// O histórico guarda cartões de artigo (`ID@versão`) e grifos de dispositivos
// que só existem na lei integral. Enquanto ela não chega, a fila de revisão
// não os encontra: por isso um progresso assim pede o texto já na abertura.
export function dependeDaLeiIntegral(db, dispositivos) {
  const ausente = (id) => !dispositivos.has(id);
  for (const chave of Object.keys(db?.revisoesArtigos ?? {}))
    if (ausente(chave.split("@")[0])) return true;
  return (db?.grifos ?? []).some((g) => ausente(g.referenciaId));
}

// Carrega a lei integral de cada código sob demanda (D12). O texto vem em um
// módulo próprio por diploma, que o Service Worker guarda para uso offline.
// Os dispositivos entram no catálogo já aberto; `aoIncorporar` avisa a tela.
// Quem chama decide o momento: o texto pesa cerca de 1,7 MB e só entra quando
// a leitura, a busca ou o histórico do estudante o exigem.
export function criarLeis({ catalogo, leis, aoIncorporar }) {
  let promessa;
  let estado = leis.length ? "pendente" : "pronta";
  async function carregar() {
    for (const [i, lei] of leis.entries()) {
      const { default: arquivo } = await lei.carregar();
      catalogo.incorporar(dispositivosDaLei(arquivo, catalogo.dispositivos));
      // A tela é redesenhada em cada aviso: no último, o estado já é final,
      // senão o aviso de carga ficaria na tela até o próximo desenho.
      if (i === leis.length - 1) estado = "pronta";
      aoIncorporar(lei.sigla);
    }
  }
  return {
    resumo: leis.map(({ sigla, diploma, artigos }) => ({
      sigla,
      diploma,
      artigos,
    })),
    estado: () => estado,
    carregarTodas() {
      if (!leis.length) return Promise.resolve();
      if (!promessa) {
        estado = "carregando";
        promessa = carregar().catch((erro) => {
          estado = "falhou";
          promessa = undefined;
          throw erro;
        });
      }
      return promessa;
    },
  };
}
