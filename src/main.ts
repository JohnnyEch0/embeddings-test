import { Notice, Plugin, TFile, type WorkspaceLeaf } from 'obsidian';

import { embedFiles } from './embed.js';
import { createFetchClient } from './embedding-client.js';
import { parseJsonl, type EmbeddingRecord } from './embedding-store.js';
import { recordsToJsonl } from './records.js';
import { DEFAULT_SETTINGS, toEmbedOptions, type PluginSettings } from './plugin-settings.js';
import { EmbeddingsView, VIEW_TYPE_EMBEDDINGS } from './embeddings-view.js';
import { EmbeddingsSettingTab } from './settings-tab.js';

const EMBEDDINGS_JSONL = 'embeddings.jsonl';

export default class VaultEmbeddingsPlugin extends Plugin {
  declare settings: PluginSettings;

  async onload(): Promise<void> {
    await this.loadSettings();

    // Register the sidebar view
    this.registerView(VIEW_TYPE_EMBEDDINGS, (leaf) => new EmbeddingsView(leaf));

    // Settings tab
    this.addSettingTab(new EmbeddingsSettingTab(this.app, this));

    // Ribbon icon to open the sidebar
    this.addRibbonIcon('binary', 'Open embeddings sidebar', () => {
      this.activateSidebar();
    });

    // Command: open sidebar
    this.addCommand({
      id: 'open-embeddings-sidebar',
      name: 'Open embeddings sidebar',
      callback: () => this.activateSidebar(),
    });

    // Command: run embedding over the whole vault
    this.addCommand({
      id: 'run-vault-embeddings',
      name: 'Run embeddings (entire vault)',
      callback: () => this.runEmbeddings(),
    });

    // Refresh sidebar when active leaf changes
    this.registerEvent(this.app.workspace.on('active-leaf-change', () => this.refreshSidebar()));

    // Refresh sidebar after a run completes
    this.registerEvent(
      this.app.vault.on('modify', (file) => {
        if (file instanceof TFile && file.extension === 'md') {
          this.refreshSidebar();
        }
      }),
    );
  }

  onunload(): void {
    // Views clean themselves up
  }

  async loadSettings(): Promise<void> {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  /**
   * Run embeddings over all Markdown files in the vault.
   * Reads existing embeddings.jsonl for comparison, writes new file on success.
   */
  async runEmbeddings(): Promise<void> {
    if (!this.settings.apiKey) {
      new Notice('Set the API key in plugin settings first.');
      return;
    }

    const mdFiles = this.app.vault.getMarkdownFiles();
    if (mdFiles.length === 0) {
      new Notice('No Markdown files in vault.');
      return;
    }

    const client = createFetchClient(this.settings.baseUrl, this.settings.apiKey);
    const opts = toEmbedOptions(this.settings);

    new Notice(`Embedding ${mdFiles.length} file(s)…`);

    const files = mdFiles.map((f) => ({ path: f.path, content: '' }));
    // Read content concurrently with limited parallelism
    const limit = opts.concurrency;
    let next = 0;
    async function reader(): Promise<void> {
      for (;;) {
        const i = next++;
        if (i >= files.length) return;
        // content filled below
      }
    }
    void reader;
    void limit;

    // Simpler: read sequentially (vault files are local)
    for (let i = 0; i < mdFiles.length; i++) {
      files[i].content = await this.app.vault.read(mdFiles[i]);
    }

    try {
      const { results, failures } = await embedFiles(client, files, opts);

      // Write embeddings.jsonl in vault root
      const jsonl = recordsToJsonl(results.map((r) => ({ path: r.path, vector: r.vector })));
      await this.app.vault.adapter.write(EMBEDDINGS_JSONL, jsonl);

      new Notice(
        `Embedded ${results.length}/${files.length} file(s)${failures.length ? `, ${failures.length} failed` : ''}.`,
      );

      this.refreshSidebar();
    } catch (err) {
      new Notice(`Embedding run failed: ${(err as Error).message}`);
      console.error('Embedding run failed', err);
    }
  }

  /**
   * Look up the embedding for the active file and render it in the sidebar.
   */
  async refreshSidebar(): Promise<void> {
    const leaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_EMBEDDINGS);
    if (leaves.length === 0) return;

    const activeFile = this.app.workspace.getActiveFile();
    const activeName = activeFile?.path ?? null;

    // Load all embeddings from the JSONL file (kept simple for now)
    let records: EmbeddingRecord[] = [];
    try {
      const text = await this.app.vault.adapter.read(EMBEDDINGS_JSONL);
      records = parseJsonl(text);
    } catch {
      // file doesn't exist yet
    }

    const record = activeFile ? (records.find((r) => r.path === activeFile.path) ?? null) : null;

    for (const leaf of leaves) {
      if (leaf.view instanceof EmbeddingsView) {
        leaf.view.renderEmbedding(record, activeName);
      }
    }
  }

  async activateSidebar(): Promise<void> {
    const { workspace } = this.app;
    let leaf: WorkspaceLeaf | null = null;
    const leaves = workspace.getLeavesOfType(VIEW_TYPE_EMBEDDINGS);
    if (leaves.length > 0) {
      leaf = leaves[0];
    } else {
      leaf = workspace.getRightLeaf(false);
      if (!leaf) return;
      await leaf.setViewState({ type: VIEW_TYPE_EMBEDDINGS, active: true });
    }
    workspace.revealLeaf(leaf);
    await this.refreshSidebar();
  }
}
