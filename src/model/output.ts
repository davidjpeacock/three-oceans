/**
 * The parity output contract shared by the TypeScript engine and the frozen
 * corpus harness. The engine returns rows keyed by stable column ids; nothing
 * here knows about rendered grid positions.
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

export type ModelOutput = {
  readonly projection: {
    readonly rows: readonly MonthlyOutputRow[];
  };
  readonly drawdown: {
    readonly rows: readonly AnnualOutputRow[];
  };
  readonly debt: {
    readonly rows: readonly MonthlyOutputRow[];
    readonly baselineRows: readonly MonthlyOutputRow[];
  };
  readonly scalars: Readonly<Record<string, OutputValue>>;
};
