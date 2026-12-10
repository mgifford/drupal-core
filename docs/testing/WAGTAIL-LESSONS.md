# Lessons from Wagtail's accessibility engineering

Research checked 2026-12-05. This acknowledges Wagtail's leadership and records what the Observatory should adapt. It does not claim Wagtail's coverage is complete.

## Attribution

Wagtail's accessibility work is led by **Thibaud Colas** (ATAG audits, RFC 89, #10515, #12487, `wagtail-tooling`, bakerydemo archive, reporting), **Sage Abdullah / @laymonage** (co-conducted date-picker AT testing), **@lb-** (long-running #8056/#12487 stewardship) and the wider `@wagtail/accessibility` community. The audit was sponsored by Torchbox; Assistiv Labs and BrowserStack enabled AT access. This repository's work builds on that public practice.

## Implemented versus proposal

| Practice | Status | What it means |
| --- | --- | --- |
| UI/component inventory and per-release ATAG audits | Implemented | Audit HTML/Markdown/JSON, per-release snapshots and delta counts |
| Per-release bakerydemo archive with dark/prefers-contrast/Arabic/German/non-admin variants | Implemented | URL-addressable comparative evidence; static snapshots cannot save or fully exercise choosers |
| `expect-axe` Jest matcher and Playwright environment | Implemented | `AxeBuilder`, include/exclude, fixed viewport, stored login; failure text only, no JSON artifact |
| Editor preview readiness and queued axe run | Implemented | `w-userbar:axe-ready` message; `contentChecksPromise`; stale/available/ready states |
| AT targets in UI guidelines | Implemented as stated targets | NVDA/Firefox, VoiceOver/Safari, magnifiers, voice control, mobile, contrast themes |
| 100% of scoped views in default state + sample of non-default states | Proposal (#10515) | Not a completed automated sweep |
| Date-picker AT matrix #12487 | Completed testing; written per-task findings not published | 8 AT environments × 9 widgets; recording/screenshots; decision still open in #8056 |
| Modal/chooser axe coverage | Partial/skip | Three chooser tests skipped; modals excluded from scans |
| Shared authoring-task/evidence contract | Not found | Strong audit practice, but no portable task/state schema |

## Three transferable practices

1. **Versioned representative fixtures.** Pin one site snapshot per release, with dark/contrast/RTL/locale/non-admin variants. Make each URL re-runnable and cite it in the audit. For Drupal, use the Observatory's DDEV snapshots plus static fixture pages for stateful task shapes; do not pretend a static snapshot tests saving.
2. **Application-signalled readiness + serialised scans.** Wait for a real event that means “the region is settled/ready”, not a timeout. Queue axe runs behind a single promise. Separate `ready`, `available`, `stale` and `invalid` states so an invalid form is not mistaken for an unavailable scanner.
3. **Publish in an external evidence format.** Markdown source + ATAG Report Tool JSON + release delta table, generated from the same source. For Drupal, link task/state records to the existing quality-evidence manifest and OpenACR/ATAG drafts rather than inventing a single score.

## Cautions

- **Skipped/excluded states disappear from green reports.** Instrument them. Wagtail's chooser skips and modal exclusion are the highest-risk surfaces. The Observatory must count skipped tasks, unbound components and incomplete scan checkpoints.
- **Static snapshots cannot test stateful flows.** Media insertion, AJAX validation, saving and focus return need a live site. Use fixture tests for harness development, then bind to Drupal; never promote fixture results to Drupal evidence.
- **Audit granularity can pass a template while the control fails.** A template-level ATAG pass is not a date-picker AT result. Keep component/task evidence separate.
- **Documentation can drift from the standard.** Wagtail's UI guidelines still said WCAG 2.1 AA while the 7.4 audit targeted 2.2 AA. Pin the standard and target revision in run metadata.

## What not to copy

- Don't copy the skipped modal tests as if they were coverage.
- Don't rely on exception text as the only axe artifact; retain JSON and status.
- Don't treat a completed AT matrix with no written findings as a confirmed result.
- Don't claim Wagtail's date-picker research settled native-vs-custom; #8056 is open.

## Sources

- [Wagtail #10515](https://github.com/wagtail/wagtail/issues/10515), [accessibility audits](https://wagtail.github.io/accessibility/audits/atag/), [RFC 89](https://github.com/wagtail/rfcs/pull/89)
- [expect-axe.js](https://github.com/wagtail/wagtail/blob/main/client/tests/integration/expect-axe.js), [editor.test.js](https://github.com/wagtail/wagtail/blob/main/client/tests/integration/editor.test.js), [PreviewController.ts](https://github.com/wagtail/wagtail/blob/main/client/src/controllers/PreviewController.ts)
- [ui_guidelines.md](https://github.com/wagtail/wagtail/blob/main/docs/contributing/ui_guidelines.md)
- [wagtail-tooling](https://github.com/thibaudcolas/wagtail-tooling), [bakerydemo archive](https://github.com/thibaudcolas/wagtail-bakerydemo-archive), [bakerydemo](https://github.com/wagtail/bakerydemo)
- [Wagtail #12487](https://github.com/wagtail/wagtail/issues/12487), [#8056](https://github.com/wagtail/wagtail/issues/8056)
