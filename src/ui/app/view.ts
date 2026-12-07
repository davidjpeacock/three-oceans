export type AppView = "gallery" | "editor" | "results" | "about";

export type ViewHistoryState = {
  readonly view: AppView;
  readonly sampleId: string | null;
};
