// https://docs.expo.dev/develop/unit-testing/
/** @type {import('jest').Config} */
module.exports = {
  preset: "jest-expo",
  setupFiles: ["<rootDir>/jest.setup.ts"],
  testPathIgnorePatterns: ["/node_modules/", "/android/", "/ios/", "/dist/"],
  // Tests live next to the code (`foo.test.ts`), never inside src/app:
  // every file there is a route.
  testMatch: ["<rootDir>/src/**/*.test.{ts,tsx}"],
  // jest-expo's list plus packages that ship untranspiled ESM.
  transformIgnorePatterns: [
    "/node_modules/(?!(.pnpm|react-native|@react-native|@react-native-community|expo|@expo|@legendapp)(/|-|@))",
    "/node_modules/react-native-reanimated/plugin/",
    "/node_modules/@react-native/babel-preset/",
  ],
};
