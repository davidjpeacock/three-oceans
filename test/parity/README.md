# Parity harness

This directory is the bridge between the frozen corpus and the TypeScript
engine. It is the first gate the rebuild must pass.

## What it does

- Loads `corpus/manifest.json`, the seven full cases, and the digest cases.
- Validates every corpus input against the v1 `Scenario` schema.
- Compares a `ModelOutput` from the engine against the frozen outputs:
  - **Full cases** compare labelled values directly.
  - **Digest cases** recompute each row's 16-hex SHA-256 and compare it with
    the stored hash.
  - **Scalars** compare by label.
- Ignores extra columns the new engine may add. Existing column ids are the
  contract; the corpus must not break when the output shape grows.

## The engine contract

`src/model/output.ts` defines `ModelOutput`:

```ts
type ModelOutput = {
  projection: { rows: MonthlyRow[] };
  drawdown: { rows: AnnualRow[] };
  debt: { rows: MonthlyRow[]; baselineRows: MonthlyRow[] };
  scalars: Record<string, number | string | boolean>;
};
```

A row is `{ ym: "2027-01", values: { "account.a_1.balance": 123.45 } }` or
`{ year: 2035, values: { … } }`. Nothing is positional.

Once the engine exists, a test wires it in. The projection, debt, and drawdown
parity tests do this directly:

```ts
const report = runParity((scenario, today) => buildModelOutput(scenario, today));
expect(report.failed, formatParityReport(report)).toBe(0);
```

While a slice is being built, `runParity` accepts a third argument to compare
only part of the frozen output:

```ts
runParity(projectionOnly, corpus, {
  sections: ["projection", "scalars"],
  scalarPrefixes: ["projection."],
});
```

The projection, debt, and drawdown slices match every corpus case except
`boundary-debt-targeted-missing`, which is a recorded extractor artifact; see
`corpus/known-deviations.json` and `parityExclusions`. That case is skipped
explicitly, not re-blessed.

## Canonicalisation

The harness uses the canonicalisation rule established by the Phase 0 extractor
(now deleted): sort keys, skip empty values, and round numbers to **six fixed
decimal places**. This is deliberately absolute rather than relative so
near-zero cancellation noise does not produce different hashes across V8
versions.

`fixtures/digest-row.json` is a real row from `random-0193`; it proves the
harness hashes a known value set exactly as the extractor did.

## Commands

```bash
npm run test:parity   # only this suite
npm test              # the full suite
```

The parity suite is a regression bridge through Phase 5. A mismatch is a stop
condition: investigate the engine, not the corpus. Never regenerate or
"re-bless" an existing case. Phase 6 removes the corpus and this harness now
that the mathematical proof suite is independent and green without it.
