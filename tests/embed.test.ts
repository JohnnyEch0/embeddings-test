import { describe, expect, it } from 'vitest';
import { settings } from '../src/config.js';
import { OversizeFileError, embedFiles, embedText, type EmbeddingClient } from '../src/embed.js';

interface Call {
  model: string;
  input: string;
}

function makeClient(
  embedding: number[],
  onCall?: (call: Call) => void,
): EmbeddingClient & { calls: Call[]; track?: (n: number) => void } {
  const calls: Call[] = [];
  const client = {
    calls,
    embeddings: {
      async create(params: { model: string; input: string }) {
        calls.push({ model: params.model, input: params.input });
        onCall?.(calls.at(-1)!);
        return { data: [{ index: 0, embedding }] };
      },
    },
  };
  return client;
}

describe('embedText', () => {
  it('calls the API with the configured model and returns the vector', async () => {
    const client = makeClient([0.1, 0.2, 0.3]);
    const vector = await embedText(client, 'hello world', { model: 'Qwen/Qwen3-Embedding-4B' });

    expect(vector).toEqual([0.1, 0.2, 0.3]);
    expect(client.calls).toEqual([{ model: 'Qwen/Qwen3-Embedding-4B', input: 'hello world' }]);
  });

  it('config exposes the expected default model', () => {
    expect(settings.model).toBe('Qwen/Qwen3-Embedding-4B');
  });

  it('throws OversizeFileError when text exceeds maxInputChars (strategy: error)', async () => {
    const client = makeClient([1]);
    await expect(
      embedText(client, 'x'.repeat(10), { model: 'm', maxInputChars: 5, oversize: 'error' }),
    ).rejects.toThrow(OversizeFileError);
    expect(client.calls).toHaveLength(0);
  });

  it('forwards dimensions to the embedding client if provided', async () => {
    const client: EmbeddingClient = {
      embeddings: {
        async create({ model, input, dimensions }) {
          expect(model).toBe('m');
          expect(input).toBe('hi');
          expect(dimensions).toBe(256);
          return { data: [{ index: 0, embedding: [0.1, 0.2] }] };
        },
      },
    };
    await embedText(client, 'hi', { model: 'm', dimensions: 256 });
  });

  it('embeds three texts with different requested dimensions', async () => {
    const calls: Array<{ input: string; dimensions?: number }> = [];
    const client: EmbeddingClient = {
      embeddings: {
        async create(params) {
          calls.push({ input: params.input, dimensions: params.dimensions });
          const dim = params.dimensions ?? 1;
          return { data: [{ index: 0, embedding: Array.from({ length: dim }, (_, i) => i + 1) }] };
        },
      },
    };

    const vectors = [
      await embedText(client, 'one', { model: 'm', dimensions: 2 }),
      await embedText(client, 'two', { model: 'm', dimensions: 3 }),
      await embedText(client, 'three', { model: 'm', dimensions: 4 }),
    ];

    expect(calls.map((c) => c.dimensions)).toEqual([2, 3, 4]);
    expect(vectors.map((v) => v.length)).toEqual([2, 3, 4]);
    expect(vectors).toEqual([
      [1, 2],
      [1, 2, 3],
      [1, 2, 3, 4],
    ]);
  });
});

describe('embedFiles', () => {
  it('embeds every file and reports results keyed by path', async () => {
    const client = makeClient([0.5]);
    const { results, failures } = await embedFiles(
      client,
      [
        { path: 'a.md', content: 'one' },
        { path: 'b.md', content: 'two' },
      ],
      { model: 'm', concurrency: 2 },
    );

    expect(failures).toEqual([]);
    expect(results).toEqual([
      { path: 'a.md', vector: [0.5] },
      { path: 'b.md', vector: [0.5] },
    ]);
  });

  it('collects per-file failures without aborting the other files', async () => {
    const client: EmbeddingClient = {
      embeddings: {
        async create({ input }) {
          if (input === 'boom') throw new Error('api exploded');
          return { data: [{ index: 0, embedding: [1] }] };
        },
      },
    };
    const { results, failures } = await embedFiles(
      client,
      [
        { path: 'ok.md', content: 'fine' },
        { path: 'bad.md', content: 'boom' },
      ],
      { model: 'm', concurrency: 1 },
    );

    expect(results).toEqual([{ path: 'ok.md', vector: [1] }]);
    expect(failures).toHaveLength(1);
    expect(failures[0].path).toBe('bad.md');
    expect(failures[0].error.message).toBe('api exploded');
  });

  it('embeds three files whose vectors end up with different dimensions', async () => {
    const byInput: Record<string, number[]> = {
      one: [0.1, 0.2],
      two: [0.1, 0.2, 0.3],
      three: [0.1, 0.2, 0.3, 0.4],
    };
    const client: EmbeddingClient = {
      embeddings: {
        async create({ input }) {
          return { data: [{ index: 0, embedding: byInput[input]! }] };
        },
      },
    };

    const { results, failures } = await embedFiles(
      client,
      [
        { path: 'a.md', content: 'one' },
        { path: 'b.md', content: 'two' },
        { path: 'c.md', content: 'three' },
      ],
      { model: 'm', concurrency: 3 },
    );

    expect(failures).toEqual([]);
    expect(results.map((r) => r.vector.length)).toEqual([2, 3, 4]);
    expect(results).toEqual([
      { path: 'a.md', vector: [0.1, 0.2] },
      { path: 'b.md', vector: [0.1, 0.2, 0.3] },
      { path: 'c.md', vector: [0.1, 0.2, 0.3, 0.4] },
    ]);
  });

  it('never runs more than `concurrency` embeddings in parallel', async () => {
    let inFlight = 0;
    let maxInFlight = 0;
    const client: EmbeddingClient = {
      embeddings: {
        async create() {
          inFlight++;
          maxInFlight = Math.max(maxInFlight, inFlight);
          await new Promise((r) => setTimeout(r, 10));
          inFlight--;
          return { data: [{ index: 0, embedding: [0] }] };
        },
      },
    };
    await embedFiles(
      client,
      Array.from({ length: 10 }, (_, i) => ({ path: `f${i}.md`, content: `c${i}` })),
      { model: 'm', concurrency: 3 },
    );
    expect(maxInFlight).toBeLessThanOrEqual(3);
  });
});
