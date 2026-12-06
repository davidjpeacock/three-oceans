import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

/**
 * The proof gate. It runs the non-E2E suites in a dedicated job so the
 * mathematical proof suite has its own signal alongside the full `npm test`
 * gate.
 */
export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./test/setup.ts"],
    include: [
      "src/**/*.test.{ts,tsx}",
      "test/specification/**/*.test.ts",
      "test/property/**/*.test.ts",
      "test/proof/**/*.test.ts",
      "test/unit/**/*.test.ts",
    ],
    exclude: ["**/node_modules/**", "**/dist/**"],
    css: true,
  },
});
