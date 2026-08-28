# vault-embeddings

An Obsidian plugin that embeds Markdown files via the ScaDS OpenAI-compatible
API (`https://llm.scads.ai/v1`, model `Qwen/Qwen3-Embedding-4B`), and surfaces
the embedding of the currently open file in a sidebar tab.

## Usage

1. Enable the plugin in **Settings → Community plugins**.
2. In **Settings → Vault embeddings**, set the **API key** (and optionally the
   base URL, model, concurrency, max input chars, and oversize strategy).
3. Run **Run embeddings (entire vault)** from the command palette. This embeds
   every `.md` file in the vault and writes `embeddings.jsonl` to the vault
   root.
4. Open the **Embeddings** sidebar (ribbon icon or command palette). It shows
   the file path, dimensions, a truncated preview of the embedding vector for the active file,
   and a list of **related notes** (the most semantically similar files).

## Error handling

- When an embedding request fails, the plugin now displays the full error (including stack trace) in an Obsidian Notice.
- All per‑file failures are automatically written to **`embedding_errors.md`** in the vault root, giving you a detailed error log you can open and inspect.
- The **Dimensions** setting is no longer sent to the ScaDS API (the model rejects the `dimensions` parameter). It is hidden from the plugin UI and is only used internally for validation of returned vectors.

## Architecture

```
src/
├── config.ts            # central tunables (shared by CLI and plugin)
├── records.ts           # pure JSONL serialization (browser-safe)
├── jsonl.ts             # CLI-only: writeRecords uses node:fs
├── discover.ts          # recursive .md discovery (CLI)
├── embed.ts             # embedFiles, oversize strategy, concurrency pool
├── embedding-client.ts  # fetch-based EmbeddingClient (browser bundle)
├── embedding-store.ts   # parseJsonl, EmbeddingRecord type
├── plugin-settings.ts   # PluginSettings type, defaults, toEmbedOptions
├── settings-tab.ts      # imperative PluginSettingTab (pre-1.13 compatible)
├── embeddings-view.ts   # ItemView sidebar showing current file's embedding
├── view-constants.ts    # view type, icon, preview length
└── main.ts              # plugin entry: view, settings, commands, run flow
```

The plugin reuses the CLI's `embedFiles` core. The browser bundle does **not**
import `node:fs` — pure serialization lives in `records.ts`, and the
`EmbeddingClient` is `fetch`-based (no `openai` SDK in the plugin).

## Development

```sh
pnpm install
pnpm dev       # watch build → dist/main.js
pnpm build     # production build
pnpm check     # typecheck + lint + format + tests
```

To load the plugin in a vault, symlink (or copy) the `test-code` directory
into `<vault>/.obsidian/plugins/vault-embeddings`. Obsidian loads
`manifest.json`, `main.js`, and `styles.css` from the plugin folder.

## Configuration

All tunables live in `src/config.ts`: `baseUrl`, `apiKeyEnv`, `model`,
`embeddingDimensions`, `maxRetries`, `fileExtensions`, `skipDirs`,
`maxConcurrency`, `maxInputChars`, `oversizeStrategy`, `defaultOutputFilename`,
`encoding`.

- The **`embeddingDimensions`** setting is hidden from the UI; it is only used internally to validate that the model's returned vector length matches expectations. The plugin no longer sends a `dimensions` field to the API.

## Security note

- **Plugin:** the API key is stored in plaintext in the plugin's `data.json`,
  inside the vault (`<vault>/.obsidian/plugins/vault-embeddings/data.json`) —
  this is inherent to the Obsidian API (no secure storage is exposed). Do not
  sync, back up, or `git init` a vault that contains this plugin; if you do,
  the key leaks with it. Prefer a dedicated/limited ScaDS key for testing.
- **CLI:** the key is read only from `$SCADSAI_API_KEY` and never written to
  disk. Use `export SCADSAI_API_KEY=…` rather than an inline prefix, which
  would put the key in your shell history. Never paste a real key into
  `AGENTS.md`, READMEs, or commits.

## License

MIT
