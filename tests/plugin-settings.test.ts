import { describe, expect, it } from 'vitest';

import {
  DEFAULT_SETTINGS,
  maskInput,
  toEmbedOptions,
  type PluginSettings,
} from '../src/plugin-settings.js';

describe('DEFAULT_SETTINGS', () => {
  it('has empty apiKey by default', () => {
    expect(DEFAULT_SETTINGS.apiKey).toBe('');
  });

  it('uses the ScaDS base URL and model', () => {
    expect(DEFAULT_SETTINGS.baseUrl).toBe('https://llm.scads.ai/v1');
    expect(DEFAULT_SETTINGS.model).toBe('Qwen/Qwen3-Embedding-4B');
  });

  it('has a positive default search top-K', () => {
    expect(DEFAULT_SETTINGS.searchTopK).toBeGreaterThan(0);
    expect(Number.isInteger(DEFAULT_SETTINGS.searchTopK)).toBe(true);
  });

  it('has a positive default related notes top-K', () => {
    expect(DEFAULT_SETTINGS.relatedNotesTopK).toBeGreaterThan(0);
    expect(Number.isInteger(DEFAULT_SETTINGS.relatedNotesTopK)).toBe(true);
  });

  it('has a positive integer default embedding dimension', () => {
    expect(DEFAULT_SETTINGS.embeddingDimensions).toBeGreaterThan(0);
    expect(Number.isInteger(DEFAULT_SETTINGS.embeddingDimensions)).toBe(true);
  });
});

describe('maskInput', () => {
  it('masks the input so the API key is not visible on screen', () => {
    const input = { type: 'text' };
    maskInput(input);
    expect(input.type).toBe('password');
  });
});

describe('toEmbedOptions', () => {
  it('maps settings fields to the EmbedFilesOptions shape', () => {
    const settings: PluginSettings = {
      ...DEFAULT_SETTINGS,
      model: 'custom-model',
      maxConcurrency: 7,
      maxInputChars: 1000,
      oversizeStrategy: 'truncate',
    };

    expect(toEmbedOptions(settings)).toEqual({
      model: 'custom-model',
      concurrency: 7,
      maxInputChars: 1000,
      oversize: 'truncate',
    });
  });

  it('does not forward `dimensions` to the API (Qwen3-Embedding-4B rejects matryoshka)', () => {
    // The ScaDS backend returns HTTP 400 if `dimensions` is present, because
    // Qwen/Qwen3-Embedding-4B does not support reduced (matryoshka) output.
    const opts = toEmbedOptions(DEFAULT_SETTINGS);
    expect('dimensions' in opts).toBe(false);
  });

  it('uses defaults when fields are unset', () => {
    const settings: PluginSettings = {
      ...DEFAULT_SETTINGS,
      maxConcurrency: 0, // falsy → fall back
    };

    expect(toEmbedOptions(settings).concurrency).toBe(DEFAULT_SETTINGS.maxConcurrency);
  });
});
