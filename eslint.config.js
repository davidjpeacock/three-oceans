import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import globals from "globals";
import tseslint from "typescript-eslint";

const legacyPaths = [
  "coverage",
  "dist",
  "node_modules",
  "playwright-report",
  "test-results",
  "corpus/**/*.mjs",
  "scripts",
  "src/**/*.gs",
  "test/characterization",
  "test/contract",
  "test/fixtures",
  "test/gas",
  "test/golden",
  "test/harness",
  "test/property/**/*.js",
  "test/repo",
  "test/specification/**/*.js",
];

export default tseslint.config(
  { ignores: legacyPaths },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2022,
      globals: { ...globals.browser, ...globals.node },
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": [
        "warn",
        { allowConstantExport: true }
      ],
    },
  },
  {
    // Dependency rule (§4.1): the model is pure. It may not import the UI,
    // IO, or schema layers, and it may not read the wall clock or the DOM.
    files: ["src/model/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/ui/**", "**/io/**", "**/schema/**"],
              message:
                "src/model must stay pure: import only model code or schema types.",
              allowTypeImports: true,
            },
          ],
        },
      ],
      "no-restricted-globals": [
        "error",
        "document",
        "window",
        "localStorage",
        "sessionStorage",
        "navigator",
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector: "NewExpression[callee.name='Date']",
          message:
            "src/model must not read the wall clock. Pass `today` as a parameter.",
        },
        {
          selector: "MemberExpression[object.name='Date'][property.name='now']",
          message:
            "src/model must not read the wall clock. Pass `today` as a parameter.",
        },
      ],
    },
  },
);
