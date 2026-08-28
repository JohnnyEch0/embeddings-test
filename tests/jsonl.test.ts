import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  parseRecords,
  readRecords,
  recordsToJsonl,
  writeRecords,
  type EmbeddingRecord,
} from '../src/jsonl.js';

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'md-embed-jsonl-'));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

const records: EmbeddingRecord[] = [
  { path: 'a.md', vector: [0.1, 0.2] },
  { path: 'sub/b.md', vector: [0.3] },
];

describe('recordsToJsonl', () => {
  it('produces one JSON object per line, in order', () => {
    const out = recordsToJsonl(records);
    const lines = out.split('\n');
    expect(lines).toHaveLength(3); // 2 records + trailing newline
    expect(JSON.parse(lines[0])).toEqual(records[0]);
    expect(JSON.parse(lines[1])).toEqual(records[1]);
    expect(lines[2]).toBe('');
  });

  it('produces an empty string for no records', () => {
    expect(recordsToJsonl([])).toBe('');
  });
});

describe('parseRecords', () => {
  it('parses each line back into a record, in order', () => {
    expect(parseRecords(recordsToJsonl(records))).toEqual(records);
  });

  it('returns [] for an empty string', () => {
    expect(parseRecords('')).toEqual([]);
  });

  it('skips blank lines', () => {
    expect(parseRecords('{"path":"a.md","vector":[1]}\n\n')).toEqual([
      { path: 'a.md', vector: [1] },
    ]);
  });

  it('throws with the line number for invalid JSON', () => {
    expect(() => parseRecords('{"path":"a.md","vector":[1]}\not json')).toThrow(/line 2/);
  });

  it('throws for a record missing `path` or `vector`', () => {
    expect(() => parseRecords('{"vector":[1]}\n')).toThrow('Line 1');
    expect(() => parseRecords('{"path":"a.md"}\n')).toThrow('Line 1');
  });
});

describe('readRecords', () => {
  it('reads records from a JSONL file', async () => {
    const outPath = join(dir, 'out.jsonl');
    await writeRecords(records, outPath);
    await expect(readRecords(outPath)).resolves.toEqual(records);
  });

  it('resolves [] for an empty file', async () => {
    const outPath = join(dir, 'empty.jsonl');
    await writeRecords([], outPath);
    await expect(readRecords(outPath)).resolves.toEqual([]);
  });
});

describe('writeRecords', () => {
  it('writes the JSONL file with one record per line', async () => {
    const outPath = join(dir, 'out.jsonl');
    await writeRecords(records, outPath);
    const content = await readFile(outPath, 'utf8');
    expect(content).toBe(recordsToJsonl(records));
  });

  it('overwrites an existing file', async () => {
    const outPath = join(dir, 'out.jsonl');
    await writeRecords([{ path: 'old.md', vector: [9] }], outPath);
    await writeRecords(records, outPath);
    const content = (await readFile(outPath, 'utf8')).trim().split('\n');
    expect(content).toHaveLength(2);
    expect(JSON.parse(content[0]).path).toBe('a.md');
  });
});
