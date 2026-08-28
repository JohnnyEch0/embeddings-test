import { describe, expect, it } from 'vitest';

import type { EmbeddingRecord } from '../src/jsonl.js';
import { cosineSimilarity, rankMatches } from '../src/similarity.js';

describe('cosineSimilarity', () => {
  it('returns 1 for parallel vectors', () => {
    expect(cosineSimilarity([1, 2, 3], [2, 4, 6])).toBeCloseTo(1);
  });

  it('returns 0 for orthogonal vectors', () => {
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0);
  });

  it('returns -1 for antiparallel vectors', () => {
    expect(cosineSimilarity([1, 2], [-1, -2])).toBeCloseTo(-1);
  });

  it('returns 0 when either vector has zero magnitude', () => {
    expect(cosineSimilarity([0, 0], [1, 2])).toBe(0);
    expect(cosineSimilarity([1, 2], [0, 0])).toBe(0);
  });

  it('returns NaN for vectors of different length', () => {
    expect(Number.isNaN(cosineSimilarity([1, 2], [1, 2, 3]))).toBe(true);
  });
});

const records: EmbeddingRecord[] = [
  { path: 'a.md', vector: [1, 0, 0] },
  { path: 'b.md', vector: [0, 1, 0] },
  { path: 'c.md', vector: [1, 1, 0] },
];

describe('rankMatches', () => {
  it('ranks records by descending similarity to the query', () => {
    const ranked = rankMatches([1, 1, 0], records, 10);
    expect(ranked.map((r) => r.path)).toEqual(['c.md', 'a.md', 'b.md']);
  });

  it('limits results to topN', () => {
    const ranked = rankMatches([1, 1, 0], records, 2);
    expect(ranked).toHaveLength(2);
    expect(ranked.map((r) => r.path)).toEqual(['c.md', 'a.md']);
  });

  it('includes the similarity score for each match', () => {
    const ranked = rankMatches([1, 0, 0], records, 10);
    expect(ranked[0]).toMatchObject({ path: 'a.md', similarity: 1 });
    expect(ranked[1].path).toBe('c.md');
    expect(ranked[1].similarity).toBeCloseTo(Math.SQRT1_2);
    expect(ranked[2]).toMatchObject({ path: 'b.md', similarity: 0 });
  });

  it('returns [] for an empty record list', () => {
    expect(rankMatches([1, 0, 0], [], 5)).toEqual([]);
  });

  it('ignores records whose vector length does not match the query', () => {
    const mixed: EmbeddingRecord[] = [
      { path: 'good.md', vector: [1, 0] },
      { path: 'bad-dim.md', vector: [1, 0, 0] },
    ];
    const ranked = rankMatches([1, 0], mixed, 10);
    expect(ranked.map((r) => r.path)).toEqual(['good.md']);
  });
});
