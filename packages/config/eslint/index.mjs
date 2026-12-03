// Shared ESLint flat config for the PICKUPLY monorepo.
// Apps can append framework-specific configs (React, React Native, NestJS) in later phases.
import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/** Paths that are never linted. */
export const ignores = [
  '**/node_modules/**',
  '**/dist/**',
  '**/build/**',
  '**/coverage/**',
  '**/.expo/**',
  '**/.expo-export/**',
  '**/test-results/**',
  '**/playwright-report/**',
  '**/.turbo/**',
  '**/android/**',
  '**/ios/**',
  '**/generated/**',
  '**/*.d.ts',
];

/**
 * Base config: JS recommended rules everywhere, type-aware TypeScript rules on .ts/.tsx files.
 * @param {{ tsconfigRootDir: string }} options
 */
export function pickuplyConfig({ tsconfigRootDir }) {
  return defineConfig(
    { ignores },
    js.configs.recommended,
    {
      languageOptions: {
        ecmaVersion: 2023,
        sourceType: 'module',
        globals: { ...globals.node },
      },
    },
    {
      files: ['**/*.{ts,tsx,mts,cts}'],
      extends: [tseslint.configs.strictTypeChecked, tseslint.configs.stylisticTypeChecked],
      languageOptions: {
        parserOptions: {
          projectService: true,
          tsconfigRootDir,
        },
      },
      rules: {
        '@typescript-eslint/consistent-type-imports': [
          'error',
          { fixStyle: 'inline-type-imports' },
        ],
        '@typescript-eslint/no-unused-vars': [
          'error',
          { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
        ],
        '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
        'no-console': ['warn', { allow: ['warn', 'error'] }],
        eqeqeq: ['error', 'always'],
        // NestJS modules are empty classes carrying a decorator.
        '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }],
      },
    },
    {
      // Tests read untyped HTTP response bodies (supertest) and build fixtures freely.
      files: ['**/test/**/*.ts', '**/*.spec.ts', '**/*.test.ts', '**/*.e2e-spec.ts'],
      rules: {
        '@typescript-eslint/no-unsafe-assignment': 'off',
        '@typescript-eslint/no-unsafe-member-access': 'off',
        '@typescript-eslint/no-unsafe-call': 'off',
        '@typescript-eslint/no-unsafe-argument': 'off',
        '@typescript-eslint/no-unsafe-return': 'off',
        '@typescript-eslint/no-non-null-assertion': 'off',
      },
    },
    // Must stay last: turns off stylistic rules that conflict with Prettier.
    prettier,
  );
}
