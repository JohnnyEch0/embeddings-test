# AGENTS.md

## What this is

`md-embeddings` — a small CLI that creates **one embedding per markdown file**
via the ScaDS OpenAI-compatible API (`https://llm.scads.ai/v1`, model
`Qwen/Qwen3-Embedding-4B`). Given a folder, it recursively discovers `.md`
files, embeds them concurrently, and writes JSONL (`{"path": ..., "vector": [...]}`
per line). This is prototyping/scratch tooling for the broader
`dumb_connections` project (the Obsidian plugin lives in `../main/`).

```sh
pnpm install
export SCADSAI_API_KEY=...
pnpm embed -- <markdown-folder> [output.jsonl]
pnpm compare -- "<query>" <embeddings.jsonl> [topN]
```

## Layout

- `src/config.ts` — **all** tunables (base URL, model, dimensions, limits, exit codes)
- `src/discover.ts` — recursive file discovery
- `src/embed.ts` — API calls, oversize strategy, concurrency pool
- `src/jsonl.ts` — JSONL serialization/parsing, file I/O
- `src/similarity.ts` — cosine similarity, match ranking
- `src/compare.ts` — compare CLI wiring
- `src/index.ts` — CLI wiring
- `tests/` — vitest suites mirroring the src modules

## Conventions

- **Configuration lives in `src/config.ts`.** No new magic numbers or strings
  in feature code — if a value is tunable, it belongs in `settings`.
- **TDD:** write/extend the test in `tests/` first, then implement. Keep the
  `EmbeddingClient` dependency-injection seam so tests never hit the network.
- **pnpm only** (ESM, NodeNext — relative imports need `.js` extensions).
- **TypeScript is pinned to 5.9.3.** Do not upgrade to TS 7.x —
  `typescript-eslint` 8 does not support it yet.
- **Style:** prettier (single quotes, width 100) + eslint flat config,
  aligned with `../main/`. Never fight the formatters; use `pnpm lint:fix`.
- **Every commit runs** lint-staged (eslint + prettier on staged files),
  full typecheck, and the full test suite via the husky pre-commit hook.
  Keep commits small and focused (`feat:` / `refactor:` / `chore:` / `style:`).
- **Secrets:** the API key comes from `$SCADSAI_API_KEY`; never commit keys.
  `*.jsonl` outputs are regenerable artifacts and gitignored.
- **Verify before committing:** `pnpm check` (typecheck + lint + format + tests).
