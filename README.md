# md-embeddings

Create one embedding per markdown file via an OpenAI-compatible API
(`https://llm.scads.ai/v1`, model `Qwen/Qwen3-Embedding-4B`), and search
those embeddings with a query string.

## Usage

```sh
pnpm install
export SCADSAI_API_KEY=...
pnpm embed -- <markdown-folder> [output.jsonl]
pnpm compare -- "<query>" <embeddings.jsonl> [topN]
```

- Recursively discovers `.md` files under `<markdown-folder>` (skips
  `node_modules`, does not follow directory symlinks).
- Writes JSONL to `output.jsonl` (default: `./embeddings.jsonl`), one record
  per file, overwritten on each run:

  ```json
  {"path": "notes/nested/beta.md", "vector": [0.1, 0.2, ...]}
  ```

  `path` is relative to the input folder, sorted lexicographically.

- Files are embedded with limited concurrency (5) and SDK-level retries.
- Exit code is `1` if any file fails (failures are printed, successes are still
  written).

### Comparing a query against embeddings

`pnpm compare` embeds the query string with the same model and prints the
most similar records from a JSONL file (created by `pnpm embed`), ranked by
cosine similarity:

```sh
pnpm compare -- "animation history" embeddings.jsonl 5
# 0.4014  00-Index/2010s Animation Eras.md
# 0.3904  00-Index/Cartoons Map of Content.md
# ...
```

- `topN` is optional (default: `settings.defaultTopN`, 10).
- Records whose vector dimension does not match the query are skipped.
- An empty JSONL file prints `No matches.`.

## Oversize handling

Files larger than `settings.maxInputChars` (128,000 chars ≈ 32k tokens)
currently **fail** with `OversizeFileError`. To change this, pass a different
`oversize` strategy to `embedFiles` (e.g. `"truncate"`) or add a new strategy
in `src/embed.ts`.

## Configuration

All tunables live in `src/config.ts`: `baseUrl`, `apiKeyEnv`, `model`,
`embeddingDimensions`, `maxRetries`, `fileExtensions`, `skipDirs`,
`maxConcurrency`, `maxInputChars`, `oversizeStrategy`,
`defaultOutputFilename`, `defaultTopN`, `encoding`, `exitCodes`.

## Development

```sh
pnpm test        # vitest
pnpm typecheck   # tsc --noEmit
```

Layout:

- `src/config.ts` — central settings
- `src/discover.ts` — recursive `.md` discovery
- `src/embed.ts` — API calls, oversize strategy, concurrency pool
- `src/jsonl.ts` — JSONL serialization, parsing, and file I/O
- `src/similarity.ts` — cosine similarity and match ranking
- `src/compare.ts` — compare CLI wiring
- `src/index.ts` — CLI wiring
