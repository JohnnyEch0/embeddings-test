import { ItemView, type WorkspaceLeaf } from 'obsidian';

import {
  VIEW_TYPE_EMBEDDINGS,
  PREVIEW_VECTOR_LENGTH,
  EMBEDDINGS_SIDEBAR_ICON,
} from './view-constants.js';
import type { EmbeddingRecord } from './embedding-store.js';
import type { SearchResult } from './search.js';
import type VaultEmbeddingsPlugin from './main.js';

export { VIEW_TYPE_EMBEDDINGS, PREVIEW_VECTOR_LENGTH, EMBEDDINGS_SIDEBAR_ICON };

/** Number of decimal places shown for similarity scores. */
const SCORE_PRECISION = 3;

export class EmbeddingsView extends ItemView {
  private readonly plugin: VaultEmbeddingsPlugin;
  private searchInputEl: HTMLInputElement | null = null;
  private searchButtonEl: HTMLButtonElement | null = null;
  private searchResultsEl: HTMLElement | null = null;
  private relatedNotesEl: HTMLElement | null = null;
  private activeSectionEl: HTMLElement | null = null;
  private activeBodyEl: HTMLElement | null = null;

  constructor(leaf: WorkspaceLeaf, plugin: VaultEmbeddingsPlugin) {
    super(leaf);
    this.plugin = plugin;
  }

  getViewType(): string {
    return VIEW_TYPE_EMBEDDINGS;
  }

  getDisplayText(): string {
    return 'Embeddings';
  }

  getIcon(): string {
    return EMBEDDINGS_SIDEBAR_ICON;
  }

  async onOpen(): Promise<void> {
    this.renderLayout();
  }

  async onClose(): Promise<void> {
    // nothing to clean up
  }

  /**
   * Render the embedding record for the currently active file.
   * Called by the plugin when the active leaf changes. Only updates the
   * inner body of the active-file section so the <details> open/closed
   * state is preserved across re-renders. The search UI is left intact.
   */
  renderEmbedding(record: EmbeddingRecord | null, activeFileName: string | null): void {
    if (!this.activeBodyEl) this.renderLayout();
    const container = this.activeBodyEl!;
    container.empty();

    if (!activeFileName) {
      this.renderMessage(container, 'No active file.');
      return;
    }

    if (!record) {
      this.renderMessage(container, `No embedding for ${activeFileName}.`);
      return;
    }

    // Metadata section
    const metaList = container.createEl('ul', { cls: 'vault-embeddings-meta' });
    metaList.createEl('li', { text: `File: ${record.path}` });
    metaList.createEl('li', {
      text: `Dimensions: ${record.vector.length}`,
    });
    metaList.createEl('li', {
      text: `Preview: [${record.vector
        .slice(0, PREVIEW_VECTOR_LENGTH)
        .map((v) => v.toFixed(4))
        .join(', ')}${record.vector.length > PREVIEW_VECTOR_LENGTH ? ', …' : ''}]`,
    });

    // Full vector (truncated for display; scannable)
    const vectorPre = container.createEl('pre', { cls: 'vault-embeddings-vector' });
    vectorPre.setText(
      `[${record.vector
        .slice(0, PREVIEW_VECTOR_LENGTH)
        .map((v) => v.toFixed(6))
        .join(', ')}${record.vector.length > PREVIEW_VECTOR_LENGTH ? ', …' : ''}]`,
    );
  }

