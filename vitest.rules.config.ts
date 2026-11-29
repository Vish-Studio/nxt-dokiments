import { defineConfig } from "vitest/config";

// Firebase security-rules tests (Firestore and Storage). They need the
// emulators, so they are kept out of the default `vitest run` and run through
// `npm run test:rules`.
export default defineConfig({
  test: {
    environment: "node",
    hookTimeout: 30_000,
    include: [
      "tests/firestore-rules/**/*.test.ts",
      "tests/storage-rules/**/*.test.ts",
    ],
    name: "rules",
    testTimeout: 30_000,
  },
});
