# Post-mortem: a name in another letter case is not found (#23)

## Summary

`maw herdr work NWFTH-studio` answered "no checkout named", although the checkout `NWFTH-Studio` exists. Each verb had its own name lookup, and many of them compared with `===`. The verbs now share two helpers that accept any letter case. Issue #23, PR #24 (commit `1d35e29`), owner Gale.

## Symptom

```
maw herdr: no checkout named 'NWFTH-studio' under ghq — name it by org/repo (clones when missing):
  maw herdr work <org>/NWFTH-studio --dry
```

`hey`, `peek`, `a`, `wake`, `handover`, `break --into` and `restore` failed in the same way. `maw herdr work nwfth-software/nwfth-studio --dry` planned `ghq get`, a second clone.

## Root cause

`resolveTarget` (`src/cli/mod.target.mjs`) lower-cases both sides, so `resolve`, `kill` and `sleep` worked. The other verbs did not use it: `resolveRepo` (`mod.cmdWork.mjs`), `resolveAgent` (`mod.target.mjs`), `findSpace` (`mod.cmdHandover.mjs`), `pick` (`mod.cmdRestore.mjs`), `cmdBreak`, and `resolveSession` and `resolveOracle` (`index.mjs`). Each one had its own `===`, `startsWith` or `includes`. For `org/repo`, `resolveRepo` joined the typed text into a path. On a case-sensitive disk that path does not exist, so the verb planned a clone.

## Fix

`mod.target.mjs` exports `inAnyCase` (name tiers) and `sameNamed` (one whole name). A whole name as typed wins, then a whole name in another case, then a part of a name.

The first version of the fix tried any case inside each tier. Then `hey Neo` could reach the agent `neo` before the workspace `Neo`. The code review found that, and the order above is the correction.

## Why it slipped through

The smokes used only the exact case for these verbs. The one any-case test covered `resolve`, which was already correct.

## Validation

The commands of the report ran on the installed plugin on wind-wsl, and each one found `NWFTH-Studio`. The 79 smokes of `just serve bun-check` passed on the source and on the bundle. Federation addresses in another case have no test.

## Enforced by

`utils/smoke-work.mjs`, `smoke-target-grammar.mjs`, `smoke-attach-focus.mjs`, `smoke-handover.mjs`, `smoke-join-break-layout.mjs` and `smoke-restore.mjs`. All of these failed on the old code and pass on the fix. `smoke-attach-focus.mjs` was seen to fail on the first version of the fix, not on `771c641`.

A new verb with its own `===` lookup is not caught.

## Action items

None.
