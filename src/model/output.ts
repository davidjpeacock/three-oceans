/**
 * Output rows shared by the TypeScript engine and the results view. The engine
 * returns rows keyed by stable column ids; nothing here knows about rendered
 * grid positions.
 */
export type OutputValue = number | string | boolean;

export type MonthlyOutputRow = {
  readonly ym: string;
  readonly values: Readonly<Record<string, OutputValue>>;
};

export type AnnualOutputRow = {
  readonly year: number;
  readonly values: Readonly<Record<string, OutputValue>>;
};
