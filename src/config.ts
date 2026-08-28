/**
 * Central configuration for the embedding pipeline.
 * Change values here instead of hunting through the source files.
 */
export const settings = {
  /** Base URL of the OpenAI-compatible API. */
  baseUrl: "https://llm.scads.ai/v1",
  /** Name of the environment variable holding the API key. */
  apiKeyEnv: "SCADSAI_API_KEY",
  /** Embedding model identifier. */
  model: "Qwen/Qwen3-Embedding-4B",
  /** Expected embedding vector dimensionality (warning is logged on mismatch). */
  embeddingDimensions: 2560,
  /** Maximum number of parallel API calls. */
  maxConcurrency: 5,
  /** Maximum input characters per API call (~32k tokens) before oversize handling. */
  maxInputChars: 128_000,
} as const;

export type Settings = typeof settings;
