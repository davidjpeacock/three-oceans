export const PLAN_STORAGE_KEY = "three-oceans.plan.v1";
export const ORIENTATION_STORAGE_KEY = "three-oceans.orientation.v1";

export type StoredFileAction = "exported" | "imported";

export type StoredOrientation = {
  readonly storageVersion: 1;
  readonly dismissedAt: string;
};

export type StoredPlan = {
  readonly storageVersion: 1;
  readonly savedAt: string;
  readonly draft: unknown;
  readonly lastFileAt: string | null;
  readonly lastFileAction: StoredFileAction | null;
};

export type StorageErrorCode =
  | "unavailable"
  | "unavailableOrFull"
  | "saveUnavailable"
  | "invalidJson"
  | "damaged";

export type ReadPlanResult =
  | { readonly status: "empty" }
  | { readonly status: "ok"; readonly plan: StoredPlan }
  | {
      readonly status: "unavailable";
      readonly code: StorageErrorCode;
      readonly message: string;
    }
  | {
      readonly status: "error";
      readonly code: StorageErrorCode;
      readonly message: string;
    };

export type WritePlanResult =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly code: StorageErrorCode;
      readonly message: string;
    };

function browserStorage(): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function asStorage(storage?: Storage | null): Storage | null {
  return storage === undefined ? browserStorage() : storage;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStoredPlan(value: unknown): value is StoredPlan {
  if (!isRecord(value)) return false;
  if (value["storageVersion"] !== 1) return false;
  if (typeof value["savedAt"] !== "string") return false;
  if (!("draft" in value)) return false;

  const lastFileAt = value["lastFileAt"];
  if (lastFileAt !== null && typeof lastFileAt !== "string") return false;

  const lastFileAction = value["lastFileAction"];
  if (
    lastFileAction !== null &&
    lastFileAction !== "exported" &&
    lastFileAction !== "imported"
  ) {
    return false;
  }

  return true;
}

function isStoredOrientation(value: unknown): value is StoredOrientation {
  return (
    isRecord(value) &&
    value["storageVersion"] === 1 &&
    typeof value["dismissedAt"] === "string"
  );
}

/**
 * The orientation preference is separate from the plan envelope. A damaged or
 * unavailable preference is treated as "not dismissed" so the explanation can
 * still appear; it is never a plan error.
 */
export function readOrientationDismissed(
  storage?: Storage | null,
): boolean {
  const target = asStorage(storage);
  if (!target) return false;

  let raw: string | null;
  try {
    raw = target.getItem(ORIENTATION_STORAGE_KEY);
  } catch {
    return false;
  }
  if (raw === null) return false;

  try {
    return isStoredOrientation(JSON.parse(raw));
  } catch {
    return false;
  }
}

export function writeOrientationDismissed(
  dismissedAt: string,
  storage?: Storage | null,
): WritePlanResult {
  const target = asStorage(storage);
  if (!target) {
    return {
      ok: false,
      code: "unavailable",
      message: "Browser storage is unavailable.",
    };
  }

  const preference: StoredOrientation = {
    storageVersion: 1,
    dismissedAt,
  };

  try {
    target.setItem(ORIENTATION_STORAGE_KEY, JSON.stringify(preference));
    return { ok: true };
  } catch {
    return {
      ok: false,
      code: "unavailableOrFull",
      message: "Browser storage is unavailable or full.",
    };
  }
}

export function clearOrientationDismissed(storage?: Storage | null): void {
  const target = asStorage(storage);
  if (!target) return;
  try {
    target.removeItem(ORIENTATION_STORAGE_KEY);
  } catch {
    // Storage can be unavailable; the panel falls back to its session state.
  }
}

export function readStoredPlan(storage?: Storage | null): ReadPlanResult {
  const target = asStorage(storage);
  if (!target) {
    return {
      status: "unavailable",
      code: "unavailable",
      message: "Browser storage is unavailable.",
    };
  }

  let raw: string | null;
  try {
    raw = target.getItem(PLAN_STORAGE_KEY);
  } catch {
    return {
      status: "unavailable",
      code: "unavailable",
      message: "Browser storage is unavailable.",
    };
  }

  if (raw === null) return { status: "empty" };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {
      status: "error",
      code: "invalidJson",
      message: "The saved draft is not valid JSON.",
    };
  }

  if (!isStoredPlan(parsed)) {
    return {
      status: "error",
      code: "damaged",
      message:
        "The saved draft is damaged or uses an unknown storage version.",
    };
  }

  return { status: "ok", plan: parsed };
}

export function writeStoredPlan(
  input: {
    readonly draft: unknown;
    readonly lastFileAt: string | null;
    readonly lastFileAction: StoredFileAction | null;
    readonly savedAt: string;
  },
  storage?: Storage | null,
): WritePlanResult {
  const target = asStorage(storage);
  if (!target) {
    return {
      ok: false,
      code: "unavailable",
      message: "Browser storage is unavailable.",
    };
  }

  const plan: StoredPlan = {
    storageVersion: 1,
    savedAt: input.savedAt,
    draft: input.draft,
    lastFileAt: input.lastFileAt,
    lastFileAction: input.lastFileAction,
  };

  try {
    target.setItem(PLAN_STORAGE_KEY, JSON.stringify(plan));
    return { ok: true };
  } catch {
    return {
      ok: false,
      code: "saveUnavailable",
      message:
        "Browser storage is unavailable or full. Download the JSON file to save this plan.",
    };
  }
}

export function clearStoredPlan(storage?: Storage | null): void {
  const target = asStorage(storage);
  if (!target) return;
  try {
    target.removeItem(PLAN_STORAGE_KEY);
  } catch {
    // Storage can be unavailable in private modes. The in-memory plan remains.
  }
}
