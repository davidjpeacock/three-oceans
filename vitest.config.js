import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["test/**/*.test.js"],
    testTimeout: 60000,
    hookTimeout: 60000,
    // Use forked workers so process.env.TZ is isolated and deterministic.
    pool: "forks",
    env: {
      TZ: "America/Toronto"
    }
  }
});
