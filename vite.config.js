import { createHash } from "node:crypto";
import { globSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { defineConfig, normalizePath } from "vite";
import {
  validarAcervo,
  validarInstitutoContraLei,
  validarLeiIntegral,
} from "./src/dados/contrato.js";
import { hashDoTexto } from "./src/dados/importacao-lei.js";
import { resumoDaLei } from "./src/dados/lei-integral.js";
import { recortarAcervo } from "./src/dados/catalogo.js";

const modulo = "virtual:lume-acervo";
const virtual = "\0" + modulo;
// Cada código da lei integral vira um módulo próprio, carregado sob demanda.
const prefixoLei = "virtual:lume-lei/";

function pluginAcervo(demonstracao) {
  let raiz;
  let compilacao;
  const leis = new Map();
  return {
    name: "lume-acervo",
    configResolved(config) {
      raiz = config.root;
      compilacao = config.command === "build";
    },
    resolveId(id) {
      if (id === modulo) return virtual;
      if (id.startsWith(prefixoLei)) return "\0" + id;
    },
    load(id) {
      if (id.startsWith("\0" + prefixoLei)) {
        const lei = leis.get(id.slice(prefixoLei.length + 1));
        if (!lei) throw new Error(id + ": código ausente da lei integral");
        return "export default " + JSON.stringify(lei) + ";";
      }
      if (id !== virtual) return;
      leis.clear();
      const unidades = [];
      const dispositivos = [];
      const mapas = [];
      const institutos = [];
      const laboratorios = [];
      if (compilacao) this.addWatchFile(join(raiz, "acervo"));
      for (const arquivo of globSync("acervo/**/*.json", {
        cwd: raiz,
      }).sort()) {
        const caminho = normalizePath(arquivo);
        const partes = caminho.split("/");
        let destino;
        if (partes[1] === "lei-integral" && partes.length === 3) {
          const absoluto = resolve(raiz, arquivo);
          if (compilacao) this.addWatchFile(absoluto);
          const lei = JSON.parse(readFileSync(absoluto, "utf8"));
          validarLeiIntegral(lei, caminho);
          if (partes[2] !== lei.sigla.toLowerCase() + ".json")
            throw new Error(caminho + ": o nome do arquivo deve ser a sigla");
          for (const trecho of lei.capitulos)
            for (const a of trecho.artigos)
              if (hashDoTexto(a.texto) !== a.versaoTexto)
                throw new Error(
                  caminho +
                    ": versaoTexto não confere com o texto do art. " +
                    a.artigo,
                );
          leis.set(lei.sigla, lei);
          continue;
        }
        if (partes[1] === "dispositivos" && partes.length === 3)
          destino = dispositivos;
        else if (partes[1] === "mapas" && partes.length === 3) destino = mapas;
        else if (partes[1] === "institutos" && partes.length === 3)
          destino = institutos;
        else if (partes[1] === "laboratorios" && partes.length === 3)
          destino = laboratorios;
        else if (
          !["dispositivos", "institutos", "laboratorios"].includes(partes[1]) &&
          partes.length === 4
        )
          destino = unidades;
        else throw new Error(caminho + ": caminho fora do contrato do acervo");
        const absoluto = resolve(raiz, arquivo);
        if (compilacao) this.addWatchFile(absoluto);
        const conteudo = readFileSync(absoluto, "utf8");
        try {
          destino.push({ caminho, dado: JSON.parse(conteudo) });
        } catch (erro) {
          throw new Error(caminho + ": JSON inválido. " + erro.message, {
            cause: erro,
          });
        }
      }
      validarAcervo(unidades, dispositivos, mapas, institutos, laboratorios);
      // O intervalo do instituto precisa existir no código importado.
      for (const { caminho, dado } of institutos) {
        const lei = leis.get(dado.tronco.sigla);
        if (!lei)
          throw new Error(
            caminho + ": sem lei integral do " + dado.tronco.sigla,
          );
        validarInstitutoContraLei(dado, lei, caminho);
      }
      const acervo = recortarAcervo(
        unidades.map((u) => u.dado),
        dispositivos.map((d) => d.dado),
        {
          demonstracao,
          mapas: mapas.map((m) => m.dado),
          institutos: institutos.map((i) => i.dado),
          laboratorios: laboratorios.map((l) => l.dado),
        },
      );
      for (const d of acervo.dispositivos)
        d.versaoTexto = createHash("sha256").update(d.texto).digest("hex");
      // A versão do caso integrado e do contraste identifica seu cartão:
      // mudança material cria outro cartão e retira o antigo da fila.
      for (const mapa of acervo.mapas) {
        for (const caso of mapa.casos)
          caso.versao = createHash("sha256")
            .update(
              JSON.stringify({ fatos: caso.fatos, quesitos: caso.quesitos }),
            )
            .digest("hex");
        for (const contraste of mapa.contrastes ?? [])
          contraste.versao = createHash("sha256")
            .update(
              JSON.stringify({
                cenario: contraste.cenario,
                pergunta: contraste.pergunta,
                opcoes: contraste.opcoes,
                hipoteses: contraste.hipoteses,
              }),
            )
            .digest("hex");
      }
      return (
        "export const demonstracao = " +
        demonstracao +
        ";\nexport const acervo = " +
        JSON.stringify(acervo) +
        ";\nexport const leis = [" +
        [...leis.values()]
          .map(
            (lei) =>
              "{ ...(" +
              JSON.stringify(resumoDaLei(lei)) +
              "), carregar: () => import(" +
              JSON.stringify(prefixoLei + lei.sigla) +
              ") }",
          )
          .join(", ") +
        "];"
      );
    },
    configureServer(server) {
      server.watcher.on("all", (evento, arquivo) => {
        if (!["add", "change", "unlink"].includes(evento)) return;
        const caminho = normalizePath(relative(raiz, arquivo));
        if (!caminho.startsWith("acervo/") || !caminho.endsWith(".json"))
          return;
        const mod =
          server.environments.client.moduleGraph.getModuleById(virtual);
        if (mod) server.environments.client.moduleGraph.invalidateModule(mod);
        server.environments.client.hot.send({ type: "full-reload" });
      });
    },
  };
}

// Publica sw.js com a lista dos arquivos compilados (D15). A versão vem do
// conteúdo, então qualquer mudança no build troca o cache.
function pluginServiceWorker() {
  let saida;
  let raiz;
  return {
    name: "lume-service-worker",
    // Só o aplicativo ganha worker; um build de biblioteca (testes) não.
    apply: (config, { command }) => command === "build" && !config.build?.lib,
    configResolved(config) {
      raiz = config.root;
      saida = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const ativos = globSync("**/*", { cwd: saida })
        .map((arquivo) => normalizePath(arquivo))
        .filter(
          (arquivo) =>
            arquivo !== "sw.js" && statSync(join(saida, arquivo)).isFile(),
        )
        .sort();
      const resumo = createHash("sha256");
      for (const arquivo of ativos)
        resumo.update(arquivo).update(readFileSync(join(saida, arquivo)));
      const modelo = readFileSync(join(raiz, "src/sw.js"), "utf8");
      writeFileSync(
        join(saida, "sw.js"),
        modelo
          .replace("__VERSAO__", resumo.digest("hex").slice(0, 16))
          .replace('"__ATIVOS__"', JSON.stringify(["./", ...ativos])),
      );
    },
  };
}

export default defineConfig(({ mode }) => ({
  // O texto integral de cada código é um módulo próprio, carregado sob
  // demanda e guardado pelo Service Worker; o aviso de tamanho não se aplica.
  build: { chunkSizeWarningLimit: 1200 },
  // A validação de cópias usa o esquema do FSRS em módulos ES.
  worker: { format: "es" },
  plugins: [pluginAcervo(mode === "demonstracao"), pluginServiceWorker()],
}));
