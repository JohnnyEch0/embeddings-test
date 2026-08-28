import { readFile, stat } from "node:fs/promises";
import { join, resolve } from "node:path";
import OpenAI from "openai";

import { discoverMarkdownFiles } from "./discover.js";
import {
  DEFAULT_CONCURRENCY,
  DEFAULT_MODEL,
  embedFiles,
  type EmbeddingClient,
} from "./embed.js";
import { writeRecords } from "./jsonl.js";

const BASE_URL = "https://llm.scads.ai/v1";
const API_KEY_ENV = "SCADSAI_API_KEY";

function usage(): never {
  console.error("Usage: pnpm embed -- <markdown-folder> [output.jsonl]");
  console.error(`  Reads the API key from $${API_KEY_ENV}.`);
  console.error("  Default output: embeddings.jsonl (in the current directory).");
  process.exit(2);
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
    process.exit(2);
  }

  const client =
    options.client ??
    new OpenAI({ apiKey: options.apiKey, baseURL: BASE_URL, maxRetries: 3 });
  const model = options.model ?? DEFAULT_MODEL;
  const concurrency = options.concurrency ?? DEFAULT_CONCURRENCY;

  const relPaths = await discoverMarkdownFiles(root);
  if (relPaths.length === 0) {
    console.log(`No .md files found under ${root}; writing empty ${options.outPath}.`);
    await writeRecords([], options.outPath);
    return;
  }

  const files = await Promise.all(
    relPaths.map(async (rel) => ({
      path: rel,
      content: await readFile(join(root, rel), "utf8"),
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

  for (const failure of failures) {
    console.error(`FAIL ${failure.path}: ${failure.error.message}`);
  }
  if (failures.length > 0) {
    process.exitCode = 1;
  }
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.length < 1 || args[0] === "-h" || args[0] === "--help") usage();

  const apiKey = process.env[API_KEY_ENV];
  if (!apiKey) {
    console.error(`Environment variable ${API_KEY_ENV} is not set.`);
    process.exit(1);
  }

  await run({ folder: args[0], outPath: args[1] ?? "embeddings.jsonl", apiKey });
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
