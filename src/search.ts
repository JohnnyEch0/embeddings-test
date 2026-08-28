import type { EmbeddingRecord } from './records.js';

/** A single ranked search hit. */
export interface SearchResult {
  /** Path of the matched note. */
  path: string;
  /** Cosine similarity between the query and the note's embedding, in [-1, 1]. */
  score: number;
}

/**
 * Cosine similarity between two equally-sized vectors.
 *
 * Returns `0` when either vector has zero magnitude (no direction to compare).
 * Throws when the dimensions differ.
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error(`Vector dimension mismatch: ${a.length} vs ${b.length}`);
  }

  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < a.length; i++) {
    const ai = a[i];
    const bi = b[i];
    dot += ai * bi;
    magA += ai * ai;
    magB += bi * bi;
  }

  if (magA === 0 || magB === 0) return 0;
  return dot / (Math.sqrt(magA) * Math.sqrt(magB));
}

/**
 * Rank stored embeddings by cosine similarity to `query`, descending, and
 * return at most `topK` results.
 *
 * Records whose vector length does not match the query's, or whose vector
 * is all zeros (no semantic direction), are skipped.
 *
 * Ties are broken by preserving input order (stable sort).
 */
export function rankByCosine(
  query: number[],
  records: EmbeddingRecord[],
  topK: number,
): SearchResult[] {
  const k = Math.max(0, Math.floor(topK));

  const indexed = [];
  for (let i = 0; i < records.length; i++) {
    const record = records[i];
    if (record.vector.length !== query.length) continue;
    const score = cosineSimilarity(query, record.vector);
    // Skip zero-magnitude records: no direction to compare against.
    if (score === 0 && record.vector.every((v) => v === 0)) continue;
    indexed.push({ result: { path: record.path, score }, i });
  }

  // Stable sort by descending score; ties break on input index.
  indexed.sort((a, b) => b.result.score - a.result.score || a.i - b.i);

  return indexed.slice(0, k).map((entry) => entry.result);
}
