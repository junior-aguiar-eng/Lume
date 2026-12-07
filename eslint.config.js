import js from "@eslint/js";
export default [
  {
    ignores: [
      "dist/**",
      "dist-demonstracao/**",
      "dist-subdiretorio/**",
      "dist-cloud/**",
      "coverage/**",
      "test-results/**",
      "playwright-report/**",
    ],
  },
  js.configs.recommended,
  {
    files: ["test/**/*.mjs"],
    languageOptions: {
      globals: { URL: "readonly", structuredClone: "readonly" },
    },
  },
  { rules: { eqeqeq: "error", "no-var": "error", "prefer-const": "error" } },
  {
    files: ["src/app.js", "src/app/**/*.js"],
    languageOptions: {
      globals: {
        document: "readonly",
        console: "readonly",
        setInterval: "readonly",
      },
    },
  },
  {
    files: ["playwright.config.js"],
    languageOptions: { globals: { process: "readonly" } },
  },
  {
    files: ["src/dominio/**"],
    rules: {
      "no-restricted-imports": ["error", { patterns: ["../**", "idb-keyval"] }],
    },
  },
];
