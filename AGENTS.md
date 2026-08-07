# AGENTS.md

Guidance for coding agents working in this repo.

## What this is

A `create-*` CLI that scaffolds a Vue + Tailwind + shadcn-vue project by
running the official [shadcn-vue Vite install](https://www.shadcn-vue.com/docs/installation/vite)
steps in sequence. Zero runtime dependencies, ESM, Node >= 18.

## Layout

- `lib.js` — **all pure logic**: arg parsing, package-manager detection,
  tsconfig/jsonc patching, config strings. No side effects, no I/O.
- `index.js` — orchestration only: spawns commands, reads/writes files, wires
  `lib.js` together. The 5 numbered steps map to the brief.
- `lib.test.js` — vitest unit tests, all against `lib.js`.
- `vitest.config.js` — wipes `./tmp/test` before every run.
- `project-brief.md` — original spec. Source of truth for behaviour.

## Rules

- **Keep logic in `lib.js` and test it there.** `index.js` stays a thin shell
  so the testable parts need no process spawning. New non-trivial logic → a
  pure function in `lib.js` + a test.
- Don't add runtime dependencies. A few lines beats a package here.
- Don't add a build step — npm ships the two files as-is (see `files` in
  `package.json`). Bundling buys nothing with zero deps.
- Support all package managers via `detectPackageManager`; don't hardcode pnpm.

## Commands

```bash
npm install
npm test        # vitest run
node index.js --verbose --cwd ./tmp/test <name>   # manual smoke test
```

Test/scratch output goes under `./tmp/` (gitignored).

## Gotchas

- `create-vue` must run **from `--cwd` with the bare project name** — passing a
  nested path makes it derive an escaped package name.
- The `@/*` alias only works with TypeScript, so it requires `--vue-ts`.
