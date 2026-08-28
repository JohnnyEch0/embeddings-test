import type { EmbedFileFailure } from './embed.js';

/**
 * Render a Markdown log of embedding failures for one run.
 * Pure — no Obsidian/Node dependencies, so it can be unit-tested.
 */
export function formatErrorLog(failures: EmbedFileFailure[], runAt: Date = new Date()): string {
  const n = failures.length;
  const lines: string[] = [
    '# Embedding Errors',
    '',
    `Run at ${runAt.toISOString()} — ${n} ${n === 1 ? 'file' : 'files'} failed.`,
    '',
  ];

  for (const failure of failures) {
    const errorText = failure.error.stack ?? String(failure.error);
    lines.push(`## ${failure.path}`, '', '```text', errorText, '```', '');
  }

  return lines.join('\n');
}
