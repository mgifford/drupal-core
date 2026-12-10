# Contextual alternative text: performance and sustainability notes

Status: **partial**. Static browser measurements were run on 2026-12-05.
Human task completion and assistive-technology comparisons are **NOT_RUN**.

Method: one headless Chromium run against the static page over local HTTP,
viewport 1280 by 1000 (320 by 800 for reflow). One run only; not a benchmark
and not an energy measurement. Raw data:
[`reports/experiments/contextual-alt-text/evidence/measurements.json`](../../../reports/experiments/contextual-alt-text/evidence/measurements.json).

## Assets

| Asset | Bytes |
| --- | ---: |
| HTML | 33,903 |
| Shared Form Outline CSS (reused) | 20,586 |
| Prototype CSS | 7,810 |
| JavaScript | 41,648 |
| Three SVG illustrations | 9,437 |
| Total | 113,384 |

The shared CSS is the same file used by the Form Outline experiment, not a
duplicate. The three SVGs are local; the street scene is reused in five
contexts and is not copied per occurrence.

## Runtime

| Measure | Value |
| --- | ---: |
| DOM elements at load | 586 |
| Outline links | 7 |
| Outline/state initialization | about 3.2 ms |
| Horizontal overflow at 320px | 0 px |
| axe critical/serious violations | 0 in the initial, contextual, decorative, dark and RTL states |

The page makes no third-party requests and no network request after load. It
does not continuously process scroll events; the outline uses one
`IntersectionObserver`. State changes rebuild only the affected preview,
markup, checker and outline count.

## Not measured

- Human task completion time, keyboard interaction count, scroll distance and
  incorrect navigation attempts.
- Real Drupal Media Library, field widget or CKEditor performance.
- Memory, CPU, energy or carbon.
- The cost of a real media entity load, revision save or translation.

## Sustainability caution

No energy or carbon claim follows from these numbers. A static page with
smaller local assets does not establish lower energy use. Any future claim must
name the device, boundary, sampling and model, and must separate measured
energy, modelled emissions and transfer estimates. See
[WSG-ALIGNMENT.md](../../../WSG-ALIGNMENT.md) and
[SUSTAINABILITY-REPORTING.md](../../architecture/SUSTAINABILITY-REPORTING.md).
