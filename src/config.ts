/**
 * What to do when a file exceeds {@link settings.maxInputChars}.
 *
 * - `"error"`: fail that file with `OversizeFileError`.
 * - `"truncate"`: embed only the first `maxInputChars` characters.
 *
 * Add new strategies (e.g. chunk + average) here and in `embedText`.
 */
export type OversizeStrategy = 'error' | 'truncate';

/**
 * Central configuration for the embedding pipeline.
 * Change values here instead of hunting through the source files.
 */
export const settings = {
  // API
  /** Base URL of the OpenAI-compatible API. */
  baseUrl: 'https://llm.scads.ai/v1',
  /** Name of the environment variable holding the API key. */
  apiKeyEnv: 'SCADSAI_API_KEY',
  /** Embedding model identifier. */
  model: 'Qwen/Qwen3-Embedding-4B',
  /** Expected embedding vector dimensionality (warning is logged on mismatch). */
  embeddingDimensions: 2560,
  /** How many times failed API calls are retried. */
  maxRetries: 3,

  // File discovery
  /** File extensions (lowercase, with dot) to discover. */
  fileExtensions: ['.md'],
  /** Directory names discovery never descends into. */
  skipDirs: ['node_modules'],

  // Embedding behavior
  /** Maximum number of parallel API calls. */
  maxConcurrency: 5,
  /** Maximum input characters per API call (~32k tokens) before oversize handling. */
  maxInputChars: 128_000,
  /** Default oversize strategy; per-call overrides go through `embedFiles` options. */
  oversizeStrategy: 'error' as OversizeStrategy,

  // Output
  /** Default JSONL output filename when none is given on the command line. */
  defaultOutputFilename: 'embeddings.jsonl',
  /** Encoding used when reading input files and writing JSONL. */
  encoding: 'utf8',

  // Semantic search
  /** Default number of nearest neighbours shown for a semantic search query. */
  defaultSearchTopK: 10,

  // Process
  /** `1`: some files failed to embed (also generic crashes); `2`: usage/environment errors. */
  exitCodes: { fileFailures: 1, usageError: 2 },
} as const;

export type Settings = typeof settings;
