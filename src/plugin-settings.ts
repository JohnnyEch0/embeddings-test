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
  /** Max parallel API calls. */
  maxConcurrency: number;
  /** Max input characters per API call. */
  maxInputChars: number;
  /** What to do when a file exceeds `maxInputChars`. */
  oversizeStrategy: OversizeStrategy;
}

export const DEFAULT_SETTINGS: PluginSettings = {
  apiKey: '',
  baseUrl: settings.baseUrl,
  model: settings.model,
  maxConcurrency: settings.maxConcurrency,
  maxInputChars: settings.maxInputChars,
  oversizeStrategy: settings.oversizeStrategy,
};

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
