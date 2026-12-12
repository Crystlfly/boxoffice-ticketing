import { defineConfig } from "vitest/config";
import dotenv from "dotenv";

dotenv.config({ path: ".env.test" });

export default defineConfig({
  test: {
    environment: "node",
    globalSetup: ["./tests/globalSetup.ts"],
    fileParallelism: false,
    testTimeout: 20000,
    hookTimeout: 20000,
    env: {
      DATABASE_URL: process.env["DATABASE_URL"] ?? "file:./test.db",
      JWT_SECRET: process.env["JWT_SECRET"] ?? "test-jwt-secret",
    },
  },
});
