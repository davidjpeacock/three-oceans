import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "/three-oceans/",
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}", "test/**/*.test.{ts,tsx}"],
    exclude: [
      "**/node_modules/**",
      "**/dist/**",
      "test/characterization/**",
      "test/contract/**",
      "test/gas/**",
      "test/property/**",
      "test/repo/**",
      "test/specification/**",
    ],
    css: true,
  },
});
