import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    globalSetup: ["./tests/global-setup.ts"],
    include: ["tests/**/*.test.ts"],
    // SQLite admite un solo escritor: corremos los archivos de test en serie.
    fileParallelism: false,
  },
});
