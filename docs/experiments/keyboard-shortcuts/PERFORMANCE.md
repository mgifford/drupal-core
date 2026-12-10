# Performance and sustainability notes

These are local, single-run static measurements, not a production benchmark or an energy measurement.

## Measured static assets (2026-12-05, gzip via Node zlib)

| Asset | Raw bytes | Gzip bytes |
| --- | ---: | ---: |
| `index.html` | 18,850 | 4,317 |
| `preferences.html` | 6,466 | 2,136 |
| `shortcut-tester.html` | 6,260 | 2,054 |
| `documentation.html` | 5,245 | 1,791 |
| `shortcuts.js` (engine) | 17,062 | 4,537 |
| `demo.js` | 19,420 | 4,737 |
| `preferences.js` | 16,455 | 4,273 |
| `tester.js` | 9,553 | 2,735 |
| `docs.js` | 5,451 | 1,720 |
| `styles.css` (local additions) | 12,191 | 2,656 |
| `commands.json` | 9,546 | 1,549 |
| `default-keymap.json` | 879 | 380 |
| `site-keymap.json` | 258 | 200 |
| `known-conflicts.json` | 5,059 | 1,627 |

Shared `form-outline.css` is additional. Module assets: JS 8,833 B, CSS 1,186 B, Twig 2,141 B (not compressed).

## Runtime capture

`tests/playwright/scripts/keyboard-shortcuts-evidence.mjs` recorded local Chromium resource timings:

| Page | Requests | Transfer bytes | Encoded body bytes | DOM nodes |
| --- | ---: | ---: | ---: | ---: |
| Demo | 11 | 97,738 | 94,438 | 368 |
| Preferences | 8 | 84,436 | 82,036 | 577 |
| Tester | 8 | 77,534 | 75,134 | 118 |
| Documentation | 8 | 73,432 | 71,032 | 245 |

The demo includes three local SVG media assets. Measurements include the shared Form Outline CSS and axe-core was injected only after load, so these figures describe the experiment page, not a Drupal page or a production budget.

## Interpretation limits

- No throttling, cache, cold-start, mobile CPU, Lighthouse, or repeated-sampling protocol.
- No Drupal module benchmark: page-top panel, dynamic menu discovery, user data, cache metadata and preferences form are unmeasured.
- No measured energy; do not convert keystrokes or bytes into a carbon claim.
- Fewer keystrokes are not automatically a sustainability or productivity win; accidental activation and recovery cost matter.
- The module's `max-age: 0` panel policy is likely expensive at scale; it is a safety placeholder, not a performance recommendation.

## Practical guidance

- Keep the registry JSON/static data cacheable; do not inline executable handlers.
- Serve JavaScript/CSS compressed and with long-lived fingerprints; do not use a CDN merely to load a small keyboard layer.
- Avoid loading the module on non-admin routes; hook_page_top already checks admin context.
- Prefer one engine and one registry. Adding GitHub Hotkey plus the native handler would add bytes and ambiguity without solving preferences.
- A production module should lazy-load the panel/dialog only when needed and use verified cache metadata instead of `max-age: 0`.
