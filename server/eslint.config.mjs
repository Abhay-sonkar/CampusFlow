import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'node_modules', 'uploads'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  prettier,
  {
    rules: {
      // Mongo filters are built dynamically in many services; tighten this gradually
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      // Server logs go through the pino logger
      'no-console': 'error',
    },
  },
  { files: ['src/scripts/setRole.ts'], rules: { 'no-console': 'off' } }, // command-line output
  { files: ['jest.config.js'], languageOptions: { globals: globals.node, sourceType: 'commonjs' } },
  {
    files: ['load-tests/**/*.js'],
    languageOptions: { globals: { __ENV: 'readonly', __VU: 'readonly', __ITER: 'readonly' } },
  },
);
