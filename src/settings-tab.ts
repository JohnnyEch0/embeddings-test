import { PluginSettingTab, Setting, type App, type ButtonComponent } from 'obsidian';

import VaultEmbeddingsPlugin from './main.js';
import { maskInput } from './plugin-settings.js';

/**
 * Imperative settings tab (Obsidian < 1.13.0 compatible).
 *
 * The declarative `getSettingDefinitions()` API requires Obsidian 1.13.0+.
 * Using the imperative `display()` approach keeps the plugin compatible with
 * a wider range of Obsidian versions, which suits a prototype.
 */
export class EmbeddingsSettingTab extends PluginSettingTab {
  plugin: VaultEmbeddingsPlugin;
  private runButton: ButtonComponent | null = null;

  constructor(app: App, plugin: VaultEmbeddingsPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    // API key
    new Setting(containerEl)
      .setName('API key')
      .setDesc(
        'ScaDS API key used to authenticate embedding requests. ' +
          'Stored in plaintext in data.json; keep the vault out of shared sync/backups.',
      )
      .addText((text) => {
        maskInput(text.inputEl);
        text
          .setPlaceholder('sk-…')
          .setValue(this.plugin.settings.apiKey)
          .onChange(async (value) => {
            this.plugin.settings.apiKey = value;
            await this.plugin.saveSettings();
          });
        return text;
      });

    // Base URL
    new Setting(containerEl)
      .setName('API base URL')
      .setDesc('OpenAI-compatible API base URL.')
      .addText((text) =>
        text
          .setPlaceholder('https://llm.scads.ai/v1')
          .setValue(this.plugin.settings.baseUrl)
          .onChange(async (value) => {
            this.plugin.settings.baseUrl = value;
            await this.plugin.saveSettings();
          }),
      );

    // Model
    new Setting(containerEl)
      .setName('Model')
      .setDesc('Embedding model identifier.')
      .addText((text) =>
        text
          .setPlaceholder('Qwen/Qwen3-Embedding-4B')
          .setValue(this.plugin.settings.model)
          .onChange(async (value) => {
            this.plugin.settings.model = value;
            await this.plugin.saveSettings();
          }),
      );

    // Dimensions
    // TEMP-DISABLED (2026-08-28): not registered while Qwen3-Embedding-4B is used,
    // because the model rejects any `dimensions` parameter (no matryoshka support).
    // Restore by un-commenting the block below. `embeddingDimensions` still works fine
    // as a validation value in code; it is just no longer editable in the settings tab.
    //
    // new Setting(containerEl)
    //   .setName('Dimensions')
    //   .setDesc(
    //     'Expected embedding vector dimensionality. Used to validate API responses ' +
    //       '(and to skip mismatched stored embeddings). Update this when you change models.',
    //   )
    //   .addText((text) =>
    //     text
    //       .setPlaceholder('2560')
    //       .setValue(String(this.plugin.settings.embeddingDimensions))
    //       .onChange(async (value) => {
    //         const n = Number(value);
    //         if (!Number.isNaN(n) && n > 0 && Number.isInteger(n)) {
    //           this.plugin.settings.embeddingDimensions = n;
    //           await this.plugin.saveSettings();
    //         }
    //       }),
    //   );

    // Concurrency
    new Setting(containerEl)
      .setName('Concurrency')
      .setDesc('Maximum number of parallel embedding API calls.')
      .addText((text) =>
        text
          .setPlaceholder('5')
          .setValue(String(this.plugin.settings.maxConcurrency))
          .onChange(async (value) => {
            const n = Number(value);
            if (!Number.isNaN(n) && n > 0) {
              this.plugin.settings.maxConcurrency = n;
              await this.plugin.saveSettings();
            }
          }),
      );

    // Max input chars
    new Setting(containerEl)
      .setName('Max input chars')
      .setDesc('Maximum characters per file before oversize handling.')
      .addText((text) =>
        text
          .setPlaceholder('128000')
          .setValue(String(this.plugin.settings.maxInputChars))
          .onChange(async (value) => {
            const n = Number(value);
            if (!Number.isNaN(n) && n > 0) {
              this.plugin.settings.maxInputChars = n;
              await this.plugin.saveSettings();
            }
          }),
      );

    // Oversize strategy
    new Setting(containerEl)
      .setName('Oversize strategy')
      .setDesc('What to do when a file exceeds the max input chars.')
      .addDropdown((dropdown) =>
        dropdown
          .addOption('error', 'Error')
          .addOption('truncate', 'Truncate')
          .setValue(this.plugin.settings.oversizeStrategy)
          .onChange(async (value) => {
            this.plugin.settings.oversizeStrategy = value as 'error' | 'truncate';
            await this.plugin.saveSettings();
          }),
      );

    // Search top K
    new Setting(containerEl)
      .setName('Search top K')
      .setDesc('Number of nearest notes shown for a semantic search query.')
      .addText((text) =>
        text
          .setPlaceholder('10')
          .setValue(String(this.plugin.settings.searchTopK))
          .onChange(async (value) => {
            const n = Number(value);
            if (!Number.isNaN(n) && n > 0 && Number.isInteger(n)) {
              this.plugin.settings.searchTopK = n;
              await this.plugin.saveSettings();
            }
          }),
      );

    // Related notes top K
    new Setting(containerEl)
      .setName('Related notes top K')
      .setDesc('Number of related notes to show for the current file.')
      .addText((text) =>
        text
          .setPlaceholder('5')
          .setValue(String(this.plugin.settings.relatedNotesTopK))
          .onChange(async (value) => {
            const n = Number(value);
            if (!Number.isNaN(n) && n > 0 && Number.isInteger(n)) {
              this.plugin.settings.relatedNotesTopK = n;
              await this.plugin.saveSettings();
            }
          }),
      );

    // Action: run embeddings
    new Setting(containerEl)
      .setName('Run embeddings')
      .setDesc('Embed every markdown file in the vault now. Overwrites embeddings.jsonl.')
      .addButton((button) => {
        button.setButtonText('Run embeddings').setCta();
        button.onClick(async () => {
          button.setDisabled(true);
          button.setButtonText('Running…');
          try {
            await this.plugin.runEmbeddings();
          } finally {
            button.setDisabled(false);
            button.setButtonText('Run embeddings');
          }
        });
        this.runButton = button;
        return button;
      });
  }
}
