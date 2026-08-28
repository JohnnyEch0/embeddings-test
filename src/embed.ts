export const DEFAULT_MODEL = "Qwen/Qwen3-Embedding-4B";

/**
 * Character budget per API call. Roughly 32k tokens for typical prose
 * (~4 chars/token); adjust if the model's token limit differs.
 */
export const DEFAULT_MAX_INPUT_CHARS = 128_000;

export const DEFAULT_CONCURRENCY = 5;

/**
 * What to do when a file exceeds {@link EmbedTextOptions.maxInputChars}.
 *
 * - `"error"` (default): fail that file with {@link OversizeFileError}.
 * - `"truncate"`: embed only the first `maxInputChars` characters.
 *
 * Add new strategies (e.g. chunk + average) here and in {@link embedText}.
 */
export type OversizeStrategy = "error" | "truncate";

/** Thrown when a file's content exceeds the input limit under strategy "error". */
export class OversizeFileError extends Error {
  constructor(size: number, limit: number) {
    super(`Input of ${size} chars exceeds the ${limit}-char embedding limit`);
    this.name = "OversizeFileError";
  }
}

/**
 * Minimal client surface used for embedding. Satisfied by the `openai`
 * SDK client, and trivially fakeable in tests.
 */
export interface EmbeddingClient {
  embeddings: {
    create(params: {
      model: string;
      input: string;
    }): Promise<{ data: Array<{ index: number; embedding: number[] }> }>;
  };
}

export interface EmbedTextOptions {
  model: string;
  /** Max characters of input per API call. Default: {@link DEFAULT_MAX_INPUT_CHARS}. */
  maxInputChars?: number;
  /** Default: `"error"`. */
  oversize?: OversizeStrategy;
}

/** Embed a single text, applying the oversize strategy. */
export async function embedText(
  client: EmbeddingClient,
  text: string,
  options: EmbedTextOptions,
): Promise<number[]> {
  const limit = options.maxInputChars ?? DEFAULT_MAX_INPUT_CHARS;
  const strategy = options.oversize ?? "error";

  let input = text;
  if (text.length > limit) {
    if (strategy === "error") throw new OversizeFileError(text.length, limit);
    input = text.slice(0, limit);
  }

  const response = await client.embeddings.create({
    model: options.model,
    input,
  });
  return response.data[0].embedding;
}

export interface FileInput {
  /** Display path for the record (e.g. relative to the input folder). */
  path: string;
  content: string;
}

export interface EmbedFileResult {
  path: string;
  vector: number[];
}

export interface EmbedFileFailure {
  path: string;
  error: Error;
}

export interface EmbedFilesOptions extends EmbedTextOptions {
  /** Max parallel API calls. Default: {@link DEFAULT_CONCURRENCY}. */
  concurrency?: number;
}

/**
 * Embed all files with limited concurrency. A failing file is recorded in
 * `failures` and does not abort the others. `results` preserves input order.
 */
export async function embedFiles(
  client: EmbeddingClient,
  files: FileInput[],
  options: EmbedFilesOptions,
): Promise<{ results: EmbedFileResult[]; failures: EmbedFileFailure[] }> {
  const concurrency = Math.max(1, options.concurrency ?? DEFAULT_CONCURRENCY);
  const vectors: (number[] | undefined)[] = new Array(files.length).fill(undefined);
  const errors: (Error | undefined)[] = new Array(files.length).fill(undefined);
  let next = 0;

  async function worker(): Promise<void> {
    for (;;) {
      const i = next++;
      if (i >= files.length) return;
      try {
        vectors[i] = await embedText(client, files[i].content, options);
      } catch (err) {
        errors[i] = err instanceof Error ? err : new Error(String(err));
      }
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, files.length) }, () =>
    worker(),
  );
  await Promise.all(workers);

  const results: EmbedFileResult[] = [];
  const failures: EmbedFileFailure[] = [];
  files.forEach((file, i) => {
    if (vectors[i]) results.push({ path: file.path, vector: vectors[i]! });
    else if (errors[i]) failures.push({ path: file.path, error: errors[i]! });
  });
  return { results, failures };
}
