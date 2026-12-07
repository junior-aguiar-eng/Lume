// Compara a lei integral guardada com a página de origem e lista as
// divergências. Compara também os dispositivos curados com o texto guardado.
// Uso manual (nunca por agendamento):
//   node scripts/conferir-lei.mjs CC [--arquivo página.html]
// Sai com código 1 quando houver divergência. O comando não marca nada como
// conferido: a conferência é humana, contra a publicação oficial.
import { globSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import process from "node:process";
import { compararLeis, converterPagina } from "../src/dados/importacao-lei.js";
import { diplomas } from "./diplomas.mjs";

const raiz = resolve(import.meta.dirname, "..");
const [sigla, ...resto] = process.argv.slice(2);
const diploma = diplomas[sigla?.toUpperCase()];
const i = resto.indexOf("--arquivo");
if (!diploma || (i >= 0 && !resto[i + 1])) {
  process.stderr.write(
    "Uso: node scripts/conferir-lei.mjs <" +
      Object.keys(diplomas).join("|") +
      "> [--arquivo página.html]\n",
  );
  process.exit(2);
}
const guardada = JSON.parse(
  readFileSync(
    resolve(raiz, `acervo/lei-integral/${diploma.sigla.toLowerCase()}.json`),
    "utf8",
  ),
);
let pagina;
if (i >= 0) pagina = readFileSync(resto[i + 1], "utf8");
else {
  const resposta = await globalThis.fetch(guardada.fonte.url);
  if (!resposta.ok)
    throw new Error(guardada.fonte.url + ": HTTP " + resposta.status);
  pagina = await resposta.text();
}
const fonte = converterPagina(pagina, {
  sigla: guardada.sigla,
  diploma: guardada.diploma,
  versaoNormativa: guardada.versaoNormativa,
  fonte: guardada.fonte,
});
const { comparados, divergencias } = compararLeis(guardada, fonte);
// Dispositivos curados do mesmo diploma contra a fonte recém-lida.
const daFonte = new Map(
  fonte.capitulos.flatMap((c) => c.artigos.map((a) => [a.artigo, a.texto])),
);
const normal = (t) => t.replace(/\s+/g, " ").trim();
for (const arquivo of globSync(resolve(raiz, "acervo/dispositivos/*.json"))) {
  const d = JSON.parse(readFileSync(arquivo, "utf8"));
  if (d.sigla !== guardada.sigla) continue;
  const textoCurado =
    d.tipo === "literal"
      ? d.texto
      : d.tipo === "recorte"
        ? d.contexto
        : undefined;
  if (!textoCurado) continue;
  const texto = daFonte.get(d.artigo);
  if (texto === undefined) {
    divergencias.push({
      artigo: d.artigo,
      tipo: "dispositivo curado ausente na fonte (" + d.id + ")",
    });
    continue;
  }
  if (normal(texto) !== normal(textoCurado))
    divergencias.push({
      artigo: d.artigo,
      tipo: "dispositivo curado difere da fonte (" + d.id + ")",
    });
}
const sair = (texto) => process.stdout.write(texto + "\n");
sair(
  `${guardada.sigla}: ${comparados} artigos comparados com ${i >= 0 ? resto[i + 1] : guardada.fonte.url}.`,
);
for (const d of divergencias) sair(`  art. ${d.artigo}: ${d.tipo}`);
sair(
  divergencias.length
    ? `${divergencias.length} divergência(s).`
    : "Nenhuma divergência.",
);
process.exit(divergencias.length ? 1 : 0);
