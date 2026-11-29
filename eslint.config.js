// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    // Lazy translations: Expo's Metro doesn't inline requires, so an `import`
    // would build every language and namespace at startup. Only these files
    // may `require()` source modules.
    files: ['src/shared/i18n/i18n-store.ts', 'src/shared/i18n/locales/*/index.ts'],
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
]);
