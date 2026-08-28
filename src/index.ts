import { readFile, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import OpenAI from 'openai';

import { settings } from './config.js';
import { discoverMarkdownFiles } from './discover.js';
import { embedFiles, type EmbeddingClient } from './embed.js';
import { writeRecords } from './jsonl.js';

function usage(): never {
  console.error('Usage: pnpm embed -- <markdown-folder> [output.jsonl]');
  console.error(`  Reads the API key from $${settings.apiKeyEnv}.`);
  console.error(`  Default output: ${settings.defaultOutputFilename} (in the current directory).`);
  process.exit(settings.exitCodes.usageError);
}

export interface RunOptions {
  folder: string;
  outPath: string;
  apiKey: string;
  model?: string;
  concurrency?: number;
  client?: EmbeddingClient;
}

export async function run(options: RunOptions): Promise<void> {
  const root = resolve(options.folder);
  const folderStat = await stat(root).catch(() => undefined);
  if (!folderStat?.isDirectory()) {
    console.error(`Not a directory: ${root}`);
    process.exit(settings.exitCodes.usageError);
  }

  const client =
    options.client ??
    new OpenAI({
      apiKey: options.apiKey,
      baseURL: settings.baseUrl,
      maxRetries: settings.maxRetries,
    });
  const model = options.model ?? settings.model;
  const concurrency = options.concurrency ?? settings.maxConcurrency;

  const relPaths = await discoverMarkdownFiles(root);
  if (relPaths.length === 0) {
    console.log(`No .md files found under ${root}; writing empty ${options.outPath}.`);
    await writeRecords([], options.outPath);
    return;
  }

  const files = await Promise.all(
    relPaths.map(async (rel) => ({
      path: rel,
      content: await readFile(join(root, rel), settings.encoding),
    })),
  );

  console.log(`Embedding ${files.length} file(s) with ${model} (concurrency ${concurrency})...`);
  const { results, failures } = await embedFiles(client, files, {
    model,
    concurrency,
  });

  const outPath = resolve(options.outPath);
  await writeRecords(results, outPath);
  console.log(`Wrote ${results.length} embedding(s) to ${outPath}`);

  for (const dim of new Set(results.map((r) => r.vector.length))) {
    if (dim !== settings.embeddingDimensions) {
      console.warn(
        `Warning: got ${dim}-dimensional vectors, expected ${settings.embeddingDimensions}`,
      );
    }
  }

  for (const failure of failures) {
    console.error(`FAIL ${failure.path}: ${failure.error.message}`);
  }
  if (failures.length > 0) {
    process.exitCode = settings.exitCodes.fileFailures;
  }
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.length < 1 || args[0] === '-h' || args[0] === '--help') usage();

  const apiKey = process.env[settings.apiKeyEnv];
  if (!apiKey) {
    console.error(`Environment variable ${settings.apiKeyEnv} is not set.`);
    process.exit(settings.exitCodes.usageError);
  }

  await run({ folder: args[0], outPath: args[1] ?? settings.defaultOutputFilename, apiKey });
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  main().catch((err) => {
    console.error(err);
    process.exit(settings.exitCodes.fileFailures);
  });
}
