import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: { env: { PGLITE_DIR: "memory://" }, testTimeout: 30000, hookTimeout: 60000, maxWorkers: 2 },
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
});
