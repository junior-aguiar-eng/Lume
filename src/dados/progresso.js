import { get, set } from "idb-keyval";
// Preservar esta chave até existir migração testada.
const chave = "lume.amostra.1";
export async function carregar() {
  return (await get(chave)) ?? { cards: {}, historico: [], casos: [] };
}
export function salvar(estado) {
  return set(chave, estado);
}
