import { readFile, writeFile } from 'node:fs/promises';

import { settings } from './config.js';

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

/**
 * Parse JSONL text into records. Blank lines are skipped; invalid JSON or
 * a record missing `path`/`vector` throws with the offending line number.
 */
export function parseRecords(jsonl: string): EmbeddingRecord[] {
  const records: EmbeddingRecord[] = [];
  jsonl.split('\n').forEach((line, i) => {
    if (line.trim() === '') return;
    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch {
      throw new Error(`Invalid JSON on line ${i + 1}: ${line}`);
    }
    if (typeof parsed !== 'object' || parsed === null) {
      throw new Error(`Line ${i + 1} is not a JSON object`);
    }
    const { path, vector } = parsed as { path?: unknown; vector?: unknown };
    if (typeof path !== 'string' || !Array.isArray(vector)) {
      throw new Error(`Line ${i + 1} is not a valid embedding record (need "path" and "vector")`);
    }
    records.push({ path, vector: vector as number[] });
  });
  return records;
}

/** Read and parse a JSONL file of embedding records. */
export async function readRecords(jsonPath: string): Promise<EmbeddingRecord[]> {
  return parseRecords(await readFile(jsonPath, settings.encoding));
}

/** Write records as JSONL, overwriting any existing file. */
export async function writeRecords(records: EmbeddingRecord[], outPath: string): Promise<void> {
  await writeFile(outPath, recordsToJsonl(records), settings.encoding);
}
