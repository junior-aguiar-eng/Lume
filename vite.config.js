import { createHash } from "node:crypto";
import { globSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { defineConfig, normalizePath } from "vite";
import { validarAcervo } from "./src/dados/contrato.js";
import { recortarAcervo } from "./src/dados/catalogo.js";

const modulo = "virtual:lume-acervo";
const virtual = "\0" + modulo;

function pluginAcervo(demonstracao) {
  let raiz;
  let compilacao;
  return {
    name: "lume-acervo",
    configResolved(config) {
      raiz = config.root;
      compilacao = config.command === "build";
    },
    resolveId(id) {
      if (id === modulo) return virtual;
    },
    load(id) {
      if (id !== virtual) return;
      const unidades = [];
      const dispositivos = [];
      const mapas = [];
      if (compilacao) this.addWatchFile(join(raiz, "acervo"));
      for (const arquivo of globSync("acervo/**/*.json", {
        cwd: raiz,
      }).sort()) {
        const caminho = normalizePath(arquivo);
        const partes = caminho.split("/");
        let destino;
        if (partes[1] === "dispositivos" && partes.length === 3)
          destino = dispositivos;
        else if (partes[1] === "mapas" && partes.length === 3) destino = mapas;
        else if (partes[1] !== "dispositivos" && partes.length === 4)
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
      validarAcervo(unidades, dispositivos, mapas);
      const acervo = recortarAcervo(
        unidades.map((u) => u.dado),
        dispositivos.map((d) => d.dado),
        { demonstracao, mapas: mapas.map((m) => m.dado) },
      );
      for (const d of acervo.dispositivos)
        d.versaoTexto = createHash("sha256").update(d.texto).digest("hex");
      // A versão do caso integrado identifica seu cartão: mudar fatos ou
      // quesitos cria outro cartão e retira o antigo da fila.
      for (const mapa of acervo.mapas)
        for (const caso of mapa.casos)
          caso.versao = createHash("sha256")
            .update(
              JSON.stringify({ fatos: caso.fatos, quesitos: caso.quesitos }),
            )
            .digest("hex");
      return (
        "export const demonstracao = " +
        demonstracao +
        ";\nexport const acervo = " +
        JSON.stringify(acervo) +
        ";"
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

export default defineConfig(({ mode }) => ({
  plugins: [pluginAcervo(mode === "demonstracao")],
}));
