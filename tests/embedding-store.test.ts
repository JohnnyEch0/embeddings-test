import { describe, expect, it } from 'vitest';

import { parseJsonl, type EmbeddingRecord } from '../src/embedding-store.js';

describe('parseJsonl', () => {
  it('parses one record per line', () => {
    const text = '{"path":"a.md","vector":[0.1,0.2]}\n{"path":"b.md","vector":[0.3]}';
    expect(parseJsonl(text)).toEqual<EmbeddingRecord[]>([
      { path: 'a.md', vector: [0.1, 0.2] },
      { path: 'b.md', vector: [0.3] },
    ]);
  });

  it('returns empty array for empty string', () => {
    expect(parseJsonl('')).toEqual([]);
  });

  it('returns empty array for whitespace-only string', () => {
    expect(parseJsonl('\n  \n')).toEqual([]);
  });

  it('skips lines that are not valid JSON objects', () => {
    const text = '{"path":"a.md","vector":[0.1]}\nnot-json\n42\n{"path":"b.md","vector":[0.2]}';
    expect(parseJsonl(text)).toEqual([
      { path: 'a.md', vector: [0.1] },
      { path: 'b.md', vector: [0.2] },
    ]);
  });
});
