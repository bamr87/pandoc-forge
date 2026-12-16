# tests/ — golden tests

> Input/output pairs run against the real pandoc. They skip when pandoc is absent (every developer machine in the fleet) and are required in CI (`PANDOC_REQUIRED=1`).

Layout and the case format land with the first implementation PR. Unit tests live beside the code they test (`packages/*/src/**/*.test.ts`) and run without pandoc.
