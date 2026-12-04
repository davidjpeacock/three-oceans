export type AutosaveState =
  | { readonly status: "idle" }
  | { readonly status: "pending" }
  | { readonly status: "saved"; readonly at: string }
  | { readonly status: "error"; readonly message: string };

export type LastFileState = {
  readonly at: string;
  readonly action: "exported" | "imported";
} | null;
