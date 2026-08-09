import { randomUUID } from "node:crypto";
import type { IdempotencyRecord } from "../safety/idempotency.js";
import type { FeedbackCommandStore, FeedbackCounts, FeedbackState, FeedbackTransactionRunner, ReceptionStatus, UpdateFeedbackResult } from "./service.js";

const ZERO_COUNTS = (): Record<ReceptionStatus, number> => ({ OPEN: 0, ACKNOWLEDGED: 0, PLANNED: 0, DECLINED: 0 });

/** Deterministic fault/race test adapter; not a production persistence implementation. */
export class MemoryFeedbackStore implements FeedbackCommandStore, FeedbackTransactionRunner {
  readonly states = new Map<string, FeedbackState>();
  readonly events: { readonly id: string; readonly feedbackId: string; readonly revision: number; readonly requestId: string }[] = [];
  readonly idempotency = new Map<string, IdempotencyRecord<UpdateFeedbackResult>>();
  failEventInsert = false;
  failIdempotencyInsert = false;
  readonly #clock: () => number;
  readonly #id: () => string;
  #lock: Promise<void> = Promise.resolve();

  constructor(initial: readonly FeedbackState[] = [], clock: () => number = Date.now, id: () => string = randomUUID) {
    for (const state of initial) this.states.set(state.id, state);
    this.#clock = clock;
    this.#id = id;
  }

  async transaction<Result>(command: (store: FeedbackCommandStore) => Promise<Result>): Promise<Result> {
    const previous = this.#lock;
    let unlock!: () => void;
    this.#lock = new Promise<void>((resolve) => { unlock = resolve; });
    await previous;
    const statesBefore = new Map(this.states);
    const eventCount = this.events.length;
    const idempotencyBefore = new Map(this.idempotency);
    try {
      return await command(this);
    } catch (error) {
      this.states.clear();
      for (const [key, state] of statesBefore) this.states.set(key, state);
      this.events.splice(eventCount);
      this.idempotency.clear();
      for (const [key, record] of idempotencyBefore) this.idempotency.set(key, record);
      throw error;
    } finally {
      unlock();
    }
  }

  async loadIdempotency(scopeId: string, operation: string, key: string): Promise<IdempotencyRecord<UpdateFeedbackResult> | null> {
    return this.idempotency.get(`${scopeId}\u0000${operation}\u0000${key}`) ?? null;
  }

  async insertIdempotency(record: IdempotencyRecord<UpdateFeedbackResult>): Promise<void> {
    if (this.failIdempotencyInsert) throw new Error("idempotency insert failed");
    const key = `${record.scopeId}\u0000${record.operation}\u0000${record.key}`;
    if (this.idempotency.has(key)) throw new Error("idempotency uniqueness race");
    this.idempotency.set(key, record);
  }

  async loadForUpdate(postId: string, feedbackId: string): Promise<FeedbackState | null> {
    const state = this.states.get(feedbackId);
    return state?.postId === postId ? state : null;
  }

  async updateStatus(feedbackId: string, status: ReceptionStatus, actorId: string, requestId: string): Promise<{ readonly state: FeedbackState; readonly eventId: string }> {
    const current = this.states.get(feedbackId);
    if (!current) throw new Error("feedback missing under lock");
    const eventId = this.#id();
    const updated = Object.freeze({ ...current, receptionStatus: status, statusRevision: current.statusRevision + 1, statusChangedAtMs: this.#clock(), statusChangedBy: actorId });
    this.states.set(feedbackId, updated);
    if (this.failEventInsert) throw new Error("feedback event insert failed");
    this.events.push({ id: eventId, feedbackId, revision: updated.statusRevision, requestId });
    return { state: updated, eventId };
  }

  async publicCounts(postId: string): Promise<FeedbackCounts> {
    const counts = ZERO_COUNTS();
    for (const state of this.states.values()) if (state.postId === postId && state.parentPublic && state.ownPublic) counts[state.receptionStatus] += 1;
    return Object.freeze(counts);
  }
}
