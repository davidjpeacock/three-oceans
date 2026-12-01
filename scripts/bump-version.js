import { bumpProjectVersion } from "./release-validation.js";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const versionArg = args.find((arg) => !arg.startsWith("--"));

if (!versionArg) {
  console.error("Usage: npm run release:bump -- <x.y.z> [--dry-run]");
  process.exit(1);
}

try {
  const result = bumpProjectVersion(versionArg, { dryRun });

  console.log(
    `${dryRun ? "Would update" : "Updated"} ${result.files.length} files from ` +
      `${result.previousVersion} to ${result.version}:`
  );
  for (const file of result.files) console.log(`  ${file}`);

  if (dryRun) {
    console.log("\nDry run only. Re-run without --dry-run to write the changes.");
  } else {
    console.log(
      "\nNext: run npm test, then npm run validate:release, then create and push the tag."
    );
  }
} catch (error) {
  console.error(`Version bump failed: ${error.message}`);
  process.exit(1);
}
