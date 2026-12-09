export type AppView = "gallery" | "editor" | "results";

export type ViewHistoryState = {
  readonly view: AppView;
  readonly sampleId: string | null;
};
