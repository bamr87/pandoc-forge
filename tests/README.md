# tests/ — golden tests

> Input/output pairs run against the real pandoc. They skip when pandoc is absent (every developer machine in the fleet) and are required in CI (`PANDOC_REQUIRED=1`). Unit tests live beside the code they test (`packages/*/src/**/*.test.ts`) and run without pandoc.

## Layout

```
tests/golden/<case>/case.yml      description, input, args (relative to the case dir), expected (optional), also: [...]
tests/golden/<case>/input.md      the input (or a path into _fixtures/)
tests/golden/<case>/expected.*    the expected stdout, compared after whitespace normalisation
tests/golden/_fixtures/           shared inputs (directories starting with _ are not cases)
tests/golden/golden.test.ts       the runner (vitest, config vitest.golden.config.ts)
```

A case without `expected` only asserts exit code 0: that is how every bundled profile is proven to be a valid defaults file (`profile-*`). A case with `also:` runs extra argument sets against the same input.

## Commands

```bash
npm run test:golden                       # skips when pandoc is absent
PANDOC_REQUIRED=1 npm run test:golden     # CI: pandoc must be present
GOLDEN_UPDATE=1 npm run test:golden       # rewrite expected files from actual output, then review the diff
```

Normalisation: CRLF → LF, trailing whitespace stripped per line, runs of blank lines collapsed, leading/trailing blank lines trimmed. Nothing else; the point is that pandoc's output is stable for a given version, and the CI pandoc is the latest release.
