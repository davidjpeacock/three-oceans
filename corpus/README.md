# Frozen parity corpus

This directory is the numeric bridge for the TypeScript engine. It was captured
once, in Phase 0, from the final Google Sheets implementation at tag
`sheets-final` (version `0.8.2`). It is retained through Phase 5 as the
regression bridge and removed in Phase 6, now that the mathematical proof suite
is independent and green without it.

The extractor and the `.gs` engine that produced it were deleted in Phase 1.
They remain recoverable from git tag `sheets-final`; this directory is the
runtime evidence that survives until Phase 6.

## Why it exists

The pivot replaced the Google Sheets engine with a pure TypeScript engine. The
corpus proves that the replacement produces the same numbers across 325
scenarios. A mismatch is a stop condition: fix the engine, not the corpus.

## Layout

| Path | Contents |
| :--- | :--- |
| `manifest.json` | Provenance, counts, and the case index. |
| `cases/full/<id>.json` | Seven representative cases with full labelled rows, intended for human-readable diffs. |
| `digests.json` | The remaining cases: full inputs plus one 16-hex-character SHA-256 digest per row and the column-id set used to hash it. |
| `known-deviations.json` | Old behaviour that is deliberately not matched, plus the parity exclusion list. |

## Inputs

Each case stores a complete scenario in the v1 schema plus a `today` value.
`today` is a model parameter, not persisted scenario state.

Every account input carries an explicit `type`. The Phase 0 extractor verified
that the old engine inferred the same wrapper before writing the case, so the
frozen inputs carry no free-text keyword inference.

## Outputs

Outputs are keyed by stable column ids, never by row or column position:

- `account.<accountId>.…` for account values, with `.locked` / `.unlocked`
  qualifiers on split LIRAs;
- `pension.…`, `gov.…`, and `summary.…` for drawdown aggregates;
- `portfolio.…` for projection totals;
- `debt.<loanId>.…` and `debtBaseline.<loanId>.…` for debt simulation rows;
- `timeline.year` and `timeline.age` as row keys.

Full cases store each row's values. Digest cases store `{ rowKey, hash }`,
where the hash is SHA-256 of the canonical JSON of the labelled value object.
Canonical JSON sorts keys and rounds numbers to six decimal places. Six fixed
decimal places removes floating-point last-bit and cancellation noise without
hiding a behavioural change.

Digest cases also store the column-id set for each section. The parity harness
hashes only those keys, so the engine may add columns without invalidating the
frozen digests. Full cases ignore extra engine columns for the same reason.

## Running the corpus

The corpus is exercised by the normal test suite through Phase 5:

```bash
npm test
npm run test:parity
```

There is deliberately no regeneration command. New cases may only be added by a
reviewed commit; existing values must never be re-blessed.

Phase 4 replaced corpus-as-oracle with mathematical tests. The proof suite is
independent and green without this directory. Phase 6 deletes this directory,
the parity harness, and all references after the Phase 5 release has been
verified with the bridge still present.

## Known deviations

`known-deviations.json` records old behaviour that is intentionally not
reproduced. `parityExclusions` names frozen cases that cannot be compared
without preserving an extractor artifact; those cases keep their original
inputs and outputs unchanged and are skipped explicitly by the parity harness.

## Rules

1. **A mismatch is a stop condition.** Do not adjust the corpus to make a test
   pass.
2. **Never re-bless an existing value.**
3. **Record genuine old bugs** in `known-deviations.json` with the corrected
   behaviour and a regression test.
4. **Keep the label space stable.** Column ids are the contract between output
   shape changes.
5. **The corpus stays in CI through Phase 5.** It is the numeric regression
   bridge through the release; Phase 6 removes it.
