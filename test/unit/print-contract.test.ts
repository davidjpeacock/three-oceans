// @vitest-environment node

import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const ROOT = path.resolve(import.meta.dirname, "../..");
const PRINT_CONTRACT = path.join(ROOT, "src/ui/print/print.css");
const FRAGMENTATION =
  /(?:^|[\s;])(-webkit-)?(?:break-(?:before|after|inside)|page-break-(?:before|after|inside)|box-decoration-break)\s*:/;

function sourceFiles(directory: string, extension: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const full = path.join(directory, entry);
    if (statSync(full).isDirectory()) return sourceFiles(full, extension);
    return full.endsWith(extension) ? [full] : [];
  });
}

describe("print contract", () => {
  it("keeps fragmentation declarations in the shared print stylesheet", () => {
    const offenders = sourceFiles(path.join(ROOT, "src"), ".css")
      .filter((file) => file !== PRINT_CONTRACT)
      .filter((file) => FRAGMENTATION.test(readFileSync(file, "utf8")))
      .map((file) => path.relative(ROOT, file));

    expect(offenders).toEqual([]);
  });

  it("keeps raw paper dimensions out of chart components", () => {
    const offenders = sourceFiles(
      path.join(ROOT, "src/ui/timeline"),
      ".tsx",
    )
      .filter((file) => /print(?:Width|Height)/.test(readFileSync(file, "utf8")))
      .map((file) => path.relative(ROOT, file));

    expect(offenders).toEqual([]);
  });
});
