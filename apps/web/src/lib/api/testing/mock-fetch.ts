import type { FetchLike } from "../client.js";

export interface MockReply {
  readonly status: number;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
  readonly reject?: Error;
}

export interface MockCall {
  readonly url: string;
  readonly method: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body?: string;
  readonly credentials?: RequestCredentials;
}

export interface MockFetchHarness {
  readonly fetch: FetchLike;
  readonly calls: readonly MockCall[];
  remaining(): number;
}

export function createMockFetch(replies: readonly MockReply[]): MockFetchHarness {
  const queue = [...replies];
  const calls: MockCall[] = [];
  return {
    calls,
    remaining: () => queue.length,
    fetch: async (input, init = {}) => {
      const headers = new Headers(init.headers);
      calls.push(Object.freeze({
        url: String(input),
        method: init.method ?? "GET",
        headers: Object.freeze(Object.fromEntries(headers.entries())),
        ...(typeof init.body === "string" ? { body: init.body } : {}),
        ...(init.credentials === undefined ? {} : { credentials: init.credentials }),
      }));
      const reply = queue.shift();
      if (!reply) throw new Error("Unexpected mock fetch call.");
      if (reply.reject) throw reply.reject;
      const responseHeaders = new Headers({ "Content-Type": "application/json", ...reply.headers });
      return new Response(reply.body === undefined ? "" : JSON.stringify(reply.body), { status: reply.status, headers: responseHeaders });
    },
  };
}
