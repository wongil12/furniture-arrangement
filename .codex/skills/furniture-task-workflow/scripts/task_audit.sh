#!/usr/bin/env bash
set -euo pipefail

repo_root="$(git rev-parse --show-toplevel)"
index_file="$repo_root/workspace/tasks/INDEX.md"
requested="${1:-}"
errors=0

while IFS= read -r task_file; do
  task_dir="$(dirname "$task_file")"
  task_id="$(basename "$task_dir")"
  if [[ -n "$requested" && "$task_id" != "$requested" ]]; then
    continue
  fi

  status="$(sed -n 's/^- Status: //p' "$task_file" | head -1)"
  index_status="$(awk -F'|' -v id="$task_id" '$2 ~ id {gsub(/^ +| +$/, "", $4); print $4}' "$index_file")"
  if [[ -z "$status" || -z "$index_status" || "$status" != "$index_status" ]]; then
    printf 'ERROR %s task=%s index=%s\n' "$task_id" "${status:-missing}" "${index_status:-missing}"
    errors=$((errors + 1))
  else
    printf 'OK %s status=%s\n' "$task_id" "$status"
  fi

  [[ -f "$task_dir/HANDOFFS.md" ]] || { printf 'ERROR %s missing HANDOFFS.md\n' "$task_id"; errors=$((errors + 1)); }
  [[ -f "$task_dir/REVIEW.md" ]] || { printf 'ERROR %s missing REVIEW.md\n' "$task_id"; errors=$((errors + 1)); }
done < <(find "$repo_root/workspace/tasks" -mindepth 2 -maxdepth 2 -name TASK.md ! -path '*/TASK_TEMPLATE/*' | sort)

if [[ -n "$requested" ]] && ! grep -q "| $requested |" "$index_file"; then
  printf 'ERROR %s missing from INDEX.md\n' "$requested"
  errors=$((errors + 1))
fi

exit "$errors"
