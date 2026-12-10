# GOV.UK Frontend date input — vendored source

- Package: `govuk-frontend@6.6.0`
- Upstream: https://github.com/alphagov/govuk-frontend
- Commit: `24bde7283766754254275ff27d09e78ff2bfa85d`
- License: MIT (Crown Copyright / Government Digital Service); see `LICENSE`.
- Acquired: 2026-12-06 from the npm tarball recorded in `../../../../../config/components/date-picker/manifests/govuk-date-input.yml`.
- Files: `assets/govuk-frontend.min.css` (upstream `dist/govuk/govuk-frontend.min.css`); `template-default.html` (upstream `dist/govuk/components/date-input/template-default.html`).
- Local modification: the upstream template is embedded in a static page and wrapped in a form; no component markup or CSS was rewritten. The page adds a native required attribute, a local status/error layer, a `[hidden]` display rule because the upstream error-message class overrides the HTML hidden state, and local skip-link focus styling. That local layer is not upstream GOV.UK behaviour.
