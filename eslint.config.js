import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import { reactRefresh } from 'eslint-plugin-react-refresh';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig([
  globalIgnores(['legacy/', '**/dist/', '**/coverage/', '.claude/', '.playwright-mcp/', 'backup/']),
  js.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.recommended, reactHooks.configs.flat.recommended, reactRefresh.configs.vite()],
    languageOptions: { globals: globals.browser },
    rules: {
      'no-console': 'warn',
      'react-hooks/exhaustive-deps': 'error',
    },
  },
  {
    // Компоненты shadcn экспортируют варианты стилей рядом с компонентом
    files: ['packages/ui/src/components/**'],
    rules: { 'react-refresh/only-export-components': 'off' },
  },
  {
    files: ['*.config.{js,ts}', '**/*.config.{js,ts}', '**/scripts/**'],
    languageOptions: { globals: globals.node },
  },
]);
