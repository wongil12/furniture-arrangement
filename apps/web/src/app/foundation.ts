import { BrowserApiClient, type BrowserApiClientOptions } from "../lib/api/client.js";
import { IdempotencyIntentManager, type IdempotencyKeyFactory } from "../lib/api/idempotency.js";
import { initialAuthState } from "../features/auth/state.js";
import { matchAppRoute } from "./routes.js";

export interface WebFoundationOptions extends BrowserApiClientOptions {
  readonly idempotencyKey?: IdempotencyKeyFactory;
}

export function createWebFoundation(options: WebFoundationOptions = {}) {
  const api = new BrowserApiClient(options);
  const intents = new IdempotencyIntentManager(options.idempotencyKey);
  return Object.freeze({
    api,
    intents,
    initialAuthState,
    matchRoute: matchAppRoute,
  });
}

