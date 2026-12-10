# Date and datetime component laboratory

Public page: `index.html` (published at `/components/date-picker/`).

This section is generated from `config/components/registry.yml` and the pinned manifests. It contains:

- interactive native, GOV.UK Frontend, Duet, USWDS and locally adapted implementations;
- source/version/commit/license and local-modification records;
- shared tasks/procedures;
- versioned evidence under `evidence/<implementation>/<release>/`;
- blocked/candidate Drupal, Wagtail and React Spectrum entries;
- `registry.json`, `coverage.json` and `upstream-candidates.json`.

It is component research, not a Drupal/Wagtail result, AT evidence or conformance claim.

```sh
node scripts/components/validate-registry.mjs
node scripts/components/build-date-picker-page.mjs
node scripts/components/check-upstream.mjs
npm run test:components
```

Results and limitations: `docs/testing/COMPONENT-RESULTS.md`; architecture and change detection: `docs/testing/COMPONENT-REGISTRY.md`; procedures: `config/components/procedures.yml` and `docs/testing/DATE-PICKER-LAB.md`.
