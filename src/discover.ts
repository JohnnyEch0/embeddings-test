import { readdir } from "node:fs/promises";
import { join } from "node:path";

export interface DiscoverOptions {
  /** Directory names to never descend into. Default: `["node_modules"]`. */
  skipDirs?: string[];
}

/**
 * Recursively find all `.md` files under `root`.
 *
 * Returns paths relative to `root` with posix separators, sorted
 * lexicographically. Symlinked directories are not followed (avoids cycles).
 */
export async function discoverMarkdownFiles(
  root: string,
  options: DiscoverOptions = {},
): Promise<string[]> {
  const skip = new Set(options.skipDirs ?? ["node_modules"]);
  const found: string[] = [];
  await walk(root, "", skip, found);
  return found.sort();
}

async function walk(
  absDir: string,
  relDir: string,
  skip: Set<string>,
  out: string[],
): Promise<void> {
  const entries = await readdir(absDir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isSymbolicLink()) continue;
    const rel = relDir === "" ? entry.name : `${relDir}/${entry.name}`;
    if (entry.isDirectory()) {
      if (!skip.has(entry.name)) {
        await walk(join(absDir, entry.name), rel, skip, out);
      }
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".md")) {
      out.push(rel);
    }
  }
}
