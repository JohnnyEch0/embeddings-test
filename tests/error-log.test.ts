import { describe, expect, it } from 'vitest';

import { formatErrorLog } from '../src/error-log.js';

describe('formatErrorLog', () => {
  it('renders a markdown log with run timestamp and full error text per file', () => {
    const failures = [
      { path: 'a.md', error: new Error('boom') },
      { path: 'b.md', error: new Error('kaboom') },
    ];
    failures[0].error.stack = 'Error: boom\n    at a (x.ts:1)';
    failures[1].error.stack = 'Error: kaboom\n    at b (y.ts:2)';

    const log = formatErrorLog(failures, new Date('2025-01-02T03:04:05.000Z'));

    expect(log).toBe(
      [
        '# Embedding Errors',
        '',
        'Run at 2025-01-02T03:04:05.000Z — 2 files failed.',
        '',
        '## a.md',
        '',
        '```text',
        'Error: boom',
        '    at a (x.ts:1)',
        '```',
        '',
        '## b.md',
        '',
        '```text',
        'Error: kaboom',
        '    at b (y.ts:2)',
        '```',
        '',
      ].join('\n'),
    );
  });

  it('uses singular wording for a single failure', () => {
    const failures = [{ path: 'a.md', error: new Error('only one') }];
    expect(formatErrorLog(failures, new Date('2025-01-02T03:04:05.000Z'))).toContain(
      'Run at 2025-01-02T03:04:05.000Z — 1 file failed.',
    );
  });

  it('falls back to String(error) when the error has no stack', () => {
    const failures = [{ path: 'a.md', error: new Error('no stack here') }];
    failures[0].error.stack = undefined;

    const log = formatErrorLog(failures, new Date('2025-01-02T00:00:00.000Z'));

    expect(log).toContain('## a.md');
    expect(log).toContain('```text\nError: no stack here\n```');
    expect(log).not.toContain('undefined');
  });
});
