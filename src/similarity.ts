import type { EmbeddingRecord } from './jsonl.js';

/**
 * Cosine similarity of two equal-length vectors.
 * Returns 0 when either vector has zero magnitude; NaN on length mismatch.
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) return NaN;

  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export interface Match {
  path: string;
  similarity: number;
}

/**
 * Rank records by cosine similarity to `queryVector`, descending.
 * Records whose vector length differs from the query are skipped.
 * At most `topN` matches are returned.
 */
export function rankMatches(
  queryVector: number[],
  records: EmbeddingRecord[],
  topN: number,
): Match[] {
  const matches: Match[] = [];
  for (const record of records) {
    const similarity = cosineSimilarity(queryVector, record.vector);
    if (!Number.isNaN(similarity)) matches.push({ path: record.path, similarity });
  }
  matches.sort((x, y) => y.similarity - x.similarity);
  return matches.slice(0, topN);
}
