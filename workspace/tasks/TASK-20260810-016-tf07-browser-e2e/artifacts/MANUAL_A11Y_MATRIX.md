# TF-07 manual accessibility evidence matrix

All rows are **NOT RUN**. This is an execution record template, not a PASS claim. It consumes TASK-002 `ACCESSIBILITY_SPEC.md` A11Y-01~06 and uses the fixture IDs in `tests/e2e/tf07.browser.config.mjs`.

| ID | Required environment | Procedure / expected evidence | Status |
|---|---|---|---|
| A11Y-01 / F1 keyboard + screen reader | Chrome 151 or supported browser; macOS + VoiceOver (record version) | Complete list selection, Arrow/Shift+Arrow, delete cancel/confirm, focus fallback, undo, save/publish without Canvas. Capture focus order and announcements. | NOT RUN |
| A11Y-02 / F1 touch | 390×844 physical/touch emulation that can record touch; browser/version | Select/drag and empty-canvas pan, zoom button, delete/undo; record 44px controls and horizontal-scroll result. | NOT RUN |
| A11Y-03 / F3 keyboard + screen reader | browser/OS/AT versions | Start Proposal, verify immutable structure, move/rotate, preserve input through error and publish. | NOT RUN |
| A11Y-04 / F4 comparison | browser/OS/AT versions | Read each original/proposal x/y/rotation in table, invoke Canvas highlight, return to Post. | NOT RUN |
| A11Y-05 / F5 feedback | browser/OS/AT versions and owner fixture | Set open→planned, resolve 409 by latest state, then declined; record focus and polite announcements. | NOT RUN |
| A11Y-06 safety | browser/OS/AT versions plus anonymous challenge fixture | Report as anonymous; withdraw with OTHER blank-note error then <=500-code-point note; record dialog/result announcements. | NOT RUN |
| Zoom 200% | browser/version and viewport used | Record capture; verify sticky actions do not cover content/keyboard. | NOT RUN |
| Zoom 400% | browser/version and viewport used | Record reflow to compact structure and no loss of controls/text fallback. | NOT RUN |
