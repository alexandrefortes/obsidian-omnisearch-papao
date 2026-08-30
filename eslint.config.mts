import js from '@eslint/js'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import { defineConfig } from 'eslint/config'
import obsidianmd from 'eslint-plugin-obsidianmd'

export default defineConfig([
  {
    ignores: ['coverage/**', 'dist/**', 'node_modules/**'],
  },
  {
    files: ['**/*.{js,mjs,cjs,ts,mts,cts}'],
    plugins: { js },
    extends: ['js/recommended'],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
  },
  {
    files: ['**/*.js'],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node, ...globals.commonjs },
    },
  },
  {
    files: ['**/*.{ts,mts,cts}'],
    extends: [
      ...obsidianmd.configs.recommended,
      ...tseslint.configs.recommended,
    ],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        project: './tsconfig.json',
      },
      globals: { ...globals.browser, ...globals.node, ...globals.jest },
    },
    rules: {
      // MiniSearch, Obsidian metadata and the legacy event bus expose dynamic
      // objects. TypeScript still checks the surrounding contracts; forcing a
      // wholesale type rewrite here would create more regression risk.
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unnecessary-type-assertion': 'warn',
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      // The large Unicode separator regex intentionally retains explicit
      // escapes to make character-class boundaries reviewable.
      'no-useless-escape': 'off',
      'obsidianmd/no-static-styles-assignment': 'error',
      'obsidianmd/rule-custom-message': 'warn',
      'obsidianmd/settings-tab/no-manual-html-headings': 'error',
      // Preserve upstream UI wording. These rules are release style, not
      // correctness or security barriers.
      'obsidianmd/ui/sentence-case': 'off',
      'obsidianmd/prefer-create-el': 'off',
      'obsidianmd/prefer-window-timers': 'off',
      // Declarative settings require Obsidian 1.13+, while this fork supports
      // the verified 1.8.7 API floor.
      'obsidianmd/settings-tab/prefer-setting-definitions': 'off',
    },
  },
  {
    files: ['**/__tests__/**/*.{ts,mts,cts}'],
    rules: {
      '@typescript-eslint/unbound-method': 'off',
    },
  },
])
