import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

import { ABOUT_PAGE, buildAboutArtifacts } from "./scripts/about.ts";
import { LEGAL_ASSETS, LEGAL_PAGES, buildLegalArtifacts } from "./scripts/legal.ts";

function allArtifacts() {
  return [...buildLegalArtifacts(process.cwd()), ...buildAboutArtifacts(process.cwd())];
}

/**
 * Emits the generated legal and model-scope pages plus the canonical legal
 * files into `dist/`, and serves the same pages from the dev server. Keeping
 * this in the build means the deployed artifact always matches the repository
 * copies.
 */
function siteArtifacts(): Plugin {
  return {
    name: "three-oceans-site-artifacts",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const path = (request.url ?? "").split("?")[0] ?? "";
        const page =
          LEGAL_PAGES.find((entry) => path.endsWith(`/${entry.output}`)) ??
          (path.endsWith(`/${ABOUT_PAGE.output}`) ? ABOUT_PAGE : undefined);
        const asset = page
          ? undefined
          : LEGAL_ASSETS.find((entry) => path.endsWith(`/${entry.output}`));

        if (!page && !asset) {
          next();
          return;
        }

        const artifact = allArtifacts().find(
          (entry) => entry.path === (page?.output ?? asset?.output),
        );
        if (!artifact) {
          next();
          return;
        }

        response.setHeader(
          "Content-Type",
          page
            ? "text/html; charset=utf-8"
            : artifact.path.endsWith(".md")
              ? "text/markdown; charset=utf-8"
              : "text/plain; charset=utf-8",
        );
        response.end(artifact.contents);
      });
    },
    generateBundle() {
      for (const artifact of allArtifacts()) {
        this.emitFile({
          type: "asset",
          fileName: artifact.path,
          source: artifact.contents,
        });
      }
    },
  };
}

export default defineConfig({
  base: "/",
  plugins: [react(), siteArtifacts()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}", "test/**/*.test.{ts,tsx}"],
    exclude: ["**/node_modules/**", "**/dist/**"],
    css: true,
  },
});
