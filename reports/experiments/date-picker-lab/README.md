# Date picker interoperability laboratory

Static fixture for native, segmented and modal-calendar date entry. It is component research, not a Drupal date widget or a recommendation.

- Open `index.html` through the repository's static server.
- Tests: `tests/playwright/observatory/date-picker.spec.ts` and `display-matrix.spec.ts`.
- Procedures and limits: `docs/testing/DATE-PICKER-LAB.md`.
- Research record: `docs/testing/DATE-PICKER-RESEARCH.md`.

The native browser picker is not observable through Playwright/DOM scanners; record platform behavior manually. No third-party picker is installed.
