import { resolve } from 'node:path';
import OpenAI from 'openai';

import { settings } from './config.js';
import { embedText, type EmbeddingClient } from './embed.js';
import { readRecords } from './jsonl.js';
import { rankMatches, type Match } from './similarity.js';

export interface CompareOptions {
  /** The query string to embed and match against the records. */
  query: string;
  /** Path to the JSONL file of embeddings. */
  jsonlPath: string;
  /** Number of top matches. Default: {@link settings.defaultTopN}. */
  topN?: number;
  apiKey: string;
  model?: string;
  /** Dependency-injection seam; tests pass a fake instead of hitting the API. */
  client?: EmbeddingClient;
}

/**
 * Embed the query and rank the JSONL records by cosine similarity,
 * best match first. At most `topN` matches are returned.
 */
export async function compare(options: CompareOptions): Promise<Match[]> {
  const records = await readRecords(resolve(options.jsonlPath));
  if (records.length === 0) return [];

  const client =
    options.client ??
    new OpenAI({
      apiKey: options.apiKey,
      baseURL: settings.baseUrl,
      maxRetries: settings.maxRetries,
    });

  const queryVector = await embedText(client, options.query, {
    model: options.model ?? settings.model,
  });
  return rankMatches(queryVector, records, options.topN ?? settings.defaultTopN);
}

/** Render matches for stdout: one `similarity  path` line per match, best first. */
export function formatMatches(matches: Match[]): string {
  if (matches.length === 0) return 'No matches.';
  return matches.map((m) => `${m.similarity.toFixed(4)}  ${m.path}`).join('\n');
}

function usage(): never {
  console.error('Usage: pnpm compare -- "<query>" <embeddings.jsonl> [topN]');
  console.error(`  Reads the API key from $${settings.apiKeyEnv}.`);
  process.exit(settings.exitCodes.usageError);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args[0] === '--') args.shift(); // pnpm forwards the `--` separator
  if (args.length < 2 || args[0] === '-h' || args[0] === '--help') usage();

  const apiKey = process.env[settings.apiKeyEnv];
  if (!apiKey) {
    console.error(`Environment variable ${settings.apiKeyEnv} is not set.`);
    process.exit(settings.exitCodes.usageError);
  }

  const topN = args[2] !== undefined ? Number.parseInt(args[2], 10) : undefined;
  if (args[2] !== undefined && (!Number.isInteger(topN) || (topN ?? 0) < 1)) {
    console.error(`Invalid topN: ${args[2]}`);
    process.exit(settings.exitCodes.usageError);
  }

  try {
    const matches = await compare({ query: args[0], jsonlPath: args[1], topN, apiKey });
    console.log(formatMatches(matches));
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    process.exit(settings.exitCodes.fileFailures);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  main().catch((err) => {
    console.error(err);
    process.exit(settings.exitCodes.fileFailures);
  });
}
