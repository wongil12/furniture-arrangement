import type { Tf03MutableState, Tf03Store } from "./model.js";

function emptyState(): Tf03MutableState {
  return {
    drafts: new Map(), snapshots: new Map(), posts: new Map(), feedback: new Map(), comments: new Map(), proposals: new Map(),
    audits: new Map(), idempotency: new Map(), draftLists: new Map(),
  };
}

function cloneState(state: Tf03MutableState): Tf03MutableState {
  return {
    drafts: new Map(structuredClone([...state.drafts])),
    snapshots: new Map(structuredClone([...state.snapshots])),
    posts: new Map(structuredClone([...state.posts])),
    feedback: new Map(structuredClone([...state.feedback])),
    comments: new Map(structuredClone([...state.comments])),
    proposals: new Map(structuredClone([...state.proposals])),
    audits: new Map(structuredClone([...state.audits])),
    idempotency: new Map(structuredClone([...state.idempotency])),
    draftLists: new Map(structuredClone([...state.draftLists])),
  };
}

function restore(target: Tf03MutableState, source: Tf03MutableState): void {
  for (const key of Object.keys(target) as (keyof Tf03MutableState)[]) {
    const targetMap = target[key] as Map<string, unknown>;
    targetMap.clear();
    for (const [id, value] of source[key] as Map<string, unknown>) targetMap.set(id, value);
  }
}

/** Transactional deterministic adapter for unit, race, and fault tests. */
export class MemoryTf03Store implements Tf03Store {
  readonly state = emptyState();
  #tail: Promise<void> = Promise.resolve();

  async transaction<Result>(operation: (state: Tf03MutableState) => Promise<Result> | Result): Promise<Result> {
    const before = this.#tail;
    let release!: () => void;
    this.#tail = new Promise<void>((resolve) => { release = resolve; });
    await before;
    const backup = cloneState(this.state);
    try {
      return await operation(this.state);
    } catch (error) {
      restore(this.state, backup);
      throw error;
    } finally {
      release();
    }
  }

  hidePost(postId: string): void {
    const post = this.state.posts.get(postId);
    if (post) this.state.posts.set(postId, Object.freeze({ ...post, ownPublic: false }));
  }

  hideFeedback(feedbackId: string): void {
    const feedback = this.state.feedback.get(feedbackId);
    if (feedback) this.state.feedback.set(feedbackId, Object.freeze({ ...feedback, ownPublic: false }));
  }
}

