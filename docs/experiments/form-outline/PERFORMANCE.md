# Form Outline: performance and sustainability notes

Status: **partial**. Static browser measurements were run on 2026-12-05.
Human task-completion and keyboard-interaction comparisons are **NOT_RUN**.

Method: one headless Chromium run (`Chrome for Testing`, version
159.0.8154.6 in the local Playwright headless shell) against the static
demonstration served over local HTTP. Viewport 1280 by 1000 CSS pixels for the
main measurements and 320 by 800 for reflow. One run only; these are not
benchmarks and not an energy measurement.

Raw measurements:
[`reports/experiments/form-outline/evidence/measurements.json`](../../../reports/experiments/form-outline/evidence/measurements.json).

## Static demonstration

| Measure | Value | Notes |
| --- | ---: | --- |
| HTML | 36,220 bytes | File size |
| CSS | 20,750 bytes | File size |
| JavaScript | 25,946 bytes | File size |
| Code assets | 82,916 bytes | HTML + CSS + JavaScript; no compression measured |
| Network requests | 7 | Document, CSS, JS and four local evidence screenshots; no third-party requests |
| Resource transfer incl. documentation screenshots | 561,419 bytes | Browser Performance API; screenshots are documentation assets, not production UI |
| DOM nodes at load | 543 | `document.querySelectorAll('*').length` |
| Outline sections | 14 | Includes nested components |
| Outline links | 14 | One per section |
| Outline initialization | 0.6 ms | One run, after DOM ready |
| Rebuild after adding a component | 0.5 ms | 15 links; one run |
| Rebuild after removing a component | 0.8 ms | 14 links; one run |
| Page height at 1280px | 5,962 px | Static form content |
| Horizontal overflow at 320px | 0 px | `scrollWidth - clientWidth` |

The outline uses one `IntersectionObserver` for current-section tracking. It
does not run work on every scroll event. Rebuilds happen only when the section
signature changes or a component is added/removed; the static demo has no
`MutationObserver` because its component actions call the rebuild directly.

### Navigation proxies (not human task metrics)

| Proxy | Value | What it is not |
| --- | ---: | --- |
| Scroll Y after selecting Media in the outline | 1,778 px | One scripted selection; not a task-completion time |
| Scroll Y after programmatically scrolling the alternative text field into view with the outline hidden | 2,028 px | Programmatic destination, not a human search path |

These numbers show that the page is long enough for navigation to matter. They
do **not** measure how long a person takes, how many keyboard interactions they
need, how often they navigate incorrectly, or whether the outline reduces
effort. Those require the manual task study below.

## Drupal module

The module adds:

| Asset | Bytes | Notes |
| --- | ---: | --- |
| JavaScript | 15,737 | Unminified source; Drupal aggregates and compresses in production |
| CSS | 5,586 | Unminified source |
| PHP (module, builder, settings form) | 12,299 | `form_outline.module` 2,145 + builder 3,771 + settings form 6,383 |

It adds no network requests, images or fonts. It loads one library on
configured entity forms only. It uses one `IntersectionObserver` and one
scoped `MutationObserver` per form. The mutation observer is debounced by
120 ms and does not rebuild unless the section IDs, labels or parents change.
It does not copy the form DOM.

No Drupal runtime measurement was made. The module has not been installed.

## Sustainability

The static page adds about 46 KB of CSS and JavaScript (uncompressed) to a
synthetic form that is already 36 KB of HTML. It makes no additional network
requests and uses no external services. The outline avoids continuous scroll
handlers and full DOM copies.

This evidence does **not** support a claim of energy savings, carbon
reductions or Web Sustainability Guidelines conformance. Fewer scroll events
or a smaller JavaScript file do not by themselves establish lower energy use.
Any future energy claim must state the measurement device, boundary, sampling
and the difference between measured energy, modelled emissions and
resource-transfer estimates, following
[WSG-ALIGNMENT.md](../../../WSG-ALIGNMENT.md) and
[SUSTAINABILITY-REPORTING.md](../../architecture/SUSTAINABILITY-REPORTING.md).

## Human task study: NOT_RUN

Record for each participant and condition:

- task: find the image alternative text field and correct a simulated error;
- condition: outline shown or hidden; keyboard only;
- completion time;
- number of Tab, Shift+Tab and Enter presses;
- scroll distance;
- incorrect navigation attempts (wrong section, backtracking, lost focus);
- errors corrected and save outcome;
- assistive technology and versions;
- any confusion or assistive-technology announcement problem.

Recommended minimum: five keyboard-only participants, counterbalanced order,
same form content and same synthetic errors. Do not aggregate the two
conditions into one score. Report medians and ranges, not only averages.
