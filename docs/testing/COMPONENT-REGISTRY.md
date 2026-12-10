# Living component research registry

## Purpose

Compare actual component implementations over time with shared tasks, procedures and evidence. The registry is not a conformance score and does not recommend a winner.

## Files

| File | Purpose |
| --- | --- |
| `config/components/registry.yml` | Components, shared task/procedure IDs, implementation/candidate IDs |
| `config/components/procedures.yml` | Keyboard, validation, display, locale, mobile and manual-AT procedures |
| `config/components/date-picker/manifests/*.yml` | Pinned implementation manifests (source, release/commit, license, build, modifications, tasks, evidence, limits) |
| `config/components/date-picker/candidates.yml` | Blocked/not-installed implementations with reasons and next steps |
| `schemas/component-registry.schema.json` / `component-manifest.schema.json` / `component-procedures.schema.json` | Interchange schemas |
| `scripts/components/validate-registry.mjs` | Cross-file validation |
| `scripts/components/check-upstream.mjs` | npm release detection; writes candidates only |
| `scripts/components/build-date-picker-page.mjs` | Generates the public page and `registry.json` |
| `reports/components/date-picker/` | Public comparison, implementations and evidence |
| `reports/components/date-picker/evidence/<implementation>/<release>/` | Versioned evidence (measurements/screenshots) |

## Fidelity labels

- `complete_upstream_application` — a running upstream app.
- `extracted_upstream_component` — official markup/CSS/JS extracted from upstream.
- `packaged_library` — a pinned package used as shipped.
- `native_browser_control` — the platform control itself.
- `locally_adapted` — local code informed by a pattern; not upstream.
- `conceptual_demonstration` — conceptual only.

Always record local modifications. An extracted component is not a complete app; a packaged library is not a Drupal integration.

## Versioning and change detection

- Every actual implementation has a release and, where available, commit, tarball, integrity/shasum and license.
- `node scripts/components/check-upstream.mjs` checks npm latest for manifests with a package and writes `reports/components/date-picker/upstream-candidates.json`. Offline runs write `upstream-candidates.offline.json` and never overwrite the public report.
- Detection is release-level (npm latest), not a source-commit diff; a changed source commit without a release is not detected. It **never** replaces a tested version. A human updates the manifest, rebuilds/reruns the adapter and preserves prior evidence under the old version directory.
- Scheduled workflow: `.github/workflows/component-upstream-check.yml` (weekly/manual), artifact only.
- Avoid rebuilding when no relevant artifact changed; the static pages have no build step.

## Adapters

The Playwright specs under `tests/playwright/observatory/component-date-picker.spec.ts` are the framework-specific adapters for the current subset. They use the shared `/lib/a11y` assertions and worker. A future framework (React/USWDS/Wagtail) should add its own mount page/adapter, not a new test framework.

## Drupal target

Drupal/Wagtail are **blocked environments** in this round. The Drupal target uses **Default Admin** as the primary administrative theme; Claro/Gin differences are a separate variable. Do not describe a static fixture as a Drupal result.

## Public page

`reports/components/date-picker/index.html` is generated from the registry and manifests. It includes:
- interactive implementations;
- source/version/license and local modifications;
- shared tasks/procedures;
- evidence status and known limitations;
- blocked candidates;
- instructions for contributing evidence;
- `registry.json` and upstream-candidate links.

## Adding an implementation

1. Pin release/commit/package/integrity and license.
2. Prefer actual upstream code/packages; if not possible, label the fidelity honestly.
3. Record build instructions and every local modification.
4. Add it to the registry and a manifest; run validation.
5. Build/mount it in an isolated page under `reports/components/<component>/implementations/`.
6. Add an adapter test using shared task/state assertions.
7. Capture versioned evidence; document browser/AT limits.
8. Check upstream issues before proposing changes; do not submit externally without owner approval.

## Commands

```sh
node scripts/components/validate-registry.mjs
node scripts/components/build-date-picker-page.mjs
node scripts/components/check-upstream.mjs          # network
node scripts/components/check-upstream.mjs --offline
npm run test:components
```
