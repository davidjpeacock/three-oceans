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
    case "unknownOwner":
      return copy.unknownOwner(param(problem, "id"));
    case "unknownContributor":
      return copy.unknownContributor(param(problem, "id"));
    case "unknownSplitPerson":
      return copy.unknownSplitPerson;
    case "survivorRequired":
      return copy.survivorRequired;
    case "survivorWithoutPartner":
      return copy.survivorWithoutPartner;
    case "survivorPercentReview":
      return copy.survivorPercentReview;
    case "cppDisabilityOverlap":
      return copy.cppDisabilityOverlap;
    case "rdspBasisExceedsBalance":
      return copy.rdspBasisExceedsBalance;
    case "supportEndAge":
      return copy.supportEndAge;
    case "rdspGrantLimit":
      return copy.rdspGrantLimit;
    case "rdspBondLimit":
      return copy.rdspBondLimit;
    case "unknownAccount":
      return copy.unknownAccount(param(problem, "id"));
    case "unknownLoan":
      return copy.unknownLoan(param(problem, "id"));
    case "rolloverLockedAccount":
      return copy.rolloverLockedAccount(param(problem, "name"));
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
    case "unknownTransferAccount":
      return copy.unknownTransferAccount(param(problem, "id"));
    case "unknownHomeAccount":
      return copy.unknownHomeAccount(param(problem, "id"));
    case "homeAccountType":
      return copy.homeAccountType(
        param(problem, "program"),
        param(problem, "type"),
      );
    case "homeRepaymentAccount":
      return copy.homeRepaymentAccount(param(problem, "type"));
    case "transferDirection":
      return copy.transferDirection(
        param(problem, "from"),
        param(problem, "to"),
      );
    case "fhsaOpenedOn":
      return copy.fhsaOpenedOn(
        param(problem, "minimum"),
        Number(problem.params?.["age"] ?? 0),
      );
    case "hbpAge":
      return copy.hbpAge(Number(problem.params?.["age"] ?? 0));
    case "rrspConversionAge":
      return copy.rrspConversionAge(
        Number(problem.params?.["age"] ?? 0),
      );
    case "homeSourceBalance":
      return copy.homeSourceBalance(
        param(problem, "account"),
        param(problem, "date"),
        param(problem, "requested"),
        param(problem, "available"),
      );
    case "fhsaAtDrawdown":
      return copy.fhsaAtDrawdown(Number(problem.params?.["year"] ?? 0));
    case "fhsaAfterWithdrawal":
      return copy.fhsaAfterWithdrawal(
        Number(problem.params?.["year"] ?? 0),
        Number(problem.params?.["deadline"] ?? 0),
      );
    case "homeDate":
      return copy.homeDate(param(problem, "date"));
    case "homeModeConflict":
      return copy.homeModeConflict(param(problem, "id"));
    case "homeBeforeDrawdown":
      return copy.homeBeforeDrawdown(Number(problem.params?.["year"] ?? 0));
    case "homeRetired":
      return copy.homeRetired;
    case "eventOutsideProjection":
      return copy.eventOutsideProjection(param(problem, "date"));
    case "lumpSumOutsideSimulation":
      return copy.lumpSumOutsideSimulation(param(problem, "date"));
    case "expenseOutsideDrawdown":
      return copy.expenseOutsideDrawdown(param(problem, "date"));
    case "dcPercentWithoutEarnings":
      return copy.dcPercentWithoutEarnings;
    case "loanTermTooLong":
      return copy.loanTermTooLong;
    case "loanPaymentTooLow":
      return copy.loanPaymentTooLow;
    default:
      return problem.message;
  }
}
