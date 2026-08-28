import { writeFile } from "node:fs/promises";

import { settings } from "./config.js";

export interface EmbeddingRecord {
  /** File path relative to the input folder (posix separators). */
  path: string;
  vector: number[];
}

/** Serialize records as JSON Lines (one JSON object per line). */
export function recordsToJsonl(records: EmbeddingRecord[]): string {
  if (records.length === 0) return "";
  return records.map((r) => JSON.stringify(r)).join("\n") + "\n";
}

/** Write records as JSONL, overwriting any existing file. */
export async function writeRecords(
  records: EmbeddingRecord[],
  outPath: string,
): Promise<void> {
  await writeFile(outPath, recordsToJsonl(records), settings.encoding);
}
