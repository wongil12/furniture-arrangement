# TF-07 browser findings

- Recorded: 2026-08-10 (Asia/Seoul)
- Status: Resolved — TASK-019 Reviewer-approved remediation, rerun verified

## TF07-MAJ-UNDO-01 — F1 touch Undo does not restore the deleted furniture item

### Reproduction

1. Run the lifecycle command in `TF07_EVIDENCE.md`.
2. In a real Playwright touch context (`hasTouch: true`, 390×844), tap `책상 삭제`, then dialog `삭제`.
3. Tap `실행 취소`.

### Prior actual result

The live region changed to `삭제를 실행 취소했습니다`, but the deleted furniture list/DOM item was not restored.

### Expected result

Undo restores the item deleted by the immediately preceding delete command, keeps a keyboard-operable representation, and announces the accurate result. A status-only Undo is not restoration.

### Resolution and rerun

TASK-019 changed the composed Web shell to retain and reinsert the exact deleted node, then focus its keyboard-operable button before the live announcement. Its Reviewer approved the source fix. TASK-016 replaced the `test.fail` case with ordinary required keyboard and `hasTouch` restoration assertions; the lifecycle rerun passed both and captured the restored furniture at `screenshots/f1-keyboard-focus-live.png` and `screenshots/f1-touch-390.png`.

## Evidence environment limitations

- Chromium CDP `Emulation.setPageScaleFactor(4)` produced `visualViewport.scale === 3`; its requested 400% capture is skipped at `screenshots/zoom-400-chromium-page-scale-300.png`.
- CDP page-scale is not a browser-UI zoom setting, and no VoiceOver/other AT surface was inspected. Browser-UI 200%/400% and manual A11Y rows remain NOT RUN.
- TASK-017 exposes TF-03 HTTP routes and a Web shell. F5 shell focus/live behavior ran; TF-04 feedback/safety behavior was exercised by focused service fixtures, not unified F5 HTTP lifecycle.
