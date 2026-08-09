---
name: furniture-task-workflow
description: Advance Furniture Arrangement repository tasks through ownership-safe implementation, deterministic verification, Reviewer approval, INDEX/STATUS/HANDOFF synchronization, and milestone commits. Use for work under workspace/tasks, especially when selecting the next task, handling dependency checkpoints, resolving review findings, or resuming after refresh.
---

# Furniture Task Workflow

Keep task coordination concise and deterministic. Root `AGENTS.md` and the task's `TASK.md` remain authoritative.

## Start

1. Read `workspace/shared/SESSION_CONTEXT.md`, `PROJECT_BRIEF.md`, `STATUS.md`, and `DECISIONS.md`.
2. Run `scripts/task_audit.sh [task-id]` from the repository root.
3. Select only a task whose dependencies are complete. Preserve one writer per owned file.
4. Delegate only independent owned areas. Give the agent exact paths and forbidden paths.

## Execute

- Keep `TASK.md` as the status source and synchronize `workspace/tasks/INDEX.md` plus `workspace/shared/STATUS.md` at handoff boundaries, not every small edit.
- Put reproducible commands, counts, hashes, NOT RUN boundaries, and dependency requests in task artifacts.
- Never edit manifests or the lockfile outside a TF-09 checkpoint. Never claim dynamic evidence that did not run.
- When a contract, schema, permission, cursor, or cross-role gap appears, stop that acceptance path and create a narrowly owned remediation task or Proposed decision.

## Review

1. Move implementation to `agent_review` only when owned acceptance criteria and evidence are complete.
2. Reviewer records Blocker/Major/Minor/Suggestion and does not edit product code.
3. Blocker or Major returns the task to `changes_requested`; resolve by finding ID and add `REVIEW_RESOLUTION.md`.
4. Blocker 0 and Major 0 is final `Approved` under DEC-012. Gmail is reporting only. Synchronize `approved → done` and open downstream gates.

## Commit and Resume

- Run the audit and `git diff --check` before a milestone commit.
- Commit Reviewer-approved product slices or coherent planning checkpoints; do not mix unrelated in-progress agent changes.
- Update `SESSION_CONTEXT.md` only when the durable resume point materially changes.

## Token Discipline

- Prefer the audit script and task artifacts over rereading long history logs.
- Send agents delta prompts: task ID, owned paths, finding IDs, required evidence, forbidden paths.
- Spawn with `fork_turns: none`; pass only task ID, owned paths, finding IDs, required evidence, and forbidden paths.
- Keep at most two subagents active. Spawn another only for independent parallel ownership.
- Use Planner/Designer `gpt-5.6-terra/medium`, implementation and routine review `gpt-5.6-terra/high`. Escalate to `gpt-5.6-sol/high` only for an explicitly identified security/concurrency problem and to `sol/xhigh` only for a release-final security audit.
- Do not poll agents for routine progress. Wait for completion or a blocking message.

## Audit Script

Run `scripts/task_audit.sh` for the whole index or pass a task ID. Treat nonzero exit as a synchronization error to fix before handoff.
