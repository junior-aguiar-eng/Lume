// Compara a lei integral guardada com a página de origem e lista as
// divergências. Compara também os dispositivos curados com o texto guardado.
// Uso manual (nunca por agendamento):
//   node scripts/conferir-lei.mjs CC [--arquivo página.html]
// Sai com código 1 quando houver divergência. O comando não marca nada como
// conferido: a conferência é humana, contra a publicação oficial.
import { globSync, readFileSync } from "node:fs";
import process from "node:process";
import { compararLeis, converterPagina } from "../src/dados/importacao-lei.js";
import { diplomas } from "./diplomas.mjs";

const [sigla, ...resto] = process.argv.slice(2);
const diploma = diplomas[sigla?.toUpperCase()];
if (!diploma) {
  process.stderr.write(
    "Uso: node scripts/conferir-lei.mjs <" +
      Object.keys(diplomas).join("|") +
      "> [--arquivo página.html]\n",
  );
  process.exit(2);
}
const guardada = JSON.parse(
  readFileSync(
    `acervo/lei-integral/${diploma.sigla.toLowerCase()}.json`,
    "utf8",
  ),
);
const i = resto.indexOf("--arquivo");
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
// Dispositivos curados do mesmo diploma contra o texto guardado.
const guardados = new Map(
  guardada.capitulos.flatMap((c) => c.artigos.map((a) => [a.artigo, a.texto])),
);
const normal = (t) => t.replace(/\s+/g, " ").trim();
for (const arquivo of globSync("acervo/dispositivos/*.json")) {
  const d = JSON.parse(readFileSync(arquivo, "utf8"));
  if (d.sigla !== guardada.sigla || d.tipo !== "literal") continue;
  const texto = guardados.get(d.artigo);
  if (texto !== undefined && normal(texto) !== normal(d.texto))
    divergencias.push({
      artigo: d.artigo,
      tipo: "dispositivo curado difere do texto guardado (" + d.id + ")",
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
