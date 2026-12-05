import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

/**
 * The Phase 4 proof gate. It runs every non-corpus test so the proof suite can
 * be shown to pass without the frozen parity corpus. The normal `npm test`
 * still runs parity through `vite.config.ts`.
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
    exclude: [
      "**/node_modules/**",
      "**/dist/**",
      "test/parity/**",
      "test/unit/corpus-inputs.test.ts",
    ],
    css: true,
  },
});
