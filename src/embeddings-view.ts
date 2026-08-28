import { ItemView } from 'obsidian';

import {
  VIEW_TYPE_EMBEDDINGS,
  PREVIEW_VECTOR_LENGTH,
  EMBEDDINGS_SIDEBAR_ICON,
} from './view-constants.js';
import type { EmbeddingRecord } from './embedding-store.js';

export { VIEW_TYPE_EMBEDDINGS, PREVIEW_VECTOR_LENGTH, EMBEDDINGS_SIDEBAR_ICON };

export class EmbeddingsView extends ItemView {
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
    this.renderEmpty();
  }

  async onClose(): Promise<void> {
    // nothing to clean up
  }

  /**
   * Render the embedding record for the currently active file.
   * Called by the plugin when the active leaf changes.
   */
  renderEmbedding(record: EmbeddingRecord | null, activeFileName: string | null): void {
    const container = this.contentEl;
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

  private renderEmpty(): void {
    const container = this.contentEl;
    container.empty();
    this.renderMessage(container, 'Open a file to see its embedding.');
  }

  private renderMessage(container: HTMLElement, message: string): void {
    container.createEl('p', { text: message, cls: 'vault-embeddings-empty' });
  }
}
