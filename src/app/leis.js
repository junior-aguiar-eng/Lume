import { dispositivosDaLei } from "../dados/lei-integral.js";

// Carrega a lei integral de cada código sob demanda (D12). O texto vem em um
// módulo próprio por diploma, que o Service Worker guarda para uso offline.
// Os dispositivos entram no catálogo já aberto; `aoIncorporar` avisa a tela.
export function criarLeis({ catalogo, leis, aoIncorporar }) {
  let promessa;
  let estado = leis.length ? "pendente" : "pronta";
  async function carregar() {
    for (const lei of leis) {
      const { default: arquivo } = await lei.carregar();
      catalogo.incorporar(dispositivosDaLei(arquivo, catalogo.dispositivos));
      aoIncorporar(lei.sigla);
    }
    estado = "pronta";
  }
  return {
    resumo: leis.map(({ sigla, diploma, artigos }) => ({
      sigla,
      diploma,
      artigos,
    })),
    estado: () => estado,
    carregarTodas() {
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
