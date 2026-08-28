import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { discoverMarkdownFiles } from '../src/discover.js';

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'md-embed-discover-'));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

async function touch(path: string, content = 'hi') {
  const full = join(dir, path);
  await mkdir(join(full, '..'), { recursive: true });
  await writeFile(full, content);
}

describe('discoverMarkdownFiles', () => {
  it('finds .md files in the root folder', async () => {
    await touch('a.md');
    await touch('b.md');
    await touch('c.txt');

    const files = await discoverMarkdownFiles(dir);
    expect(files).toEqual(['a.md', 'b.md']);
  });

  it('recurses into subfolders', async () => {
    await touch('root.md');
    await touch('sub/nested/deep.md');
    await touch('sub/other.md');

    const files = await discoverMarkdownFiles(dir);
    expect(files).toEqual(['root.md', 'sub/nested/deep.md', 'sub/other.md']);
  });

  it('skips node_modules directories by default', async () => {
    await touch('keep.md');
    await touch('node_modules/pkg/README.md');
    await touch('src/node_modules/pkg/readme.md');

    const files = await discoverMarkdownFiles(dir);
    expect(files).toEqual(['keep.md']);
  });

  it('does not descend into symlinked directories (avoids cycles)', async () => {
    await touch('real/one.md');
    // self-referencing symlink would loop forever if followed
    await mkdir(join(dir, 'real'), { recursive: true });
    await import('node:fs/promises').then((fs) =>
      fs.symlink(join(dir, 'real'), join(dir, 'real/loop'), 'dir'),
    );

    const files = await discoverMarkdownFiles(dir);
    expect(files).toEqual(['real/one.md']);
  });

  it('returns sorted relative paths with posix separators', async () => {
    await touch('z.md');
    await touch('a/b.md');
    await touch('a/c.md');

    const files = await discoverMarkdownFiles(dir);
    expect(files).toEqual(['a/b.md', 'a/c.md', 'z.md']);
    for (const f of files) expect(f).not.toContain('\\');
  });

  it('returns an empty list for a folder without markdown files', async () => {
    await touch('only.txt');
    expect(await discoverMarkdownFiles(dir)).toEqual([]);
  });
});
