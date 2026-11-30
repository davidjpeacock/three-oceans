import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const GOLDEN_DIR = path.resolve(HERE, "../golden");

export function normalize(value) {
  if (value === undefined || value === null) return null;

  if (value instanceof Date) return value.toISOString();

  if (typeof value === "number") {
    if (Number.isNaN(value)) return "NaN";
    if (value === Infinity) return "Infinity";
    if (value === -Infinity) return "-Infinity";
    // Keep floating-point noise out of golden diffs without hiding real changes.
    return Number(value.toFixed(6));
  }

  if (Array.isArray(value)) return value.map(normalize);

  if (typeof value === "object") {
    const result = {};
    Object.keys(value)
      .sort()
      .forEach((key) => {
        result[key] = normalize(value[key]);
      });
    return result;
  }

  return value;
}

export function goldenPath(name) {
  return path.join(GOLDEN_DIR, `${name}.json`);
}

export function readGolden(name) {
  const file = goldenPath(name);
  if (!fs.existsSync(file)) {
    throw new Error(
      `Missing golden "${file}". Run "npm run test:update-goldens" to create it, then review the diff.`
    );
  }
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

export function writeGolden(name, value) {
  const file = goldenPath(name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(normalize(value), null, 2)}\n`, "utf8");
}

export function shouldUpdateGoldens() {
  return process.env.UPDATE_GOLDENS === "1";
}
