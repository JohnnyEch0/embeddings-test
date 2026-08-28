import type { EmbeddingClient } from './embed.js';

interface EmbeddingsCreateParams {
  model: string;
  input: string;
}

interface EmbeddingsResponse {
  data: Array<{ index: number; embedding: number[] }>;
}

/**
 * Create an {@link EmbeddingClient} backed by `fetch` against an
 * OpenAI-compatible `/embeddings` endpoint.
 *
 * @param baseUrl API base URL (e.g. `https://llm.scads.ai/v1`).
 * @param apiKey Bearer token sent in the `Authorization` header.
 * @param fetchImpl Optional fetch implementation (for tests).
 */
export function createFetchClient(
  baseUrl: string,
  apiKey: string,
  fetchImpl: typeof fetch = fetch,
): EmbeddingClient {
  const endpoint = `${baseUrl.replace(/\/$/, '')}/embeddings`;

  return {
    embeddings: {
      async create(params: EmbeddingsCreateParams): Promise<EmbeddingsResponse> {
        const response = await fetchImpl(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({ model: params.model, input: params.input }),
        });

        if (!response.ok) {
          const text = await response.text().catch(() => '');
          throw new Error(
            `Embedding request failed: ${response.status} ${response.statusText}${text ? ` - ${text}` : ''}`,
          );
        }

        const json = (await response.json()) as EmbeddingsResponse;
        return json;
      },
    },
  };
}
