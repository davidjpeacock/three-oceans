import type { ValidationProblem } from "../../schema/scenario";
import type { Messages } from "./messages";

function param(
  problem: ValidationProblem,
  key: string,
): string {
  return String(problem.params?.[key] ?? "");
}

/**
 * Translate a schema or validation problem at the presentation boundary. The
 * canonical English message remains the fallback for any issue without a code.
 */
export function problemDetail(
  problem: ValidationProblem,
  messages: Messages,
): string {
  const copy = messages.validation.problems;
  switch (problem.code) {
    case "duplicateId":
      return copy.duplicateId(param(problem, "id"));
    case "unknownAccount":
      return copy.unknownAccount(param(problem, "id"));
    case "unknownLoan":
      return copy.unknownLoan(param(problem, "id"));
    case "planEnd":
      return copy.planEnd;
    case "liraUnlockNoAccount":
      return copy.liraUnlockNoAccount;
    case "liraUnlockCap":
      return copy.liraUnlockCap(
        param(problem, "jurisdiction"),
        Number(problem.params?.["percent"] ?? 0),
        Number(problem.params?.["age"] ?? 0),
      );
    case "invalidType":
      return messages.validation.invalidType;
    case "invalidValue":
      return messages.validation.invalidValue;
    case "tooSmall":
      return copy.tooSmall(param(problem, "minimum"));
    case "tooBig":
      return copy.tooBig(param(problem, "maximum"));
    case "formatDate":
      return copy.formatDate;
    case "formatMonth":
      return copy.formatMonth;
    case "formatTimestamp":
      return copy.formatTimestamp;
    case "unrecognizedKeys":
      return copy.unrecognizedKeys(param(problem, "keys"));
    default:
      return problem.message;
  }
}
