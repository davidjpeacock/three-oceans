import { validateRelease } from "./release-validation.js";

try {
  const version = validateRelease();
  console.log(`Release validation passed for v${version}.`);
} catch (error) {
  console.error(`Release validation failed: ${error.message}`);
  process.exit(1);
}
