// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    // push always stacks a new screen, so a double tap opens it twice. See
    // "Opening screens" in AGENTS.md.
    rules: {
      'no-restricted-properties': [
        'error',
        {
          object: 'router',
          property: 'push',
          message: 'Use <Link href asChild> or router.navigate: push opens the screen twice on a double tap (AGENTS.md, "Opening screens").',
        },
      ],
      // Haptics go through @/shared/haptics, which respects the user's setting.
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: 'expo-haptics', message: 'Use `haptics` from @/shared/haptics: it respects the user\'s setting.' }],
        },
      ],
    },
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
