# Form Outline demonstration

This directory is the static GitHub Pages demonstration for the Form Outline
experiment.

- Open `index.html` directly, or visit `/experiments/form-outline/` on the
  published site.
- The page uses only HTML, CSS and vanilla JavaScript. It makes no third-party
  requests.
- All article content is synthetic. Saving is simulated and nothing is sent.
- The page is an independent prototype, not an official Drupal feature.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Demonstration page |
| `form-outline.css` | Scoped Claro-inspired presentation |
| `form-outline.js` | Outline, focus, error, preference and component behaviour |
| `evidence/measurements.json` | Screenshot and resource measurement record |
| `evidence/*.png` | Before/after, error, dark, RTL and 320px screenshots |

## What is tested

Playwright covers the outline, error discovery, correction and save, bulk
controls, nested components, keyboard focus, preferences, 320px reflow,
increased text spacing, forced colors, reduced motion and no-JavaScript
operation. axe-core reports no critical or serious violations in the initial,
error, collapsed, dark and RTL states.

Manual NVDA, VoiceOver and speech-recognition testing is **not run**. Automated
results do not establish WCAG conformance.

See [`docs/experiments/form-outline/`](../../../docs/experiments/form-outline/README.md)
for the full record, decision log, test plan, performance notes and proposal.
