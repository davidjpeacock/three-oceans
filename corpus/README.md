# Frozen parity corpus

This directory is the replacement for the live Google Sheets oracle. It was
generated once, in Phase 0, from the final Sheets implementation (tag
`sheets-final`, version `0.8.2`). It is permanent: later phases may add cases by
an explicit reviewed commit, but they must never regenerate or "re-bless" the
existing values from new code.

## Why it exists

The pivot deletes the `.gs` engine in Phase 1. Before that happens, the old
engine emits this corpus so the TypeScript rebuild can be proved numerically
equivalent. A mismatch is a stop condition: investigate it before proceeding.
A genuinely wrong old value belongs in `known-deviations.json`, with a
regression test for the corrected behaviour.

## Generation

```bash
npm run corpus:extract   # regenerate from the frozen v0.8.2 engine
npm run corpus:check     # verify the committed corpus is reproducible
```

The extractor is `corpus/extraction/extract.mjs`. It loads the old `.gs` files in
a Node `vm` context with a fixed `America/Toronto` clock and a deterministic
seed (`20261203`). It is committed with the corpus as provenance and is deleted
together with the `.gs` sources in Phase 1.

## Layout

| Path | Contents |
| :--- | :--- |
| `manifest.json` | Provenance, counts, and the case index. |
| `cases/full/<id>.json` | Seven representative cases with full labelled rows. Intended for human-readable diffs. |
| `digests.json` | The remaining cases: full inputs plus one 16-hex-character SHA-256 digest per row. |
| `known-deviations.json` | Old behaviour that is deliberately not matched, and why. |
| `extraction/extract.mjs` | The temporary extractor. Delete in Phase 1. |

## Inputs

Each case stores a complete scenario in the v1 scenario shape, plus a `today`
value. `today` is a parameter of the model, not persisted scenario state.

The extractor records the wrapper it inferred for every account and writes the
explicit `type` into the stored input. Corpus inputs therefore carry no
free-text account-type inference. The old engine is fed a name that contains the
recorded type, so its inferred wrapper and the stored `type` are verified to
agree before any output is written.

## Outputs

Outputs are keyed by stable column ids, never by row or column position:

- `account.<accountId>.…` for account values;
- `pension.…`, `gov.…`, and `summary.…` for drawdown aggregates;
- `portfolio.…` for projection totals;
- `debt.<loanId>.…` and `debtBaseline.<loanId>.…` for debt simulation rows;
- `timeline.year` and `timeline.age` as row keys.

Full cases store each row's values. Digest cases store
`{ rowKey, hash }`, where the hash is SHA-256 of the canonical JSON of the
labelled value object. Canonical JSON sorts keys and rounds numbers to six
decimal places, which removes floating-point last-bit and cancellation noise
without hiding a behavioural change. Row keys are `YYYY-MM` for monthly rows and
a calendar year for drawdown rows.

Digest cases also store the column-id set for each section (`columns`). The
parity harness hashes only those keys, so a future engine may add columns
without invalidating the frozen digests. Full cases already carry their labels
inline and ignore extra engine columns for the same reason.

## Rules

1. **A mismatch is a stop condition.** Do not adjust the corpus to make a test
   pass.
2. **Never re-bless an existing value.** New cases may be added explicitly; old
   values stay fixed.
3. **Record genuine old bugs.** Put them in `known-deviations.json` with the
   corrected behaviour and a regression test. If a case cannot be matched
   because of a recorded extractor artifact, add it to `parityExclusions`
   there and keep its inputs and old outputs unchanged.
4. **Keep the corpus label space stable.** Column ids are the contract between
   output-shape changes.
5. **The corpus stays in CI permanently.** It costs seconds to run and is the
   numeric definition of "the rebuild is correct".
