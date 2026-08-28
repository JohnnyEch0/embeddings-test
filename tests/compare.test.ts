import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { settings } from '../src/config.js';
import { compare, formatMatches, type CompareOptions } from '../src/compare.js';
import type { EmbeddingClient } from '../src/embed.js';
import { writeRecords } from '../src/jsonl.js';

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'md-embed-compare-'));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

/** Fake client that captures the query and returns a fixed vector. */
function fakeClient(queryVector: number[]): EmbeddingClient & { inputs: string[] } {
  const client = {
    inputs: [] as string[],
    embeddings: {
      create: async (params: { model: string; input: string }) => {
        client.inputs.push(params.input);
        return { data: [{ index: 0, embedding: queryVector }] };
      },
    },
  };
  return client;
}

function jsonlPath(): string {
  return join(dir, 'embeddings.jsonl');
}

beforeEach(async () => {
  await writeRecords(
    [
      { path: 'a.md', vector: [1, 0] },
      { path: 'b.md', vector: [0, 1] },
      { path: 'c.md', vector: [1, 1] },
    ],
    jsonlPath(),
  );
});

function baseOptions(): CompareOptions {
  return { query: 'my query', jsonlPath: jsonlPath(), apiKey: 'test-key' };
}

describe('compare', () => {
  it('embeds the query and ranks records by similarity', async () => {
    const client = fakeClient([1, 1]);
    const matches = await compare({ ...baseOptions(), client });
    expect(client.inputs).toEqual(['my query']);
    expect(matches.map((m) => m.path)).toEqual(['c.md', 'a.md', 'b.md']);
  });

  it('limits results to topN', async () => {
    const matches = await compare({ ...baseOptions(), client: fakeClient([1, 1]), topN: 2 });
    expect(matches).toHaveLength(2);
    expect(matches.map((m) => m.path)).toEqual(['c.md', 'a.md']);
  });

  it('uses the default topN when none is given', async () => {
    const manyPath = join(dir, 'many.jsonl');
    await writeRecords(
      Array.from({ length: settings.defaultTopN + 2 }, (_, i) => ({
        path: `r${i}.md`,
        vector: [1, i / 100],
      })),
      manyPath,
    );
    const matches = await compare({
      ...baseOptions(),
      jsonlPath: manyPath,
      client: fakeClient([1, 0]),
    });
    expect(matches).toHaveLength(settings.defaultTopN);
  });

  it('returns [] when the JSONL file is empty', async () => {
    await writeRecords([], jsonlPath());
    const matches = await compare({ ...baseOptions(), client: fakeClient([1, 0]) });
    expect(matches).toEqual([]);
  });
});

describe('formatMatches', () => {
  it('formats matches with path and similarity, best first', () => {
    const out = formatMatches([
      { path: 'a.md', similarity: 0.9 },
      { path: 'b.md', similarity: 0.5 },
    ]);
    const lines = out.split('\n');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain('a.md');
    expect(lines[0]).toContain('0.9');
    expect(lines[1]).toContain('b.md');
    expect(lines[1]).toContain('0.5');
  });

  it('returns a friendly message when there are no matches', () => {
    expect(formatMatches([])).toBe('No matches.');
  });
});
