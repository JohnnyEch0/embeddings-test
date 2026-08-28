import type { EmbeddingRecord } from './records.js';

export type { EmbeddingRecord };

/**
 * Parse JSON Lines text into an array of embedding records.
 *
 * Blank lines and lines that are not valid JSON objects are skipped.
 */
export function parseJsonl(text: string): EmbeddingRecord[] {
  const records: EmbeddingRecord[] = [];
  for (const line of text.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (isRecord(parsed)) records.push(parsed);
    } catch {
      // skip malformed lines
    }
  }
  return records;
}

function isRecord(value: unknown): value is EmbeddingRecord {
  if (typeof value !== 'object' || value === null) return false;
  const r = value as Record<string, unknown>;
  return (
    typeof r.path === 'string' &&
    Array.isArray(r.vector) &&
    r.vector.every((v) => typeof v === 'number')
  );
}
