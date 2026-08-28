import { writeFile } from 'node:fs/promises';

import { settings } from './config.js';
import { recordsToJsonl, type EmbeddingRecord } from './records.js';

export { recordsToJsonl, type EmbeddingRecord };

/** Write records as JSONL, overwriting any existing file. */
export async function writeRecords(records: EmbeddingRecord[], outPath: string): Promise<void> {
  await writeFile(outPath, recordsToJsonl(records), settings.encoding);
}
