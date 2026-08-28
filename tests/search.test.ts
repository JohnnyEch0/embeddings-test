import { describe, expect, it } from 'vitest';

import type { EmbeddingRecord } from '../src/records.js';
import { cosineSimilarity, rankByCosine, type SearchResult } from '../src/search.js';

function record(path: string, vector: number[]): EmbeddingRecord {
  return { path, vector };
}

describe('cosineSimilarity', () => {
  it('returns 1 for identical non-zero vectors', () => {
    expect(cosineSimilarity([1, 2, 3], [1, 2, 3])).toBeCloseTo(1, 10);
  });

  it('returns 1 for scaled copies (cosine ignores magnitude)', () => {
    expect(cosineSimilarity([1, 0, 0], [5, 0, 0])).toBeCloseTo(1, 10);
    expect(cosineSimilarity([1, 2, 3], [2, 4, 6])).toBeCloseTo(1, 10);
  });

  it('returns 0 for orthogonal vectors', () => {
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0, 10);
  });

  it('returns -1 for opposite vectors', () => {
    expect(cosineSimilarity([1, 2, 3], [-1, -2, -3])).toBeCloseTo(-1, 10);
  });

  it('returns 0 if either vector is all zeros (no direction)', () => {
    expect(cosineSimilarity([0, 0, 0], [1, 2, 3])).toBe(0);
    expect(cosineSimilarity([1, 2, 3], [0, 0, 0])).toBe(0);
    expect(cosineSimilarity([0, 0, 0], [0, 0, 0])).toBe(0);
  });

  it('throws when dimensions differ', () => {
    expect(() => cosineSimilarity([1, 2], [1, 2, 3])).toThrow(/dimension/i);
  });

  it('handles negative components', () => {
    // [1, -1, 1] vs [1, 1, 1]: dot = 1, |a| = sqrt(3), |b| = sqrt(3) => 1/3
    expect(cosineSimilarity([1, -1, 1], [1, 1, 1])).toBeCloseTo(1 / 3, 10);
  });
});

describe('rankByCosine', () => {
  const query = [1, 0, 0];

  it('returns results sorted by descending similarity', () => {
    const records = [
      record('a.md', [0, 1, 0]), // 0
      record('b.md', [1, 0, 0]), // 1
      record('c.md', [0.8, 0.6, 0]), // 0.8
    ];
    const results = rankByCosine(query, records, 10);
    expect(results.map((r) => r.path)).toEqual(['b.md', 'c.md', 'a.md']);
    expect(results[0].score).toBeCloseTo(1, 10);
    expect(results[1].score).toBeCloseTo(0.8, 10);
    expect(results[2].score).toBeCloseTo(0, 10);
  });

  it('limits results to topK', () => {
    const records = [
      record('a.md', [1, 0, 0]),
      record('b.md', [0.9, 0.1, 0]),
      record('c.md', [0.5, 0.5, 0]),
      record('d.md', [0.1, 0.9, 0]),
    ];
    const results = rankByCosine(query, records, 2);
    expect(results).toHaveLength(2);
    expect(results.map((r) => r.path)).toEqual(['a.md', 'b.md']);
  });

  it('returns an empty array when there are no records', () => {
    expect(rankByCosine(query, [], 10)).toEqual<SearchResult[]>([]);
  });

  it('returns fewer than topK when not enough records exist', () => {
    const records = [record('a.md', [1, 0, 0])];
    const results = rankByCosine(query, records, 10);
    expect(results).toHaveLength(1);
  });

  it('skips records with zero vectors (no direction) without throwing', () => {
    const records = [
      record('a.md', [1, 0, 0]),
      record('zero.md', [0, 0, 0]),
      record('b.md', [0, 0, 1]),
    ];
    const results = rankByCosine(query, records, 10);
    expect(results.map((r) => r.path)).toEqual(['a.md', 'b.md']);
  });

  it('skips records whose dimensions do not match the query and does not throw', () => {
    const records = [
      record('a.md', [1, 0, 0]),
      record('bad.md', [1, 0]), // wrong dimension
    ];
    const results = rankByCosine(query, records, 10);
    expect(results.map((r) => r.path)).toEqual(['a.md']);
  });

  it('breaks ties stably by preserving input order', () => {
    const records = [record('first.md', [0.5, 0.5, 0]), record('second.md', [0.5, 0.5, 0])];
    const results = rankByCosine(query, records, 10);
    expect(results.map((r) => r.path)).toEqual(['first.md', 'second.md']);
  });

  it('each result carries a numeric score', () => {
    const records = [record('a.md', [1, 0, 0])];
    const results = rankByCosine(query, records, 10);
    expect(results[0].score).toBeTypeOf('number');
    expect(Number.isFinite(results[0].score)).toBe(true);
  });
});
