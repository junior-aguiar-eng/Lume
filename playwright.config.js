import { defineConfig } from "@playwright/test";

const estudo = "http://127.0.0.1:4173";
const demo = "http://127.0.0.1:4174";
const subdiretorio = "http://127.0.0.1:4175";
const gracefulShutdown = { signal: "SIGINT", timeout: 5000 };

export default defineConfig({
  testDir: "test/browser",
  forbidOnly: true,
  use: {
    launchOptions: { executablePath: process.env.LUME_CHROMIUM || undefined },
  },
  projects: [
    {
      name: "estudo",
      testMatch: [
        "distribuicao.spec.js",
        "sessao.spec.js",
        "lei.spec.js",
        "offline.spec.js",
        "integral.spec.js",
        "instituto.spec.js",
        "fixar-capitulo.spec.js",
        "laboratorio-publico.spec.js",
        "primeira-tela.spec.js",
      ],
      use: { baseURL: estudo },
    },
    {
      name: "demonstração",
      testMatch: [
        "estudo.spec.js",
        "ciclo.spec.js",
        "persistencia.spec.js",
        "revisao.spec.js",
        "navegacao.spec.js",
        "copia.spec.js",
        "itens.spec.js",
        "mapa.spec.js",
        "laboratorio.spec.js",
        "conexoes-nomeadas.spec.js",
        "painel.spec.js",
        "ergonomia.spec.js",
        "microecossistema.spec.js",
        "primeira-tela.spec.js",
      ],
      use: { baseURL: demo },
    },
    {
      // Hospedagem em subdiretório, como no GitHub Pages (/Lume/).
      name: "subdiretório",
      testMatch: ["subdiretorio.spec.js"],
      use: { baseURL: subdiretorio },
    },
  ],
  webServer: [
    {
      gracefulShutdown,
      command: "npm run preview -- --host 127.0.0.1 --port 4173 --strictPort",
      url: estudo,
    },
    {
      gracefulShutdown,
      command:
        "npm run build:demo && npm run preview -- --mode demonstracao --outDir dist-demonstracao --host 127.0.0.1 --port 4174 --strictPort",
      url: demo,
    },
    {
      gracefulShutdown,
      command:
        "npm run build:subdiretorio && npm run preview -- --bypass-lock --base=/Lume/ --outDir dist-subdiretorio --host 127.0.0.1 --port 4175 --strictPort",
      url: subdiretorio + "/Lume/",
    },
  ],
});
