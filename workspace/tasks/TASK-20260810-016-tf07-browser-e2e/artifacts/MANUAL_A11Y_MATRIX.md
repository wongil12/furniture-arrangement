# TF-07 manual accessibility evidence matrix

This matrix separates automated browser evidence from manual assistive-technology inspection. No screen-reader or browser-UI zoom inspection occurred; no manual row is a PASS claim. It consumes TASK-002 `ACCESSIBILITY_SPEC.md` A11Y-01~06.

| ID | Required environment | Procedure / expected evidence | Status |
|---|---|---|---|
| A11Y-01 / F1 keyboard + screen reader | Chrome 151 or supported browser; macOS + VoiceOver (record version) | Complete list selection, Arrow/Shift+Arrow, delete cancel/confirm, focus fallback, undo, save/publish without Canvas. | Manual AT **NOT RUN**. Automated keyboard/focus/live + save/409/recovery/publish passed, including the restored furniture-button assertion after Undo. |
| A11Y-02 / F1 touch | 390×844 physical/touch recording; browser/version | Select/drag and empty-canvas pan, zoom button, delete/undo; record 44px controls and horizontal scroll. | Physical/manual **NOT RUN**. Chromium `hasTouch` at 390×844 tapped delete/confirm/Undo, required restored furniture DOM button, and captured `f1-touch-390.png`. |
| A11Y-03 / F3 keyboard + screen reader | browser/OS/AT versions | Start Proposal, verify immutable structure, move/rotate, preserve input through error and publish. | Manual AT **NOT RUN**. API proposal plus immutable-original shell navigation passed only. |
| A11Y-04 / F4 comparison | browser/OS/AT versions | Read original/proposal x/y/rotation table, invoke Canvas highlight, return to Post. | Manual AT **NOT RUN**. Automated keyboard tabs/text fallback passed. |
| A11Y-05 / F5 feedback | browser/OS/AT versions and owner fixture | Set open→planned, resolve 409 by latest state, then declined; record focus/announcements. | Manual AT and unified TF-04 HTTP **NOT RUN**. Shell status/dialog focus and focused TF-04 services passed separately. |
| A11Y-06 safety | browser/OS/AT versions plus anonymous challenge fixture | Anonymous report; withdraw OTHER blank-note then <=500-code-point note; record dialog/result announcements. | Manual AT and anonymous challenge lifecycle **NOT RUN**. Shell report-dialog focus and focused safety service fixture passed separately. |
| Zoom 200% | browser/version and viewport used | Capture; verify sticky actions do not cover content/keyboard. | Browser-UI/manual **NOT RUN**. Automated Chromium CDP page scale reached 200%; not browser-UI/AT evidence. |
| Zoom 400% | browser/version and viewport used | Capture reflow and no loss of controls/text fallback. | Browser-UI/manual **NOT RUN**. Requested Chromium CDP 400% capped at 300%; skipped, never PASS. |
