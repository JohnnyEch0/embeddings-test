/**
 * Pure serialization helpers — no Node imports, safe for the browser bundle.
 */

export interface EmbeddingRecord {
  /** File path relative to the input folder (posix separators). */
  path: string;
  vector: number[];
}

/** Serialize records as JSON Lines (one JSON object per line). */
export function recordsToJsonl(records: EmbeddingRecord[]): string {
  if (records.length === 0) return '';
  return records.map((r) => JSON.stringify(r)).join('\n') + '\n';
}
