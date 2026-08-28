import { settings, type OversizeStrategy } from './config.js';

/**
 * Plugin settings persisted in Obsidian's `data.json`.
 */
export interface PluginSettings {
  /** ScaDS API key. */
  apiKey: string;
  /** OpenAI-compatible API base URL. */
  baseUrl: string;
  /** Embedding model identifier. */
  model: string;
  /** Expected embedding vector dimensionality. Used to validate API responses. */
  embeddingDimensions: number;
  /** Max parallel API calls. */
  maxConcurrency: number;
  /** Max input characters per API call. */
  maxInputChars: number;
  /** What to do when a file exceeds `maxInputChars`. */
  oversizeStrategy: OversizeStrategy;
  /** Number of nearest neighbours returned for a semantic search query. */
  searchTopK: number;
}

export const DEFAULT_SETTINGS: PluginSettings = {
  apiKey: '',
  baseUrl: settings.baseUrl,
  model: settings.model,
  embeddingDimensions: settings.embeddingDimensions,
  maxConcurrency: settings.maxConcurrency,
  maxInputChars: settings.maxInputChars,
  oversizeStrategy: settings.oversizeStrategy,
  searchTopK: settings.defaultSearchTopK,
};

/**
 * Mask an input element so its value is not visible while typing or at rest
 * (used for the API key field). Accepts a minimal shape so tests don't need
 * a full DOM.
 */
export function maskInput(input: { type: string }): void {
  input.type = 'password';
}

/**
 * Convert plugin settings into the options object that `embedFiles` expects.
 */
export function toEmbedOptions(s: PluginSettings) {
  return {
    model: s.model,
    concurrency: s.maxConcurrency || DEFAULT_SETTINGS.maxConcurrency,
    maxInputChars: s.maxInputChars || DEFAULT_SETTINGS.maxInputChars,
    oversize: s.oversizeStrategy,
  };
}