  /**
   * Render the persistent layout: search section on top, active-file
   * section below. Called once on `onOpen`; later updates only re-render
   * sub-sections via {@link renderEmbedding} / {@link setSearchState}.
   */
  private renderLayout(): void {
    const container = this.contentEl;
    container.empty();
    container.addClass('vault-embeddings-view');

    // ── Search section ──────────────────────────────────────────────
    const searchSection = container.createDiv({ cls: 'vault-embeddings-search' });
    searchSection.createEl('h4', {
      text: 'Semantic search',
      cls: 'vault-embeddings-section-title',
    });

    const inputRow = searchSection.createDiv({ cls: 'vault-embeddings-search-row' });
    this.searchInputEl = inputRow.createEl('input', {
      type: 'text',
      placeholder: 'Search the vault…',
      cls: 'vault-embeddings-search-input',
    });
    this.searchButtonEl = inputRow.createEl('button', {
      text: 'Go',
      cls: 'vault-embeddings-search-button',
    });

    this.searchInputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        void this.runSearchFromInput();
      }
    });
    this.searchButtonEl.addEventListener('click', () => {
      void this.runSearchFromInput();
    });

    this.searchResultsEl = searchSection.createDiv({ cls: 'vault-embeddings-search-results' });
    this.renderSearchIdle();

    // ── Related notes section ──────────────────────────────────────
    const relatedSection = container.createDiv({ cls: 'vault-embeddings-related' });
    relatedSection.createEl('h4', {
      text: 'Related notes',
      cls: 'vault-embeddings-section-title',
    });
    this.relatedNotesEl = relatedSection.createDiv({ cls: 'vault-embeddings-related-list' });

    // ── Active-file section (collapsible, collapsed by default) ───────
    // Wrap in a native <details>/<summary> so it is keyboard-accessible
    // and the open/closed state survives re-renders of the inner body.
    this.activeSectionEl = container.createEl('details', {
      cls: 'vault-embeddings-active',
    });
    this.activeSectionEl.createEl('summary', {
      text: 'Active file embedding',
      cls: 'vault-embeddings-active-summary vault-embeddings-section-title',
    });
    this.activeBodyEl = this.activeSectionEl.createDiv({ cls: 'vault-embeddings-active-body' });

    this.renderEmbedding(null, this.app.workspace.getActiveFile()?.path ?? null);
  }

  /**
   * Read the current input value, run the search, and update the results UI.
   * Exposed for both Enter-key and click handlers.
   */
  private async runSearchFromInput(): Promise<void> {
    const query = this.searchInputEl?.value ?? '';
    if (!query.trim()) {
      this.setSearchState({ message: 'Type a query and press Enter or click Go.' });
      return;
    }

    this.setSearchState({ busy: true });
    try {
      const results = await this.plugin.runSearch(query);
      this.setSearchState({ results });
    } catch (err) {
      this.setSearchState({ error: (err as Error).message });
    }
  }

  /**
   * Replace the contents of the search-results area. Exactly one of
   * `results` / `error` / `message` / `busy` is rendered at a time
   * (plus a default idle state when none is set).
   */
  private setSearchState(state: {
    results?: SearchResult[];
    error?: string;
    message?: string;
    busy?: boolean;
  }): void {
    if (!this.searchResultsEl || !this.searchInputEl || !this.searchButtonEl) return;

    const input = this.searchInputEl;
    const button = this.searchButtonEl;

    if (state.busy) {
      input.disabled = true;
      button.disabled = true;
      button.setText('Searching…');
      this.searchResultsEl.empty();
      this.searchResultsEl.createEl('p', {
        text: 'Embedding query and ranking…',
        cls: 'vault-embeddings-search-status',
      });
      return;
    }

    input.disabled = false;
    button.disabled = false;
    button.setText('Go');

    this.searchResultsEl.empty();

    if (state.error !== undefined) {
      this.searchResultsEl.createEl('p', {
        text: `Error: ${state.error}`,
        cls: 'vault-embeddings-search-status vault-embeddings-search-error',
      });
      return;
    }

    if (state.message !== undefined) {
      this.searchResultsEl.createEl('p', {
        text: state.message,
        cls: 'vault-embeddings-search-status',
      });
      return;
    }

    if (state.results !== undefined) {
      if (state.results.length === 0) {
        this.searchResultsEl.createEl('p', {
          text: 'No matching notes. Run embeddings first if the vault is empty.',
          cls: 'vault-embeddings-search-status',
        });
        return;
      }

      this.searchResultsEl.createEl('p', {
        text: `Results (${state.results.length}):`,
        cls: 'vault-embeddings-search-heading',
      });

      const list = this.searchResultsEl.createEl('ul', { cls: 'vault-embeddings-results' });
      for (const result of state.results) {
        const item = list.createEl('li', { cls: 'vault-embeddings-result' });
        const link = item.createEl('a', {
          text: result.path,
          cls: 'vault-embeddings-result-link',
          href: '#',
        });
        link.addEventListener('click', (e) => {
          e.preventDefault();
          void this.app.workspace.openLinkText(result.path, '', false);
        });
        item.createEl('span', {
          text: result.score.toFixed(SCORE_PRECISION),
          cls: 'vault-embeddings-result-score',
        });
      }
    }
  }

  /**
   * Update the related notes display.
   */
  renderRelatedNotes(results: SearchResult[]): void {
    if (!this.relatedNotesEl) return;
    this.relatedNotesEl.empty();

    if (results.length === 0) {
      this.relatedNotesEl.createEl('p', {
        text: 'No related notes found.',
        cls: 'vault-embeddings-empty',
      });
      return;
    }

    const list = this.relatedNotesEl.createEl('ul', { cls: 'vault-embeddings-results' });
    for (const result of results) {
      const item = list.createEl('li', { cls: 'vault-embeddings-result' });
      const link = item.createEl('a', {
        text: result.path,
        cls: 'vault-embeddings-result-link',
        href: '#',
      });
      link.addEventListener('click', (e) => {
        e.preventDefault();
        void this.app.workspace.openLinkText(result.path, '', false);
      });
      item.createEl('span', {
        text: result.score.toFixed(SCORE_PRECISION),
        cls: 'vault-embeddings-result-score',
      });
    }
  }

  private renderSearchIdle(): void {
    if (!this.searchResultsEl) return;
    this.searchResultsEl.empty();
    this.searchResultsEl.createEl('p', {
      text: 'Type a query and press Enter or click Go.',
      cls: 'vault-embeddings-search-status',
    });
  }

  private renderMessage(container: HTMLElement, message: string): void {
    container.createEl('p', { text: message, cls: 'vault-embeddings-empty' });
  }
}
