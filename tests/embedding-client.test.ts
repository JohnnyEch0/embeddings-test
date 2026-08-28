import { describe, expect, it } from 'vitest';

import { createFetchClient } from '../src/embedding-client.js';

function makeResponse(body: unknown, ok = true): Response {
  return {
    ok,
    status: ok ? 200 : 500,
    json: async () => body,
    text: async () => JSON.stringify(body),
  } as Response;
}

describe('createFetchClient', () => {
  it('POSTs to /embeddings with apiKey bearer and returns embedding', async () => {
    let captured: { url: string; init: RequestInit } | undefined;
    const fetch = async (url: RequestInfo | URL, init?: RequestInit) => {
      captured = { url: String(url), init: init ?? {} };
      return makeResponse({ data: [{ index: 0, embedding: [0.4, 0.5] }] });
    };

    const client = createFetchClient(
      'https://llm.scads.ai/v1',
      'secret-key',
      fetch as unknown as typeof globalThis.fetch,
    );

    const result = await client.embeddings.create({
      model: 'Qwen/Qwen3-Embedding-4B',
      input: 'hello world',
    });

    expect(captured!.url).toBe('https://llm.scads.ai/v1/embeddings');
    expect(captured!.init.method).toBe('POST');
    expect(captured!.init.headers).toMatchObject({
      'Content-Type': 'application/json',
      Authorization: 'Bearer secret-key',
    });
    const body = JSON.parse(captured!.init.body as string);
    expect(body).toEqual({ model: 'Qwen/Qwen3-Embedding-4B', input: 'hello world' });

    expect(result).toEqual({ data: [{ index: 0, embedding: [0.4, 0.5] }] });
  });

  it('throws with response text when API returns error', async () => {
    const fetch = async () => makeResponse({ error: 'bad request' }, false);
    const client = createFetchClient(
      'https://llm.scads.ai/v1',
      'k',
      fetch as unknown as typeof globalThis.fetch,
    );
    await expect(client.embeddings.create({ model: 'm', input: 'x' })).rejects.toThrow(
      /bad request|500/,
    );
  });
});
