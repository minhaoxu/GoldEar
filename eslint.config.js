import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: ["**/dist/**", "**/coverage/**", "**/playwright-report/**", "**/test-results/**", "apps/wechat-mini/miniprogram/shared-generated/**"],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
  },
  {
    files: ["**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    },
  },
  {
    files: ["apps/wechat-mini/miniprogram/**/*.ts"],
    languageOptions: {
      globals: {
        App: "readonly",
        Component: "readonly",
        Page: "readonly",
        wx: "readonly",
      },
    },
  }
);

