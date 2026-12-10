# Contextual alternative text demonstration

This directory is the static GitHub Pages demonstration for the contextual
alternative text experiment.

- Open `index.html` directly, or visit `/experiments/contextual-alt-text/` on
  the published site.
- The page uses only HTML, CSS and vanilla JavaScript. It makes no third-party
  requests.
- The image assets are local SVG illustrations. The street scene is reused in
  all five editorial contexts; no duplicate image files are used to fake
  different alternative text.
- All decisions are synthetic. Nothing is sent anywhere.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Media Library, occurrence editor, inspection panels, checker, legacy policy and workflow comparison |
| `contextual-alt-text.css` | Media-specific components; the shared Form Outline stylesheet supplies the Drupal-like shell |
| `contextual-alt-text.js` | State model, outline, preview, markup/JSON inspector, checker, simulated AI, history and preferences |
| `assets/street-scene.svg` | Reused in the cycling, forestry, pedestrian, decorative and functional contexts |
| `assets/courtyard.svg`, `assets/transit-map.svg` | Additional Media Library assets |
| `evidence/measurements.json` | Screenshots and resource measurements |
| `evidence/*.png` | Review, contextual, decorative, shared-default, checker and narrow-viewport screenshots |

## What is tested

Playwright covers reuse across contexts, decorative decisions, correcting an
unresolved occurrence, keyboard-only authoring, state distinction, shared
metadata independence, HTML/JSON inspection, functional linked images, checker
classification, legacy policy, simulated AI review, undo/reset, translation
metadata, preferences, 320px reflow and axe-core in five states.

Manual NVDA, VoiceOver and speech-recognition testing is **not run**. Automated
results do not establish WCAG conformance.

See [`docs/experiments/contextual-alt-text/`](../../../docs/experiments/contextual-alt-text/README.md)
for the status record and handover.
