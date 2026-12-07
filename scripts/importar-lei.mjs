// Importa um código da página da Legislação Informatizada da Câmara dos
// Deputados e grava acervo/lei-integral/<sigla>.json. Uso manual:
//   node scripts/importar-lei.mjs CC [--arquivo página.html]
// Nunca roda por agendamento. O texto fica "importado" até a conferência.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import process from "node:process";
import { format } from "prettier";
import { validarLeiIntegral } from "../src/dados/contrato.js";
import { converterPagina } from "../src/dados/importacao-lei.js";
import { diplomas } from "./diplomas.mjs";

const raiz = resolve(import.meta.dirname, "..");
const [sigla, ...resto] = process.argv.slice(2);
const diploma = diplomas[sigla?.toUpperCase()];
const i = resto.indexOf("--arquivo");
if (!diploma || (i >= 0 && !resto[i + 1])) {
  process.stderr.write(
    "Uso: node scripts/importar-lei.mjs <" +
      Object.keys(diplomas).join("|") +
      "> [--arquivo página.html]\n",
  );
  process.exit(2);
}
const pagina =
  i >= 0
    ? readFileSync(resto[i + 1], "utf8")
    : await (async () => {
        const resposta = await globalThis.fetch(diploma.url);
        if (!resposta.ok)
          throw new Error(diploma.url + ": HTTP " + resposta.status);
        return resposta.text();
      })();
const data = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Sao_Paulo",
}).format(new Date());
const lei = converterPagina(pagina, {
  sigla: diploma.sigla,
  diploma: diploma.diploma,
  versaoNormativa: diploma.versaoNormativa,
  fonte: { orgao: diploma.orgao, url: diploma.url, importadoEm: data },
});
const pasta = resolve(raiz, "acervo/lei-integral");
const destino = resolve(pasta, `${diploma.sigla.toLowerCase()}.json`);
validarLeiIntegral(lei, destino);
mkdirSync(pasta, { recursive: true });
// O formato canônico do Prettier mantém o arquivo estável entre importações.
writeFileSync(destino, await format(JSON.stringify(lei), { parser: "json" }));
const n = lei.capitulos.reduce((t, c) => t + c.artigos.length, 0);
process.stdout.write(
  `acervo/lei-integral/${diploma.sigla.toLowerCase()}.json: ${n} artigos em ${lei.capitulos.length} trechos da estrutura, situação importado.\n`,
);
