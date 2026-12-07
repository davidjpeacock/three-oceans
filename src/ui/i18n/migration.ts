import type { ImportMigration } from "../../io/json";
import type { Messages } from "./messages";

export function migrationDetail(
  migration: ImportMigration,
  messages: Messages,
): string {
  const copy = messages.migration.problems;
  const version = Number(migration.params["version"] ?? 0);
  switch (migration.code) {
    case "notObject":
      return copy.notObject;
    case "missingVersion":
      return copy.missingVersion;
    case "futureVersion":
      return copy.futureVersion(
        version,
        Number(migration.params["app"] ?? 0),
      );
    case "noMigration":
      return copy.noMigration(version);
    case "notAdvanced":
      return copy.notAdvanced(version);
    case "unreadable":
      return copy.unreadable;
  }
}
